const LINK = /(https?:\/\/|www\.)\S+|\bt\.me\/\S+|chat\.whatsapp\.com\/\S+/i;

const handler = async (m, { args, chat, usedPrefix, command }) => {
  const opt = (args[0] || "").toLowerCase();
  if (!["on", "off"].includes(opt)) {
    throw `Uso: *${usedPrefix + command} on* o *${usedPrefix + command} off*\n\nAhora está: ${chat.antilink ? "✅ activado" : "❌ desactivado"}`;
  }
  chat.antilink = opt === "on";
  await m.reply(
    `🔗 Antilink ${chat.antilink ? "*activado* ✅" : "*desactivado* ❌"}`,
  );
};

handler.before = async (m, { chill, chat, isAdmin, isBotAdmin, isOwner }) => {
  if (!m.isGroup || !chat.antilink || isAdmin || isOwner) return false;
  const hasLink =
    LINK.test(m.text) ||
    m.entities.some((e) => e.type === "url" || e.type === "text_link");
  if (!hasLink || !isBotAdmin) return false;

  await m.delete().catch(() => {});
  await chill
    .sendText(m.chat, `🚫 *${m.name}*, aquí no se permiten enlaces.`, {
      message_thread_id: m.threadId,
    })
    .catch(() => {});
  return true;
};

handler.help = ["antilink on/off"];
handler.tags = ["group"];
handler.command = ["antilink", "antilinks"];
handler.description = "Borrar enlaces de no-admins";
handler.admin = true;

export default handler;
