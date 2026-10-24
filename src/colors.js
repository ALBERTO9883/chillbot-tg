import util from "util";

const enabled = !process.env.NO_COLOR;
const wrap = (open, close) => (s) =>
  enabled ? `\x1b[${open}m${s}\x1b[${close}m` : String(s);

export const c = {
  bold: wrap(1, 22),
  dim: wrap(2, 22),
  italic: wrap(3, 23),
  underline: wrap(4, 24),
  red: wrap(31, 39),
  green: wrap(32, 39),
  yellow: wrap(33, 39),
  blue: wrap(34, 39),
  magenta: wrap(35, 39),
  cyan: wrap(36, 39),
  white: wrap(37, 39),
  gray: wrap(90, 39),
  redBright: wrap(91, 39),
  greenBright: wrap(92, 39),
  yellowBright: wrap(93, 39),
  blueBright: wrap(94, 39),
  magentaBright: wrap(95, 39),
  cyanBright: wrap(96, 39),
  bgRed: wrap(41, 49),
  bgGreen: wrap(42, 49),
  bgBlue: wrap(44, 49),
  bgMagenta: wrap(45, 49),
  bgCyan: wrap(46, 49),
};

export const time = () =>
  new Date().toLocaleTimeString("es", { hour12: false });

const TOKEN_RE = /\d{5,}:[\w-]{30,}/g;
const fmt = (args) =>
  args
    .map((a) =>
      a instanceof Error
        ? a.stack || a.message
        : typeof a === "string"
          ? a
          : util.inspect(a, { depth: 3, colors: enabled }),
    )
    .join(" ")
    .replace(TOKEN_RE, "[TOKEN]");

const line =
  (tag, color) =>
  (...args) =>
    console.log(`${c.gray(`[${time()}]`)} ${color(tag)} ${fmt(args)}`);

export const log = {
  info: line("[INFO]", c.cyan),
  ok: line("[ OK ]", c.greenBright),
  warn: line("[AVISO]", c.yellowBright),
  error: line("[ERROR]", c.redBright),
  net: line("[CONEXIÓN]", c.blueBright),
  plugin: line("[PLUGIN]", c.magentaBright),
  db: line("[DB]", c.yellow),
};

const LOGO = [
  "   ____ _     _ _ _ ____        _   ",
  "  / ___| |__ (_) | | __ )  ___ | |_ ",
  " | |   | '_ \\| | | |  _ \\ / _ \\| __|",
  " | |___| | | | | | | |_) | (_) | |_ ",
  "  \\____|_| |_|_|_|_|____/ \\___/ \\__|",
];

export function banner(subtitle = "Telegram · grammY · Plugins") {
  const colors = [
    c.cyanBright,
    c.cyanBright,
    c.blueBright,
    c.magentaBright,
    c.magentaBright,
  ];
  console.log("");
  LOGO.forEach((l, i) => console.log(colors[i](c.bold(l))));
  console.log(c.gray(`        ${subtitle}\n`));
}
