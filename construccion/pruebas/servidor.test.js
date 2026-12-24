import test from 'node:test';
import assert from 'node:assert/strict';
import { abreBase } from '../servidor/node.js';
import { crearApi } from '../servidor/nucleo.js';

const BASE = 'https://obra.test', CLAVE = 'una-clave-larga';
let reloj = 1.8e12;
const nueva = () => { const db = abreBase(':memory:'), api = crearApi({ db, codigo: 'abc', rondas: 1, ahora: () => reloj });
  const pide = (g = {}) => async (m, r, b, x = {}) => { const s = await api(new Request(`${BASE}/api/${r}`, { method: m, headers: { ...(m === 'GET' ? {} : { origin: BASE, 'content-type': 'application/json' }), ...(g.c ? { cookie: g.c } : {}), ...x }, body: b instanceof Uint8Array ? b : b && JSON.stringify(b) }), { ip: g.ip || '1' }); const c = s.headers.getSetCookie()[0]; if (c) { g.c = c.split(';')[0]; g.crudo = c; } return { e: s.status, h: s.headers, d: (s.headers.get('content-type') || '').includes('json') ? await s.json() : new Uint8Array(await s.arrayBuffer()) }; };
  const quien = () => { const g = {}, p = pide(g); p.g = g; return p; };
  const registra = async (emp, ident) => { const p = quien(), r = await p('POST', 'registro', { codigo: 'abc', empresa: emp, n: 'Dueño ' + emp, ident, clave: CLAVE }); assert.equal(r.e, 201, JSON.stringify(r.d)); return p; };
  return { db, quien, registra }; };
const obra = (n = 'Casa') => ({ n, cliente: 'Eva', tel: '7875550111', dir: '', contrato: 1000, ret: 0, ini: '2026-12-01', fin: '', est: 'activa', partidas: [{ id: 'part1', n: 'Losa', pres: 500, av: 0 }], cambios: [], facturas: [{ id: 'fact1', num: 1, f: '2026-12-01', vence: '2026-12-15', d: 'Depósito', m: 300, ret: 0, pagos: [] }], gastos: [{ id: 'gast1', f: '2026-12-02', d: 'Cemento', prov: '', m: 80, par: '' }], horas: [], diario: [] });
const edita = (p, id, x, k = 'obra') => p('POST', 'cambios', { op: 'edita', k, id, p: x }), datos = async p => (await p('GET', 'datos')).d.D;
const capataz = async (a, due, obras, ident = '7875550199') => { const t = (await due('POST', 'invitar', { n: 'Ramón', rol: 'capataz', obras })).d.t, p = a.quien(), r = await p('POST', 'aceptar', { t, ident, clave: CLAVE }); assert.equal(r.e, 200, JSON.stringify(r.d)); return p; };
const base = async () => { const a = nueva(), due = await a.registra('Uno', 'uno@x.pr'); for (const i of ['obra1', 'obra2']) assert.equal((await due('POST', 'cambios', { op: 'crea', k: 'obra', id: i, doc: obra(i) })).e, 200); await edita(due, 'empresa', { l: { gente: { mas: [[{ id: 'gente1', n: 'Luis', of: 'Albañil', tar: 20 }, 0]] } }, c: { carga: [0, 10] } }, 'emp'); return { ...a, due }; };

