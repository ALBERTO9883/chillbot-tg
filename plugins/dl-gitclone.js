import { fetchJson, formatBytes } from "../lib/funciones.js";

const MAX_KB = 48 * 1024; //Max 50MB

const handler = async (m, { chill, text, usedPrefix, command }) => {
  const match = (text || "").match(
    /(?:github\.com\/)?([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:[/?#].*)?$/i,
  );
  if (!match)
    throw `✳️ Manda el enlace o usuario/repo.\n📌 Ejemplo: *${usedPrefix + command} grammyjs/grammY*`;
  const [, owner, repo] = match;

  const info = await fetchJson(
    `https://api.github.com/repos/${owner}/${repo}`,
    { headers: { accept: "application/vnd.github+json" } },
  ).catch((e) => {
    if (e.status === 404)
      throw `🔎 El repositorio ${owner}/${repo} no existe o es privado.`;
    if (e.status === 403 || e.status === 429)
      throw "⏳ GitHub está limitando las peticiones. Intenta en un rato.";
    throw e;
  });
  if (info.size > MAX_KB)
    throw `📦 El repositorio pesa unos ${formatBytes(info.size * 1024)}: es demasiado grande para mandarlo por Telegram.`;

  await m.react("👀");
  const zip = `https://codeload.github.com/${info.full_name}/zip/refs/heads/${info.default_branch}`;
  await chill.sendFile(
    m.chat,
    zip,
    `${info.name}-${info.default_branch}.zip`,
    `📦 *${info.full_name}*\n🌿 Rama: ${info.default_branch}${info.description ? `\n📝 ${info.description.slice(0, 200)}` : ""}`,
    m,
    {
      type: "document",
    },
  );
};

handler.help = ["gitclone <usuario/repo>"];
handler.tags = ["dl"];
handler.command = ["gitclone", "gitdl"];
handler.description = "Descargar un repo de GitHub";
handler.chatAction = "upload_document";
handler.cooldown = 10;

export default handler;
