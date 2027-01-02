// Cuerpo humano procedural: superficie implícita continua con esqueleto de 46 huesos, cinemática inversa,
// marcha dependiente de lesiones, manos con falanges y ragdoll por partículas con tono muscular.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lim, mez, acercar, angulo, mat, suave } from './base.js';

import { Humano, listo } from './humano.js';
import { omoplato, ANATOMIA } from './anatomia.js';
import { parametrosMarcha, pie, pelvis, pivote } from './marcha.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const HUESOS = ['cadera', 'abdomen', 'pecho', 'cabeza', 'brazoI', 'antebrazoI', 'manoI', 'brazoD', 'antebrazoD', 'manoD', 'musloI', 'espinillaI', 'pieI', 'musloD', 'espinillaD', 'pieD'];
const B = { cadera: V(0, 0.98, 0), abdomen: V(0, 1.12, 0), pecho: V(0, 1.32, 0), cabeza: V(0, 1.53, 0) };
for (const [k, s] of [['I', -1], ['D', 1]]) Object.assign(B, { ['brazo' + k]: V(0.18 * s, 1.44, 0), ['antebrazo' + k]: V(0.46 * s, 1.44, 0), ['mano' + k]: V(0.72 * s, 1.44, 0), ['muslo' + k]: V(0.1 * s, 0.93, 0), ['espinilla' + k]: V(0.1 * s, 0.5, 0), ['pie' + k]: V(0.1 * s, 0.09, 0) });
// Proporciones que usa la animación: las del cuerpo base o las de una persona concreta (46 articulaciones de la fábrica)
export function medidas(P = null, suela = 0) {
  const p = P || BIND, r = (i, j) => p[i].clone().sub(p[j]), l = (i, j) => p[i].distanceTo(p[j]), m = { P: p, L1: l(4, 5), L2: l(5, 6), P1: l(10, 11), P2: l(11, 12), abd: r(1, 0), pec: r(2, 1), cab: r(3, 2), hom: [r(4, 2), r(7, 2)], mus: [r(10, 0), r(13, 0)], tob: p[12].y - suela };
  const pierna = m.P1 + m.P2; m.largo = (pierna * 0.99887) ** 2; m.cadera = P ? pierna * 0.984 + m.tob - m.mus[0].y : 0.965; m.k = pierna / 0.84; m.brazo = (m.L1 + m.L2) / 0.54; return m;
}
// Dedos (mano derecha, relativos a la muñeca): base, dirección, falanges, radio
const DEDOS = [[[0.024, -0.008, -0.026], [0.62, -0.18, -0.76], [0.042, 0.032, 0.026], 0.0118], [[0.094, 0, -0.03], [1, 0, -0.05], [0.042, 0.026, 0.021], 0.0095], [[0.098, 0.002, -0.009], [1, 0, 0], [0.047, 0.029, 0.022], 0.0097], [[0.094, 0, 0.012], [1, 0, 0.04], [0.043, 0.027, 0.021], 0.0092], [[0.086, -0.003, 0.031], [1, 0, 0.09], [0.034, 0.02, 0.018], 0.0082]];
const nHueso = (i, d, f) => 16 + (i ? 15 : 0) + d * 3 + f; // i: 0 izquierda, 1 derecha
const DB = [[], []];
[-1, 1].forEach((s, m) => DEDOS.forEach(([b, d, l], k) => { const p = B[m ? 'manoD' : 'manoI'].clone().add(V(b[0] * s, b[1], b[2])), u = V(d[0] * s, d[1], d[2]).normalize(), L = []; for (let f = 0; f < 3; f++) { L.push(p.clone()); p.addScaledVector(u, l[f]); } DB[m].push({ p: L, fin: p.clone(), u, l }); }));
export const BIND = [...HUESOS.map((h) => B[h]), ...DB[0].flatMap((d) => d.p), ...DB[1].flatMap((d) => d.p)];

