import { chillapi } from "../lib/chillapi.js";

const ENLACE = /https?:\/\/\S+/i;

async function buscarLetra(text) {
  const url = text.match(ENLACE)?.[0];
  if (url)
    return (await chillapi("/api/letra2", { url, tipo: "normal" })).resultado;
  try {
    return (await chillapi("/api/letra", { q: text, tipo: "normal" }))
      .resultado;
  } catch (e) {
    try {
      return (await chillapi("/api/letra2", { q: text, tipo: "normal" }))
        .resultado;
    } catch {
      throw e;
    }
  }
}

const handler = async (m, { chill, text, usedPrefix, command }) => {
  if (!text)
    throw `✳️ Escribe la canción (y el artista mejora el resultado) o manda el enlace de la canción.\n📌 Ejemplo: *${usedPrefix + command} one more time daft punk*\n📌 Ejemplo: *${usedPrefix + command} https://open.spotify.com/track/xxxx*`;

  const r = await buscarLetra(text.trim());
  const dur = r.duracion
    ? `${Math.floor(r.duracion / 60)}:${String(Math.round(r.duracion % 60)).padStart(2, "0")}`
    : "";
  const cabeza = `🎵 ${chill.nt(r.titulo)}\n👤 ${chill.nt(r.artista)}${r.album ? `\n💿 ${chill.nt(r.album)}` : ""}${dur ? ` · ⏱️ ${dur}` : ""}`;

  const letra =
    r.letra ||
    (r.versos?.length ? r.versos.map((v) => v.texto).join("\n") : "");
  if (r.instrumental || !letra.trim())
    return m.reply(
      `${cabeza}\n\n🎼 _Es una canción instrumental o sin letra._`,
      { parse_mode: null },
    );

  await chill.sinTraducir(() =>
    m.reply(`${cabeza}\n\n${letra.trim()}`, { parse_mode: null }),
  );
};

handler.help = ["letra <canción o enlace>"];
handler.tags = ["musica"];
handler.command = ["letra", "lyrics", "lyric", "letras"];
handler.description = "Letra de una canción";
handler.cooldown = 4;

export default handler;
