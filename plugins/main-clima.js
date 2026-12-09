import { fetchJson } from "../lib/funciones.js";
import { chillapi } from "../lib/chillapi.js";

const WMO = {
  0: ["☀️", "Despejado"],
  1: ["🌤️", "Mayormente despejado"],
  2: ["⛅", "Parcialmente nublado"],
  3: ["☁️", "Nublado"],
  45: ["🌫️", "Niebla"],
  48: ["🌫️", "Niebla con escarcha"],
  51: ["🌦️", "Llovizna ligera"],
  53: ["🌦️", "Llovizna"],
  55: ["🌦️", "Llovizna intensa"],
  56: ["🌧️", "Llovizna helada"],
  57: ["🌧️", "Llovizna helada intensa"],
  61: ["🌧️", "Lluvia ligera"],
  63: ["🌧️", "Lluvia"],
  65: ["🌧️", "Lluvia fuerte"],
  66: ["🌧️", "Lluvia helada"],
  67: ["🌧️", "Lluvia helada fuerte"],
  71: ["🌨️", "Nevada ligera"],
  73: ["🌨️", "Nevada"],
  75: ["❄️", "Nevada fuerte"],
  77: ["🌨️", "Granizo fino"],
  80: ["🌦️", "Chubascos ligeros"],
  81: ["🌦️", "Chubascos"],
  82: ["⛈️", "Chubascos fuertes"],
  85: ["🌨️", "Chubascos de nieve"],
  86: ["🌨️", "Chubascos de nieve fuertes"],
  95: ["⛈️", "Tormenta eléctrica"],
  96: ["⛈️", "Tormenta con granizo"],
  99: ["⛈️", "Tormenta fuerte con granizo"],
};

function deLaApi(chill, r) {
  const a = r.actual || {};
  const lugar = [r.region, r.pais].filter(Boolean).join(", ");
  const datos = [
    ["ESTADO", a.descripcion],
    ["TEMPERATURA", a.temperatura],
    ["SENSACIÓN", a.sensacion],
    ["HUMEDAD", a.humedad],
    ["VIENTO", a.viento],
    ["LLUVIA", a.lluvia],
    [
      "SOL",
      r.amanecer && r.atardecer && `🌅 ${r.amanecer} · 🌇 ${r.atardecer}`,
    ],
  ]
    .filter(([, v]) => v)
    .map(([k, v]) => `- \`${k}\` ${chill.nt(String(v))}`)
    .join("\n");
  const dias = (r.pronostico || [])
    .map(
      (p) =>
        `- \`${String(p.dia || p.fecha || "").toUpperCase()}\` ${p.emoji || ""} ${chill.nt(p.descripcion || "")} · 🔺 ${p.maxima} · 🔻 ${p.minima}${p.prob_lluvia ? ` · ☔ ${p.prob_lluvia}` : ""}`,
    )
    .join("\n");
  return (
    `${a.emoji || "🌡️"} *Clima en ${chill.nt(r.ciudad)}*\n🗺️ ${chill.nt(lugar)}${r.hora_local ? ` · 🕒 ${r.hora_local}` : ""}\n\n${datos}` +
    (dias ? `\n\n📅 *Pronóstico*\n${dias}` : "")
  );
}

const handler = async (m, { chill, text, usedPrefix, command }) => {
  if (!text)
    throw `✳️ Escribe una ciudad.\n📌 Ejemplo: *${usedPrefix + command} Madrid*`;

  let r = null;
  try {
    ({ resultado: r } = await chillapi("/api/tools/clima", {
      ciudad: text,
      dias: 3,
    }));
  } catch {}
  if (r?.actual) return m.reply(deLaApi(chill, r));

  const geo = await fetchJson(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(text)}&count=1&language=es&format=json`,
  );
  const lugar = geo.results?.[0];
  if (!lugar)
    throw `🔎 No encontré "${text}". Prueba con el nombre de una ciudad.`;

  const w = await fetchJson(
    `https://api.open-meteo.com/v1/forecast?latitude=${lugar.latitude}&longitude=${lugar.longitude}` +
      "&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m" +
      "&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=1",
  );
  const c = w.current;
  const [emoji, estado] = WMO[c.weather_code] || ["🌡️", "Desconocido"];
  const region = [lugar.admin1, lugar.country].filter(Boolean).join(", ");
  const lluvia = w.daily?.precipitation_probability_max?.[0];

  await m.reply(`${emoji} *Clima en ${lugar.name}*
🗺️ ${region}

🌤️ *Estado:* ${estado}
🌡️ *Temperatura:* ${Math.round(c.temperature_2m)}°C
🤗 *Sensación:* ${Math.round(c.apparent_temperature)}°C
🔺 *Máxima hoy:* ${Math.round(w.daily.temperature_2m_max[0])}°C
🔻 *Mínima hoy:* ${Math.round(w.daily.temperature_2m_min[0])}°C
💧 *Humedad:* ${c.relative_humidity_2m}%
🌬️ *Viento:* ${Math.round(c.wind_speed_10m)} km/h${lluvia !== undefined && lluvia !== null ? `\n☔ *Prob. de lluvia:* ${lluvia}%` : ""}`);
};

handler.help = ["clima <ciudad>"];
handler.tags = ["main"];
handler.command = ["clima", "tiempo", "weather"];
handler.description = "Clima de una ciudad";

export default handler;
