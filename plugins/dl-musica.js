import { chillapi, sacarUrl, limpiarNombre } from "../lib/chillapi.js";
import { getBuffer, formatBytes } from "../lib/funciones.js";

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

const MAX_SUBIDA = 50 * 1024 * 1024;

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

  const info = `${s.emoji} *${r.titulo ? chill.nt(r.titulo) : "Canción"}*
👤 ${r.artista ? chill.nt(r.artista) : "Desconocido"}${r.album ? `\n💿 ${chill.nt(r.album)}` : ""}${r.duracion ? `\n⏱️ ${r.duracion}` : ""}${r.anio ? ` · 📅 ${r.anio}` : ""}`;

  if (r.imagen)
    await chill
      .sendFile(m.chat, r.imagen, "portada.jpg", info, m, { type: "photo" })
      .catch(() => m.reply(info));
  else await m.reply(info);

  const ext = !r.dlurl && r.m4a ? "m4a" : "mp3";
  const nombre = `${limpiarNombre(`${r.artista ? r.artista + " - " : ""}${r.titulo}`)}.${ext}`;

  let fuente = audio;
  try {
    const buffer = await getBuffer(audio, { timeout: 120_000 });
    if (buffer.length > MAX_SUBIDA) {
      throw `📦 La canción pesa ${formatBytes(buffer.length)} y Telegram no deja que los bots suban más de 50 MB.`;
    }
    fuente = buffer;
  } catch (e) {
    if (typeof e === "string") throw e;
  }

  await chill.sendFile(m.chat, fuente, nombre, "", m, {
    type: "audio",
    title: r.titulo,
    performer: r.artista,
  });
};

handler.help = ["spotify <enlace>", "applemusic <enlace>", "deezer <enlace>"];
handler.tags = ["musica"];
handler.command = Object.keys(ALIAS);
handler.description = "Descargar de Spotify, Apple Music o Deezer";
handler.chatAction = "upload_voice";
handler.cooldown = 10;

export default handler;
