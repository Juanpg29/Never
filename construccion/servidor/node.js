// Servidor para una computadora o cualquier alojamiento con Node 22.13 o más reciente. Sin dependencias.
import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { existsSync, mkdirSync, readFileSync, writeFileSync, chmodSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { crearApi } from './nucleo.js';
import { ARCHIVOS, TIPOS, CABECERAS, CONFIG } from './archivos.js';

const AQUI = dirname(fileURLToPath(import.meta.url)), APP = join(AQUI, '..', 'app');

export function abreBase(ruta) {
  const b = new DatabaseSync(ruta); b.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;'); b.exec(readFileSync(join(AQUI, 'base.sql'), 'utf8'));
  const c = new Map(), p = s => c.get(s) || (c.set(s, b.prepare(s)), c.get(s));
  return { uno: async (s, ...v) => p(s).get(...v) || null, todos: async (s, ...v) => p(s).all(...v), corre: async (s, ...v) => Number(p(s).run(...v).changes), lote: async l => { b.exec('BEGIN IMMEDIATE'); try { for (const [s, ...v] of l) p(s).run(...v); b.exec('COMMIT'); } catch (e) { b.exec('ROLLBACK'); throw e; } }, cierra: () => b.close() };
}

export function crearServidor({ db, codigo, rondas, https = false, proxy = false, ...o }) {
  const api = crearApi({ db, codigo, rondas, ...o });
  return createServer(async (q, r) => {
    try {
      const url = new URL(q.url, `${https ? 'https' : 'http'}://${q.headers.host || 'localhost'}`); for (const [k, v] of Object.entries(CABECERAS)) r.setHeader(k, v); if (https) r.setHeader('strict-transport-security', 'max-age=31536000');
      if (url.pathname.startsWith('/api/')) {
        let cuerpo; if (q.method !== 'GET' && q.method !== 'HEAD') { const t = []; let n = 0; for await (const x of q) { n += x.length; if (n > 3.2e6) { r.writeHead(413, { 'content-type': 'application/json', connection: 'close' }).end('{"error":"Eso pesa demasiado."}'); return; } t.push(x); } cuerpo = Buffer.concat(t); }
        const ip = (proxy && String(q.headers['x-forwarded-for'] || '').split(',').pop().trim()) || q.socket.remoteAddress || '', h = new Headers(); for (const k of ['cookie', 'content-type', 'origin']) if (q.headers[k]) h.set(k, q.headers[k]);
        const s = await api(new Request(url, { method: q.method, headers: h, body: cuerpo }), { ip, seguro: https }); r.statusCode = s.status; s.headers.forEach((v, k) => { if (k !== 'set-cookie') r.setHeader(k, v); }); const g = s.headers.getSetCookie(); if (g.length) r.setHeader('set-cookie', g); r.end(Buffer.from(await s.arrayBuffer())); return;
      }
      const f = url.pathname === '/' ? 'index.html' : url.pathname.slice(1); if (!ARCHIVOS.has(f) || (q.method !== 'GET' && q.method !== 'HEAD')) { r.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('No existe'); return; }
      r.writeHead(200, { 'content-type': TIPOS[extname(f)], 'cache-control': 'no-cache' }).end(f === 'config.js' ? CONFIG : readFileSync(join(APP, f)));
    } catch (e) { console.error(e); if (!r.headersSent) r.writeHead(500); r.end(); }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const datos = process.env.DATOS || join(AQUI, '..', 'datos'); mkdirSync(datos, { recursive: true, mode: 0o700 }); const fc = join(datos, 'codigo.txt');
  if (!process.env.CODIGO_REGISTRO && !existsSync(fc)) { writeFileSync(fc, randomBytes(6).toString('hex')); chmodSync(fc, 0o600); }
  let ia = null; if (process.env.ANTHROPIC_API_KEY) ia = (await import('./ia.js')).crearIA({ clave: process.env.ANTHROPIC_API_KEY });
  const codigo = process.env.CODIGO_REGISTRO || readFileSync(fc, 'utf8').trim(), host = process.env.HOST || '127.0.0.1', puerto = +(process.env.PUERTO || process.env.PORT || 3100), db = abreBase(join(datos, 'obra.db')), s = crearServidor({ db, codigo, https: process.env.HTTPS === '1', proxy: process.env.PROXY === '1', ia, consultasDia: +process.env.CONSULTAS_DIA || 40 });
  s.listen(puerto, host, () => console.log(`Obra Clara en http://${host}:${puerto}\n${process.env.CODIGO_REGISTRO ? 'El código para registrar empresas es el de CODIGO_REGISTRO.' : `Código para registrar empresas: ${codigo}`}\nCerebro: ${ia ? 'activado' : 'apagado, falta ANTHROPIC_API_KEY'}`));
  for (const x of ['SIGINT', 'SIGTERM']) process.on(x, () => { s.close(() => { db.cierra(); process.exit(0); }); s.closeAllConnections(); });
}
