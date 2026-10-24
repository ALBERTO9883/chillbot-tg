const handler = async (m, { chill, args, usedPrefix, command }) => {
  let target = m.quoted?.sender;
  let name = m.quoted?.name;
  const mention = m.entities.find((e) => e.type === "text_mention");
  if (!target && mention) {
    target = mention.user.id;
    name = mention.user.first_name;
  }
  if (!target && /^\d{5,}$/.test(args[0] || "")) target = Number(args[0]);

  if (!target) {
    throw `✳️ Responde al mensaje de la persona con *${usedPrefix + command}*\n\n_(Telegram no deja que los bots busquen a alguien por @usuario; también sirve su ID numérico.)_`;
  }
  if (target === chill.bot.botInfo.id)
    throw "😅 No me puedo expulsar a mí mismo.";
  if (target < 0) throw "✳️ Ese mensaje es de un canal o de un admin anónimo.";

  const admins = await chill.getAdmins(m.chat);
  if (admins.ids.has(target)) throw "🛡️ No puedo expulsar a un administrador.";
  if (admins.bot && admins.bot.can_restrict_members === false)
    throw "🤖 Me falta el permiso de *restringir miembros*.";

  await chill.banChatMember(m.chat, target);
  await chill.unbanChatMember(m.chat, target, { only_if_banned: true });
  await m.reply(`👢 *${name || target}* fue expulsado del grupo.`);
};

handler.help = ["kick (respondiendo)"];
handler.tags = ["group"];
handler.command = ["kick", "expulsar", "sacar"];
handler.description = "Expulsar a alguien del grupo";
handler.group = true;
handler.admin = true;
handler.botAdmin = true;

export default handler;
