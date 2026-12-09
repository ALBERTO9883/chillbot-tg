import { chillapi } from "../lib/chillapi.js";

const handler = async (m, { chill, text, usedPrefix, command }) => {
  if (!text)
    throw `✳️ Escribe el país (nombre o código).\n📌 Ejemplo: *${usedPrefix + command} Honduras*\n📌 Ejemplo: *${usedPrefix + command} MX*`;

  const { resultado: r } = await chillapi("/api/tools/direccion", {
    pais: text.trim(),
  });
  const d = r?.direccion;
  if (!d) throw `🔎 No tengo direcciones para "${chill.nt(text)}".`;

  const datos = [
    ["CALLE", [d.calle, d.numero].filter(Boolean).join(" ")],
    ["APARTAMENTO", d.apartamento],
    ["COLONIA", d.colonia],
    [d.region?.tipo?.toUpperCase() || "REGIÓN", d.region?.nombre],
    ["CIUDAD", d.ciudad],
    ["CÓDIGO POSTAL", d.codigo_postal],
    ["TELÉFONO", d.telefono],
  ]
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => `- \`${k}\` ${chill.nt(String(v))}`)
    .join("\n");

  await m.reply(
    `${r.bandera || "📍"} *Dirección de prueba · ${chill.nt(r.pais || text)}*\n${datos}` +
      (d.completa ? `\n\n📍 ${chill.nt(d.completa)}` : "") +
      `\n\n⚠️ _${chill.nt(r.aviso || "Es una dirección inventada, solo para pruebas.")}_`,
  );
};

handler.help = ["direccion <país>"];
handler.tags = ["tools"];
handler.command = ["direccion", "fakeaddress", "direccionfalsa"];
handler.description = "Dirección inventada de un país (para pruebas)";
handler.cooldown = 5;

export default handler;
