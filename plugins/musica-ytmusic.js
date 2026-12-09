import fs from "fs";
import path from "path";
import { Readable, Transform } from "stream";
import { pipeline } from "stream/promises";
import { fileURLToPath } from "url";
import { chillapi, sacarUrl, limpiarNombre } from "../lib/chillapi.js";
import { formatBytes } from "../lib/funciones.js";

const PATRON =
  /https?:\/\/(?:music\.|www\.|m\.)?(?:youtube\.com\/(?:watch\?\S*v=|shorts\/)|youtu\.be\/)[\w-]{6,}\S*/i;
const BITRATES = ["128", "192", "320"];
const BUSCAR = ["ytmsearch", "ytmusicsearch", "ytmbuscar"];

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

const corto = (s, n) => {
  const t = String(s ?? "").trim();
  return t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t;
};

function botonesCopiar(lista) {
  const botones = lista
    .map((r, i) => ({ r, n: i + 1 }))
    .filter((x) => x.r.enlace && x.r.enlace.length <= 256)
    .map((x) => ({
      text: `📋 ${x.n}. ${corto(x.r.titulo, 18)}`,
      copy_text: { text: x.r.enlace },
    }));
  const filas = [];
  for (let i = 0; i < botones.length; i += 2)
    filas.push(botones.slice(i, i + 2));
  return filas.length ? { inline_keyboard: filas } : undefined;
}

async function buscar(m, chill, q, usedPrefix) {
  const { resultados } = await chillapi("/api/buscar/ytmusic", {
    q,
    limite: 10,
  });
  if (!resultados?.length)
    throw `🔎 Sin resultados en YouTube Music para "${chill.nt(q)}".`;
  const textos = resultados.map(
    (r, i) =>
      `*${i + 1}. ${chill.nt(r.titulo)}*\n   👤 ${chill.nt(r.artista || "Desconocido")}${r.album ? ` · 💿 ${chill.nt(r.album)}` : ""}${r.duracion ? ` · ⏱️ ${r.duracion}` : ""}${r.anio ? ` · 📅 ${r.anio}` : ""}\n   🔗 ${r.enlace}`,
  );
  const teclado = botonesCopiar(resultados);
  await m.reply(
    `🎶 *YouTube Music:* ${chill.nt(q)}\n\n${textos.join("\n\n")}\n\n💡 _Descárgala con ${usedPrefix}ytmusic <enlace>_`,
    {
      link_preview_options: { is_disabled: true },
      ...(teclado ? { reply_markup: teclado } : {}),
    },
  );
}

async function descargar(m, chill, url, bitrate) {
  await m.react("⏳");
  const { resultado: r } = await chillapi(
    "/api/descargas/ytmusic",
    { url, bitrate },
    { timeout: 180_000 },
  );
  if (!r?.dlurl) throw "❌ La API no devolvió el audio.";
  const info =
    `🎶 *${chill.nt(r.titulo || "YouTube Music")}*\n` +
    [
      ["ARTISTA", r.artista],
      ["ÁLBUM", r.album],
      ["DURACIÓN", r.duracion],
      ["CALIDAD", r.bitrate && `${r.bitrate} kbps`],
    ]
      .filter(([, v]) => v)
      .map(([k, v]) => `- \`${k}\` ${chill.nt(String(v))}`)
      .join("\n");
  if (r.portada)
    await chill
      .sendFile(m.chat, r.portada, "portada.jpg", info, m, { type: "photo" })
      .catch(() => m.reply(info));
  else await m.reply(info);

  const vence = r.vence_en_minutos
    ? ` (vence en ${r.vence_en_minutos} min)`
    : "";
  const d = await bajar(r.dlurl, "mp3", limiteDe(chill));
  if (!d)
    return m.reply(
      `❌ No pude bajar el audio.\n\n🔗 Descárgalo aquí${vence}:\n${r.dlurl}`,
    );
  if (d.grande)
    return m.reply(
      `📦 El audio pesa ${formatBytes(d.grande)} y Telegram no deja que este bot suba más de ${textoLimite(chill)}.\n\n🔗 Descárgalo aquí${vence}:\n${r.dlurl}`,
    );
  const nombre = limpiarNombre(
    `${r.artista ? r.artista + " - " : ""}${r.titulo}`,
  );
  try {
    await chill.sendFile(m.chat, d.archivo, `${nombre}.mp3`, "", m, {
      type: "audio",
      title: r.titulo,
      performer: r.artista,
      ...(r.duracion_segundos
        ? { duration: Math.round(r.duracion_segundos) }
        : {}),
    });
  } catch (e) {
    await m.reply(
      `${typeof e === "string" ? e : "❌ No pude subir el audio."}\n\n🔗 Descárgalo aquí${vence}:\n${r.dlurl}`,
    );
  } finally {
    fs.rmSync(d.archivo, { force: true });
  }
}

const handler = async (m, { chill, args, text, usedPrefix, command }) => {
  const url = BUSCAR.includes(command) ? null : sacarUrl(m, args, PATRON);
  if (url) {
    const bitrate = args.find((a) => BITRATES.includes(a));
    return descargar(m, chill, url, bitrate);
  }
  const q = BUSCAR.includes(command) ? text : text.trim();
  if (!q)
    throw `✳️ Escribe qué buscar o manda el enlace de YouTube Music.\n📌 Ejemplo: *${usedPrefix + command} blinding lights*\n📌 Ejemplo: *${usedPrefix}ytmusic https://music.youtube.com/watch?v=xxxx*`;
  return buscar(m, chill, q, usedPrefix);
};

handler.help = ["ytmusic <enlace o búsqueda>", "ytmsearch <texto>"];
handler.tags = ["musica"];
handler.command = ["ytmusic", "ytm", ...BUSCAR];
handler.description = "Buscar y descargar de YouTube Music";
handler.chatAction = "upload_voice";
handler.cooldown = 8;

export default handler;