test('una empresa nunca ve ni toca los datos de otra', async () => {
  const { due, registra } = await base(), otro = await registra('Dos', '787-555-0100'); assert.equal((await datos(otro)).obras.length, 0); assert.equal((await datos(otro)).emp.n, 'Dos');
  assert.equal((await edita(otro, 'obra1', { c: { n: ['obra1', 'X'] } })).e, 404); assert.equal((await otro('POST', 'cambios', { op: 'borra', k: 'obra', id: 'obra1' })).e, 404);
  const f = new Uint8Array(200); f.set([0xff, 0xd8, 0xff]); const id = (await due('POST', 'fotos?obra=obra1', f, { 'content-type': 'image/jpeg' })).d.id; assert.ok(id); assert.equal((await due('GET', 'fotos/' + id)).d.length, 200); assert.equal((await otro('GET', 'fotos/' + id)).e, 404); assert.equal((await otro('POST', 'fotos?obra=obra1', f)).e, 404);
  const yo = (await due('GET', 'usuarios')).d.usuarios[0].id; assert.equal((await otro('POST', 'usuario', { id: yo, n: 'x', rol: 'capataz', activo: false })).e, 404); assert.equal((await otro('POST', 'restablecer', { id: yo })).e, 404); assert.equal((await otro('GET', 'usuarios')).d.usuarios.length, 1);
  assert.equal((await otro('POST', 'invitar', { n: 'x', rol: 'capataz', obras: ['obra1'] })).e, 201); assert.equal((await otro('POST', 'cambios', { op: 'crea', k: 'obra', id: 'obra1', doc: obra('mía') })).e, 200); assert.equal((await datos(due)).obras.find(o => o.id === 'obra1').n, 'obra1');
});
test('el capataz ve solo sus obras y ningún dinero de la empresa', async () => {
  const a = await base(), c = await capataz(a, a.due, ['obra1']); await a.due('POST', 'cambios', { op: 'crea', k: 'cot', id: 'coti1', doc: { n: 'Q', f: '2026-12-01', est: 'borrador', lineas: [] } });
  await edita(a.due, 'obra1', { l: { cambios: { mas: [[{ id: 'camb1', num: 1, f: '2026-12-03', d: 'Nicho', m: 777, costo: 333, dias: 1, est: 'pend' }, 0]] } } });
  const D = await datos(c), t = JSON.stringify(D); assert.deepEqual(D.obras.map(o => o.id), ['obra1']); assert.equal(D.cots.length, 0); assert.equal(D.obras[0].cambios[0].d, 'Nicho');
  for (const x of ['contrato', '"pres"', '"tar"', 'carga', '777', '333', 'Depósito', 'Cemento', 'uno@x.pr', '7875550111']) assert.ok(!t.includes(x), x);
  for (const [m, r] of [['GET', 'usuarios'], ['POST', 'invitar'], ['POST', 'usuario'], ['POST', 'restablecer']]) assert.equal((await c(m, r, m === 'GET' ? undefined : { n: 'x', rol: 'dueno' })).e, 403, r);
});
test('el capataz anota trabajo y no puede cambiar nada más', async () => {
  const a = await base(), c = await capataz(a, a.due, ['obra1']), si = async x => { const r = await edita(c, 'obra1', x); assert.equal(r.e, 200, JSON.stringify(r.d)); }, no = async (x, e = 403) => assert.equal((await edita(c, 'obra1', x)).e, e, JSON.stringify(x));
  await si({ l: { partidas: { c: { part1: { av: [0, 40] } } } } }); await si({ l: { horas: { mas: [[{ id: 'hora1', f: '2026-12-04', p: 'gente1', pn: 'Otro', h: 8, tar: 999, par: 'part1' }, 0]] } } });
  await si({ l: { cambios: { mas: [[{ id: 'camb1', num: 1, f: '2026-12-04', d: 'Puerta', dias: 0, est: 'ok', m: 5000, firma: 'M1 1L2 2' }, 0]] } } }); await si({ l: { gastos: { mas: [[{ id: 'gast2', f: '2026-12-04', d: 'Clavos', m: 9, prov: '', par: '' }, 0]] } } }); await si({ l: { diario: { mas: [[{ id: 'diar1', f: '2026-12-04', clima: 'Sol', gente: 2, d: 'Bien', fotos: [] }, 0]] } } });
  const o = (await datos(a.due)).obras.find(x => x.id === 'obra1'); assert.equal(o.partidas[0].av, 40); assert.deepEqual([o.horas[0].tar, o.horas[0].carga, o.horas[0].pn], [20, 10, 'Luis']); assert.equal(o.cambios[0].est, 'sinp'); assert.equal(o.cambios[0].m, undefined); assert.equal(o.cambios[0].firma, undefined);
  assert.equal((await datos(c)).obras[0].gastos.length, 1);
  await no({ c: { contrato: [1000, 1] } }); await no({ c: { est: ['activa', 'terminada'] } }); await no({ l: { partidas: { c: { part1: { pres: [500, 1] } } } } }); await no({ l: { partidas: { menos: ['part1'] } } }); await no({ l: { facturas: { menos: ['fact1'] } } }); await no({ l: { gastos: { menos: ['gast1'] } } }); await no({ l: { gastos: { c: { gast1: { m: [80, 1] } } } } }); await no({ l: { cambios: { c: { camb1: { m: [null, 5] } } } } }); await no({ l: { horas: { c: { hora1: { h: [8, 20] } } } } });
  await edita(a.due, 'obra1', { l: { cambios: { c: { camb1: { est: ['sinp', 'pend'], m: [null, 200] } } } } }); await no({ l: { cambios: { menos: ['camb1'] } } }); await si({ l: { gastos: { menos: ['gast2'] } } });
  assert.equal((await edita(c, 'obra2', { l: { partidas: { c: { part1: { av: [0, 40] } } } } })).e, 403); for (const op of ['crea', 'borra', 'repone']) assert.equal((await c('POST', 'cambios', { op, k: 'obra', id: 'obra1', doc: obra() })).e, 403); assert.equal((await edita(c, 'empresa', { c: { n: ['Uno', 'x'] } }, 'emp')).e, 403);
  const f = new Uint8Array(200); f.set([0xff, 0xd8, 0xff]); assert.equal((await c('POST', 'fotos?obra=obra2', f)).e, 403); const ajena = (await a.due('POST', 'fotos?obra=obra2', f)).d.id; assert.equal((await c('GET', 'fotos/' + ajena)).e, 404); await no({ l: { diario: { mas: [[{ id: 'diar2', f: '2026-12-04', d: 'x', fotos: [ajena] }, 0]] } } }, 400);
});
test('dos personas a la vez: se suman los cambios y se avisa el choque', async () => {
  const a = await base(), c = await capataz(a, a.due, ['obra1']);
  const r = await Promise.all([edita(a.due, 'obra1', { l: { gastos: { mas: [[{ id: 'gasta', f: '2026-12-05', d: 'A', m: 1 }, 1]] } } }), edita(c, 'obra1', { l: { gastos: { mas: [[{ id: 'gastb', f: '2026-12-05', d: 'B', m: 2 }, 0]] } } }), edita(a.due, 'obra1', { c: { n: ['obra1', 'Nueva'] } })]); assert.deepEqual(r.map(x => x.e), [200, 200, 200]); const o = (await datos(a.due)).obras.find(x => x.id === 'obra1'); assert.equal(o.gastos.length, 3); assert.equal(o.n, 'Nueva');
  assert.equal((await edita(a.due, 'obra1', { c: { n: ['obra1', 'Otra'] } })).e, 409); assert.equal((await edita(a.due, 'obra1', { c: { n: ['obra1', 'Nueva'] } })).e, 200, 'repetir no falla');
  const m = { l: { gastos: { mas: [[{ id: 'gastb', f: '2026-12-05', d: 'B', m: 2 }, 0]] } } }; await edita(a.due, 'obra1', m); assert.equal((await datos(a.due)).obras.find(x => x.id === 'obra1').gastos.length, 3);
  const cam = i => ({ l: { cambios: { mas: [[{ id: i, num: 1, f: '2026-12-05', d: i, m: 5, est: 'pend' }, 0]] } } }); await edita(a.due, 'obra1', cam('camba')); await edita(a.due, 'obra1', cam('cambb')); assert.deepEqual((await datos(a.due)).obras.find(x => x.id === 'obra1').cambios.map(x => x.num).sort(), [1, 2]);
  await a.due('POST', 'cambios', { op: 'borra', k: 'obra', id: 'obra1' }); assert.equal((await datos(c)).obras.length, 0); assert.equal((await edita(c, 'obra1', { l: { partidas: { c: { part1: { av: [0, 5] } } } } })).e, 404); await a.due('POST', 'cambios', { op: 'repone', k: 'obra', id: 'obra1' }); assert.equal((await datos(c)).obras.length, 1);
});
test('rechaza datos malos', async () => {
  const { due } = await base(), mal = async x => assert.equal((await edita(due, 'obra1', x)).e, 400, JSON.stringify(x));
  await mal({ c: { otro: [null, 1] } }); await mal({ c: { l: [null, {}] } }); await mal({ c: { contrato: [1000, '5'] } }); await mal({ c: { n: ['obra1', null] } }); await mal({ l: { gastos: { mas: [[{ id: 'a"><b', f: '2026-12-05', d: 'A', m: 1 }, 1]] } } }); await mal({ l: { gastos: { mas: [[{ id: 'gasta', f: 'x', d: 'A', m: 1 }, 1]] } } }); await mal({ l: { nada: {} } }); await mal(null); await mal({ l: { cambios: { mas: [[{ id: 'cambx', num: 1, f: '2026-12-05', d: 'A', m: 1, est: 'ok', firma: 'M1 1"/><script>' }, 1]] } } });
  assert.equal((await edita(due, 'obra1', JSON.parse('{"c":{"__proto__":[null,1]}}'))).e, 400); assert.equal((await due('POST', 'cambios', { op: 'crea', k: 'obra', id: 'x', doc: obra() })).e, 400); assert.equal((await due('POST', 'fotos?obra=obra1', new TextEncoder().encode('<svg'.repeat(50)))).e, 415);
});
test('entrada, sesiones, invitaciones y contraseñas', async () => {
  const a = await base(), { due, quien } = a; assert.match(due.g.crudo, /HttpOnly; SameSite=Lax; Max-Age=\d+; Secure/); assert.equal((await quien()('GET', 'datos')).e, 401); assert.equal((await quien()('POST', 'registro', { codigo: 'no', empresa: 'x', n: 'x', ident: 'z@x.pr', clave: CLAVE })).e, 403);
  assert.equal((await due('POST', 'salir', {}, { origin: 'https://mala.test' })).e, 403, 'otro sitio');
  const t = (await due('POST', 'invitar', { n: 'Ana', rol: 'oficina' })).d.t, p = quien(); assert.equal((await p('POST', 'enlace', { t })).d.empresa, 'Uno'); assert.equal((await p('POST', 'aceptar', { t, ident: 'uno@x.pr', clave: CLAVE })).e, 409); assert.equal((await p('POST', 'aceptar', { t, ident: '(787) 555-0122', clave: 'corta' })).e, 400); assert.equal((await p('POST', 'aceptar', { t, ident: '(787) 555-0122', clave: CLAVE })).e, 200); assert.equal((await quien()('POST', 'aceptar', { t, ident: 'b@x.pr', clave: CLAVE })).e, 410);
  assert.equal((await p('GET', 'usuarios')).e, 403); assert.equal((await datos(p)).obras.length, 2); const e = quien(); assert.equal((await e('POST', 'entrar', { ident: '1 787 555 0122', clave: CLAVE })).e, 200);
  const us = (await due('GET', 'usuarios')).d.usuarios, ana = us.find(u => u.n === 'Ana'), yo = us.find(u => u.rol === 'dueno'); assert.ok(!JSON.stringify(us).includes('$')); assert.equal((await due('POST', 'usuario', { id: yo.id, n: 'D', rol: 'oficina', activo: true })).e, 400, 'queda un dueño');
  const r = (await due('POST', 'restablecer', { id: ana.id })).d.t, z = quien(); assert.equal((await z('POST', 'aceptar', { t: r, clave: 'otra-clave-larga' })).e, 200); assert.equal((await p('GET', 'datos')).e, 401, 'cierra las demás sesiones'); assert.equal((await quien()('POST', 'entrar', { ident: '7875550122', clave: CLAVE })).e, 401);
  await due('POST', 'usuario', { id: ana.id, n: 'Ana', rol: 'oficina', activo: false }); assert.equal((await z('GET', 'datos')).e, 401); assert.equal((await quien()('POST', 'entrar', { ident: '7875550122', clave: 'otra-clave-larga' })).e, 401);
  const v = (await due('POST', 'invitar', { n: 'Leo', rol: 'capataz', obras: [] })).d.t; reloj += 8 * 864e5; assert.equal((await quien()('POST', 'aceptar', { t: v, ident: 'l@x.pr', clave: CLAVE })).e, 410); assert.equal((await due('GET', 'datos')).e, 200); reloj += 31 * 864e5; assert.equal((await due('GET', 'datos')).e, 401);
  const m = quien(); let u; for (let i = 0; i < 11; i++) u = await m('POST', 'entrar', { ident: 'uno@x.pr', clave: 'mala' }); assert.equal(u.e, 429);
});
test('no reenvía los datos si nada cambió', async () => { const { due } = await base(), r = (await due('GET', 'datos')).d.rev; assert.deepEqual((await due('GET', 'datos?rev=' + r)).d, { igual: true }); await edita(due, 'obra1', { c: { dir: ['', 'Ponce'] } }); assert.ok((await due('GET', 'datos?rev=' + r)).d.D); });
