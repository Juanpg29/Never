// Sirve la página y presenta a los teléfonos. La imagen va directa de uno a otro: aquí no llega ni se guarda.
import { DurableObject } from 'cloudflare:workers';
import { connect } from 'cloudflare:sockets';
import ARCHIVOS from './archivos.js';
const CABECERAS = host => ({
  'content-security-policy': `default-src 'none'; script-src 'self'; worker-src 'self'; style-src 'self'; img-src 'self' blob:; media-src 'self' blob: mediastream:; connect-src 'self' wss://${host}; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
  'permissions-policy': 'camera=(self), microphone=(self), display-capture=(self)',
  'cache-control': 'no-cache', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff',
});
export default {
  fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/directo') {
      if (req.headers.get('upgrade') !== 'websocket' || req.headers.get('origin') !== url.origin) return new Response('No permitido.', { status: 403 });
      return env.DIRECTO.get(env.DIRECTO.newUniqueId()).fetch(req);
    }
    const sala = url.pathname.match(/^\/sala\/([a-z2-7]{20})$/)?.[1];
    if (sala) {
      if (req.headers.get('upgrade') !== 'websocket' || req.headers.get('origin') !== url.origin || !(url.searchParams.get('papel') === 'estudio' || url.searchParams.get('papel') === 'camara' && /^[a-z2-7]{12}$/.test(url.searchParams.get('yo')))) return new Response('No permitido.', { status: 403 });
      return env.SALAS.get(env.SALAS.idFromName(sala)).fetch(req);
    }
    if (!Object.hasOwn(ARCHIVOS, url.pathname)) return new Response('No existe.', { status: 404 });
    const [tipo, texto] = ARCHIVOS[url.pathname];
    const datos = Uint8Array.from(atob(texto), c => c.charCodeAt(0)), headers = { ...CABECERAS(url.host), 'content-type': tipo, 'accept-ranges': 'bytes' };
    if (url.pathname === '/aac.js') headers['content-security-policy'] = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'"; // el codificador de sonido es WebAssembly
    // Safari solo reproduce un video si se le puede pedir por partes.
    const r = req.headers.get('range')?.match(/^bytes=(\d*)-(\d*)$/);
    if (!r || !r[1] && !r[2]) return new Response(datos, { headers });
    const n = datos.length, desde = r[1] ? +r[1] : Math.max(0, n - r[2]), hasta = r[1] && r[2] ? Math.min(+r[2], n - 1) : n - 1;
    if (desde > hasta) return new Response(null, { status: 416, headers: { ...headers, 'content-range': `bytes */${n}` } });
    return new Response(datos.subarray(desde, hasta + 1), { status: 206, headers: { ...headers, 'content-range': `bytes ${desde}-${hasta}/${n}` } });
  },
};
const PUESTOS = [2, 3]; // Cámara 2 y Cámara 3
/** Un estudio y hasta dos teléfonos. Solo pasa mensajes del estudio a cada teléfono y al revés. */
export class Sala extends DurableObject {
  constructor(ctx, env) { super(ctx, env); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('hola', 'aqui')); }
  hay(etiqueta) { return this.ctx.getWebSockets(etiqueta).filter(w => w.readyState === 1); }
  mandar(ws, d) { for (const w of ws) try { w.send(JSON.stringify(d)); } catch { /* ya se fue */ } }
  puesto(ws) { return Number(this.ctx.getTags(ws).find(t => t.startsWith('puesto:'))?.slice(7)); }
  cerrar(ws, codigo) { try { ws.close(codigo); } catch { /* ya cerrado */ } }
  /** El mismo teléfono recupera su puesto; uno que lleva 30 s sin dar señales lo deja libre. */
  buscarPuesto(yo, queria) {
    const antes = this.hay('yo:' + yo)[0]; if (antes) return this.puesto(antes);
    const mudo = w => { const t = this.ctx.getWebSocketAutoResponseTimestamp(w) ?? new Date(w.deserializeAttachment() ?? 0); return Date.now() - t > 30_000; };
    const libre = p => this.hay('puesto:' + p).every(mudo);
    return [queria, ...PUESTOS].find(p => PUESTOS.includes(p) && libre(p));
  }
  fetch(req) {
    const q = new URL(req.url).searchParams, [suyo, mio] = Object.values(new WebSocketPair());
    if (q.get('papel') === 'estudio') {
      for (const w of this.ctx.getWebSockets('estudio')) this.cerrar(w, 4001);
      this.ctx.acceptWebSocket(mio, ['estudio']);
      for (const p of PUESTOS) { const w = this.hay('puesto:' + p); this.mandar([mio], { p, esta: w.length > 0 }); this.mandar(w, { p, esta: true }); }
    } else {
      const yo = q.get('yo'), p = this.buscarPuesto(yo, Number(q.get('puesto')));
      if (!p) { mio.accept(); mio.close(4002, 'lleno'); return new Response(null, { status: 101, webSocket: suyo }); }
      for (const w of this.ctx.getWebSockets('puesto:' + p)) this.cerrar(w, 4001);
      this.ctx.acceptWebSocket(mio, ['camara', 'puesto:' + p, 'yo:' + yo]); mio.serializeAttachment(Date.now());
      const e = this.hay('estudio'); this.mandar([mio], { p, esta: e.length > 0 }); this.mandar(e, { p, esta: true });
    }
    return new Response(null, { status: 101, webSocket: suyo });
  }
  webSocketMessage(ws, m) {
    if (typeof m !== 'string' || m.length > 60_000) return ws.close(1009, 'demasiado grande');
    let d; try { d = JSON.parse(m); } catch { return; }
    if (!d || typeof d !== 'object') return;
    if (this.ctx.getTags(ws).includes('estudio')) { if (PUESTOS.includes(d.p)) this.mandar(this.hay('puesto:' + d.p), d); }
    else this.mandar(this.hay('estudio'), { ...d, p: this.puesto(ws) });
  }
  webSocketClose(ws, codigo) { if (codigo !== 4001) this.irse(ws); }
  webSocketError(ws) { this.irse(ws); }
  irse(ws) {
    const p = this.puesto(ws), quedan = t => this.hay(t).some(w => w !== ws);
    if (p) { if (!quedan('puesto:' + p)) this.mandar(this.hay('estudio'), { p, esta: false }); }
    else if (!quedan('estudio')) this.mandar(this.hay('camara'), { esta: false });
  }
}
/** Puente a Facebook: lo que llega del estudio sale por TLS, y al revés. No mira ni guarda nada, y no va a ningún otro sitio. */
export class Directo extends DurableObject {
  fetch() {
    const [suyo, mio] = Object.values(new WebSocketPair()); mio.accept(); mio.binaryType = 'arraybuffer';
    // FB_PRUEBA solo existe al probar en local, con un receptor propio.
    const prueba = this.env.FB_PRUEBA, tcp = connect(prueba || 'live-api-s.facebook.com:443', { secureTransport: prueba ? 'off' : 'on', allowHalfOpen: false });
    const sale = tcp.writable.getWriter(); let escrito = 0, avisado = 0, cola = Promise.resolve(), cerrado = false;
    const cerrar = () => { if (cerrado) return; cerrado = true; try { mio.close(1000, 'fin'); } catch { /* ya cerrado */ } tcp.close().catch(() => {}); };
    mio.addEventListener('message', ({ data }) => {
      if (typeof data === 'string' || cerrado) return;
      cola = cola.then(async () => { await sale.write(new Uint8Array(data)); escrito += data.byteLength; if (Date.now() - avisado > 250) { avisado = Date.now(); mio.send(JSON.stringify({ escrito })); } }).catch(cerrar);
    });
    mio.addEventListener('close', () => cola.finally(cerrar)); mio.addEventListener('error', cerrar);
    this.ctx.waitUntil((async () => { const entra = tcp.readable.getReader(); for (;;) { const { value, done } = await entra.read(); if (done) break; mio.send(value); } })().catch(() => {}).finally(cerrar));
    return new Response(null, { status: 101, webSocket: suyo });
  }
}
