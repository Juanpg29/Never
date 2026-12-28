// Sirve el juego en esta computadora: node juego-david/servir.js
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const raiz = fileURLToPath(new URL('.', import.meta.url)); const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.json': 'application/json', '.webp': 'image/webp', '.glb': 'model/gltf-binary' }; const puerto = process.env.PUERTO ?? 3100;
createServer(async (q, r) => {
  try { const ruta = decodeURIComponent(new URL(q.url, 'http://x').pathname); const f = normalize(join(raiz, ruta === '/' ? 'index.html' : ruta)); if (!f.startsWith(raiz.endsWith(sep) ? raiz : raiz + sep)) throw new Error('fuera'); const d = await readFile(f); r.writeHead(200, { 'content-type': TIPOS[extname(f)] ?? 'application/octet-stream' }).end(d); } catch { r.writeHead(404).end('No encontrado'); }
}).listen(puerto, '127.0.0.1', () => console.log(`David: http://127.0.0.1:${puerto}`));
