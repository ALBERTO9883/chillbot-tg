// ╭──────────────────────────────────────────────────────────╮
// │  PLANTILLA DE PLUGIN — los archivos que empiezan con _     │
// │  NO se cargan. Copia este archivo, quítale el _ y edítalo. │
// ╰──────────────────────────────────────────────────────────╯
// import { algo } from '../lib/mi-libreria.js'   ← así se importan las librerías

const handler = async (m, { chill, args, text, command, usedPrefix, user, chat, db, isOwner, isAdmin, isBotAdmin }) => {
  // m.text      → texto completo          m.sender  → ID de quien escribió
  // m.chat      → ID del chat             m.name    → nombre de quien escribió
  // m.quoted    → mensaje respondido      m.isGroup / m.isPrivate
  // text        → lo que va después del comando   args → text separado por espacios
  // user        → datos del usuario en database.json (exp, level, coins...)

  if (!text) throw `✳️ Uso: *${usedPrefix + command} algo*` // throw 'texto' = responder ese texto

  user.coins += 10 // se guarda solo en database.json
  await m.react('🔥')
  await m.reply(`Hola *${m.name}*, escribiste: ${text}`)
}

handler.help = ['ejemplo <texto>'] // cómo aparece en el menú
handler.tags = ['tools'] // sección del menú: main, search, dl, anime, rpg, tools, group, owner (o una nueva)
handler.command = ['ejemplo', 'example'] // también acepta una RegExp: /^(ejemplo|example)$/i
handler.description = 'Descripción corta' // aparece en el menú "/" de Telegram

// Opcionales:
// handler.owner = true      solo el dueño
// handler.group = true      solo en grupos
// handler.private = true    solo en privado
// handler.admin = true      solo admins del grupo
// handler.botAdmin = true   el bot debe ser admin
// handler.level = 5         nivel mínimo
// handler.cooldown = 10     segundos de espera entre usos (por defecto 3)
// handler.exp = 20          exp que gana al usarlo (por defecto 5)
// handler.silent = true     no avisar cuando falta un permiso
// handler.typing = false    no mostrar "escribiendo..."
// handler.disabled = true   desactivar sin borrar el archivo
// handler.customPrefix = /^hola/i   comando sin prefijo
//
// handler.all = async (m, extra) => {}      se ejecuta con TODOS los mensajes
// handler.before = async (m, extra) => {}   antes de los comandos; return true corta el mensaje
// handler.action = /^ejemplo:/              patrón del callback_data de tus botones
// handler.onAction = async (m, { data, match }) => { await m.answer('¡Tocado!') }

export default handler
