import { fetchJson } from "../lib/funciones.js";

const TIPOS = { waifu: "💮", neko: "🐱", husbando: "🗡️", kitsune: "🦊" };

const handler = async (m, { chill, command }) => {
  const tipo = command.toLowerCase();
  const json = await fetchJson(`https://nekos.best/api/v2/${tipo}`);
  const img = json.results?.[0];
  if (!img?.url) throw "❌ No llegó ninguna imagen, intenta otra vez.";

  const credito = img.artist_name
    ? `\n🎨 ${img.artist_name}${img.source_url ? ` · ${img.source_url}` : ""}`
    : "";
  await chill.sendFile(
    m.chat,
    img.url,
    `${tipo}.png`,
    `${TIPOS[tipo]} *${tipo.charAt(0).toUpperCase() + tipo.slice(1)}*${credito}`,
    m,
    { type: "photo" },
  );
};

handler.help = Object.keys(TIPOS);
handler.tags = ["anime"];
handler.command = Object.keys(TIPOS);
handler.description = "Imágenes anime";
handler.chatAction = "upload_photo";
handler.cooldown = 4;
handler.exp = 2;

export default handler;
