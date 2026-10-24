import { chillapi, sacarUrl, limpiarNombre } from "../lib/chillapi.js";

const SERVICIOS = {
  spotify: {
    ruta: "spotify",
    nombre: "Spotify",
    emoji: "🟢",
    patron:
      /^https?:\/\/(open\.)?spotify\.com\/\S+|^https?:\/\/spotify\.link\/\S+/i,
    ejemplo: "https://open.spotify.com/track/xxxx",
  },
  applemusic: {
    ruta: "applemusic",
    nombre: "Apple Music",
    emoji: "🍎",
    patron: /^https?:\/\/music\.apple\.com\/\S+/i,
    ejemplo: "https://music.apple.com/...?i=xxxx",
  },
  deezer: {
    ruta: "deezer",
    nombre: "Deezer",
    emoji: "🟣",
    patron:
      /^https?:\/\/(www\.)?(deezer\.com|deezer\.page\.link|link\.deezer\.com)\/\S+/i,
    ejemplo: "https://www.deezer.com/track/xxxx",
  },
};
const ALIAS = {
  spotify: "spotify",
  spotifydl: "spotify",
  sp: "spotify",
  applemusic: "applemusic",
  amdl: "applemusic",
  apple: "applemusic",
  deezer: "deezer",
  deezerdl: "deezer",
  dz: "deezer",
};

const handler = async (m, { chill, args, usedPrefix, command }) => {
  const s = SERVICIOS[ALIAS[command]];
  const url = sacarUrl(m, args, s.patron);
  if (!url) {
    throw `✳️ Manda el enlace de ${s.nombre}.\n📌 Ejemplo: *${usedPrefix + command} ${s.ejemplo}*\n💡 _¿No tienes el enlace? Búscala con ${usedPrefix}${s.ruta === "applemusic" ? "applesearch" : s.ruta + "search"}_`;
  }

  await m.react("🎧");
  const { resultado: r } = await chillapi(
    `/api/descargas/${s.ruta}`,
    { url },
    { timeout: 120_000 },
  );
  const audio = r.dlurl || r.m4a;
  if (!audio) throw "❌ La API no devolvió el audio.";

  const info = `${s.emoji} *${r.titulo || "Canción"}*
👤 ${r.artista || "Desconocido"}${r.album ? `\n💿 ${r.album}` : ""}${r.duracion ? `\n⏱️ ${r.duracion}` : ""}${r.anio ? ` · 📅 ${r.anio}` : ""}`;

  if (r.imagen)
    await chill
      .sendFile(m.chat, r.imagen, "portada.jpg", info, m, { type: "photo" })
      .catch(() => m.reply(info));
  else await m.reply(info);

  const ext = !r.dlurl && r.m4a ? "m4a" : "mp3";
  await chill.sendFile(
    m.chat,
    audio,
    `${limpiarNombre(`${r.artista ? r.artista + " - " : ""}${r.titulo}`)}.${ext}`,
    "",
    m,
    {
      type: "audio",
      title: r.titulo,
      performer: r.artista,
    },
  );
};

handler.help = ["spotify <enlace>", "applemusic <enlace>", "deezer <enlace>"];
handler.tags = ["musica"];
handler.command = Object.keys(ALIAS);
handler.description = "Descargar de Spotify, Apple Music o Deezer";
handler.chatAction = "upload_voice";
handler.cooldown = 10;

export default handler;
