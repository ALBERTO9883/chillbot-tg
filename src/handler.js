import { smsg } from "./lib/simple.js"
import { esPremium, sincronizar, tiempoRestante } from "./lib/premium.js"
import { revisar as revisarSpam } from "./lib/antispam.js"
import { costoDe as costoGalletas, pagaGalletas, alcanza as alcanzaGalletas, gastar as gastarGalletas, textoSinGalletas, textoGastaste, INICIALES as galletasIniciales } from "./lib/galletas.js"
import { contar as contarComando } from "./lib/comandos.js"
import { correr as correrEfimero, segundosDe as efimeroDe } from "./lib/efimero.js"
import { format } from "util"
import { fileURLToPath } from "url"
import path, { join } from "path"
import fs, { unwatchFile, watchFile } from "fs"
import chalk from "chalk"
import fetch from "node-fetch"
import ws from "ws"
import { AsyncLocalStorage } from "async_hooks"

const isNumber = x => typeof x === "number" && !isNaN(x)
const delay = ms => isNumber(ms) && new Promise(resolve => setTimeout(function () {
clearTimeout(this)
resolve()
}, ms))

const AVISAR_ERRORES_A = []
const ERROR_REPETIDO_CADA = 15 * 60 * 1000
const ERRORES_MAXIMO = 12
const ERRORES_VENTANA = 10 * 60 * 1000
const ERROR_DE_CONEXION = /Connection (Closed|Terminated|Lost)|Timed Out|rate-overlimit|Stream Errored|not-authorized/i
const RAIZ_BOT = path.dirname(fileURLToPath(import.meta.url))

