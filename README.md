<h1 align="center">🎧 ChillBot · Telegram</h1>

<p align="center">
  <img src="./assets/banner.gif" alt="ChillBot" width="460"/>
</p>

<p align="center">
  <b>Un bot de Telegram simple y fácil de usar.</b><br/>
  Hecho con <a href="https://grammy.dev">grammY</a>.
</p>

<p align="center">
  <a href="#"><img src="https://img.shields.io/badge/Telegram_Bot-2CA5E0?style=for-the-badge&logo=telegram&logoColor=white" alt="Telegram Bot"/></a>
  <a href="https://grammy.dev"><img src="https://img.shields.io/badge/grammY-1.46-009688?style=for-the-badge&logo=telegram&logoColor=white" alt="grammY"/></a>
  <a href="https://nodejs.org"><img src="https://img.shields.io/badge/Node.js-%3E%3D20-339933?style=for-the-badge&logo=node.js&logoColor=white" alt="Node.js"/></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/Licencia-GPLv3-blue?style=for-the-badge" alt="GPLv3"/></a>
  <a href="https://whatsapp.com/channel/0029Vad0ZL57z4keo3adRt3A"><img src="https://img.shields.io/badge/Canal_de_WhatsApp-25D366?style=for-the-badge&logo=whatsapp&logoColor=white" alt="Canal de WhatsApp"/></a>
</p>

<p align="center">
  <a href="https://github.com/ALBERTO9883/chillbot-tg/stargazers"><img src="https://img.shields.io/github/stars/ALBERTO9883/chillbot-tg?color=f9d71c&style=flat-square" alt="Stars"/></a>
  <a href="https://github.com/ALBERTO9883/chillbot-tg/network/members"><img src="https://img.shields.io/github/forks/ALBERTO9883/chillbot-tg?color=blue&style=flat-square" alt="Forks"/></a>
  <a href="https://github.com/ALBERTO9883/chillbot-tg/issues"><img src="https://img.shields.io/github/issues/ALBERTO9883/chillbot-tg?color=red&style=flat-square" alt="Issues"/></a>
  <a href="https://github.com/ALBERTO9883?tab=followers"><img src="https://img.shields.io/github/followers/ALBERTO9883?color=green&style=flat-square" alt="Followers"/></a>
  <img src="https://img.shields.io/github/last-commit/ALBERTO9883/chillbot-tg?color=orange&style=flat-square" alt="Last commit"/>
</p>

---

## ✨ Sobre el bot

**ChillBot** es un bot de Telegram **simple y fácil de usar**.

### Lo que trae de serie

- 🧩 **Sistema de plugins con recarga en caliente** — guardas un archivo y el comando se actualiza al instante. Si un plugin tiene un error de sintaxis, el bot sigue corriendo con la versión anterior y te dice en qué línea falló.
- 🖼️ **Menú con foto, información y botones por sección** — navegable con ⬅️ 🏠 ➡️; solo quien lo abre puede usarlo.
- ⭐ **Niveles y economía** — experiencia, rangos, monedas, ranking y regalo diario, guardados en `database.json`.
- 📥 **Descargas, música, búsquedas y herramientas** — redes sociales, canciones, stalk, letras, traductor y más.
- 🛡️ **Moderación de grupos** — antilink, expulsiones y avisos de nivel.
- 🔌 **Conexión a prueba de todo** — reconexión automática, reintentos, watchdog y auto-reinicio.
- 📜 **Consola completa** — cada mensaje, comando, botón y respuesta se registra con colores.

---

## 🧰 Tecnologías

