import fs from "fs";
import path from "path";
import { execFile } from "child_process";
import { createRequire } from "module";
import { fileURLToPath } from "url";
import { InputFile, GrammyError } from "grammy";
import { waToHtml, splitText } from "./format.js";

const isApi400 = (e, re) =>
  e instanceof GrammyError &&
  e.error_code === 400 &&
  re.test(e.description || "");
const isParseError = (e) =>
  isApi400(e, /parse entities|unsupported start tag|can't find end|unclosed/i);
const isThreadError = (e) => isApi400(e, /thread not found/i);
const isNotModified = (e) => isApi400(e, /message is not modified/i);

function prepare(text, extra = {}) {
  const e = { ...extra };
  if (e.parse_mode === undefined) {
    try {
      return { text: waToHtml(text), extra: { ...e, parse_mode: "HTML" } };
    } catch {
      return { text, extra: e };
    }
  }
  if (e.parse_mode === null) delete e.parse_mode;
  return { text, extra: e };
}
const plain = ({ parse_mode, ...rest }) => rest;

const replyTo = (quoted) =>
  quoted?.id !== undefined
    ? {
        reply_parameters: {
          message_id: quoted.id,
          allow_sending_without_reply: true,
        },
        message_thread_id: quoted.threadId,
      }
    : {};

const EXT_TYPES = {
  jpg: "photo",
  jpeg: "photo",
  png: "photo",
  gif: "animation",
  mp4: "video",
  mov: "video",
  mkv: "video",
  webm: "video",
  "3gp": "video",
  mp3: "audio",
  m4a: "audio",
  flac: "audio",
  wav: "audio",
  aac: "audio",
  ogg: "audio",
  opus: "voice",
  webp: "sticker",
  tgs: "sticker",
};
const METHODS = {
  photo: "sendPhoto",
  video: "sendVideo",
  animation: "sendAnimation",
  audio: "sendAudio",
  voice: "sendVoice",
  sticker: "sendSticker",
  document: "sendDocument",
  video_note: "sendVideoNote",
};

const byExt = (name = "") =>
  EXT_TYPES[String(name).split("?")[0].split(".").pop().toLowerCase()];

export function sniff(buf) {
  const ascii = (a, b) => buf.toString("latin1", a, b);
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff)
    return { ext: "jpg", type: "photo" };
  if (buf.toString("hex", 0, 4) === "89504e47")
    return { ext: "png", type: "photo" };
  if (ascii(0, 3) === "GIF") return { ext: "gif", type: "animation" };
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP")
    return { ext: "webp", type: "sticker" };
  if (ascii(4, 8) === "ftyp")
    return /M4A|M4B/.test(ascii(8, 12))
      ? { ext: "m4a", type: "audio" }
      : { ext: "mp4", type: "video" };
  if (ascii(0, 3) === "ID3" || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0))
    return { ext: "mp3", type: "audio" };
  if (ascii(0, 4) === "OggS") return { ext: "ogg", type: "audio" };
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3)
    return { ext: "webm", type: "video" };
  if (ascii(0, 4) === "%PDF") return { ext: "pdf", type: "document" };
  if (ascii(0, 2) === "PK") return { ext: "zip", type: "document" };
  return { ext: "bin", type: "document" };
}

const NT = "\u2063";
function balancearMarcas(parts) {
  let abierto = false;
  return parts.map((p) => {
    let t = abierto ? NT + p : p;
    abierto = (t.split(NT).length - 1) % 2 === 1;
    if (abierto) t += NT;
    return t;
  });
}

export async function fetchBuffer(url, { timeout = 60_000, ...opts } = {}) {
  const res = await fetch(url, {
    ...opts,
    signal: AbortSignal.timeout(timeout),
  });
  if (!res.ok)
    throw new Error(`No se pudo descargar (${res.status} ${res.statusText})`);
  return Buffer.from(await res.arrayBuffer());
}

export function teclado(botones = []) {
  const filas = Array.isArray(botones[0]?.[0])
    ? botones
    : botones.map((b) => [b]);
  return {
    reply_markup: {
      inline_keyboard: filas.map((fila) =>
        fila.map(([text, data]) =>
          /^https?:\/\//i.test(data)
            ? { text, url: data }
            : { text, callback_data: String(data) },
        ),
      ),
    },
  };
}

