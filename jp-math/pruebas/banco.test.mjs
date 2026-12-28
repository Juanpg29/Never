// Verifica el banco COMPLETO, incluidos los ejercicios que se publicarán en el futuro.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TIPOS, TEMAS_BANCO, CAPACIDAD, BASE, INICIO, ejercicio, disponibles, total } from '../fuente/estatico/js/banco.js';
import { mat } from '../fuente/estatico/js/mat.js';
import { evaluar } from './evaluar.mjs';
import { plano, menciona, motivoBloqueo } from '../servidor/guardia.js';

const eq = (a, b) => Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(a), Math.abs(b));
const cuerpo = o => o.replace(/~/g, '').replace(/°|cm[²³]?|m²|pies|%|^\$/g, '').trim();
const V = o => evaluar(cuerpo(o));
const P = o => cuerpo(o).match(/-?\d+(\.\d+)?/g).map(Number);
const bis = (f, a = -1e4, b = 1e4) => { for (let i = 0; i < 200; i++) { const c = (a + b) / 2; if (f(a) * f(c) <= 0) b = c; else a = c; } return (a + b) / 2; };
const ig = f => o => [0.3, 1.7, -2.2].every(x => [0.6, 1.9].every(y => eq(evaluar(cuerpo(o), { x, y, n: x, }), f(x, y))));
const lados = (e, i = 0) => /~([^~]*)=([^~]*)~/.exec(e.p.split('Si ').pop().split('¿')[0].replace(/^/, '')) ;
const dist = (a, b, c, d) => Math.hypot(a - c, b - d);
// Área por integración numérica de tiras (independiente de πr²).
const PI_NUM = (() => { let s = 0; const n = 20000; for (let i = 0; i < n; i++) s += Math.sqrt(1 - ((i + 0.5) / n) ** 2); return 4 * s / n; })();
const pi = (x, t = 1e-5) => o => Math.abs(V(o) - x * PI_NUM) < t * Math.abs(V(o));

