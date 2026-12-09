const UA = { "user-agent": "ChillBot/1.0 (bot de Telegram)" };

async function imagenApi(ruta, params, timeout = 60_000) {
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
  const tipo = res.headers.get("content-type") || "";
  if (!res.ok || !tipo.startsWith("image/")) {
    const j = await res.json().catch(() => ({}));
    throw `❌ ${j.error || j.mensaje || j.message || `La API respondió ${res.status}`}`;
  }
  return Buffer.from(await res.arrayBuffer());
}

const handler = async (m, { chill, text, usedPrefix, command }) => {
  const texto = (text || m.quoted?.text || "").trim();
  if (!texto)
    throw `✳️ Escribe el texto o enlace para el QR (o responde a un mensaje).\n📌 Ejemplo: *${usedPrefix + command} https://chillbotweb.vercel.app*`;
  if (texto.length > 2000)
    throw "📏 El texto es muy largo: el máximo son 2000 caracteres.";

  await m.react("⏳");
  const buf = await imagenApi("/api/tools/qr/crear", {
    texto,
    tamano: 512,
  });
  const vista = texto.length > 200 ? texto.slice(0, 199) + "…" : texto;
  await chill.sendFile(
    m.chat,
    buf,
    "qr.png",
    `🔳 *Código QR*\n- \`CONTENIDO\` ${chill.nt(vista)}`,
    m,
    { type: "photo" },
  );
};

handler.help = ["qr <texto o enlace>"];
handler.tags = ["tools"];
handler.command = ["qr", "crearqr", "qrcode"];
handler.description = "Crear un código QR";
handler.chatAction = "upload_photo";
handler.cooldown = 5;

export default handler;
