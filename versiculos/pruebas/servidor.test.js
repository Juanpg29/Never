import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { crearServidor } from '../servidor.js';

// Servicio simulado: 3 versículos por capítulo.
const servicio = (biblias, lento = {}, cache = 'no-store') => async (url, { headers }) => {
  const r = (s, d) => new Response(JSON.stringify(d), { status: s, headers: { 'cache-control': cache } });
  if ((headers['X-YVP-App-Key'] || headers['api-key']) !== 'clave-buena') return r(401, {});
  const m = /\/bibles\/149\/(?:passages|verses)\/(\w+)\.(\d+)\.(\d+)\?/.exec(url);
  if (url.endsWith('/bibles/149')) return r(200, url.includes('youversion') ? { copyright: 'Crédito oficial' } : { data: { copyright: 'Crédito oficial' } });
  if (!m) return r(200, { data: biblias });
  if (lento[m[1]]) await new Promise(f => setTimeout(f, lento[m[1]]));
  if (Number(m[3]) > 3) return r(404, {});
  const content = `  ${m[1]} ${m[2]} ${m[3]}\n ${'x'.repeat(200)}`;
  return r(200, url.includes('youversion') ? { content } : { data: { content } });
};
const RV = [{ id: 128, abbreviation: 'NVI' }, { id: 149, abbreviation: 'RVR1960', title: 'Biblia Reina Valera 1960' }];

async function arrancar(t, buscar) {
  const datos = fs.mkdtempSync(path.join(os.tmpdir(), 'versos-'));
  const { servidor, pin } = crearServidor({ datos, buscar });
  await new Promise(f => servidor.listen(0, '127.0.0.1', f));
  const base = `http://127.0.0.1:${servidor.address().port}`;
  t.after(() => { servidor.closeAllConnections(); servidor.close(); fs.rmSync(datos, { recursive: true }); });
  const post = async (ruta, dato) => (await fetch(base + '/api/' + ruta, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(dato) })).json();
  return { base, post, pin, datos, decir: texto => post('decir', { texto }), puerto: servidor.address().port };
}

for (const s of ['youversion', 'apibible']) test(`${s}: conecta, muestra, avanza y limpia`, async t => {
  const { post, decir, datos, base } = await arrancar(t, servicio(RV));
  assert.deepEqual(await post('ajustes', { servicio: s, clave: 'clave-buena' }), { hecho: true });
  assert.equal(JSON.parse(fs.readFileSync(path.join(datos, 'ajustes.json'))).biblia, '149');
  assert.ok(!(await (await fetch(base + '/api/info')).text()).includes('clave-buena'));
  let r = await decir('Juan 3:1-3');
  assert.equal(r.estado.referencia, 'Juan 3:1');
  assert.match(r.estado.versos[0].texto, /^JHN 3 1 x+$/);
  assert.equal(r.estado.paginas, 3);
  assert.equal(r.estado.credito, 'Crédito oficial');
  for (const ref of ['Juan 3:2', 'Juan 3:3', 'Juan 4:1']) assert.equal((await decir('siguiente')).estado.referencia, ref);
  assert.match((await decir('anterior')).aviso, /primer versículo/);
  assert.equal((await decir('versículo 2')).estado.referencia, 'Juan 4:2');
  assert.match((await decir('Juan 3:99')).aviso, /No existe Juan 3:99/);
  assert.deepEqual((await decir('limpiar')).estado, { visible: false });
});

test('rechaza una clave mala y una cuenta sin RV1960', async t => {
  const { post } = await arrancar(t, servicio([RV[0]]));
  assert.match((await post('ajustes', { servicio: 'youversion', clave: 'clave-mala' })).aviso, /no aceptó/);
  assert.match((await post('ajustes', { servicio: 'youversion', clave: 'clave-buena' })).aviso, /no tiene Reina-Valera 1960/);
});

test('si llegan dos citas, gana la última aunque la primera tarde más', async t => {
  const { post, decir, base } = await arrancar(t, servicio(RV, { GEN: 150 }));
  await post('ajustes', { servicio: 'youversion', clave: 'clave-buena' });
  const lenta = decir('Génesis 2:1');
  await new Promise(f => setTimeout(f, 30));
  await decir('Juan 1:1');
  assert.equal((await lenta).hecho, false);
  const lector = (await fetch(base + '/api/pantalla')).body.getReader();
  assert.match(new TextDecoder().decode((await lector.read()).value), /Juan 1:1/);
  await lector.cancel();
});

test('sin clave: guardados y pruebas salen propios; el resto, en Bible.com', async t => {
  const { post, decir, datos } = await arrancar(t, () => assert.fail('no debe salir a internet'));
  assert.match((await decir('Juan 3:16')).estado.versos[0].texto, /^Porque de tal manera/);
  assert.equal((await decir('Romanos 8:28-29')).estado.externo, 'https://www.bible.com/es/bible/149/ROM.8.28-29.RVR1960');
  assert.equal((await decir('siguiente')).estado.referencia, 'Romanos 8:30');
  assert.equal((await post('guardar', { cita: 'Romanos 8:28-29', texto: '28 Texto uno, 7 veces.\n29Texto dos.' })).total, 2);
  assert.deepEqual((await decir('Romanos 8:28-29')).estado.versos, [{ n: 28, texto: 'Texto uno, 7 veces.' }, { n: 29, texto: 'Texto dos.' }]);
  assert.equal(JSON.parse(fs.readFileSync(path.join(datos, 'versiculos.json')))['ROM.8.29'], 'Texto dos.');
  assert.match((await post('guardar', { cita: 'Romanos 9:1-2', texto: 'sin números' })).aviso, /número delante/);
  assert.match((await post('guardar', { cita: 'Romanos 9', texto: 'x' })).aviso, /con versículo/);
});

test('otro equipo necesita el PIN y no puede cambiar ajustes', async t => {
  const { puerto, pin } = await arrancar(t, servicio(RV));
  const como = (ruta, cabeceras = {}) => new Promise((ok, mal) => {
    const q = http.request({ port: puerto, host: '127.0.0.1', path: ruta, method: 'POST', headers: { host: '192.168.1.5', 'content-type': 'application/json', ...cabeceras } }, r => { r.resume(); ok(r.statusCode); });
    q.on('error', mal); q.end('{"texto":"Juan 3:16"}');
  });
  assert.equal(await como('/api/decir'), 401);
  assert.equal(await como('/api/decir', { 'x-pin': pin }), 200);
  assert.equal(await como('/api/ajustes', { 'x-pin': pin }), 403);
  for (let i = 0; i < 5; i++) await como('/api/decir', { 'x-pin': '0' });
  assert.equal(await como('/api/decir', { 'x-pin': pin }), 401);
});

test('solo reutiliza el texto si el servicio lo permite', async t => {
  for (const [cache, veces] of [['no-store', 2], ['public, max-age=60', 1]]) {
    let n = 0;
    const s = servicio(RV, {}, cache);
    const { post, decir } = await arrancar(t, (u, o) => { if (u.includes('JHN.1.1')) n++; return s(u, o); });
    await post('ajustes', { servicio: 'youversion', clave: 'clave-buena' });
    await decir('Juan 1:1'); await decir('Juan 1:1');
    assert.equal(n, veces, cache);
  }
});
