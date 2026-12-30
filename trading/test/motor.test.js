import test from 'node:test';
import assert from 'node:assert/strict';
import { serie, simular, unir, validar, senal, lectura, veredicto } from '../public/motor.js';
import { leer } from '../public/ia.js';
import worker, { deKraken } from '../worker.js';

const plano = (n, p = 100) => Array.from({ length: n }, (_, i) => ({ t: i * 60, o: p, h: p + 1, l: p - 1, c: p }));
const de = (cs) => cs.map((c, i) => ({ t: i, o: c, h: c, l: c, c }));
const sube = { compra: [{ a: 'precio', op: 'mayor', b: 100 }], stopATR: 1, objetivoR: 2, riesgoPct: 1 };

test('medias, RSI y máximo previo', () => {
  assert.deepEqual(serie(de([1, 2, 3, 4]), 'sma2'), [null, 1.5, 2.5, 3.5]);
  assert.deepEqual(serie(de([1, 2, 3, 4]), 'ema3'), [null, null, 2, 3]);
  assert.equal(serie(de([1, 2, 3, 4]), 'rsi2')[3], 100);
  assert.equal(serie(de([1, 2, 9, 4]), 'max2')[2], 2); // no se incluye a sí misma
});

test('entra en la apertura siguiente y cobra el objetivo menos costos', () => {
  const v = plano(24);
  v[20] = { ...v[20], c: 100.5 };                          // señal al cierre
  v[21] = { t: 21 * 60, o: 100.5, h: 101, l: 100, c: 100 };  // entra a 100.5
  v[22] = { t: 22 * 60, o: 100, h: 110, l: 99.9, c: 100 };   // toca objetivo
  const r = simular(v, sube, { par: 'EURUSD' });
  assert.equal(r.total, 1);
  assert.equal(r.ops[0].i, 21);
  assert.equal(r.ops[0].entrada, 100.5);
  assert.ok(Math.abs(r.ops[0].r - (2 - 0.00015 / 2)) < 1e-9);
  assert.ok(Math.abs(r.saldo - 10200) < 0.1);
});

test('si toca stop y objetivo en la misma vela, cuenta el stop', () => {
  const v = plano(24);
  v[20] = { ...v[20], c: 100.5 };
  v[21] = { t: 21 * 60, o: 100, h: 120, l: 80, c: 100 };
  assert.ok(simular(v, sube).ops[0].r < -0.99);
});

test('un hueco más allá del stop pierde más de 1R', () => {
  const v = plano(24);
  v[20] = { ...v[20], c: 100.5 };
  v[21] = { t: 21 * 60, o: 100, h: 100.5, l: 99.5, c: 100 };
  v[22] = { t: 22 * 60, o: 90, h: 91, l: 89, c: 90 };
  assert.ok(simular(v, sube).ops[0].r < -4.9);
});

test('no usa el futuro: añadir velas no cambia las operaciones ya cerradas', () => {
  let p = 1.1, s = 7;
  const az = () => (s = (s * 16807) % 2147483647) / 2147483647 - 0.5;
  const v = Array.from({ length: 600 }, (_, i) => { const o = p, c = (p += az() * 0.001); return { t: i * 300, o, c, h: Math.max(o, c) + 0.0002, l: Math.min(o, c) - 0.0002 }; });
  const e = { compra: [{ a: 'ema9', op: 'cruza_arriba', b: 'ema21' }], venta: [{ a: 'ema9', op: 'cruza_abajo', b: 'ema21' }] };
  const corto = simular(v.slice(0, 400), e).ops, largo = simular(v, e).ops;
  assert.ok(corto.length > 5);
  assert.deepEqual(largo.slice(0, corto.length), corto);
  assert.ok(simular(v, e, { desde: v[300].t }).ops.every((o) => o.t >= v[300].t));
  assert.ok(lectura(v, 'EURUSD').soporte < lectura(v, 'EURUSD').resistencia);
  assert.equal(veredicto(simular(v.slice(0, 100), e), v).tono, 'duda');
});

test('rechaza estrategias mal formadas', () => {
  assert.throws(() => validar({ compra: [] }), /condición/);
  assert.throws(() => validar({ compra: [{ a: 'macd', op: 'mayor', b: 1 }] }), /macd/);
  assert.throws(() => validar({ compra: [{ a: 'ema9', op: 'constructor', b: 1 }] }), /comparación/);
  assert.throws(() => validar({ ...sube, riesgoPct: 50 }), /riesgo/);
  assert.equal(validar({ compra: [{ a: 'rsi14', op: 'menor', b: '30' }] }).compra[0].b, 30);
});

