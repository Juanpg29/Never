import test from 'node:test'; import as from 'node:assert/strict';
import { lee, escribe, PIE } from '../unidades.js'; import * as G from '../geometria.js'; import { Modelo, vacio, transforma } from '../modelo.js'; import * as D from '../derivado.js';
const cerca = (a, b, t = 1e-6) => as.ok(Math.abs(a - b) <= t, `${a} ≠ ${b}`);
export const cuarto = (M, x, y, w, h, e = 150, k = {}) => { const o = e / 2, P = [[x - o, y - o], [x + w + o, y - o], [x + w + o, y + h + o], [x - o, y + h + o]]; return P.map((a, i) => M.pon({ t: 'muro', a, b: P[(i + 1) % 4], e, ...k }).id); };
const nuevo = f => { const M = new Modelo(vacio()); M.cambia('x', () => f(M)); return M; };

test('medidas escritas', () => { for (const [t, u, v] of [[`15'6"`, 'pi', 4724.4], [`15' 6 1/2"`, 'pi', 4737.1], ['15 6', 'pi', 4724.4], ['15 pies 6 pulgadas', 'pi', 4724.4], ['3/4"', 'pi', 19.05], ['4.72 m', 'pi', 4720], ['472cm', 'in', 4720], [`3'+6"`, 'pi', 1066.8], [`-2'`, 'pi', -609.6], ['1 1/2', 'in', 38.1], ['4,72 m', 'm', 4720]]) cerca(lee(t, u), v); as.ok(Number.isNaN(lee('hola'))); as.ok(Number.isNaN(lee(''))); as.equal(escribe(4724.4), `15'-6"`); as.equal(escribe(4737.1), `15'-6 1/2"`); as.equal(escribe(0), `0'-0"`); as.equal(escribe(304.79), `1'-0"`); });
test('12 × 10 pies pasa de 120 a 140 al mover una pared 2 pies', () => {
  let ids; const M = nuevo(M => { ids = cuarto(M, 0, 0, 12 * PIE, 10 * PIE); M.pon({ t: 'hueco', muro: ids[0], s: 2000, k: 'puerta' }); }); const a = () => D.espacios(M, 'n1')[0].area / PIE / PIE; cerca(a(), 120);
  M.cambia('mover', () => D.mueve(M, [ids[1]], 2 * PIE, 0)); cerca(a(), 144 - 0 - 4, 1e-6); cerca(D.espacios(M, 'n1')[0].per / PIE, 48); M.deshace(); cerca(a(), 120); M.rehace(); cerca(a(), 140);
  const h = M.en('n1', 'hueco')[0], x0 = D.hueco(M, h).p[0]; M.cambia('m', () => D.mueve(M, [ids[3]], -500, 0)); cerca(D.hueco(M, M.de(h.id)).p[0], x0);
});
test('uniones en inglete y en T cubren sin solaparse', () => {
  let ids, t; const M = nuevo(M => { ids = cuarto(M, 0, 0, 4000, 3000, 200); t = M.pon({ t: 'muro', a: [2000, -100], b: [2000, 3100], e: 100 }).id; }); const m = M.en('n1', 'muro'), U = D.uniones(m), P = m.map(x => D.poliMuro(x, U)), s = P.reduce((q, g) => q + Math.abs(G.areaP(g)), 0), u = G.une(P); as.equal(u.length, 1); cerca(s, 4400 * 3400 - 4000 * 3000 + 100 * 3000, 1); as.equal(D.espacios(M, 'n1').length, 2); cerca(D.espacios(M, 'n1').reduce((q, r) => q + r.area, 0), 3900 * 3000, 1);
  M.cambia('m', () => D.mueve(M, [t], 500, 0)); as.equal(D.espacios(M, 'n1').length, 2); M.cambia('m', () => D.mueve(M, [ids[2]], 0, 1000)); cerca(D.espacios(M, 'n1').reduce((q, r) => q + r.area, 0), 3900 * 4000, 1);
});
test('muro curvo cierra un cuarto', () => { const M = nuevo(M => { M.pon({ t: 'muro', a: [0, 0], b: [4000, 0], e: 150 }); M.pon({ t: 'muro', a: [4000, 0], b: [0, 0], e: 150, f: -2000 }); }); const e = D.espacios(M, 'n1'); as.equal(e.length, 1); cerca(e[0].area, Math.PI * 1925 ** 2 / 2, 3e5); });
test('huecos reales: el macizo pierde justo el área de la puerta', () => { const M = nuevo(M => { const m = M.pon({ t: 'muro', a: [0, 0], b: [5000, 0], h: 2500 }); M.pon({ t: 'hueco', muro: m.id, s: 1500, w: 900, h: 2100 }); M.pon({ t: 'hueco', muro: m.id, s: 3500, w: 1200, h: 1000, z: 1000, k: 'ventana' }); }); const m = M.en('n1', 'muro')[0], r = D.tramosMuro(m, M.en('n1', 'hueco'), 2500).r; cerca(r.reduce((s, q) => s + q.l.reduce((k, [a, b]) => k + (b - a) * (q.s1 - q.s0), 0), 0), 5000 * 2500 - 900 * 2100 - 1200 * 1000, 1); });
test('patio interior se descuenta', () => { const M = nuevo(M => { cuarto(M, 0, 0, 10000, 8000, 200); cuarto(M, 4000, 3000, 2000, 2000, 200); }); const e = D.espacios(M, 'n1').sort((a, b) => b.area - a.area); as.equal(e.length, 2); cerca(e[0].area, 8e7 - 2400 * 2400, 1); });
test('techos: cuatro aguas, dos aguas y planta en L', () => {
  const T = { t: 'techo', pts: [[0, 0], [10000, 0], [10000, 6000], [0, 6000]], pend: 30, alero: 0, k: 'cuatro', dir: 0 }, A = q => q.flatMap(p => p.caras).reduce((s, f) => s + Math.abs(G.areaP(f)), 0); let q = D.techo(T); as.equal(q[0].caras.length, 4); cerca(A(q), 6e7, 1); cerca(D.cumbrera(T), 3000 * Math.tan(Math.PI / 6), .1);
  q = D.techo({ ...T, k: 'dos' }); as.equal(q[0].caras.length, 2); as.equal(q[0].ali.length, 2); cerca(A(q), 6e7, 1); const L = { ...T, pts: [[0, 0], [10000, 0], [10000, 4000], [4000, 4000], [4000, 9000], [0, 9000]] }; as.equal(D.techo(L).length, 2);
});
test('escalera llega a su altura', () => { for (const k of ['recta', 'L', 'U']) { const M = nuevo(M => M.pon({ t: 'escalera', p: [0, 0], k, largo: 3600 })), r = D.escalones(M, M.en('n1')[0]); as.ok(r.dz < 200 && r.dz > 150); cerca(r.l.at(-1).z + r.dz, 2743.2, .01); } });
test('deshacer deja el proyecto idéntico', () => { const M = nuevo(M => cuarto(M, 0, 0, 3000, 3000)); const s = JSON.stringify(M.d.ents), id = M.en('n1')[0].id; M.cambia('a', () => { M.pon({ t: 'hueco', muro: id, s: 900 }); M.edita(id, { e: 200 }); }); M.cambia('b', () => M.quita(id)); as.equal(M.en('n1', 'hueco').length, 0); M.deshace(); M.deshace(); const o = x => JSON.stringify(Object.entries(x).sort()); as.equal(o(M.d.ents), o(JSON.parse(s))); });
test('reflejar dos veces devuelve la pieza', () => { const e = { t: 'muro', a: [0, 0], b: [3000, 500], f: 300, e: 150, mi: 'x', md: 'y' }, f = p => G.refleja(p, [100, 0], [500, 900]), r = transforma(transforma(e, f, { esp: true, g: 66 }), f, { esp: true, g: 66 }); cerca(r.b[0], 3000); cerca(r.f, 300); as.equal(r.mi, 'x'); });
test('cortes con Flatten', () => { const p = G.cortes({ a: [0, 0], b: [100, 0] }, { c: [50, 0], r: 20 }); as.equal(p.length, 2); as.equal(G.cortes({ a: [0, 0], b: [10, 0] }, { a: [5, -5], b: [5, 5] }).length, 1); });

test('muros casi paralelos no crean picos en el cuarto', () => {
  const g = G.paralela([[0, 0], [4000, 0], [8000, 40], [8000, 5000], [0, 5000]], [50, 90, 50, 50, 50], true);
  as.ok(G.caja(g).every(v => v > -200 && v < 8200));
});
