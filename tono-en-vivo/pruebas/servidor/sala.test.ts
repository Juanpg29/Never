import { env, exports } from 'cloudflare:workers';
import { evictDurableObject, runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { estadoVacio, type EstadoMusical } from '../../src/compartido/estado';
import { MAX_PARTITURA } from '../../src/compartido/partitura';
import { CIERRE, SUBPROTOCOLO, type MensajeServidor, type SalaCreada } from '../../src/compartido/protocolo';

const SITIO = 'https://tono.prueba';
let ip = 1;
const pedir = (ruta: string, cuerpo: unknown, cab: Record<string, string> = {}) =>
  exports.default.fetch(new Request(SITIO + ruta, { method: 'POST', body: JSON.stringify(cuerpo), headers: { Origin: SITIO, 'CF-Connecting-IP': `10.0.0.${ip}`, ...cab } }));
const crear = async (): Promise<SalaCreada> => {
  ip++;
  const r = await pedir('/api/salas', {});
  expect(r.status).toBe(201);
  return r.json();
};

class Cliente {
  recibidos: MensajeServidor[] = [];
  cierre: { code: number; reason: string } | null = null;
  constructor(private ws: WebSocket) {
    ws.accept();
    ws.addEventListener('message', (e) => {
      this.recibidos.push(JSON.parse(e.data as string));
    });
    ws.addEventListener('close', (e) => {
      this.cierre = { code: e.code, reason: e.reason };
    });
  }
  enviar(m: unknown) {
    this.ws.send(typeof m === 'string' ? m : JSON.stringify(m));
    return this;
  }
  cerrar() {
    this.ws.close(1000, 'adios');
  }
  de<T extends MensajeServidor['t']>(t: T) {
    return this.recibidos.filter((m): m is Extract<MensajeServidor, { t: T }> => m.t === t);
  }
  async hasta(ok: () => boolean) {
    for (let i = 0; i < 200 && !ok(); i++) await new Promise((r) => setTimeout(r, 5));
    if (!ok()) throw new Error(`no llegó; recibidos: ${JSON.stringify(this.recibidos.slice(-4))} cierre: ${JSON.stringify(this.cierre)}`);
    return this;
  }
}
const abrir = (sala: string, credencial: string, origen = SITIO, pestana = '') =>
  exports.default.fetch(new Request(`${SITIO}/parties/sala/${sala}?_pk=elegido${pestana && `&pestana=${pestana}`}`, { headers: { Upgrade: 'websocket', Origin: origen, 'Sec-WebSocket-Protocol': `${SUBPROTOCOLO}, ${credencial}` } }));
const entrar = async (sala: string, credencial: string, pestana = '') => {
  const r = await abrir(sala, credencial, SITIO, pestana);
  expect(r.status).toBe(101);
  expect(r.headers.get('Sec-WebSocket-Protocol')).toBe(SUBPROTOCOLO);
  return new Cliente(r.webSocket!);
};
const con = (raiz: number, extra: Partial<EstadoMusical> = {}): EstadoMusical => ({
  ...estadoVacio('prueba', 'conectado'),
  acorde: { raiz, calidad: 'M', bajo: raiz, vigente: true, confianza: 'alta' },
  ...extra,
});
const estado = (n: number, raiz: number, cancion = 1) => ({ v: 1, t: 'estado', cancion, n, estado: con(raiz) });

describe('salas', () => {
  it('difunde del líder a los músicos con secuencia del servidor', async () => {
    const s = await crear();
    const lider = await entrar(s.sala, s.lider);
    const banda = await Promise.all([1, 2, 3].map(() => entrar(s.sala, s.invitado)));
    lider.enviar(estado(1, 0)).enviar(estado(2, 7));
    for (const m of banda) {
      await m.hasta(() => m.de('estado').length === 2);
      expect(m.de('estado').map((x) => [x.sec, x.estado.acorde!.raiz])).toEqual([[1, 0], [2, 7]]);
      expect(m.de('acceso')).toEqual([]);
    }
    await lider.hasta(() => lider.de('presencia').some((p) => p.musicos === 3));
  });

  it('quien entra tarde recibe la instantánea vigente', async () => {
    const s = await crear();
    const lider = await entrar(s.sala, s.lider);
    lider.enviar(estado(1, 0)).enviar(estado(2, 9));
    await lider.hasta(() => lider.de('estado').length === 2);
    const tarde = await entrar(s.sala, s.invitado);
    await tarde.hasta(() => tarde.de('instantanea').length === 1);
    expect(tarde.de('instantanea')[0]).toMatchObject({ sec: 2, lider: true, rol: 'invitado', estado: { acorde: { raiz: 9 } } });
    expect(tarde.de('estado')).toEqual([]);
  });

  it('un invitado no puede publicar ni administrar, aunque cambie su cliente', async () => {
    const s = await crear();
    const lider = await entrar(s.sala, s.lider);
    const intruso = await entrar(s.sala, s.invitado);
    const otro = await entrar(s.sala, s.invitado);
    lider.enviar(estado(1, 0));
    await otro.hasta(() => otro.de('estado').length === 1);
    for (const m of [estado(99, 6), { v: 1, t: 'tomar' }, { v: 1, t: 'cerrar' }, { v: 1, t: 'renovar', expulsar: true }, { v: 1, t: 'latido' }]) intruso.enviar(m);
    await intruso.hasta(() => intruso.de('error').length === 5);
    expect(intruso.de('error').every((e) => e.motivo === 'solo_lectura')).toBe(true);
    expect(otro.de('estado')).toHaveLength(1);
    expect(otro.cierre).toBeNull();
  });

  it('la partitura llega a todos, también a quien entra tarde, y un invitado no puede enviarla', async () => {
    const s = await crear();
    const lider = await entrar(s.sala, s.lider);
    const m = await entrar(s.sala, s.invitado);
    const golpes = Array.from({ length: 1200 }, (_, i) => [i * 4, 4, [60, 64, 67]]);
    const partitura = { id: 'p1', titulo: 'Prueba', bpm: 80, compas: '4/4', tonalidad: { tonica: 0, modo: 'mayor' }, compases: 300, derecha: golpes, izquierda: [[0, 70, [36]]], acordes: [] };
    m.enviar({ v: 1, t: 'partitura', partitura: { ...partitura, derecha: [], izquierda: [] } });
    await m.hasta(() => m.de('error').length === 1);
    expect(m.de('error')[0]!.motivo).toBe('solo_lectura');
    lider.enviar({ v: 1, t: 'partitura', partitura });
    await m.hasta(() => m.de('partitura').length === 1);
    await evictDurableObject(env.SALA.getByName(s.sala));
    const tarde = await entrar(s.sala, s.invitado);
    await tarde.hasta(() => tarde.de('partitura').length === 1);
    expect(tarde.de('partitura')[0]!.partitura).toEqual(partitura);
    lider.enviar({ v: 1, t: 'partitura', partitura: { ...partitura, derecha: [[0, 4, [200]]] } });
    await lider.hasta(() => lider.de('error').some((e) => e.motivo === 'mensaje_invalido'));
  });

  it('el líder ve qué instrumentos hay en la sala', async () => {
    const s = await crear();
    const lider = await entrar(s.sala, s.lider);
    const a = await entrar(s.sala, s.invitado);
    const b = await entrar(s.sala, s.invitado);
    a.enviar({ v: 1, t: 'instrumento', id: 'bajo' });
    b.enviar({ v: 1, t: 'instrumento', id: 'trompeta' }).enviar({ v: 1, t: 'instrumento', id: 'inventado' });
    await lider.hasta(() => lider.de('presencia').at(-1)?.instrumentos.length === 2);
    expect(lider.de('presencia').at(-1)!.instrumentos.toSorted()).toEqual(['bajo', 'trompeta']);
    a.cerrar();
    await lider.hasta(() => lider.de('presencia').at(-1)?.instrumentos.join() === 'trompeta');
  });

  it('aísla dos salas', async () => {
    const [a, b] = [await crear(), await crear()];
    expect(a.sala).not.toBe(b.sala);
    const la = await entrar(a.sala, a.lider);
    const mb = await entrar(b.sala, b.invitado);
    la.enviar(estado(1, 0));
    await la.hasta(() => la.de('estado').length === 1);
    expect(mb.de('estado')).toEqual([]);
    const cruzado = new Cliente((await abrir(b.sala, a.lider)).webSocket!);
    await cruzado.hasta(() => !!cruzado.cierre);
    expect(cruzado.cierre!.code).toBe(CIERRE.NO_AUTORIZADO);
    expect(cruzado.recibidos).toEqual([]);
  });

  it('descarta duplicados, atrasados y canciones anteriores', async () => {
    const s = await crear();
    const l = await entrar(s.sala, s.lider);
    l.enviar(estado(5, 0)).enviar(estado(5, 1)).enviar(estado(3, 2)).enviar(estado(6, 3, 2)).enviar(estado(7, 4, 1)).enviar(estado(8, 5, 2));
    await l.hasta(() => l.de('estado').some((e) => e.estado.acorde!.raiz === 5));
    expect(l.de('estado').map((e) => e.estado.acorde!.raiz)).toEqual([0, 3, 5]);
  });

  it('dos pestañas del líder nunca publican a la vez', async () => {
    const s = await crear();
    const a = await entrar(s.sala, s.lider);
    await a.hasta(() => a.de('control').some((c) => c.activo));
    const b = await entrar(s.sala, s.lider);
    await b.hasta(() => b.de('control').length === 1);
    expect(b.de('control')[0]!.activo).toBe(false);
    b.enviar(estado(1, 6));
    await b.hasta(() => b.de('error').some((e) => e.motivo === 'otra_pestana'));
    b.enviar({ v: 1, t: 'tomar' });
    await a.hasta(() => a.de('control').at(-1)?.activo === false);
    a.enviar(estado(9, 1));
    await a.hasta(() => a.de('error').length === 1);
    b.enviar(estado(2, 2));
    await b.hasta(() => b.de('estado').length === 1);
    expect(b.de('estado')[0]!.estado.acorde!.raiz).toBe(2);
  });

  it('tras un corte, la misma página recupera el mando aunque su conexión vieja siga abierta', async () => {
    const s = await crear();
    const m = await entrar(s.sala, s.invitado, 'telefono-1');
    const viejo = await entrar(s.sala, s.lider, 'pestana-1');
    viejo.enviar(estado(5, 0));
    await m.hasta(() => m.de('estado').length === 1);
    const nuevo = await entrar(s.sala, s.lider, 'pestana-1');
    await nuevo.hasta(() => nuevo.de('control')[0]?.activo === true);
    await viejo.hasta(() => viejo.cierre?.code === CIERRE.RELEVADO);
    nuevo.enviar(estado(6, 7));
    await m.hasta(() => m.de('estado').at(-1)?.estado.acorde?.raiz === 7);
    // Un celular que se reconecta tampoco se cuenta dos veces.
    await entrar(s.sala, s.invitado, 'telefono-1');
    await m.hasta(() => m.cierre?.code === CIERRE.RELEVADO);
    await nuevo.hasta(() => nuevo.de('presencia').at(-1)?.musicos === 1);
  });

  it('avisa si el líder se va', async () => {
    const s = await crear();
    const l = await entrar(s.sala, s.lider);
    const m = await entrar(s.sala, s.invitado);
    await m.hasta(() => m.de('presencia').at(-1)?.lider === true || m.de('instantanea')[0]?.lider === true);
    l.cerrar();
    await m.hasta(() => m.de('presencia').at(-1)?.lider === false);
  });

  it('sobrevive a la hibernación sin retroceder la secuencia', async () => {
    const s = await crear();
    const l = await entrar(s.sala, s.lider);
    const m = await entrar(s.sala, s.invitado);
    l.enviar(estado(1, 0));
    await m.hasta(() => m.de('estado').length === 1);
    await evictDurableObject(env.SALA.getByName(s.sala));
    m.enviar({ v: 1, t: 'sync' });
    await m.hasta(() => m.de('instantanea').length === 2);
    expect(m.de('instantanea')[1]).toMatchObject({ lider: false, estado: { acorde: { raiz: 0 } } });
    l.enviar(estado(1, 4));
    await m.hasta(() => m.de('estado').length === 2);
    expect(m.de('estado')[1]!.sec).toBeGreaterThan(m.de('instantanea')[1]!.sec);
  });

  it('cerrar la sala expulsa a todos, borra los datos e inutiliza código y enlace', async () => {
    const s = await crear();
    const l = await entrar(s.sala, s.lider);
    const m = await entrar(s.sala, s.invitado);
    l.enviar(estado(1, 0)).enviar({ v: 1, t: 'cerrar' });
    await m.hasta(() => !!m.cierre);
    expect(m.cierre!.code).toBe(CIERRE.SALA_CERRADA);
    await runInDurableObject(env.SALA.getByName(s.sala), async (_i, ctx) => {
      expect([...(await ctx.storage.list()).keys()]).toEqual([]);
      expect(await ctx.storage.getAlarm()).toBeNull();
    });
    expect((await pedir('/api/entrar', { codigo: s.codigo })).status).toBe(404);
    const tarde = await entrar(s.sala, s.invitado);
    await tarde.hasta(() => tarde.cierre?.code === CIERRE.SALA_CERRADA);
  });

  it('vence sola', async () => {
    const s = await crear();
    const m = await entrar(s.sala, s.invitado);
    expect(await runDurableObjectAlarm(env.SALA.getByName(s.sala))).toBe(true);
    await m.hasta(() => m.cierre?.code === CIERRE.SALA_CERRADA);
  });

  it('renovar el acceso: sin expulsar conserva a la banda; expulsando la saca', async () => {
    const s = await crear();
    const l = await entrar(s.sala, s.lider);
    const m = await entrar(s.sala, s.invitado);
    l.enviar({ v: 1, t: 'renovar', expulsar: false });
    await m.hasta(() => m.de('credencial').length === 1);
    expect(m.cierre).toBeNull();
    const nueva = m.de('credencial')[0]!.invitado;
    const viejo = await entrar(s.sala, s.invitado);
    await viejo.hasta(() => viejo.cierre?.code === CIERRE.NO_AUTORIZADO);
    expect((await pedir('/api/entrar', { codigo: s.codigo })).status).toBe(404);
    const vuelve = await entrar(s.sala, nueva);
    await vuelve.hasta(() => vuelve.de('instantanea').length === 1);
    l.enviar({ v: 1, t: 'renovar', expulsar: true });
    await m.hasta(() => m.cierre?.code === CIERRE.ACCESO_RENOVADO);
  });
});

describe('puertas', () => {
  it('el código entra sin distinguir mayúsculas ni separadores y solo da lectura', async () => {
    const s = await crear();
    const r = await pedir('/api/entrar', { codigo: `${s.codigo.slice(0, 3).toLowerCase()}-${s.codigo.slice(3)}` });
    expect(await r.json()).toEqual({ sala: s.sala, invitado: s.invitado });
  });

  it('limita los intentos fallidos, no los aciertos', async () => {
    const s = await crear();
    for (let i = 0; i < 30; i++) expect((await pedir('/api/entrar', { codigo: s.codigo })).status).toBe(200);
    for (let i = 0; i < 15; i++) expect((await pedir('/api/entrar', { codigo: 'BBBBBB' })).status).toBe(404);
    expect((await pedir('/api/entrar', { codigo: 'BBBBBB' })).status).toBe(429);
  });

  it('rechaza otros orígenes, credenciales malformadas y HTTP directo a la sala', async () => {
    const s = await crear();
    expect((await pedir('/api/salas', {}, { Origin: 'https://otro.sitio' })).status).toBe(403);
    expect((await abrir(s.sala, s.invitado, 'https://otro.sitio')).status).toBe(403);
    expect((await abrir(s.sala, 'corta')).status).toBe(401);
    expect((await abrir('../x', s.invitado)).status).toBe(404);
    expect((await exports.default.fetch(`${SITIO}/parties/sala/${s.sala}`)).status).toBe(404);
    const falsa = await entrar(s.sala, 'x'.repeat(32));
    await falsa.hasta(() => falsa.cierre?.code === CIERRE.NO_AUTORIZADO);
  });

  it('valida esquema, tamaño y frecuencia', async () => {
    const s = await crear();
    const l = await entrar(s.sala, s.lider);
    l.enviar('no es json').enviar({ v: 1, t: 'estado', cancion: 1, n: 1, estado: { ...con(0), extra: 1 } }).enviar({ v: 2, t: 'latido' }).enviar(estado(1, 12));
    await l.hasta(() => l.de('error').length === 4);
    const grande = await entrar(s.sala, s.lider);
    grande.enviar('x'.repeat(MAX_PARTITURA + 1));
    await grande.hasta(() => grande.cierre?.code === CIERRE.ABUSO);
    const invitado = await entrar(s.sala, s.invitado);
    invitado.enviar('x'.repeat(5000));
    await invitado.hasta(() => invitado.cierre?.code === CIERRE.ABUSO);
    const insistente = await entrar(s.sala, s.invitado);
    for (let i = 0; i < 40; i++) insistente.enviar({ v: 1, t: 'sync' });
    await insistente.hasta(() => insistente.cierre?.code === CIERRE.ABUSO);
  });
});
