// Abre la escena en Chromium con three.js local en vez del CDN
import { createRequire } from 'node:module'; import { readFile } from 'node:fs/promises'; import { servir } from '../herramientas/servir.js';
const { chromium } = createRequire(import.meta.url)('playwright');
export async function abrir({ ancho = 844, alto = 390, tactil = true, sin = '' } = {}) {
  const s = await servir(0), url = `http://127.0.0.1:${s.address().port}/`, b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: ancho, height: alto }, hasTouch: tactil, isMobile: tactil }), errores = [];
  p.on('pageerror', (e) => errores.push(e.stack || e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/ERR_|Failed to load/.test(m.text())) errores.push(m.text().slice(0, 700)); });
  await p.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**', async (r) => r.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: await readFile(new URL('../node_modules/three/' + new URL(r.request().url()).pathname.split('three@0.170.0/')[1], import.meta.url)) })); await p.route('https://fonts.g*/**', (r) => r.abort());
  if (sin) await p.route(sin, (r) => r.abort());
  // El bucle se conduce a mano: el dibujo por software es lento y las reglas no dependen de él
  await p.addInitScript(() => { window.requestAnimationFrame = () => 0; });
  if (process.env.VER) p.on('console', (m) => console.log('>', m.text().slice(0, 160)));
  await p.goto(url); await p.waitForFunction(() => window.__juego || /no pudo/.test(document.querySelector('#carga p').textContent), null, { timeout: 100000, polling: 300 }); return { p, errores, cerrar: async () => { await b.close(); s.close(); } };
}
