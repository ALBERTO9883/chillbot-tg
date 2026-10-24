// Uso en un plugin:  import { chillapi } from '../lib/chillapi.js'
//                    const { resultado } = await chillapi('/api/descargas/tiktok', { url })
const UA = { "user-agent": "ChillBot/1.0 (bot de Telegram)" };

export async function chillapi(ruta, params = {}, { timeout = 90_000 } = {}) {
  const url = new URL(
    ruta,
    global.APIs?.chillbot || "https://chillbotweb.vercel.app",
  );
  for (const [k, v] of Object.entries(params))
    if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, v);

  let res;
  try {
    res = await fetch(url, {
      headers: UA,
      signal: AbortSignal.timeout(timeout),
    });
  } catch (e) {
    throw e.name === "TimeoutError"
      ? "⏳ La API tardó demasiado en responder, intenta otra vez."
      : "❌ No pude conectar con la API de ChillBot.";
  }
  let json;
  try {
    json = await res.json();
  } catch {
    throw `❌ La API respondió algo inválido (${res.status}).`;
  }
  if (!res.ok || json.ok === false) {
    const motivo =
      json.error || json.mensaje || json.message || `error ${res.status}`;
    throw `❌ ${motivo}`;
  }
  return json;
}

export function sacarUrl(m, args, patron) {
  return (
    args.find((a) => patron.test(a)) ||
    (m.quoted?.text?.match(new RegExp(patron.source.replace(/^\^/, ""), "i")) ||
      [])[0]
  );
}

export const limpiarNombre = (s = "archivo") =>
  String(s)
    .replace(/[\\/:*?"<>|]/g, "")
    .slice(0, 80) || "archivo";
