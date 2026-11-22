import { AsyncLocalStorage } from "node:async_hooks";
import { log } from "./colors.js";

export const IDIOMAS = { es: "🇪🇸 Español", en: "🇺🇸 English" };
export const IDIOMA_BASE = "es";

const contexto = new AsyncLocalStorage();
const NT = "⁣";

const CACHE_MAX = 3000;
const cache = new Map();
const MAX_CHUNK = 1500;
const TIMEOUT = 7000;

export const conIdioma = (lang, fn, skip = false) =>
  contexto.run({ lang: lang || IDIOMA_BASE, skip }, fn);

export const idiomaActual = () => contexto.getStore()?.lang || IDIOMA_BASE;

export function fijarIdioma(lang) {
  const store = contexto.getStore();
  if (store) store.lang = lang;
}

export function sinTraducir(fn) {
  const store = contexto.getStore();
  return contexto.run({ lang: store?.lang || IDIOMA_BASE, skip: true }, fn);
}

export const nt = (texto) =>
  texto === undefined || texto === null || texto === ""
    ? texto
    : `${NT}${texto}${NT}`;

const quitarMarcas = (s) =>
  typeof s === "string" && s.includes(NT) ? s.replaceAll(NT, "") : s;

async function pedirTraduccion(texto, a, de) {
  const url = new URL(
    "/api/tools/traducir",
    global.APIs?.chillbot || "https://chillbotweb.vercel.app",
  );
  url.searchParams.set("q", texto);
  url.searchParams.set("a", a);
  url.searchParams.set("de", de);
  const res = await fetch(url, {
    headers: { "user-agent": "ChillBot/1.0 (bot de Telegram)" },
    signal: AbortSignal.timeout(TIMEOUT),
  });
  const json = await res.json();
  const out = json?.resultado?.traducido;
  if (!res.ok || json?.ok === false || typeof out !== "string")
    throw new Error(json?.error || `traductor respondió ${res.status}`);
  return out;
}

function trocear(texto) {
  if (texto.length <= MAX_CHUNK) return [texto];
  const partes = [];
  let actual = "";
  for (const linea of texto.split("\n")) {
    if (actual && (actual + "\n" + linea).length > MAX_CHUNK) {
      partes.push(actual);
      actual = linea;
    } else actual = actual ? actual + "\n" + linea : linea;
  }
  if (actual) partes.push(actual);

  return partes.flatMap((p) =>
    p.length > MAX_CHUNK
      ? p.match(new RegExp(`[\\s\\S]{1,${MAX_CHUNK}}`, "g"))
      : [p],
  );
}

export async function traducir(texto, a = "en", de = IDIOMA_BASE) {
  if (!texto || a === de || !/\p{L}{2,}/u.test(texto)) return texto;
  const key = `${de}>${a}\u0000${texto}`;
  if (cache.has(key)) return cache.get(key);
  const partes = trocear(texto);
  const salida = [];
  for (const p of partes)
    salida.push(/\p{L}{2,}/u.test(p) ? await pedirTraduccion(p, a, de) : p);
  const res = salida.join("\n");
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
  cache.set(key, res);
  return res;
}

const ETIQUETAS = new Set([
  "b",
  "strong",
  "i",
  "em",
  "u",
  "ins",
  "s",
  "strike",
  "del",
  "code",
  "pre",
  "a",
  "blockquote",
  "tg-spoiler",
  "span",
]);