// ---------- superficie implícita -> malla (surface nets)
const cono = (h, a, b, ra, rb, c, k = 0.03, fz = 1, rug = 1) => ({ h, a: V(...a), b: V(...b), ra, rb, c, k, fz, rug });
const caja = (h, c0, m, r, c, k = 0.008, rug = 1) => ({ h, caja: true, a: V(...c0), m: V(...m), r, c, k, fz: 1, rug });
function dist(p, x, y, z) {
  if (p.caja) { const qx = Math.abs(x - p.a.x) - p.m.x + p.r, qy = Math.abs(y - p.a.y) - p.m.y + p.r, qz = Math.abs(z - p.a.z) - p.m.z + p.r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - p.r; }
  const zz = p.a.z + (z - p.a.z) / p.fz, bx = p.b.x - p.a.x, by = p.b.y - p.a.y, bz = p.b.z - p.a.z, h = lim(((x - p.a.x) * bx + (y - p.a.y) * by + (zz - p.a.z) * bz) / (bx * bx + by * by + bz * bz)); return Math.hypot(x - p.a.x - bx * h, y - p.a.y - by * h, zz - p.a.z - bz * h) - mez(p.ra, p.rb, h);
}
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
function mallar(prims, paso, corte = null) {
  const m = paso * 3 + 0.03, lo = V(9, 9, 9), hi = V(-9, -9, -9); for (const p of prims) { const r = p.caja ? p.m : V(1, 1, 1).multiplyScalar(Math.max(p.ra, p.rb)); p.lo = p.a.clone().min(p.b || p.a).sub(r); p.hi = p.a.clone().max(p.b || p.a).add(r); lo.min(p.lo); hi.max(p.hi); } lo.subScalar(paso * 2); hi.addScalar(paso * 2);
  const nx = Math.ceil((hi.x - lo.x) / paso) + 1, ny = Math.ceil((hi.y - lo.y) / paso) + 1, nz = Math.ceil((hi.z - lo.z) / paso) + 1, F = new Float32Array(nx * ny * nz).fill(1), id = (i, j, k) => (k * ny + j) * nx + i;
  for (const p of prims) { const r = (v, o, n) => [Math.max(0, Math.floor((v[0] - m - o) / paso)), Math.min(n - 1, Math.ceil((v[1] + m - o) / paso))], [i0, i1] = r([p.lo.x, p.hi.x], lo.x, nx), [j0, j1] = r([p.lo.y, p.hi.y], lo.y, ny), [k0, k1] = r([p.lo.z, p.hi.z], lo.z, nz); for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const q = id(i, j, k); F[q] = smin(F[q], dist(p, lo.x + i * paso, lo.y + j * paso, lo.z + k * paso), p.k); } }
  if (corte) for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const q = id(i, j, k); F[q] = Math.max(F[q], -dist(corte, lo.x + i * paso, lo.y + j * paso, lo.z + k * paso)); }
  const idx = new Int32Array(F.length).fill(-1), P = [], I = [];
  const ar = [[0, 0, 0, 1, 0, 0], [0, 0, 0, 0, 1, 0], [0, 0, 0, 0, 0, 1], [1, 0, 0, 1, 1, 0], [1, 0, 0, 1, 0, 1], [0, 1, 0, 1, 1, 0], [0, 1, 0, 0, 1, 1], [0, 0, 1, 1, 0, 1], [0, 0, 1, 0, 1, 1], [1, 1, 0, 1, 1, 1], [1, 0, 1, 1, 1, 1], [0, 1, 1, 1, 1, 1]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { let n = 0, x = 0, y = 0, z = 0; for (const [a, b, c, d, e, f] of ar) { const u = F[id(i + a, j + b, k + c)], v = F[id(i + d, j + e, k + f)]; if (u < 0 === v < 0) continue; const t = u / (u - v); x += a + (d - a) * t; y += b + (e - b) * t; z += c + (f - c) * t; n++; } if (n) { idx[id(i, j, k)] = P.length / 3; P.push(lo.x + (i + x / n) * paso, lo.y + (j + y / n) * paso, lo.z + (k + z / n) * paso); } }
  const cara = (a, b, c, d, inv) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; inv ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const s = F[id(i, j, k)] < 0; if (s !== F[id(i + 1, j, k)] < 0) cara(idx[id(i, j - 1, k - 1)], idx[id(i, j, k - 1)], idx[id(i, j, k)], idx[id(i, j - 1, k)], !s); if (s !== F[id(i, j + 1, k)] < 0) cara(idx[id(i - 1, j, k - 1)], idx[id(i - 1, j, k)], idx[id(i, j, k)], idx[id(i, j, k - 1)], !s); if (s !== F[id(i, j, k + 1)] < 0) cara(idx[id(i - 1, j - 1, k)], idx[id(i, j - 1, k)], idx[id(i, j, k)], idx[id(i - 1, j, k)], !s); }
  const n = P.length / 3, N = new Float32Array(n * 3), C = new Float32Array(n * 3), R = new Float32Array(n), uv = new Float32Array(n * 2), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), col = new THREE.Color();
  for (let v = 0; v < n; v++) {
    const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], cerca = prims.filter((p) => x > p.lo.x - 0.06 && x < p.hi.x + 0.06 && y > p.lo.y - 0.06 && y < p.hi.y + 0.06 && z > p.lo.z - 0.06 && z < p.hi.z + 0.06), f = (a, b, c) => { let d = 1; for (const p of cerca) d = smin(d, dist(p, a, b, c), p.k); return corte ? Math.max(d, -dist(corte, a, b, c)) : d; }, e = paso * 0.35;
    const nn = V(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).normalize(); nn.toArray(N, v * 3);
    let md = 9, mp = cerca[0]; const w = {}; for (const p of cerca) { const d = dist(p, x, y, z); if (d < md) { md = d; mp = p; } } for (const p of cerca) { const q = Math.exp(-(dist(p, x, y, z) - md) / 0.014); w[p.h] = Math.max(w[p.h] || 0, q); }
    const o = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4), t = o.reduce((a, b) => a + b[1], 0); o.forEach(([h, q], i) => { si[v * 4 + i] = +h; sw[v * 4 + i] = q / t; });
    // Pliegues: oscurece donde la superficie es cóncava
    const oc = lim(0.62 + f(x + nn.x * 0.03, y + nn.y * 0.03, z + nn.z * 0.03) / 0.03 * 0.4, 0.4, 1); col.setHex(mp.c).multiplyScalar(oc); C.set([col.r, col.g, col.b], v * 3); R[v] = mp.rug;
    const ax = Math.abs(nn.x), ay = Math.abs(nn.y), az = Math.abs(nn.z), [a, b] = ay > ax && ay > az ? [x, z] : ax > az ? [z, y] : [x, y]; uv[v * 2] = a * 7; uv[v * 2 + 1] = b * 7;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('rug', new THREE.BufferAttribute(R, 1)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(I); return g;
}
function primitivas(c) {
  const p = [cono(0, [-0.065, 0.96, 0], [0.065, 0.96, 0], 0.115, 0.115, c.pan, 0.05, 0.92), cono(1, [0, 1.02, 0], [0, 1.2, 0], 0.13, 0.135, c.cam, 0.05, 0.8), cono(2, [0, 1.22, 0], [0, 1.37, 0.01], 0.142, 0.15, c.cam, 0.05, 0.78), cono(2, [-0.13, 1.42, 0.01], [0.13, 1.42, 0.01], 0.068, 0.068, c.cam, 0.05), cono(3, [0, 1.46, 0.01], [0, 1.58, 0], 0.06, 0.054, c.cam, 0.04),
    caja(2, [0, 1.3, 0.0], [0.15, 0.155, 0.135], 0.05, c.cha, 0.02, 0.9), caja(1, [0, 1.12, 0], [0.147, 0.035, 0.125], 0.03, c.cha, 0.02), caja(0, [0, 1.035, 0], [0.148, 0.022, 0.128], 0.02, 0x23241f, 0.006, 0.7),
    ...[-0.085, 0, 0.085].flatMap((x) => [caja(2, [x, 1.215, -0.15], [0.036, 0.062, 0.028], 0.01, c.cha, 0.006), caja(2, [x, 1.262, -0.155], [0.038, 0.02, 0.03], 0.008, c.osc, 0.004)]), caja(2, [-0.09, 1.375, -0.13], [0.03, 0.045, 0.02], 0.008, 0x1d1f1d, 0.004, 0.6), cono(2, [-0.105, 1.41, -0.125], [-0.115, 1.5, -0.1], 0.004, 0.004, 0x111111, 0.004), caja(2, [0.08, 1.38, -0.128], [0.036, 0.02, 0.01], 0.005, c.equ, 0.004),
    caja(2, [0, 1.3, 0.165], [0.115, 0.15, 0.055], 0.03, c.cha, 0.012), caja(2, [0, 1.24, 0.225], [0.085, 0.075, 0.025], 0.015, c.osc, 0.008), ...[-1, 1].flatMap((s) => [cono(2, [0.1 * s, 1.47, 0.09], [0.095 * s, 1.41, -0.115], 0.02, 0.02, c.cha, 0.02), caja(0, [0.165 * s, 0.97, 0.01], [0.03, 0.065, 0.05], 0.015, c.cha, 0.008)])];
  [-1, 1].forEach((s, i) => { const b = 4 + i * 3, l = 10 + i * 3; p.push(cono(b, [0.18 * s, 1.44, 0], [0.45 * s, 1.44, 0], 0.062, 0.046, c.cam, 0.035), cono(b + 1, [0.46 * s, 1.44, 0], [0.56 * s, 1.44, 0], 0.046, 0.046, c.cam, 0.03), cono(b + 1, [0.56 * s, 1.44, 0], [0.7 * s, 1.44, 0], 0.045, 0.034, c.cam, 0.03), cono(b + 1, [0.45 * s, 1.44, 0.03], [0.49 * s, 1.44, 0.03], 0.034, 0.03, c.osc, 0.01, 1, 0.75), cono(b, [0.27 * s, 1.45, 0], [0.29 * s, 1.45, 0], 0.061, 0.061, c.equ, 0.006),
    cono(l, [0.1 * s, 0.92, 0], [0.1 * s, 0.52, 0], 0.088, 0.062, c.pan, 0.04), cono(l + 1, [0.1 * s, 0.5, 0.0], [0.1 * s, 0.16, 0.01], 0.06, 0.046, c.pan, 0.035), cono(l + 1, [0.1 * s, 0.4, 0.025], [0.1 * s, 0.28, 0.022], 0.05, 0.044, c.pan, 0.04), caja(l + 1, [0.1 * s, 0.485, -0.052], [0.045, 0.062, 0.02], 0.018, c.osc, 0.008, 0.7), caja(l, [0.172 * s, 0.74, 0.0], [0.022, 0.075, 0.055], 0.012, c.pan, 0.01),
    cono(l + 1, [0.1 * s, 0.22, 0.01], [0.1 * s, 0.1, 0.01], 0.055, 0.052, c.bot, 0.015, 1, 0.7), cono(l + 2, [0.1 * s, 0.075, 0.025], [0.1 * s, 0.055, -0.13], 0.052, 0.044, c.bot, 0.03, 1, 0.7), caja(l + 2, [0.1 * s, 0.018, -0.045], [0.05, 0.018, 0.142], 0.014, 0x15130f, 0.006, 0.9)); });
  return p;
}
// Cabeza descubierta: casco abierto con gafas subidas; el rostro va aparte (rostro.js)
const CORTE = { caja: true, a: V(0, 1.55, -0.1), m: V(0.3, 0.162, 0.118), r: 0.012 };
const cabezaAbierta = (c) => [cono(3, [0, 1.46, 0.012], [0, 1.552, 0.016], 0.069, 0.067, c.cam, 0.03), cono(3, [0, 1.735, 0.004], [0, 1.725, 0.036], 0.119, 0.121, c.cas, 0.012, 1, 0.65), caja(3, [0, 1.7, 0.03], [0.09, 0.07, 0.085], 0.05, c.cas, 0.02, 0.7), caja(3, [0, 1.775, -0.108], [0.078, 0.03, 0.026], 0.022, 0x0c1416, 0.006, 0.12), ...[-1, 1].flatMap((s) => [caja(3, [0.1 * s, 1.645, 0.018], [0.024, 0.044, 0.034], 0.016, 0x24261f, 0.008, 0.7), caja(3, [0.112 * s, 1.75, 0.0], [0.014, 0.012, 0.07], 0.006, 0x1a1b19, 0.004, 0.6)]), cono(3, [-0.1, 1.615, -0.015], [-0.052, 1.578, -0.112], 0.0035, 0.0045, 0x111111, 0.004)];
const cabeza = (c) => [cono(3, [0, 1.6, 0], [0, 1.69, 0.005], 0.082, 0.096, 0x2a2b27, 0.03), caja(3, [0, 1.605, -0.075], [0.05, 0.045, 0.03], 0.024, 0x2c2d29, 0.02, 0.8), cono(3, [0, 1.735, -0.005], [0, 1.725, 0.03], 0.119, 0.121, c.cas, 0.012, 1, 0.65), caja(3, [0, 1.745, -0.12], [0.028, 0.026, 0.012], 0.008, 0x1a1b19, 0.006, 0.5), caja(3, [0, 1.662, -0.088], [0.083, 0.032, 0.03], 0.026, 0x0c1416, 0.006, 0.12), ...[-1, 1].flatMap((s) => [caja(3, [0.108 * s, 1.655, 0.01], [0.022, 0.042, 0.034], 0.016, 0x24261f, 0.008, 0.7), caja(3, [0.112 * s, 1.74, 0.0], [0.014, 0.012, 0.07], 0.006, 0x1a1b19, 0.004, 0.6)]), cono(3, [-0.1, 1.63, -0.02], [-0.04, 1.6, -0.115], 0.005, 0.006, 0x111111, 0.004)];
function mano(m, c) {
  const s = m ? 1 : -1, W = B[m ? 'manoD' : 'manoI'], h = m ? 9 : 6, P = (x, y, z) => [W.x + x * s, W.y + y, W.z + z], o = [cono(m ? 8 : 5, P(-0.05, 0, 0), P(-0.02, 0, 0), 0.033, 0.034, c.gua, 0.012), cono(h, P(-0.02, 0, 0), P(0.02, 0, 0), 0.031, 0.027, c.gua, 0.02)];
  DEDOS.slice(1).forEach(([b]) => o.push(cono(h, P(0.015, -0.002, b[2] * 0.6), P(...b), 0.0155, 0.0125, c.gua, 0.02))); o.push(cono(h, P(0.012, -0.006, -0.012), P(0.045, -0.01, -0.03), 0.016, 0.013, c.gua, 0.02), caja(h, P(0.085, 0.012, 0), [0.014, 0.007, 0.036], 0.006, c.osc, 0.006, 0.6));
  DB[m].forEach((d, k) => { for (let f = 0; f < 3; f++) { const a = d.p[f], b = f < 2 ? d.p[f + 1] : d.fin, r = DEDOS[k][3]; o.push(cono(nHueso(m, k, f), a.toArray(), b.toArray(), r * (1 - 0.07 * f), r * (0.95 - 0.08 * f), f === 2 ? c.osc : c.gua, 0.004)); } }); return o;
}
export const COLORES = {
  alfa: { pan: 0x5d5a48, cam: 0x6c6a57, cha: 0x43493c, osc: 0x2b2e27, bot: 0x3a2d21, cas: 0x4c5243, gua: 0x39382f, equ: 0x1fa39a },
  rival: { pan: 0x3f4247, cam: 0x4a4d53, cha: 0x2c2d31, osc: 0x1b1c1f, bot: 0x191816, cas: 0x33353a, gua: 0x232427, equ: 0xd94a1e },
};
// Fuente procedural; se hornea con herramientas/cuerpos.mjs para no generarla en el teléfono
export function fuentes(equipo) { const c = COLORES[equipo], a = cabezaAbierta(c); return { cuerpo: mergeGeometries([mallar(primitivas(c), 0.011), ...[0, 1].map((m) => mallar(mano(m, c), 0.0042))]), cabeza: mallar(cabeza(c), 0.0075), abierta: mergeGeometries([mallar(a.slice(0, 1), 0.0075), mallar(a.slice(1, 4), 0.0075, CORTE), mallar(a.slice(4, -1), 0.0055), mallar(a.slice(-1), 0.0034)]) }; }
const cache = {}; let H = null;
export async function cargarCuerpos(raiz = 'recursos/') { const r = await fetch(raiz + 'cuerpos.bin'); if (!r.ok) throw new Error('cuerpos ' + r.status); usarCuerpos(await r.arrayBuffer()); }
export function usarCuerpos(b) { const l = new DataView(b).getUint32(0, true); H = { b, o: 4 + l, m: JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, l))).modelos }; }
// Devuelve un nivel de detalle por entrada; todos comparten los mismos vértices
function modelo(nombre, equipo) {
  return (cache[nombre + equipo] ||= (() => { const m = H.m[nombre], t = (T, [o, n]) => new T(H.b, H.o + o, n), at = (T, r, k, norm) => new THREE.BufferAttribute(t(T, r), k, norm), A = { position: at(Int16Array, m.pos, 3, true), normal: at(Int8Array, m.nor, 4, true), color: at(Uint8Array, m[equipo] || m.alfa, 4, true), uv: at(Int16Array, m.uv, 2), skinIndex: at(Uint8Array, m.si, 4), skinWeight: at(Uint8Array, m.sw, 4, true) }; return m.niveles.map((r) => { const g = new THREE.BufferGeometry(); Object.assign(g.attributes, A); g.setIndex(at(Uint16Array, r, 1)); g.boundingSphere = new THREE.Sphere(V(0, 1, 0), 2); return g; }); })());
}
const ESCALA = 32767 / 16000, NIVEL = [[2.2, 9, 24], [6, 18]]; // metros a los que baja el detalle: cuerpo, cabeza

