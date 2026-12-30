// Cloudflare Worker: sirve la app, trae velas de Kraken y habla con la IA.
import { PARES, MARCOS } from './public/motor.js';
import { sistema, leer } from './public/ia.js';

const KRAKEN = { BTCUSD: 'XBTUSD' };
const MODELO = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const json = (o, status = 200, extra = {}) => Response.json(o, { status, headers: { 'X-Content-Type-Options': 'nosniff', ...extra } });

export function deKraken(d) {
  if (d.error?.length) throw new Error(d.error.join(', '));
  const clave = Object.keys(d.result).find((k) => k !== 'last');
  return d.result[clave].map((x) => ({ t: x[0], o: +x[1], h: +x[2], l: +x[3], c: +x[4] }));
}

async function velas(url) {
  const par = url.searchParams.get('par'), tf = url.searchParams.get('tf');
  if (!Object.hasOwn(PARES, par) || !Object.hasOwn(MARCOS, tf)) return json({ error: 'Mercado o marco desconocido.' }, 400);
  try {
    const r = await fetch(`https://api.kraken.com/0/public/OHLC?pair=${KRAKEN[par] || par}&interval=${tf}`, { cf: { cacheTtl: 5, cacheEverything: true } });
    if (!r.ok) throw new Error(`Kraken ${r.status}`);
    return json({ velas: deKraken(await r.json()) }, 200, { 'Cache-Control': 'public, max-age=5' });
  } catch (e) {
    console.error(e);
    return json({ error: 'No se pudieron traer los precios.' }, 502);
  }
}

async function ia(req, env) {
  if (req.headers.get('Origin') !== new URL(req.url).origin) return json({ error: 'No permitido.' }, 403);
  const texto = await req.text();
  if (texto.length > 20000) return json({ error: 'Mensaje demasiado largo.' }, 413);
  let p;
  try { p = JSON.parse(texto); } catch { return json({ error: 'Petición inválida.' }, 400); }
  const ok = Array.isArray(p?.mensajes) && p.mensajes.length && p.mensajes.at(-1)?.role === 'user'
    && p.mensajes.every((m) => ['user', 'assistant'].includes(m?.role) && typeof m.content === 'string');
  if (!ok) return json({ error: 'Petición inválida.' }, 400);
  try {
    const r = await env.AI.run(MODELO, {
      messages: [{ role: 'system', content: sistema(p.contexto) }, ...p.mensajes.slice(-10)],
      max_tokens: 900, temperature: 0.3, response_format: { type: 'json_object' },
    });
    return json(leer(r.response));
  } catch (e) {
    console.error(e);
    return json({ error: 'La IA no está disponible ahora.' }, 503);
  }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/api/velas' && req.method === 'GET') return velas(url);
    if (url.pathname === '/api/ia' && req.method === 'POST') return ia(req, env);
    return json({ error: 'No existe.' }, 404);
  },
};