test('compra y venta a la vez no es señal', () => {
  const e = validar({ ...sube, compra: [{ a: 'precio', op: 'mayor', b: 1 }], venta: [{ a: 'precio', op: 'mayor', b: 1 }] });
  assert.equal(senal(plano(3), e, 2, {}), 0);
});

test('lee la respuesta de la IA aunque venga adornada o rota', () => {
  assert.equal(leer('```json\n{"respuesta":"Hola","estrategia":null}\n```').respuesta, 'Hola');
  assert.equal(leer({ respuesta: 'Va', estrategia: sube }).estrategia.objetivoR, 2);
  const mala = leer({ respuesta: 'Va', estrategia: { compra: [{ a: 'x', op: 'mayor', b: 1 }] } });
  assert.equal(mala.estrategia, null);
  assert.match(mala.respuesta, /no quedó bien/);
  assert.match(leer('{roto').respuesta, /otra vez/);
  assert.equal(leer({ respuesta: 'Our estrategia busca' }).respuesta, 'Estrategia busca');
  assert.equal(leer({ respuesta: 'Va', estrategia: { ...sube, objetivoR: 0 } }).estrategia.objetivoR, 2);
  assert.match(leer({ respuesta: 'Va', estrategia: { ...sube, objetivoR: 0 } }).respuesta, /objetivo de 2/);
});

test('servidor: velas, límites y origen', async () => {
  assert.deepEqual(deKraken({ error: [], result: { ZEURZUSD: [[1, '1.1', '1.2', '1.0', '1.15', '0', '0', 3]], last: 1 } }), [{ t: 1, o: 1.1, h: 1.2, l: 1, c: 1.15 }]);
  const env = { CLAVE: 'secreta-1', AI: { run: async () => ({ response: '{"respuesta":"ok"}' }) } };
  const pide = (ruta, { headers, ...op } = {}, e = env) => worker.fetch(new Request('https://v.test' + ruta, { ...op, headers }), e);
  const forma = (clave) => ({ method: 'POST', body: new URLSearchParams({ clave }) });
  assert.equal((await pide('/', {}, { ...env, CLAVE: undefined })).status, 503);
  for (const r of ['/', '/app.js', '/memoria.json', '/api/velas?par=EURUSD&tf=5']) assert.equal((await pide(r)).status, 401);
  assert.equal((await pide('/entrar', forma('otra'))).status, 401);
  assert.equal((await pide('/', { headers: { Cookie: `jazon=${'0'.repeat(64)}` } })).status, 401);
  const abre = await pide('/entrar', forma('secreta-1'));
  assert.equal(abre.status, 303);
  const Cookie = abre.headers.get('Set-Cookie').split(';')[0], Origin = 'https://v.test';
  assert.match(await (await pide('/', { headers: { Cookie } })).text(), /app\.js/);
  assert.equal((await pide('/worker.js', { headers: { Cookie } })).status, 404);
  assert.equal((await pide('/api/velas?par=toString&tf=5', { headers: { Cookie } })).status, 400);
  const body = JSON.stringify({ mensajes: [{ role: 'user', content: 'hola' }], contexto: {} });
  assert.equal((await pide('/api/ia', { method: 'POST', body, headers: { Cookie } })).status, 403);
  const bien = await pide('/api/ia', { method: 'POST', body, headers: { Cookie, Origin } });
  assert.equal((await bien.json()).respuesta, 'ok');
  assert.equal((await pide('/api/ia', { method: 'POST', body: '{"mensajes":[{"role":"system","content":"x"}]}', headers: { Cookie, Origin } })).status, 400);
});

test('la vela en vivo reemplaza la actual, abre la siguiente e ignora las viejas', () => {
  const v = plano(3), n = (t, c) => ({ t, o: 1, h: 1, l: 1, c });
  assert.equal(unir(v, n(60, 5)), false);
  unir(v, n(120, 7)); assert.equal(v.length, 3); assert.equal(v[2].c, 7);
  unir(v, n(180, 8)); assert.equal(v.length, 4);
});

test('no opera si el costo se come el stop', () => {
  const v = plano(24).map((x) => ({ ...x, h: 100.0001, l: 99.9999 }));
  v[20] = { ...v[20], c: 100.00005 };
  assert.equal(simular(v, sube).total, 0);
});
