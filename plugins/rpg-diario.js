import { randomInt, runtime } from "../lib/funciones.js";

const DAY = 24 * 60 * 60 * 1000;

const handler = async (m, { user }) => {
  const left = user.lastDaily + DAY - Date.now();
  if (left > 0)
    throw `⏳ Ya reclamaste tu regalo de hoy.\nVuelve en *${runtime(left)}*.`;

  const exp = randomInt(250, 500);
  const coins = randomInt(100, 250);
  user.exp += exp;
  user.coins += coins;
  user.lastDaily = Date.now();

  await m.reply(`🎁 *Regalo diario*

✨ +${exp} exp
💰 +${coins} ${global.moneda}

_Vuelve mañana por más._`);
};

handler.help = ["diario"];
handler.tags = ["rpg"];
handler.command = ["diario", "daily", "claim", "regalo"];
handler.description = "Reclama exp y monedas cada 24 h";
handler.exp = 0;

export default handler;
