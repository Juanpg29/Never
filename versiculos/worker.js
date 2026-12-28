import { DurableObject } from 'cloudflare:workers';
import ARCHIVOS from './archivos.js';
import { ES_CLAVE, ES_SALA, salaDe } from './publico/sala.js';

const ESTADO_MAXIMO = 20_000, VERSOS_MAXIMO = 500, CUERPO_MAXIMO = 400_000, CONEXIONES_MAXIMO = 60;
const json = (dato, status = 200) => Response.json(dato, { status, headers: { 'cache-control': 'no-store' } });
const permiso = async (clave, sala) => ES_CLAVE.test(clave || '') && await salaDe(clave) === sala;

const CABECERAS = {
  'cache-control': 'no-cache', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
  'content-security-policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
};

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (Object.hasOwn(ARCHIVOS, url.pathname)) {
      const [tipo, texto] = ARCHIVOS[url.pathname];
      const guardar = url.pathname.endsWith('.json') ? { 'cache-control': 'public, max-age=604800' } : {};
      return new Response(texto, { headers: { ...CABECERAS, 'content-type': tipo, ...guardar } });
    }
    const [, sala, ruta] = /^\/api\/([^/]+)\/(vivo|versos)$/.exec(url.pathname) || [];
    if (!ES_SALA.test(sala || '')) return json({ aviso: 'No existe.' }, 404);
    const origen = req.headers.get('origin');
    if (origen && origen !== url.origin) return json({ aviso: 'Origen no permitido.' }, 403);
    const objeto = env.SALAS.get(env.SALAS.idFromName(sala));
    if (ruta === 'vivo') {
      if (req.headers.get('upgrade') !== 'websocket') return json({ aviso: 'Falta la conexión en vivo.' }, 426);
      return objeto.fetch(req);
    }
    if (!await permiso(req.headers.get('x-clave'), sala)) return json({ aviso: 'Este enlace no tiene permiso.' }, 403);
    if (req.method === 'GET') return json(await objeto.leerVersos());
    if (req.method !== 'POST') return json({ aviso: 'No permitido.' }, 405);
    const texto = await req.text();
    if (texto.length > CUERPO_MAXIMO) return json({ aviso: 'Demasiado texto.' }, 413);
    let versos;
    try { versos = Object.entries(JSON.parse(texto)); } catch { return json({ aviso: 'Petición no válida.' }, 400); }
    if (!versos.length || !versos.every(([id, t]) => /^[A-Z1-3]{3}\.\d{1,3}\.\d{1,3}$/.test(id) && typeof t === 'string' && t && t.length <= 1500)) return json({ aviso: 'Petición no válida.' }, 400);
    const r = await objeto.guardarVersos(Object.fromEntries(versos));
    return json(r, r.aviso ? 400 : 200);
  },
};

/** Una sala: recuerda lo que se muestra, lo reparte a las pantallas y guarda los versículos. */
export class Sala extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('hola', 'aqui'));
  }

  async leerVersos() { return await this.ctx.storage.get('versos') || {}; }
  async guardarVersos(nuevos) {
    const todos = { ...await this.leerVersos(), ...nuevos };
    const total = Object.keys(todos).length;
    // La editorial permite citar hasta 500 versículos sin permiso escrito.
    if (total > VERSOS_MAXIMO) return { aviso: `El máximo es ${VERSOS_MAXIMO} versículos guardados.` };
    await this.ctx.storage.put('versos', todos);
    return { hecho: true, total };
  }

  async fetch(req) {
    if (this.ctx.getWebSockets().length >= CONEXIONES_MAXIMO) return json({ aviso: 'Demasiadas pantallas.' }, 429);
    const tipo = new URL(req.url).searchParams.get('tipo') === 'control' ? 'control' : 'pantalla';
    const { 0: cliente, 1: servidor } = new WebSocketPair();
    this.ctx.acceptWebSocket(servidor, [tipo]);
    const estado = await this.ctx.storage.get('estado') || { visible: false };
    servidor.send(JSON.stringify({ estado }));
    this.contar();
    return new Response(null, { status: 101, webSocket: cliente });
  }

  contar(menos) {
    const pantallas = this.ctx.getWebSockets('pantalla').filter(w => w !== menos && w.readyState === 1).length;
    this.repartir({ pantallas }, this.ctx.getWebSockets('control'), menos);
  }
  repartir(dato, grupo, menos) {
    const s = JSON.stringify(dato);
    for (const w of grupo) if (w !== menos) try { w.send(s); } catch { /* ya se cerró */ }
  }

  async webSocketMessage(ws, texto) {
    if (typeof texto !== 'string' || texto.length > ESTADO_MAXIMO) return ws.close(1009, 'Demasiado grande');
    let m;
    try { m = JSON.parse(texto); } catch { return ws.close(1007, 'No válido'); }
    if (typeof m?.estado?.visible !== 'boolean') return ws.close(1007, 'No válido');
    const sala = this.ctx.id.name;
    if (!await permiso(m.clave, sala)) return ws.close(1008, 'Sin permiso');
    await this.ctx.storage.put('estado', m.estado);
    this.repartir({ estado: m.estado }, this.ctx.getWebSockets(), ws);
  }
  webSocketClose(ws) { this.contar(ws); }
  webSocketError(ws) { this.contar(ws); }
}