// ── Archivos de más de 50 MB ──
// La Bot API normal solo deja subir 50 MB. Si en config.js están global.telegramApi
// (api_id y api_hash de my.telegram.org) y el paquete "telegram" (GramJS), el bot entra por
// MTProto con su mismo token y sube hasta 2000 MB.
const LIMITE_BOT_API = 50 * 1024 * 1024;
const LIMITE_GRANDE = 2000 * 1024 * 1024;
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const requerir = createRequire(import.meta.url);

function apiPropia() {
  const raiz = process.env.TELEGRAM_API_ROOT || "";
  return !!raiz && !/api\.telegram\.org/i.test(raiz);
}

function hayMtproto() {
  const c = global.telegramApi || {};
  if (!Number(c.id) || !String(c.hash || "").trim()) return false;
  try {
    requerir.resolve("telegram");
    return true;
  } catch {
    return false;
  }
}

export const limiteSubida = () =>
  apiPropia() || hayMtproto() ? LIMITE_GRANDE : LIMITE_BOT_API;

let mtproto = null;
function clienteMtproto(token) {
  if (mtproto) return mtproto;
  mtproto = (async () => {
    const mod = await import("telegram");
    const tg = mod.default?.TelegramClient ? mod.default : mod;
    const archivo = path.join(RAIZ, "datos-mtproto", "sesion.txt");
    let guardada = "";
    try {
      guardada = fs.readFileSync(archivo, "utf8").trim();
    } catch {}
    const cliente = new tg.TelegramClient(
      new tg.sessions.StringSession(guardada),
      Number(global.telegramApi.id),
      String(global.telegramApi.hash).trim(),
      { connectionRetries: 5, receiveUpdates: false },
    );
    cliente.setLogLevel?.("error");
    await cliente.start({ botAuthToken: token });
    fs.mkdirSync(path.dirname(archivo), { recursive: true });
    fs.writeFileSync(archivo, cliente.session.save(), { mode: 0o600 });
    return { cliente, Api: tg.Api };
  })();
  mtproto.catch(() => {
    mtproto = null;
  });
  return mtproto;
}

const sondearVideo = (archivo) =>
  new Promise((res) =>
    execFile(
      "ffprobe",
      [
        "-v",
        "error",
        "-select_streams",
        "v:0",
        "-show_entries",
        "stream=width,height:format=duration",
        "-of",
        "json",
        archivo,
      ],
      { timeout: 30_000 },
      (e, out) => {
        if (e) return res(null);
        try {
          const j = JSON.parse(out);
          res({
            w: j.streams?.[0]?.width,
            h: j.streams?.[0]?.height,
            dur: parseFloat(j.format?.duration) || 0,
          });
        } catch {
          res(null);
        }
      },
    ),
  );

async function enviarGrande(
  chill,
  bot,
  chatId,
  archivo,
  nombre,
  caption,
  quoted,
  kind,
  extra,
) {
  const { cliente, Api } = await clienteMtproto(bot.token);
  const atributos = [
    new Api.DocumentAttributeFilename({
      fileName: nombre || path.basename(archivo),
    }),
  ];
  if (kind === "video") {
    const v = await sondearVideo(archivo);
    atributos.push(
      new Api.DocumentAttributeVideo({
        duration: Math.round(v?.dur || extra.duration || 0),
        w: v?.w || extra.width || 1280,
        h: v?.h || extra.height || 720,
        supportsStreaming: true,
      }),
    );
  }
  if (kind === "audio" || kind === "voice")
    atributos.push(
      new Api.DocumentAttributeAudio({
        duration: Math.round(extra.duration || 0),
        title: extra.title,
        performer: extra.performer,
        voice: kind === "voice",
      }),
    );
  const p = caption ? prepare(String(caption).slice(0, 1024), {}) : null;
  const accion =
    kind === "video"
      ? "upload_video"
      : kind === "audio" || kind === "voice"
        ? "upload_voice"
        : "upload_document";
  const latido = setInterval(
    () => chill.sendChatAction(chatId, accion).catch(() => {}),
    4500,
  );
  try {
    const msg = await cliente.sendFile(chatId, {
      file: archivo,
      caption: p?.text || "",
      parseMode: p?.extra.parse_mode === "HTML" ? "html" : undefined,
      replyTo: quoted?.id,
      forceDocument: kind === "document",
      supportsStreaming: kind === "video",
      attributes: atributos,
      workers: 4,
    });
    return { message_id: msg?.id };
  } finally {
    clearInterval(latido);
  }
}

