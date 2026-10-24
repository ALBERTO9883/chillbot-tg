import os from "os";
import { runtime, formatBytes } from "../lib/funciones.js";

const handler = async (m, { chill, plugins }) => {
  const start = Date.now();
  const sent = await m.reply("🏓 Midiendo...");
  const ms = Date.now() - start;
  const ram = process.memoryUsage().rss;

  await chill.editText(
    m.chat,
    sent.message_id,
    `🏓 *¡Pong!*

⚡ Velocidad: *${ms} ms*
⏱️ Activo: *${runtime(process.uptime() * 1000)}*
🧠 RAM del bot: *${formatBytes(ram)}*
💻 Servidor: *${os.platform()} ${os.arch()}* · ${formatBytes(os.freemem())} libres
🧩 Plugins: *${plugins.size}*
🟢 Node: *${process.version}*`,
  );
};

handler.help = ["ping"];
handler.tags = ["main"];
handler.command = ["ping", "estado", "status", "velocidad"];
handler.description = "Velocidad y estado del bot";
handler.exp = 2;

export default handler;
