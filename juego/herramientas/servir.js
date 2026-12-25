// Servidor local mínimo: npm run abrir
import http from 'node:http'; import { readFile } from 'node:fs/promises'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../web'), T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
export const servir = (puerto = 4173) => new Promise((ok) => { const s = http.createServer(async (q, r) => { const f = path.join(raiz, path.normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/\/$/, '/index.html')); try { if (!f.startsWith(raiz)) throw 0; const d = await readFile(f); r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); r.end(d); } catch { r.writeHead(404); r.end(); } }); s.listen(puerto, '127.0.0.1', () => ok(s)); });
if (process.argv[1] === fileURLToPath(import.meta.url)) { await servir(); console.log('http://127.0.0.1:4173'); }
