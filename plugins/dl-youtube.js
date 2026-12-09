import fs from "fs";
import path from "path";
import { execFile } from "child_process";
import { Readable, Transform } from "stream";
import { pipeline } from "stream/promises";
import { fileURLToPath } from "url";
import { chillapi, sacarUrl, limpiarNombre } from "../lib/chillapi.js";
import { formatBytes, formatNumber } from "../lib/funciones.js";

const PATRON =
  /https?:\/\/(?:www\.|m\.|music\.)?(?:youtube\.com\/(?:watch\?\S*v=|shorts\/|live\/|embed\/)|youtu\.be\/)[\w-]{6,}\S*/i;
const BITRATES = ["128", "192", "320"];
const CALIDADES = [
  "2160p",
  "1440p",
  "1080p",
  "720p",
  "480p",
  "360p",
  "240p",
  "144p",
];
const TARJETA = ["youtube", "ytdl"];
const DIRECTO = {
  play: "audio",
  ytmp3: "audio",
  yta: "audio",
  ytaudio: "audio",
  play2: "video",
  ytmp4: "video",
  ytv: "video",
  ytvideo: "video",
};

const ocupados = new Set();
const calidadesGuardadas = new Map();

const idDe = (url = "") =>
  String(url).match(
    /(?:v=|youtu\.be\/|shorts\/|live\/|embed\/)([\w-]{11})/,
  )?.[1];
const enlaceDe = (id) => `https://www.youtube.com/watch?v=${id}`;

const aBytes = (t = "") => {
  const m = String(t).match(/([\d.]+)\s*(KB|MB|GB)/i);
  return m
    ? parseFloat(m[1]) * 1024 ** { KB: 1, MB: 2, GB: 3 }[m[2].toUpperCase()]
    : 0;
};

const ficha = (chill, emoji, titulo, datos) =>
  `${emoji} *${chill.nt(titulo || "YouTube")}*\n` +
  datos
    .filter(([, v]) => v)
    .map(([k, v]) => `- \`${k}\` ${chill.nt(String(v))}`)
    .join("\n");

const conLink = (r, motivo) =>
  `${motivo}\n\n🔗 Descárgalo aquí${r.vence_en_minutos ? ` (vence en ${r.vence_en_minutos} min)` : ""}:\n${r.dlurl}`;

const menu = (id) => ({
  inline_keyboard: [
    [
      { text: "🎬 Video", callback_data: `yt:v:${id}` },
      { text: "🎧 Audio", callback_data: `yt:a:${id}` },
    ],
  ],
});

const menuAudio = (id) => ({
  inline_keyboard: [
    BITRATES.map((b) => ({
      text: `🎧 ${b} kbps`,
      callback_data: `yt:b:${id}:${b}`,
    })),
    [{ text: "⬅️ Volver", callback_data: `yt:m:${id}` }],
  ],
});

function menuVideo(id, calidades) {
  const botones = calidades.map((c) => ({
    text: `🎬 ${c}`,
    callback_data: `yt:q:${id}:${c}`,
  }));
  const filas = [];
  for (let i = 0; i < botones.length; i += 3)
    filas.push(botones.slice(i, i + 3));
  filas.push([{ text: "⬅️ Volver", callback_data: `yt:m:${id}` }]);
  return { inline_keyboard: filas };
}

const descargando = {
  inline_keyboard: [[{ text: "⏳ Descargando…", callback_data: "yt:x" }]],
};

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

async function infoVideo(id) {
  try {
    const { resultados } = await chillapi("/api/buscar/youtube", {
      q: id,
      limite: 5,
    });
    const v = (resultados || []).find(
      (r) => r.id === id || String(r.url || "").includes(id),
    );
    if (v) return v;
  } catch {}
  try {
    const res = await fetch(
      `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(enlaceDe(id))}`,
      { signal: AbortSignal.timeout(15_000) },
    );
    if (res.ok) {
      const o = await res.json();
      return { titulo: o.title, canal: { nombre: o.author_name } };
    }
  } catch {}
  return {};
}