// ---------- pose
const m4 = new THREE.Matrix4(), UNO = V(1, 1, 1), t1 = V(), t2 = V(), t3 = V(), qa = Q(), qb = Q();
// Cuaternión que lleva (dirección de reposo, referencia de reposo) a (dir, ref)
const base = (d, r, q) => { t3.crossVectors(d, r).normalize(); t2.crossVectors(t3, d).normalize(); return q.setFromRotationMatrix(m4.makeBasis(d, t2, t3)); };
export const orientar = (d0, r0, d, r, q) => { base(d0, r0, qa).invert(); return base(d, r, q).multiply(qa); };
const ABAJO = V(0, -1, 0), FRENTE = V(0, 0, -1), ATRAS = V(0, 0, 1), ARRIBA = V(0, 1, 0);
export const X = [V(-1, 0, 0), V(1, 0, 0)];
export function ik(a, meta, l1, l2, polo, codo) { // corrige meta si está fuera de alcance
  const d = t1.subVectors(meta, a); let l = d.length() || 1e-4; const mx = (l1 + l2) * 0.9995; if (l > mx) { d.multiplyScalar(mx / l); meta.copy(a).add(d); l = mx; } const mn = Math.abs(l1 - l2) + 0.06; if (l < mn) { d.multiplyScalar(mn / l); meta.copy(a).add(d); l = mn; }
  d.divideScalar(l); const x = (l1 * l1 - l2 * l2 + l * l) / (2 * l), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); t2.copy(polo).addScaledVector(d, -polo.dot(d)); if (t2.lengthSq() < 1e-6) t2.set(d.y, -d.x, 0.01); t2.normalize(); return codo.copy(a).addScaledVector(d, x).addScaledVector(t2, h);
}
// Mano articulada: 15 flexiones (pulgar a meñique, tres falanges) y la oposición del pulgar
export const MANO = { DB, DEDOS, nHueso, W: [6, 9], base: [B.manoI, B.manoD] };
const AM = [[0.45, 0.6, 0.6], [1.25, 1.35, 0.8]], EJE = [0, 1].map((m) => { const s = m ? 1 : -1; return [V(0.1, -0.8 * s, 0.55 * s).normalize(), V(0, 0, -s)]; });
export const cerrar = (c, ind = c, o = new Float32Array(16)) => { for (let k = 0; k < 5; k++) for (let f = 0; f < 3; f++) o[k * 3 + f] = (k === 1 ? ind : c) * AM[k ? 1 : 0][f]; o[15] = 0.35 + 0.4 * c; return o; };
const qo = Q(), qf = Q(), pf = V();
export function falanges(m, flex, qh, ph, pon) { DB[m].forEach((d, k) => { pf.copy(d.p[0]).sub(BIND[m ? 9 : 6]).applyQuaternion(qh).add(ph); let a = 0; qo.setFromAxisAngle(X[1], k ? 0 : -(flex[15] || 0)); for (let f = 0; f < 3; f++) { a += flex[k * 3 + f]; qf.copy(qh).multiply(qo).multiply(qb.setFromAxisAngle(EJE[m][k ? 1 : 0], a)); pon(k, f, pf, qf); pf.add(t1.copy(d.u).multiplyScalar(d.l[f]).applyQuaternion(qf)); } pon(k, 3, pf, qf); }); }
export const REGION_SEG = [['cabeza', 'cab', 'cima', 0.13], ['torso', 'cad', 'cue', 0.2], ['brazoI', 'hoI', 'coI', 0.075], ['brazoI', 'coI', 'muI', 0.065], ['manoI', 'muI', 'puI', 0.07], ['brazoD', 'hoD', 'coD', 0.075], ['brazoD', 'coD', 'muD', 0.065], ['manoD', 'muD', 'puD', 0.07], ['piernaI', 'caI', 'roI', 0.11], ['piernaI', 'roI', 'toI', 0.09], ['piernaD', 'caD', 'roD', 0.11], ['piernaD', 'roD', 'toD', 0.09]];
// Partículas del ragdoll y sus uniones
const RP = ['caI', 'caD', 'cue', 'cab', 'hoI', 'hoD', 'coI', 'coD', 'muI', 'muD', 'roI', 'roD', 'toI', 'toD'], RR = [0.12, 0.12, 0.13, 0.12, 0.1, 0.1, 0.05, 0.05, 0.05, 0.05, 0.07, 0.07, 0.07, 0.07];
const RL = [['caI', 'caD'], ['hoI', 'hoD'], ['caI', 'hoI'], ['caD', 'hoD'], ['caI', 'hoD'], ['caD', 'hoI'], ['cue', 'hoI'], ['cue', 'hoD'], ['cue', 'caI'], ['cue', 'caD'], ['cab', 'cue'], ['cab', 'hoI'], ['cab', 'hoD'], ['hoI', 'coI'], ['hoD', 'coD'], ['coI', 'muI'], ['coD', 'muD'], ['caI', 'roI'], ['caD', 'roD'], ['roI', 'toI'], ['roD', 'toD']];