/* Un verificador por tipo, escrito aparte del generador. Recibe parámetros y devuelve prueba(opción). */
const K = {
  A01: (a, b, x, e) => o => sirve(e, { x: V(o) }), A02: (...z) => o => sirve(z.at(-1), { x: V(o) }), A03: (...z) => o => sirve(z.at(-1), { x: V(o) }), A04: (...z) => o => sirve(z.at(-1), { x: V(o) }), A07: (...z) => o => sirve(z.at(-1), { x: V(o) }),
  A05: (a, b, v, le) => o => { const [, op, n] = /x \\(le|ge) (-?\d+)/.exec(o); for (let x = -60; x <= 60; x += 0.5) if ((le ? a * x + b <= a * v + b : a * x + b >= a * v + b) !== (op === 'le' ? x <= +n : x >= +n)) return false; return true; },
  A06: (a, b, mayor) => o => { const s = []; for (let x = -100; x <= 100; x++) if (Math.abs(x - a) === b) s.push(x); return s.length === 2 && V(o) === (mayor ? Math.max(...s) : Math.min(...s)); },
  A08: (k, f, u, n) => o => { let t = f, c = 0; while (t < f + u * n) { t += u; c++; } return V(o) === c; },
  B01: (k, x, y, d, e) => o => { const [a, b, c, g] = P(e.p); return eq(b + V(o) * (c - a), g); }, B02: (a, b, x, y, e) => o => { const [p, q, r, s] = P(e.p); return eq(q + V(o) * (r - p), s); },
  B03: (a, x, y) => o => { for (let X = -30; X <= 30; X++) for (let Y = -30; Y <= 30; Y++) if (X + Y === x + y && a * X - Y === a * x - y) return V(o) === X; },
  B04: (a, b, d, g, x, y) => o => { const c = a * x + b * y, f = d * x + g * y; for (let X = -20; X <= 20; X++) for (let Y = -20; Y <= 20; Y++) if (a * X + b * Y === c && d * X + g * Y === f) return V(o) === X + Y; },
  B05: (k, x, b) => o => { let X = x, Y = k * x + b; while (X) { Y -= Math.sign(X) * k; X -= Math.sign(X); } return V(o) === Y; },
  B06: (a, b) => o => eq(V(o) * (a / b), -1), B07: (a, b, x, y) => o => { for (let n = 0; n <= x + y; n++) if (a * n + b * (x + y - n) === a * x + b * y) return V(o) === n; },
  C01: (a, b, c) => o => [1.3, 0.8].every(v => eq(evaluar(cuerpo(o), { x: v, y: v, n: v }), v ** a * v ** b / v ** c)),
  C02: (a, b) => ig(x => (x + a) * (x + b)), C03: (a, b, k, e) => o => { const s = []; const [, l] = /~(.*) = 0~/.exec(e.p); for (let x = -20; x <= 20; x++) if (eq(evaluar(l, { x }), 0)) s.push(x); return s.length === 2 && V(o) === (k ? s[1] : s[0]); },
  C04: (a, b, c, e) => ig(x => evaluar(/~(.*)~/.exec(e.p)[1], { x })), C05: (a, p, q, n) => ig((x, y) => { let r = 1; for (let i = 0; i < n; i++) r *= a * x ** p * y ** q; return r; }),
  C06: (a, b, c) => o => { const D = V(o); // (2ax + b)² = D cuando ax² + bx + c = 0; equivale a D = (2a·x+b)² − 4a·f(x) para todo x
    return [0, 1.5, -2].every(x => eq((2 * a * x + b) ** 2 - 4 * a * (a * x * x + b * x + c), D)); },
  C07: (a, b, c, d, g, f) => ig(x => (a * x * x + b * x + c) - (d * x * x + g * x + f)),
  D01: (a, b, c, k) => o => V(o) === (a * k + b) * k + c, D02: (a, b, c, d, k, e) => o => { const f = [...e.p.matchAll(/[fg]\(x\) = ([^~]*)~/g)].map(m => m[1]); return V(o) === evaluar(f[0], { x: evaluar(f[1], { x: k }) }); },
  D03: (a, d, n) => o => { let t = a; for (let i = 1; i < n; i++) t += d; return V(o) === t; }, D04: (a, q, n) => o => { let t = a; for (let i = 1; i < n; i++) t *= q; return V(o) === t; },
  D05: (p, n) => o => V(o) * 100 === p * n, D06: (d, p, e) => o => { const f = Number(/\$([\d.]+),/.exec(e.p)[1]); return Math.abs(V(o) - V(o) * d / 100 - f) < 1e-9; },
  D07: (p, a, k, e) => o => { const [x, y] = /de (\d+) a ([\d]+)/.exec(e.p).slice(1).map(Number); return eq(k ? x * (1 + V(o) / 100) : x * (1 - V(o) / 100), y); },
  D08: (k, a, u, c) => o => V(o) * a === a * u * c, D09: (k, a, d, c) => o => V(o) * c === a * d, D10: (a, b, c, q) => o => (a + b + c + V(o)) / 4 === q,
  E01: (a, b) => o => a + b + V(o) === 180, E02: (a, b) => o => { const x = bis(x => 3 * x + a + b - 180); return eq(V(o), Math.max(x, x + a, x + b)); },
  E03: (a, b, c, q) => o => q === 0 ? V(o) ** 2 === a * a + b * b : q === 1 ? V(o) ** 2 + a * a === c * c : V(o) ** 2 + b * b === c * c,
  E04: (a, b, c, d) => o => a * V(o) + b + c * V(o) + d === 180, E05: (a, b, p, q, e) => o => { const [x, y, , z] = e.p.match(/\d+/g).map(Number); return eq(V(o) / y, z / x); },
  E06: (k, q) => o => eq(V(o), q === 0 ? 2 * k * Math.sin(Math.PI / 3) : q === 1 ? k * Math.tan(Math.PI / 3) : dist(0, 0, k, k)), E07: (a, b) => o => { const ady = 180 - (a + b); return V(o) === 180 - ady - a; },
  F01: (a, b) => o => { for (let w = 1; w < 100; w++) if (2 * a + 2 * w === 2 * (a + b)) return V(o) === a * w; }, F02: (b, h) => o => { const c = b / 3; return eq(V(o), Math.abs((b - 0) * h - 0 * c) / 2); },
  F03: (a, b, h) => o => V(o) * a * b === a * b * h, F04: (r, h) => pi(r * r * h), F05: (a, b, h) => o => eq(V(o), b * h + (a - b) * h / 2), F06: (a, b, c, d) => o => eq(V(o), (a - c) * b + c * (b - d)),
  G01: (r, q) => pi(q === 1 ? r * r : 2 * r), G02: (a, r) => pi(r * r * a / 360), G03: (a, r) => pi(r * a / 180), G04: (R, q) => pi((R - q) * (R + q)),
  H01: (x, y, dx, dy) => o => eq(V(o), dist(x, y, x + dx, y + dy)), H02: (a, b, c, d) => o => { const [x, y] = P(o); return x - a === c - x && y - b === d - y; },
  H03: (a, b, x, y) => o => { const [c, d] = P(o); return (a + c) / 2 === x && (b + d) / 2 === y; }, H04: (a, b, h, k, q) => o => { const [x, y] = P(o); return q ? x - h === -a && y - k === b : x - h === a && y - k === -b; },
};
/** Sustituye en la ecuación del enunciado. */
function sirve(e, env) { const m = e.p.match(/~[^~]*=[^~]*~/)[0].replace(/~/g, '').split('='); return eq(evaluar(m[0], env), evaluar(m[1], env)); }

