import { chillapi, sacarUrl, limpiarNombre } from "../lib/chillapi.js";

const CFG = {
  tiktok: {
    ruta: "/api/descargas/tiktok",
    patron: /https?:\/\/\S*tiktok\.com\/\S+/i,
    emoji: "🎵",
    nombre: "TikTok",
    ejemplo: "https://vt.tiktok.com/xxxx",
  },
  instagram: {
    ruta: "/api/descargas/instagram",
    patron: /https?:\/\/\S*instagram\.com\/\S+/i,
    emoji: "📸",
    nombre: "Instagram",
    ejemplo: "https://www.instagram.com/reel/xxxx",
  },
  facebook: {
    ruta: "/api/descargas/facebook",
    patron: /https?:\/\/\S*(facebook\.com|fb\.watch|fb\.me)\/\S+/i,
    emoji: "📘",
    nombre: "Facebook",
    ejemplo: "https://www.facebook.com/share/r/xxxx",
  },
  pinterest: {
    ruta: "/api/descargas/pinterest",
    patron: /https?:\/\/\S*(pinterest\.|pin\.it)\/\S+/i,
    emoji: "📌",
    nombre: "Pinterest",
    ejemplo: "https://pin.it/xxxx",
  },
};
const ALIAS = {
  tiktok: "tiktok",
  tt: "tiktok",
  ttdl: "tiktok",
  instagram: "instagram",
  ig: "instagram",
  igdl: "instagram",
  facebook: "facebook",
  fb: "facebook",
  fbdl: "facebook",
  pinterest: "pinterest",
  pin: "pinterest",
};
const tipoTg = (t) =>
  t === "imagen" ? "photo" : t === "audio" ? "audio" : "video";

const handler = async (m, { chill, args, usedPrefix, command }) => {
  const key = ALIAS[command];
  const cfg = CFG[key];
  const url = sacarUrl(m, args, cfg.patron);

  if (key === "pinterest" && !url) {
    if (!args.length)
      throw `✳️ Manda un enlace de Pinterest o escribe qué buscar.\n📌 *${usedPrefix + command} ${cfg.ejemplo}*\n📌 *${usedPrefix + command} gatos*`;
    const { resultados } = await chillapi("/api/buscar/pinterest", {
      q: args.join(" "),
      limite: 10,
    });
    const imgs = (resultados || []).filter((x) => x.imagen).slice(0, 10);
    if (!imgs.length) throw `🔎 Sin imágenes para "${args.join(" ")}".`;
    const media = imgs.map((x, i) => ({
      type: "photo",
      media: x.imagen,
      ...(i === 0 ? { caption: `📌 Pinterest: ${args.join(" ")}` } : {}),
    }));
    try {
      return await chill.sendMediaGroup(m.chat, media, {
        reply_parameters: {
          message_id: m.id,
          allow_sending_without_reply: true,
        },
      });
    } catch {
      for (const x of imgs.slice(0, 5))
        await chill
          .sendFile(
            m.chat,
            x.imagen,
            "pin.jpg",
            x === imgs[0] ? `📌 Pinterest: ${args.join(" ")}` : "",
            m,
            { type: "photo" },
          )
          .catch(() => {});
      return;
    }
  }
  if (!url)
    throw `✳️ Manda el enlace de ${cfg.nombre}.\n📌 Ejemplo: *${usedPrefix + command} ${cfg.ejemplo}*`;

  await m.react("👀");
  const { resultado: r } = await chillapi(cfg.ruta, { url });

  if (key === "pinterest") {
    const cap = `${cfg.emoji} *Pinterest*${r.titulo ? `\n📝 ${r.titulo}` : ""}`;
    return chill.sendFile(
      m.chat,
      r.dlurl,
      `pinterest.${r.tipo === "video" ? "mp4" : "jpg"}`,
      cap,
      m,
      { type: tipoTg(r.tipo) },
    );
  }

  const medios = (r.medios || []).filter((x) => x.url);
  if (!medios.length)
    throw "❌ No encontré nada para descargar (¿la publicación es privada?).";

  if (key === "tiktok") {
    const stats = r.stats
      ? `\n❤️ ${r.stats.likes} · 💬 ${r.stats.comentarios} · 👁️ ${r.stats.vistas}`
      : "";
    const cap = `${cfg.emoji} *TikTok*${r.autor ? `\n👤 ${r.autor}` : ""}${r.titulo ? `\n📝 ${r.titulo.slice(0, 300)}` : ""}${stats}`;
    const video =
      medios.find((x) => /HD/.test(x.calidad)) ||
      medios.find((x) => x.tipo === "video");
    const audio = medios.find((x) => x.tipo === "audio");
    if (video)
      return chill.sendFile(m.chat, video.url, "tiktok.mp4", cap, m, {
        type: "video",
        supports_streaming: true,
      });
    if (audio)
      return chill.sendFile(
        m.chat,
        audio.url,
        limpiarNombre(r.titulo) + ".mp3",
        cap,
        m,
        { type: "audio" },
      );
  }

  const cabeza = `${cfg.emoji} *${cfg.nombre}*${r.titulo ? `\n📝 ${r.titulo.slice(0, 300)}` : ""}`;
  let lista = medios;
  if (key === "facebook") {
    const calidad = (x) => parseInt(x.calidad) || 0;
    const videos = medios
      .filter((x) => x.tipo === "video")
      .sort((a, b) => calidad(b) - calidad(a));
    lista = [videos[0] || medios[0]];
  } else {
    lista = medios.slice(0, 10);
  }
  for (let i = 0; i < lista.length; i++) {
    const it = lista[i];
    const cap =
      i === 0
        ? `${cabeza}${lista.length > 1 ? ` · ${lista.length} archivos` : ""}${it.calidad ? `\n🎚️ ${it.calidad}` : ""}`
        : "";
    await chill.sendFile(
      m.chat,
      it.url,
      `${key}-${i + 1}.${it.tipo === "imagen" ? "jpg" : "mp4"}`,
      cap,
      m,
      { type: tipoTg(it.tipo), supports_streaming: true },
    );
  }
};

handler.help = [
  "tiktok <url>",
  "instagram <url>",
  "facebook <url>",
  "pinterest <url>",
];
handler.tags = ["dl"];
handler.command = Object.keys(ALIAS);
handler.description = "Descargar de redes sociales";
handler.chatAction = "upload_video";
handler.cooldown = 8;

export default handler;
