// Alternativa de publicación: mete las páginas dentro del Worker, para entornos que no pueden subir archivos estáticos.
// Uso: npm run publicar && node incrustar.mjs && npx wrangler deploy -c .incrustado/wrangler.jsonc
// Cada archivo servido cuenta como una petición del plan gratis (100,000 al día). La forma normal no tiene ese límite.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
const TIPOS = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', svg: 'image/svg+xml', png: 'image/png', ico: 'image/x-icon', xml: 'application/xml; charset=utf-8', txt: 'text/plain; charset=utf-8' };
const aqui = import.meta.dirname, sitio = path.join(aqui, 'sitio'), sale = path.join(aqui, '.incrustado');
const archivos = {};
for (const f of fs.readdirSync(sitio, { recursive: true })) {
  const p = path.join(sitio, f), tipo = TIPOS[f.split('.').pop()];
  if (!tipo || !fs.statSync(p).isFile()) continue;
  const b = fs.readFileSync(p), binario = /png|icon$/.test(tipo);
  archivos['/' + f] = [tipo, `"${createHash('sha256').update(b).digest('hex').slice(0, 16)}"`, b.toString(binario ? 'base64' : 'utf8'), binario];
}
fs.mkdirSync(sale, { recursive: true });
fs.writeFileSync(path.join(sale, 'entrada.js'), `import worker, { Contador } from '../servidor/index.js';
export { Contador };
const A = ${JSON.stringify(archivos)};
const FIJAS = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'x-frame-options': 'SAMEORIGIN' };
const ASSETS = { async fetch(req) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response(null, { status: 405, headers: { ...FIJAS, allow: 'GET, HEAD' } });
  const u = new URL(req.url); let p = u.pathname;
  const ir = a => new Response(null, { status: 307, headers: { ...FIJAS, location: a + u.search } });
  if (p.endsWith('/index.html') && Object.hasOwn(A, p)) return ir(p.slice(0, -10));
  if (p.endsWith('/')) p += 'index.html'; else if (Object.hasOwn(A, p + '/index.html')) return ir(p + '/');
  const hay = Object.hasOwn(A, p), [tipo, etag, datos, binario] = A[hay ? p : '/404.html'];
  const headers = { ...FIJAS, 'content-type': tipo, etag, 'cache-control': hay ? 'public, max-age=' + (binario ? 86400 : 600) : 'no-store' };
  if (hay && (req.headers.get('if-none-match') || '').includes(etag)) return new Response(null, { status: 304, headers });
  return new Response(req.method === 'HEAD' ? null : binario ? Uint8Array.from(atob(datos), c => c.charCodeAt(0)) : datos, { status: hay ? 200 : 404, headers });
} };
export default { fetch: (req, env, ctx) => worker.fetch(req, { ...env, ASSETS, AI: env.AI, CONTADOR: env.CONTADOR }, ctx) };
`);
const conf = fs.readFileSync(path.join(aqui, 'wrangler.jsonc'), 'utf8').replace(/^\s*"assets":.*\n/m, '').replace('"servidor/index.js"', '"entrada.js"').replace(/^\s*"\$schema":.*\n/m, '');
fs.writeFileSync(path.join(sale, 'wrangler.jsonc'), conf);
console.log(`${Object.keys(archivos).length} archivos dentro del Worker`);
