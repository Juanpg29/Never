// Sirve la página y presenta a los dos teléfonos. La imagen va directa de uno a otro: aquí no llega ni se guarda.
import { DurableObject } from 'cloudflare:workers';
import ARCHIVOS from './archivos.js';
const CABECERAS = host => ({
  'content-security-policy': `default-src 'none'; script-src 'self'; worker-src 'self'; style-src 'self'; img-src 'self' blob:; media-src 'self' blob: mediastream:; connect-src 'self' wss://${host}; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
  'permissions-policy': 'camera=(self), microphone=(self), display-capture=(self)',
  'cache-control': 'no-cache', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff',
});
export default {
  fetch(req, env) {
    const url = new URL(req.url), sala = url.pathname.match(/^\/sala\/([a-z2-7]{20})$/)?.[1];
    if (sala) {
      if (req.headers.get('upgrade') !== 'websocket' || req.headers.get('origin') !== url.origin || !['estudio', 'camara'].includes(url.searchParams.get('papel'))) return new Response('No permitido.', { status: 403 });
      return env.SALAS.get(env.SALAS.idFromName(sala)).fetch(req);
    }
    if (!Object.hasOwn(ARCHIVOS, url.pathname)) return new Response('No existe.', { status: 404 });
    const [tipo, texto] = ARCHIVOS[url.pathname];
    return new Response(Uint8Array.from(atob(texto), c => c.charCodeAt(0)), { headers: { ...CABECERAS(url.host), 'content-type': tipo } });
  },
};
/** Un estudio y un teléfono. Solo pasa mensajes del uno al otro. */
export class Sala extends DurableObject {
  constructor(ctx, env) { super(ctx, env); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('hola', 'aqui')); }
  otro(papel) { return this.ctx.getWebSockets(papel === 'estudio' ? 'camara' : 'estudio').filter(w => w.readyState === 1); }
  mandar(ws, d) { for (const w of ws) try { w.send(JSON.stringify(d)); } catch { /* ya se fue */ } }
  fetch(req) {
    const papel = new URL(req.url).searchParams.get('papel'), [suyo, mio] = Object.values(new WebSocketPair());
    // El que llega ocupa el lugar del anterior: así un teléfono que se quedó colgado no impide volver.
    for (const w of this.ctx.getWebSockets(papel)) try { w.close(4001, 'reemplazado'); } catch { /* ya cerrado */ }
    this.ctx.acceptWebSocket(mio, [papel]);
    const hay = this.otro(papel);
    this.mandar([mio], { esta: hay.length > 0 }); this.mandar(hay, { esta: true });
    return new Response(null, { status: 101, webSocket: suyo });
  }
  webSocketMessage(ws, m) {
    if (typeof m !== 'string' || m.length > 60_000) return ws.close(1009, 'demasiado grande');
    for (const w of this.otro(this.ctx.getTags(ws)[0])) w.send(m);
  }
  webSocketClose(ws, codigo) { if (codigo !== 4001) this.irse(ws); }
  webSocketError(ws) { this.irse(ws); }
  irse(ws) {
    const papel = this.ctx.getTags(ws)[0];
    if (!this.ctx.getWebSockets(papel).some(w => w !== ws && w.readyState === 1)) this.mandar(this.otro(papel), { esta: false });
  }
}
