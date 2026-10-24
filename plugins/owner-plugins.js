// Administrar plugins desde Telegram (solo dueño):
//   .plugins                       → lista de plugins cargados y con errores
//   .getplugin nombre              → te manda el archivo del plugin
//   .addplugin nombre              → respondiendo a un código o a un archivo .js (o enviando el .js con ese texto)
//   .delplugin nombre              → borra un plugin
//   .reload                        → recarga todos los plugins
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";
import { spawnSync } from "child_process";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const MAX_SIZE = 1024 * 1024;
const cleanName = (n = "") =>
  String(n)
    .replace(/\.m?js$/i, "")
    .replace(/[^\w.-]/g, "")
    .replace(/^[.-]+/, "")
    .slice(0, 60);

function checkSyntax(code) {
  const tmp = path.join(os.tmpdir(), `chillbot-check-${Date.now()}.mjs`);
  fs.writeFileSync(tmp, code);
  try {
    const r = spawnSync(process.execPath, ["--check", tmp], {
      encoding: "utf8",
    });
    return r.status === 0
      ? null
      : (r.stderr || "Error de sintaxis").replaceAll(tmp, "plugin.js").trim();
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

const handler = async (m, { chill, args, usedPrefix, command, plugins }) => {
  switch (command) {
    case "plugins":
    case "listplugins": {
      const ok = plugins.list().map(([k]) => `✅ ${k}`);
      const bad = [...plugins.errors.entries()].map(
        ([k, e]) => `❌ ${k} — ${e.message.slice(0, 80)}`,
      );
      return m.reply(
        `🧩 *Plugins (${plugins.size})*\n\n${ok.join("\n")}${bad.length ? `\n\n*Con errores:*\n${bad.join("\n")}` : ""}`,
      );
    }

    case "getplugin": {
      const key =
        plugins.find(args[0]) ||
        (fs.existsSync(path.join(DIR, cleanName(args[0]) + ".js"))
          ? cleanName(args[0]) + ".js"
          : null);
      if (!args[0] || !key)
        throw `✳️ Uso: *${usedPrefix + command} nombre*\nEjemplo: ${usedPrefix + command} main-menu`;
      const file = path.join(DIR, key);
      return chill.sendFile(
        m.chat,
        file,
        path.basename(file),
        `📦 *${key}*`,
        m,
        { type: "document" },
      );
    }

    case "addplugin":
    case "saveplugin": {
      const src = m.mtype === "document" ? m : m.quoted;
      let name = cleanName(args[0]);
      let code = "";
      if (src?.mtype === "document") {
        if (src.fileSize > MAX_SIZE)
          throw "📦 El archivo es demasiado grande para ser un plugin.";
        code = (await src.download()).toString("utf8");
        name ||= cleanName(src.fileName);
      } else if (src?.text) {
        code = src.text;
      }
      if (!code.trim())
        throw `✳️ Responde a un código o a un archivo .js con *${usedPrefix + command} nombre*\n_(o manda el .js con ese texto como descripción)_`;
      if (!name) throw `✳️ Ponle nombre: *${usedPrefix + command} nombre*`;

      const error = checkSyntax(code);
      if (error)
        throw `❌ El código tiene errores, no se guardó:\n\n\`\`\`${error.slice(0, 1500)}\`\`\``;

      const file = path.join(DIR, name + ".js");
      const existed = fs.existsSync(file);
      fs.writeFileSync(file, code);
      const r = await plugins.load(file);
      if (!r.ok)
        throw `⚠️ Se guardó *${name}.js* pero no cargó:\n\`\`\`${r.error.message}\`\`\``;
      return m.reply(
        `✅ Plugin *${name}.js* ${existed ? "actualizado" : "instalado"} y cargado.`,
      );
    }

    case "delplugin":
    case "rmplugin": {
      const key = plugins.find(args[0]);
      if (!args[0] || !key) throw `✳️ Uso: *${usedPrefix + command} nombre*`;
      fs.rmSync(path.join(DIR, key), { force: true });
      plugins.unload(key);
      return m.reply(`🗑️ Plugin *${key}* eliminado.`);
    }

    case "reload":
    case "recargar": {
      const r = await plugins.loadAll();
      return m.reply(
        `🔄 Plugins recargados: *${r.loaded}*${r.errors ? `\n❌ Con errores: *${r.errors}* (mira la consola)` : ""}`,
      );
    }
  }
};

handler.help = [
  "plugins",
  "getplugin <nombre>",
  "addplugin <nombre>",
  "delplugin <nombre>",
  "reload",
];
handler.tags = ["owner"];
handler.command = [
  "plugins",
  "listplugins",
  "getplugin",
  "addplugin",
  "saveplugin",
  "delplugin",
  "rmplugin",
  "reload",
  "recargar",
];
handler.owner = true;
handler.cooldown = 0;

export default handler;