// Límites articulares (rodilla 2°, cadera 25° atrás y 40° a los lados, cuello 60°), tomados del humanoide de MuJoCo: la rodilla no se dobla hacia delante
const lA = V(), lF = V(), lM = V(), lN = V(), lE = V();
function limites(x, P1, P2) {
  lE.subVectors(x.caD, x.caI).normalize(); lA.addVectors(x.caI, x.caD).multiplyScalar(-0.5).add(x.cue).normalize(); lF.crossVectors(lE, lA).negate();
  // Cadera: ni atrás ni abierta más allá de lo humano
  for (const s of 'ID') { const c = x['ca' + s], r = x['ro' + s], sg = s === 'I' ? -1 : 1; lM.subVectors(r, c); const at = -lM.dot(lF) - 0.42 * P1, ab = lM.dot(lE) * sg - 0.64 * P1, ad = -lM.dot(lE) * sg - 0.35 * P1; if (at > 0) { r.addScaledVector(lF, at * 0.5); c.addScaledVector(lF, -at * 0.15); } const l = ab > 0 ? -ab : ad > 0 ? ad : 0; if (l) { r.addScaledVector(lE, sg * l * 0.5); c.addScaledVector(lE, -sg * l * 0.15); } }
  for (const s of 'ID') { const c = x['ca' + s], r = x['ro' + s], t = x['to' + s]; lM.subVectors(r, c).normalize(); lN.copy(lF).addScaledVector(lM, -lF.dot(lM)); if (lN.lengthSq() < 0.09) lN.copy(lA).addScaledVector(lM, -lA.dot(lM)).multiplyScalar(lF.dot(lM) > 0 ? 1 : -1); lN.normalize(); const q = lE.subVectors(t, r).dot(lN) - 0.035 * P2; if (q > 0) { t.addScaledVector(lN, -q * 0.5); r.addScaledVector(lN, q * 0.25); } }
  lM.subVectors(x.cab, x.cue); const l = lM.length(), c = lM.dot(lA); if (c < 0.5 * l) { lN.copy(lM).addScaledVector(lA, -c).normalize(); lE.copy(x.cue).addScaledVector(lA, 0.5 * l).addScaledVector(lN, 0.866 * l).sub(x.cab); x.cab.addScaledVector(lE, 0.3); x.cue.addScaledVector(lE, -0.08); }
}

