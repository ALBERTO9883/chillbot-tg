import { canLevelUp, findLevel, getRole } from "../lib/levelling.js";

const REWARD_PER_LEVEL = 50;

const handler = async (m, { args, chat, usedPrefix, command }) => {
  const opt = (args[0] || "").toLowerCase();
  if (!["on", "off"].includes(opt)) {
    throw `Uso: *${usedPrefix + command} on* o *${usedPrefix + command} off*\n\nAhora está: ${chat.autolevelup ? "✅ activado" : "❌ desactivado"}`;
  }
  chat.autolevelup = opt === "on";
  await m.reply(
    `⭐ Avisos de subida de nivel ${chat.autolevelup ? "*activados* ✅" : "*desactivados* ❌"} en este chat.`,
  );
};

handler.before = async (m, { user, chat }) => {
  if (m.isChannel || !canLevelUp(user.level, user.exp)) return false;
  const before = user.level;
  user.level = findLevel(user.exp);
  const gained = user.level - before;
  user.coins += gained * REWARD_PER_LEVEL;

  if (chat.autolevelup) {
    const oldRole = getRole(before);
    const newRole = getRole(user.level);
    await m
      .reply(
        `🎉 *¡${m.name} subió de nivel!*

⭐ ${before} ➜ *${user.level}*
🏅 ${newRole}${oldRole !== newRole ? "  _¡nuevo rango!_" : ""}
💰 +${gained * REWARD_PER_LEVEL} ${global.moneda}`,
      )
      .catch(() => {});
  }
  return false;
};

handler.help = ["autolevel on/off"];
handler.tags = ["group"];
handler.command = ["autolevel", "autolevelup"];
handler.description = "Avisos de subida de nivel";
handler.admin = true;

export default handler;
