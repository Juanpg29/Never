// El mismo servidor en Cloudflare Workers, con D1 como base de datos. Ver `wrangler.toml`.
import { crearApi } from './nucleo.js';
import { crearIA } from './ia.js';
import { ARCHIVOS, CABECERAS, CONFIG } from './archivos.js';

const base = d => { const p = (s, v) => d.prepare(s).bind(...v); return { uno: (s, ...v) => p(s, v).first(), todos: async (s, ...v) => (await p(s, v).all()).results, corre: async (s, ...v) => (await p(s, v).run()).meta.changes, lote: l => d.batch(l.map(([s, ...v]) => p(s, v))) }; };
let api;
export default {
  async fetch(req, env) {
    const url = new URL(req.url); let r;
    if (url.pathname.startsWith('/api/')) r = await (api ||= crearApi({ db: base(env.DB), codigo: env.CODIGO_REGISTRO || '', ia: env.ANTHROPIC_API_KEY ? crearIA({ clave: env.ANTHROPIC_API_KEY }) : null, consultasDia: +env.CONSULTAS_DIA || 40 }))(req, { ip: req.headers.get('cf-connecting-ip') || '' });
    else if (url.pathname === '/config.js') r = new Response(CONFIG, { headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-cache' } });
    else if (url.pathname === '/' || ARCHIVOS.has(url.pathname.slice(1))) r = await env.ASSETS.fetch(req);
    else r = new Response('No existe', { status: 404 });
    r = new Response(r.body, r); for (const [k, v] of Object.entries(CABECERAS)) if (!r.headers.has(k)) r.headers.set(k, v); return r;
  },
};
