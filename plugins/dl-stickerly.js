import { chillapi, sacarUrl } from "../lib/chillapi.js";

const handler = async (m, { chill, args, usedPrefix, command }) => {
  const url =
    sacarUrl(m, args, /https?:\/\/\S*sticker\.ly\/\S+/i) ||
    (args[0] && !/\s/.test(args[0]) ? args[0] : "");
  if (!url)
    throw `✳️ Manda el enlace del pack (o su código).\n📌 Ejemplo: *${usedPrefix + command} https://sticker.ly/s/XXXXXX*`;

  await m.react("👀");
  const { resultado: r } = await chillapi("/api/descargas/stickerly", { url });
  const stickers = (r.stickers || []).filter((s) => s.url).slice(0, 30);
  if (!stickers.length) throw "❌ Ese pack no tiene stickers o no existe.";

  await m.reply(
    `🧩 *${r.nombre}*\n👤 ${r.autor?.nombre || "desconocido"}\n🔢 ${r.totalStickers} stickers${r.animado ? " · animados" : ""}\n\n_Enviando ${stickers.length}..._`,
  );
  for (const s of stickers)
    await chill
      .sendFile(m.chat, s.url, "sticker.webp", "", m, { type: "sticker" })
      .catch(() => {});
  if (r.zip)
    await chill
      .sendFile(
        m.chat,
        r.zip,
        `${r.nombre || "pack"}.zip`,
        "📦 Pack completo",
        m,
        { type: "document" },
      )
      .catch(() => {});
};

handler.help = ["stickerly <url>"];
handler.tags = ["dl"];
handler.command = ["stickerly", "stickerdl", "stickers"];
handler.description = "Descargar pack de Sticker.ly";
handler.chatAction = "upload_document";
handler.cooldown = 15;

export default handler;
