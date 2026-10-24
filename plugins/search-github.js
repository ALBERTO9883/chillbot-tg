import { fetchJson, formatNumber } from "../lib/funciones.js";

const handler = async (m, { text, usedPrefix, command }) => {
  if (!text)
    throw `✳️ Escribe qué repositorio buscar.\n📌 Ejemplo: *${usedPrefix + command} grammy*`;

  const json = await fetchJson(
    `https://api.github.com/search/repositories?q=${encodeURIComponent(text)}&per_page=5`,
    {
      headers: { accept: "application/vnd.github+json" },
    },
  ).catch((e) => {
    if (e.status === 403 || e.status === 429)
      throw "⏳ GitHub limita las búsquedas por minuto. Intenta de nuevo en un rato.";
    throw e;
  });
  if (!json.items?.length) throw `🔎 No encontré repositorios para "${text}".`;

  const lista = json.items.map(
    (r, i) => `*${i + 1}. ${r.full_name}*
⭐ ${formatNumber(r.stargazers_count)} · 🍴 ${formatNumber(r.forks_count)}${r.language ? ` · 💻 ${r.language}` : ""}
📝 ${r.description ? r.description.slice(0, 150) : "Sin descripción"}
🔗 ${r.html_url}`,
  );
  await m.reply(
    `🐙 *GitHub:* ${text}\n_${formatNumber(json.total_count)} resultados_\n\n${lista.join("\n\n")}\n\n💡 _Descárgalo con ${usedPrefix}gitclone usuario/repo_`,
    {
      link_preview_options: { is_disabled: true },
    },
  );
};

handler.help = ["github <texto>"];
handler.tags = ["search"];
handler.command = ["github", "githubsearch", "gitsearch"];
handler.description = "Buscar repositorios en GitHub";

export default handler;
