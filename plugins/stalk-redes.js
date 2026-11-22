import { chillapi } from "../lib/chillapi.js";
import { formatNumber as fmt } from "../lib/funciones.js";

const handler = async (m, { chill, text, usedPrefix, command }) => {
  const esTT = /tiktok|tt/.test(command);
  const usuario = (text || "")
    .trim()
    .replace(/^@/, "")
    .replace(/^https?:\/\/\S*(tiktok|instagram)\.com\/@?/i, "")
    .split(/[/?\s]/)[0];
  if (!usuario)
    throw `✳️ Escribe el usuario.\n📌 Ejemplo: *${usedPrefix + command} ${esTT ? "tiktok" : "instagram"}*`;

  await m.react("👀");
  const { resultado: r } = await chillapi(
    esTT ? "/api/stalk/tiktok" : "/api/stalk/instagram",
    { usuario },
  );

  let cap, foto;
  if (esTT) {
    const e = r.estadisticas || {};
    cap = `🕵️ *TikTok: @${r.usuario}*${r.verificado ? " ✅" : ""}${r.privado ? " · 🔒" : ""}${r.enVivo ? " · 🔴 EN VIVO" : ""}
👤 ${chill.nt(r.apodo || "")}${r.region ? ` · 🌍 ${r.region}` : ""}
${r.bio ? `📝 ${chill.nt(r.bio.slice(0, 300))}\n` : ""}
👥 Seguidores: *${fmt(e.seguidores ?? 0)}*
➕ Siguiendo: *${fmt(e.siguiendo ?? 0)}*
❤️ Likes: *${fmt(e.likes ?? 0)}*
🎬 Videos: *${fmt(e.videos ?? 0)}*`;
    foto = r.avatar;
  } else {
    cap = `🕵️ *Instagram: @${r.usuario}*${r.verificado ? " ✅" : ""}${r.privado ? " · 🔒 privada" : ""}
👤 ${chill.nt(r.nombre || "")}
${r.bio ? `📝 ${chill.nt(r.bio.slice(0, 300))}\n` : ""}${r.enlace ? `🔗 ${r.enlace}\n` : ""}
👥 Seguidores: *${fmt(r.seguidores ?? 0)}*
➕ Siguiendo: *${fmt(r.siguiendo ?? 0)}*
📸 Publicaciones: *${fmt(r.publicaciones ?? 0)}*`;
    foto = r.avatar;
  }

  if (foto) {
    try {
      return await chill.sendFile(m.chat, foto, "avatar.jpg", cap, m, {
        type: "photo",
      });
    } catch {}
  }
  await m.reply(cap);
};

handler.help = ["tiktokstalk <usuario>", "igstalk <usuario>"];
handler.tags = ["stalk"];
handler.command = [
  "tiktokstalk",
  "ttstalk",
  "stalktiktok",
  "igstalk",
  "instagramstalk",
  "stalkig",
];
handler.description = "Ver perfiles de TikTok e Instagram";
handler.cooldown = 5;

export default handler;
