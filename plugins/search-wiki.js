import { fetchJson } from "../lib/funciones.js";

const handler = async (m, { chill, text, usedPrefix, command }) => {
  if (!text)
    throw `✳️ Escribe qué buscar.\n📌 Ejemplo: *${usedPrefix + command} Daft Punk*`;

  const [, titulos] = await fetchJson(
    `https://es.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(text)}&limit=1&namespace=0&format=json`,
  );
  if (!titulos?.length)
    throw `🔎 No encontré nada en Wikipedia sobre "${text}".`;

  const r = await fetchJson(
    `https://es.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(titulos[0].replace(/ /g, "_"))}`,
  );
  if (r.type === "disambiguation")
    throw `📚 "${r.title}" tiene varios significados. Sé más específico.`;

  const link =
    r.content_urls?.desktop?.page ||
    `https://es.wikipedia.org/wiki/${encodeURIComponent(r.title)}`;
  const cuerpo = `📚 *${r.title}*${r.description ? `\n_${r.description}_` : ""}\n\n${r.extract}\n\n🔗 ${link}`;

  const foto = r.thumbnail?.source || r.originalimage?.source;
  if (foto && cuerpo.length <= 1000) {
    try {
      return await chill.sendFile(m.chat, foto, "wiki.jpg", cuerpo, m, {
        type: "photo",
      });
    } catch {}
  }
  await m.reply(cuerpo, { link_preview_options: { is_disabled: true } });
};

handler.help = ["wiki <texto>"];
handler.tags = ["search"];
handler.command = ["wiki", "wikipedia"];
handler.description = "Buscar en Wikipedia";

export default handler;
