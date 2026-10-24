import { fetchJson } from "../lib/funciones.js";

const handler = async (m, { text, usedPrefix, command }) => {
  if (!text)
    throw `✳️ Escribe el paquete a buscar.\n📌 Ejemplo: *${usedPrefix + command} grammy*`;

  const json = await fetchJson(
    `https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent(text)}&size=5`,
  );
  if (!json.objects?.length) throw `🔎 No encontré paquetes para "${text}".`;

  const lista = json.objects.map(({ package: p }, i) => {
    const fecha = p.date ? new Date(p.date).toLocaleDateString("es-MX") : "?";
    return `*${i + 1}. ${p.name}* \`v${p.version}\`
📝 ${p.description ? p.description.slice(0, 150) : "Sin descripción"}
📅 Actualizado: ${fecha}
🔗 ${p.links?.npm || `https://www.npmjs.com/package/${p.name}`}`;
  });
  await m.reply(`📦 *npm:* ${text}\n\n${lista.join("\n\n")}`, {
    link_preview_options: { is_disabled: true },
  });
};

handler.help = ["npm <paquete>"];
handler.tags = ["search"];
handler.command = ["npm", "npmsearch"];
handler.description = "Buscar paquetes de npm";

export default handler;
