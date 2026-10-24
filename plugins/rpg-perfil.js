import { xpRange, getRole, progressBar } from "../lib/levelling.js";
import { formatNumber } from "../lib/funciones.js";

const handler = async (m, { db, user }) => {
  const target = m.quoted && !m.quoted.isBot ? m.quoted : null;
  const id = target ? target.sender : m.sender;
  const u = target ? db.user(id, target.name) : user;
  const name = target ? target.name : m.name;

  const { min, xp } = xpRange(u.level);
  const ranking = Object.entries(db.data.users).sort(
    (a, b) => b[1].exp - a[1].exp,
  );
  const pos = ranking.findIndex(([uid]) => uid === String(id)) + 1;

  await m.reply(`╭─❍ *PERFIL* ❍
│ 👤 *${name}*${u.username ? ` (@${u.username})` : ""}
│ 🆔 \`${id}\`
│
│ 🏅 Rango: ${getRole(u.level)}
│ ⭐ Nivel: *${u.level}*
│ ✨ Exp: *${formatNumber(u.exp - min)} / ${formatNumber(xp)}*
│ ${progressBar(u.level, u.exp)}
│ 📈 Exp total: ${formatNumber(u.exp)}
│
│ 💰 ${global.moneda}: *${formatNumber(u.coins)}*
│ 📨 Mensajes: ${formatNumber(u.messages)}
│ ⚡ Comandos usados: ${formatNumber(u.commands)}
│ 🏆 Puesto global: *#${pos || "?"}*
╰───────────────`);
};

handler.help = ["perfil", "nivel"];
handler.tags = ["rpg"];
handler.command = ["perfil", "profile", "me", "nivel", "level", "lvl"];
handler.description = "Tu nivel, experiencia y monedas";

export default handler;
