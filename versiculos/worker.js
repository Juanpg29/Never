import { DurableObject } from 'cloudflare:workers';
import ARCHIVOS from './archivos.js';
import { completar, completarDirecto } from './publico/estilo.js';
import { ES_ID, fotosDe, revisarPrograma } from './publico/programa.js';
import { ES_CLAVE, ES_SALA, salaDe } from './publico/sala.js';

const ESTADO_MAXIMO = 60_000, VERSOS_MAXIMO = 500, LISTA_MAXIMO = 100, CUERPO_MAXIMO = 900_000, IMAGEN_MAXIMO = 1_500_000, CONEXIONES_MAXIMO = 60, COSAS_MAXIMO = 300, FOTOS_MAXIMO = 2400, PANTALLAS_MAXIMO = 80;
const FASES = ['va', 'mudo', 'error', 'falta', 'fin', 'carga', 'prueba'];
const PAPELES = ['publico', 'escenario', 'anuncios'];
const IMAGENES = ['image/jpeg', 'image/png', 'image/webp'];
const ID = /^[A-Z1-3]{3}\.\d{1,3}\.\d{1,3}$/;
const json = (dato, status = 200) => Response.json(dato, { status, headers: { 'cache-control': 'no-store' } });
const permiso = async (clave, sala) => ES_CLAVE.test(clave || '') && await salaDe(clave) === sala;
const texto = (t, maximo) => typeof t === 'string' && t.length > 0 && t.length <= maximo;

const CABECERAS = {
  'cache-control': 'no-cache', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
  'content-security-policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; frame-ancestors 'self'; base-uri 'none'; object-src 'none'; media-src 'self' blob:; img-src 'self' blob: https://i.ytimg.com; frame-src 'self' https://www.youtube-nocookie.com",
};