async function mandarTarjeta(m, chill, id) {
  const v = await infoVideo(id);
  const texto =
    ficha(chill, "▶️", v.titulo, [
      ["CANAL", v.canal?.nombre || v.canal],
      ["DURACIÓN", v.duracion],
      ["VISTAS", v.vistasTexto || (v.vistas ? formatNumber(v.vistas) : "")],
      ["PUBLICADO", v.publicado],
    ]) + "\n\n👇 _Elige cómo descargarlo_";
  const foto = v.miniatura || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  return chill
    .sendFile(m.chat, foto, "miniatura.jpg", texto, m, {
      type: "photo",
      reply_markup: menu(id),
    })
    .catch(() => m.reply(texto, { reply_markup: menu(id) }));
}

async function audio(chill, chat, quoted, url, bitrate, conFicha) {
  const { resultado: r } = await chillapi(
    "/api/descargas/ytmp3",
    { url, bitrate },
    { timeout: 180_000 },
  );
  if (!r?.dlurl) throw "❌ La API no devolvió el audio.";
  const info = ficha(chill, "🎧", r.titulo, [
    ["CANAL", r.canal],
    ["DURACIÓN", r.duracion],
    ["CALIDAD", r.bitrate && `${r.bitrate} kbps`],
  ]);
  if (conFicha)
    await chill
      .sendFile(chat, r.miniatura, "miniatura.jpg", info, quoted, {
        type: "photo",
      })
      .catch(() => chill.reply(chat, info, quoted));
  const d = await bajar(r.dlurl, "mp3", limiteDe(chill));
  if (!d)
    return chill.reply(chat, conLink(r, "❌ No pude bajar el audio."), quoted);
  if (d.grande)
    return chill.reply(
      chat,
      conLink(
        r,
        `📦 El audio pesa ${formatBytes(d.grande)} y Telegram no deja que este bot suba más de ${textoLimite(chill)}.`,
      ),
      quoted,
    );
  try {
    await chill.sendFile(
      chat,
      d.archivo,
      `${limpiarNombre(r.titulo)}.mp3`,
      conFicha ? "" : info,
      quoted,
      {
        type: "audio",
        title: r.titulo,
        performer: r.canal,
        ...(r.duracion_segundos
          ? { duration: Math.round(r.duracion_segundos) }
          : {}),
      },
    );
  } catch (e) {
    await chill.reply(
      chat,
      conLink(r, typeof e === "string" ? e : "❌ No pude subir el audio."),
      quoted,
    );
  } finally {
    fs.rmSync(d.archivo, { force: true });
  }
}

const faltan = new Set();
const ejecutar = (programa, args, timeout) =>
  new Promise((res) =>
    execFile(programa, args, { timeout, maxBuffer: 1 << 20 }, (e, out) => {
      if (e?.code === "ENOENT" && !faltan.size) {
        faltan.add(programa);
        console.log(
          `⚠️  No encontré ffmpeg: los videos de YouTube pueden salir con duración 0:00. Instala ffmpeg en el servidor.`,
        );
      }
      res(e ? null : String(out));
    }),
  );

async function arreglarVideo(archivo) {
  const listo = archivo.replace(/\.mp4$/, "") + "-ok.mp4";
  const ok = await ejecutar(
    "ffmpeg",
    [
      "-v",
      "error",
      "-y",
      "-i",
      archivo,
      "-map",
      "0:v?",
      "-map",
      "0:a?",
      "-c",
      "copy",
      "-movflags",
      "+faststart",
      listo,
    ],
    15 * 60_000,
  );
  if (ok !== null && fs.existsSync(listo) && fs.statSync(listo).size > 0)
    fs.renameSync(listo, archivo);
  else fs.rmSync(listo, { force: true });
  const out = await ejecutar(
    "ffprobe",
    [
      "-v",
      "error",
      "-select_streams",
      "v:0",
      "-show_entries",
      "stream=width,height:format=duration",
      "-of",
      "json",
      archivo,
    ],
    60_000,
  );
  try {
    const j = JSON.parse(out);
    const v = j.streams?.[0] || {};
    const duracion = Math.round(parseFloat(j.format?.duration) || 0);
    return {
      ...(v.width && v.height ? { width: v.width, height: v.height } : {}),
      ...(duracion ? { duration: duracion } : {}),
    };
  } catch {
    return {};
  }
}

