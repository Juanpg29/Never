// Worker de JP Math: sirve el sitio estático y atiende /api/pista.
// La IA se usa por un «binding» (env.AI): no existe ninguna llave en el código ni en el navegador.
import { DurableObject } from 'cloudflare:workers';
import { leerPeticion, reglaFija, preguntar, fuentePistas, RESERVA } from './tutor.js';
import { pistaEscrita } from '../fuente/estatico/js/pistas.js';

const json = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname !== '/api/pista') return url.pathname.startsWith('/api/') ? json({ error: 'No existe' }, 404) : env.ASSETS.fetch(req);
    if (req.method !== 'POST') return json({ error: 'Usa POST' }, 405);
    if (req.headers.get('origin') !== url.origin) return json({ error: 'Origen no permitido' }, 403);
    const cuerpo = await req.text();
    if (cuerpo.length > 8000) return json({ error: 'Mensaje muy largo' }, 413);
    let b; try { b = JSON.parse(cuerpo); } catch { return json({ error: 'Formato inválido' }, 400); }
    const p = leerPeticion(b);
    if (!p) return json({ error: 'Escribe tu pregunta' }, 400);

    const fija = reglaFija(p);
    if (fija) return json(fija);

    const usuario = /^[\w-]{16,40}$/.test(b.usuario) ? b.usuario : 'sin-id';
    const ip = req.headers.get('cf-connecting-ip') || 'local';
    const tema = [...p.historial.filter(h => h.de === 'estudiante').map(h => h.texto), p.mensaje].join(' ');
    const escrita = causa => json({ texto: pistaEscrita(fuentePistas(p.ej), p.nivel, tema), fuente: 'escrita', pista: true, causa });
    let cupo;
    const contador = env.CONTADOR.get(env.CONTADOR.idFromName('global'));
    try { cupo = await contador.reservar(usuario, ip); } catch { return escrita('cuota'); }
    if (!cupo.ok) return escrita(cupo.causa);

    const r = await preguntar(env.AI, p);
    ctx.waitUntil(contador.ajustar(r.neuronas - RESERVA).catch(() => {}));
    return json({ texto: r.texto, fuente: r.fuente, pista: r.fuente !== 'regla', restantes: cupo.restantes, causa: r.motivo === 'ia no disponible' ? 'cuota' : undefined });
  },
};

/** Lleva la cuenta del día (UTC, igual que la cuota de Workers AI). No guarda mensajes ni direcciones IP. */
export class Contador extends DurableObject {
  dia() { return new Date().toISOString().slice(0, 10); }

  async preparar() {
    const s = this.ctx.storage, hoy = this.dia();
    if (await s.get('dia') === hoy) return;
    await s.deleteAll(); // día nuevo: se borran los contadores y la sal anterior
    await s.put({ dia: hoy, sal: crypto.randomUUID(), neuronas: 0 });
    await s.setAlarm(Date.parse(hoy + 'T00:00:00Z') + 86400000 + 60000);
  }
  async alarm() { await this.ctx.storage.deleteAll(); }

  async clave(tipo, valor) {
    const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(await this.ctx.storage.get('sal') + tipo + valor));
    return tipo + [...new Uint8Array(d)].slice(0, 12).map(x => x.toString(16).padStart(2, '0')).join('');
  }

  reservar(usuario, ip) {
    return this.ctx.blockConcurrencyWhile(async () => {
      await this.preparar();
      const s = this.ctx.storage, e = this.env;
      const kU = await this.clave('u', usuario === 'sin-id' ? usuario + ip : usuario), kI = await this.clave('i', ip);
      const [u = 0, i = 0, n = 0] = await Promise.all([s.get(kU), s.get(kI), s.get('neuronas')]);
      if (n + RESERVA > Number(e.TOPE_NEURONAS)) return { ok: false, causa: 'cuota' };
      if (u >= Number(e.LIMITE_USUARIO) || i >= Number(e.LIMITE_RED)) return { ok: false, causa: 'limite' };
      await s.put({ [kU]: u + 1, [kI]: i + 1, neuronas: n + RESERVA });
      return { ok: true, restantes: Number(e.LIMITE_USUARIO) - u - 1 };
    });
  }
  async ajustar(d) {
    const n = await this.ctx.storage.get('neuronas');
    if (typeof n === 'number' && Number.isFinite(d)) await this.ctx.storage.put('neuronas', Math.max(0, n + d));
  }
}
