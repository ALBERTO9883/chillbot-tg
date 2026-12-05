/**
 * ChillBot · Telegram — bot de Telegram por plugins, hecho con grammY.
 * Copyright (C) 2026 Alberto Acosta y Harold Mendoza
 *
 * Este programa es software libre: puedes redistribuirlo y/o modificarlo
 * bajo los términos de la Licencia Pública General de GNU (GPL), versión 3,
 * publicada por la Free Software Foundation.
 *
 * Este programa se distribuye con la esperanza de que sea útil, pero SIN
 * NINGUNA GARANTÍA; ni siquiera la garantía implícita de COMERCIABILIDAD o
 * IDONEIDAD PARA UN PROPÓSITO PARTICULAR. Consulta la Licencia Pública
 * General de GNU para más detalles.
 *
 * Deberías haber recibido una copia de la Licencia Pública General de GNU
 * junto con este programa, en el archivo LICENSE. Si no, consulta
 * <https://www.gnu.org/licenses/>.
 */

import "./config.js";
import fs from "fs";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";
import { createBot, connect, disconnect, state } from "./src/connection.js";
import { extendChill } from "./src/chill.js";
import {
  transformadorIdioma,
  sinTraducir,
  nt,
  traducir,
  idiomaActual,
} from "./src/idioma.js";
import { PluginManager } from "./src/loader.js";
import { createHandler, subirLog } from "./src/handler.js";
import { Database } from "./src/database.js";
import { banner, log, c } from "./src/colors.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RESTART_CODE = 100;
const underLauncher = typeof process.send === "function";

banner();

const token = String(global.token || "").trim();
if (!/^\d{5,}:[\w-]{30,}$/.test(token)) {
  log.error(
    "Falta el token del bot. Pégalo en " +
      c.bold("config.js") +
      " (global.token) o usa la variable BOT_TOKEN.",
  );
  log.error("Lo consigues hablando con @BotFather en Telegram → /newbot");
  process.exit(2);
}
if (
  !global.owner?.length ||
  String(global.owner[0]?.[0] ?? global.owner[0]) === "123456789"
) {
  log.warn(
    "No configuraste tu ID en global.owner (config.js). Escríbele /id al bot para saberlo.",
  );
}

const db = new Database(path.join(__dirname, "database.json")).load();
db.autosave(30_000);
global.db = db;

const bot = createBot(token);
const chill = bot.api;
extendChill(chill, bot);
chill.config.use(transformadorIdioma);
chill.sinTraducir = sinTraducir;
chill.nt = nt;
chill.traducir = traducir;
chill.idioma = idiomaActual;
global.chill = chill;

const plugins = new PluginManager(path.join(__dirname, "plugins"));
await plugins.loadAll();
plugins.watch();
global.plugins = plugins;

const handler = createHandler({ bot, chill, plugins, db });

const settings = db.data.settings;
const prevUpdate = {
  id: settings.lastUpdateId || 0,
  at: settings.lastUpdateAt || 0,
};
const recentRun = Date.now() - prevUpdate.at < 6 * 24 * 3600_000;
bot.use((ctx, next) => {
  const id = ctx.update.update_id;
  if (
    recentRun &&
    process.uptime() < 120 &&
    id <= prevUpdate.id &&
    prevUpdate.id - id < 100_000
  ) {
    log.warn(
      `Actualización ${id} ya se había procesado antes del reinicio; se omite.`,
    );
    return;
  }
  settings.lastUpdateId = id;
  settings.lastUpdateAt = Date.now();
  return next();
});

bot.on(
  ["message", "edited_message", "channel_post", "edited_channel_post"],
  (ctx) => {
    handler
      .onMessage(ctx)
      .catch((e) => log.error("Error procesando un mensaje:", e));
  },
);
bot.on("callback_query", (ctx) => {
  handler
    .onCallback(ctx)
    .catch((e) => log.error("Error procesando un botón:", e));
});
bot.on("my_chat_member", (ctx) => {
  handler
    .onMyChatMember(ctx)
    .catch((e) => log.error("Error en my_chat_member:", e));
});
bot.catch((err) => {
  log.error(
    `Error en la actualización ${err.ctx?.update?.update_id ?? ""}:`,
    err.error ?? err,
  );
  subirLog({
    tipo: "proceso",
    error: String(err.error?.message ?? err.error ?? err).split("\n")[0],
    nombreError: err.error?.name,
    contexto: `grammY, actualización ${err.ctx?.update?.update_id ?? "?"} (${Object.keys(err.ctx?.update || {}).filter((k) => k !== "update_id").join(", ") || "?"})`,
    chatId: String(err.ctx?.chat?.id ?? ""),
    usuario: String(err.ctx?.from?.id ?? ""),
    mensaje: String(err.ctx?.message?.text ?? err.ctx?.message?.caption ?? "").slice(0, 600),
    rastro: String(err.error?.stack || "").split("\n").slice(0, 12).join("\n"),
  });
});