async function video(chill, chat, quoted, url, calidad, conFicha) {
  const pedidas = calidad ? [calidad] : ["720p", "480p", "360p"];
  let r;
  for (const c of pedidas) {
    ({ resultado: r } = await chillapi(
      "/api/descargas/ytmp4",
      { url, calidad: c },
      { timeout: 180_000 },
    ));
    if (!r?.dlurl) throw "❌ La API no devolvió el video.";
    const peso = aBytes(r.tamano);
    if (!peso || peso <= limiteDe(chill)) break;
  }
  const info = ficha(chill, "🎬", r.titulo, [
    ["CANAL", r.canal],
    ["DURACIÓN", r.duracion],
    ["CALIDAD", r.calidad],
    ["PESO", r.tamano],
  ]);
  const grande = `📦 El video pesa ${r.tamano} y Telegram no deja que este bot suba más de ${textoLimite(chill)}.`;
  const aviso = (texto) =>
    conFicha
      ? chill
          .sendFile(
            chat,
            r.miniatura,
            "miniatura.jpg",
            `${info}\n\n${texto}`,
            quoted,
            { type: "photo" },
          )
          .catch(() => chill.reply(chat, `${info}\n\n${texto}`, quoted))
      : chill.reply(chat, texto, quoted);
  if (aBytes(r.tamano) > limiteDe(chill)) return aviso(conLink(r, grande));
  const d = await bajar(r.dlurl, "mp4", limiteDe(chill));
  if (!d) return aviso(conLink(r, "❌ No pude bajar el video."));
  if (d.grande) return aviso(conLink(r, grande));
  try {
    const medidas = await arreglarVideo(d.archivo);
    await chill.sendFile(
      chat,
      d.archivo,
      `${limpiarNombre(r.titulo)}.mp4`,
      info,
      quoted,
      {
        type: "video",
        supports_streaming: true,
        ...(r.duracion_segundos
          ? { duration: Math.round(r.duracion_segundos) }
          : {}),
        ...medidas,
      },
    );
  } catch (e) {
    await aviso(
      conLink(r, typeof e === "string" ? e : "❌ No pude subir el video."),
    );
  } finally {
    fs.rmSync(d.archivo, { force: true });
  }
}

async function buscarVideo(q) {
  const { resultados } = await chillapi("/api/buscar/youtube", {
    q,
    limite: 1,
  });
  const v = resultados?.[0];
  if (!v?.url) throw `🔎 Sin resultados en YouTube para "${q}".`;
  return v.url;
}

const handler = async (m, { chill, args, text, usedPrefix, command }) => {
  const url = sacarUrl(m, args, PATRON);

  if (TARJETA.includes(command)) {
    const id = idDe(url);
    if (!id)
      throw `✳️ Manda el enlace de YouTube.\n📌 Ejemplo: *${usedPrefix + command} https://youtu.be/dQw4w9WgXcQ*\n💡 _¿Quieres buscar? Usa ${usedPrefix}ytsearch <texto>_`;
    await m.react("⏳");
    return mandarTarjeta(m, chill, id);
  }

  const modo = DIRECTO[command];
  let destino = url;
  if (!destino) {
    if (!command.startsWith("play"))
      throw `✳️ Manda el enlace de YouTube.\n📌 Ejemplo: *${usedPrefix + command} https://youtu.be/dQw4w9WgXcQ*`;
    if (!text)
      throw `✳️ Escribe el nombre de la canción o del video, o manda el enlace.\n📌 Ejemplo: *${usedPrefix + command} blinding lights*`;
    await m.react("⏳");
    destino = await buscarVideo(text);
  } else await m.react("⏳");

  const opciones = url ? args : [];
  if (modo === "audio")
    return audio(
      chill,
      m.chat,
      m,
      destino,
      opciones.find((a) => BITRATES.includes(a)),
      true,
    );
  const pedida = opciones
    .map((a) => a.toLowerCase().replace(/^(\d{3,4})$/, "$1p"))
    .find((a) => CALIDADES.includes(a));
  return video(chill, m.chat, m, destino, pedida, true);
};

