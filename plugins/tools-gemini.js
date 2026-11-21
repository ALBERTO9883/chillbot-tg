import { chillapi } from '../lib/chillapi.js'

const RUTA = '/api/ia/gemini'
const PARAM = 'q'
const MAX_PROMPT = 3000
const MAX_RICH = 32000

const handler = async (m, { chill, text, usedPrefix, command }) => {
  const citado = (m.quoted?.text || '').replace(/^\**✨\s*Gemini\**\s*/u, '').trim()
  if (!text && !citado) {
    throw `✳️ Escribe tu pregunta (o responde a un mensaje).\n📌 Ejemplos:\n*${usedPrefix + command} ¿qué es un agujero negro?*\n*${usedPrefix + command} hazme un login en HTML*\n*${usedPrefix + command} resume esto* _(respondiendo a un mensaje)_`
  }
  let prompt = text || 'Explícame este mensaje.'
  if (citado) prompt += `\n\nMensaje de referencia:\n"""\n${citado}\n"""`

  const vivo = m.isPrivate
  const draftId = 1 + Math.floor(Math.random() * 2_000_000_000)
  const hilo = m.threadId ? { message_thread_id: m.threadId } : {}

  const pensando = vivo
    ? () => chill.raw.sendMessageDraft({ chat_id: m.chat, draft_id: draftId, text: '', ...hilo }).catch(() => {})
    : () => chill.sendChatAction(m.chat, 'typing', hilo).catch(() => {})
  if (!vivo) await m.react('🤔')
  pensando()
  const latido = setInterval(pensando, vivo ? 20_000 : 4_500)
  let json
  try {
    json = await chillapi(RUTA, { [PARAM]: prompt.slice(0, MAX_PROMPT) }, { timeout: 60_000 })
  } finally {
    clearInterval(latido)
  }

  const respuesta = sacarRespuesta(json)
  if (!respuesta) throw '❌ Gemini no devolvió ninguna respuesta, intenta otra vez.'
  const md = `**✨ Gemini**\n\n${respuesta}`

  if (md.length <= MAX_RICH) {
    try {
      if (vivo) await escribirEnVivo(chill, m.chat, draftId, md, hilo)
      await chill.raw.sendRichMessage({
        chat_id: m.chat,
        ...hilo,
        rich_message: { markdown: md },
        reply_parameters: { message_id: m.id, allow_sending_without_reply: true },
      })
      return
    } catch {
    }
  }
  await m.reply(`✨ *Gemini*\n\n${markdownABot(respuesta)}`)
}
async function escribirEnVivo(chill, chatId, draftId, md, hilo) {
  const cuadros = Math.min(12, Math.max(5, Math.ceil(md.length / 150)))
  for (let i = 1; i < cuadros; i++) {
    let parte = md.slice(0, Math.ceil((md.length * i) / cuadros))
    const corte = parte.search(/\s\S*$/) 
   
    if (corte > 0) parte = parte.slice(0, corte)
    
    parte += (parte.match(/```/g) || []).length % 2 ? '\n```' : ' ▍'
    await chill.raw.sendRichMessageDraft({ chat_id: chatId, draft_id: draftId, rich_message: { markdown: parte }, ...hilo }).catch(() => {})
    await new Promise((r) => setTimeout(r, 300))
  }
}

function sacarRespuesta(json) {
  const r = json?.resultado ?? json?.result ?? json?.data ?? json
  if (typeof r === 'string') return r.trim()
  for (const k of ['respuesta', 'texto', 'text', 'response', 'mensaje', 'message', 'output', 'content']) {
    if (typeof r?.[k] === 'string' && r[k].trim()) return r[k].trim()
  }
  return ''
}

function markdownABot(md = '') {
  const guardados = []
  const guardar = (s) => `\u0001${guardados.push(s) - 1}\u0001`
  let s = String(md).replace(/\r/g, '')

  s = s.replace(/```[\w+#.-]*\n?([\s\S]*?)```/g, (_, c) => guardar('```' + c.replace(/\n+$/, '') + '```'))
  s = s.replace(/`[^`\n]+`/g, (c) => guardar(c))
  s = s.replace(/(?:^[ \t]*\|.*\|[ \t]*(?:\n|$))+/gm, (t) => {
    const filas = t.trimEnd().split('\n').filter((f) => !/^\s*\|[\s:|-]+\|\s*$/.test(f))
    return guardar('```' + filas.map((f) => f.trim()).join('\n') + '```') + '\n'
  })

  s = s
    .replace(/^#{1,6}[ \t]+(.+?)[ \t]*#*[ \t]*$/gm, (_, t) => `\u0002${t.replace(/\*\*/g, '')}\u0002`)
    .replace(/^([ \t]*)[*+-][ \t]+/gm, '$1• ')
    .replace(/^[ \t]*([-*_])(?:[ \t]*\1){2,}[ \t]*$/gm, '──────────')
    .replace(/\*\*\*(?=\S)(.+?)\*\*\*/g, '\u0002_$1_\u0002')
    .replace(/\*\*(?=\S)(.+?)\*\*/g, '\u0002$1\u0002')
    .replace(/__(?=\S)(.+?)__/g, '\u0002$1\u0002')
    .replace(/(^|[^*\w])\*(?=\S)([^*\n]+?)\*(?!\w)/g, '$1_$2_')
    .replace(/~~(?=\S)(.+?)~~/g, '~$1~')
    .replace(/!?\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '$1 ($2)')
    .replace(/\u0002/g, '*')
    .replace(/\n{3,}/g, '\n\n')

  return s.replace(/\u0001(\d+)\u0001/g, (_, i) => guardados[i]).trim()
}

handler.help = ['gemini <pregunta>', 'ia <pregunta>']
handler.tags = ['tools']
handler.command = ['gemini', 'ia', 'ai']
handler.description = 'Pregúntale a Gemini (IA)'
handler.cooldown = 8
handler.typing = false
handler.traducir = false

export default handler
