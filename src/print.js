import { c, time } from "./colors.js";
import { truncate, formatBytes } from "./format.js";

const chatNames = new Map();
export function rememberChat(id, name) {
  if (id === undefined || !name) return;
  chatNames.set(String(id), name);
  if (chatNames.size > 5000) chatNames.delete(chatNames.keys().next().value);
}
const chatName = (id) => chatNames.get(String(id)) || String(id);

const TYPES = {
  text: "💬 TEXTO",
  photo: "🖼️  FOTO",
  video: "🎬 VIDEO",
  animation: "🎞️  GIF",
  audio: "🎵 AUDIO",
  voice: "🎤 NOTA DE VOZ",
  video_note: "⭕ VIDEO NOTA",
  document: "📄 DOCUMENTO",
  sticker: "🧩 STICKER",
  location: "📍 UBICACIÓN",
  venue: "📍 LUGAR",
  contact: "👤 CONTACTO",
  poll: "📊 ENCUESTA",
  dice: "🎲 DADO",
  new_chat_members: "👋 NUEVO MIEMBRO",
  left_chat_member: "🚪 SALIÓ DEL GRUPO",
  pinned_message: "📌 MENSAJE FIJADO",
  new_chat_title: "✏️  NUEVO NOMBRE",
  new_chat_photo: "🖼️  NUEVA FOTO DEL GRUPO",
  forum_topic_created: "🗂️  TEMA CREADO",
};

const BAR = "───────────────────────────────────────···";

function colorText(text) {
  return text
    .replace(/https?:\/\/\S+/g, (u) => c.blueBright(c.underline(u)))
    .replace(/(^|\s)(@\w{3,})/g, (_, s, u) => s + c.cyanBright(u));
}

export function printMessage(
  m,
  { isOwner = false, isCommand = false, old = false } = {},
) {
  const L = c.cyan("│");
  const out = [];
  const head = [
    c.white(time()),
    c.magentaBright(TYPES[m.mtype] || "❔ " + String(m.mtype).toUpperCase()),
    m.isEdited ? c.yellow("✎ editado") : "",
    m.isForwarded ? c.gray("↪ reenviado") : "",
    old ? c.gray("⌛ antiguo (no se ejecuta)") : "",
  ].filter(Boolean);
  out.push(c.cyan("╭" + BAR));
  out.push(`${L} 🕒 ${head.join(c.gray("  ·  "))}`);

  const who = [
    c.greenBright(c.bold(m.name || "Sin nombre")),
    m.username ? c.gray("@" + m.username) : "",
    c.gray("· " + m.sender),
    isOwner ? c.yellowBright("👑 dueño") : "",
    m.isAnonymous && !m.isChannel ? c.gray("(anónimo)") : "",
  ].filter(Boolean);
  out.push(`${L} 👤 ${who.join(" ")}`);

  if (m.isPrivate) out.push(`${L} 💬 ${c.blueBright("Chat privado")}`);
  else {
    const kind = m.isChannel ? "Canal" : "Grupo";
    const topic = m.threadId ? c.gray(` · tema #${m.threadId}`) : "";
    out.push(
      `${L} 💬 ${c.gray(kind + ":")} ${c.yellowBright(m.chatName)} ${c.gray("· " + m.chat)}${topic}`,
    );
  }

  if (m.isMedia) {
    const info = [
      m.mimetype,
      m.fileSize ? formatBytes(m.fileSize) : "",
      m.fileName,
      m.duration ? `${m.duration}s` : "",
    ]
      .filter(Boolean)
      .join(" · ");
    if (info) out.push(`${L} 📎 ${c.gray(info)}`);
  }
  if (m.mtype === "new_chat_members") {
    out.push(
      `${L} ➕ ${c.green(m.raw.new_chat_members.map((u) => u.first_name).join(", "))}`,
    );
  }
  if (m.mtype === "left_chat_member")
    out.push(`${L} ➖ ${c.red(m.raw.left_chat_member.first_name)}`);
  if (m.mtype === "sticker" && m.raw.sticker?.emoji)
    out.push(`${L} ${m.raw.sticker.emoji}`);
  if (m.quoted) {
    const q = m.quoted.text
      ? truncate(m.quoted.text.replace(/\s+/g, " "), 70)
      : `[${m.quoted.mtype}]`;
    out.push(`${L} ↩️  ${c.gray(`responde a ${m.quoted.name}: ${q}`)}`);
  }
  out.push(c.cyan("╰" + BAR));

  if (m.text) {
    const body = truncate(m.text, 1500);
    out.push(isCommand ? c.yellowBright(body) : colorText(c.white(body)));
  }
  console.log(out.join("\n"));
}

export function printCommand({ name, command, ms, ok, error }) {
  const status = ok
    ? c.greenBright("✓")
    : c.redBright("✗ " + truncate(error?.message || String(error), 120));
  console.log(
    `  ${c.yellowBright("⚡")} ${c.yellow(command || "(sin comando)")} ${c.gray("→ plugins/" + name)} ${c.gray(`· ${ms} ms`)} ${status}`,
  );
}

export function printCallback(m) {
  const where =
    m.chat !== undefined
      ? m.isPrivate
        ? "privado"
        : m.chatName
      : "mensaje inline";
  console.log(
    `${c.gray(`[${time()}]`)} ${c.bgMagenta(c.white(" BOTÓN "))} ${c.greenBright(m.name)} ${c.gray("· " + m.sender)} ${c.gray("en")} ${c.yellow(where)} ${c.gray("→")} ${c.cyanBright(m.data ?? "(sin datos)")}`,
  );
}

const OUT = {
  sendMessage: (p) => p.text,
  editMessageText: (p) => "✎ " + p.text,
  sendPhoto: (p) => "[foto] " + (p.caption || ""),
  sendVideo: (p) => "[video] " + (p.caption || ""),
  sendAnimation: (p) => "[gif] " + (p.caption || ""),
  sendAudio: (p) => "[audio] " + (p.caption || ""),
  sendVoice: (p) => "[nota de voz] " + (p.caption || ""),
  sendVideoNote: () => "[video nota]",
  sendDocument: (p) =>
    "[documento] " + (p.document?.filename || "") + " " + (p.caption || ""),
  sendSticker: () => "[sticker]",
  sendPoll: (p) => "[encuesta] " + p.question,
  sendLocation: () => "[ubicación]",
  sendDice: (p) => "[dado] " + (p.emoji || "🎲"),
  copyMessage: () => "[mensaje copiado]",
  forwardMessage: () => "[mensaje reenviado]",
  deleteMessage: () => "🗑️  mensaje eliminado",
  setMessageReaction: (p) =>
    "reaccionó " + (p.reaction?.map((r) => r.emoji).join("") || "(quitar)"),
  banChatMember: (p) => `⛔ expulsó a ${p.user_id}`,
  sendMediaGroup: (p) => `[álbum de ${p.media?.length || 0}]`,
};

export function printOutgoing(method, payload = {}) {
  const fn = OUT[method];
  if (!fn) return;
  const text = String(fn(payload) ?? "")
    .replace(/<\/?[a-z-]+>/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  const to =
    payload.chat_id !== undefined ? chatName(payload.chat_id) : "inline";
  console.log(
    `  ${c.cyanBright(`🤖 ${global.botname || "Bot"} ➜`)} ${c.yellow(to)}${c.gray(":")} ${c.white(truncate(text, 160))}`,
  );
}
