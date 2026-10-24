const teclado = (chill, n) =>
  chill.teclado([
    [
      ["👍 Me gusta", "botones:like"],
      ["👎 No", "botones:dislike"],
    ],
    [[`🔢 Contador: ${n}`, `botones:sumar:${n}`]],
    [["🌐 Telegram", "https://telegram.org"]],
  ]);

const handler = async (m, { chill }) => {
  await m.reply("🎛️ *Ejemplo de botones*\n\nToca uno:", teclado(chill, 0));
};

handler.action = /^botones:(\w+)(?::(\d+))?$/;
handler.onAction = async (m, { chill, match }) => {
  const [, accion, num] = match;
  if (accion === "like") return m.answer("¡Gracias! 💙");
  if (accion === "dislike") return m.answer("Uy 😅 lo tomaré en cuenta", true);
  if (accion === "sumar") {
    const n = Number(num) + 1;
    await m.edit(
      `🎛️ *Ejemplo de botones*\n\nÚltimo en tocar: *${m.name}*`,
      teclado(chill, n),
    );
    return m.answer(`Contador: ${n}`);
  }
};

handler.help = ["botones"];
handler.tags = ["tools"];
handler.command = ["botones", "buttons"];
handler.description = "Ejemplo de botones";

export default handler;