export function extendChill(chill, bot) {
  chill.limiteSubida = limiteSubida;

  chill.bot = bot;
  chill.teclado = teclado;

  async function sendChunk(chatId, text, extra) {
    const p = prepare(text, extra);
    try {
      return await chill.sendMessage(chatId, p.text, p.extra);
    } catch (e) {
      if (isThreadError(e) && extra.message_thread_id) {
        const { message_thread_id, ...rest } = extra;
        return sendChunk(chatId, text, rest);
      }

      if (isParseError(e) && p.extra.parse_mode)
        return chill.sendMessage(chatId, text, plain(p.extra));
      throw e;
    }
  }

  chill.sendText = async (chatId, text, extra = {}) => {
    let value = String(text ?? "");
    if (!value.trim()) value = "(vacío)";
    const parts = balancearMarcas(splitText(value));
    let last;
    for (let i = 0; i < parts.length; i++) {
      const opts = { ...extra };
      if (i > 0) delete opts.reply_parameters;
      if (i < parts.length - 1) delete opts.reply_markup;
      last = await sendChunk(chatId, parts[i], opts);
    }
    return last;
  };

  chill.reply = (chatId, text, quoted, extra = {}) =>
    chill.sendText(chatId, text, { ...replyTo(quoted), ...extra });

  chill.editText = async (chatId, messageId, text, extra = {}) => {
    const { inline_message_id, ...rest } = extra;
    const p = prepare(String(text ?? ""), rest);
    const edit = (t, e) =>
      inline_message_id
        ? chill.editMessageTextInline(inline_message_id, t, e)
        : chill.editMessageText(chatId, messageId, t, e);
    try {
      return await edit(p.text, p.extra);
    } catch (e) {
      if (isNotModified(e)) return null;
      if (isParseError(e) && p.extra.parse_mode)
        return edit(String(text), plain(p.extra));
      throw e;
    }
  };

  chill.editPhoto = async (
    chatId,
    messageId,
    source,
    caption = "",
    extra = {},
  ) => {
    const { inline_message_id, reply_markup, ...rest } = extra;
    const original = String(caption ?? "").slice(0, 1024);
    const p = prepare(original, rest);
    const run = (cap, capExtra) => {
      if (!source) {
        const other = { ...capExtra, caption: cap, reply_markup };
        return inline_message_id
          ? chill.editMessageCaptionInline(inline_message_id, other)
          : chill.editMessageCaption(chatId, messageId, other);
      }
      let media = source;
      if (Buffer.isBuffer(source)) media = new InputFile(source, "imagen.jpg");
      else if (
        typeof source === "string" &&
        !/^https?:\/\//i.test(source) &&
        fs.existsSync(source)
      )
        media = new InputFile(source);
      const input = { type: "photo", media, caption: cap, ...capExtra };
      return inline_message_id
        ? chill.editMessageMediaInline(inline_message_id, input, {
            reply_markup,
          })
        : chill.editMessageMedia(chatId, messageId, input, { reply_markup });
    };
    try {
      return await run(p.text, p.extra);
    } catch (e) {
      if (isNotModified(e)) return null;
      if (isParseError(e) && p.extra.parse_mode)
        return run(original, plain(p.extra));
      throw e;
    }
  };

  chill.react = (chatId, messageId, emoji = "👍") =>
    chill
      .setMessageReaction(
        chatId,
        messageId,
        emoji ? [{ type: "emoji", emoji }] : [],
      )
      .catch(() => null);

  chill.downloadFile = async (fileId) => {
    let file;
    try {
      file = await chill.getFile(fileId);
    } catch (e) {
      if (isApi400(e, /too big/i))
        throw new Error(
          "El archivo pesa más de 20 MB: Telegram no deja que los bots lo descarguen.",
        );
      throw e;
    }

    if (path.isAbsolute(file.file_path) && fs.existsSync(file.file_path))
      return fs.promises.readFile(file.file_path);
    return fetchBuffer(`${bot.apiRoot}/file/bot${bot.token}/${file.file_path}`);
  };

  chill.sendFile = async (
    chatId,
    source,
    filename = "",
    caption = "",
    quoted,
    options = {},
  ) => {
    const { type, ptt, asDocument, ...extra } = options;
    let input;
    let kind = type;
    let name = filename;
    if (Buffer.isBuffer(source)) {
      const s = sniff(source);
      kind ||= byExt(filename) || s.type;
      name ||= `archivo.${s.ext}`;
      input = new InputFile(source, name);
    } else if (typeof source === "string" && /^https?:\/\//i.test(source)) {
      kind ||= byExt(filename) || byExt(new URL(source).pathname) || "document";
      input = source;
    } else if (typeof source === "string" && fs.existsSync(source)) {
      kind ||= byExt(filename) || byExt(source) || "document";
      name ||= path.basename(source);
      input = new InputFile(source, name);
    } else if (typeof source === "string") {
      kind ||= "document";
      input = source;
    } else {
      throw new TypeError(
        "sendFile: la fuente debe ser un Buffer, una ruta, una URL o un file_id",
      );
    }
    if (ptt && (kind === "audio" || kind === "voice")) kind = "voice";
    if (asDocument) kind = "document";

    const tamano = Buffer.isBuffer(source)
      ? source.length
      : typeof source === "string" &&
          !/^https?:\/\//i.test(source) &&
          fs.existsSync(source)
        ? fs.statSync(source).size
        : 0;
    if (
      tamano > LIMITE_BOT_API &&
      !apiPropia() &&
      hayMtproto() &&
      kind !== "photo" &&
      kind !== "sticker"
    ) {
      let archivo = source;
      let temporal = null;
      if (Buffer.isBuffer(source)) {
        fs.mkdirSync(path.join(RAIZ, "tmp"), { recursive: true });
        temporal = path.join(
          RAIZ,
          "tmp",
          `mt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${sniff(source).ext}`,
        );
        fs.writeFileSync(temporal, source);
        archivo = temporal;
      }
      try {
        return await enviarGrande(
          chill,
          bot,
          chatId,
          archivo,
          name || filename,
          caption,
          quoted,
          kind,
          extra,
        );
      } catch (e) {
        throw `❌ No pude subir el archivo grande: ${e?.errorMessage || e?.message || e}`;
      } finally {
        if (temporal) fs.rmSync(temporal, { force: true });
      }
    }
    const method = METHODS[kind] || "sendDocument";

    let opts = { ...replyTo(quoted), ...extra };
    const cap = caption ? String(caption).slice(0, 1024) : "";
    if (cap && kind !== "sticker") {
      const p = prepare(cap, opts);
      opts = { ...p.extra, caption: p.text };
    }

    try {
      return await chill[method](chatId, input, opts);
    } catch (e) {
      const bad = e instanceof GrammyError && e.error_code === 400;

      if (bad && typeof input === "string" && /^https?:\/\//i.test(input)) {
        const buf = await fetchBuffer(input);
        return chill.sendFile(
          chatId,
          buf,
          filename || path.basename(new URL(input).pathname),
          caption,
          quoted,
          options,
        );
      }
      if (isParseError(e) && opts.parse_mode)
        return chill[method](chatId, input, { ...plain(opts), caption: cap });

      if (
        bad &&
        kind === "photo" &&
        /PHOTO_INVALID_DIMENSIONS|too big|IMAGE_PROCESS_FAILED/i.test(
          e.description || "",
        )
      ) {
        return chill.sendFile(chatId, source, filename, caption, quoted, {
          ...options,
          type: "document",
        });
      }
      throw e;
    }
  };

  chill.sendButtons = (chatId, text, botones = [], quoted, extra = {}) =>
    chill.reply(chatId, text, quoted, { ...teclado(botones), ...extra });
}
