const MEDIA = [
  "photo",
  "video",
  "animation",
  "audio",
  "voice",
  "video_note",
  "document",
  "sticker",
];
const OTHER = [
  "venue",
  "location",
  "contact",
  "poll",
  "dice",
  "game",
  "story",
  "invoice",
  "successful_payment",
  "web_app_data",
  "new_chat_members",
  "left_chat_member",
  "new_chat_title",
  "new_chat_photo",
  "delete_chat_photo",
  "pinned_message",
  "group_chat_created",
  "supergroup_chat_created",
  "migrate_to_chat_id",
  "migrate_from_chat_id",
  "forum_topic_created",
  "forum_topic_closed",
  "forum_topic_reopened",
  "video_chat_started",
  "video_chat_ended",
];
const MIME = {
  photo: "image/jpeg",
  video: "video/mp4",
  animation: "video/mp4",
  voice: "audio/ogg",
  video_note: "video/mp4",
  audio: "audio/mpeg",
};

export function getMessageType(msg) {
  for (const t of MEDIA) if (msg[t]) return t;
  if (typeof msg.text === "string") return "text";
  for (const t of OTHER) if (msg[t] !== undefined) return t;
  return "desconocido";
}

export function fullName(u) {
  if (!u) return "";
  return (
    [u.first_name, u.last_name].filter(Boolean).join(" ") ||
    u.title ||
    u.username ||
    String(u.id ?? "")
  );
}

function mediaInfo(msg, type) {
  if (type === "photo") {
    const p = msg.photo[msg.photo.length - 1];
    return {
      file_id: p.file_id,
      fileUniqueId: p.file_unique_id,
      fileSize: p.file_size,
      mimetype: MIME.photo,
      width: p.width,
      height: p.height,
    };
  }
  const f = msg[type];
  let mimetype = f.mime_type || MIME[type] || "";
  if (type === "sticker")
    mimetype = f.is_animated
      ? "application/x-tgsticker"
      : f.is_video
        ? "video/webm"
        : "image/webp";
  return {
    file_id: f.file_id,
    fileUniqueId: f.file_unique_id,
    fileSize: f.file_size,
    fileName: f.file_name,
    mimetype,
    duration: f.duration,
    width: f.width,
    height: f.height,
  };
}

function getMentions(text, entities) {
  const usernames = [];
  const ids = [];
  for (const e of entities) {
    if (e.type === "mention")
      usernames.push(text.slice(e.offset + 1, e.offset + e.length));
    else if (e.type === "text_mention" && e.user) ids.push(e.user.id);
  }
  return { usernames, ids };
}

/**
 * @param chill  bot.api (grammY) con las funciones extra de src/chill.js
 * @param msg   mensaje crudo de Telegram
 */
export function smsg(chill, msg, { botId, isEdited = false } = {}) {
  if (!msg?.chat) return null;
  const m = {};
  m.raw = msg;
  m.id = msg.message_id;
  m.chat = msg.chat.id;
  m.chatType = msg.chat.type;
  m.chatName = msg.chat.title || fullName(msg.chat) || String(msg.chat.id);
  m.isGroup = msg.chat.type === "group" || msg.chat.type === "supergroup";
  m.isChannel = msg.chat.type === "channel";
  m.isPrivate = msg.chat.type === "private";
  m.threadId = msg.is_topic_message ? msg.message_thread_id : undefined;

  const from = msg.from;
  const sender = msg.sender_chat || from || msg.chat;
  m.sender = sender.id;
  m.senderChat = msg.sender_chat?.id;
  m.isAnonymous = !!msg.sender_chat;
  m.name = fullName(sender);
  m.username = sender.username || null;
  m.isBot = !!from?.is_bot && !msg.sender_chat;
  m.fromMe = !!botId && from?.id === botId;
  m.lang = from?.language_code;

  m.date = new Date(msg.date * 1000);
  m.isEdited = isEdited;
  m.isForwarded = !!(msg.forward_origin || msg.forward_date);
  m.mtype = getMessageType(msg);
  m.text = msg.text ?? msg.caption ?? "";
  m.entities = msg.entities || msg.caption_entities || [];
  const mentions = getMentions(m.text, m.entities);
  m.mentionedUsernames = mentions.usernames;
  m.mentionedIds = mentions.ids;

  m.isMedia = MEDIA.includes(m.mtype);
  if (m.isMedia) Object.assign(m, mediaInfo(msg, m.mtype));

  const r = msg.reply_to_message;
  m.quoted = r && !r.forum_topic_created ? smsg(chill, r, { botId }) : null;

  m.reply = (text, extra = {}) =>
    chill.sendText(m.chat, text, {
      reply_parameters: { message_id: m.id, allow_sending_without_reply: true },
      message_thread_id: m.threadId,
      ...extra,
    });
  m.react = (emoji = "👍") => chill.react(m.chat, m.id, emoji);
  m.delete = () => chill.deleteMessage(m.chat, m.id);
  m.edit = (text, extra) => chill.editText(m.chat, m.id, text, extra);
  m.forward = (to, extra) => chill.forwardMessage(to, m.chat, m.id, extra);
  m.copy = (to, extra) => chill.copyMessage(to, m.chat, m.id, extra);
  m.download = async () => {
    if (!m.file_id) throw new Error("Este mensaje no tiene ningún archivo");
    return chill.downloadFile(m.file_id);
  };
  return m;
}
