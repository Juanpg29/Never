// Cada ejercicio se resuelve aquí por un camino independiente (búsqueda numérica, coordenadas o sustitución)
// y se exige que exactamente una opción sea correcta: la marcada.
import test from 'node:test';
import assert from 'node:assert/strict';
import { EJERCICIOS, TEMAS } from '../fuente/ejercicios.mjs';
import { mat } from '../fuente/estatico/js/mat.js';
import { FIG } from '../fuente/figuras.mjs';

const js = s => s.replace(/~|\$|°|pies|cm²|cm|m³/g, '').replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, '(($1)/($2))').replace(/\\sqrt\{([^{}]*)\}/g, ' Math.sqrt($1)').replace(/\\pi/g, ' (Math.PI)')
  .replace(/\^\{([^}]*)\}/g, '**($1)').replace(/\^(\d+)/g, '**$1').trim().replace(/([\dab-hk-z)])\s+(?=Math)/g, '$1*').replace(/(\d|\)|\bx|\ba|\bb)(?=[xab(])/g, '$1*').replace(/(\*\*\d+|\)|\ba)\s*(?=[ab(])/g, '$1*').replace(/(\d|\))\s*(?=\()/g, '$1*').replace(/Math\.(\w+)\*/g, 'Math.$1');
const val = (s, v = {}) => Function(...Object.keys(v), `return ${js(s)}`)(...Object.values(v));
const eq = (a, b) => Math.abs(a - b) < 1e-7;
const raiz = (f, a = -1000, b = 1000) => { for (let i = 0; i < 200; i++) { const m = (a + b) / 2; if (f(a) * f(m) <= 0) b = m; else a = m; } return (a + b) / 2; };
const num = x => o => eq(val(o), x);
const expr = (f, xs = [1.3, 2.7, -0.6, 5.1]) => o => xs.every(x => eq(val(o, { x }), f(x)));
const sec = (n, a, d) => { let t = a; for (let i = 1; i < n; i++) t += d; return t; };
const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const area = p => Math.abs(p.reduce((s, [x, y], i) => { const [u, w] = p[(i + 1) % p.length]; return s + x * w - u * y; }, 0)) / 2;
const barrido = (f, a, b, n = 200000) => { let s = 0; const h = (b - a) / n; for (let i = 0; i < n; i++) s += f(a + (i + 0.5) * h); return s * h; };
const casi = (x, tol) => o => Math.abs(val(o) - x) < tol;

