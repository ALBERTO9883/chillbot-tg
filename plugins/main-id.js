const handler = async (m) => {
  let txt = `🆔 *Tu ID:* \`${m.sender}\``;
  if (!m.isPrivate) txt += `\n💬 *ID de este chat:* \`${m.chat}\``;
  if (m.threadId) txt += `\n🗂️ *ID del tema:* \`${m.threadId}\``;
  if (m.quoted) txt += `\n↩️ *ID de ${m.quoted.name}:* \`${m.quoted.sender}\``;
  txt += "\n\n_Toca un número para copiarlo._";
  await m.reply(txt);
};

handler.help = ["id"];
handler.tags = ["main"];
handler.command = ["id", "myid", "chatid"];
handler.description = "Ver tu ID y el del chat";
handler.cooldown = 1;

export default handler;
