const UA = { "user-agent": "ChillBot/1.0 (bot de Telegram)" };
const PATRON = /^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}(:\d+)?(\/\S*)?$/i;

async function imagenApi(ruta, params, timeout = 90_000) {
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
      ? "⏳ La página tardó demasiado en cargar, intenta otra vez."
      : "❌ No pude conectar con la API de ChillBot.";
  }
  const tipo = res.headers.get("content-type") || "";
  if (!res.ok || !tipo.startsWith("image/")) {
    const j = await res.json().catch(() => ({}));
    throw `❌ ${j.error || j.mensaje || j.message || `La API respondió ${res.status}`}`;
  }
  return Buffer.from(await res.arrayBuffer());
}

const handler = async (m, { chill, args, usedPrefix, command }) => {
  const opciones = args.map((a) => a.toLowerCase());
  let url = args.find((a) => PATRON.test(a));
  if (!url)
    throw `✳️ Manda el enlace de la página.\n📌 Ejemplo: *${usedPrefix + command} chillbotweb.vercel.app*\n💡 _Agrega *completa* para la página entera o *movil* para verla como en el celular._`;
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  const completa = opciones.some((a) =>
    ["completa", "full", "entera"].includes(a),
  );
  const movil = opciones.some((a) =>
    ["movil", "móvil", "celular", "cel"].includes(a),
  );

  await m.react("⏳");
  const buf = await imagenApi("/api/tools/ssweb", {
    url,
    ancho: movil ? 390 : 1200,
    completa: completa ? "si" : "no",
  });
  const info = `📸 *Captura de la página*\n- \`ENLACE\` ${chill.nt(url)}\n- \`VISTA\` ${movil ? "celular" : "computadora"}${completa ? " · página completa" : ""}`;
  await chill.sendFile(m.chat, buf, "captura.png", info, m, {
    type: completa ? "document" : "photo",
  });
};

handler.help = ["ssweb <enlace> [completa] [movil]"];
handler.tags = ["tools"];
handler.command = ["ssweb", "ss", "captura", "screenshot"];
handler.description = "Captura de pantalla de una página web";
handler.chatAction = "upload_photo";
handler.cooldown = 10;

export default handler;