const V = {
  1: num(raiz(x => 3 * (x - 4) + 5 - 2 * x - 9)),
  2: o => Math.round(1800 + 5 * val(o)) === 2550,
  3: o => { const [, op, n] = /x \\([lg]e) (-?\d+)/.exec(o); return [-50, -4.001, -4, -3.999, 0, 3.9, 4, 4.1, 50].every(x => (7 - 2 * x <= 15) === (op === 'le' ? x <= +n : x >= +n)); },
  4: o => eq(Math.sqrt(2 * val(o) + 7), 5),
  5: num((() => { for (let x = -50; x < 50; x++) for (let y = -50; y < 50; y++) if (x + y === 14 && 3 * x - y === 10) return x * y; })()),
  6: o => eq(5 + val(o) * 6, -7),
  7: o => { const f = x => val(o.replace('y =', ''), { x }); return eq(f(4), 1) && eq((f(1) - f(0)) * 2 / 3, -1); },
  8: expr(x => 2 * x * x + 5 * x - 12),
  9: num((() => { const r = []; for (let x = -100; x <= 100; x++) if (x * x - 3 * x - 28 === 0) r.push(x); return Math.max(...r) - Math.min(...r); })()),
  10: o => [[1.2, 0.7], [-2, 3], [0.5, -1.5]].every(([a, b]) => Math.abs(val(o, { a, b }) / ((3 * a * a * b) ** 3 / (9 * a ** 4 * b)) - 1) < 1e-9),
  11: expr(x => (x * x - 9) / (x * x + 5 * x + 6)),
  12: num((-3) * (-3) + 12 + 1),
  13: o => eq(Math.round(val(o) * 100 * 0.8 * 0.9), 3600),
  14: o => eq(val(o) * 4, 6 * 10),
  15: num(sec(25, 7, 4)),
  16: num((() => { const x = raiz(x => 4 * x + 20 - 180); return Math.max(x, 2 * x, x + 20); })()),
  17: o => eq(Math.hypot(8, val(o)), 17),
  18: o => { const x = val(o); return eq(3 * x + 10 + 2 * x + 20, 180); },
  19: o => eq(val(o) / 10, 9 / 6),
  20: num(14 * Math.sin(Math.PI / 3)),
  21: num(180 - 48 - (180 - 125)),
  22: num(Math.tan(Math.asin(5 / 13))),
  23: num((() => { for (let w = 0; w < 50; w++) if (2 * (w + 2 * w + 3) === 48) return w * (2 * w + 3); })()),
  24: casi(8 * 2 * barrido(x => Math.sqrt(9 - x * x), -3, 3), 1e-3),
  25: num((() => { const p = k => [Math.cos(k * Math.PI / 4), Math.sin(k * Math.PI / 4)]; const [a, b, c] = [p(0), p(1), p(2)]; return Math.acos((dist(a, b) ** 2 + dist(b, c) ** 2 - dist(a, c) ** 2) / (2 * dist(a, b) * dist(b, c))) * 180 / Math.PI; })()),
  26: o => eq(Math.PI * (val(o) / (2 * Math.PI)) ** 2, 36 * Math.PI),
  27: casi(100 - 2 * barrido(x => Math.sqrt(25 - x * x), -5, 5), 1e-3),
  28: casi(area([[0, 0], ...Array.from({ length: 20001 }, (_, k) => [12 * Math.cos(k * Math.PI / 60000), 12 * Math.sin(k * Math.PI / 60000)])]), 1e-3),
  29: num(dist([-1, 2], [5, 10])),
  30: o => { const [x, y] = o.match(/-?\d+/g).map(Number); return (-3 + x) / 2 === 1 && (4 + y) / 2 === -2; },
};

for (const e of EJERCICIOS) test(`ejercicio ${e.id}: solo la opción marcada es correcta`, () => {
  assert.deepEqual(e.o.map(o => !!V[e.id](o)), e.o.map((_, k) => k === e.r));
  assert.equal(new Set(e.o).size, 4);
});

test('estructura: 30 ejercicios, 15 y 15, todo el texto se convierte bien', () => {
  assert.equal(EJERCICIOS.length, 30);
  assert.deepEqual(EJERCICIOS.map(e => e.id), Array.from({ length: 30 }, (_, i) => i + 1));
  const area = a => EJERCICIOS.filter(e => TEMAS.find(t => t.id === e.tema).area === a).length;
  assert.deepEqual([area('Álgebra'), area('Geometría')], [15, 15]);
  for (const e of EJERCICIOS) {
    for (const t of [e.p, ...e.o, ...e.s]) assert.ok(!/[~\\{}]|undefined/.test(mat(t)), t);
    assert.ok(e.s.length >= 3); if (e.fig) assert.ok(FIG[e.fig]);
  }
  for (const k of [0, 1, 2, 3]) assert.ok(EJERCICIOS.filter(e => e.r === k).length >= 5, 'respuestas repartidas');
});

test('las igualdades numéricas escritas en las soluciones son ciertas', () => {
  let n = 0;
  for (const e of EJERCICIOS) for (const s of e.s) for (const [, f] of s.matchAll(/~([^~]+)~/g)) {
    const lados = f.replace(/\\cdot|\\times/g, '*').replace(/\\div/g, '/').replace(/°/g, '').split('=');
    if (lados.length < 2 || lados.some(l => /[a-zA-Z]/.test(l.replace(/\\(frac|sqrt|pi)/g, '')))) continue;
    const v = lados.map(l => val(l)); n++;
    v.forEach(x => assert.ok(eq(x, v[0]), `${e.id}: ${f}`));
  }
  assert.ok(n > 25, `revisadas ${n}`);
});
