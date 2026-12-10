import fs from "fs";
import path from "path";
import { Readable, Transform } from "stream";
import { pipeline } from "stream/promises";
import { fileURLToPath } from "url";
import { chillapi, sacarUrl } from "../lib/chillapi.js";
import { formatBytes, formatNumber } from "../lib/funciones.js";

const PATRON =
  /https?:\/\/(?:www\.)?threads\.(?:com|net)\/@[\w.]+\/post\/[\w-]+\S*/i;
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

const handler = async (m, { chill, args, usedPrefix, command }) => {
  const url = sacarUrl(m, args, PATRON);
  if (!url)
    throw `✳️ Manda el enlace del post de Threads.\n📌 Ejemplo: *${usedPrefix + command} https://www.threads.com/@usuario/post/CODIGO*`;

  await m.react("⏳");
  const { resultado: r } = await chillapi(
    "/api/descargas/threads",
    { url },
    { timeout: 120_000 },
  );
  const medios = (r?.medios || []).filter((x) => x.url).slice(0, 10);
  if (!medios.length)
    throw "❌ Ese post no tiene fotos ni videos para descargar (o es privado).";

  const datos = [
    ["AUTOR", r.autor],
    ["LIKES", r.likes != null ? formatNumber(r.likes) : null],
    ["RESPUESTAS", r.respuestas != null ? formatNumber(r.respuestas) : null],
    ["REPOSTS", r.reposts != null ? formatNumber(r.reposts) : null],
    ["ARCHIVOS", medios.length > 1 ? medios.length : null],
  ]
    .filter(([, x]) => x)
    .map(([k, x]) => `- \`${k}\` ${chill.nt(String(x))}`)
    .join("\n");
  const texto =
    r.texto && r.texto !== "…"
      ? `\n\n📝 ${chill.nt(String(r.texto).slice(0, 400))}`
      : "";
  const info = `🧵 *Threads*\n${datos}${texto}`;

  const fallidos = [];
  let fichaPuesta = false;
  for (const [i, x] of medios.entries()) {
    const caption = fichaPuesta ? "" : info;
    if (x.tipo !== "video") {
      await chill
        .sendFile(m.chat, x.url, `threads-${i + 1}.jpg`, caption, m, {
          type: "photo",
        })
        .then(() => (fichaPuesta = true))
        .catch(() => fallidos.push(x));
      continue;
    }
    const d = await bajar(x.url, "mp4", limiteDe(chill));
    if (!d || d.grande) {
      fallidos.push({
        ...x,
        motivo: d?.grande
          ? `📦 Pesa ${formatBytes(d.grande)} y Telegram no deja que este bot suba más de ${textoLimite(chill)}.`
          : null,
      });
      continue;
    }
    try {
      await chill.sendFile(
        m.chat,
        d.archivo,
        `threads-${i + 1}.mp4`,
        caption,
        m,
        {
          type: "video",
          supports_streaming: true,
        },
      );
      fichaPuesta = true;
    } catch (e) {
      fallidos.push({ ...x, motivo: typeof e === "string" ? e : null });
    } finally {
      fs.rmSync(d.archivo, { force: true });
    }
  }

  if (fallidos.length) {
    const lista = fallidos
      .map(
        (x) =>
          `${x.tipo === "video" ? "🎬" : "🖼️"} ${x.motivo ? `${x.motivo}\n` : ""}${x.url}`,
      )
      .join("\n\n");
    const todos = !fichaPuesta;
    await m.reply(
      `${todos ? `${info}\n\n` : ""}❌ No pude mandar ${todos ? "los archivos" : "algunos archivos"}. Descárgalos aquí:\n\n${lista}`,
      { link_preview_options: { is_disabled: true } },
    );
  }
};

handler.help = ["threads <enlace>"];
handler.tags = ["dl"];
handler.command = ["threads", "thread", "threadsdl", "th"];
handler.description = "Descargar fotos y videos de Threads";
handler.chatAction = "upload_video";
handler.cooldown = 8;

export default handler;
