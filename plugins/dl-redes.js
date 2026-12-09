import fs from "fs";
import os from "os";
import path from "path";
import { execFile } from "child_process";
import { InputFile } from "grammy";
import { chillapi, sacarUrl, limpiarNombre } from "../lib/chillapi.js";
import { formatBytes } from "../lib/funciones.js";
import { sniff } from "../src/chill.js";
import { waToHtml } from "../src/format.js";

const CFG = {
  tiktok: {
    ruta: "/api/descargas/tiktok",
    respaldo: "/api/descargas/tiktok2",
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
    referer: "https://www.instagram.com/",
  },
  facebook: {
    ruta: "/api/descargas/facebook",
    patron: /https?:\/\/\S*(facebook\.com|fb\.watch|fb\.me)\/\S+/i,
    emoji: "📘",
    nombre: "Facebook",
    ejemplo: "https://www.facebook.com/share/r/xxxx",
    referer: "https://www.facebook.com/",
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

const MAX_SUBIDA = 50 * 1024 * 1024;
const NAVEGADOR =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";

const handler = async (m, { chill, args, usedPrefix, command }) => {
  const nt = typeof chill.nt === "function" ? chill.nt : (t) => t;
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
      ...(i === 0 ? { caption: `📌 Pinterest: ${nt(args.join(" "))}` } : {}),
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
            x === imgs[0] ? `📌 Pinterest: ${nt(args.join(" "))}` : "",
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
  let r;
  try {
    ({ resultado: r } = await chillapi(
      cfg.ruta,
      { url },
      { timeout: 120_000 },
    ));
  } catch (e) {
    if (!cfg.respaldo)
      throw typeof e === "string" ? `${e}\n_(falló la API: ${cfg.ruta})_` : e;
  }
  if (cfg.respaldo && !(r?.medios || []).some((x) => x.url)) {
    try {
      ({ resultado: r } = await chillapi(
        cfg.respaldo,
        { url },
        { timeout: 120_000 },
      ));
    } catch (e) {
      throw typeof e === "string"
        ? `${e}\n_(fallaron las APIs: ${cfg.ruta} y ${cfg.respaldo})_`
        : e;
    }
  }

  if (key === "pinterest") {
    const cap = `${cfg.emoji} *Pinterest*${r.titulo ? `\n📝 ${nt(r.titulo)}` : ""}`;
    return chill.sendFile(
      m.chat,
      r.dlurl,
      `pinterest.${r.tipo === "video" ? "mp4" : "jpg"}`,
      cap,
      m,
      { type: tipoTg(r.tipo) },
    );
  }

  const medios = (r?.medios || []).filter((x) => x.url);
  if (!medios.length)
    throw "❌ No encontré nada para descargar (¿la publicación es privada?).";

  if (key === "tiktok") {
    const partes = r.stats
      ? [
          r.stats.likes && `❤️ ${r.stats.likes}`,
          r.stats.comentarios && `💬 ${r.stats.comentarios}`,
          r.stats.vistas && `👁️ ${r.stats.vistas}`,
        ].filter(Boolean)
      : [];
    const stats = partes.length ? `\n${partes.join(" · ")}` : "";
    const cap = `${cfg.emoji} *TikTok*${r.autor ? `\n👤 ${nt(r.autor)}` : ""}${r.titulo ? `\n📝 ${nt(r.titulo.slice(0, 300))}` : ""}${stats}`;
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

  const hilo = m.threadId ? { message_thread_id: m.threadId } : {};
  const subiendo = () =>
    chill.sendChatAction(m.chat, "upload_video", hilo).catch(() => {});
  const latido = setInterval(subiendo, 4500);
  try {
    const cabeza = `${cfg.emoji} *${cfg.nombre}*${r.titulo ? `\n📝 ${nt(r.titulo.slice(0, 300))}` : ""}`;
    const items =
      key === "facebook"
        ? [await mejorVideoFacebook(medios, cfg)]
        : await mediosInstagram(medios, cfg);
    const listos = items.filter((x) => x && !x.error);

    if (!listos.length) {
      const lista = candidatos(medios);
      const primero = lista.find((x) => x.tipo !== "audio") || lista[0];
      if (primero) {
        const ok = await chill
          .sendFile(
            m.chat,
            primero.url,
            `${key}.${primero.tipo === "imagen" ? "jpg" : "mp4"}`,
            cabeza,
            m,
            { type: tipoTg(primero.tipo), supports_streaming: true },
          )
          .then(
            () => true,
            () => false,
          );
        if (ok) return;
      }
      const motivo =
        items.find((x) => x?.error)?.error || "el enlace ya no sirve";
      throw `❌ ${cfg.nombre} no dejó descargar el archivo (${motivo}).\n💡 _Los enlaces de la API vencen rápido: intenta otra vez en un momento._`;
    }

    const omitidos = items.length - listos.length;
    const aviso = omitidos
      ? `\n⚠️ ${omitidos} archivo${omitidos > 1 ? "s" : ""} no se pudo bajar`
      : "";
    const detalle = (x) =>
      [
        x.calidad && `🎚️ ${x.calidad}`,
        x.dur && `⏱️ ${duracion(x.dur)}`,
        `📦 ${formatBytes(x.buf.length)}`,
      ]
        .filter(Boolean)
        .join(" · ");

    if (listos.length === 1) {
      const x = listos[0];
      return chill.sendFile(
        m.chat,
        x.buf,
        `${key}.${x.tipo === "imagen" ? "jpg" : "mp4"}`,
        `${cabeza}\n${detalle(x)}${aviso}`,
        m,
        opcionesTelegram(x),
      );
    }

    for (let i = 0; i < listos.length; i += 10) {
      const grupo = listos.slice(i, i + 10);
      const cap =
        i === 0
          ? waToHtml(`${cabeza} · ${listos.length} archivos${aviso}`)
          : undefined;
      const media = grupo.map((x, j) => ({
        type: x.tipo === "imagen" ? "photo" : "video",
        media: new InputFile(
          x.buf,
          `${key}-${i + j + 1}.${x.tipo === "imagen" ? "jpg" : "mp4"}`,
        ),
        ...opcionesTelegram(x),
        ...(j === 0 && cap ? { caption: cap, parse_mode: "HTML" } : {}),
      }));
      try {
        await chill.sendMediaGroup(m.chat, media, {
          ...hilo,
          ...(i === 0
            ? {
                reply_parameters: {
                  message_id: m.id,
                  allow_sending_without_reply: true,
                },
              }
            : {}),
        });
      } catch {
        for (const [j, x] of grupo.entries()) {
          const c =
            i + j === 0 ? `${cabeza} · ${listos.length} archivos${aviso}` : "";
          await chill
            .sendFile(
              m.chat,
              x.buf,
              `${key}-${i + j + 1}.${x.tipo === "imagen" ? "jpg" : "mp4"}`,
              c,
              m,
              opcionesTelegram(x),
            )
            .catch(() => {});
        }
      }
    }
  } finally {
    clearInterval(latido);
  }
};

function candidatos(medios) {
  const base = global.APIs?.chillbot || "https://chillbotweb.vercel.app";
  return medios
    .map((x) => {
      let u = String(x.url || "")
        .trim()
        .replace(/&amp;/g, "&")
        .replace(/&#0?38;/g, "&")
        .replace(/ /g, "%20");
      try {
        u = new URL(u, base).href;
      } catch {
        return null;
      }
      if (
        !/^https?:/i.test(u) ||
        x.render ||
        x.shouldRender ||
        /render\.php|[?&]render=/i.test(u)
      )
        return null;
      return { ...x, url: u };
    })
    .filter(Boolean);
}

const altura = (c = "") =>
  parseInt(String(c).match(/(\d{3,4})\s*p?/i)?.[1]) ||
  (/HD/i.test(c) ? 720 : /SD/i.test(c) ? 360 : 0);

async function mejorVideoFacebook(medios, cfg) {
  const lista = candidatos(medios);
  const videos = lista
    .filter((x) => x.tipo !== "audio" && x.tipo !== "imagen")
    .sort((a, b) => altura(b.calidad) - altura(a.calidad));
  const pista = lista.find((x) => x.tipo === "audio");
  let sinAudio = null;
  let error = null;
  for (const v of videos.slice(0, 4)) {
    const x = await bajarMedio(v, cfg);
    if (x.error) {
      error = x.error;
      continue;
    }
    if (x.tipo !== "video") continue;
    if (!x.audio && pista) {
      const a = await descargar(pista.url, cfg).catch(() => null);
      if (a) {
        const unido = await prepararVideo(x.original, a).catch(() => null);
        if (unido?.audio) return { ...x, ...unido };
      }
    }
    if (x.audio || !(await tieneFfmpeg())) return x;
    sinAudio ||= x;
  }
  return sinAudio || { error: error || "sin video válido" };
}

async function mediosInstagram(medios, cfg) {
  const out = [];
  for (const x of candidatos(medios).slice(0, 10))
    out.push(await bajarMedio(x, cfg));
  return out;
}

async function bajarMedio(it, cfg) {
  try {
    const buf = await descargar(it.url, cfg);
    const s = sniff(buf);
    if (s.type === "photo" || s.type === "sticker")
      return { tipo: "imagen", buf, calidad: it.calidad };
    if (s.type !== "video")
      return { error: "la API dio un enlace que no es video ni foto" };
    let listo;
    try {
      listo = await prepararVideo(buf);
    } catch (e) {
      if (e.message === "sin pista de video")
        return { error: "el archivo no trae video" };
      listo = { buf, dur: duracionMp4(buf), audio: true };
    }
    if (listo.buf.length > MAX_SUBIDA)
      return {
        error: `pesa ${formatBytes(listo.buf.length)} y el límite de Telegram es 50 MB`,
      };
    return { tipo: "video", calidad: it.calidad, original: buf, ...listo };
  } catch (e) {
    return { error: typeof e === "string" ? e : e.message };
  }
}

function opcionesTelegram(x) {
  if (x.tipo === "imagen") return { type: "photo" };
  return {
    type: "video",
    supports_streaming: true,
    ...(x.dur ? { duration: Math.round(x.dur) } : {}),
    ...(x.w && x.h ? { width: x.w, height: x.h } : {}),
    ...(x.thumb ? { thumbnail: new InputFile(x.thumb, "miniatura.jpg") } : {}),
  };
}

async function descargar(url, cfg, timeout = 90_000) {
  const variantes = [
    {
      "user-agent": NAVEGADOR,
      accept: "*/*",
      "accept-language": "es-ES,es;q=0.9,en;q=0.8",
      referer: cfg.referer,
    },
    { "user-agent": NAVEGADOR, accept: "*/*" },
    { "user-agent": "Mozilla/5.0" },
  ];
  let ultimo = "sin respuesta";
  for (const headers of variantes) {
    let res;
    try {
      res = await fetch(url, {
        headers,
        redirect: "follow",
        signal: AbortSignal.timeout(timeout),
      });
    } catch (e) {
      ultimo =
        e.name === "TimeoutError" ? "tardó demasiado" : "no se pudo conectar";
      continue;
    }
    if (!res.ok) {
      ultimo = `error ${res.status}`;
      res.body?.cancel().catch(() => {});
      continue;
    }
    const largo = Number(res.headers.get("content-length")) || 0;
    if (largo > MAX_SUBIDA * 1.5) {
      res.body?.cancel().catch(() => {});
      throw `pesa ${formatBytes(largo)} y el límite de Telegram es 50 MB`;
    }

    const partes = [];
    let total = 0;
    for await (const chunk of res.body) {
      total += chunk.length;
      if (total > MAX_SUBIDA * 1.5)
        throw `pesa más de ${formatBytes(MAX_SUBIDA)} y el límite de Telegram es 50 MB`;
      partes.push(chunk);
    }
    if (total < 1024) {
      ultimo = "archivo vacío";
      continue;
    }
    return Buffer.concat(partes);
  }
  throw ultimo;
}

const ejecutar = (cmd, args, timeout = 120_000) =>
  new Promise((res, rej) =>
    execFile(cmd, args, { timeout, maxBuffer: 8 * 1024 * 1024 }, (e, stdout) =>
      e ? rej(e) : res(stdout),
    ),
  );

let ffmpegOk;
function tieneFfmpeg() {
  if (ffmpegOk === undefined) {
    ffmpegOk = Promise.all([
      ejecutar("ffmpeg", ["-version"], 10_000),
      ejecutar("ffprobe", ["-version"], 10_000),
    ]).then(
      () => true,
      () => false,
    );
  }
  return ffmpegOk;
}

async function prepararVideo(buf, audioBuf = null) {
  if (!(await tieneFfmpeg()))
    return { buf, dur: duracionMp4(buf), audio: true };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "chillbot-"));
  try {
    const ent = path.join(dir, "in.mp4");
    const sal = path.join(dir, "out.mp4");
    const min = path.join(dir, "thumb.jpg");
    fs.writeFileSync(ent, buf);
    const args = ["-y", "-v", "error", "-i", ent];
    if (audioBuf) {
      fs.writeFileSync(path.join(dir, "a.m4a"), audioBuf);
      args.push(
        "-i",
        path.join(dir, "a.m4a"),
        "-map",
        "0:v:0",
        "-map",
        "1:a:0",
        "-shortest",
      );
    } else {
      args.push("-map", "0:v:0?", "-map", "0:a:0?");
    }
    args.push("-c", "copy", "-movflags", "+faststart", sal);
    await ejecutar("ffmpeg", args);

    const info = JSON.parse(
      await ejecutar(
        "ffprobe",
        [
          "-v",
          "error",
          "-show_entries",
          "format=duration:stream=codec_type,width,height",
          "-of",
          "json",
          sal,
        ],
        30_000,
      ),
    );
    const v = (info.streams || []).find((s) => s.codec_type === "video");
    if (!v) throw new Error("sin pista de video");
    const dur = parseFloat(info.format?.duration) || 0;
    const audio = (info.streams || []).some((s) => s.codec_type === "audio");

    let thumb = null;
    await ejecutar(
      "ffmpeg",
      [
        "-y",
        "-v",
        "error",
        "-ss",
        String(Math.min(1, dur / 2)),
        "-i",
        sal,
        "-frames:v",
        "1",
        "-vf",
        "scale='min(320,iw)':-2",
        "-q:v",
        "5",
        min,
      ],
      30_000,
    )
      .then(() => {
        const t = fs.readFileSync(min);
        if (t.length < 200 * 1024) thumb = t;
      })
      .catch(() => {});

    return {
      buf: fs.readFileSync(sal),
      dur,
      w: v.width,
      h: v.height,
      audio,
      thumb,
    };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function duracionMp4(buf) {
  const buscar = (ini, fin, tipo) => {
    for (let i = ini; i + 8 <= fin; ) {
      let size = buf.readUInt32BE(i);
      if (size === 1 && i + 16 <= fin)
        size = Number(buf.readBigUInt64BE(i + 8));
      else if (size === 0) size = fin - i;
      if (size < 8) return null;
      if (buf.toString("latin1", i + 4, i + 8) === tipo)
        return [i, Math.min(i + size, fin)];
      i += size;
    }
    return null;
  };
  try {
    const moov = buscar(0, buf.length, "moov");
    const mvhd = moov && buscar(moov[0] + 8, moov[1], "mvhd");
    if (!mvhd) return 0;
    const p = mvhd[0] + 8;
    const v1 = buf[p] === 1;
    const escala = buf.readUInt32BE(p + (v1 ? 20 : 12));
    const dur = v1
      ? Number(buf.readBigUInt64BE(p + 24))
      : buf.readUInt32BE(p + 16);
    return escala ? dur / escala : 0;
  } catch {
    return 0;
  }
}

const duracion = (s) => {
  const t = Math.round(s);
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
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
