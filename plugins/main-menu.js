// Fotos: carpeta media/menu (jpg, png, webp) y/o global.menuImagenes en config.js
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";
import { teclado } from "../src/chill.js";
import { getRole, progressBar } from "../lib/levelling.js";
import { runtime, formatBytes, formatNumber } from "../lib/funciones.js";

const MEDIA_DIR = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "media",
  "menu",
);

const SECCIONES = [
  ["main", "👨🏻‍💻", "Información"],
  ["search", "🔎", "Búsquedas"],
  ["dl", "📥", "Descargas"],
  ["musica", "🎧", "Música"],
  ["stalk", "🕵️", "Stalk"],
  ["anime", "🃏", "Anime"],
  ["rpg", "⭐", "Niveles"],
  ["tools", "🧰", "Herramientas"],
  ["group", "👥", "Grupos"],
  ["owner", "👑", "Dueño"],
];

// ── Imágenes ──
const fileIds = new Map(); // imagen → file_id (cada foto se sube a Telegram una sola vez)
const ultima = new Map(); // chat → última foto mostrada (para no repetir al navegar)

function imagenes() {
  let locales = [];
  try {
    locales = fs
      .readdirSync(MEDIA_DIR)
      .filter((f) => /\.(jpe?g|png|webp)$/i.test(f))
      .sort()
      .map((f) => path.join(MEDIA_DIR, f));
  } catch {}
  return [...locales, ...[global.menuImagenes || []].flat().filter(Boolean)];
}

function elegirImagen(chat) {
  const lista = imagenes();
  if (!lista.length) return null;
  let i = Math.floor(Math.random() * lista.length);
  if (lista.length > 1 && lista[i] === ultima.get(chat))
    i = (i + 1) % lista.length;
  ultima.set(chat, lista[i]);
  if (ultima.size > 2000) ultima.delete(ultima.keys().next().value);
  return lista[i];
}

const guardarId = (img, msg) => {
  const id = msg?.photo?.at?.(-1)?.file_id;
  if (img && id) fileIds.set(img, id);
};

async function conImagen(img, enviar) {
  const cached = img && fileIds.get(img);
  try {
    return await enviar(cached || img);
  } catch (e) {
    if (!cached) throw e;
    fileIds.delete(img);
    return enviar(img);
  }
}

function secciones(plugins, isOwner) {
  const grupos = new Map();
  for (const [, p] of plugins.list()) {
    if (!p || p.disabled || !p.help) continue;
    if (p.owner && !isOwner) continue;
    for (const tag of [p.tags || "otros"].flat()) {
      if (!grupos.has(tag)) grupos.set(tag, []);
      grupos.get(tag).push(...[p.help].flat());
    }
  }
  const conocidas = SECCIONES.filter(([tag]) => grupos.has(tag));
  const nuevas = [...grupos.keys()]
    .filter((t) => !SECCIONES.some(([k]) => k === t))
    .map((t) => [t, "📂", t.charAt(0).toUpperCase() + t.slice(1)]);
  return [...conocidas, ...nuevas].map(([tag, emoji, nombre]) => ({
    tag,
    emoji,
    nombre,
    comandos: grupos.get(tag),
  }));
}

