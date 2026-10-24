export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const randomInt = (min, max) =>
  Math.floor(Math.random() * (max - min + 1)) + min;

export const pickRandom = (list) =>
  list[Math.floor(Math.random() * list.length)];

export function runtime(ms) {
  const s = Math.floor(ms / 1000);
  const parts = [
    [Math.floor(s / 86400), "d"],
    [Math.floor((s % 86400) / 3600), "h"],
    [Math.floor((s % 3600) / 60), "m"],
    [s % 60, "s"],
  ].filter(([n]) => n > 0);
  return parts.length ? parts.map(([n, u]) => n + u).join(" ") : "0s";
}

export function formatBytes(bytes = 0) {
  if (!bytes) return "0 B";
  const u = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    u.length - 1,
  );
  return `${(bytes / 1024 ** i).toFixed(i ? 1 : 0)} ${u[i]}`;
}

export const formatNumber = (n = 0) => Number(n).toLocaleString("es-MX");

export const isUrl = (text = "") =>
  /^https?:\/\/\S+$/i.test(String(text).trim());

export const escapeHtml = (s = "") =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const UA = { "user-agent": "ChillBot/1.0 (bot de Telegram)" };

export async function fetchJson(
  url,
  { timeout = 30_000, headers = {}, ...opts } = {},
) {
  const res = await fetch(url, {
    ...opts,
    headers: { ...UA, ...headers },
    signal: AbortSignal.timeout(timeout),
  });
  if (!res.ok) {
    const err = new Error(`La API respondió ${res.status} ${res.statusText}`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

export async function getBuffer(
  url,
  { timeout = 60_000, headers = {}, ...opts } = {},
) {
  const res = await fetch(url, {
    ...opts,
    headers: { ...UA, ...headers },
    signal: AbortSignal.timeout(timeout),
  });
  if (!res.ok)
    throw new Error(`No se pudo descargar (${res.status} ${res.statusText})`);
  return Buffer.from(await res.arrayBuffer());
}
