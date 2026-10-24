import { chillapi } from "../lib/chillapi.js";
import { formatNumber } from "../lib/funciones.js";

const handler = async (m, { chill, text, args, usedPrefix, command }) => {
  if (!text)
    throw `✳️ Escribe qué buscar.\n📌 Ejemplo: *${usedPrefix + command} ${command === "minecraft" ? "casa moderna" : "daft punk"}*`;

  // ── YouTube ──
  if (/^(youtube|yts|ytsearch|yt)$/.test(command)) {
    const { resultados } = await chillapi("/api/buscar/youtube", {
      q: text,
      limite: 8,
    });
    if (!resultados?.length) throw `🔎 Sin resultados para "${text}".`;
    const lista = resultados.map(
      (r, i) =>
        `*${i + 1}. ${r.titulo}*\n   📺 ${r.canal?.nombre || ""}${r.canal?.verificado ? " ✅" : ""}\n   ⏱️ ${r.duracion} · 👁️ ${r.vistasTexto || formatNumber(r.vistas)} · 📅 ${r.publicado}\n   🔗 ${r.url}`,
    );
    return m.reply(`▶️ *YouTube:* ${text}\n\n${lista.join("\n\n")}`, {
      link_preview_options: { is_disabled: true },
    });
  }

  // ── Minecraft (Bedrock) ──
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
        `*${i + 1}. ${r.nombre}*\n   🧩 ${r.tipo}${r.peso ? ` · 📦 ${r.peso}` : ""}${r.descargas ? ` · ⬇️ ${formatNumber(r.descargas)}` : ""}\n   🔗 ${r.dlurl}`,
    );
    return m.reply(
      `⛏️ *Minecraft:* ${q}\n\n${lista.join("\n\n")}\n\n💡 _Toca un enlace para descargar (addon/textura/skin/mapa)._`,
      { link_preview_options: { is_disabled: true } },
    );
  }

  // ── Pinterest (imágenes) ──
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
      ...(i === 0 ? { caption: `📌 Pinterest: ${text}` } : {}),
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
            im === imgs[0] ? `📌 Pinterest: ${text}` : "",
            m,
            { type: "photo" },
          )
          .catch(() => {});
      return;
    }
  }

  // ── Sticker.ly (packs) ──
  const { resultados } = await chillapi("/api/buscar/stickerly", {
    q: text,
    limite: 10,
  });
  if (!resultados?.length) throw `🔎 Sin packs para "${text}".`;
  const lista = resultados.map(
    (r, i) =>
      `*${i + 1}. ${r.nombre}*\n   👤 ${r.autor?.nombre || "—"} · 🔢 ${r.totalStickers}${r.animado ? " · animado" : ""}\n   🔗 ${r.compartir}`,
  );
  await m.reply(
    `🧩 *Sticker.ly:* ${text}\n\n${lista.join("\n\n")}\n\n💡 _Descarga un pack con ${usedPrefix}stickerly <enlace>_`,
    { link_preview_options: { is_disabled: true } },
  );
};

handler.help = [
  "youtube <texto>",
  "minecraft [tipo] <texto>",
  "stickerlybuscar <texto>",
];
handler.tags = ["search"];
handler.command = [
  "youtube",
  "yts",
  "ytsearch",
  "yt",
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