function fechaHora() {
  const now = new Date();
  const opts = (o) => ({ ...o, timeZone: global.zonaHoraria || undefined });
  let hora, fecha;
  try {
    hora = now.toLocaleTimeString(
      "es-MX",
      opts({ hour: "numeric", minute: "2-digit", hour12: true }),
    );
    fecha = now.toLocaleDateString(
      "es-MX",
      opts({ weekday: "long", day: "numeric", month: "long", year: "numeric" }),
    );
  } catch {
    hora = now.toLocaleTimeString("es-MX", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
    fecha = now.toLocaleDateString("es-MX", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }
  return { hora, fecha: fecha.charAt(0).toUpperCase() + fecha.slice(1) };
}

function textoInicio({ name, user, isOwner, db, secs }) {
  const { hora, fecha } = fechaHora();
  const owner = global.owner?.[0];
  const ownerName = Array.isArray(owner) ? owner[1] || owner[0] : owner;
  const totalCmds = secs.reduce((n, s) => n + s.comandos.length, 0);
  const ram = process.memoryUsage().rss;

  return `╭─❍ *${global.botname}* ❍
│ 🕒 *Hora:* ${hora}
│ 📅 *Fecha:* ${fecha}
╰──────────────
╭─❍ *USUARIO*
│ 👤 *Nombre:* ${name}${isOwner ? " 👑" : ""}
│ 🏅 *Rango:* ${getRole(user.level)}
│ ⭐ *Nivel:* ${user.level} · ${progressBar(user.level, user.exp, 8)}
│ 💰 *${global.moneda}:* ${formatNumber(user.coins)}
╰──────────────
╭─❍ *BOT*
│ 👑 *Dueño:* ${ownerName ?? "—"}
│ 🔑 *Prefijos:* ${[global.prefix].flat().join(" ")}
│ 🧩 *Comandos:* ${totalCmds}
│ 👥 *Usuarios:* ${formatNumber(Object.keys(db.data.users).length)}
│ 🧠 *RAM:* ${formatBytes(ram)} · 💻 ${os.platform()}
│ ⏱️ *Activo:* ${runtime(process.uptime() * 1000)}
╰──────────────
👇 _Elige una sección_`;
}

function textoSeccion(secs, i) {
  const s = secs[i];
  const cabeza = `╭─❍ *${s.emoji} ${s.nombre.toUpperCase()}* ❍\n│\n`;
  const pie = `╰──────────────\n📄 _Sección ${i + 1} de ${secs.length}_`;
  let cuerpo = "";
  for (let k = 0; k < s.comandos.length; k++) {
    const linea = `│ ◦ /${s.comandos[k]}\n`;
    // el texto de una foto tiene límite de 1024 caracteres
    if ((cabeza + cuerpo + linea + pie).length > 990) {
      cuerpo += `│ … y ${s.comandos.length - k} más en /menucompleto\n`;
      break;
    }
    cuerpo += linea;
  }
  return cabeza + cuerpo + pie;
}

const tecladoInicio = (secs, uid) => {
  const botones = secs.map((s) => [
    `${s.emoji} ${s.nombre}`,
    `menu:${s.tag}:${uid}`,
  ]);
  const filas = [];
  for (let i = 0; i < botones.length; i += 2)
    filas.push(botones.slice(i, i + 2));
  return teclado(filas);
};

const tecladoSeccion = (secs, i, uid) => {
  const prev = secs[(i - 1 + secs.length) % secs.length];
  const next = secs[(i + 1) % secs.length];
  return teclado([
    [
      [`⬅️ ${prev.emoji}`, `menu:${prev.tag}:${uid}`],
      ["🏠 Inicio", `menu:inicio:${uid}`],
      [`${next.emoji} ➡️`, `menu:${next.tag}:${uid}`],
    ],
  ]);
};

function menuCompleto(secs, usedPrefix) {
  let txt = `╭─❍ *${global.botname}* · menú completo ❍\n`;
  for (const s of secs) {
    txt += `\n*${s.emoji} ${s.nombre.toUpperCase()}*\n`;
    txt += s.comandos.map((c) => `  ◦ ${usedPrefix}${c}`).join("\n") + "\n";
  }
  return txt + `\n_Prefijos: ${[global.prefix].flat().join("  ")}_`;
}

// ── Comando ──
const handler = async (
  m,
  { chill, plugins, user, db, isOwner, usedPrefix, command },
) => {
  const secs = secciones(plugins, isOwner);
  if (command === "menucompleto" || command === "allmenu")
    return m.reply(menuCompleto(secs, usedPrefix));

  const caption = textoInicio({ name: m.name, user, isOwner, db, secs });
  const teclado = tecladoInicio(secs, m.sender);
  const img = elegirImagen(m.chat);
  if (!img) return m.reply(caption, { ...teclado });

  const sent = await conImagen(img, (src) =>
    chill.sendFile(m.chat, src, "menu.jpg", caption, m, {
      type: "photo",
      ...teclado,
    }),
  );
  guardarId(img, sent);
};

// ── Botones ──
handler.action = /^menu:([\w-]+):(-?\d+)$/;
handler.onAction = async (m, { chill, plugins, user, db, isOwner, match }) => {
  const [, tag, uid] = match;
  if (String(m.sender) !== uid)
    return m.answer(
      "🚫 Este menú es de otra persona. Abre el tuyo con /menu",
      true,
    );
  if (!m.message)
    return m.answer("Este menú ya no está disponible, usa /menu", true);

  const secs = secciones(plugins, isOwner);
  let caption;
  let teclado;
  if (tag === "inicio") {
    caption = textoInicio({ name: m.name, user, isOwner, db, secs });
    teclado = tecladoInicio(secs, uid);
  } else {
    const i = secs.findIndex((s) => s.tag === tag);
    if (i < 0) return m.answer("Esa sección ya no existe, usa /menu", true);
    caption = textoSeccion(secs, i);
    teclado = tecladoSeccion(secs, i, uid);
  }

  if (m.message.raw.photo) {
    const img = elegirImagen(m.chat);
    const edited = await conImagen(img, (src) =>
      chill.editPhoto(m.chat, m.id, src, caption, { ...teclado }),
    );
    guardarId(img, edited);
  } else {
    await m.edit(caption, { ...teclado });
  }
  await m.answer();
};

handler.help = ["menu", "menucompleto"];
handler.tags = ["main"];
handler.command = [
  "menu",
  "help",
  "ayuda",
  "start",
  "comandos",
  "menucompleto",
  "allmenu",
];
handler.description = "Ver el menú del bot";
handler.typing = false;

export default handler;
