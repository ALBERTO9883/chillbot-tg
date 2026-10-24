// Formato de textos: convierte el estilo de WhatsApp a HTML de Telegram
// *negrita*  _cursiva_  ~tachado~  `código`  ```bloque```  > cita

export const escapeHtml = (s = "") =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const EDGE = "[\\s\\p{P}\\p{S}]";

function wrapStyle(text, mark, tag) {
  const m = mark === "*" ? "\\*" : mark;
  const re = new RegExp(
    `(^|${EDGE})${m}(?=\\S)([^\\n]*?\\S)${m}(?=$|${EDGE})`,
    "gmu",
  );
  return text.replace(re, (_, pre, inner) => `${pre}<${tag}>${inner}</${tag}>`);
}

export function waToHtml(input = "") {
  const kept = [];
  const keep = (html) => `\u0000${kept.push(html) - 1}\u0000`;
  let s = String(input);

  s = s.replace(/```(?:[a-z]*\n)?([\s\S]*?)```/gi, (_, code) =>
    keep(`<pre>${escapeHtml(code)}</pre>`),
  );
  s = s.replace(/`([^`\n]+)`/g, (_, code) =>
    keep(`<code>${escapeHtml(code)}</code>`),
  );
  s = escapeHtml(s);

  s = s.replace(/(?:^&gt; .*(?:\n|$))+/gm, (block) => {
    const body = block
      .replace(/\n$/, "")
      .split("\n")
      .map((l) => l.replace(/^&gt; /, ""))
      .join("\n");
    return `<blockquote>${body}</blockquote>${block.endsWith("\n") ? "\n" : ""}`;
  });

  s = wrapStyle(s, "*", "b");
  s = wrapStyle(s, "_", "i");
  s = wrapStyle(s, "~", "s");
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => kept[Number(i)]);
}

export function splitText(text, limit = 4000) {
  const parts = [];
  let rest = String(text);
  while (rest.length > limit) {
    let cut = rest.lastIndexOf("\n", limit);
    if (cut < limit * 0.5) cut = rest.lastIndexOf(" ", limit);
    if (cut < limit * 0.5) cut = limit;
    const code = rest.charCodeAt(cut - 1);
    if (code >= 0xd800 && code <= 0xdbff) cut--; // no partir emojis a la mitad
    parts.push(rest.slice(0, cut));
    rest = rest.slice(cut).replace(/^\n/, "");
  }
  if (rest.length || !parts.length) parts.push(rest);
  return parts;
}

export const truncate = (s = "", n = 100) => {
  s = String(s);
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
};

export function formatBytes(bytes = 0) {
  if (!bytes) return "0 B";
  const u = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    u.length - 1,
  );
  return `${(bytes / 1024 ** i).toFixed(i ? 1 : 0)} ${u[i]}`;
}