handler.action = /^yt:(v|a|m|b|q|c|x)(?::([\w-]{11}))?(?::(\w+))?$/;
handler.onAction = async (m, { chill, match }) => {
  const [, accion, id, valor] = match;
  if (accion === "x") return m.answer("⏳ Ya se está descargando");
  if (!id) return m.answer();
  const editar = (reply_markup) =>
    chill
      .editMessageReplyMarkup(m.chat, m.id, { reply_markup })
      .catch(() => null);

  if (accion === "c") {
    await m.answer("⏳ Preparando…");
    return mandarTarjeta(
      { chat: m.chat, id: m.id, threadId: m.threadId, reply: m.reply },
      chill,
      id,
    );
  }
  if (accion === "m") {
    await m.answer();
    return editar(menu(id));
  }
  if (accion === "a") {
    await m.answer();
    return editar(menuAudio(id));
  }
  if (accion === "v") {
    let calidades = calidadesGuardadas.get(id);
    if (!calidades) {
      await m.answer("🔎 Buscando calidades…");
      try {
        const { resultado: r } = await chillapi(
          "/api/descargas/ytmp4",
          { url: enlaceDe(id), calidad: "360p" },
          { timeout: 180_000 },
        );
        calidades = (r?.calidades || []).filter((c) => CALIDADES.includes(c));
      } catch (e) {
        return m.reply(
          typeof e === "string" ? e : "❌ No pude ver las calidades.",
        );
      }
      if (!calidades.length) calidades = ["720p", "480p", "360p"];
      calidades.sort((a, b) => parseInt(b) - parseInt(a));
      calidadesGuardadas.set(id, calidades);
      if (calidadesGuardadas.size > 300)
        calidadesGuardadas.delete(calidadesGuardadas.keys().next().value);
    } else await m.answer();
    return editar(menuVideo(id, calidades));
  }

  const clave = `${m.chat}:${m.id}`;
  if (ocupados.has(clave)) return m.answer("⏳ Ya se está descargando");
  const esAudio = accion === "b";
  if (esAudio ? !BITRATES.includes(valor) : !CALIDADES.includes(valor))
    return m.answer();
  ocupados.add(clave);
  await m.answer(
    `⏳ Descargando ${esAudio ? `audio ${valor} kbps` : `video ${valor}`}…`,
  );
  await editar(descargando);
  const citado = { id: m.id, threadId: m.threadId };
  try {
    await chill
      .sendChatAction(m.chat, esAudio ? "upload_voice" : "upload_video")
      .catch(() => {});
    if (esAudio) await audio(chill, m.chat, citado, enlaceDe(id), valor, false);
    else await video(chill, m.chat, citado, enlaceDe(id), valor, false);
  } catch (e) {
    await chill
      .reply(
        m.chat,
        typeof e === "string"
          ? e
          : "❌ No se pudo descargar, intenta otra vez.",
        citado,
      )
      .catch(() => {});
  } finally {
    ocupados.delete(clave);
    const calidades = calidadesGuardadas.get(id);
    await editar(
      esAudio ? menuAudio(id) : calidades ? menuVideo(id, calidades) : menu(id),
    );
  }
};

handler.help = [
  "youtube <enlace>",
  "play <canción o enlace>",
  "play2 <video o enlace>",
  "ytmp3 <enlace> [128|192|320]",
  "ytmp4 <enlace> [720p]",
];
handler.tags = ["dl"];
handler.command = [...TARJETA, ...Object.keys(DIRECTO)];
handler.description = "Descargar audio o video de YouTube";
handler.chatAction = "upload_photo";
handler.cooldown = 10;

export default handler;
