// Elevaciones y cortes vectoriales a partir de las mismas caras que forman el 3D.
import * as G from './geometria.js';
import * as D from './derivado.js';
import * as S from './solidos.js';
import { escribe } from './unidades.js';
const { suma, resta, izq, uni, punto, cruz } = G;

class Caras extends S.Obra {
  constructor() { super(); this.c = []; this.pr = []; }
  cara(k, pts, hoyos = []) { this.c.push({ k, pts, hoyos, id: this.id, t: this.t }); }
  barra(k, a, b, s) { const d = uni(resta(b, a)); this.caja(k, G.med(a, b), d, G.dist(a, b) || s, s, Math.min(a[2], b[2]), Math.max(a[2], b[2]) + s); }
  prisma(k, g, z0, z1, o = {}) { this.pr.push({ g, z0, z1, h: o.hoyos || [], t: this.t }); super.prisma(k, g, z0, z1, o); }
}
export function caras(M, { muebles = false, techos = true } = {}) {
  const o = new Caras(); for (const e of Object.values(M.ents)) { if (M.d.capas[e.capa]?.ver === false) continue; o.id = e.id; o.t = e.t; if (e.t === 'mueble') { if (muebles && e.h > 20) o.caja('mueble', e.p, G.gira([1, 0], e.r * Math.PI / 180), e.w, e.d, M.nivel(e.niv).z + e.z, M.nivel(e.niv).z + e.z + e.h); continue; } if (e.t === 'techo' && !techos) continue; if (['muro', 'hueco', 'losa', 'techo', 'escalera', 'rampa', 'baranda', 'columna', 'viga'].includes(e.t)) S[e.t](M, e, o);
    if (e.t === 'muro') { const U = D.uniones(M.en(e.niv, 'muro')), H = M.altoDe(e), z = M.nivel(e.niv).z + e.z, c = D.camino(e); for (const r of D.tramosMuro(e, M.en(e.niv, 'hueco').filter(h => h.muro === e.id), H).r) for (const [a, b] of r.l) o.pr.push({ g: [D.lado(e, c, U, r.s0, -1), D.lado(e, c, U, r.s1, -1), D.lado(e, c, U, r.s1, 1), D.lado(e, c, U, r.s0, 1)], z0: z + a, z1: z + b, h: [], t: 'muro' }); }
    if (e.t === 'techo' && e.k !== 'plano') for (const p of D.techo(e)) for (const f of p.caras) o.pr.push({ inc: f, z: M.nivel(e.niv).z + D.basTecho(M, e), v: e.e / Math.cos(e.pend * Math.PI / 180), g: f.map(q => q.slice(0, 2)), h: [], t: 'techo' }); }
  for (const n of M.d.niveles) D.contorno(M, n.id).forEach(g => { const ab = M.d.niveles.filter(q => q.z < n.z).sort((a, b) => b.z - a.z)[0], k = ab ? Math.max(100, n.z - ab.z - ab.h) : 150; o.id = 'base'; o.t = 'losa'; o.prisma('hormigon', g, n.z - k, n.z, { hoyos: ab ? S.huecosLosa(M, { niv: n.id, z: 0, pts: g }) : [] }); }); return o;
}
const zPlano = (f, p) => { const [a, b, c] = f, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], cruz(u, v)]; return a[2] - (n[0] * (p[0] - a[0]) + n[1] * (p[1] - a[1])) / n[2]; };
// Tramos de la recta (o + t·d) dentro de un polígono
const dentroDe = (g, o, d) => { const T = []; g.forEach((a, i) => { const b = g[(i + 1) % g.length], e = resta(b, a), k = cruz(d, e); if (Math.abs(k) < 1e-9) return; const s = cruz(resta(a, o), d) / k; if (s >= 0 && s < 1) T.push(cruz(resta(a, o), e) / k); }); T.sort((a, b) => a - b); const r = []; for (let i = 0; i + 1 < T.length; i += 2) if (T[i + 1] - T[i] > .5) r.push([T[i], T[i + 1]]); return r; };

