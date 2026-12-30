// Cloudflare Worker: sirve la app, trae velas de Kraken y habla con la IA.
import { PARES, MARCOS } from './public/motor.js';
import { sistema, leer, esquema } from './public/ia.js';
import archivos from './archivos.gen.js';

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
      max_tokens: 1500, temperature: 0.3, response_format: { type: 'json_schema', json_schema: esquema },
    });
    return json(leer(r.response));
  } catch (e) {
    console.error(e);
    return json({ error: 'La IA no está disponible ahora.' }, 503);
  }
}

/* ---------- entrada con clave ---------- */
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
async function firma(clave, texto) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(clave), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(texto)));
}
const iguales = (a, b) => { let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i % b.length); return d === 0; };
const puerta = (error, status) => new Response(`<!DOCTYPE html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Jazon</title>
<style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#101113;color:#f3f1ec;font:17px/1.5 system-ui,sans-serif;color-scheme:dark}form{width:min(340px,88vw);display:grid;gap:12px}h1{margin:0;color:#e2b866}input,button{font:inherit;height:50px;border-radius:12px;padding:0 14px;border:1px solid #2e3136;background:#212327;color:inherit}button{background:#e2b866;color:#1b1408;font-weight:600;border:0}p{margin:0;color:#f0605a}</style>
<form method="post" action="/entrar"><h1>Jazon</h1><label for="clave">Clave de acceso</label><input id="clave" name="clave" type="password" autocomplete="current-password" autocapitalize="none" required autofocus>${error ? `<p role="alert">${error}</p>` : ''}<button>Entrar</button></form></html>`,
{ status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'same-origin' } });

async function entrar(req, env) {
  const clave = String((await req.formData().catch(() => new FormData())).get('clave') || '').trim();
  // Se comparan firmas, no las claves, para no filtrar nada por el tiempo de respuesta.
  if (!iguales(await firma(env.CLAVE, clave), await firma(env.CLAVE, env.CLAVE))) return puerta('Esa clave no es correcta.', 401);
  const pase = await firma(env.CLAVE, 'pase-1');
  return new Response(null, { status: 303, headers: { Location: '/', 'Set-Cookie': `jazon=${pase}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=15552000` } });
}
async function conPase(req, env) {
  const c = /(?:^|; )jazon=([0-9a-f]{64})(?:;|$)/.exec(req.headers.get('Cookie') || '');
  return !!c && iguales(c[1], await firma(env.CLAVE, 'pase-1'));
}

const TIPOS = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json' };
function archivo(ruta) {
  if (ruta === '/') ruta = '/index.html';
  if (!Object.hasOwn(archivos, ruta)) return new Response('No existe.', { status: 404 });
  return new Response(archivos[ruta], { headers: { 'Content-Type': `${TIPOS[ruta.split('.').pop()]}; charset=utf-8`, 'Cache-Control': 'private, no-cache', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY' } });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), api = url.pathname.startsWith('/api/');
    if (!env.CLAVE) return json({ error: 'Falta configurar la clave.' }, 503); // sin clave no se abre
    if (url.pathname === '/entrar' && req.method === 'POST') return entrar(req, env);
    if (!(await conPase(req, env))) return api ? json({ error: 'Entra con tu clave.' }, 401) : puerta('', 401);
    if (url.pathname === '/api/velas' && req.method === 'GET') return velas(url);
    if (url.pathname === '/api/ia' && req.method === 'POST') return ia(req, env);
    if (api) return json({ error: 'No existe.' }, 404);
    return archivo(url.pathname);
  },
};