| Componente | Detalle |
|---|---|
| **Librería** | [grammY](https://grammy.dev) `^1.46` — actualizada con cada versión de la Bot API de Telegram |
| **Runtime** | Node.js `>= 20` (ESM) |
| **Base de datos** | `database.json` (sin dependencias, guardado atómico) |

---

## 📲 Instalación

> Antes de empezar: crea tu bot con [@BotFather](https://t.me/BotFather) → `/newbot` y copia el **token**.
> En @BotFather usa además `/setprivacy` → **Disable** para que el bot vea todos los mensajes de los grupos (lo necesitan el antilink y el sistema de niveles).

### 🟢 Termux

```bash
pkg update -y && pkg upgrade -y
pkg install git nodejs ffmpeg -y
git clone https://github.com/ALBERTO9883/chillbot-tg
cd chillbot-tg
npm install
npm start
```

### 💻 PC / VPS / Panel (Pterodactyl)

```bash
git clone https://github.com/ALBERTO9883/chillbot-tg
cd chillbot-tg
npm install
npm start
```

En un panel tipo **Pterodactyl**, usa una imagen de **Node.js 20+**, sube el repositorio y pon como comando de arranque:

```bash
npm start
```

Para dejarlo 24/7 también puedes usar **pm2**:

```bash
npm install -g pm2
pm2 start index.js --name chillbot
pm2 save
```

---

## ⚙️ Configuración

Todo lo que se toca seguido está en **`config.js`**:

```js
global.token  = 'TU_TOKEN'                 // o usa la variable de entorno BOT_TOKEN
global.owner  = [[123456789, 'Alberto']]   // tu ID de Telegram (escríbele /id al bot)
global.botname = 'ChillBot'
global.prefix  = ['/', '.', '#', '!']      // prefijos aceptados
global.moneda  = 'ChillCoins'
```

1. Pon tu **token** en `global.token` (o en la variable de entorno `BOT_TOKEN`).
2. Arranca el bot, escríbele **`/id`** y copia tu ID en `global.owner`.
3. Pon tus imágenes del menú en `media/menu/` (jpg, png o webp).
4. **Videos y audios de más de 50 MB (opcional):** Telegram solo deja que los bots suban 50 MB por la Bot API normal. Para subir hasta 2000 MB, saca tu `api_id` y `api_hash` en [my.telegram.org](https://my.telegram.org) (*API development tools*) y ponlos en `config.js`:
   ```js
   global.telegramApi = { id: '12345678', hash: 'tu_api_hash' }
   ```
   El bot entra con su mismo token por MTProto (paquete `telegram`, ya viene en `package.json`) y guarda su sesión en `datos-mtproto/`. **No subas esa carpeta ni tus claves a GitHub.** Sin esto, los archivos de más de 50 MB llegan como enlace de descarga.

---

## 💬 Comandos

> Prefijos: `/`  `.`  `#`  `!` · 👑 solo dueño · 🛡️ solo admins · 👥 solo grupos

### 📥 Descargas
| Comando | Descripción |
|---|---|
| `youtube <enlace>` | Foto del video con botones para bajarlo en video (eliges la calidad) o en audio (128, 192 o 320 kbps) |
| `play <canción o enlace>` | Busca en YouTube y manda el audio directo · `play2` manda el video |
| `ytmp3 <enlace> [128\|192\|320]` · `ytmp4 <enlace> [calidad]` | Audio o video de YouTube directo |
| `x <url>` | Videos de X (Twitter) |
| `tiktok <url>` | Descarga videos, fotos o audio de TikTok (sin marca de agua) |
| `instagram <url>` | Posts, reels y carruseles de Instagram |
| `facebook <url>` | Videos y reels de Facebook (mejor calidad disponible) |
| `pinterest <url>` | Descarga un pin · `pinterest <texto>` busca imágenes |
| `stickerly <url>` | Descarga un pack de stickers completo + `.zip` |
| `gitclone <usuario/repo>` | Descarga un repositorio de GitHub en `.zip` |

### 🎧 Música
| Comando | Descripción |
|---|---|
| `spotify <enlace>` | Descarga la canción de Spotify + portada |
| `applemusic <enlace>` | Descarga la canción de Apple Music |
| `deezer <enlace>` | Descarga la canción de Deezer |
| `spotifybuscar <texto>` | Busca canciones en Spotify |
| `deezerbuscar <texto>` | Busca canciones en Deezer |
| `applebuscar <texto>` | Busca canciones en Apple Music |
| `ytmusic <enlace>` | Descarga la canción de YouTube Music + portada |
| `ytmsearch <texto>` | Busca canciones en YouTube Music |
| `letra <canción o enlace>` | Letra de una canción (también con el enlace de Spotify) |

### 🔎 Búsquedas
| Comando | Descripción |
|---|---|
| `ytsearch <texto>` | Busca videos en YouTube, con botones para descargarlos |
| `minecraft [tipo] <texto>` | Addons, texturas, skins y mapas de Bedrock |
| `pinterestbuscar <texto>` | Imágenes de Pinterest |
| `stickerlybuscar <texto>` | Packs de Sticker.ly |
| `github <texto>` | Repositorios de GitHub |
| `npm <paquete>` | Paquetes de npm |
| `wiki <texto>` | Resumen de Wikipedia |

### 🕵️ Stalk
| Comando | Descripción |
|---|---|
| `tiktokstalk <usuario>` | Perfil público de TikTok |
| `igstalk <usuario>` | Perfil público de Instagram |

### 🧰 Herramientas
| Comando | Descripción |
|---|---|
| `traducir <texto>` · `traducir <idioma> <texto>` | Traduce texto (o responde a un mensaje) |
| `semoji <emoji>` | El emoji en 14 estilos (Apple, Google, Samsung…) |
| `animoji <emoji>` | Versión animada del emoji |
| `emojimix <emoji>+<emoji>` | Mezcla dos emojis en un sticker |
| `qr <texto>` | Crea un código QR |
| `ssweb <enlace> [completa] [movil]` | Captura de pantalla de una página web |
| `clima <ciudad>` | Clima actual y pronóstico de 3 días |
| `direccion <país>` | Dirección inventada de un país, para pruebas |
| `dado [caras]` · `chiste` · `prueba` | Ejemplos de librería |
| `botones` | Ejemplo de botones interactivos |

### 🎮 Juegos
| Comando | Descripción |
|---|---|
| `juegos` | Te pasa el bot oficial de juegos de ChillBot ([@chilldevai_bot](https://t.me/chilldevai_bot)) |

### ⭐ Niveles y economía
| Comando | Descripción |
|---|---|
| `perfil` / `nivel` | Tu nivel, experiencia, rango y monedas |
| `top` · `top coins` | Ranking de experiencia / monedas |
| `diario` | Reclama exp y monedas cada 24 h |

### 👥 Grupos
| Comando | Descripción |
|---|---|
| `antilink on/off` 🛡️ | Borra enlaces de quien no sea admin |
| `autolevel on/off` 🛡️ | Avisos de subida de nivel |
| `kick` 🛡️👥 | Expulsa a alguien (respondiendo a su mensaje) |

### ℹ️ Información
| Comando | Descripción |
|---|---|
| `menu` / `menucompleto` | Menú del bot |
| `ping` | Velocidad y estado |
| `id` | Tu ID y el del chat |
| `info` · `owner` · `privacidad` | Información del bot |

### 👑 Dueño
`plugins` · `getplugin` · `addplugin` · `delplugin` · `reload` · `reiniciar` · `bc <texto>` · `ban` / `unban` · `banchat` / `unbanchat` · `darexp <n>` · `darcoins <n>` · `savedb` · `> código` · `=> expresión` · `$ comando`

---

## 🧩 Crear un plugin

Crea un archivo en `plugins/` y queda activo al instante, sin reiniciar:

```js
const handler = async (m, { chill, text, usedPrefix, command }) => {
  if (!text) throw `✳️ Uso: *${usedPrefix + command} algo*`
  await m.reply(`Hola *${m.name}*, escribiste: ${text}`)
}

handler.help = ['ejemplo <texto>']   // cómo aparece en el menú
handler.tags = ['tools']             // sección del menú
handler.command = ['ejemplo', 'example']
handler.description = 'Descripción corta'
export default handler
```

Dentro de cada comando tienes el mensaje `m` (con `m.reply`, `m.react`, `m.quoted`…) y el objeto **`chill`**, que es el que envía las cosas (`chill.reply`, `chill.sendFile`, `chill.sendButtons`, `chill.editText`…) y además expone toda la Bot API de grammY. Los textos se escriben con formato de WhatsApp: `*negrita*`, `_cursiva_`, `~tachado~`, `` `código` ``.

Opciones del handler: `owner`, `group`, `private`, `admin`, `botAdmin`, `level`, `cooldown`, `exp`, `customPrefix`, y los ganchos `all`, `before`, `action` + `onAction` (para botones). Todo está explicado en `plugins/_plantilla.js`.

---

## 🛡️ Estabilidad

- Reconexión automática sin límite ante caídas de red o de Telegram.
- Tiempo límite en cada consulta: una conexión colgada se corta y se reintenta sola; un watchdog reinicia el sondeo si pasan 3 min sin respuesta.
- Reintentos automáticos ante límites (429, respetando el tiempo que pide Telegram), errores 5xx y fallos de red.
- Si el proceso se cae, el lanzador lo levanta de nuevo (con freno anti-bucle) y el mensaje que lo tumbó no se vuelve a procesar.
- Un error en un plugin nunca tumba el bot.
- El token nunca se imprime en la consola.

---

## 👥 Equipo

<table align="center">
  <tr>
    <td align="center">
      <a href="https://github.com/ALBERTO9883">
        <img src="https://github.com/ALBERTO9883.png" width="140" height="140" alt="Alberto Acosta"/><br/>
        <b>Alberto Acosta</b>
      </a><br/>
      <sub>Creador y desarrollador</sub>
    </td>
    <td align="center">
      <a href="https://github.com/LEVELDEV9883">
        <img src="https://github.com/LEVELDEV9883.png" width="140" height="140" alt="Harold Mendoza"/><br/>
        <b>Harold Mendoza</b>
      </a><br/>
      <sub>Creador</sub>
    </td>
  </tr>
</table>

---

## 📞 Soporte y contacto

<p align="center">
  📢 Novedades, actualizaciones y avisos en nuestro canal:<br/><br/>
  <a href="https://whatsapp.com/channel/0029Vad0ZL57z4keo3adRt3A"><img src="https://img.shields.io/badge/Seguir_el_canal_de_WhatsApp-25D366?style=for-the-badge&logo=whatsapp&logoColor=white" alt="Canal de WhatsApp de ChillBot"/></a>
</p>

<p align="center">
  <a href="https://wa.me/50499698072"><img src="https://img.shields.io/badge/Alberto_Acosta-25D366?style=for-the-badge&logo=whatsapp&logoColor=white" alt="WhatsApp Alberto"/></a>
  <a href="https://wa.me/19045209846"><img src="https://img.shields.io/badge/Harold_Mendoza-25D366?style=for-the-badge&logo=whatsapp&logoColor=white" alt="WhatsApp Harold"/></a>
  <a href="https://instagram.com/carlos_acosta.1"><img src="https://img.shields.io/badge/Instagram-E4405F?style=for-the-badge&logo=instagram&logoColor=white" alt="Instagram"/></a>
  <a href="mailto:chatwhiskersoficial@gmail.com"><img src="https://img.shields.io/badge/Email-D14836?style=for-the-badge&logo=gmail&logoColor=white" alt="Email"/></a>
</p>

---

## 📄 Licencia

ChillBot es software libre bajo la **[Licencia Pública General de GNU, versión 3 (GPLv3)](./LICENSE)**.

- ✅ Puedes usarlo, estudiarlo, modificarlo y compartirlo, también con fines comerciales.
- 📦 Si compartes una versión modificada, tiene que seguir bajo la GPLv3, con su código fuente disponible e indicando qué cambiaste.
- ✍️ Mantén los avisos de copyright y de la licencia que trae el proyecto.
- 🔒 Si lo modificas solo para usarlo tú, no tienes que publicar tus cambios: la obligación es al compartir el código con otros.
- ⚠️ Se entrega "tal cual", sin garantía de ningún tipo.

Esto es un resumen: lo que vale es el texto completo del archivo [`LICENSE`](./LICENSE).

```
ChillBot · Copyright (C) 2026 Alberto Acosta y Harold Mendoza
Licencia: GNU General Public License v3.0
```

<p align="center">
  <sub>Hecho con 🖤 por <b>Alberto Acosta</b> y <b>Harold Mendoza</b> · ChillBot © 2026</sub>
</p>
