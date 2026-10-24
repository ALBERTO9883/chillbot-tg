import { fetchJson } from "../lib/funciones.js";

const REACCIONES = {
  abrazar: ["hug", "🤗", "abrazó a", "quiere un abrazo", ["hug", "abrazo"]],
  besar: ["kiss", "😘", "besó a", "manda un beso", ["kiss", "beso"]],
  acariciar: ["pat", "🥰", "acarició a", "pide mimos", ["pat", "mimos"]],
  cachetada: [
    "slap",
    "👋",
    "le dio una cachetada a",
    "reparte cachetadas",
    ["slap"],
  ],
  molestar: ["poke", "👉", "está molestando a", "está molestando", ["poke"]],
  acurrucar: [
    "cuddle",
    "🫂",
    "se acurrucó con",
    "quiere acurrucarse",
    ["cuddle"],
  ],
  cosquillas: [
    "tickle",
    "🤭",
    "le hizo cosquillas a",
    "tiene cosquillas",
    ["tickle"],
  ],
  morder: ["bite", "😬", "mordió a", "quiere morder a alguien", ["bite"]],
  saludar: ["wave", "👋", "saludó a", "saluda a todos", ["wave", "hola"]],
  guiñar: ["wink", "😉", "le guiñó un ojo a", "guiña un ojo", ["wink"]],
  bailar: ["dance", "💃", "bailó con", "está bailando", ["dance"]],
  llorar: ["cry", "😢", "llora por", "está llorando", ["cry"]],
  sonrojar: ["blush", "😳", "se sonrojó por", "se sonrojó", ["blush"]],
  reir: ["laugh", "😂", "se rió de", "se está riendo", ["laugh", "reír"]],
  feliz: ["happy", "😊", "está feliz con", "está feliz", ["happy"]],
  dormir: ["sleep", "😴", "se durmió con", "se fue a dormir", ["sleep"]],
  pensar: ["think", "🤔", "está pensando en", "está pensando", ["think"]],
  chocala: [
    "highfive",
    "🙌",
    "chocó los cinco con",
    "quiere chocar los cinco",
    ["highfive"],
  ],
  golpear: ["punch", "👊", "golpeó a", "golpea el aire", ["punch"]],
  baka: ["baka", "😤", "le dijo baka a", "grita ¡baka!", []],
  presumir: ["smug", "😏", "presume frente a", "se siente superior", ["smug"]],
  facepalm: [
    "facepalm",
    "🤦",
    "se dio un facepalm por",
    "se dio un facepalm",
    [],
  ],
};

const ALIAS = {};
for (const [cmd, r] of Object.entries(REACCIONES))
  for (const a of [cmd, ...r[4]]) ALIAS[a] = cmd;

function objetivo(m, text) {
  if (m.quoted && !m.quoted.fromMe) return m.quoted.name;
  const tm = m.entities.find((e) => e.type === "text_mention");
  if (tm) return tm.user.first_name;
  return text ? text.slice(0, 40) : null;
}

const handler = async (m, { chill, text, command }) => {
  const [categoria, emoji, conAlguien, solo] = REACCIONES[ALIAS[command]];
  const json = await fetchJson(`https://nekos.best/api/v2/${categoria}`);
  const gif = json.results?.[0];
  if (!gif?.url) throw "❌ No llegó ningún GIF, intenta otra vez.";

  const quien = objetivo(m, text);
  const frase = quien
    ? `${emoji} *${m.name}* ${conAlguien} *${quien}*`
    : `${emoji} *${m.name}* ${solo}`;
  await chill.sendFile(
    m.chat,
    gif.url,
    `${categoria}.gif`,
    `${frase}${gif.anime_name ? `\n\n_🎬 ${gif.anime_name}_` : ""}`,
    m,
    { type: "animation" },
  );
};

handler.help = Object.keys(REACCIONES);
handler.tags = ["anime"];
handler.command = Object.keys(ALIAS);
handler.description = "Reacciones anime con GIF";
handler.chatAction = "upload_video";
handler.cooldown = 4;
handler.exp = 2;

export default handler;
