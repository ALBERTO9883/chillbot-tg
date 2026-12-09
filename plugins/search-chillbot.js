import { chillapi } from "../lib/chillapi.js";
import { formatNumber } from "../lib/funciones.js";

const handler = async (m, { chill, text, args, usedPrefix, command }) => {
  if (!text)
    throw `✳️ Escribe qué buscar.\n📌 Ejemplo: *${usedPrefix + command} ${command === "minecraft" ? "casa moderna" : "daft punk"}*`;

  if (/^(yts|ytsearch)$/.test(command)) {
    const { resultados } = await chillapi("/api/buscar/youtube", {
      q: text,
      limite: 8,
    });
    if (!resultados?.length) throw `🔎 Sin resultados para "${text}".`;
    const lista = resultados.map(
      (r, i) =>
        `*${i + 1}. ${chill.nt(r.titulo)}*\n   📺 ${chill.nt(r.canal?.nombre || "")}${r.canal?.verificado ? " ✅" : ""}\n   ⏱️ ${r.duracion} · 👁️ ${r.vistasTexto || formatNumber(r.vistas)} · 📅 ${r.publicado}\n   🔗 ${r.url}`,
    );
    const botones = resultados
      .map((r, i) => ({ r, n: i + 1 }))
      .filter((x) => /^[\w-]{11}$/.test(x.r.id || ""))
      .map((x) => ({
        text: `⬇️ ${x.n}. ${String(x.r.titulo).slice(0, 18)}`,
        callback_data: `yt:c:${x.r.id}`,
      }));
    const filas = [];
    for (let i = 0; i < botones.length; i += 2)
      filas.push(botones.slice(i, i + 2));
    return m.reply(
      `▶️ *YouTube:* ${chill.nt(text)}\n\n${lista.join("\n\n")}\n\n💡 _Toca un botón para descargarlo, o usa ${usedPrefix}youtube <enlace>_`,
      {
        link_preview_options: { is_disabled: true },
        ...(filas.length ? { reply_markup: { inline_keyboard: filas } } : {}),
      },
    );
  }

  if (command === "minecraft" || command === "mcpe") {
    const tipos = {
      addon: "addon",
      texturas: "textura",
      textura: "textura",
      skin: "skin",
      skins: "skin",
      mapa: "mapa",
      mapas: "mapa",
    };
    const tipo = tipos[(args[0] || "").toLowerCase()];
    const q = tipo ? args.slice(1).join(" ") : text;
    if (!q)
      throw `✳️ Escribe qué buscar.\n📌 Ejemplo: *${usedPrefix + command} casa moderna* o *${usedPrefix + command} textura realista*`;
    const { resultados } = await chillapi("/api/buscar/minecraft", {
      q,
      tipo,
      limite: 6,
    });
    if (!resultados?.length)
      throw `🔎 Sin resultados de Minecraft para "${q}".`;
    const lista = resultados.map(
      (r, i) =>
        `*${i + 1}. ${chill.nt(r.nombre)}*\n   🧩 ${r.tipo}${r.peso ? ` · 📦 ${r.peso}` : ""}${r.descargas ? ` · ⬇️ ${formatNumber(r.descargas)}` : ""}\n   🔗 ${r.dlurl}`,
    );
    return m.reply(
      `⛏️ *Minecraft:* ${chill.nt(q)}\n\n${lista.join("\n\n")}\n\n💡 _Toca un enlace para descargar (addon/textura/skin/mapa)._`,
      { link_preview_options: { is_disabled: true } },
    );
  }

  if (command === "pinterestbuscar") {
    const { resultados } = await chillapi("/api/buscar/pinterest", {
      q: text,
      limite: 10,
    });
    const imgs = (resultados || []).filter((r) => r.imagen).slice(0, 10);
    if (!imgs.length) throw `🔎 Sin imágenes para "${text}".`;
    const media = imgs.map((r, i) => ({
      type: "photo",
      media: r.imagen,
      ...(i === 0 ? { caption: `📌 Pinterest: ${chill.nt(text)}` } : {}),
    }));
    try {
      return await chill.sendMediaGroup(m.chat, media, {
        reply_parameters: {
          message_id: m.id,
          allow_sending_without_reply: true,
        },
      });
    } catch {
      for (const im of imgs.slice(0, 5))
        await chill
          .sendFile(
            m.chat,
            im.imagen,
            "pin.jpg",
            im === imgs[0] ? `📌 Pinterest: ${chill.nt(text)}` : "",
            m,
            { type: "photo" },
          )
          .catch(() => {});
      return;
    }
  }

  const { resultados } = await chillapi("/api/buscar/stickerly", {
    q: text,
    limite: 10,
  });
  if (!resultados?.length) throw `🔎 Sin packs para "${text}".`;
  const lista = resultados.map(
    (r, i) =>
      `*${i + 1}. ${chill.nt(r.nombre)}*\n   👤 ${chill.nt(r.autor?.nombre || "—")} · 🔢 ${r.totalStickers}${r.animado ? " · animado" : ""}\n   🔗 ${r.compartir}`,
  );
  await m.reply(
    `🧩 *Sticker.ly:* ${chill.nt(text)}\n\n${lista.join("\n\n")}\n\n💡 _Descarga un pack con ${usedPrefix}stickerly <enlace>_`,
    { link_preview_options: { is_disabled: true } },
  );
};

handler.help = [
  "ytsearch <texto>",
  "minecraft [tipo] <texto>",
  "stickerlybuscar <texto>",
];
handler.tags = ["search"];
handler.command = [
  "yts",
  "ytsearch",
  "minecraft",
  "mcpe",
  "pinterestbuscar",
  "stickerlybuscar",
  "buscarstickers",
];
handler.description = "Buscar en YouTube, Minecraft, Pinterest, Sticker.ly";
handler.chatAction = "upload_photo";
handler.cooldown = 5;

export default handler;
