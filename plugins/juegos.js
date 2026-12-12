// /juegos: los juegos de ChillBot se juegan en el bot oficial de juegos.
const BOT_JUEGOS = "chilldevai_bot";

const handler = async (m) => {
  await m.reply(
    `🎮 *Juegos de ChillBot*\n\nLos juegos se juegan en el bot oficial: *@${BOT_JUEGOS}*\n\n- \`2048\` junta los números y compite por el récord del chat\n- \`PUZZLE 15\` ordena los números en el menor tiempo\n- \`BANANA KONG\` corre, salta y junta plátanos\n- \`FNAF\` sobrevive la noche vigilando las cámaras\n- \`GEOMETRY DASH\` salta al ritmo y esquiva los obstáculos\n- \`CONSOLAS\` NES, SNES, Game Boy, GBA, Sega y Nintendo 64 con tus propios juegos\n\n👥 *En grupos y otros chats*\nEscribe *@${BOT_JUEGOS}* en el chat y elige el juego de la lista: se manda ahí mismo y todos pueden jugar. También puedes poner el nombre, por ejemplo \`@${BOT_JUEGOS} 2048\` o \`@${BOT_JUEGOS} fnaf\`.\n\n_En privado, entra al bot y escribe /juegos._`,
    {
      reply_markup: {
        inline_keyboard: [
          [
            {
              text: `🎮 Ir al bot de juegos (@${BOT_JUEGOS})`,
              url: `https://t.me/${BOT_JUEGOS}`,
            },
          ],
        ],
      },
    },
  );
};

handler.help = ["juegos"];
handler.tags = ["juegos"];
handler.command = ["juegos", "juego"];
handler.description = "Te pasa el bot oficial de juegos de ChillBot";
handler.typing = false;

export default handler;
