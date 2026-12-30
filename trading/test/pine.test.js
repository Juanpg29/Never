import test from 'node:test';
import assert from 'node:assert/strict';
import { aPine, enlace } from '../public/pine.js';

const e = { nombre: 'Mi "idea"\n)', compra: [{ a: 'precio', op: 'cruza_arriba', b: 'max20' }, { a: 'rsi14', op: 'mayor', b: 50 }], venta: [], stopATR: 1.5, objetivoR: 2, riesgoPct: 1 };

test('traduce reglas, máximo previo y costos', () => {
  const p = aPine(e, 'EURUSD');
  assert.match(p, /^\/\/@version=6\n/);
  assert.match(p, /v_max20 = ta\.highest\(high, 20\)\[1\]/);
  assert.match(p, /compra1 = ta\.crossover\(close, v_max20\)/);
  assert.match(p, /compra = compra1 and compra2\nventa = false/);
  assert.match(p, /commission_value = 0\.000075\)/);
  assert.match(aPine(e, 'BTCUSD'), /commission\.percent, commission_value = 0\.05\)/);
  assert.doesNotMatch(p, /undefined|NaN|null/);
});
test('el nombre no puede romper el código', () => {
  const l = aPine(e, 'EURUSD').split('\n').find((x) => x.startsWith('strategy('));
  assert.equal(l.match(/"/g).length, 2);
});
test('abre el mismo mercado y marco', () => assert.match(enlace('BTCUSD', 5), /KRAKEN%3ABTCUSD&interval=5$/));