function watchLibs() {
  const dir = path.join(__dirname, "lib");
  if (!fs.existsSync(dir)) return;
  let timer;
  const onChange = (_, file) => {
    if (!file || !/\.m?js$/.test(String(file))) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (underLauncher) {
        log.warn(
          `lib/${file} cambió → reiniciando para aplicar los cambios...`,
        );
        shutdown(RESTART_CODE);
      } else {
        log.warn(
          `lib/${file} cambió. Reinicia el bot para aplicar los cambios (con npm start es automático).`,
        );
      }
    }, 1000);
  };
  try {
    fs.watch(dir, { recursive: true }, onChange);
  } catch {
    fs.watch(dir, onChange);
  }
}
watchLibs();

let shuttingDown = false;
async function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  log.info(
    code === RESTART_CODE ? "Reiniciando ChillBot..." : "Apagando ChillBot...",
  );
  plugins.close();
  await disconnect(bot);
  try {
    db.save();
    log.db("Datos guardados.");
  } catch (e) {
    log.error("No se pudo guardar database.json:", e.message);
  }
  process.exit(code);
}

chill.restart = () => {
  if (!underLauncher)
    log.warn(
      'Iniciaste con "node main.js": el bot se apagará. Usa "npm start" para que el reinicio sea automático.',
    );
  return shutdown(RESTART_CODE);
};
global.reiniciar = chill.restart;

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));
process.on("unhandledRejection", (e) => {
  log.error("Promesa sin manejar:", e);
  subirLog({ tipo: "promesa", error: String(e?.message || e).split("\n")[0], nombreError: e?.name, codigo: e?.code, rastro: String(e?.stack || "").split("\n").slice(0, 12).join("\n") });
});
process.on("uncaughtException", async (e) => {
  log.error("Error fatal:", e);
  try {
    db.save();
  } catch {}
  // Se intenta subir antes de cerrar, pero sin esperar más de 3 s
  await Promise.race([
    subirLog({ tipo: "proceso", error: `Se cayó el bot: ${String(e?.message || e).split("\n")[0]}`, nombreError: e?.name, codigo: e?.code, contexto: "el bot se reinicia solo", rastro: String(e?.stack || "").split("\n").slice(0, 12).join("\n") }),
    new Promise((r) => setTimeout(r, 3000)),
  ]).catch(() => {});
  process.exit(1);
});

// ── Comandos sugeridos en el menú "/" de Telegram ──
async function registerCommands() {
  const seen = new Set();
  const list = [];
  for (const [, p] of plugins.list()) {
    if (typeof p !== "function" || p.owner || p.disabled || !p.help) continue;
    const names = [p.command].flat().filter((x) => typeof x === "string");
    const first = names[0] || String([p.help].flat()[0]).split(/\s+/)[0];
    const name = String(first || "").toLowerCase();
    if (!/^[a-z0-9_]{1,32}$/.test(name) || seen.has(name)) continue;
    seen.add(name);
    const desc = p.description || p.desc || [p.help].flat()[0] || name;
    list.push({ command: name, description: String(desc).slice(0, 256) });
    if (list.length >= 100) break;
  }
  if (list.length)
    await chill
      .setMyCommands(list)
      .catch((e) =>
        log.warn("No se pudo registrar la lista de comandos:", e.message),
      );
}

await connect(bot, {
  onConnected(me, first) {
    if (!first) return log.ok(`Reconectado como @${me.username} ✓`);
    const L = c.cyan("│");
    console.log(c.cyan("╭──────────────────────────────────────────···"));
    console.log(
      `${L} ${c.greenBright("✓ Conectado como")} ${c.bold("@" + me.username)} ${c.gray("(" + me.first_name + ")")}`,
    );
    console.log(
      `${L} 🧩 Plugins: ${c.bold(plugins.size)}   📂 Usuarios en DB: ${c.bold(Object.keys(db.data.users).length)}`,
    );
    console.log(
      `${L} 🔑 Prefijos: ${c.yellow([global.prefix].flat().join(" "))}   👑 Dueños: ${c.yellow(global.owner.map((o) => (Array.isArray(o) ? o[1] || o[0] : o)).join(", "))}`,
    );
    console.log(
      `${L} 🟢 Node ${process.version} · ${os.platform()} ${os.arch()} · ${underLauncher ? "con auto-reinicio" : "sin auto-reinicio"}`,
    );
    console.log(c.cyan("╰──────────────────────────────────────────···"));
    log.info(c.gray("Esperando mensajes... (Ctrl+C para apagar)"));
    registerCommands();
  },
});

if (!state.stopping) shutdown(0);
