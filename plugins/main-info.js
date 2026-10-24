import os from "os";
import {
  runtime,
  formatBytes,
  formatNumber,
  escapeHtml,
} from "../lib/funciones.js";

const handler = async (m, { chill, db, plugins, command }) => {
  if (command === "owner" || command === "creador" || command === "dueño") {
    const links = (global.owner || []).map((o) => {
      const [id, name] = Array.isArray(o) ? o : [o, o];
      return `👑 <a href="tg://user?id=${id}">${escapeHtml(name || id)}</a>`;
    });
    return m.reply(
      `<b>Dueño${links.length > 1 ? "s" : ""} de ${escapeHtml(global.botname)}</b>\n\n${links.join("\n")}\n\n<i>Toca el nombre para abrir su perfil.</i>`,
      {
        parse_mode: "HTML",
      },
    );
  }

  if (command === "privacidad" || command === "privacy") {
    return m.reply(`🔒 *Privacidad de ${global.botname}*

• Guardo tu ID de Telegram, tu nombre y tu usuario para el sistema de niveles (exp, nivel, monedas y cuántos mensajes y comandos usas).
• No guardo el contenido de tus mensajes.
• En los grupos guardo solo sus ajustes (antilink, avisos de nivel).
• Los comandos de búsqueda y descarga envían lo que escribes a servicios externos para obtener el resultado.
• Si quieres que borren tus datos, pídeselo al dueño con /owner.`);
  }

  // info
  const me = chill.bot.botInfo;
  const total = plugins
    .list()
    .reduce((n, [, p]) => n + (p?.help ? [p.help].flat().length : 0), 0);
  await m.reply(`🤖 *Información de ${global.botname}*

🪪 *ID:* \`${me.id}\`
🫐 *Usuario:* @${me.username}
👥 *Puede unirse a grupos:* ${me.can_join_groups ? "sí" : "no"}
👀 *Lee todos los mensajes del grupo:* ${me.can_read_all_group_messages ? "sí" : "no (activa esto en @BotFather → /setprivacy → Disable)"}

🧩 *Plugins:* ${plugins.size} · *Comandos:* ${total}
👤 *Usuarios registrados:* ${formatNumber(Object.keys(db.data.users).length)}
💬 *Chats:* ${formatNumber(Object.keys(db.data.chats).length)}
⏱️ *Activo:* ${runtime(process.uptime() * 1000)}
🧠 *RAM:* ${formatBytes(process.memoryUsage().rss)} de ${formatBytes(os.totalmem())}
💻 *Servidor:* ${os.platform()} ${os.arch()} · Node ${process.version}`);
};

handler.help = ["info", "owner", "privacidad"];
handler.tags = ["main"];
handler.command = [
  "info",
  "infobot",
  "owner",
  "creador",
  "dueño",
  "privacidad",
  "privacy",
];
handler.description = "Información del bot";

export default handler;
