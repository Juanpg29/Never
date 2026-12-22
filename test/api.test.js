import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { abrirBase } from '../server/base.js';
import { crearApp } from '../server/app.js';

const dir = mkdtempSync(join(tmpdir(), 'exp-'));
const base = abrirBase(dir);
const srv = crearApp(base, { codigoInstalacion: 'abc' });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const U = `http://127.0.0.1:${srv.address().port}`;
test.after(() => { srv.close(); srv.closeAllConnections(); base.cerrar(); rmSync(dir, { recursive: true }); });

function cliente() {
  let ck = '';
  return async (metodo, ruta, b) => {
    const r = await fetch(U + ruta, { method: metodo, headers: { cookie: ck, ...(b ? { 'content-type': 'application/json' } : {}) }, body: b && JSON.stringify(b) });
    const g = r.headers.get('set-cookie'); if (g) ck = g.split(';')[0];
    return { c: r.status, d: await r.json() };
  };
}
const clave = 'contrasena-larga-1';
const [ana, luis, rec, nadie] = [cliente(), cliente(), cliente(), cliente()];
let pid; let nota;

test('instalación protegida por código y de un solo uso', async () => {
  const d = { nombre: 'Ana', correo: 'ana@x.pr', clave };
  assert.equal((await nadie('POST', '/api/instalar', { ...d, codigo: 'no' })).c, 403);
  assert.equal((await ana('POST', '/api/instalar', { ...d, codigo: 'abc' })).c, 200);
  assert.equal((await nadie('POST', '/api/instalar', { ...d, codigo: 'abc' })).c, 409);
  for (const [n, rol] of [['luis', 'psicologo'], ['rec', 'recepcion']]) assert.equal((await ana('POST', '/api/usuarios', { nombre: n, correo: `${n}@x.pr`, rol, clave })).c, 200);
  assert.equal((await luis('POST', '/api/entrar', { correo: 'luis@x.pr', clave })).c, 200);
  assert.equal((await rec('POST', '/api/entrar', { correo: 'rec@x.pr', clave })).c, 200);
});
test('expediente, permisos y versiones', async () => {
  pid = (await ana('POST', '/api/pacientes', { nombre: 'Zutana Secreta', motivo: 'motivo clínico', consiente: true })).d.id;
  nota = (await ana('POST', `/api/pacientes/${pid}/notas`, { fecha: '2026-01-05', contenido: 'Tristeza, llanto, no disfruta nada, insomnio.' })).d.id;
  assert.equal((await nadie('GET', `/api/pacientes/${pid}`)).c, 401);
  for (const [m, r, b] of [['GET', `/api/pacientes/${pid}`], ['GET', `/api/pacientes/${pid}/analisis`], ['PUT', `/api/notas/${nota}`, { fecha: '2026-01-05', contenido: 'x' }], ['GET', `/api/notas/${nota}/versiones`], ['POST', `/api/pacientes/${pid}/diagnosticos`, { estado: 'confirmado', codigo: 'F1', nombre: 'x' }]]) assert.equal((await luis(m, r, b)).c, 404, r);
  assert.deepEqual((await luis('GET', '/api/pacientes')).d, []);
  const v = (await rec('GET', `/api/pacientes/${pid}`)).d;
  assert.equal(v.nombre, 'Zutana Secreta');
  for (const k of ['motivo', 'notas', 'diagnosticos', 'consiente', 'fe']) assert.ok(!(k in v), k);
  for (const r of [`/api/pacientes/${pid}/analisis`, `/api/notas/${nota}/versiones`, '/api/aprendizaje', '/api/cerebro', '/api/usuarios', '/api/auditoria']) assert.equal((await rec('GET', r)).c, 403, r);
  // recepción edita contacto sin tocar lo clínico
  assert.equal((await rec('PUT', `/api/pacientes/${pid}`, { nombre: 'Zutana Secreta', telefono: '787-555-0100', motivo: 'borrado', consiente: false })).c, 200);
  const p = (await ana('GET', `/api/pacientes/${pid}`)).d;
  assert.equal(p.motivo, 'motivo clínico'); assert.equal(p.consiente, true); assert.equal(p.telefono, '787-555-0100');
  await ana('PUT', `/api/notas/${nota}`, { fecha: '2026-01-05', contenido: 'Tristeza, llanto, no disfruta nada, insomnio. Corregida.' });
  assert.match((await ana('GET', `/api/notas/${nota}/versiones`)).d[0].contenido, /insomnio\.$/);
});
test('sugerir, confirmar, retirar y consentimiento', async () => {
  const an = async () => (await ana('GET', `/api/pacientes/${pid}/analisis`)).d;
  const s = (await an()).sugerencias[0];
  assert.equal(s.codigo, 'F32.9');
  const dx = (await ana('POST', `/api/pacientes/${pid}/diagnosticos`, { ...s, estado: 'confirmado', sugerido: true })).d.id;
  assert.ok(!(await an()).sugerencias.some((x) => x.codigo === 'F32.9'));
  assert.equal((await ana('GET', '/api/aprendizaje')).d.casos, 1);
  await ana('POST', `/api/diagnosticos/${dx}/retirar`, {});
  assert.equal((await ana('GET', '/api/aprendizaje')).d.casos, 0);
  await ana('PUT', `/api/pacientes/${pid}`, { nombre: 'Zutana Secreta', consiente: false });
  assert.deepEqual(await an(), { consiente: false, riesgos: [], sugerencias: [] });
});
test('agenda: choques, series y estados', async () => {
  const c = (x) => ana('POST', '/api/citas', { paciente: pid, inicio: '2027-03-01T10:00', duracion: 50, ...x });
  assert.equal((await c({ repetir: 3 })).d.creadas, 3);
  assert.equal((await c({ inicio: '2027-03-01T10:30' })).c, 409);
  assert.equal((await c({ inicio: '2027-03-01T10:50' })).c, 200);
  assert.equal((await c({ inicio: '2027-02-22T10:00', repetir: 2 })).c, 409);
  const lista = async (q) => (await q('GET', '/api/citas?desde=2027-02-20&hasta=2027-03-20')).d;
  const l = await lista(ana);
  assert.equal(l.length, 4, 'una serie con choque no deja citas a medias');
  assert.equal((await lista(rec)).length, 4); assert.equal((await lista(luis)).length, 0);
  assert.equal((await luis('PUT', `/api/citas/${l[0].id}`, { estado: 'cancelada' })).c, 404);
  assert.equal((await ana('PUT', `/api/citas/${l[0].id}`, { estado: 'cancelada' })).c, 200);
  assert.equal((await c({})).c, 200, 'cancelar libera el espacio');
  assert.equal((await ana('PUT', `/api/citas/${l[0].id}`, { estado: 'programada' })).c, 409);
  assert.equal((await c({ inicio: '2027-02-30T10:00' })).c, 400);
});
test('nada clínico ni personal queda legible en disco', () => {
  const crudo = ['expedientes.db', 'expedientes.db-wal'].map((f) => { try { return readFileSync(join(dir, f)).toString('latin1'); } catch { return ''; } }).join('');
  assert.ok(crudo.includes('ana@x.pr'));
  for (const t of ['Zutana', 'Tristeza', 'motivo cl', 'F32.9', '555-0100']) assert.ok(!crudo.includes(t), t);
});
test('auditoría inalterable, desactivar corta la sesión, límite de intentos, CSRF', async () => {
  assert.ok((await ana('GET', '/api/auditoria')).d.some((x) => x.accion === 'ver paciente'));
  assert.throws(() => base.ejecutar('DELETE FROM auditoria'));
  const l = (await ana('GET', '/api/usuarios')).d.find((x) => x.nombre === 'luis');
  await ana('PUT', `/api/usuarios/${l.id}`, { activo: false });
  assert.equal((await luis('GET', '/api/pacientes')).c, 401);
  const r = await fetch(`${U}/api/entrar`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: '{}' });
  assert.equal(r.status, 415);
  let ult; for (let i = 0; i < 9; i++) ult = await nadie('POST', '/api/entrar', { correo: 'ana@x.pr', clave: 'mala' });
  assert.equal(ult.c, 429);
  assert.equal((await fetch(`${U}/../server/app.js`)).status, 404);
});
