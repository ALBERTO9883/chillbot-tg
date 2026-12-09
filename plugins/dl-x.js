import fs from "fs";
import path from "path";
import { Readable, Transform } from "stream";
import { pipeline } from "stream/promises";
import { fileURLToPath } from "url";
import { chillapi, sacarUrl } from "../lib/chillapi.js";
import { formatBytes } from "../lib/funciones.js";

const PATRON =
  /https?:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/\S+\/status\/\d+\S*/i;
const limiteDe = (chill) => chill.limiteSubida?.() ?? 50 * 1024 * 1024;
const textoLimite = (chill) => `${Math.round(limiteDe(chill) / 1048576)} MB`;
const TMP = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "tmp",
);

async function bajar(url, ext, limite) {
  let res;
  try {
    res = await fetch(url, {
      headers: { "user-agent": "ChillBot/1.0 (bot de Telegram)" },
      signal: AbortSignal.timeout(20 * 60_000),
    });
  } catch {
    return null;
  }
  if (!res.ok || !res.body) return null;
  const largo = Number(res.headers.get("content-length")) || 0;
  if (largo > limite) {
    res.body.cancel().catch(() => {});
    return { grande: largo };
  }
  fs.mkdirSync(TMP, { recursive: true });
  const archivo = path.join(
    TMP,
    `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`,
  );
  let total = 0;
  try {
    await pipeline(
      Readable.fromWeb(res.body),
      new Transform({
        transform(parte, _, listo) {
          total += parte.length;
          listo(total > limite ? new Error("grande") : null, parte);
        },
      }),
      fs.createWriteStream(archivo),
    );
  } catch (e) {
    fs.rmSync(archivo, { force: true });
    return e.message === "grande" ? { grande: total } : null;
  }
  return { archivo, peso: total };
}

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
    videos.find((x) => !aBytes(x.peso) || aBytes(x.peso) <= limiteDe(chill)) ||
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

  const d =
    !aBytes(v.peso) || aBytes(v.peso) <= limiteDe(chill)
      ? await bajar(v.dlurl, "mp4", limiteDe(chill))
      : { grande: aBytes(v.peso) };
  if (!d || d.grande) {
    const motivo = d?.grande
      ? `📦 El video pesa ${formatBytes(d.grande)} y Telegram no deja que este bot suba más de ${textoLimite(chill)}.`
      : "❌ No pude bajar el video.";
    return m.reply(`${info}\n\n${motivo}\n\n🔗 Descárgalo aquí:\n${v.dlurl}`, {
      link_preview_options: { is_disabled: true },
    });
  }
  try {
    await chill.sendFile(
      m.chat,
      d.archivo,
      `x-${r.id || "video"}.mp4`,
      info,
      m,
      {
        type: "video",
        supports_streaming: true,
        ...(v.duracion_segundos
          ? { duration: Math.round(v.duracion_segundos) }
          : {}),
      },
    );
  } catch (e) {
    await m.reply(
      `${info}\n\n${typeof e === "string" ? e : "❌ No pude subir el video."}\n\n🔗 Descárgalo aquí:\n${v.dlurl}`,
      { link_preview_options: { is_disabled: true } },
    );
  } finally {
    fs.rmSync(d.archivo, { force: true });
  }
};

handler.help = ["x <enlace>"];
handler.tags = ["dl"];
handler.command = ["x", "twitter", "xdl", "tw", "twdl"];
handler.description = "Descargar videos de X (Twitter)";
handler.chatAction = "upload_video";
handler.cooldown = 8;

export default handler;
