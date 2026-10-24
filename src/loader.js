import fs from "fs";
import path from "path";
import { pathToFileURL } from "url";
import { spawnSync } from "child_process";
import { log, c } from "./colors.js";

export class PluginManager {
  constructor(dir) {
    this.dir = path.resolve(dir);
    this.plugins = new Map();
    this.errors = new Map();
    this.timers = new Map();
    this.watcher = null;
  }

  get size() {
    return this.plugins.size;
  }

  list() {
    return [...this.plugins.entries()];
  }

  key(file) {
    return path.relative(this.dir, file).split(path.sep).join("/");
  }

  isPluginFile(file) {
    const base = path.basename(file);
    return /\.m?js$/.test(base) && !base.startsWith("_");
  }

  find(name) {
    const n = String(name || "").replace(/\.m?js$/i, "");
    for (const key of this.plugins.keys())
      if (key.replace(/\.m?js$/i, "") === n) return key;
    return null;
  }

  files(dir = this.dir) {
    if (!fs.existsSync(dir)) return [];
    const out = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith("_") || entry.name === "node_modules") continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) out.push(...this.files(full));
      else if (this.isPluginFile(full)) out.push(full);
    }
    return out.sort();
  }

  async load(file) {
    const key = this.key(file);
    try {
      const mod = await import(pathToFileURL(file).href + "?v=" + Date.now());
      const plugin = mod.default ?? mod.handler;
      if (!plugin || !["function", "object"].includes(typeof plugin)) {
        throw new Error('no exporta nada (usa "export default handler")');
      }
      this.plugins.set(key, plugin);
      this.errors.delete(key);
      return { ok: true, key };
    } catch (e) {
      this.errors.set(key, e);
      const keeping = this.plugins.has(key)
        ? c.gray(" (se mantiene la versión anterior)")
        : "";
      log.error(
        `No se pudo cargar ${c.bold("plugins/" + key)}: ${e.message}${keeping}`,
      );
      if (e instanceof SyntaxError) {
        const check = spawnSync(process.execPath, ["--check", file], {
          encoding: "utf8",
        });
        if (check.stderr)
          console.log(
            c.gray(check.stderr.trim().split("\n").slice(0, 6).join("\n")),
          );
      }
      return { ok: false, key, error: e };
    }
  }

  unload(key) {
    const had = this.plugins.delete(key);
    this.errors.delete(key);
    return had;
  }

  async loadAll() {
    const files = this.files();
    const seen = new Set();
    for (const file of files) {
      seen.add(this.key(file));
      await this.load(file);
    }
    for (const key of [...this.plugins.keys()])
      if (!seen.has(key)) this.unload(key);
    const bad = this.errors.size;
    log.plugin(
      `${c.bold(this.plugins.size)} plugins cargados${bad ? c.redBright(` · ${bad} con errores`) : ""}`,
    );
    return { loaded: this.plugins.size, errors: bad };
  }

  watch() {
    const onChange = (_, filename) =>
      filename && this.changed(path.join(this.dir, filename.toString()));
    try {
      this.watcher = fs.watch(this.dir, { recursive: true }, onChange);
    } catch {
      this.watcher = fs.watch(this.dir, onChange);
      log.warn(
        "Tu versión de Node no permite vigilar subcarpetas: la recarga en caliente solo aplica a /plugins (sin subcarpetas).",
      );
    }
    this.watcher.on("error", (e) =>
      log.error("Vigilancia de plugins:", e.message),
    );
  }

  changed(file) {
    if (!this.isPluginFile(file)) return;
    clearTimeout(this.timers.get(file));
    this.timers.set(
      file,
      setTimeout(async () => {
        this.timers.delete(file);
        const key = this.key(file);
        if (key.split("/").some((part) => part.startsWith("_"))) return;
        if (fs.existsSync(file)) {
          const existed = this.plugins.has(key);
          const r = await this.load(file);
          if (r.ok)
            log.plugin(
              existed
                ? `Actualizado: ${c.bold(key)}`
                : `Nuevo plugin: ${c.bold(key)}`,
            );
        } else if (this.unload(key)) {
          log.plugin(`Eliminado: ${c.bold(key)}`);
        }
      }, 300),
    );
  }

  close() {
    this.watcher?.close();
  }
}
