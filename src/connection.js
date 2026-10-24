import https from "https";
import { Bot, GrammyError, HttpError, InputFile } from "grammy";
import { log, c } from "./colors.js";
import { printOutgoing } from "./print.js";

const POLL_TIMEOUT = 30; // segundos que Telegram mantiene abierta cada consulta de mensajes
const POLL_EXTRA = 30_000; // margen antes de dar la consulta por colgada
const API_TIMEOUT = 60_000; // llamadas normales
const UPLOAD_TIMEOUT = 10 * 60_000; // subidas de archivos
const MAX_RETRIES = 4;
const WATCHDOG_MS = 3 * 60_000;
const ALLOWED_UPDATES = [
  "message",
  "edited_message",
  "channel_post",
  "edited_channel_post",
  "callback_query",
  "my_chat_member",
];
const RETRY_CODES = new Set([
  "ECONNRESET",
  "ETIMEDOUT",
  "ECONNREFUSED",
  "EAI_AGAIN",
  "ENOTFOUND",
  "EPIPE",
  "ENETUNREACH",
  "EHOSTUNREACH",
  "ENETDOWN",
  "ECONNABORTED",
  "UND_ERR_SOCKET",
  "UND_ERR_CONNECT_TIMEOUT",
]);

export const state = {
  online: false,
  polling: false,
  stopping: false,
  lastPoll: 0,
  failures: 0,
  reconnects: 0,
  run: null,
};

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const innerCode = (e) =>
  e?.error?.code || e?.error?.cause?.code || e?.error?.errno || e?.code;

export function describe(e) {
  if (e instanceof GrammyError) return `${e.error_code} ${e.description}`;
  if (e instanceof HttpError) {
    const code = innerCode(e);
    const msg = String(
      e.error?.cause?.message || e.error?.message || e.message,
    ).split("\n")[0];
    return `${code ? code + " · " : ""}${msg}`;
  }
  return e?.code ? `${e.code} · ${e.message}` : e?.message || String(e);
}
const describeRes = (res) => `${res.error_code} ${res.description}`;

function isNetworkRetryable(e) {
  if (!(e instanceof HttpError)) return false;
  return (
    RETRY_CODES.has(innerCode(e)) ||
    /socket hang up|network|ECONN|fetch failed|other side closed/i.test(
      describe(e),
    )
  );
}

const files = (payload) => {
  const out = [];
  for (const v of Object.values(payload || {})) {
    if (v instanceof InputFile) out.push(v);
    else if (Array.isArray(v))
      for (const x of v) x?.media instanceof InputFile && out.push(x.media);
    else if (v?.media instanceof InputFile) out.push(v.media);
  }
  return out;
};
const reusable = (f) => {
  const d = f.fileData;
  return (
    typeof d === "string" ||
    d instanceof Uint8Array ||
    d instanceof URL ||
    (d && typeof d === "object" && typeof d.url === "string")
  );
};

async function callWithTimeout(prev, method, payload, outerSignal, ms) {
  const ac = new AbortController();
  let timedOut = false;
  const onAbort = () => ac.abort();
  if (outerSignal) {
    if (outerSignal.aborted) ac.abort();
    else outerSignal.addEventListener("abort", onAbort, { once: true });
  }
  const timer = setTimeout(() => {
    timedOut = true;
    ac.abort();
  }, ms);
  try {
    return await prev(method, payload, ac.signal);
  } catch (e) {
    if (timedOut) {
      const err = new Error(
        `${method}: Telegram no respondió en ${Math.round(ms / 1000)} s`,
      );
      err.name = "TimeoutError";
      err.code = "ETIMEDOUT";
      throw err;
    }
    throw e;
  } finally {
    clearTimeout(timer);
    outerSignal?.removeEventListener?.("abort", onAbort);
  }
}

function connectionLost(reason) {
  if (state.stopping) return;
  state.failures++;
  if (state.online || state.failures === 1)
    log.net(
      c.yellowBright(
        `Conexión inestable con Telegram (${reason}). Reintentando...`,
      ),
    );
  state.online = false;
}