function taparSecretos(texto) {
let t = String(texto || "")
const secretos = new Set()
const juntar = (v, hondo = 0) => {
if (typeof v === "string") { if (v.length >= 8 && !v.includes("://")) secretos.add(v) }
else if (hondo < 3 && v && typeof v === "object") Object.values(v).slice(0, 200).forEach((x) => juntar(x, hondo + 1))
}
for (const k of Object.keys(global)) if (/key|token|secret|pass|cookie|apikey|^api|clave/i.test(k)) juntar(global[k])
for (const [k, v] of Object.entries(process.env)) if (/key|token|secret|pass/i.test(k)) juntar(v)
for (const s of [...secretos].sort((a, b) => b.length - a.length)) t = t.split(s).join("‹oculto›")
return t
.replace(/bot\d{6,}:[A-Za-z0-9_-]{20,}/g, "bot‹oculto›")
.replace(/([?&](?:api_?key|key|token|access_token|secret|apikey)=)[^&\s"']+/gi, "$1‹oculto›")
}

const LOGS = {
  activo: true,
  nombre: 'ChillBot',
  secreto: 'chill-8fK2pQ9xLm',
}

function subirLog(datos = {}) {
if (!LOGS.activo || !LOGS.secreto || !datos.error) return
const cuerpo = { bot: LOGS.nombre, plataforma: "WhatsApp" }
for (const [k, v] of Object.entries(datos)) if (v !== undefined && v !== null && v !== "") cuerpo[k] = typeof v === "number" ? v : taparSecretos(String(v))
const api = String(global.chillbotApi || "https://chillbotweb.vercel.app").replace(/\/+$/, "")
const ctrl = new AbortController()
const reloj = setTimeout(() => ctrl.abort(), 8000)
fetch(`${api}/api/logs`, {
method: "POST",
headers: { "Content-Type": "application/json", "x-chillbot-secret": LOGS.secreto },
body: JSON.stringify(cuerpo),
signal: ctrl.signal,
})
.then((r) => { if (!r.ok) console.error(`[logs] la API no aceptó el error (HTTP ${r.status})`) })
.catch((e) => console.error("[logs] no se pudo subir el error:", e?.message || e))
.finally(() => clearTimeout(reloj))
}
global.subirLog = subirLog

const contextoComando = global.__contextoComando || (global.__contextoComando = new AsyncLocalStorage())
const MAX_ATRAPADOS_POR_COMANDO = 10

function errorDeConsola(args) {
const err = args.find((a) => a instanceof Error || (a && typeof a === "object" && typeof a.message === "string" && a.stack))
const texto = args.map((a) => (a instanceof Error ? "" : typeof a === "string" ? a : (() => { try { return JSON.stringify(a) } catch { return String(a) } })())).filter(Boolean).join(" ").trim()
if (err) return { err, prefijo: texto }
return texto ? { err: { message: texto, stack: "" }, prefijo: "" } : null
}

function subirAtrapado(ctx, datosError, extra = {}) {
if (ctx.subidos >= MAX_ATRAPADOS_POR_COMANDO) return
ctx.subidos++
const { m, plugin, comando, grupo, argumentos, conn } = ctx
const err = datosError.err || {}
const subBot = global.conn?.user?.jid && conn?.user?.jid && global.conn.user.jid !== conn.user.jid
subirLog({
tipo: "atrapado",
error: String(err.message || err || "error sin mensaje").split("\n")[0],
nombreError: err.name,
codigo: [err.code, err.status, err.response?.status, err.output?.statusCode].filter((x) => x !== undefined && x !== null).join(" · "),
comando,
argumentos,
archivo: `plugins/${plugin}`,
...contextoDelMensaje(m, grupo),
rastro: err.stack ? rastroCorto(err) : undefined,
...extra,
...(subBot ? { bot: `${LOGS.nombre} (sub-bot +${conn.user.jid.split("@")[0]})` } : {}),
})
}

if (!global.__consoleErrorOriginal) {
global.__consoleErrorOriginal = console.error
console.error = (...args) => {
global.__consoleErrorOriginal(...args)
try { global.__alErrorDeConsola?.(args) } catch {}
}
}
global.__alErrorDeConsola = (args) => {
const ctx = contextoComando.getStore()
if (!ctx || ctx.terminado) return
if (typeof args[0] === "string" && args[0].startsWith("[logs]")) return
const datos = errorDeConsola(args)
if (!datos) return
subirAtrapado(ctx, datos, datos.prefijo ? { contexto: `console.error: ${datos.prefijo.slice(0, 200)}` } : {})
}

function vigilarRespuestas(conn) {
if (!conn || conn.__vigiaLogs) return
conn.__vigiaLogs = true
const enviar = conn.sendMessage
conn.sendMessage = function (jid, contenido, ...resto) {
const ctx = contextoComando.getStore()
if (ctx && contenido) {
if (contenido.react?.text === "❌") ctx.reaccionError = true
const t = contenido.text ?? contenido.caption
if (typeof t === "string" && /^\s*❌/.test(t) && !ctx.respuestaError) ctx.respuestaError = t
}
return enviar.call(this, jid, contenido, ...resto)
}
}

const TIPOS_MENSAJE = {
conversation: "texto", extendedTextMessage: "texto", imageMessage: "imagen", videoMessage: "video", audioMessage: "audio",
stickerMessage: "sticker", documentMessage: "documento", documentWithCaptionMessage: "documento", locationMessage: "ubicación",
contactMessage: "contacto", pollCreationMessage: "encuesta", buttonsResponseMessage: "botón", templateButtonReplyMessage: "botón",
listResponseMessage: "lista", interactiveResponseMessage: "botón", reactionMessage: "reacción", viewOnceMessageV2: "ver una vez",
}

function contextoDelMensaje(m, grupo) {
if (!m) return {}
const q = m.quoted
const numero = String(m.sender || "").split("@")[0]
const detalles = [
m.fromMe && "lo mandó el propio bot",
m.isBaileys && "mensaje de Baileys",
m.messageTimestamp && `enviado ${new Date(Number(m.messageTimestamp) * 1000).toISOString()}`,
m.mentionedJid?.length && `menciona a ${m.mentionedJid.length}`,
q?.sender && `respondía a +${String(q.sender).split("@")[0]}`,
m.msg?.contextInfo?.isForwarded && "reenviado",
].filter(Boolean)
return {
usuario: m.sender?.endsWith("@lid") ? `${numero} (LID)` : numero,
nombre: m.pushName || m.name,
chat: m.isGroup ? (grupo || "un grupo") : "privado",
chatId: m.chat,
tipoMensaje: TIPOS_MENSAJE[m.mtype] || m.mtype,
mensaje: String(m.text || "").slice(0, 600),
citado: q ? `[${TIPOS_MENSAJE[q.mtype] || q.mtype || "mensaje"}] ${String(q.text || "").slice(0, 350)}` : undefined,
contexto: detalles.join(" · "),
}
}

function rastroCorto(err) {
const pila = String(err?.stack || err || "")
return pila
.split("\n")
.slice(0, 8)
.map((l) => l.replace(/file:\/\//g, "").split(RAIZ_BOT + path.sep).join("").trim())
.join("\n")
.slice(0, 1500)
}

async function avisarErrorAlOwner(m, err, { plugin, comando, grupo, argumentos } = {}) {
const mensajeError = String(err?.message || err || "error sin mensaje").split("\n")[0]

const subBot = global.conn?.user?.jid && this.user?.jid && global.conn.user.jid !== this.user.jid
subirLog({
tipo: "comando",
error: mensajeError,
nombreError: err?.name,
codigo: [err?.code, err?.status, err?.response?.status, err?.output?.statusCode].filter((x) => x !== undefined && x !== null).join(" · "),
comando,
argumentos,
archivo: `plugins/${plugin}`,
...contextoDelMensaje(m, grupo),
rastro: rastroCorto(err),
...(subBot ? { bot: `${LOGS.nombre} (sub-bot +${this.user.jid.split("@")[0]})` } : {}),
})
if (ERROR_DE_CONEXION.test(mensajeError)) return

const g = (global.__erroresAvisados ||= { vistos: {}, desde: 0, cuenta: 0 })
const ahora = Date.now()
const llave = `${plugin}|${mensajeError.slice(0, 120)}`
const visto = g.vistos[llave]
if (visto && ahora < visto.hasta) { visto.repetido++; return }
if (ahora - g.desde > ERRORES_VENTANA) { g.desde = ahora; g.cuenta = 0 }
if (++g.cuenta > ERRORES_MAXIMO) return
const repetido = visto?.repetido || 0
g.vistos[llave] = { hasta: ahora + ERROR_REPETIDO_CADA, repetido: 0 }
for (const [k, v] of Object.entries(g.vistos)) if (ahora > v.hasta + ERROR_REPETIDO_CADA) delete g.vistos[k]

const principal = global.conn
const sirve = principal?.user && principal.ws?.socket?.readyState !== ws.CLOSED
const conn = sirve ? principal : this
const esSubBot = principal?.user?.jid && this.user?.jid && principal.user.jid !== this.user.jid

const numeros = (AVISAR_ERRORES_A.length ? AVISAR_ERRORES_A : global.owner || [])
.map((v) => String(Array.isArray(v) ? v[0] : v).replace(/[^0-9]/g, ""))
.filter(Boolean)
if (!numeros.length) return

const usuario = String(m.sender || "").split("@")[0]
const texto = taparSecretos(`🐞 *Error en un comando*

- \`COMANDO\` ${comando}
- \`ARCHIVO\` plugins/${plugin}
- \`USUARIO\` @${usuario}${m.pushName ? ` _(${m.pushName})_` : ""}
- \`CHAT\` ${m.isGroup ? (grupo || "un grupo") : "privado"}${esSubBot ? `\n- \`SUB-BOT\` +${this.user.jid.split("@")[0]}` : ""}
- \`MENSAJE\` ${String(m.text || "").slice(0, 200)}
- \`ERROR\` ${mensajeError.slice(0, 300)}${repetido ? `\n- _Se repitió ${repetido} ${repetido === 1 ? "vez" : "veces"} más en los últimos 15 min._` : ""}

\`\`\`${rastroCorto(err)}\`\`\``)

for (const n of numeros) {
await conn.sendMessage(`${n}@s.whatsapp.net`, { text: texto, mentions: m.sender ? [m.sender] : [] })
.catch((e) => console.error("[aviso de error] no se pudo mandar al owner:", e?.message || e))
}
}

const BIENVENIDA = {
  api: 'https://api.popcat.xyz/v2/welcomecard',
  fondo: 'https://files.catbox.moe/msdzb4.jpg',
  avatarPorDefecto: 'https://files.catbox.moe/sw83bq.jpg',
  saludo: 'Hola amigo',
  texto: 'Bienvenido a este hermoso grupo',
  miembro: 'Miembro',
}

function nombreParaTarjeta(nombre) {
  const limpio = String(nombre || '')
    .normalize('NFKC')
    .replace(/[^\p{Script=Latin}\p{N} ._'-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!limpio || !/\p{Script=Latin}/u.test(limpio) || /^[+\d\s()-]+$/.test(limpio)) return ''
  return limpio.length > 18 ? limpio.slice(0, 18).trim() : limpio
}

async function tarjetaDeBienvenida({ avatar, nombre, miembros }) {
  const q = new URLSearchParams({
    background: BIENVENIDA.fondo,
    text1: nombre ? `Hola, ${nombre}` : BIENVENIDA.saludo,
    text2: BIENVENIDA.texto,
    text3: `${BIENVENIDA.miembro} ${miembros}`,
    avatar,
  })
  const corte = new AbortController()
  const reloj = setTimeout(() => corte.abort(), 20000)
  try {
    const res = await fetch(`${BIENVENIDA.api}?${q}`, { signal: corte.signal })
    const tipo = res.headers.get('content-type') || ''
    if (!res.ok || !/^image\//i.test(tipo)) throw new Error(`popcat contestó ${res.status} (${tipo || 'sin tipo'})`)
    const imagen = Buffer.from(await res.arrayBuffer())
    if (imagen.length < 1000) throw new Error('popcat mandó una imagen vacía')
    return imagen
  } finally {
    clearTimeout(reloj)
  }
}

export async function participantsUpdate({ id, participants, action, simulado = false }) {
try {
if (!id || !Array.isArray(participants) || !['add', 'remove'].includes(action)) return
if (global.db.data == null) await global.loadDatabase()
const chat = global.db.data.chats[id] || {}
if (!chat.welcome && !simulado) return
await this.__gruposActualizando?.[id]?.catch?.(() => {})
const guardada = this.chats?.[id]?.metadata
const metadata = guardada?.participants?.length ? guardada : await this.groupMetadata(id).catch(() => null)
if (!metadata) return

for (const p of participants) {
    let user = typeof p === 'string' ? p : (p?.phoneNumber || p?.jid || p?.id || '')
    if (!user) continue
    if (user.endsWith('@lid')) user = (await this.resolveLid?.(user, id).catch(() => null)) || user
    if (this.user?.jid && user === this.user.jid) continue

    if (action == 'add') {
        const foto = await this.profilePictureUrl(user, 'image').catch(() => null)
        const nombre = nombreParaTarjeta(this.getName?.(user))
        const miembros = metadata.participants.length
        let imagen = null
        for (const avatar of [...new Set([foto || BIENVENIDA.avatarPorDefecto, BIENVENIDA.avatarPorDefecto])]) {
            try {
                imagen = await tarjetaDeBienvenida({ avatar, nombre, miembros })
                break
            } catch (e) {
                console.error('[bienvenida] la tarjeta no salió:', e?.message || e)
            }
        }
        if (imagen) {
            await this.sendMessage(id, { image: imagen }).catch(console.error)
        } else {
            const text = (chat.sWelcome || '👋 *¡Bienvenido, @user!*\n\n- _Ya eres parte de *@subject*._\n- `MIEMBROS` @count').replace(/@all/g, '').replace(/@user/g, '@' + user.split('@')[0]).replace(/@subject/g, metadata.subject).replace(/@count/g, miembros)
            await this.sendMessage(id, { text, contextInfo: { mentionedJid: [user] } }).catch(console.error)
        }

    } else if (action == 'remove') {
        const text = (chat.sBye || '👋 *Adiós, @user*\n\n- _Que te vaya bien._').replace(/@user/g, '@' + user.split('@')[0])
        await this.sendMessage(id, { text, contextInfo: { mentionedJid: [user] }}).catch(console.error)
    }
}
} catch (e) {
console.error(e)
}
}

const configCache = new Map()
function leerConfigBot(botNumber) {
const hit = configCache.get(botNumber)
if (hit && Date.now() - hit.t < 60000) return hit.v
let v = null
try {
const p = path.join(global.jadi, botNumber, 'config.json')
if (fs.existsSync(p)) v = JSON.parse(fs.readFileSync(p, 'utf-8'))
} catch (e) {
console.error('Error leyendo la config del sub-bot:', e?.message || e)
}
configCache.set(botNumber, { t: Date.now(), v })
return v
}

export async function handler(chatUpdate) {
if (!chatUpdate || !Array.isArray(chatUpdate.messages) || !chatUpdate.messages.length) return
const botNumber = (this.user?.jid || '').split('@')[0]
const config = botNumber ? leerConfigBot(botNumber) : null
if (config) {
if (config.name) global.botname = config.name
if (config.banner) global.banner = config.banner
}

this.msgqueque = this.msgqueque || []
this.uptime = this.uptime || Date.now()
this.pushMessage(chatUpdate.messages).catch(console.error)
if (global.db.data == null) await global.loadDatabase()

for (const raw of chatUpdate.messages) {
if (!raw) continue
try {
await procesarMensaje.call(this, raw, chatUpdate)
} catch (e) {
console.error(e)
}
}
}

const PERMITIDOS_PRIVADO = new Set(["code", "qr", "serbot", "jadibot", "p", "ping", "estado", "status", "infobot", "botinfo", "report", "reportar", "invite", "join", "logout", "suggest", "help", "menu", "menú", "owner", "creador", "canjear"])
function comandoPermitidoEnPrivado(texto) {
const t = String(texto || "").trim()
if (!t || /^[\p{L}\p{N}]/u.test(t)) return false
const palabra = (t.replace(/^[^\p{L}\p{N}]+/u, "").split(/\s+/)[0] || "").toLowerCase()
return PERMITIDOS_PRIVADO.has(palabra)
}

const TIPOS_IGNORADOS = new Set(["protocolMessage", "reactionMessage", "pollUpdateMessage", "senderKeyDistributionMessage", "messageContextInfo", "keepInChatMessage", "pinInChatMessage", "encReactionMessage"])
function esMensajeReal(m) {
if (m.messageStubType || !m.message) return false
return !TIPOS_IGNORADOS.has(m.mtype)
}

const avisadosPrivado = global.__avisadosPrivado || (global.__avisadosPrivado = new Map())
const DIA = 24 * 60 * 60 * 1000
async function antiPrivado(m) {
const ahora = Date.now()
if (avisadosPrivado.size > 2000) {
for (const [jid, t] of avisadosPrivado) if (ahora - t > DIA) avisadosPrivado.delete(jid)
}
const aviso = avisadosPrivado.get(m.sender)
if (!aviso || ahora - aviso > DIA) {
avisadosPrivado.set(m.sender, ahora)
await m.reply("🚫 *No escribas al privado del bot*\n\n- _Úsame en un grupo._\n- _Si vuelves a escribir aquí, te bloqueo._").catch(() => {})
return
}
if (ahora - aviso < 30000) return
avisadosPrivado.delete(m.sender)
await m.reply("🔒 *Quedas bloqueado*\n\n- _Te lo advertí: el bot no se usa por privado._").catch(() => {})
await this.updateBlockStatus(m.sender, "block").catch((e) => console.error("Anti privado: no se pudo bloquear:", e?.message || e))
}

async function procesarMensaje(raw, chatUpdate) {
let m
try {
m = smsg(this, raw) || raw
if (!m) return
if (typeof m.sender === "string" && m.sender.endsWith("@lid") && typeof this.resolveLid === "function") {
const realSender = await this.resolveLid(m.sender, m.isGroup ? m.chat : null).catch(() => null)
if (realSender && !realSender.endsWith("@lid")) Object.defineProperty(m, "sender", { value: realSender, enumerable: true, configurable: true })
}
m.exp = 0
try {
let user = global.db.data.users[m.sender]
if (typeof user !== "object")
global.db.data.users[m.sender] = {}
if (user) {
if (!("name" in user)) user.name = m.name
if (!isNumber(user.exp)) user.exp = 0
if (!isNumber(user.coin)) user.coin = 0
if (!isNumber(user.bank)) user.bank = 0
if (!isNumber(user.level)) user.level = 0
if (!isNumber(user.health)) user.health = 100
if (!("genre" in user)) user.genre = ""
if (!("birth" in user)) user.birth = ""
if (!("marry" in user)) user.marry = ""
if (!("description" in user)) user.description = ""
if (!("packstickers" in user)) user.packstickers = null
if (!("premium" in user)) user.premium = false
if (!("vip" in user)) user.vip = false
if (!isNumber(user.premiumTime)) user.premiumTime = 0
if (!user.vip && user.premiumTime && user.premiumTime <= Date.now()) user.premiumTime = 0
if (!("banned" in user)) user.banned = false
if (!("bannedReason" in user)) user.bannedReason = ""
if (!isNumber(user.commands)) user.commands = 0
if (!isNumber(user.cookie)) user.cookie = galletasIniciales()
if (!isNumber(user.afk)) user.afk = -1
if (!("afkReason" in user)) user.afkReason = ""
if (!isNumber(user.warn)) user.warn = 0
user.lastSeen = Date.now()
} else global.db.data.users[m.sender] = {
name: m.name,
exp: 0,
coin: 0,
bank: 0,
level: 0,
health: 100,
genre: "",
birth: "",
marry: "",
description: "",
packstickers: null,
premium: false,
premiumTime: 0,
vip: false,
banned: false,
bannedReason: "",
commands: 0,
cookie: galletasIniciales(),
afk: -1,
afkReason: "",
warn: 0,
lastSeen: Date.now()
}
let chat = global.db.data.chats[m.chat]
if (typeof chat !== 'object')
global.db.data.chats[m.chat] = {}
if (chat) {
if (!("isBanned" in chat)) chat.isBanned = false
if (!("welcome" in chat)) chat.welcome = true
if (!("sWelcome" in chat)) chat.sWelcome = ""
if (!("sBye" in chat)) chat.sBye = ""
if (!("detect" in chat)) chat.detect = true
if (!("primaryBot" in chat)) chat.primaryBot = null
if (!("modoadmin" in chat)) chat.modoadmin = false
if (!("antilink" in chat)) chat.antilink = false
if (!("antilink2" in chat)) chat.antilink2 = false
if (!("economy" in chat)) chat.economy = true
if (!("gacha" in chat)) chat.gacha = true
if (!("antispam" in chat)) chat.antispam = true
} else global.db.data.chats[m.chat] = {
isBanned: false,
welcome: true,
sWelcome: "",
sBye: "",
detect: true,
primaryBot: null,
modoadmin: false,
antilink: false,
antilink2: false,
antispam: true,
economy: true,
gacha: true
}
var settings = global.db.data.settings[this.user.jid]
if (typeof settings !== "object")
global.db.data.settings[this.user.jid] = {}
if (settings) {
if (!("self" in settings)) settings.self = false
if (!("restrict" in settings)) settings.restrict = true
if (!("jadibotmd" in settings)) settings.jadibotmd = true
if (!("antiPrivate" in settings)) settings.antiPrivate = false
if (!("gponly" in settings)) settings.gponly = false
} else global.db.data.settings[this.user.jid] = {
self: false,
restrict: true,
jadibotmd: true,
antiPrivate: false,
gponly: false
}} catch (e) {
console.error(e)
}
if (typeof m.text !== "string") m.text = ""
const user = global.db.data.users[m.sender]
try {
const actual = user.name || ""
const nuevo = m.pushName || await this.getName(m.sender)
if (typeof nuevo === "string" && nuevo.trim() && nuevo !== actual) {
user.name = nuevo
}} catch {}
const chat = global.db.data.chats[m.chat]
const setting = global.db.data.settings[this.user.jid]

const isROwner = [...global.owner.map((number) => number)].map(v => v.replace(/[^0-9]/g, "") + "@s.whatsapp.net").includes(m.sender)
const isOwner = isROwner || m.fromMe
sincronizar(m.sender)
const isPrems = isROwner || esPremium(m.sender)
const premRestante = tiempoRestante(m.sender)
const isMods = isOwner

if (opts["nyimak"])  return
if (!m.fromMe && !isROwner && setting?.self) return
const esPrivado = !m.isGroup && m.chat !== "status@broadcast" && !String(m.chat || "").endsWith("@newsletter")
if (esPrivado && !m.fromMe && !isROwner && setting?.gponly && !comandoPermitidoEnPrivado(m.text)) return
if (esPrivado && !m.fromMe && !isROwner && !isPrems && setting?.antiPrivate && !m.isBaileys && esMensajeReal(m) && !comandoPermitidoEnPrivado(m.text)) {
await antiPrivado.call(this, m)
return
}
if (opts["swonly"] && m.chat !== "status@broadcast") return
if (opts["queque"] && m.text && !(isPrems)) {
const queque = this.msgqueque, time = 1000 * 5
const previousID = queque[queque.length - 1]
queque.push(m.id || m.key.id)
setInterval(async function () {
if (queque.indexOf(previousID) === -1) clearInterval(this)
await delay(time)
}, time)
}

if (m.isBaileys) return
m.exp += Math.ceil(Math.random() * 10)
let usedPrefix

const groupMetadata = m.isGroup ? { ...(conn.chats[m.chat]?.metadata || await this.groupMetadata(m.chat).catch(_ => null) || {}), ...(((conn.chats[m.chat]?.metadata || await this.groupMetadata(m.chat).catch(_ => null) || {}).participants) && { participants: ((conn.chats[m.chat]?.metadata || await this.groupMetadata(m.chat).catch(_ => null) || {}).participants || []).map(p => ({ ...p, id: p.jid || p.phoneNumber || p.id, jid: p.jid || p.phoneNumber || p.id, lid: p.lid })) }) } : {}
const participants = ((m.isGroup ? groupMetadata.participants : []) || []).map(participant => ({ id: participant.jid || participant.id, jid: participant.jid || participant.id, lid: participant.lid, admin: participant.admin }))
const userGroup = (m.isGroup ? participants.find((u) => conn.decodeJid(u.jid) === m.sender) : {}) || {}
const botGroup = (m.isGroup ? participants.find((u) => conn.decodeJid(u.jid) == this.user.jid) : {}) || {}
const isRAdmin = userGroup?.admin == "superadmin" || false
const isAdmin = isRAdmin || userGroup?.admin == "admin" || false
const isBotAdmin = botGroup?.admin || false

const hayLink = m.isGroup && m.text && /chat\.whatsapp\.com\/[A-Za-z0-9]{10,}/i.test(m.text)
if (hayLink && !isAdmin && !isOwner && (chat.antilink || chat.antilink2)) {
if (!isBotAdmin) {
await m.reply('⚠️ *Enlace de grupo detectado*\n\n- _No soy admin, así que no puedo borrarlo._').catch(() => {})
} else {
await this.sendMessage(m.chat, { delete: m.key }).catch(() => {})
if (chat.antilink2) {
await this.groupParticipantsUpdate(m.chat, [m.sender], 'remove').catch(() => {})
}
}
}

const ___dirname = path.join(path.dirname(fileURLToPath(import.meta.url)), "./plugins")
for (const name in global.plugins) {
const plugin = global.plugins[name]
if (!plugin) continue
if (plugin.disabled) continue
const __filename = join(___dirname, name)
if (typeof plugin.all === "function") {
try {
await plugin.all.call(this, m, {
chatUpdate,
__dirname: ___dirname,
__filename,
user,
chat,
setting
})
} catch (err) {
console.error(err)
}}
if (!opts["restrict"])
if (plugin.tags && plugin.tags.includes("admin")) {
continue
}
const strRegex = (str) => str.replace(/[|\\{}()[\]^$+*?.]/g, "\\$&")
const pluginPrefix = plugin.customPrefix || conn.prefix || global.prefix
const match = (pluginPrefix instanceof RegExp ?
[[pluginPrefix.exec(m.text), pluginPrefix]] :
Array.isArray(pluginPrefix) ?
pluginPrefix.map(prefix => {
const regex = prefix instanceof RegExp ?
prefix : new RegExp(strRegex(prefix))
return [regex.exec(m.text), regex]
}) : typeof pluginPrefix === "string" ?
[[new RegExp(strRegex(pluginPrefix)).exec(m.text), new RegExp(strRegex(pluginPrefix))]] :
[[[], new RegExp]]).find(prefix => prefix[0]) || [[], null]
if (typeof plugin.before === "function") {
if (await plugin.before.call(this, m, {
match,
conn: this,
participants,
groupMetadata,
userGroup,
botGroup,
isROwner,
isOwner,
isRAdmin,
isAdmin,
isBotAdmin,
isPrems,
chatUpdate,
__dirname: ___dirname,
__filename,
user,
chat,
setting
})) {
continue
}}
if (typeof plugin !== "function") {
continue
}
if ((usedPrefix = (match[0] || "")[0])) {
const noPrefix = m.text.replace(usedPrefix, "")
let [command, ...args] = noPrefix.trim().split(" ").filter(v => v)
args = args || []
let _args = noPrefix.trim().split(" ").slice(1)
let text = _args.join(" ")
command = (command || "").toLowerCase()
const fail = plugin.fail || global.dfail
const isAccept = plugin.command instanceof RegExp ?
plugin.command.test(command) :
Array.isArray(plugin.command) ?
plugin.command.some(cmd => cmd instanceof RegExp ?
cmd.test(command) : cmd === command) :
typeof plugin.command === "string" ?
plugin.command === command : false
global.comando = command

if (m.id.startsWith("NJX-") || (m.fromMe && (m.id.startsWith("BAE5") || m.id.startsWith("B24E") || m.id.startsWith("3EB0")))) continue

if (global.db.data.chats[m.chat].primaryBot && global.db.data.chats[m.chat].primaryBot !== this.user.jid) {
const primaryBotConn = global.conns.find(conn => conn.user.jid === global.db.data.chats[m.chat].primaryBot && conn.ws.socket && conn.ws.socket.readyState !== ws.CLOSED)
const participants = m.isGroup ? (await this.groupMetadata(m.chat).catch(() => ({ participants: [] }))).participants : []
const primaryBotInGroup = participants.some(p => p.jid === global.db.data.chats[m.chat].primaryBot)
if (primaryBotConn && primaryBotInGroup || global.db.data.chats[m.chat].primaryBot === global.conn.user.jid) {
throw !1
} else {
}} else {
}

if (!isAccept) continue
m.plugin = name
if (isAccept) { global.db.data.users[m.sender].commands = (global.db.data.users[m.sender].commands || 0) + 1 }
if (chat) {
const botId = this.user.jid
const primaryBotId = chat.primaryBot
if (name !== "group-banchat.js" && chat?.isBanned && !isMods) {
if (!primaryBotId || primaryBotId === botId) {
const aviso = `😴 *${setting.botname} está apagado en este grupo*\n\n- \`ACTIVAR\` ${usedPrefix}bot on\n- _Solo un admin puede activarlo._`
await m.reply(aviso)
return
}}
if (m.text && user.banned && !isMods) {
const mensaje = `⛔ *Estás baneado del bot*\n\n- \`MOTIVO\` ${user.bannedReason || 'sin motivo'}\n- _Si crees que es un error, habla con un moderador._`
if (!primaryBotId || primaryBotId === botId) {
m.reply(mensaje)
return
}}}
const adminMode = chat.modoadmin || false
const wa = plugin.botAdmin || plugin.admin || plugin.group || plugin || noPrefix || pluginPrefix || m.text.slice(0, 1) === pluginPrefix || plugin.command
if (adminMode && !isOwner && m.isGroup && !isAdmin && wa) return
if (plugin.rowner && plugin.owner && !(isROwner || isOwner)) {
fail("owner", m, this)
continue
}
if (plugin.rowner && !isROwner) {
fail("rowner", m, this)
continue
}
if (plugin.owner && !isOwner) {
fail("owner", m, this)
continue
}
if ((plugin.premium || plugin.prem) && !isPrems) {
fail("premium", m, this)
continue
}
if (plugin.group && !m.isGroup) {
fail("group", m, this)
continue
} else if (plugin.botAdmin && !isBotAdmin) {
fail("botAdmin", m, this)
continue
} else if (plugin.admin && !isAdmin) {
fail("admin", m, this)
continue
}
if (plugin.private && m.isGroup) {
fail("private", m, this)
continue
}
if (plugin.register == true && user.registered !== true) {
          fail("unreg", m, this);
          continue;
        }
const spam = chat?.antispam === false ? { permitido: true, avisar: false } : revisarSpam(m.sender, { esOwner: isROwner, esPremium: isPrems })
if (!spam.permitido) {
if (spam.avisar) await m.reply(spam.texto).catch(() => {})
continue
}
if (m.isGroup && chat) {
const tagsPlugin = [].concat(plugin.tags || [])
if (chat.economy === false && tagsPlugin.includes("xp")) {
await m.reply(`💰 *La economía está apagada en este grupo*\n\n- \`ACTIVAR\` ${usedPrefix}on economy\n- _Solo un admin puede activarla._`).catch(() => {})
continue
}
}

const costoGalleta = costoGalletas(plugin, command)
if (costoGalleta > 0 && pagaGalletas(m.sender, { esOwner: isROwner, esPremium: isPrems })) {
const g = alcanzaGalletas(m.sender, costoGalleta)
if (!g.alcanza) {
await m.reply(textoSinGalletas(command, usedPrefix)).catch(() => {})
await m.react('🍪').catch(() => {})
continue
}
m._galletas = costoGalleta
}

m.isCommand = true
contarComando()
m.exp += plugin.exp ? parseInt(plugin.exp) : 10
let extra = {
match,
usedPrefix,
noPrefix,
_args,
args,
command,
text,
conn: this,
participants,
groupMetadata,
userGroup,
botGroup,
isROwner,
isOwner,
isRAdmin,
isAdmin,
isBotAdmin,
isPrems,
premRestante,
chatUpdate,
__dirname: ___dirname,
__filename,
user,
chat,
setting
}
if (!m._reaccionVigilada) {
m._reaccionVigilada = true
const reaccionar = m.react?.bind(m)
if (reaccionar) Object.defineProperty(m, 'react', { configurable: true, writable: true, value: (emoji, ...resto) => { m._reaccion = emoji; return reaccionar(emoji, ...resto) } })
}
vigilarRespuestas(this)
const ctxLog = { m, plugin: name, comando: usedPrefix + command, grupo: groupMetadata?.subject, argumentos: text, conn: this, subidos: 0 }
try {
await contextoComando.run(ctxLog, () => correrEfimero(efimeroDe(plugin), () => plugin.call(this, m, extra)))
if (!ctxLog.subidos && (ctxLog.respuestaError || ctxLog.reaccionError || m._reaccion === '❌')) {
subirAtrapado(ctxLog, { err: { message: "El plugin atrapó un error y respondió con ❌", stack: "" } }, {
contexto: ctxLog.respuestaError ? `el bot respondió: ${ctxLog.respuestaError.replace(/\s+/g, " ").slice(0, 300)}` : "el bot reaccionó ❌",
})
}
if (m._reaccion === '⏳') await m.react('✅').catch(() => {})
} catch (err) {
ctxLog.terminado = true
m.error = err
if (typeof err === 'string' && err.trim()) await m.reply(err).catch(() => {})
else {
console.error(err)
avisarErrorAlOwner.call(this, m, err, { plugin: name, comando: usedPrefix + command, grupo: groupMetadata?.subject, argumentos: text }).catch(() => {})
}
if (m._reaccion === '⏳') await m.react('❌').catch(() => {})
} finally {
ctxLog.terminado = true
if (m._galletas && !m.error && !m.sinGalleta) {
const quedan = gastarGalletas(m.sender, m._galletas)
await this.reply(m.chat, textoGastaste(m._galletas, quedan, usedPrefix), m).catch(() => {})
}
if (typeof plugin.after === "function") {
try {
await plugin.after.call(this, m, extra)
} catch (err) {
console.error(err)
}}}}}} catch (err) {
console.error(err)
} finally {
if (opts["queque"] && m?.text) {
const quequeIndex = this.msgqueque.indexOf(m.id || m.key?.id)
if (quequeIndex !== -1)
this.msgqueque.splice(quequeIndex, 1)
}
let user, stats = global.db.data.stats
if (m) {
if (m.sender && (user = global.db.data.users[m.sender])) {
user.exp += m.exp
}}
try {
if (!opts["noprint"]) await (await import("./lib/print.js")).default(m, this)
} catch (err) {
console.warn(err)
console.log(m.message)
}}}

global.eventoDeGrupo = participantsUpdate

global.dfail = (type, m, conn) => {
const cmd = `\`COMANDO\` .${global.comando}`
const msg = {
  rowner: `⛔ *Solo los creadores*\n\n- ${cmd}\n- _Este comando es solo para los creadores del bot._`,
  owner: `⛔ *Solo los desarrolladores*\n\n- ${cmd}\n- _Este comando es solo para los desarrolladores del bot._`,
  mods: `⛔ *Solo moderadores*\n\n- ${cmd}\n- _Este comando es solo para los moderadores del bot._`,
  premium: `💎 *Solo premium*\n\n- ${cmd}\n- \`INFO\` .premium`,
  group: `👥 *Solo en grupos*\n\n- ${cmd}\n- _Este comando funciona dentro de un grupo._`,
  private: `💬 *Solo por privado*\n\n- ${cmd}\n- _Este comando funciona en el privado del bot._`,
  admin: `⛔ *Solo admins*\n\n- ${cmd}\n- _Es para los administradores del grupo._`,
  botAdmin: `⚠️ *Necesito ser admin*\n\n- ${cmd}\n- _Hazme administrador del grupo para poder hacerlo._`,
  restrict: `🔒 *Función apagada*\n\n- _Está desactivada en este grupo._\n- \`ACTIVAR\` .enable`,
  unreg: `📝 *Primero regístrate*\n\n- ${cmd}\n- \`REGISTRO\` .reg nombre.edad`,
  limit: `⌛ *Se acabó tu límite*\n\n- _Espera a que se recargue._\n- \`PREMIUM\` .premium`,
}[type]
if (msg) return conn.reply(m.chat, msg, m).then(_ => m.react('⛔'))
}
let file = global.__filename(import.meta.url, true)
watchFile(file, async () => {
unwatchFile(file)
console.log(chalk.magenta("Se actualizo 'handler.js'"))
})
