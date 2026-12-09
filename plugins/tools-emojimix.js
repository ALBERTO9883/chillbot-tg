import fs from "fs";
import os from "os";
import path from "path";
import { execFile } from "child_process";
import { chillapi } from "../lib/chillapi.js";
import { getBuffer } from "../lib/funciones.js";

const emojis = (t = "") =>
  [...new Intl.Segmenter("es", { granularity: "grapheme" }).segment(t)]
    .map((s) => s.segment)
    .filter((g) => /\p{Extended_Pictographic}/u.test(g));

function aWebp(png) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "emojimix-"));
  const ent = path.join(dir, "in.png");
  const sal = path.join(dir, "out.webp");
  fs.writeFileSync(ent, png);
  return new Promise((res) =>
    execFile(
      "ffmpeg",
      [
        "-y",
        "-v",
        "error",
        "-i",
        ent,
        "-vf",
        "scale=512:512:force_original_aspect_ratio=decrease:flags=lanczos,pad=512:512:-1:-1:color=0x00000000,format=rgba",
        "-c:v",
        "libwebp",
        "-lossless",
        "0",
        "-q:v",
        "85",
        sal,
      ],
      { timeout: 30_000 },
      (e) => {
        let webp = null;
        if (!e)
          try {
            webp = fs.readFileSync(sal);
          } catch {}
        fs.rmSync(dir, { recursive: true, force: true });
        res(webp);
      },
    ),
  );
}

const handler = async (m, { chill, text, usedPrefix, command }) => {
  const [e1, e2] = emojis(text);
  if (!e1 || !e2)
    throw `✳️ Escribe dos emojis para mezclarlos.\n📌 Ejemplo: *${usedPrefix + command} 😂+😍*`;

  await m.react("⏳");
  const { resultado: r } = await chillapi("/api/tools/emojimix", {
    emoji1: e1,
    emoji2: e2,
  });
  if (!r?.dlurl)
    throw `❌ Esos dos emojis no se pueden mezclar, prueba con otros.`;

  const png = await getBuffer(r.dlurl).catch(() => null);
  const webp = png ? await aWebp(png) : null;
  if (webp)
    return chill.sendFile(m.chat, webp, "emojimix.webp", "", m, {
      type: "sticker",
    });
  await chill.sendFile(
    m.chat,
    png || r.dlurl,
    "emojimix.png",
    `🧪 ${e1} + ${e2}`,
    m,
    {
      type: "photo",
    },
  );
};

handler.help = ["emojimix <emoji>+<emoji>"];
handler.tags = ["tools"];
handler.command = ["emojimix", "mix", "mezclar"];
handler.description = "Mezclar dos emojis";
handler.chatAction = "choose_sticker";
handler.cooldown = 5;

export default handler;
