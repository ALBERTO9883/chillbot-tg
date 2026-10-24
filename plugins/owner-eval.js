// Consola del dueño directamente desde Telegram:
//   > código      ejecuta JavaScript         (ej: > m.reply('hola'))
//   => expresión  ejecuta y muestra el valor (ej: => db.data.users)
//   $ comando     ejecuta en la terminal     (ej: $ ls)
import util from "util";
import { exec } from "child_process";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const block = (s) => "```\n" + String(s).slice(0, 3900) + "\n```";

const handler = async (m, extra) => {
  const { chill, usedPrefix, noPrefix } = extra;

  if (usedPrefix.startsWith("$")) {
    await m.react("👨‍💻");
    const out = await new Promise((resolve) =>
      exec(
        noPrefix,
        { timeout: 60_000, maxBuffer: 10 * 1024 * 1024 },
        (err, stdout, stderr) =>
          resolve(
            [stdout, stderr].filter(Boolean).join("\n").trim() ||
              (err ? String(err) : "✓ (sin salida)"),
          ),
      ),
    );
    return m.reply(block(out));
  }

  const code = (usedPrefix.startsWith("=") ? "return " : "") + noPrefix;
  const logs = [];
  const print = (...a) =>
    logs.push(
      a
        .map((x) => (typeof x === "string" ? x : util.inspect(x, { depth: 2 })))
        .join(" "),
    );
  let result;
  try {
    result = await new AsyncFunction(
      "m",
      "chill",
      "db",
      "extra",
      "print",
      "require",
      code,
    )(m, chill, extra.db, extra, print, require);
  } catch (e) {
    result = e;
  }
  const out =
    (logs.length ? logs.join("\n") + "\n\n" : "") +
    util.inspect(result, { depth: 2, maxStringLength: 3000 });
  await m.reply(block(out));
};

handler.customPrefix = /^(=?> |\$ )/;
handler.command = /(?:)/;
handler.owner = true;
handler.silent = true; // a los demás no les contesta nada
handler.typing = false;
handler.cooldown = 0;
handler.exp = 0;

export default handler;
