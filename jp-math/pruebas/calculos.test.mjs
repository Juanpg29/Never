import test from 'node:test';
import assert from 'node:assert/strict';
import { leerNumero, promedioPonderado, notaNecesaria, letra, interesCompuesto, prestamo } from '../fuente/estatico/js/calculos.js';
const cerca = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} ≠ ${b}`);

test('lee números como los escribe una persona', () => {
  for (const [t, n] of [['1,250.50', 1250.5], ['$300', 300], ['5%', 5], [' 85.5 ', 85.5], ['.5', 0.5], ['0', 0], ['1000000', 1e6], ['1,000,000', 1e6]]) assert.equal(leerNumero(t), n, t);
  for (const t of ['', 'abc', '3,5', '1,00', '1.2.3', '$', '%', '5 6', '1e5', '-']) assert.ok(Number.isNaN(leerNumero(t)), t);
});
test('promedio ponderado', () => {
  assert.deepEqual(promedioPonderado([{ nota: 95, peso: 20 }, { nota: 82, peso: 30 }, { nota: 88, peso: 50 }]), { promedio: 87.6, pesoTotal: 100 });
  assert.equal(promedioPonderado([{ nota: 90, peso: 1 }, { nota: 80, peso: 1 }]).promedio, 85);
  assert.equal(promedioPonderado([]), null); assert.equal(promedioPonderado([{ nota: 90, peso: 0 }]), null);
  const f = [{ nota: 80, peso: 60 }], x = notaNecesaria(f, 90); // 80(.6) + x(.4) = 90 → 105
  assert.equal(x, 105); assert.equal(promedioPonderado([...f, { nota: x, peso: 40 }]).promedio, 90);
  assert.equal(notaNecesaria([{ nota: 80, peso: 100 }], 90), null);
});
test('puntuación a letra, incluidos los límites', () => {
  for (const [p, t, l] of [[42, 50, 'B'], [90, 100, 'A'], [89.99, 100, 'B'], [27, 30, 'A'], [7, 10, 'C'], [60, 100, 'D'], [59.9, 100, 'F'], [0, 10, 'F'], [55, 50, 'A']]) assert.equal(letra(p, t).letra, l, `${p}/${t}`);
  assert.equal(letra(89.5, 100, undefined, true).letra, 'A'); assert.equal(letra(89.4, 100, undefined, true).letra, 'B');
  assert.equal(letra(85, 100, [{ letra: 'P', min: 70 }, { letra: 'PS', min: 90 }]).letra, 'P'); // escala desordenada
  assert.equal(letra(50, 100, [{ letra: 'P', min: 70 }]).letra, null);
});
test('interés compuesto contra simulación período a período', () => {
  for (const [P, r, n, t, D] of [[1000, 5, 12, 10, 0], [0, 7, 12, 30, 100], [2500, 3.25, 4, 7, 50], [1000, 0, 12, 2, 10], [500, 100, 1, 3, 20], [1000, 4, 365, 2, 1]]) {
    let s = P; for (let k = 0; k < n * t; k++) s = s * (1 + r / 100 / n) + D;
    const x = interesCompuesto({ principal: P, tasa: r, n, anos: t, aporte: D });
    cerca(x.final, s, Math.max(1e-6, s * 1e-9)); cerca(x.interes, s - P - D * n * t, Math.max(1e-6, s * 1e-9));
  }
  cerca(interesCompuesto({ principal: 1000, tasa: 5, n: 12, anos: 10 }).final, 1647.01, 0.005);
});
test('préstamo contra simulación mes a mes', () => {
  for (const [P, r, m] of [[10000, 6, 36], [250000, 6.5, 360], [1200, 0, 12], [500, 24, 1], [20000, 99, 600]]) {
    const x = prestamo({ principal: P, tasa: r, meses: m }); let s = P, int = 0;
    for (let k = 1; k <= Math.min(m, 24); k++) { const i = s * r / 1200; int += i; s = s + i - x.pago; cerca(s, x.saldo(k), P * 1e-6); }
    cerca(x.saldo(m), 0, 1e-6); cerca(x.saldo(0), P, P * 1e-9); cerca(x.interes, x.total - P);
  }
  cerca(prestamo({ principal: 10000, tasa: 6, meses: 36 }).pago, 304.22, 0.005);
  cerca(prestamo({ principal: 250000, tasa: 6.5, meses: 360 }).pago, 1580.17, 0.005);
});
