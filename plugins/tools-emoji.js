import { chillapi } from "../lib/chillapi.js";

const primerEmoji = (t = "") =>
  [...t].find((ch) => /\p{Extended_Pictographic}/u.test(ch));

const handler = async (m, { chill, text, usedPrefix, command }) => {
  const emoji = primerEmoji(text);
  if (!emoji)
    throw `✳️ Escribe un emoji.\n📌 Ejemplo: *${usedPrefix + command} 🐱*`;

  if (/animoji/.test(command)) {
    const { resultado: r } = await chillapi("/api/tools/animoji", { emoji });
    if (!r.gif && !r.webp) throw "❌ Ese emoji no tiene versión animada.";
    return chill.sendFile(
      m.chat,
      r.gif || r.webp,
      "animoji.gif",
      `✨ *${emoji}* animado`,
      m,
      { type: "animation" },
    );
  }

  const { resultado: r } = await chillapi("/api/tools/semoji", { emoji });
  const imgs = r.imagenes || {};
  const orden = [
    "apple",
    "google",
    "samsung",
    "whatsapp",
    "twitter",
    "facebook",
    "microsoft",
  ];
  const media = orden
    .filter((k) => imgs[k])
    .map((k) => ({ type: "photo", media: imgs[k] }));
  if (!media.length) throw "❌ No encontré imágenes de ese emoji.";
  media[0].caption = `😀 *${emoji}* en ${media.length} estilos`;

  try {
    await chill.sendMediaGroup(m.chat, media.slice(0, 10), {
      reply_parameters: { message_id: m.id, allow_sending_without_reply: true },
    });
  } catch {
    for (const im of media.slice(0, 7))
      await chill
        .sendFile(m.chat, im.media, "emoji.png", im.caption || "", m, {
          type: "photo",
        })
        .catch(() => {});
  }
};

handler.help = ["semoji <emoji>", "animoji <emoji>"];
handler.tags = ["tools"];
handler.command = ["semoji", "emoji", "animoji"];
handler.description = "Emoji en varios estilos o animado";
handler.chatAction = "upload_photo";
handler.cooldown = 5;

export default handler;
