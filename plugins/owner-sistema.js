import { sleep, formatNumber } from "../lib/funciones.js";

function targetOf(m, args) {
  if (m.quoted && !m.quoted.isBot)
    return { id: m.quoted.sender, name: m.quoted.name, rest: args };
  if (/^-?\d{5,}$/.test(args[0] || ""))
    return { id: Number(args[0]), name: args[0], rest: args.slice(1) };
  return null;
}

const handler = async (m, { chill, db, args, text, usedPrefix, command }) => {
  switch (command) {
    case "reiniciar":
    case "restart": {
      await m.reply("🔄 Reiniciando *ChillBot*...");
      return chill.restart();
    }

    case "bc":
    case "difusion": {
      if (!text) throw `✳️ Uso: *${usedPrefix + command} mensaje*`;
      const chats = Object.keys(db.data.chats);
      await m.reply(`📢 Enviando a *${chats.length}* chats...`);
      let ok = 0;
      let fail = 0;
      for (const id of chats) {
        try {
          await chill.sendText(
            id,
            `📢 *Comunicado de ${global.botname}*\n\n${text}`,
          );
          ok++;
        } catch {
          fail++;
        }
        await sleep(80);
      }
      return m.reply(
        `✅ Difusión terminada\n\n📨 Enviados: *${ok}*\n❌ Fallidos: *${fail}*`,
      );
    }

    case "ban":
    case "unban": {
      const t = targetOf(m, args);
      if (!t)
        throw `✳️ Responde al mensaje de alguien o pon su ID: *${usedPrefix + command} 123456*`;
      db.user(t.id).banned = command === "ban";
      return m.reply(
        command === "ban"
          ? `⛔ *${t.name}* ya no puede usar el bot.`
          : `✅ *${t.name}* puede volver a usar el bot.`,
      );
    }

    case "banchat":
    case "unbanchat": {
      db.chat(m.chat).isBanned = command === "banchat";
      return m.reply(
        command === "banchat"
          ? "🔇 El bot ignorará este chat (excepto al dueño)."
          : "🔊 El bot vuelve a responder en este chat.",
      );
    }

    case "darexp":
    case "darcoins": {
      const t = targetOf(m, args) || { id: m.sender, name: m.name, rest: args };
      const amount = parseInt(t.rest[0]);
      if (!Number.isFinite(amount))
        throw `✳️ Uso: *${usedPrefix + command} cantidad* (respondiendo a alguien o a ti mismo)`;
      const u = db.user(t.id);
      const field = command === "darexp" ? "exp" : "coins";
      u[field] = Math.max(0, u[field] + amount);
      return m.reply(
        `✅ *${t.name}* ahora tiene *${formatNumber(u[field])}* ${field === "exp" ? "exp" : global.moneda}.`,
      );
    }

    case "guardar":
    case "savedb": {
      const changed = db.save();
      return m.reply(
        changed
          ? "💾 database.json guardada."
          : "💾 No había cambios que guardar.",
      );
    }
  }
};

handler.help = [
  "reiniciar",
  "bc <texto>",
  "ban",
  "unban",
  "banchat",
  "unbanchat",
  "darexp <n>",
  "darcoins <n>",
  "savedb",
];
handler.tags = ["owner"];
handler.command = [
  "reiniciar",
  "restart",
  "bc",
  "difusion",
  "ban",
  "unban",
  "banchat",
  "unbanchat",
  "darexp",
  "darcoins",
  "guardar",
  "savedb",
];
handler.owner = true;
handler.cooldown = 0;

export default handler;
