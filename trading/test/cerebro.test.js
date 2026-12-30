import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EXPERTOS, observar, aprender, confianza, nuevo, normal, normalInv, habilidad } from '../public/cerebro.js';
import { PARES } from '../public/motor.js';

let s = 11;
const az = () => (s = (s * 16807) % 2147483647) / 2147483647 - 0.5;
const crear = (n, paso) => { let x = 0; return Array.from({ length: n }, (_, i) => { x = paso(x, i); const c = 100 * Math.exp(x); return { t: i * 3600, o: c, h: c, l: c, c }; }); };
const azar = crear(900, (x) => x + az() * 0.02);

test('ninguna señal cambia al añadir velas futuras', () => {
  const a = observar(azar.slice(0, 600)), b = observar(azar);
  a.S.forEach((x, k) => assert.ok(x.every((y, i) => Math.abs(y - b.S[k][i]) < 1e-9), EXPERTOS[k].id));
  assert.deepEqual([...a.reg], [...b.reg.slice(0, 600)]);
  assert.ok(b.S.every((x) => x.every((y) => Number.isFinite(y) && Math.abs(y) <= 1)));
});

test('aprender por partes da lo mismo que de una vez, y no repite velas', () => {
  const todo = aprender(azar, null, 'BTCUSD').estado;
  const parte = aprender(azar, aprender(azar.slice(0, 700), null, 'BTCUSD').estado, 'BTCUSD').estado;
  assert.deepEqual(parte, todo);
  assert.deepEqual(aprender(azar, todo, 'BTCUSD').estado, todo);
});

test('gana confianza quien acierta: tendencia frente a rebote', () => {
  const w = (v) => confianza(aprender(v, null, 'BTCUSD').estado, 1);
  const i = (id) => EXPERTOS.findIndex((e) => e.id === id);
  const sube = w(crear(900, (x) => x + 0.004 + az() * 0.01));
  assert.ok(sube[i('mom60')] > 3 * sube[i('ou40')]);
  let d = 0; const rebota = w(crear(900, () => (d = d * 0.75 + az() * 0.06)));
  assert.ok(rebota[i('ou40')] > 3 * rebota[i('mom20')]);
});

test('confianza suma 1 y parte igualada, con ventaja para no operar', () => {
  const w = confianza(nuevo(), 0);
  assert.ok(Math.abs(w.reduce((a, b) => a + b) - 1) < 1e-12);
  assert.equal(Math.max(...w), w.at(-1));
});

test('estadística: normal, su inversa y castigo por muchos intentos', () => {
  assert.ok(Math.abs(normal(1.96) - 0.975) < 1e-4);
  assert.ok(Math.abs(normalInv(0.975) - 1.96) < 1e-3);
  const x = Array.from({ length: 500 }, () => az() + 0.03);
  assert.ok(habilidad(x, 252, 50, 0.05).prob < habilidad(x, 252).prob);
});

test('la memoria entrenada tiene la forma que espera el cerebro', () => {
  const m = JSON.parse(readFileSync(new URL('../public/memoria.json', import.meta.url)));
  for (const p in PARES) for (const t of [5, 60, 240, 1440]) {
    const e = m.estados[`${p}-${t}`];
    assert.equal(e.t % (t * 60), 0);
    assert.equal(e.general.length, EXPERTOS.length + 1);
    assert.ok(m.examen[`${p}-${t}`].velas > 1000);
  }
});