function proteger(texto, html) {
  const tokens = [];
  const keep = (s) => `[[${tokens.push(s) - 1}]]`;
  let s = texto;
  s = s.replace(new RegExp(`${NT}[\\s\\S]*?${NT}`, "g"), (x) =>
    keep(x.slice(1, -1)),
  );
  if (html) {
    s = s.replace(/<(pre|code)\b[^>]*>[\s\S]*?<\/\1>/gi, keep);
    s = s.replace(/<\/?[a-z][a-z-]*\b[^>]*>/gi, keep);
    s = s.replace(/&(?:amp|lt|gt|quot|#\d+);/g, keep);
  }
  s = s.replace(/https?:\/\/[^\s<>[\]]+/g, keep);
  s = s.replace(
    /(^|[\s(])([/.#!][a-z][\w]*(?:@\w+)?)/gi,
    (_, pre, cmd) => pre + keep(cmd),
  );
  s = s.replace(/@\w{3,}/g, keep);
  return { s, tokens };
}

function balanceado(html) {
  const pila = [];
  for (const [, cierre, tag] of html.matchAll(
    /<(\/?)([a-z][a-z-]*)\b[^>]*>/gi,
  )) {
    const t = tag.toLowerCase();
    if (!ETIQUETAS.has(t)) return false;
    if (cierre) {
      if (pila.pop() !== t) return false;
    } else pila.push(t);
  }
  return pila.length === 0;
}

function restaurar(traducido, tokens, html) {
  let s = traducido;

  if (html)
    s = s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const usados = new Array(tokens.length).fill(0);
  s = s.replace(/\[\s*\[\s*(\d+)\s*\]\s*\]/g, (x, n) => {
    const i = Number(n);
    if (i >= tokens.length) return x;
    usados[i]++;
    return tokens[i];
  });
  if (usados.some((u) => u !== 1)) return null;
  if (html && !balanceado(s)) return null;
  return quitarMarcas(s);
}

async function traducirFormatoEstricto(texto, a, html) {
  const limpio = quitarMarcas(texto);
  if (a === IDIOMA_BASE) return limpio;
  const { s, tokens } = proteger(texto, html);
  if (!/\p{L}{2,}/u.test(s.replace(/\[\[\d+\]\]/g, ""))) return limpio;
  const t = await traducir(s, a);
  return restaurar(t, tokens, html) ?? limpio;
}

export async function traducirFormato(texto, a, html = false) {
  if (typeof texto !== "string" || !texto.trim()) return texto;
  try {
    return await traducirFormatoEstricto(texto, a, html);
  } catch (e) {
    log.warn(`No se pudo traducir (${e.message}); se envía en español.`);
    return quitarMarcas(texto);
  }
}

async function traducirEtiquetas(lista, a) {
  const unicas = [
    ...new Set(
      lista.filter(
        (t) => typeof t === "string" && /\p{L}{2,}/u.test(quitarMarcas(t)),
      ),
    ),
  ];
  const mapa = new Map();
  const faltan = [];
  for (const t of unicas) {
    const key = `es>${a}\u0000btn\u0000${t}`;
    if (cache.has(key)) mapa.set(t, cache.get(key));
    else faltan.push(t);
  }
  if (faltan.length) {
    let res = null;
    try {
      const lineas = (
        await traducirFormatoEstricto(faltan.join("\n"), a, false)
      ).split("\n");
      if (lineas.length === faltan.length) res = lineas;
    } catch (e) {
      log.warn(`No se pudieron traducir los botones (${e.message}).`);
      return (t) => quitarMarcas(t);
    }
    for (let i = 0; i < faltan.length; i++) {
      let t;
      try {
        t = res ? res[i] : await traducirFormatoEstricto(faltan[i], a, false);
      } catch {
        t = quitarMarcas(faltan[i]);
        mapa.set(faltan[i], t);
        continue;
      }
      cache.set(`es>${a}\u0000btn\u0000${faltan[i]}`, t);
      mapa.set(faltan[i], t);
    }
  }
  return (t) => (mapa.has(t) ? mapa.get(t) : quitarMarcas(t));
}

async function traducirTeclado(markup, a) {
  const filas = markup?.inline_keyboard;
  if (!Array.isArray(filas)) return markup;
  const textos = filas.flat().map((b) => b?.text);
  const tr = await traducirEtiquetas(textos, a);
  return {
    ...markup,
    inline_keyboard: filas.map((fila) =>
      fila.map((b) => (b?.text ? { ...b, text: tr(b.text) } : b)),
    ),
  };
}

const esHtml = (pm) => String(pm || "").toUpperCase() === "HTML";
const esMarkdown = (pm) => /markdown/i.test(String(pm || ""));

async function traducirPayload(method, payload, a) {
  const p = { ...payload };
  const campo = async (obj, key, pm) => {
    if (typeof obj[key] !== "string") return;
    obj[key] = esMarkdown(pm)
      ? quitarMarcas(obj[key])
      : await traducirFormato(obj[key], a, esHtml(pm));
  };

  if (method === "sendMessage" || method === "editMessageText")
    await campo(p, "text", p.parse_mode);
  if ("caption" in p) await campo(p, "caption", p.parse_mode);
  if (
    method === "editMessageMedia" &&
    p.media &&
    typeof p.media === "object" &&
    !Array.isArray(p.media)
  ) {
    p.media = { ...p.media };
    await campo(p.media, "caption", p.media.parse_mode);
  }
  if (method === "sendMediaGroup" && Array.isArray(p.media)) {
    p.media = await Promise.all(
      p.media.map(async (it) => {
        if (!it || typeof it.caption !== "string") return it;
        const c = { ...it };
        await campo(c, "caption", c.parse_mode);
        return c;
      }),
    );
  }
  if (method === "answerCallbackQuery") await campo(p, "text", null);
  if (p.reply_markup?.inline_keyboard)
    p.reply_markup = await traducirTeclado(p.reply_markup, a);
  return p;
}

function limpiarPayload(payload) {
  const p = { ...payload };
  for (const k of ["text", "caption"])
    if (typeof p[k] === "string") p[k] = quitarMarcas(p[k]);
  if (
    p.media &&
    typeof p.media === "object" &&
    !Array.isArray(p.media) &&
    typeof p.media.caption === "string"
  ) {
    p.media = { ...p.media, caption: quitarMarcas(p.media.caption) };
  }
  if (Array.isArray(p.media))
    p.media = p.media.map((it) =>
      it && typeof it.caption === "string"
        ? { ...it, caption: quitarMarcas(it.caption) }
        : it,
    );
  if (p.reply_markup?.inline_keyboard) {
    p.reply_markup = {
      ...p.reply_markup,
      inline_keyboard: p.reply_markup.inline_keyboard.map((f) =>
        f.map((b) => (b?.text ? { ...b, text: quitarMarcas(b.text) } : b)),
      ),
    };
  }
  return p;
}

const METODOS = new Set([
  "sendMessage",
  "editMessageText",
  "editMessageCaption",
  "editMessageMedia",
  "editMessageReplyMarkup",
  "sendPhoto",
  "sendVideo",
  "sendAnimation",
  "sendAudio",
  "sendVoice",
  "sendDocument",
  "sendVideoNote",
  "sendMediaGroup",
  "answerCallbackQuery",
  "copyMessage",
]);

export async function transformadorIdioma(prev, method, payload, signal) {
  if (!METODOS.has(method) || !payload) return prev(method, payload, signal);
  const store = contexto.getStore();
  const a = store?.lang || IDIOMA_BASE;
  if (!store || store.skip || a === IDIOMA_BASE)
    return prev(method, limpiarPayload(payload), signal);
  let p = payload;
  try {
    p = await traducirPayload(method, payload, a);
  } catch (e) {
    log.warn(`Traducción omitida en ${method}: ${e.message}`);
    p = limpiarPayload(payload);
  }
  return prev(method, p, signal);
}

export function selectorIdioma(uid, origen = "") {
  const sufijo = origen ? `:${origen}` : "";
  return {
    texto: "🌐 *Elige tu idioma*\n🌐 *Choose your language*",
    extra: {
      reply_markup: {
        inline_keyboard: [
          [
            { text: IDIOMAS.es, callback_data: `lang:es:${uid}${sufijo}` },
            { text: IDIOMAS.en, callback_data: `lang:en:${uid}${sufijo}` },
          ],
        ],
      },
    },
  };
}
