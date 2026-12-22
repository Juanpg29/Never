// «Hola Alba» y dictado dentro del navegador: el servidor solo reparte el motor y el modelo de voz.
// El audio no llega aquí ni a ningún otro lugar.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { falla } from './validar.js';

const MODELO = {
  url: 'https://huggingface.co/rhasspy/vosk-models/resolve/8e5f85a35b402c35022b5af62c101dd6a06d0219/es/vosk-model-small-es-0.42.zip',
  sha256: '09b239888f633ef2f0b4e09736e3d9936acfd810bc65d53fad45261762c6511f',
};

export function crearOido(carpeta, { traer = fetch, modelo = MODELO } = {}) {
  const zip = join(carpeta, 'voz-es-042.zip'); let bajando = null;
  const motor = dirname(fileURLToPath(import.meta.resolve('@lichess-org/vosk-browser')));
  async function bajar() {
    let datos;
    try { const r = await traer(modelo.url, { signal: AbortSignal.timeout(300_000) }); if (!r.ok) throw new Error(`respuesta ${r.status}`); datos = Buffer.from(await r.arrayBuffer()); } catch (e) { console.error('Voz: no se pudo descargar el modelo:', e.message); falla(502, 'El servidor no pudo descargar el modelo de voz. Revise su conexión e intente de nuevo.'); }
    if (createHash('sha256').update(datos).digest('hex') !== modelo.sha256) { console.error('Voz: el modelo descargado no es el esperado.'); falla(502, 'El modelo de voz descargado no es el esperado. No se instaló.'); }
    mkdirSync(carpeta, { recursive: true }); writeFileSync(`${zip}.parcial`, datos); renameSync(`${zip}.parcial`, zip);
  }
  return {
    lista: () => existsSync(zip),
    /** Descarga una sola vez, aunque lo pidan varias personas. */
    preparar: () => (existsSync(zip) ? Promise.resolve() : (bajando ??= bajar().finally(() => { bajando = null; }))),
    archivos: { '/voz/motor.js': [join(motor, 'vosk.worker.js'), 'text/javascript; charset=utf-8'], '/voz/motor.wasm': [join(motor, 'vosk.wasm'), 'application/wasm'], '/voz/es-042.zip': [zip, 'application/zip'] },
  };
}
