import { chillapi, sacarUrl } from "../lib/chillapi.js";
import { getBuffer, formatBytes } from "../lib/funciones.js";

const PATRON =
  /https?:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/\S+\/status\/\d+\S*/i;
const MAX_SUBIDA = 50 * 1024 * 1024;

const aBytes = (t = "") => {
  const m = String(t).match(/([\d.]+)\s*(KB|MB|GB)/i);
  return m
    ? parseFloat(m[1]) * 1024 ** { KB: 1, MB: 2, GB: 3 }[m[2].toUpperCase()]
    : 0;
};
const alto = (v) => parseInt(String(v.resolucion || "").match(/\d+/)?.[0]) || 0;

const handler = async (m, { chill, args, usedPrefix, command }) => {
  const url = sacarUrl(m, args, PATRON);
  if (!url)
    throw `✳️ Manda el enlace del post de X (Twitter).\n📌 Ejemplo: *${usedPrefix + command} https://x.com/usuario/status/123456789*`;

  await m.react("⏳");
  const { resultado: r } = await chillapi(
    "/api/descargas/x",
    { url },
    { timeout: 120_000 },
  );
  const videos = (r?.video || [])
    .filter((v) => v.dlurl)
    .sort((a, b) => alto(b) - alto(a));
  if (!videos.length)
    throw "❌ Ese post no tiene video para descargar (o es privado).";

  const v =
    videos.find((x) => !aBytes(x.peso) || aBytes(x.peso) <= MAX_SUBIDA) ||
    videos[videos.length - 1];
  const datos = [
    ["AUTOR", r.autor?.usuario || r.autor?.nombre],
    ["DURACIÓN", v.duracion],
    ["CALIDAD", [v.resolucion, v.calidad].filter(Boolean).join(" · ")],
    ["PESO", v.peso],
  ]
    .filter(([, x]) => x)
    .map(([k, x]) => `- \`${k}\` ${chill.nt(String(x))}`)
    .join("\n");
  const texto = r.texto ? `\n\n📝 ${chill.nt(r.texto.slice(0, 400))}` : "";
  const info = `𝕏 *${chill.nt(r.autor?.nombre || "Post de X")}*\n${datos}${texto}`;

  let buf = null;
  if (!aBytes(v.peso) || aBytes(v.peso) <= MAX_SUBIDA)
    try {
      buf = await getBuffer(v.dlurl, { timeout: 180_000 });
    } catch {}
  if (!buf || buf.length > MAX_SUBIDA) {
    const motivo = buf
      ? `📦 El video pesa ${formatBytes(buf.length)} y Telegram no deja que los bots suban más de 50 MB.`
      : aBytes(v.peso) > MAX_SUBIDA
        ? `📦 El video pesa ${v.peso} y Telegram no deja que los bots suban más de 50 MB.`
        : "❌ No pude bajar el video.";
    return m.reply(`${info}\n\n${motivo}\n\n🔗 Descárgalo aquí:\n${v.dlurl}`, {
      link_preview_options: { is_disabled: true },
    });
  }
  await chill.sendFile(m.chat, buf, `x-${r.id || "video"}.mp4`, info, m, {
    type: "video",
    supports_streaming: true,
    ...(v.duracion_segundos
      ? { duration: Math.round(v.duracion_segundos) }
      : {}),
  });
};

handler.help = ["x <enlace>"];
handler.tags = ["dl"];
handler.command = ["x", "twitter", "xdl", "tw", "twdl"];
handler.description = "Descargar videos de X (Twitter)";
handler.chatAction = "upload_video";
handler.cooldown = 8;

export default handler;
