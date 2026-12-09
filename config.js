// Token que te da @BotFather (también puedes usar la variable de entorno BOT_TOKEN)
global.token = process.env.BOT_TOKEN || "PEGA_AQUI_TU_TOKEN";

// Para mandar archivos de más de 50 MB (hasta 2000 MB): api_id y api_hash de https://my.telegram.org
global.telegramApi = { id: "", hash: "" };

// Dueños del bot: [ID numérico de Telegram, 'Nombre']
// Para saber tu ID, escríbele /id al bot.
global.owner = [[123456789, "Tu nombre"]];

global.botname = "ChillBot";

// Prefijos aceptados para los comandos (/menu, .menu, #menu, !menu)
global.prefix = ["/", ".", "#", "!"];

// Zona horaria para la hora y fecha que muestra el menú
global.zonaHoraria = "America/Tegucigalpa";

// Fotos del menú: pon tus imágenes en la carpeta media/menu (jpg, png o webp)
// y/o agrega enlaces aquí. Se elige una al azar y cambia al moverte entre secciones.
global.menuImagenes = [
  // 'https://ejemplo.com/foto.jpg',
];

// Economía y niveles
global.moneda = "ChillCoins";
global.multiplier = 1; // dificultad para subir de nivel (más alto = más difícil)

global.APIs = {
  chillbot: "https://chillbotweb.vercel.app",
};

global.mensajes = {
  owner: "👑 Este comando es solo para el dueño de *ChillBot*.",
  group: "👥 Este comando solo funciona en grupos.",
  private: "💬 Este comando solo funciona en el chat privado.",
  admin: "🛡️ Necesitas ser *administrador* del grupo.",
  botAdmin: "🤖 Necesito ser *administrador* para hacer eso.",
  level: "⭐ Necesitas nivel *{nivel}* para usar este comando.",
  cooldown: "⏳ Espera *{tiempo}s* antes de volver a usarlo.",
  error: "❌ Ocurrió un error al ejecutar el comando.",
};
