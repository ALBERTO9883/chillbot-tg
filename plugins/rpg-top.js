import { formatNumber } from "../lib/funciones.js";

const MEDALS = ["🥇", "🥈", "🥉"];

const handler = async (m, { db, args }) => {
  const byCoins = /^(coins|monedas|dinero)$/i.test(args[0] || "");
  const field = byCoins ? "coins" : "exp";
  const ranking = Object.entries(db.data.users)
    .filter(([, u]) => u[field] > 0)
    .sort((a, b) => b[1][field] - a[1][field]);

  if (!ranking.length) throw "📭 Todavía no hay nadie en el ranking.";

  const lines = ranking.slice(0, 10).map(([, u], i) => {
    const value = byCoins
      ? `${formatNumber(u.coins)} ${global.moneda}`
      : `nivel ${u.level} · ${formatNumber(u.exp)} exp`;
    return `${MEDALS[i] || ` ${i + 1}.`} *${u.name || "Sin nombre"}* — ${value}`;
  });
  const pos = ranking.findIndex(([id]) => id === String(m.sender)) + 1;

  await m.reply(`🏆 *TOP 10 ${byCoins ? global.moneda.toUpperCase() : "EXPERIENCIA"}*

${lines.join("\n")}

📍 Tu puesto: *${pos ? "#" + pos : "sin puesto"}* de ${ranking.length}
_Usa "top coins" para ver el ranking de ${global.moneda}._`);
};

handler.help = ["top", "top coins"];
handler.tags = ["rpg"];
handler.command = ["top", "ranking", "lb", "leaderboard"];
handler.description = "Ranking de experiencia";

export default handler;
