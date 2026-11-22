import { chillapi } from "../lib/chillapi.js";

const CFG = {
  spotify: {
    ruta: "/api/buscar/spotify",
    emoji: "🟢",
    nombre: "Spotify",
    dl: "spotify",
  },
  deezer: {
    ruta: "/api/buscar/deezer",
    emoji: "🎶",
    nombre: "Deezer",
    dl: "deezer",
  },
  applemusic: {
    ruta: "/api/buscar/applemusic",
    emoji: "🍎",
    nombre: "Apple Music",
    dl: "applemusic",
    link: "appleMusic",
  },
};
const ALIAS = {
  spotifybuscar: "spotify",
  buscarspotify: "spotify",
  spotifysearch: "spotify",
  searchspotify: "spotify",
  deezerbuscar: "deezer",
  buscardeezer: "deezer",
  deezersearch: "deezer",
  searchdeezer: "deezer",
  applebuscar: "applemusic",
  buscarapple: "applemusic",
  applesearch: "applemusic",
  searchapple: "applemusic",
};

const handler = async (m, { chill, text, usedPrefix, command }) => {
  const cfg = CFG[ALIAS[command]];
  if (!text)
    throw `✳️ Escribe qué buscar.\n📌 Ejemplo: *${usedPrefix + command} blinding lights*`;

  const { resultados } = await chillapi(cfg.ruta, { q: text, limite: 8 });
  if (!resultados?.length) throw `🔎 Sin resultados para "${chill.nt(text)}".`;

  const lista = resultados.map((r, i) => {
    const link = r[cfg.link] || r.url || r.appleMusic;
    return `*${i + 1}. ${chill.nt(r.titulo)}*\n   👤 ${chill.nt(r.artista)}${r.album ? ` · 💿 ${chill.nt(r.album)}` : ""}${r.duracion ? ` · ⏱️ ${r.duracion}` : ""}\n   🔗 ${link}`;
  });
  await m.reply(
    `${cfg.emoji} *${cfg.nombre}:* ${chill.nt(text)}\n\n${lista.join("\n\n")}\n\n💡 _Descárgala con ${usedPrefix}${cfg.dl} <enlace>_`,
    {
      link_preview_options: { is_disabled: true },
    },
  );
};

handler.help = [
  "spotifysearch <texto>",
  "deezersearch <texto>",
  "applesearch <texto>",
];
handler.tags = ["musica"];
handler.command = Object.keys(ALIAS);
handler.description = "Buscar música";
handler.cooldown = 5;

export default handler;
