import { chillapi } from "../lib/chillapi.js";

const handler = async (m, { chill, text, args, usedPrefix, command }) => {
  let destino = "es";
  let texto = text;

  if (args.length > 1 && /^[a-z]{2}(-[a-z]{2})?$/i.test(args[0])) {
    destino = args[0].toLowerCase();
    texto = args.slice(1).join(" ");
  } else if (m.quoted?.text) {
    texto = m.quoted.text;
    if (args[0] && /^[a-z]{2}(-[a-z]{2})?$/i.test(args[0]))
      destino = args[0].toLowerCase();
  }
  if (!texto)
    throw `✳️ Escribe el texto (o responde a un mensaje).\n📌 Ejemplos:\n*${usedPrefix + command} hello world*\n*${usedPrefix + command} en hola mundo* _(al inglés)_`;

  const { resultado: r } = await chillapi("/api/tools/traducir", {
    q: texto.slice(0, 5000),
    a: destino,
  });
  await m.reply(
    `🌐 *Traducción* (${r.de} → ${r.a})\n\n${chill.nt(r.traducido)}`,
    { parse_mode: null },
  );
};

handler.help = ["traducir <texto>", "traducir <idioma> <texto>"];
handler.tags = ["tools"];
handler.command = ["traducir", "translate", "tr"];
handler.description = "Traducir texto";
handler.cooldown = 3;

export default handler;