// dir: hacia dónde mira. corte: {a, b} opcional; solo se ve lo que está delante de esa línea
export function alzado(M, dir, { corte, muebles = !!corte, techos = true, cotas = true, k = M.d.escala } = {}) {
  const O = caras(M, { muebles, techos }), v = uni(dir), r = [v[1], -v[0]], o0 = corte ? corte.a : [0, 0], ref = punto(o0, v), gr = new Map();
  for (const f of O.c) { let p = f.pts; if (p.length < 3) continue; const n = [0, 0, 0]; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); }); const l = Math.hypot(...n) || 1, fr = (n[0] * v[0] + n[1] * v[1]) / l; if (fr > -.02) continue;
    if (corte) { const q = []; p.forEach((a, i) => { const b = p[(i + 1) % p.length], x = punto(a, v) - ref, y = punto(b, v) - ref; if (x >= 0) q.push(a); if (x * y < 0) { const t = x / (x - y); q.push(a.map((c, j) => c + (b[j] - c) * t)); } }); p = q; if (p.length < 3) continue; }
    const c = p.reduce((s, a) => s + punto(a, v), 0) / p.length, pl = (n[0] * p[0][0] + n[1] * p[0][1] + n[2] * p[0][2]) / l, key = [f.k, ...n.map(x => (x / l).toFixed(2)), pl.toFixed(0), f.t === 'muro' || f.t === 'losa' ? '' : f.id].join(); let q = gr.get(key); if (!q) gr.set(key, q = { l: [], z: -1 / 0, k: f.k, t: f.t, id: f.id }); q.z = Math.max(q.z, c); q.l.push(G.limpia(p.map(a => [punto(a, r), a[2]]), .01)); }
  const L = []; for (const q of [...gr.values()].sort((a, b) => b.z - a.z)) for (const p of G.une(q.l.filter(g => g.length > 2 && Math.abs(G.areaP(g)) > 1))) L.push({ k: 'L', pts: G.limpia(p[0], .2), hoyos: p.slice(1), cerr: 1, capa: q.t === 'techo' ? 'techos' : q.t === 'hueco' ? 'huecos' : 'muros', id: q.id, lw: q.t === 'mueble' ? .13 : q.t === 'hueco' ? .13 : .25, fill: q.k === 'cristal' ? 'vidrio' : 'papel', col: q.t === 'mueble' ? 'gris' : undefined });
  if (corte) { const d = r, sec = []; for (const p of O.pr) for (const [a, b] of dentroDe(p.g, corte.a, d)) { let tr = [[a, b]]; for (const h of p.h) for (const [x, y] of dentroDe(h, corte.a, d)) tr = tr.flatMap(([s, w]) => [[s, Math.min(w, x)], [Math.max(s, y), w]].filter(q => q[1] - q[0] > .5)); const b0 = punto(corte.a, r); for (const [s, w] of tr) { if (p.inc) { const A = zPlano(p.inc, suma(corte.a, d, s)) + p.z, B = zPlano(p.inc, suma(corte.a, d, w)) + p.z; sec.push([[b0 + s, A], [b0 + w, B], [b0 + w, B + p.v], [b0 + s, A + p.v]]); } else if (p.t !== 'hueco') sec.push([[b0 + s, p.z0], [b0 + w, p.z0], [b0 + w, p.z1], [b0 + s, p.z1]]); } } for (const p of G.une(sec)) L.push({ k: 'L', pts: p[0], hoyos: p.slice(1), cerr: 1, capa: 'muros', lw: .5, fill: 'muro' }); }
  const X = L.flatMap(t => t.pts.map(p => p[0])), x0 = Math.min(...X, 0), x1 = Math.max(...X, 1), zt = Math.max(...L.flatMap(t => t.pts.map(p => p[1])), 0), m = 9 * k; if (!X.length) return L;
  L.push({ k: 'L', pts: [[x0 - 14 * k, 0], [x1 + 8 * k, 0]], capa: 'muros', lw: .7 }); if (cotas) { const N = M.d.niveles.slice().sort((a, b) => a.z - b.z), H = [...new Set([0, ...N.flatMap(n => [n.z, n.z + n.h]), Math.round(zt)])].filter(h => h <= zt + 5).sort((a, b) => a - b); for (const z of H) { const n = N.find(q => Math.abs(q.z - z) < 1); L.push({ k: 'L', pts: [[x1 + 2 * k, z], [x1 + m + 14 * k, z]], dash: [2, 1], lw: .13, capa: 'cotas', col: 'cota' }, { k: 'T', p: [x1 + m + 6 * k, z], dy: 1, txt: (n ? n.n + ' ' : '') + (z >= 0 ? '+' : '') + escribe(z, M.d.u), alt: 1.9, r: 0, capa: 'cotas', col: 'cota' }); } for (let i = 1; i < H.length; i++) if (H[i] - H[i - 1] > 100) { const x = x0 - m, a = H[i - 1], b = H[i]; L.push({ k: 'L', pts: [[x, a], [x, b]], lw: .18, capa: 'cotas', col: 'cota' }, { k: 'K', p: [x, a], a: Math.PI / 4, lw: .35, capa: 'cotas', col: 'cota' }, { k: 'K', p: [x, b], a: Math.PI / 4, lw: .35, capa: 'cotas', col: 'cota' }, { k: 'T', p: [x, (a + b) / 2], dy: 1, txt: escribe(b - a, M.d.u), alt: 2, r: 90, capa: 'cotas', col: 'cota' }); } } return L;
}
// Las cuatro caras de la casa, contando el norte del proyecto
export const FACHADAS = [['Elevación sur', [0, 1]], ['Elevación norte', [0, -1]], ['Elevación este', [-1, 0]], ['Elevación oeste', [1, 0]]];
export const miraCorte = e => { const n = izq(uni(resta(e.b, e.a))); return [n[0] * e.mira, n[1] * e.mira]; };