const FLOJA = cerrar(0.35), PASO = { corta: 0.86, cauta: 0.82 }, SUELTA = cerrar(0.45), CORRE = cerrar(0.72);
// Anclaje de pies al piso (se puede apagar para medir)
export const PISO = { on: true };
// Suela: talón y punta respecto al tobillo (frente = -z). Devuelve cuánto hay que subir (+) o bajar (-) el tobillo para que la suela toque justo el piso
const SUELA = [[-.03, .055], [.03, .055], [-.035, -.12], [.035, -.12]], su1 = V();
/** Mide la suela de verdad: los vértices del zapato que tocan el piso */
export function medirSuela(d) { if (d.contorno) return d.contorno; const g = d.ropa, p = g.position, si = g.skinIndex, sw = g.skinWeight, k = d.c.E / 32767, L = []; let y0 = 9; for (let n = 0; n < p.count; n++) { let w = 0; for (let j = 0; j < 4; j++) if (si.array[n * si.itemSize + j] === 15) w += sw.array[n * sw.itemSize + j]; if (w < 200) continue; const o = n * p.itemSize, y = p.array[o + 1] * k - d.P[15].y; y0 = Math.min(y0, y); L.push([p.array[o] * k - d.P[15].x, y, p.array[o + 2] * k - d.P[15].z]); } const B = L.filter((v) => v[1] < y0 + 0.007); if (B.length < 8) return (d.contorno = SUELA); const r = []; for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1], [0, -1], [0, 1]]) { let m = null, b = -9; for (const v of B) { const c = v[0] * sx * 1.6 + v[2] * sz; if (c > b) { b = c; m = v; } } r.push([m[0], m[2]]); } return (d.contorno = r); }
/** Si la suela queda a medias sobre un borde, el desplazamiento más corto que la apoya entera (o null) */
export function asienta(p, yaw, alt, suela = SUELA) { const s = Math.sin(yaw), k = Math.cos(yaw), des = (dx, dz) => { let a = 9, b = -9; for (const [x, z] of suela) { const h = alt(p.x + dx + x * k + z * s, p.z + dz - x * s + z * k); if (h < a) a = h; if (h > b) b = h; } return b - a; }; if (des(0, 0) < 0.035) return null; for (const r of [0.04, 0.08, 0.12, 0.16, 0.2]) for (let i = 0; i < 12; i++) { const a = i * 0.5236, dx = Math.cos(a) * r, dz = Math.sin(a) * r; if (des(dx, dz) < 0.035) return [dx, dz]; } return null; }
export function contacto(p, q, tob, alt, suela = SUELA) { let e = -9; for (const [x, z] of suela) { su1.set(x, -tob, z).applyQuaternion(q).add(p); e = Math.max(e, alt(su1.x, su1.z) - su1.y); } return e; }
// plano de una articulación de bisagra: n es el lado hacia el que se cierra, sin la parte que va a lo largo del miembro
function plano(a, m, b, n) { const d1 = V().subVectors(m, a).normalize(), d2 = V().subVectors(b, m).normalize(), e = V().subVectors(b, a).normalize(); n.addScaledVector(e, -n.dot(e)); if (n.lengthSq() > 1e-6) n.normalize(); return { d1, d2, n }; }
/** la rótula mira siempre hacia fuera del pliegue de la rodilla */
export function pierna(a, m, b, polo, Ra, Rb) { const { d1, d2, n } = plano(a, m, b, V().copy(polo)); orientar(ABAJO, FRENTE, d1, V().copy(n).multiplyScalar(0.25).sub(d2), Ra); orientar(ABAJO, FRENTE, d2, V().copy(n).multiplyScalar(0.25).add(d1), Rb); }
export class Cuerpo {
  constructor(escena, equipo, T, { propio = false, rostro = null, persona = null } = {}) {
    this.propio = propio; const hum = persona && listo(persona), conCara = !hum && rostro && equipo === 'alfa'; this.md = medidas(); this.huesos = BIND.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; }); if (hum) this.encarnar(escena, persona, equipo); else this.maniqui(escena, equipo, T, conCara);
    this.P = this.md.P.map((p) => p.clone()); this.R = BIND.map(Q); this.J = Object.fromEntries([...new Set(REGION_SEG.flatMap((s) => [s[1], s[2]]))].map((k) => [k, V()]));
    this.fase = Math.random(); this.vel = V(); this.agach = 0; this.yaw = 0; this.yawP = 0; this.t = Math.random() * 9; this.ojo = V(); this.dolorT = 0; this.golpe = V(); this.flex = [cerrar(0.6), cerrar(0.6)]; this.pulso = 1; this.desvio = [0, 0]; this.volver = 0; this.lado = 0; this.pisada = [false, false]; this.mezcla = 0; this.alturaPie = [null, null];
    this.rostro = hum && !propio ? this.humano : null; this.manoMeta = [{ p: V(), q: Q() }, { p: V(), q: Q() }]; this.porte = { postura: 0, balanceo: 1, cadencia: 1, paso: 1 }; if (hum) { Object.assign(this.porte, this.humano.d.c.estilo); this.porte.paso = PASO[this.porte.marcha] || 1; }
  }
  encarnar(escena, persona, equipo) { const q = new THREE.Skeleton(this.huesos, []); this.esq = q; const h = (this.humano = new Humano(escena, persona, q, { propio: this.propio, equipo })); q.boneInverses = h.d.P.map((p) => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)); this.md = medidas(h.d.P, h.d.suela); this.md.suela = medirSuela(h.d); this.mallas = h.mallas; }
  maniqui(escena, equipo, T, conCara) {
    const propio = this.propio; this.niveles = [modelo('cuerpo', equipo), modelo(conCara ? 'abierta' : 'cabeza', equipo)];
    this.mat = mat({ vertexColors: true, map: T.tela.map, normalMap: T.tela.normalMap, normalScale: new THREE.Vector2(0.75, 0.75), roughness: 0.92 }, { cabVert: 'varying float vR;', vertice: 'vR=color.a; vColor=vec4(color.rgb*color.rgb,1.); vMapUv*=.0005; vNormalMapUv*=.0005;', cabFrag: 'varying float vR;', rug: 'roughnessFactor*=vR;' });
    this.esq = new THREE.Skeleton(this.huesos, BIND.map((p) => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)));
    this.mallas = this.niveles.map((q, i) => { const m = new THREE.SkinnedMesh(q[propio ? 0 : 1], i && propio ? Object.assign(this.mat.clone(), { colorWrite: false, depthWrite: false }) : this.mat); if (i && propio) { m.material.onBeforeCompile = this.mat.onBeforeCompile; m.material.customProgramCacheKey = this.mat.customProgramCacheKey; } m.bind(this.esq, new THREE.Matrix4().makeScale(ESCALA, ESCALA, ESCALA)); m.castShadow = true; m.receiveShadow = !(i && propio); m.frustumCulled = false; escena.add(m); return m; });
  }
  // Nivel de detalle según la distancia a la cámara; el campo de visión estrecho lo acerca
  detalle(cam) { if (this.humano) return this.humano.detalle(cam); if (this.propio) return; const d = cam.position.distanceTo(this.P[0]) * Math.tan((cam.fov * Math.PI) / 360) / 0.7; this.mallas.forEach((m, i) => { const N = NIVEL[i]; let k = 0; while (k < N.length && d > N[k] * (m.geometry === this.niveles[i][k] ? 1.1 : 1)) k++; m.geometry = this.niveles[i][k]; }); }
  visible(v) { if (this.humano) return this.humano.visible(v); this.mallas.forEach((m) => (m.visible = v)); this.rostro?.visible(v); }
  impacto(d, f) { this.golpe.addScaledVector(d, f); this.dolorT = 1; }

  // e: { pos, yaw, pitch, vel, agachado, cap, suelo(x,z), agarre: función que devuelve metas de manos tras conocer el ojo }
  posar(e, dt) {
    if (this.trapo) return this.posarTrapo(dt);
    const c = e.cap, P = this.P, R = this.R, D = this.md, G = this.porte; this.t += dt; this.agach = acercar(this.agach, e.agachado ? 1 : 0, 9, dt); this.vel.lerp(e.vel, 1 - Math.exp(-10 * dt)); const v = Math.hypot(this.vel.x, this.vel.z), m = parametrosMarcha(c, v, this.agach); const ic = (this.incl = acercar(this.incl || 0, e.inclina || 0, 12, dt)); const gc = G.cadencia * (e.lastre?.cadencia || 1); const pk = G.paso || 1; m.ciclo *= pk / gc; m.zancada *= pk / gc; /* los mayores dan pasos más cortos */ this.lastre = acercar(this.lastre || 0, (e.lastre?.encorva || 0) + 0.05 * (e.fatiga || 0), 3, dt); this.fase = (this.fase + dt / m.ciclo) % 1; const anda = suave(0.08, 0.5, v); this.golpe.multiplyScalar(Math.exp(-6 * dt)); this.dolorT = Math.max(0, this.dolorT - dt * 1.2);
    // La pelvis sigue a la mirada con retraso cuando el personaje está quieto
    const dy = angulo(e.yaw - this.yaw); this.yaw += v > 0.3 ? dy * (1 - Math.exp(-9 * dt)) : Math.abs(dy) > 0.75 ? dy * (1 - Math.exp(-5 * dt)) : 0; this.yaw = angulo(this.yaw);
    const s = Math.sin(this.yaw), k = Math.cos(this.yaw), ad = V(-s, 0, -k), der = V(k, 0, -s), dir = v > 0.05 ? V(this.vel.x / v, 0, this.vel.z / v) : ad.clone(), F = this.fase * Math.PI * 2, res = Math.sin(this.t * (1.3 + 3.2 * c.respiracion)) * (0.004 + 0.012 * c.respiracion), tm = (f, a) => (Math.sin(this.t * f) + Math.sin(this.t * f * 1.71 + 2)) * a * c.temblor;
    const cargaI = Math.cos(F - 0.6) * anda, y0 = mez(PISO.on && !e.aire && this.alturaPie?.[0] != null && this.alturaPie[1] != null ? Math.min(this.alturaPie[0], this.alturaPie[1]) : e.pos.y, this.y0 ?? e.pos.y, Math.exp(-(e.aire ? 60 : 14) * dt)); this.y0 = y0; this.aterriza = Math.max(0, (this.aterriza || 0) - dt * 3.2); const encoge = 0.13 * Math.sin(Math.min(1, this.aterriza) * Math.PI) + 0.36 * this.agach + 0.05 * c.encorvado + 0.02 + 0.012 * G.postura + 0.25 * (this.lastre || 0);
    const sen = (this.sent = acercar(this.sent || 0, e.sentado ? 1 : 0, 3.2, dt)); const rod_ = this.propio ? 0 : (1 - (e.armado || 0)) * (1 - sen) * (1 - anda); /* sin arma en las manos: rodilla en tierra */ const cad = P[0].set(e.pos.x, y0 + D.cadera + (0.009 + pelvis(this.fase) * Math.min(1, m.zancada / 1.32)) * anda * (1 - m.correr) - (encoge + 0.17 * rod_ * this.agach) * (1 - sen) - m.rebote * anda * (0.5 + 0.5 * Math.cos(F * 2 - 0.6)) - Math.abs(m.caida) * anda * 0.5 * (1 - Math.sign(m.caida || 1) * cargaI), e.pos.z).addScaledVector(der, -cargaI * m.vaiven + 0.05 * (c.cojeraI - c.cojeraD)).addScaledVector(ad, 0.06 * this.agach * -1 - 0.02 - 0.15 * Math.sin(ic)); cad.y -= 0.05 * ic;
    if (sen > 0.001) { cad.y = mez(cad.y, y0 + (e.asiento || 0.46) + 0.115, sen); cad.addScaledVector(ad, -0.02 * sen); }
    // Los pies se fijan antes que la pierna: la pelvis baja lo justo para alcanzarlos y el talón se alza girando sobre la punta
    const pasos = [0, 1].map((i) => { const sg = i ? 1 : -1, p = pie(this.fase + (i ? m.desfase : 0), i ? m.apoyoD : m.apoyoI, i ? m.alzaD : m.alzaI, v, m.ciclo, m.correr), reposo = (i ? 0.05 : -0.09) - (i ? 0.16 - 0.76 * rod_ : -0.04 + 0.20 * rod_) * this.agach - (i ? 0.47 : 0.40) * sen, tip = p.giro * anda + (0.35 + 0.75 * rod_) * this.agach * i * (1 - anda), [px, py] = anda > 0.99 ? [p.dx, p.y] : pivote(tip), yp = this.yaw - sg * 0.12;
      const base = V(e.pos.x, 0, e.pos.z).addScaledVector(der, sg * mez(0.13, 0.085, anda) * (0.45 + 5.5 * Math.abs(D.mus[i].x))).addScaledVector(dir, p.adelante * anda).addScaledVector(ad, -reposo * (1 - anda) - 0.02 * anda);
      // Ancla: al pisar, el punto de apoyo y el giro del pie quedan fijos en el mundo hasta que se levanta. Parado, si el cuerpo se aleja, da un pasito
      const L = (this.ancla ||= [{ w: V(), o: V(), d: 0, y: 0, si: 0, t: 0 }, { w: V(), o: V(), d: 0, y: 0, si: 0, t: 0 }])[i], otro = this.ancla[1 - i]; let yaP = yp, sube = 0;
      if (PISO.on && !e.aire && !(this.volver > 0)) { const quieto = anda < 0.3, firme = (quieto ? L.t <= 0 : p.apoyado); if (quieto && L.t > 0) { L.t -= dt / 0.34; sube = 0.045 * Math.sin(Math.PI * lim(1 - L.t)); } else if (!quieto) L.t = 0;
        if (firme) { if (!L.si) { L.si = 1; L.w.copy(base).add(L.o); L.y = yp + L.d; L.b = asienta(L.w, L.y, (x, z) => { const h = e.suelo(x, z); return Math.abs(h - e.pos.y) > 0.45 ? e.pos.y : h; }, D.suela); } if (L.b) { const k = 1 - Math.exp(-22 * dt), dx = L.b[0] * k, dz = L.b[1] * k; L.w.x += dx; L.w.z += dz; L.b[0] -= dx; L.b[1] -= dz; if (Math.hypot(L.b[0], L.b[1]) < 0.002) L.b = null; } L.o.subVectors(L.w, base); L.d = angulo(L.y - yp); const f = L.o.length(), max = quieto ? 0.09 : 0.16; if (quieto && (f > max || Math.abs(L.d) > 0.42) && otro.t <= 0) { L.t = 1; L.si = 0; } else if (f > (quieto ? 0.30 : max)) { L.o.multiplyScalar((quieto ? 0.30 : max) / f); L.w.copy(base).add(L.o); } if (Math.abs(L.d) > 0.75) { L.d = Math.sign(L.d) * 0.75; L.y = yp + L.d; } }
        else { L.si = 0; const k = Math.exp(-(quieto ? 11 : 13) * dt); L.o.multiplyScalar(k); L.d *= k; } base.add(L.o); yaP = yp + L.d; } else { L.si = 0; L.o.set(0, 0, 0); L.d = 0; }
      // Terreno bajo talón y punta: altura e inclinación del tobillo
      const fx = -Math.sin(yaP), fz = -Math.cos(yaP), alt = (x, z) => { const h = e.suelo(x, z); return Math.abs(h - e.pos.y) > 0.45 ? e.pos.y : h; }, ta = PISO.on ? alt(base.x - fx * 0.05, base.z - fz * 0.05) : 0, pu = PISO.on ? alt(base.x + fx * 0.13, base.z + fz * 0.13) : 0, me = PISO.on ? alt(base.x + fx * 0.05, base.z + fz * 0.05) : e.suelo(base.x, base.z); this.rampa ||= [0, 0]; this.rampa[i] = acercar(this.rampa[i], PISO.on && !e.aire ? lim(Math.atan2(pu - ta, 0.18), -0.45, 0.45) : 0, 16, dt);
      const q = base.addScaledVector(t1.set(fx, 0, fz), px); let su = Math.max(me, ta + (pu - ta) * 0.28); if (e.aire) su = e.pos.y + 0.05 + 0.07 * i; else if (Math.abs(su - e.pos.y) > 0.45) su = e.pos.y;
      this.alturaPie[i] = this.alturaPie[i] == null ? su : acercar(this.alturaPie[i], su, 18, dt); q.y = this.alturaPie[i] + sube + D.tob + py - 0.022 * i * rod_ * this.agach + (anda > 0.99 ? 0 : p.alto * anda); const giroP = Q().setFromEuler(new THREE.Euler(this.rampa[i] - tip, yaP, 0, 'YXZ')); if (PISO.on && !e.aire) { const c = contacto(q, giroP, D.tob, alt, D.suela), firme = (anda < 0.3 ? L.t <= 0 : p.apoyado); if (c > 0 || firme) q.y += c; } const hx = Math.hypot(q.x - cad.x - der.x * D.mus[i].x, q.z - cad.z - der.z * D.mus[i].x); cad.y = Math.max(cad.y - 0.14, Math.min(cad.y, q.y - D.mus[i].y + Math.sqrt(Math.max(0.2, D.largo - hx * hx)))); return { q, p, tip, giroP, ya: yaP, apoyo: PISO.on && anda < 0.3 ? L.t <= 0 : p.apoyado }; });
    const tor = -0.42, frente = this.vel.dot(ad), lat = this.vel.dot(der), inc = m.inclinacion * (0.55 + 0.45 * lim(frente / 3, -0.6, 1)); const qc = R[0].setFromEuler(new THREE.Euler(-inc * 0.35 - 0.62 * ic - this.golpe.z * 0.2, this.yaw - 0.075 * Math.cos(F) * anda, (m.caida * 1.6 + 0.045) * cargaI * 1 + 0.12 * (c.cojeraI - c.cojeraD), 'YXZ'));
    const dq = lim(angulo(e.yaw - this.yaw), -1, 1), lean = e.pitch * (e.pitch < 0 && this.propio ? 0.02 : 0.32), qp = R[2].setFromEuler(new THREE.Euler(-inc - 1.12 * ic - 0.20 * this.agach * rod_ - 0.16 * G.postura - (this.lastre || 0) + lean - this.golpe.length() * 0.12 * this.dolorT + tm(3.1, 0.004), this.yaw + dq * 0.85 + tor * e.armado + 0.07 * Math.cos(F - 0.2) * anda, -lat * 0.02 - 0.09 * (c.cojeraI - c.cojeraD) - 0.12 * (c.brazoI - c.brazoD), 'YXZ')); R[1].copy(qc).slerp(qp, 0.5);
    P[1].copy(D.abd).applyQuaternion(qc).add(cad); P[2].copy(D.pec).applyQuaternion(R[1]).add(P[1]); P[2].y += res; P[3].copy(D.cab).applyQuaternion(qp).add(P[2]).addScaledVector(this.golpe, 0.03);
    R[3].setFromEuler(new THREE.Euler(e.pitch * 0.85 + (this.humano && !this.propio ? this.humano.cara.cabY : 0) - 0.1 * c.dolor * this.dolorT, (e.miraY ?? e.yaw) - (this.humano && !this.propio && !e.sinCara ? this.humano.cara.cabX : 0), 0.1 * c.cabeza + tm(2, 0.01), 'YXZ')); this.ojo.set(0, 0.125, -0.085).applyQuaternion(R[3]).add(P[3]); if (this.propio) this.ojo.set(0, 0.13, -0.1).applyEuler(new THREE.Euler(e.pitch * 0.25, e.yaw, 0, 'YXZ')).add(P[3]).addScaledVector(ad, 0.05 * suave(-0.4, -1.1, e.pitch) + 0.05 * this.agach);
    // Piernas
    for (let i = 0; i < 2; i++) {
      const sg = i ? 1 : -1, h = 10 + i * 3, { q, p, tip, ya } = pasos[i], a = P[h].copy(D.mus[i]).applyQuaternion(qc).add(cad);
      const polo = ad.clone().addScaledVector(der, sg * (0.12 + 0.25 * this.agach)); ik(a, q, D.P1, D.P2, polo, P[h + 1]); P[h + 2].copy(q);
      pierna(a, P[h + 1], q, polo, R[h], R[h + 1]); R[h + 2].copy(pasos[i].giroP);
      const ap = p.apoyado || anda < 0.3; if (ap && !this.pisada[i] && anda > 0.4) this.alPisar?.(q, i, v); this.pisada[i] = ap;
    }
    this.pasos = pasos;
    // Brazos: las manos van a su agarre; si el brazo está lesionado cae y se protege
    const ho = [4, 7].map((h, i) => P[h].set(D.hom[i].x, D.hom[i].y - 0.03 * (i ? c.brazoD : c.brazoI) + res * 1.4, D.hom[i].z).applyQuaternion(qp).add(P[2])); const ag = e.agarre?.(this) || null;
    for (let i = 0; i < 2; i++) {
      const h = 4 + i * 3, sg = i ? 1 : -1, M = this.manoMeta[i], a = ag?.[i];
      if (a) { M.p.copy(a.p); M.q.copy(a.q); } else { const rc = m.correr * anda, bal = Math.cos(F - 0.25 + 0.9 * rc + (i ? 0 : Math.PI)) * anda * (0.16 + 0.2 * m.correr) * G.balanceo, les = i ? c.brazoD : c.brazoI; M.p.set((Math.abs(D.hom[i].x) + 0.02) * sg, D.hom[i].y - mez(0.505 * D.brazo, 0.30, rc) + mez(0.35 * bal * bal, 0.55 * bal, rc), mez(-0.05 - bal, -0.17 - 0.75 * bal, rc)).lerp(V(0.05 * sg, -0.16, -0.24), les).applyQuaternion(qp).add(P[2]); const f = V((0.05 + 0.3 * rc) * -sg, mez(-1, 0.25 + 0.8 * bal, rc), mez(-0.25 - bal, -1, rc)).applyQuaternion(qp).normalize(), pal = V(-sg, 0, 0.1).applyQuaternion(qp); orientar(X[i], ABAJO, f, pal, M.q); }
      if (!a && this.agach > 0.02 && !e.armado && !sen) { const k = suave(0.1, 0.9, this.agach) * (1 - anda) * (1 - (i ? c.brazoD : c.brazoI)), rod = P[11 + i * 3], mu = P[10 + i * 3]; t1.copy(rod).lerp(mu, 0.12).y += 0.075; M.p.lerp(t1, k); const d2 = V().subVectors(rod, mu).normalize().addScaledVector(V(0, -1, 0), 0.25).normalize(), q2 = Q(); orientar(X[i], ABAJO, d2, V(0, -1, 0).addScaledVector(d2, d2.y).normalize(), q2); M.q.slerp(q2, k); }
      if (!a) { M.p.x += tm(7 + i, 0.0016); M.p.y += tm(8.3 - i, 0.0016); } const polo = (a ? V(sg * 0.55, -1, 0.35) : V(sg * 0.3, -0.12, 1)).applyQuaternion(R[2]); if (a) { const d = t1.subVectors(M.p, ho[i]), l = d.length(), falta = l - (D.L1 + D.L2) * 0.985; if (falta > 0) ho[i].addScaledVector(d, Math.min(0.075, falta) / l); } /* el omóplato se adelanta para llegar */ ik(ho[i], M.p, D.L1, D.L2, polo, P[h + 1]); if (ANATOMIA.value) { omoplato(ho[i], P[h + 1], R[2], sg, D.brazo); if (a) M.p.copy(a.p); ik(ho[i], M.p, D.L1, D.L2, polo, P[h + 1]); } P[h + 2].copy(M.p); R[h + 2].copy(M.q); this.desvio[i] = a ? M.p.distanceTo(a.p) : 0; this.pulso = 1 - Math.exp(-22 * dt); this.brazo(i, polo); this.dedos(i, a?.flex || (m.correr * anda > 0.4 ? CORRE : SUELTA));
    }
    this.articulaciones();
    if (this.volver > 0) { this.volver = Math.max(0, this.volver - dt / 1.4); const w = suave(0, 1, this.volver); for (let i = 0; i < 46; i++) { P[i].lerp(this.vP[i], w); R[i].slerp(this.vR[i], w); } }
    this.escribir();
  }
  // el húmero gira con el plano en que dobla el codo (nunca se retuerce al pasar de 90°) y el antebrazo reparte la pronación de la mano
  brazo(i, polo) { const h = 4 + i * 3, P = this.P, R = this.R, { d1, d2, n } = plano(P[h], P[h + 1], P[h + 2], V().copy(polo).negate()); orientar(X[i], FRENTE, d1, V().copy(n).multiplyScalar(0.25).add(d2), R[h]); const f = V().copy(n).multiplyScalar(0.25).sub(d1); f.addScaledVector(d2, -f.dot(d2)).normalize(); orientar(X[i], FRENTE, d2, V(0, 0, -1).applyQuaternion(R[h + 2]).lerp(f, 0.35), R[h + 1]); }
  dedos(m, meta) { const F = this.flex[m]; for (let i = 0; i < 16; i++) F[i] = mez(F[i], meta[i], this.pulso); falanges(m, F, this.R[m ? 9 : 6], this.P[m ? 9 : 6], (k, f, p, q) => { if (f < 3) { const i = nHueso(m, k, f); this.P[i].copy(p); this.R[i].copy(q); } }); }
  articulaciones() { const { J, P, R } = this; J.cad.copy(P[0]); J.cue.set(0, 0.13, 0).applyQuaternion(R[2]).add(P[2]); J.cab.set(0, 0.09, 0).applyQuaternion(R[3]).add(P[3]); J.cima.set(0, 0.2, 0).applyQuaternion(R[3]).add(P[3]); for (const [k, i] of [['I', 0], ['D', 1]]) { const a = 4 + i * 3, l = 10 + i * 3; J['ho' + k].copy(P[a]); J['co' + k].copy(P[a + 1]); J['mu' + k].copy(P[a + 2]); J['pu' + k].set(i ? 0.09 : -0.09, 0, 0).applyQuaternion(R[a + 2]).add(P[a + 2]); J['ca' + k].copy(P[l]); J['ro' + k].copy(P[l + 1]); J['to' + k].copy(P[l + 2]); } }
  escribir() { for (let i = 0; i < 46; i++) { const b = this.huesos[i]; b.matrixWorld.compose(this.P[i], this.R[i], UNO); } this.humano?.musculos(this.P, this.R); }

  // ---------- ragdoll
  caer(empuje, mundo) { if (this.trapo) return; const x = {}, a = {}; for (const k of RP) { x[k] = this.J[k].clone(); a[k] = this.J[k].clone().addScaledVector(this.vel, -1 / 60).addScaledVector(empuje, (k === 'cab' || k === 'cue' ? -1.3 : -0.7) / 60); } this.trapo = { x, a, l: RL.map(([p, q]) => { const d = { co: this.md.L1, mu: this.md.L2, ro: this.md.P1, to: this.md.P2 }[q.slice(0, 2)]; return [p, q, d || this.J[p].distanceTo(this.J[q])]; }), t: 0, mundo, quieto: 0, res: 0 }; }
  levantarse() { if (!this.trapo) return; this.vP = this.P.map((p) => p.clone()); this.vR = this.R.map((r) => r.clone()); this.trapo = null; this.volver = 1; this.y0 = null; this.y0 = undefined; this.alturaPie = [null, null]; }
  posarTrapo(dt) {
    const T = this.trapo, { x, a, mundo } = T; T.t += dt; T.res += dt;
    if (T.quieto < 1.2 || T.arrastre) while (T.res > 1 / 60) {
      T.res -= 1 / 60; let mov = 0; const tono = Math.max(0, 1 - T.t / 0.9);
      for (const k of RP) { const p = x[k], q = a[k], vx = (p.x - q.x) * 0.985, vy = (p.y - q.y) * 0.985, vz = (p.z - q.z) * 0.985; mov += Math.abs(vx) + Math.abs(vy) + Math.abs(vz); q.copy(p); p.x += vx; p.y += vy - (9.8 * (k[0] === 't' ? 1 : 1 - 0.62 * tono)) / 3600; p.z += vz; }
      if (tono > 0) for (const s of 'ID') { x['ro' + s].y += 0.0022 * tono; x['mu' + s].lerp(x.cue, 0.018 * tono); } // reflejo: encoge rodillas y protege el pecho
      if (T.arrastre) { for (const k of ['cue', 'hoI', 'hoD']) x[k].lerp(t1.copy(T.arrastre).add(t2.copy(x[k]).sub(x.cue)), 0.35); T.quieto = 0; }
      for (let it = 0; it < 8; it++) {
        if (it < 6) limites(x, this.md.P1, this.md.P2);
        for (const [p, q, l] of T.l) { const A = x[p], C = x[q], d = t1.subVectors(C, A), n = d.length() || 1e-4, e = (n - l) / n / 2; A.addScaledVector(d, e); C.addScaledVector(d, -e); }
        for (const [p, q, l] of [['caI', 'toI', 0.42], ['caD', 'toD', 0.42], ['hoI', 'muI', 0.2], ['hoD', 'muD', 0.2], ['roI', 'roD', 0.14], ['cab', 'caI', 0.5], ['cab', 'caD', 0.5]]) { const A = x[p], C = x[q], d = t1.subVectors(C, A), n = d.length() || 1e-4; if (n < l) { const e = (n - l) / n / 2; A.addScaledVector(d, e); C.addScaledVector(d, -e); } }
        RP.forEach((k, i) => { const p = x[k], s = mundo.suelo(p.x, p.z) + RR[i]; if (p.y < s) { p.y = s; a[k].x = mez(a[k].x, p.x, 0.35); a[k].z = mez(a[k].z, p.z, 0.35); a[k].y = p.y; } });
      }
      if (T.t < 3 || T.arrastre) RP.forEach((k, i) => { const p = x[k], q = { x: p.x, y: p.y - 0.4, z: p.z }; mundo.chocar(q, RR[i], 0.5); p.x = q.x; p.z = q.z; });
      T.quieto = mov < 0.02 ? T.quieto + 1 / 60 : 0;
    }
    const P = this.P, R = this.R, ce = P[0].addVectors(x.caI, x.caD).multiplyScalar(0.5), der = V().subVectors(x.caD, x.caI).normalize(), arr = V().subVectors(x.cue, ce).normalize(), f = V().crossVectors(der, arr).negate(); const eje = (r, u, q) => { const z = V().crossVectors(r, u).normalize(), y = V().crossVectors(z, r); return q.setFromRotationMatrix(m4.makeBasis(r, y, z)); };
    ce.addScaledVector(arr, 0.05); eje(der, arr, R[0]); const dh = V().subVectors(x.hoD, x.hoI).normalize(); eje(dh, arr, R[2]); R[1].copy(R[0]).slerp(R[2], 0.5); P[1].copy(this.md.abd).applyQuaternion(R[0]).add(ce); P[2].copy(x.cue).add(t1.set(0, -0.13, 0).applyQuaternion(R[2])); P[2].addScaledVector(f, this.vivo ? Math.sin(T.t * 2.2) * 0.006 : 0); P[3].copy(this.md.cab).applyQuaternion(R[2]).add(P[2]); const ca = V().subVectors(x.cab, P[3]).normalize(); eje(dh.clone().addScaledVector(ca, -dh.dot(ca)).normalize(), ca, R[3]); this.ojo.set(0, 0.125, -0.085).applyQuaternion(R[3]).add(P[3]);
    for (const [i, s] of [[0, 'I'], [1, 'D']]) { const h = 4 + i * 3, l = 10 + i * 3; P[h].copy(x['ho' + s]); P[h + 1].copy(x['co' + s]); P[h + 2].copy(x['mu' + s]); P[l].copy(x['ca' + s]); P[l + 1].copy(x['ro' + s]); P[l + 2].copy(x['to' + s]); const d = V().subVectors(P[h + 2], P[h + 1]).normalize(); orientar(X[i], ABAJO, d, t1.copy(f).negate().clone(), R[h + 2]); const polo = V().subVectors(P[h + 1], V().addVectors(P[h], P[h + 2]).multiplyScalar(0.5)); if (polo.lengthSq() < 1e-4) polo.copy(arr); this.brazo(i, polo); this.dedos(i, FLOJA); const pr = V().subVectors(P[l + 1], V().addVectors(P[l], P[l + 2]).multiplyScalar(0.5)); if (pr.lengthSq() < 9e-4) pr.copy(f); pr.normalize(); orientar(ABAJO, FRENTE, V().subVectors(P[l + 1], P[l]).normalize(), pr, R[l]); orientar(ABAJO, FRENTE, V().subVectors(P[l + 2], P[l + 1]).normalize(), pr, R[l + 1]); R[l + 2].copy(R[l + 1]).multiply(qb.setFromAxisAngle(X[1], -0.4)); }
    this.articulaciones(); this.escribir();
  }
}
Object.assign(Cuerpo.prototype, { md: medidas(), porte: { postura: 0, balanceo: 1, cadencia: 1 } });
// Metas de las manos: eje de los dedos, palma y punto de agarre en el espacio de un objeto
export function agarre(i, punto, dedos, palma, q, pos, curl, indice) { const f = V(...dedos).normalize(), p = V(...palma); p.addScaledVector(f, -p.dot(f)).normalize(); const h = orientar(X[i], ABAJO, f, p, Q()).premultiply(q); const w = V(...punto).applyQuaternion(q).add(pos).sub(V(i ? 0.078 : -0.078, -0.027, 0).applyQuaternion(h)); return { p: w, q: h, flex: cerrar(curl, indice) }; }
// Lo mismo a partir de un contacto ya resuelto por la fábrica (nucleo/contactos.js)
export function asir(c, q, pos, dz = 0) { return { p: V(c.p[0], c.p[1], c.p[2] + dz).applyQuaternion(q).add(pos), q: new THREE.Quaternion(...c.q).premultiply(q), flex: c.flex }; }
export const entre = (a, b, t) => { const flex = new Float32Array(16); for (let i = 0; i < 16; i++) flex[i] = mez(a.flex[i], b.flex[i], t); return { p: a.p.clone().lerp(b.p, t), q: a.q.clone().slerp(b.q, t), flex }; };
