import fs from "fs";
import path from "path";
import { log } from "./colors.js";

const ROOT = () => ({ users: {}, chats: {}, settings: {}, stats: {} });

// Campos por defecto. Si agregas uno nuevo aquí, los usuarios viejos lo reciben solos.
export const USER_DEFAULTS = () => ({
  name: "",
  username: "",
  exp: 0,
  level: 0,
  coins: 0,
  messages: 0,
  commands: 0,
  lastDaily: 0,
  banned: false,
  registered: Date.now(),
});

export const CHAT_DEFAULTS = () => ({
  name: "",
  isBanned: false,
  antilink: false,
  autolevelup: true,
});

function fill(obj, defaults) {
  for (const [k, v] of Object.entries(defaults)) if (!(k in obj)) obj[k] = v;
  return obj;
}

export class Database {
  constructor(file) {
    this.file = path.resolve(file);
    this.data = ROOT();
    this._last = "";
    this._timer = null;
  }

  load() {
    try {
      if (fs.existsSync(this.file)) {
        const raw = fs.readFileSync(this.file, "utf8");
        const parsed = raw.trim() ? JSON.parse(raw) : {};
        this.data = { ...ROOT(), ...parsed };
        for (const k of Object.keys(ROOT())) {
          if (!this.data[k] || typeof this.data[k] !== "object")
            this.data[k] = {};
        }
      }
      this._last = JSON.stringify(this.data, null, 2);
      const n = Object.keys(this.data.users).length;
      log.db(
        `database.json cargada (${n} usuario${n === 1 ? "" : "s"}, ${Object.keys(this.data.chats).length} chats)`,
      );
    } catch (e) {
      const backup =
        this.file.replace(/\.json$/i, "") + `.corrupta-${Date.now()}.json`;
      try {
        fs.copyFileSync(this.file, backup);
      } catch {}
      log.error(
        `database.json estaba dañada (${e.message}). Copia guardada en ${path.basename(backup)}; se empieza una nueva.`,
      );
      this.data = ROOT();
    }
    return this;
  }

  save() {
    const json = JSON.stringify(this.data, null, 2);
    if (json === this._last) return false;
    const tmp = this.file + ".tmp";
    fs.writeFileSync(tmp, json);
    try {
      fs.renameSync(tmp, this.file);
    } catch {
      fs.writeFileSync(this.file, json);
      try {
        fs.unlinkSync(tmp);
      } catch {}
    }
    this._last = json;
    return true;
  }

  autosave(ms = 30_000) {
    clearInterval(this._timer);
    this._timer = setInterval(() => {
      try {
        this.save();
      } catch (e) {
        log.error("No se pudo guardar database.json:", e.message);
      }
    }, ms);
    this._timer.unref();
  }

  user(id, name) {
    const users = this.data.users;
    const u = (users[id] ??= USER_DEFAULTS());
    fill(u, USER_DEFAULTS());
    if (name) u.name = name;
    return u;
  }

  chat(id, name) {
    const chats = this.data.chats;
    const ch = (chats[id] ??= CHAT_DEFAULTS());
    fill(ch, CHAT_DEFAULTS());
    if (name) ch.name = name;
    return ch;
  }
}
