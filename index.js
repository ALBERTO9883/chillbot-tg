/**
 * ChillBot · Telegram — bot de Telegram por plugins, hecho con grammY.
 * Copyright (C) 2026 Alberto Acosta y Harold Mendoza
 *
 * Este programa es software libre: puedes redistribuirlo y/o modificarlo
 * bajo los términos de la Licencia Pública General de GNU (GPL), versión 3,
 * publicada por la Free Software Foundation.
 *
 * Este programa se distribuye con la esperanza de que sea útil, pero SIN
 * NINGUNA GARANTÍA; ni siquiera la garantía implícita de COMERCIABILIDAD o
 * IDONEIDAD PARA UN PROPÓSITO PARTICULAR. Consulta la Licencia Pública
 * General de GNU para más detalles.
 *
 * Deberías haber recibido una copia de la Licencia Pública General de GNU
 * junto con este programa, en el archivo LICENSE. Si no, consulta
 * <https://www.gnu.org/licenses/>.
 */

import { fork } from "child_process";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RESTART_CODE = 100;
const CONFIG_ERROR = 2;

let child = null;
let stopping = false;
let crashes = [];

function start() {
  child = fork(path.join(__dirname, "main.js"), process.argv.slice(2), {
    stdio: "inherit",
  });
  child.on("exit", (code, signal) => {
    child = null;
    if (stopping) return process.exit(0);
    if (code === 0) return process.exit(0);
    if (code === CONFIG_ERROR) {
      console.log(
        "\n⚠️  Corrige config.js y vuelve a iniciar con: npm start\n",
      );
      return process.exit(1);
    }
    if (code === RESTART_CODE) return start();

    const now = Date.now();
    crashes = crashes.filter((t) => now - t < 60_000);
    crashes.push(now);
    const delay = crashes.length >= 5 ? 30_000 : 3_000;
    console.log(
      `\n⚠️  ChillBot se cerró inesperadamente (${code ?? signal}). Reiniciando en ${delay / 1000} s...\n`,
    );
    setTimeout(start, delay);
  });
}

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, () => {
    if (stopping) return;
    stopping = true;
    if (!child) return process.exit(0);
    child.kill(sig);
    setTimeout(() => {
      child?.kill("SIGKILL");
      process.exit(0);
    }, 8000).unref();
  });
}

start();