/** Comprueba {guardar, borrar, lista, estilo, directo}; devuelve lo válido o null. */
function revisar(d) {
  if (!d || typeof d !== 'object') return null;
  const r = {};
  if (d.guardar !== undefined) {
    if (!d.guardar || typeof d.guardar !== 'object' || !Object.entries(d.guardar).every(([id, t]) => ID.test(id) && texto(t, 1500))) return null;
    r.guardar = d.guardar;
  }
  if (d.borrar !== undefined) {
    if (!Array.isArray(d.borrar) || !d.borrar.every(id => typeof id === 'string' && ID.test(id))) return null;
    r.borrar = d.borrar;
  }
  if (d.lista !== undefined) {
    if (!Array.isArray(d.lista) || d.lista.length > LISTA_MAXIMO || !d.lista.every(c => texto(c, 60))) return null;
    r.lista = d.lista;
  }
  if (d.estilo !== undefined) r.estilo = completar(d.estilo);
  if (d.directo !== undefined) r.directo = completarDirecto(d.directo);
  return r;
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (Object.hasOwn(ARCHIVOS, url.pathname)) {
      const [tipo, texto, binario] = ARCHIVOS[url.pathname];
      const cuerpo = binario ? Uint8Array.from(atob(texto), c => c.charCodeAt(0)) : texto;
      const guardar = binario || url.pathname.endsWith('.json') ? { 'cache-control': 'public, max-age=604800' } : {};
      return new Response(cuerpo, { headers: { ...CABECERAS, 'content-type': tipo, ...guardar } });
    }
    const [, sala, ruta, cual] = /^\/api\/([^/]+)\/(vivo|datos|programa|imagen)(?:\/(fondo|logo|foto-[a-z2-9]{10}))?$/.exec(url.pathname) || [];
    if (!ES_SALA.test(sala || '') || (ruta === 'imagen') !== Boolean(cual)) return json({ aviso: 'No existe.' }, 404);
    const origen = req.headers.get('origin');
    if (origen && origen !== url.origin) return json({ aviso: 'Origen no permitido.' }, 403);
    const objeto = env.SALAS.get(env.SALAS.idFromName(sala));
    if (ruta === 'vivo') {
      if (req.headers.get('upgrade') !== 'websocket') return json({ aviso: 'Falta la conexión en vivo.' }, 426);
      return objeto.fetch(req);
    }
    if (cual && req.method === 'GET') {
      const i = await objeto.leerImagen(cual);
      if (!i) return json({ aviso: 'No existe.' }, 404);
      return new Response(i.bytes, { headers: { 'content-type': i.tipo, 'cache-control': 'public, max-age=604800', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'" } });
    }

    if (!await permiso(req.headers.get('x-clave'), sala)) return json({ aviso: 'Este enlace no tiene permiso.' }, 403);
    if (cual) {
      if (req.method === 'DELETE') return json(await objeto.guardarImagen(cual, null));
      if (req.method !== 'PUT') return json({ aviso: 'No permitido.' }, 405);
      const tipo = req.headers.get('content-type');
      if (!IMAGENES.includes(tipo) && !(cual.startsWith('foto-') && tipo === 'application/octet-stream')) return json({ aviso: 'Use una imagen JPG, PNG o WebP.' }, 415);
      const bytes = await req.arrayBuffer();
      if (!bytes.byteLength || bytes.byteLength > IMAGEN_MAXIMO) return json({ aviso: 'La imagen es demasiado grande.' }, 413);
      return json(await objeto.guardarImagen(cual, { tipo, bytes }));
    }
    if (req.method === 'GET') return json(ruta === 'programa' ? await objeto.leerPrograma() : await objeto.leer());
    if (req.method === 'DELETE' && ruta === 'datos') return json(await objeto.vaciar());
    if (req.method !== 'POST') return json({ aviso: 'No permitido.' }, 405);
    const cuerpo = await req.text();
    if (cuerpo.length > CUERPO_MAXIMO) return json({ aviso: 'Demasiado texto.' }, 413);
    let datos = null;
    try { datos = (ruta === 'programa' ? revisarPrograma : revisar)(JSON.parse(cuerpo)); } catch { /* no era JSON */ }
    if (!datos) return json({ aviso: 'Petición no válida.' }, 400);
    const r = await (ruta === 'programa' ? objeto.cambiarPrograma(datos) : objeto.cambiar(datos));
    return json(r, r.aviso ? 400 : 200);
  },
};

/** Una sala: recuerda lo que se muestra, lo reparte a las pantallas y guarda los datos de la iglesia. */
export class Sala extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('hola', 'aqui'));
  }

  async leer() {
    const d = await this.ctx.storage.get(['versos', 'lista', 'estilo', 'directo']);
    return { versos: d.get('versos') || {}, lista: d.get('lista') || [], estilo: completar(d.get('estilo')), directo: completarDirecto(d.get('directo')) };
  }
  async cambiar({ guardar, borrar, lista, estilo, directo }) {
    const antes = await this.leer(), nuevo = {};
    if (guardar || borrar) {
      const versos = { ...antes.versos };
      for (const id of borrar || []) delete versos[id];
      Object.assign(versos, guardar);
      // La editorial permite citar hasta 500 versículos sin permiso escrito.
      if (Object.keys(versos).length > VERSOS_MAXIMO) return { aviso: `El máximo es ${VERSOS_MAXIMO} versículos guardados.` };
      nuevo.versos = versos;
    }
    if (lista) nuevo.lista = lista;
    if (directo) nuevo.directo = directo;
    // Las imágenes solo cambian al subirlas o quitarlas.
    if (estilo) nuevo.estilo = { ...estilo, fondo: antes.estilo.fondo, logo: antes.estilo.logo };
    return this.asentar(antes, nuevo);
  }
  async asentar(antes, nuevo) {
    await this.ctx.storage.put(nuevo);
    const datos = { ...antes, ...nuevo };
    if (nuevo.estilo) this.repartir({ estilo: nuevo.estilo }, this.ctx.getWebSockets('pantalla'));
    if (nuevo.directo) this.repartir({ directo: nuevo.directo }, this.ctx.getWebSockets('pantalla'));
    this.repartir({ datos }, this.ctx.getWebSockets('control'));
    return { hecho: true, datos };
  }
  // ---- Programa del culto: cantos, anuncios, fotos… Cada cosa en su propia casilla. ----
  async leerPrograma() {
    const cosas = Object.fromEntries([...await this.ctx.storage.list({ prefix: 'cosa:' })].map(([k, v]) => [k.slice(5), v]));
    return { cosas, orden: (await this.ctx.storage.get('orden') || []).filter(id => cosas[id]) };
  }
  async cambiarPrograma({ poner = [], quitar = [], orden }) {
    const { cosas, orden: antes } = await this.leerPrograma(), usadas = c => new Set(Object.values(c).flatMap(fotosDe)), eran = usadas(cosas);
    for (const id of quitar) delete cosas[id];
    for (const c of poner) cosas[c.id] = c;
    if (Object.keys(cosas).length > COSAS_MAXIMO) return { aviso: `El máximo es ${COSAS_MAXIMO} cosas guardadas. Borre alguna que ya no use.` };
    const siguen = usadas(cosas), nuevo = (orden || antes).filter(id => cosas[id]);
    if (quitar.length) await this.ctx.storage.delete(quitar.map(id => 'cosa:' + id));
    await this.ctx.storage.put({ ...Object.fromEntries(poner.map(c => ['cosa:' + c.id, c])), orden: nuevo });
    // Las fotos que ya no usa nada no se quedan ocupando sitio.
    for (const f of eran) if (!siguen.has(f)) await this.ctx.storage.delete('imagen:foto-' + f);
    const programa = { cosas, orden: nuevo };
    this.repartir({ programa }, this.ctx.getWebSockets('control'));
    return { hecho: true, programa };
  }
  async leerImagen(cual) { return await this.ctx.storage.get('imagen:' + cual); }
  async guardarImagen(cual, imagen) {
    if (cual.startsWith('foto-')) {
      if (!imagen) await this.ctx.storage.delete('imagen:' + cual);
      else if ((await this.ctx.storage.list({ prefix: 'cosa:' })).values().reduce((n, c) => n + fotosDe(c).length, 0) >= FOTOS_MAXIMO) return { aviso: 'Ya no queda espacio. Borre videos o fotos que no use.' };
      else await this.ctx.storage.put('imagen:' + cual, imagen);
      return { hecho: true };
    }
    const antes = await this.leer();
    if (imagen) await this.ctx.storage.put('imagen:' + cual, imagen); else await this.ctx.storage.delete('imagen:' + cual);
    return this.asentar(antes, { estilo: { ...antes.estilo, [cual]: imagen ? Date.now() : 0 } });
  }
  async vaciar() {
    this.repartir({ estado: { visible: false } }, this.ctx.getWebSockets());
    await this.ctx.storage.deleteAll();
    return { hecho: true };
  }

  // ---- Pantallas: cada una tiene su nombre y lo que muestra, y lo recuerda aunque se apague. ----
  async pantallas(menos) {
    const sabidas = await this.ctx.storage.get('pantallas') || {}, vistas = new Set(), lista = [];
    for (const w of this.ctx.getWebSockets('pantalla')) {
      const d = w.deserializeAttachment(); if (w === menos || w.readyState !== 1 || !d) continue;
      if (d.tipo === 'obs') { lista.push({ papel: 'obs', nombre: 'OBS' }); continue; }
      if (d.id && vistas.has(d.id)) continue; vistas.add(d.id);
      lista.push({ id: d.id, nombre: sabidas[d.id]?.nombre || 'Pantalla', papel: sabidas[d.id]?.papel || d.tipo, sonido: sabidas[d.id]?.sonido !== false });
    }
    return lista.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true }));
  }
  async conocer(id, papel) {
    const p = await this.ctx.storage.get('pantallas') || {};
    if (!p[id]) {
      const usados = new Set(Object.values(p).map(x => x.nombre)); let n = 1; while (usados.has('Pantalla ' + n)) n++;
      p[id] = { nombre: 'Pantalla ' + n, papel };
      const abiertas = new Set(this.ctx.getWebSockets('pantalla').map(w => w.deserializeAttachment()?.id));
      for (const k of Object.keys(p)) if (Object.keys(p).length > PANTALLAS_MAXIMO && k !== id && !abiertas.has(k)) delete p[k];
    }
    p[id].vista = Date.now();
    // Las que se abrieron una vez y no volvieron en un mes ya no guardan sitio.
    for (const k of Object.keys(p)) if (Date.now() - (p[k].vista || 0) > 30 * 86_400_000) delete p[k];
    await this.ctx.storage.put('pantallas', p);
    return p[id];
  }

  async fetch(req) {
    if (this.ctx.getWebSockets().length >= CONEXIONES_MAXIMO) return json({ aviso: 'Demasiadas pantallas.' }, 429);
    const q = new URL(req.url).searchParams, pide = q.get('tipo'), tipo = ['control', 'obs', ...PAPELES].includes(pide) ? pide : 'publico', id = ES_ID.test(q.get('yo')) ? q.get('yo') : '';
    const { 0: cliente, 1: servidor } = new WebSocketPair();
    this.ctx.acceptWebSocket(servidor, [tipo === 'control' ? 'control' : 'pantalla']);
    servidor.serializeAttachment({ tipo, id });
    const soy = id && PAPELES.includes(tipo) ? await this.conocer(id, tipo) : null;
    const { estilo, directo } = await this.leer();
    servidor.send(JSON.stringify({ ahora: Date.now(), estilo, directo, ...soy && { soy }, capas: await this.ctx.storage.get('capas') || {}, estado: await this.ctx.storage.get('estado') || { visible: false } }));
    await this.contar();
    return new Response(null, { status: 101, webSocket: cliente });
  }

  async contar(menos) {
    const lista = await this.pantallas(menos);
    this.repartir({ pantallas: lista.length, lista }, this.ctx.getWebSockets('control'), menos);
  }
  repartir(dato, grupo, menos) {
    const s = JSON.stringify(dato);
    for (const w of grupo) if (w !== menos) try { w.send(s); } catch { /* ya se cerró */ }
  }

  async webSocketMessage(ws, mensaje) {
    if (typeof mensaje !== 'string' || mensaje.length > ESTADO_MAXIMO) return ws.close(1009, 'Demasiado grande');
    let m;
    try { m = JSON.parse(mensaje); } catch { return ws.close(1007, 'No válido'); }
    // Una pantalla cuenta cómo le va con el video; no puede cambiar nada, así que no lleva clave.
    const quien = ws.deserializeAttachment();
    if (m?.informe && quien?.tipo !== 'control') {
      const { fase, fuente, desde, en, dur, codigo } = m.informe, n = x => Number.isFinite(x) ? x : 0;
      if (!FASES.includes(fase) || typeof fuente !== 'string' || fuente.length > 20) return;
      const nombre = (await this.ctx.storage.get('pantallas'))?.[quien.id]?.nombre || 'Pantalla';
      return this.repartir({ informe: { fase, fuente, desde: n(desde), en: n(en), dur: n(dur), codigo: n(codigo), id: quien.id, nombre } }, this.ctx.getWebSockets('control'));
    }
    const clase = typeof m?.estado?.visible === 'boolean' ? 'estado' : m?.capas && typeof m.capas === 'object' && !Array.isArray(m.capas) ? 'capas' : m?.pantalla ? 'pantalla' : m?.identificar ? 'identificar' : m?.probar ? 'probar' : '';
    if (!clase) return ws.close(1007, 'No válido');
    if (!await permiso(m.clave, this.ctx.id.name)) return ws.close(1008, 'Sin permiso');
    if (clase === 'estado' || clase === 'capas') {
      await this.ctx.storage.put(clase, m[clase]);
      return this.repartir({ [clase]: m[clase] }, this.ctx.getWebSockets(), ws);
    }
    const p = await this.ctx.storage.get('pantallas') || {}, suyas = id => this.ctx.getWebSockets('pantalla').filter(w => w.deserializeAttachment()?.id === id);
    if (clase === 'identificar') { for (const id of Object.keys(p)) this.repartir({ identificar: p[id].nombre }, suyas(id)); return; }
    if (clase === 'probar') return this.repartir({ probar: true }, this.ctx.getWebSockets('pantalla').filter(w => { const d = w.deserializeAttachment(); return d?.id && (p[d.id]?.papel || d.tipo) === 'publico'; }));
    const { id, nombre, papel, sonido } = m.pantalla;
    if (!Object.hasOwn(p, String(id))) return;
    if (typeof nombre === 'string' && nombre.trim()) p[id].nombre = nombre.trim().slice(0, 30);
    if (PAPELES.includes(papel)) p[id].papel = papel;
    if (typeof sonido === 'boolean') p[id].sonido = sonido;
    await this.ctx.storage.put('pantallas', p);
    this.repartir({ soy: p[id] }, suyas(id));
    await this.contar();
  }
  async webSocketClose(ws) { await this.contar(ws); }
  async webSocketError(ws) { await this.contar(ws); }
}
