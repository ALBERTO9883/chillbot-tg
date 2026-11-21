import { smsg, fullName } from "./serialize.js";
import {
  printMessage,
  printCommand,
  printCallback,
  rememberChat,
} from "./print.js";
import { log, c } from "./colors.js";
import fs from "fs";
import { AsyncLocalStorage } from "async_hooks";
import path from "path";
import { fileURLToPath } from "url";

const ADMIN_TTL = 5 * 60_000;
const DEFAULT_COOLDOWN = 3; 
const DEFAULT_CMD_EXP = 5; 
const MSG_EXP = [3, 10]; 
const MSG_EXP_EVERY = 30_000; 
const OLD_MESSAGE = 120;

const DEFAULT_FAIL = {
  owner: "👑 Este comando es solo para el dueño.",
  group: "👥 Este comando solo funciona en grupos.",
  private: "💬 Este comando solo funciona en privado.",
  admin: "🛡️ Necesitas ser administrador.",
  botAdmin: "🤖 Necesito ser administrador para hacer eso.",
  level: "⭐ Necesitas nivel {nivel}.",
  cooldown: "⏳ Espera {tiempo}s.",
  error: "❌ Ocurrió un error.",
};
const msg = (type) => global.mensajes?.[type] || DEFAULT_FAIL[type];

const RAIZ_BOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let secretoLogs = null;
function leerSecreto() {
  if (secretoLogs !== null) return secretoLogs;
  secretoLogs = String(process.env.CHILLBOT_SECRET || "").trim();
  if (!secretoLogs) {
    try {
      secretoLogs = fs.readFileSync(path.join(RAIZ_BOT, "logs-secreto.txt"), "utf8").trim();
    } catch {
      secretoLogs = "";
    }
  }
  return secretoLogs;
}

