import { selectorIdioma, fijarIdioma, IDIOMAS } from "../src/idioma.js";

const CONFIRMACION = {
  es: "✅ Listo, ahora te hablaré en *español* 🇪🇸\n\n_Puedes cambiarlo cuando quieras con /idioma_",
  en: "✅ Done! I'll talk to you in *English* 🇺🇸\n\n_You can change it anytime with /language_",
};

const handler = async (m, { chill }) => {
  const s = selectorIdioma(m.sender);

  await chill.sinTraducir(() => m.reply(s.texto, s.extra));
};

handler.action = /^lang:(es|en):(-?\d+)(?::(start))?$/;
handler.onAction = async (m, extra) => {
  const { chill, user, plugins, match } = extra;
  const [, lang, uid, origen] = match;
  if (String(m.sender) !== uid) {
    return chill.sinTraducir(() =>
      m.answer(
        "🚫 Este selector es de otra persona / This selector belongs to someone else",
        true,
      ),
    );
  }

  user.lang = lang;
  fijarIdioma(lang);
  await chill.sinTraducir(async () => {
    await m.edit(CONFIRMACION[lang]).catch(() => {});
    await m.answer(IDIOMAS[lang]);
  });

  if (origen === "start" && m.message) {
    const menu = plugins.list().find(([k]) => k === "main-menu.js")?.[1];
    if (typeof menu === "function")
      await menu.call(chill, m, {
        ...extra,
        usedPrefix: "/",
        command: "menu",
        lang,
      });
  }
};

handler.help = ["idioma"];
handler.tags = ["main"];
handler.command = ["idioma", "lang", "language", "lenguaje"];
handler.description = "Cambiar idioma / Change language";
handler.cooldown = 2;

export default handler;