function installTransformer(bot) {
  bot.api.config.use(async (prev, method, payload, signal) => {
    if (method === "getUpdates") {
      let res;
      try {
        res = await callWithTimeout(
          prev,
          method,
          payload,
          signal,
          (payload?.timeout ?? 0) * 1000 + POLL_EXTRA,
        );
      } catch (e) {
        if (!signal?.aborted) connectionLost(describe(e));
        throw e;
      }
      if (res.ok) {
        state.lastPoll = Date.now();
        if (!state.online) {
          state.online = true;
          if (state.failures > 0)
            log.net(c.greenBright("Conexión con Telegram restablecida ✓"));
          state.failures = 0;
        }
      } else if (res.error_code !== 401 && res.error_code !== 409) {
        connectionLost(describeRes(res));
      }
      return res;
    }

    const adjuntos = files(payload);
    const canRetry = adjuntos.every(reusable);
    const ms = adjuntos.length ? UPLOAD_TIMEOUT : API_TIMEOUT;
    for (let attempt = 1; ; attempt++) {
      let res;
      try {
        res = await callWithTimeout(prev, method, payload, signal, ms);
      } catch (e) {
        if (
          !canRetry ||
          attempt > MAX_RETRIES ||
          signal?.aborted ||
          !isNetworkRetryable(e)
        )
          throw e;
        const wait = Math.min(1000 * 2 ** (attempt - 1), 15_000);
        log.warn(
          `${method} falló (${describe(e)}). Reintento ${attempt}/${MAX_RETRIES} en ${(wait / 1000).toFixed(1)} s`,
        );
        await sleep(wait);
        continue;
      }
      if (
        !res.ok &&
        canRetry &&
        attempt <= MAX_RETRIES &&
        (res.error_code === 429 || res.error_code >= 500)
      ) {
        const retryAfter = res.parameters?.retry_after;
        const wait = retryAfter
          ? retryAfter * 1000 + 250
          : Math.min(1000 * 2 ** (attempt - 1), 15_000);
        log.warn(
          `${method} falló (${describeRes(res)}). Reintento ${attempt}/${MAX_RETRIES} en ${(wait / 1000).toFixed(1)} s`,
        );
        await sleep(wait);
        continue;
      }
      if (res.ok) printOutgoing(method, payload);
      return res;
    }
  });
}

export function createBot(token) {
  const apiRoot = (
    process.env.TELEGRAM_API_ROOT || "https://api.telegram.org"
  ).replace(/\/+$/, "");
  const client = { apiRoot, timeoutSeconds: 15 * 60 };
  if (apiRoot.startsWith("https:")) {
    client.baseFetchConfig = {
      compress: true,
      agent: new https.Agent({
        keepAlive: true,
        keepAliveMsecs: 10_000,
        maxSockets: 100,
        family: 4,
      }),
    };
  }
  const bot = new Bot(token, { client });
  bot.apiRoot = apiRoot;
  installTransformer(bot);
  return bot;
}

function startWatchdog(bot) {
  const timer = setInterval(() => {
    if (state.stopping || !state.polling) return;
    if (Date.now() - state.lastPoll > WATCHDOG_MS) {
      log.net(
        c.yellowBright(
          "Watchdog: Telegram no responde hace 3 min, reiniciando el sondeo...",
        ),
      );
      state.lastPoll = Date.now();
      bot.stop().catch(() => {});
    }
  }, 30_000);
  timer.unref();
}

export async function connect(bot, { onConnected } = {}) {
  let attempt = 0;
  let first = true;
  startWatchdog(bot);

  while (!state.stopping) {
    state.lastPoll = Date.now();
    log.net(
      first ? "Conectando con Telegram..." : "Reconectando con Telegram...",
    );
    try {
      state.run = bot.start({
        allowed_updates: ALLOWED_UPDATES,
        timeout: POLL_TIMEOUT,
        drop_pending_updates: false,
        onStart: (me) => {
          attempt = 0;
          state.polling = true;
          state.online = true;
          state.failures = 0;
          state.lastPoll = Date.now();
          if (!first) state.reconnects++;
          try {
            onConnected?.(me, first);
          } catch (e) {
            log.error("Error en onConnected:", e);
          }
          first = false;
        },
      });
      await state.run;
      state.polling = false;
      if (state.stopping) break;
      log.net(c.yellowBright("El sondeo se detuvo, relanzando..."));
      await sleep(1000);
    } catch (e) {
      state.polling = false;
      state.online = false;
      if (state.stopping) break;
      if (
        e instanceof GrammyError &&
        (e.error_code === 401 || e.error_code === 404)
      ) {
        log.error(
          c.bold("El token es inválido o fue revocado.") +
            " Revisa global.token en config.js (te lo da @BotFather).",
        );
        process.exit(2);
      }
      attempt++;
      const conflict = e instanceof GrammyError && e.error_code === 409;
      const wait = conflict
        ? 15_000
        : Math.min(2000 * 2 ** (attempt - 1), 60_000);
      if (conflict) {
        log.error(
          "Error 409: otra instancia del bot está usando este mismo token. Cierra la otra; reintentando en 15 s...",
        );
      } else {
        log.error(
          `No se pudo conectar (${describe(e)}). Reintento #${attempt} en ${wait / 1000} s`,
        );
      }
      await sleep(wait);
    }
  }
}

export async function disconnect(bot) {
  state.stopping = true;
  await Promise.race([bot.stop().catch(() => {}), sleep(5000)]);
  await Promise.race([state.run?.catch(() => {}), sleep(2000)]);
}
