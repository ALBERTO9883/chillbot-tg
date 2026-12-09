import { chillapi, sacarUrl, limpiarNombre } from "../lib/chillapi.js";
import { getBuffer, formatBytes } from "../lib/funciones.js";

const PATRON =
  /https?:\/\/(?:music\.|www\.|m\.)?(?:youtube\.com\/(?:watch\?\S*v=|shorts\/)|youtu\.be\/)[\w-]{6,}\S*/i;
const MAX_SUBIDA = 50 * 1024 * 1024;
const BITRATES = ["128", "192", "320"];
const BUSCAR = ["ytmsearch", "ytmusicsearch", "ytmbuscar"];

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
  let buf = null;
  try {
    buf = await getBuffer(r.dlurl, { timeout: 180_000 });
  } catch {}
  if (!buf)
    return m.reply(
      `❌ No pude bajar el audio.\n\n🔗 Descárgalo aquí${vence}:\n${r.dlurl}`,
    );
  if (buf.length > MAX_SUBIDA)
    return m.reply(
      `📦 El audio pesa ${formatBytes(buf.length)} y Telegram no deja que los bots suban más de 50 MB.\n\n🔗 Descárgalo aquí${vence}:\n${r.dlurl}`,
    );
  const nombre = limpiarNombre(
    `${r.artista ? r.artista + " - " : ""}${r.titulo}`,
  );
  await chill.sendFile(m.chat, buf, `${nombre}.mp3`, "", m, {
    type: "audio",
    title: r.titulo,
    performer: r.artista,
    ...(r.duracion_segundos
      ? { duration: Math.round(r.duracion_segundos) }
      : {}),
  });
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