function taparSecretos(texto) {
  let t = String(texto ?? "");
  for (const s of [global.token, process.env.BOT_TOKEN, leerSecreto()])
    if (s && String(s).length >= 8) t = t.split(String(s)).join("‹oculto›");
  return t
    .replace(/\d{6,}:[A-Za-z0-9_-]{30,}/g, "‹token›")
    .replace(/([?&](?:api_?key|key|token|access_token|secret|apikey)=)[^&\s"']+/gi, "$1‹oculto›");
}

export function subirLog(datos = {}) {
  const cfg = global.logs || {};
  const secreto = leerSecreto();
  if (cfg.activo === false || !secreto || !datos.error) return Promise.resolve();
  const cuerpo = { bot: cfg.nombre || global.botname || "Bot de Telegram", plataforma: "Telegram" };
  for (const [k, v] of Object.entries(datos))
    if (v !== undefined && v !== null && v !== "") cuerpo[k] = typeof v === "number" ? v : taparSecretos(v);
  const api = String(global.APIs?.chillbot || "https://chillbotweb.vercel.app").replace(/\/+$/, "");
  return fetch(`${api}/api/logs`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-chillbot-secret": secreto },
    body: JSON.stringify(cuerpo),
    signal: AbortSignal.timeout(8000),
  })
    .then((r) => {
      if (!r.ok) log.warn(`[logs] la API no aceptó el error (HTTP ${r.status})`);
    })
    .catch((e) => log.warn("[logs] no se pudo subir el error:", e?.message || e));
}
global.subirLog = subirLog;

const TIPOS_MENSAJE = {
  text: "texto", photo: "foto", video: "video", audio: "audio", voice: "nota de voz", document: "documento",
  sticker: "sticker", animation: "gif", video_note: "video circular", location: "ubicación", contact: "contacto", poll: "encuesta",
};

function contextoDelMensaje(m) {
  if (!m) return {};
  const q = m.quoted;
  const detalles = [
    m.isEdited && "mensaje editado",
    m.isForwarded && "reenviado",
    m.threadId && `tema ${m.threadId}`,
    m.lang && `idioma ${m.lang}`,
    m.date && `enviado ${m.date.toISOString()}`,
    q && q.sender && `respondía a ${q.name || q.sender}${q.username ? ` (@${q.username})` : ""}`,
  ].filter(Boolean);
  return {
    usuario: m.username ? `${m.sender} (@${m.username})` : String(m.sender ?? ""),
    nombre: m.name,
    chat: m.isGroup ? m.chatName : m.isChannel ? `canal ${m.chatName}` : "privado",
    chatId: String(m.chat ?? ""),
    tipoMensaje: TIPOS_MENSAJE[m.mtype] || m.mtype,
    mensaje: String(m.text || "").slice(0, 600),
    citado: q ? `[${TIPOS_MENSAJE[q.mtype] || q.mtype}] ${String(q.text || "").slice(0, 350)}` : undefined,
    contexto: detalles.join(" · "),
  };
}

const contextoComando = new AsyncLocalStorage();
const MAX_ATRAPADOS_POR_COMANDO = 10;

function errorDeArgs(args) {
  const err = args.find((a) => a instanceof Error || (a && typeof a === "object" && typeof a.message === "string" && a.stack));
  const texto = args
    .map((a) => (a instanceof Error ? "" : typeof a === "string" ? a : (() => { try { return JSON.stringify(a); } catch { return String(a); } })()))
    .filter(Boolean)
    .join(" ")
    .trim();
  if (err) return { err, prefijo: texto };
  return texto ? { err: { message: texto, stack: "" }, prefijo: "" } : null;
}

function subirAtrapado(ctx, err, extra = {}) {
  if (ctx.subidos >= MAX_ATRAPADOS_POR_COMANDO) return;
  ctx.subidos++;
  subirLog(
    datosDelError(err, {
      tipo: "atrapado",
      comando: ctx.comando,
      argumentos: ctx.argumentos,
      archivo: `plugins/${ctx.nombre}`,
      ...contextoDelMensaje(ctx.m),
      ...extra,
    }),
  );
}

function alErrorEnConsola(args) {
  const ctx = contextoComando.getStore();
  if (!ctx || ctx.terminado) return;
  if (typeof args[0] === "string" && args[0].startsWith("[logs]")) return;
  const datos = errorDeArgs(args);
  if (datos) subirAtrapado(ctx, datos.err, datos.prefijo ? { contexto: `log: ${datos.prefijo.slice(0, 200)}` } : {});
}

// log.error (src/colors.js) y console.error: se envuelven una sola vez
if (!log.__vigilado) {
  log.__vigilado = true;
  const logError = log.error;
  log.error = (...args) => {
    logError(...args);
    try { alErrorEnConsola(args); } catch {}
  };
  const consoleError = console.error;
  console.error = (...args) => {
    consoleError(...args);
    try { alErrorEnConsola(args); } catch {}
  };
}

function vigilarRespuestas(chill) {
  if (chill.__vigiaLogs) return;
  chill.__vigiaLogs = true;
  const marcar = (texto) => {
    const ctx = contextoComando.getStore();
    if (ctx && typeof texto === "string" && /^\s*❌/.test(texto) && !ctx.respuestaError) ctx.respuestaError = texto;
  };
  const sendText = chill.sendText;
  chill.sendText = function (chatId, text, ...resto) {
    marcar(String(text ?? ""));
    return sendText.call(this, chatId, text, ...resto);
  };
  const sendMessage = chill.sendMessage.bind(chill);
  chill.sendMessage = (chatId, text, ...resto) => {
    marcar(String(text ?? ""));
    return sendMessage(chatId, text, ...resto);
  };
  if (typeof chill.react === "function") {
    const react = chill.react;
    chill.react = function (chatId, messageId, emoji, ...resto) {
      const ctx = contextoComando.getStore();
      if (ctx && emoji === "👎") ctx.reaccionError = true;
      return react.call(this, chatId, messageId, emoji, ...resto);
    };
  }
}

/** El error en el formato del buzón */
const datosDelError = (e, extra = {}) => ({
  error: String(e?.message || e).split("\n")[0],
  nombreError: e?.name,
  codigo: [e?.code, e?.error_code, e?.status, e?.response?.status].filter((x) => x !== undefined && x !== null).join(" · "),
  rastro: String(e?.stack || "").split("\n").slice(0, 12).join("\n"),
  ...extra,
});

const randomInt = (min, max) =>
  Math.floor(Math.random() * (max - min + 1)) + min;
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");

function matchCommand(cmd, command) {
  if (cmd instanceof RegExp) {
    cmd.lastIndex = 0;
    return cmd.test(command);
  }
  if (Array.isArray(cmd)) return cmd.some((c) => matchCommand(c, command));
  if (typeof cmd === "string") return cmd.toLowerCase() === command;
  return false;
}

function matchAction(action, data) {
  if (action instanceof RegExp) {
    action.lastIndex = 0;
    return action.exec(data);
  }
  if (Array.isArray(action)) {
    for (const a of action) {
      const r = matchAction(a, data);
      if (r) return r;
    }
    return null;
  }
  if (typeof action === "string")
    return data === action || data.startsWith(action + ":") ? [data] : null;
  return null;
}

export function createHandler({ bot, chill, plugins, db }) {
  vigilarRespuestas(chill);
  const adminCache = new Map();
  const adminPending = new Map();
  const cooldowns = new Map();
  const lastExp = new Map();

  setInterval(() => {
    const now = Date.now();
    for (const [k, v] of cooldowns) if (v.until < now) cooldowns.delete(k);
    for (const [k, v] of lastExp)
      if (now - v > MSG_EXP_EVERY) lastExp.delete(k);
    for (const [k, v] of adminCache)
      if (now - v.at > ADMIN_TTL) adminCache.delete(k);
  }, 10 * 60_000).unref();

  const info = () => {
    try {
      return bot.botInfo;
    } catch {
      return undefined;
    }
  };
  const botId = () => info()?.id;
  const botUsername = () => (info()?.username || "").toLowerCase();

  const owners = () =>
    (global.owner || []).map((o) => String(Array.isArray(o) ? o[0] : o));
  const isOwner = (id) => owners().includes(String(id));

  function prefixRegex() {
    const p = global.prefix;
    if (p instanceof RegExp) return p;
    const list = (Array.isArray(p) ? p : [p || "/"])
      .map(String)
      .sort((a, b) => b.length - a.length);
    return new RegExp(`^(?:${list.map(escapeRe).join("|")})`);
  }

  async function getAdmins(chatId) {
    const key = String(chatId);
    const cached = adminCache.get(key);
    if (cached && Date.now() - cached.at < ADMIN_TTL) return cached;
    if (adminPending.has(key)) return adminPending.get(key);
    const p = chill
      .getChatAdministrators(chatId)
      .then((list) => {
        const me = list.find((a) => a.user.id === botId());
        const entry = {
          at: Date.now(),
          list,
          ids: new Set(list.map((a) => a.user.id)),
          botIsAdmin: !!me,
          bot: me || null,
        };
        adminCache.set(key, entry);
        return entry;
      })
      .finally(() => adminPending.delete(key));
    adminPending.set(key, p);
    return p;
  }
  chill.getAdmins = getAdmins;
  chill.clearAdminCache = (chatId) => adminCache.delete(String(chatId));

  async function groupRoles(m) {
    let isAdmin = false;
    let isBotAdmin = false;
    let admins = null;
    if (m.isGroup) {
      admins = await getAdmins(m.chat).catch(() => null);
      if (admins) {
        isAdmin = admins.ids.has(m.sender);
        isBotAdmin = admins.botIsAdmin;
      }
      if (m.senderChat === m.chat) isAdmin = true;
    }
    return { isAdmin, isBotAdmin, admins };
  }

  function parseCommand(text, prefix, custom = false) {
    prefix.lastIndex = 0;
    const pm = prefix.exec(text);
    if (!pm || pm.index !== 0) return null;
    const usedPrefix = pm[0];
    const noPrefix = text.slice(usedPrefix.length);
    const trimmed = noPrefix.trimStart();
    const word = trimmed.split(/\s+/)[0] || "";
    let cmd = word;
    let otherBot = false;
    const at = cmd.indexOf("@");
    if (at > 0 && !custom) {
      otherBot = cmd.slice(at + 1).toLowerCase() !== botUsername();
      cmd = cmd.slice(0, at);
    }
    const rest = trimmed.slice(word.length).trim();
    return {
      usedPrefix,
      noPrefix,
      command: cmd.toLowerCase(),
      text: rest,
      args: rest ? rest.split(/\s+/) : [],
      otherBot,
    };
  }

  async function onMessage(ctx) {
    const u = ctx.update;
    const raw =
      u.message || u.edited_message || u.channel_post || u.edited_channel_post;
    const isEdited = !!(u.edited_message || u.edited_channel_post);
    const m = smsg(chill, raw, { botId: botId(), isEdited });
    if (!m) return;
    rememberChat(m.chat, m.chatName);

    if (raw.migrate_to_chat_id) {
      const old = db.data.chats[m.chat];
      if (old) db.data.chats[raw.migrate_to_chat_id] = old;
      delete db.data.chats[m.chat];
      log.info(
        `El grupo ${m.chatName} ahora es supergrupo (${raw.migrate_to_chat_id})`,
      );
      return;
    }

    const owner = isOwner(m.sender);
    const old = Date.now() / 1000 - raw.date > OLD_MESSAGE && !isEdited;
    const defaultPrefix = prefixRegex();
    const parsed = m.text ? parseCommand(m.text, defaultPrefix) : null;
    printMessage(m, {
      isOwner: owner,
      isCommand: !!parsed && !parsed.otherBot,
      old,
    });

    if (isEdited || old || m.isBot || m.fromMe) return;

    const user = db.user(m.sender, m.name);
    const chat = db.chat(m.chat, m.chatName);
    user.messages++;
    if (m.username) user.username = m.username;
    if (
      !m.isChannel &&
      Date.now() - (lastExp.get(m.sender) || 0) > MSG_EXP_EVERY
    ) {
      user.exp += randomInt(...MSG_EXP);
      lastExp.set(m.sender, Date.now());
    }

    const { isAdmin, isBotAdmin, admins } = await groupRoles(m);
    const extra = {
      chill,
      bot,
      ctx,
      db,
      user,
      chat,
      plugins,
      isOwner: owner,
      isAdmin,
      isBotAdmin,
      admins,
    };

    for (const [name, plugin] of plugins.list()) {
      if (!plugin || plugin.disabled || typeof plugin.all !== "function")
        continue;
      try {
        await plugin.all.call(chill, m, extra);
      } catch (e) {
        log.error(`plugins/${name} → all():`, e);
      }
    }

    if (!owner && (user.banned || chat.isBanned)) return;

    for (const [name, plugin] of plugins.list()) {
      if (!plugin || plugin.disabled || typeof plugin.before !== "function")
        continue;
      try {
        if ((await plugin.before.call(chill, m, extra)) === true) return;
      } catch (e) {
        log.error(`plugins/${name} → before():`, e);
      }
    }

    if (!m.text) return;
    for (const [name, plugin] of plugins.list()) {
      if (typeof plugin !== "function" || plugin.disabled || !plugin.command)
        continue;
      const p =
        plugin.customPrefix instanceof RegExp
          ? parseCommand(m.text, plugin.customPrefix, true)
          : parsed;
      if (!p || p.otherBot) continue;
      if (!matchCommand(plugin.command, p.command)) continue;
      await runCommand(name, plugin, m, { ...extra, ...p });
      return;
    }
  }

  async function runCommand(name, plugin, m, extra) {
    const { user, isOwner: owner, isAdmin, isBotAdmin } = extra;
    const deny = (type, vars = {}) => {
      if (plugin.silent) return;
      let text = msg(type);
      for (const [k, v] of Object.entries(vars))
        text = text.replaceAll(`{${k}}`, v);
      m.reply(text).catch(() => {});
    };

    if (plugin.owner && !owner) return deny("owner");
    if (plugin.private && !m.isPrivate) return deny("private");
    if ((plugin.group || plugin.admin || plugin.botAdmin) && !m.isGroup)
      return deny("group");
    if (plugin.admin && !isAdmin && !owner) return deny("admin");
    if (plugin.botAdmin && !isBotAdmin) return deny("botAdmin");
    if (plugin.level && user.level < plugin.level && !owner)
      return deny("level", { nivel: plugin.level });

    const cd = (plugin.cooldown ?? DEFAULT_COOLDOWN) * 1000;
    if (cd > 0 && !owner) {
      const key = `${m.sender}|${name}`;
      const entry = cooldowns.get(key);
      if (entry && entry.until > Date.now()) {
        if (!entry.warned) {
          entry.warned = true;
          deny("cooldown", {
            tiempo: Math.ceil((entry.until - Date.now()) / 1000),
          });
        }
        return;
      }
      cooldowns.set(key, { until: Date.now() + cd, warned: false });
    }

    if (plugin.typing !== false) {
      chill
        .sendChatAction(
          m.chat,
          plugin.chatAction || "typing",
          m.threadId ? { message_thread_id: m.threadId } : {},
        )
        .catch(() => {});
    }

    const start = Date.now();
    const stats = (extra.db.data.stats[name] ??= { total: 0, ok: 0, last: 0 });
    stats.total++;
    stats.last = Date.now();
    const ctxLog = {
      m,
      nombre: name,
      comando: `${extra.usedPrefix || "/"}${extra.command}`,
      argumentos: extra.text,
      subidos: 0,
    };
    try {
      await contextoComando.run(ctxLog, () => plugin.call(chill, m, { ...extra, name, plugin }));
      ctxLog.terminado = true;
      if (!ctxLog.subidos && (ctxLog.respuestaError || ctxLog.reaccionError)) {
        ctxLog.subidos = -1;
        subirAtrapado(ctxLog, { message: "El plugin atrapó un error y respondió con ❌", stack: "" }, {
          contexto: ctxLog.respuestaError
            ? `el bot respondió: ${ctxLog.respuestaError.replace(/\s+/g, " ").slice(0, 300)}`
            : "el bot reaccionó 👎",
        });
      }
      stats.ok++;
      user.commands++;
      user.exp += Number(plugin.exp ?? DEFAULT_CMD_EXP);
      printCommand({
        name,
        command: extra.command,
        ms: Date.now() - start,
        ok: true,
      });
    } catch (e) {
      ctxLog.terminado = true; 
      if (typeof e === "string") {
        printCommand({
          name,
          command: extra.command,
          ms: Date.now() - start,
          ok: true,
        });
        await m.reply(e).catch(() => {});
        return;
      }
      printCommand({
        name,
        command: extra.command,
        ms: Date.now() - start,
        ok: false,
        error: e,
      });
      log.error(`plugins/${name}:`, e);
      subirLog(
        datosDelError(e, {
          tipo: "comando",
          comando: `${extra.usedPrefix || "/"}${extra.command}`,
          argumentos: extra.text,
          archivo: `plugins/${name}`,
          ...contextoDelMensaje(m),
        }),
      );
      const detail = owner
        ? String(e?.stack || e).slice(0, 1500)
        : String(e?.message || e).slice(0, 300);
      await m.reply(`${msg("error")}\n\n\`\`\`${detail}\`\`\``).catch(() => {});
    }
  }

  // ───────────────────────────── botones ─────────────────────────────
  async function onCallback(ctx) {
    const q = ctx.update.callback_query;
    const base = q.message ? smsg(chill, q.message, { botId: botId() }) : null;
    const m = base || {
      chat: undefined,
      id: undefined,
      isGroup: false,
      isPrivate: false,
      isChannel: false,
      entities: [],
      text: "",
    };
    m.message = base;
    m.sender = q.from.id;
    m.name = fullName(q.from);
    m.username = q.from.username || null;
    m.isBot = !!q.from.is_bot;
    m.data = q.data;
    m.queryId = q.id;
    m.inlineMessageId = q.inline_message_id;

    let answered = false;
    m.answer = (text, alert = false) => {
      answered = true;
      return chill
        .answerCallbackQuery(q.id, { text, show_alert: alert })
        .catch(() => null);
    };
    m.edit = (text, extra = {}) =>
      m.inlineMessageId
        ? chill.editText(undefined, undefined, text, {
            ...extra,
            inline_message_id: m.inlineMessageId,
          })
        : chill.editText(m.chat, m.id, text, extra);
    if (!base) m.reply = (text) => m.answer(String(text).slice(0, 200), true);

    printCallback(m);
    if (!q.data) return m.answer();

    const owner = isOwner(m.sender);
    const user = db.user(m.sender, m.name);
    const chat = m.chat !== undefined ? db.chat(m.chat) : null;
    if (!owner && (user.banned || chat?.isBanned)) return m.answer();
    const { isAdmin, isBotAdmin, admins } = base
      ? await groupRoles(m)
      : { isAdmin: false, isBotAdmin: false, admins: null };

    for (const [name, plugin] of plugins.list()) {
      if (
        !plugin ||
        plugin.disabled ||
        !plugin.action ||
        typeof plugin.onAction !== "function"
      )
        continue;
      const match = matchAction(plugin.action, q.data);
      if (!match) continue;
      if (plugin.owner && !owner) {
        await m.answer(msg("owner").replace(/[*_~`]/g, ""), true);
        break;
      }
      if (plugin.admin && !isAdmin && !owner) {
        await m.answer(msg("admin").replace(/[*_~`]/g, ""), true);
        break;
      }
      const start = Date.now();
      try {
        await plugin.onAction.call(chill, m, {
          chill,
          bot,
          ctx,
          db,
          user,
          chat,
          plugins,
          isOwner: owner,
          isAdmin,
          isBotAdmin,
          admins,
          data: q.data,
          match,
          name,
        });
        printCommand({
          name,
          command: "botón " + q.data,
          ms: Date.now() - start,
          ok: true,
        });
      } catch (e) {
        if (typeof e === "string") await m.answer(e.slice(0, 200), true);
        else {
          printCommand({
            name,
            command: "botón " + q.data,
            ms: Date.now() - start,
            ok: false,
            error: e,
          });
          log.error(`plugins/${name} → onAction():`, e);
          subirLog(
            datosDelError(e, {
              tipo: "botón",
              comando: `botón ${String(q.data).slice(0, 60)}`,
              archivo: `plugins/${name}`,
              ...contextoDelMensaje(m),
              usuario: q.from?.username ? `${q.from.id} (@${q.from.username})` : String(q.from?.id ?? ""),
              nombre: [q.from?.first_name, q.from?.last_name].filter(Boolean).join(" "),
            }),
          );
          await m.answer("❌ " + String(e?.message || e).slice(0, 180), true);
        }
      }
      break;
    }
    if (!answered) await chill.answerCallbackQuery(q.id).catch(() => null);
  }

  // ─────────────────── el bot entra o sale de un grupo ───────────────────
  async function onMyChatMember(ctx) {
    const upd = ctx.update.my_chat_member;
    const chat = upd.chat;
    const name = chat.title || fullName(chat);
    const by = fullName(upd.from);
    const status = upd.new_chat_member.status;
    const before = upd.old_chat_member.status;
    adminCache.delete(String(chat.id));
    rememberChat(chat.id, name);
    if (chat.type === "private") {
      if (status === "kicked") log.info(`${c.redBright(by)} bloqueó al bot`);
      else if (before === "kicked")
        log.info(`${c.greenBright(by)} desbloqueó al bot`);
      return;
    }
    if (
      ["member", "administrator"].includes(status) &&
      ["left", "kicked"].includes(before)
    ) {
      log.ok(
        `Me agregaron a ${c.yellowBright(name)} ${c.gray(`(${chat.id})`)} · por ${by}`,
      );
      db.chat(chat.id, name);
    } else if (["left", "kicked"].includes(status)) {
      log.warn(
        `Me sacaron de ${c.yellowBright(name)} ${c.gray(`(${chat.id})`)} · por ${by}`,
      );
    } else if (status === "administrator" && before !== "administrator") {
      log.ok(`Ahora soy administrador en ${c.yellowBright(name)}`);
    } else if (before === "administrator" && status !== "administrator") {
      log.warn(`Ya no soy administrador en ${c.yellowBright(name)}`);
    }
  }

  return { onMessage, onCallback, onMyChatMember, isOwner };
}