const vistos = new Map(); let pasosRevisados = 0, todos = 0; const letras = [0, 0, 0, 0];

for (const t of TIPOS) test(`${t.id} ${t.n}: todos correctos`, () => {
  let n = 0;
  for (let k = 1; k <= CAPACIDAD; k++) {
    const e = ejercicio(`${t.id}-${k}`); if (!e) break; n++; todos++;
    const id = `${e.id}: ${e.p} | ${e.o.join(' ; ')} | r=${e.r}`;
    assert.equal(new Set(e.o).size, 4, 'opciones repetidas ' + id);
    const pr = K[t.id](...e.params, e);
    assert.deepEqual(e.o.map(o => !!pr(o)), e.o.map((_, j) => j === e.r), id);
    assert.ok(!vistos.has(e.p), `repetido ${id} y ${vistos.get(e.p)}`); vistos.set(e.p, e.id); letras[e.r]++;
    for (const x of [e.p, ...e.o, ...e.s]) assert.ok(!/[~\\{}]|undefined|NaN|Infinity|\+ -|- -|e-\d/.test(mat(x).replace(/<[^>]*>/g, '')), 'texto ' + id + ' :: ' + x);
    assert.ok(menciona(e.s.at(-1), e.o[e.r]) || e.s.at(-1).includes(cuerpo(e.o[e.r])), 'el último paso da la respuesta ' + id + e.s.at(-1));
    // Cada igualdad escrita en la solución debe cumplirse con los valores del ejercicio.
    for (const s of e.s) for (const [, f] of s.matchAll(/~([^~]+)~/g)) {
      if (!f.includes('=') || /:|\\le|\\ge/.test(f)) continue;
      const v = f.split('=').map(l => evaluar(l, e.env)); if (v.some(Number.isNaN)) continue;
      pasosRevisados++; for (const x of v) assert.ok(eq(x, v[0]), `paso falso en ${id}: ${f}`);
    }
    assert.equal(e.pistas.length, 3);
    if (k <= 60 || k % 10 === 0) { // el tutor: pistas limpias y respuesta bloqueada
      for (const h of e.pistas) { assert.equal(h.split('?').length, 2, h); assert.ok(!/\d/.test(h), h); // sin cifras no puede revelar el resultado; «dos» y «por ciento» son palabras de la pista
        const m = motivoBloqueo(h, { ej: e, actual: 'ayuda' }); assert.ok(m === null || m === 'respuesta' && ['0', '2', '100'].includes(plano(e.o[e.r]).replace(/^\$|\.00$|°$/g, '')), `${id}: ${m} ${h}`); }
      const R = plano(e.o[e.r]);
      for (const s of [`La respuesta es ${R}. ¿Lo ves?`, `Te da ${R}, ¿verdad?`, `Es la opción ${'ABCD'[e.r]}. ¿Sí?`]) assert.ok(motivoBloqueo(s, { ej: e, actual: 'no sé' }), `${id}: ${s}`);
    }
  }
  assert.ok(n >= BASE, `${t.id} solo tiene ${n}`);
});

test('tamaño, crecimiento y estabilidad del banco', () => {
  const d = n => new Date(Date.parse(INICIO) + n * 864e5 + 1000);
  assert.ok(total(d(0)) > 10000, String(total(d(0))));
  assert.ok(total(d(1)) > total(d(0))); assert.ok(total(d(30)) >= total(d(0)) + 1500); assert.equal(total(d(-5)), total(d(0)));
  assert.ok(disponibles(TIPOS[0], d(1e5)) <= CAPACIDAD);
  for (const id of ['A01-0', 'A01-01', 'Z01-1', 'A01-9999', 'x', 'A01-1001']) assert.equal(ejercicio(id), null);
  assert.equal(new Set(TIPOS.map(t => t.id)).size, TIPOS.length); for (const t of TIPOS) assert.ok(TEMAS_BANCO.some(x => x.id === t.tema));
  for (const l of letras) assert.ok(l > todos * 0.2, 'respuestas repartidas ' + letras);
  console.log(`# ${TIPOS.length} tipos; ${total(d(0))} el primer día, ${total(d(30))} a los 30 días; ${todos} verificados; ${pasosRevisados} igualdades de solución comprobadas`);
});
