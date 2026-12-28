// Convierte cada entidad en mallas. Geometría en metros: X = x, Y = altura, Z = -y. UV en metros.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as G from './geometria.js';
import * as D from './derivado.js';
const { suma, resta, izq, uni, dist, punto } = G, K = .001;

// Acumula caras por material y luego hace una malla de cada uno
export class Obra {
  constructor() { this.m = new Map(); this.extra = []; }
  b(k) { let o = this.m.get(k); if (!o) this.m.set(k, o = { p: [], n: [], u: [], i: [] }); return o; }
  // Polígono plano 3D en mm [x, y, z]; u y v son direcciones para el patrón
  cara(k, pts, hoyos = [], dir) {
    const o = this.b(k), n = [0, 0, 0]; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); } const l = Math.hypot(...n); if (l < 1e-3) return; n.forEach((_, i) => n[i] /= l);
    let U = dir ? [...dir, 0] : Math.abs(n[2]) > .99 ? [1, 0, 0] : [-n[1], n[0], 0]; const lu = Math.hypot(...U) || 1; U = U.map(v => v / lu); const V = [n[1] * U[2] - n[2] * U[1], n[2] * U[0] - n[0] * U[2], n[0] * U[1] - n[1] * U[0]], P = q => [q[0] * U[0] + q[1] * U[1] + q[2] * U[2], q[0] * V[0] + q[1] * V[1] + q[2] * V[2]], b0 = o.p.length / 3, all = [pts, ...hoyos].flat();
    for (const q of all) { const [s, t] = P(q); o.p.push(q[0] * K, q[2] * K, -q[1] * K); o.n.push(n[0], n[2], -n[1]); o.u.push(s * K, t * K); }
    if (!hoyos.length && pts.length === 4 && G.convexo(pts.map(P))) o.i.push(b0, b0 + 1, b0 + 2, b0, b0 + 2, b0 + 3); else { const v = a => a.map(q => new T.Vector2(...P(q))); for (const t of T.ShapeUtils.triangulateShape(v(pts), hoyos.map(v))) o.i.push(...t.map(i => b0 + i)); }
  }
  // Prisma vertical entre z0 y z1 (mm). lat puede ser función(i) → material
  prisma(k, g, z0, z1, { hoyos = [], arriba = k, abajo = k, lat = () => k } = {}) {
    if (G.areaP(g) < 0) g = g.slice().reverse(); if (abajo) this.cara(abajo, g.map(p => [...p, z0]).reverse(), hoyos.map(h => h.map(p => [...p, z0]).reverse())); if (arriba) this.cara(arriba, g.map(p => [...p, z1]), hoyos.map(h => h.map(p => [...p, z1])));
    g.forEach((a, i) => { const b = g[(i + 1) % g.length], m = lat(i); if (m && dist(a, b) > .01) this.cara(m, [[...a, z0], [...b, z0], [...b, z1], [...a, z1]]); });
    for (let h of hoyos) { if (G.areaP(h) > 0) h = h.slice().reverse(); h.forEach((a, i) => { const b = h[(i + 1) % h.length]; if (dist(a, b) > .01) this.cara(k, [[...a, z0], [...b, z0], [...b, z1], [...a, z1]]); }); }
  }
  // Caja orientada: p centro en planta, t dirección del ancho
  caja(k, p, t, w, d, z0, z1) { const n = izq(t), q = (a, b) => suma(suma(p, t, a * w / 2), n, b * d / 2); this.prisma(k, [q(-1, -1), q(1, -1), q(1, 1), q(-1, 1)], z0, z1); }
  // Barra de sección cuadrada entre dos puntos 3D
  barra(k, a, b, s) { const h = dist(a, b), L = Math.hypot(h, b[2] - a[2]); if (L < 1) return; const g = new T.BoxGeometry(s * K, s * K, L * K); const m = new T.Matrix4(), A = new T.Vector3(a[0], a[2], -a[1]), B = new T.Vector3(b[0], b[2], -b[1]); m.lookAt(A, B, Math.abs(b[2] - a[2]) > h * 20 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0)); m.setPosition(A.add(B).multiplyScalar(K / 2)); this.geo(k, g.applyMatrix4(m)); }
  geo(k, g) { const o = this.b(k), b = o.p.length / 3, n = g.attributes.position.count; o.p.push(...g.attributes.position.array); o.n.push(...g.attributes.normal.array); o.u.push(...g.attributes.uv.array); for (let i = 0; i < (g.index ? g.index.count : n); i++) o.i.push(b + (g.index ? g.index.array[i] : i)); }
  grupo(mat, sombra = true) { const g = new T.Group(); for (const [k, o] of this.m) { const e = new T.BufferGeometry(); e.setAttribute('position', new T.Float32BufferAttribute(o.p, 3)); e.setAttribute('normal', new T.Float32BufferAttribute(o.n, 3)); e.setAttribute('uv', new T.Float32BufferAttribute(o.u, 2)); e.setIndex(o.i); const m = mat(k), x = new T.Mesh(e, m); x.castShadow = sombra && !m.transparent; x.receiveShadow = true; g.add(x); } this.extra.forEach(x => g.add(x)); return g; }
}

// Qué acabado lleva cada lado del muro: manda el del muro, luego el del cuarto, luego el general
export function acabados(M, m) {
  const c = D.camino(m), q = c.en(c.L / 2), n = izq(q.t), A = M.d.acab, E = D.espacios(M, m.niv), r = s => { const p = suma(q.p, n, s * (m.e / 2 + 30)), e = E.find(x => G.dentro(p, x.eje) && !x.hoyos.some(h => G.dentro(p, h))); return e ? e.ent?.pared || A.int : A.ext; };
  return [m.mi || r(1), m.md || r(-1)];
}
export function muro(M, m, o) {
  const H = M.altoDe(m), z = M.nivel(m.niv).z + m.z, ms = M.en(m.niv, 'muro'), U = D.uniones(ms), u = U.get(m.id), hs = M.en(m.niv, 'hueco').filter(h => h.muro === m.id), t = D.tramosMuro(m, hs, H), c = t.c, cr = m.clase === 'cristal', [mi, md] = cr ? ['cristal', 'cristal'] : acabados(M, m), L = (s, q) => D.lado(m, c, U, s, q), f = (k, a, b, z0, z1) => o.cara(k, [[...a, z + z0], [...b, z + z0], [...b, z + z1], [...a, z + z1]]), canto = mi;
  if (cr) { const n = Math.max(1, Math.round(c.L / 1200)); for (let i = 0; i <= n; i++) { const q = c.en(Math.min(c.L - 25, Math.max(25, c.L * i / n))); o.caja('acero-negro', q.p, q.t, 50, 60, z, z + H); } }
  t.r.forEach((r, i) => { const a = L(r.s0, 1), b = L(r.s1, 1), d = L(r.s0, -1), e = L(r.s1, -1), pv = t.r[i - 1], nx = t.r[i + 1];
    for (const [z0, z1] of r.l) { f(mi, b, a, z0, z1); f(md, d, e, z0, z1); const g = [d, e, ...(!nx && u.nb ? [u.nb] : []), b, a, ...(!pv && u.na ? [u.na] : [])]; o.cara(z1 < H ? canto : mi, g.map(p => [...p, z + z1])); o.cara(canto, g.map(p => [...p, z + z0]).reverse());
      const cant = (v, p, q, extremo) => { if (extremo) { f(canto, p, q, z0, z1); return; } let l = [[z0, z1]]; for (const [x, y] of v.l) l = l.flatMap(([s, w]) => [[s, Math.min(w, x)], [Math.max(s, y), w]].filter(k => k[1] - k[0] > .1)); l.forEach(([s, w]) => f(canto, p, q, s, w)); };
      if (pv) cant(pv, a, d); else if (u.xa) cant(null, a, d, 1); if (nx) cant(nx, e, b); else if (u.xb) cant(null, e, b, 1); } });
}
export function hueco(M, h, o) {
  const q = D.hueco(M, h); if (!q) return; const m = q.m, z = M.nivel(m.niv).z + m.z + h.z, H = Math.min(h.h, M.altoDe(m) - h.z), pt = D.esPuerta(h), F = h.mat || (pt ? 'roble' : 'acero-negro'), P = (s, d) => suma(suma(q.p, q.t, s), q.n, d), w = h.w, c = 45, E = m.e, J = (s, d, an, fo, z0, z1, k = F) => o.caja(k, P(s, d), q.t, an, fo, z + z0, z + z1);
  if (h.k === 'abertura') return; if (h.k !== 'bloque') { const fo = Math.min(E + 20, 180); J(-w / 2 + c / 2, 0, c, fo, 0, H); J(w / 2 - c / 2, 0, c, fo, 0, H); J(0, 0, w - 2 * c, fo, H - c, H); if (!pt) J(0, 0, w - 2 * c, fo, 0, c); }
  const W = w - 2 * c, T0 = H - c, hoja = (org, s, an, ab, k) => { const a = (ab ? 82 : 0) * Math.PI / 180 * h.lado * s, v = G.gira([q.t[0] * s, q.t[1] * s], a), p = suma(suma(q.p, q.t, org), q.n, h.lado * (E / 2 - 20)); const ce = suma(p, v, an / 2); o.caja(k, ce, v, an, 40, z + 8, z + T0); o.caja('acero', suma(suma(p, v, an - 70), izq(v), 0), v, 110, 110, z + 990, z + 1010); };
  const vid = (s, d, an, z0, z1, fr = 40) => { J(s, d, an - 2 * fr, 8, z0 + fr, z1 - fr, 'cristal'); J(s, d, an, 30, z0, z0 + fr, h.mat || 'acero-negro'); J(s, d, an, 30, z1 - fr, z1, h.mat || 'acero-negro'); J(s - an / 2 + fr / 2, d, fr, 30, z0, z1, h.mat || 'acero-negro'); J(s + an / 2 - fr / 2, d, fr, 30, z0, z1, h.mat || 'acero-negro'); };
  switch (h.k) {
    case 'puerta': hoja(h.mano > 0 ? -W / 2 : W / 2, h.mano > 0 ? 1 : -1, W, 1, F); break;
    case 'doble': hoja(-W / 2, 1, W / 2, 1, F); hoja(W / 2, -1, W / 2, 1, F); break;
    case 'corrediza': vid(-W / 4, 18, W / 2 + 40, 5, T0); vid(W / 4, -18, W / 2 + 40, 5, T0); break;
    case 'closet': J(-W / 4, 18, W / 2 + 20, 25, 5, T0); J(W / 4, -18, W / 2 + 20, 25, 5, T0); break;
    case 'garaje': for (let i = 0; i < 5; i++) J(0, 0, W, 40, T0 * i / 5 + 6, T0 * (i + 1) / 5 - 4, h.mat || 'aluminio'); break;
    case 'porton': for (let i = 0; i <= Math.round(W / 120); i++) J(-W / 2 + W * i / Math.round(W / 120), 0, 25, 25, 40, T0, h.mat || 'acero-negro'); J(0, 0, W, 35, 60, 100, h.mat || 'acero-negro'); J(0, 0, W, 35, T0 - 60, T0 - 20, h.mat || 'acero-negro'); break;
    case 'ventana': vid(-W / 4, 14, W / 2 + 25, c, T0, 35); vid(W / 4, -14, W / 2 + 25, c, T0, 35); break;
    case 'proyectante': { const n = Math.max(1, Math.round(W / 700)); for (let i = 0; i < n; i++) vid(-W / 2 + W * (i + .5) / n, 0, W / n, c, T0, 45); break; }
    case 'panoramica': { const n = Math.max(1, Math.round(W / 1800)); for (let i = 0; i < n; i++) vid(-W / 2 + W * (i + .5) / n, 0, W / n, c, T0, 30); break; }
    case 'persiana': { const n = Math.max(3, Math.round((T0 - c) / 95)), v = Math.max(1, Math.round(W / 750)); for (let i = 1; i < v; i++) J(-W / 2 + W * i / v, 0, 35, 60, c, T0); for (let i = 0; i < n; i++) { const y = c + (T0 - c) * (i + .5) / n, a = P(-W / 2, 0), b = P(W / 2, 0), N = q.n; const d = 34; o.cara('aluminio', [[...suma(a, N, -d), z + y - d], [...suma(b, N, -d), z + y - d], [...suma(b, N, d), z + y + d], [...suma(a, N, d), z + y + d]]); o.cara('aluminio', [[...suma(a, N, d), z + y + d], [...suma(b, N, d), z + y + d], [...suma(b, N, -d), z + y - d], [...suma(a, N, -d), z + y - d]]); } break; }
    case 'bloque': { const a = Math.max(1, Math.round(w / 200)), b = Math.max(1, Math.round(H / 200)); for (let i = 0; i <= a; i++) J(-w / 2 + w * i / a, 0, 28, E * .9, 0, H, h.mat || 'hormigon'); for (let j = 0; j <= b; j++) J(0, 0, w, E * .9, Math.max(0, H * j / b - 14), Math.min(H, H * j / b + 14), h.mat || 'hormigon'); break; }
  }
}
export function pisoCuarto(M, c, o) { const z = M.nivel(c.niv).z; o.cara(c.ent?.piso || M.d.acab.piso, c.neto.map(p => [...p, z + 4]), c.hoyos.map(h => h.map(p => [...p, z + 4]))); }
export function techoCuarto(M, c, o) { const n = M.nivel(c.niv), z = n.z + n.h - 6; if (M.en(c.niv, 'techo').length || M.d.niveles.length > 1 || M.d.acab.techo) o.cara(c.ent?.techo || M.d.acab.techo, c.neto.map(p => [...p, z]).reverse(), c.hoyos.map(h => h.map(p => [...p, z]).reverse())); }
export function losa(M, e, o) {
  const z = M.nivel(e.niv).z + e.z; if (e.k === 'piscina') { const g = G.areaP(e.pts) < 0 ? e.pts.slice().reverse() : e.pts, f = e.e < 300 ? 1500 : e.e; g.forEach((a, i) => { const b = g[(i + 1) % g.length]; o.cara('metro', [[...b, z - f], [...a, z - f], [...a, z], [...b, z]]); }); o.cara('metro', g.map(p => [...p, z - f])); o.cara('agua', g.map(p => [...p, z - 90])); const bo = G.paralela(g, -300, true); o.prisma(e.mat || 'piedra', bo, z - 60, z + 30, { hoyos: [g] }); return; }
  if (e.k === 'grama') { o.prisma(e.mat === 'hormigon' ? 'grama' : e.mat, e.pts, z - 30, z + 12); return; } const hu = e.k === 'losa' || e.k === 'piso' ? huecosLosa(M, e) : []; o.prisma(e.mat, e.pts, z - e.e, z, { hoyos: hu });
}
// Abre la losa donde sube una escalera desde el nivel de abajo
export function huecosLosa(M, e) { const i = M.d.niveles.findIndex(n => n.id === e.niv), b = M.d.niveles.slice().sort((a, c) => a.z - c.z), k = b.findIndex(n => n.id === e.niv), ab = b[k - 1]; if (!ab || i < 0 || Math.abs(e.z) > 50) return []; const g = G.areaP(e.pts) < 0 ? e.pts.slice().reverse() : e.pts; return M.en(ab.id, 'escalera').map(s => D.escalones(M, s)).filter(s => Math.abs(s.H - (b[k].z - ab.z)) < 400).map(s => { const l = s.l.filter(q => q.z > s.H - 2100).map(q => q.g), c = l.length ? G.une(l)[0]?.[0] : null; return c && c.every(p => G.dentro(p, g)) ? G.areaP(c) < 0 ? c.slice().reverse() : c : null; }).filter(Boolean); }
export function techo(M, e, o) {
  const z = M.nivel(e.niv).z + D.basTecho(M, e), v = e.e / Math.cos(e.pend * Math.PI / 180);
  for (const p of D.techo(e)) {
    if (e.k === 'plano') { o.prisma(e.mat, p.base, z, z + e.e, { abajo: M.d.acab.techo || e.mat }); continue; }
    for (const c of p.caras) { o.cara(e.mat, c.map(q => [q[0], q[1], z + q[2] + v])); o.cara('#efece5', c.map(q => [q[0], q[1], z + q[2]]).reverse()); }
    // canto del alero
    const alt = q => Math.min(...p.caras.map(c => plano(c, q))); const B = p.base; B.forEach((a, i) => { const b = B[(i + 1) % B.length], T0 = [0, 1]; const n = 24; if (e.k !== 'cuatro') for (let k = 1; k < n; k++) T0.splice(-1, 0, k / n); T0.sort((x, y) => x - y); const q = T0.map(t => suma(a, resta(b, a), t)); for (let k = 1; k < q.length; k++) { const h0 = alt(q[k - 1]), h1 = alt(q[k]); o.cara('#e7e3da', [[...q[k - 1], z + h0], [...q[k], z + h1], [...q[k], z + h1 + v], [...q[k - 1], z + h0 + v]]); } });
    for (const h of p.ali) { const pts = h.top.map(([t, y]) => [...suma(h.a, resta(h.b, h.a), t), z + y]), n = izq(uni(resta(h.b, h.a))), g = 150, cara = [[...h.a, z], [...h.b, z], ...pts.slice().reverse()].filter((q, i, l) => { const r = l[(i + 1) % l.length]; return Math.hypot(q[0] - r[0], q[1] - r[1], q[2] - r[2]) > .5; }); if (cara.length < 3) continue; o.cara(M.d.acab.ext, cara); o.cara(M.d.acab.int, cara.map(q => [q[0] + n[0] * g, q[1] + n[1] * g, q[2]]).reverse()); }
  }
}
function plano(c, q) { const [a, b, d] = c, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; return Math.abs(n[2]) < 1e-6 ? 1e9 : a[2] - (n[0] * (q[0] - a[0]) + n[1] * (q[1] - a[1])) / n[2]; }
export function escalera(M, e, o) { const s = D.escalones(M, e), z = M.nivel(e.niv).z + e.z; for (const q of s.l) o.prisma(e.mat, q.g, z + Math.max(0, q.z - s.dz - 180), z + q.z, { lat: () => '#efece5', abajo: '#efece5' }); }
export function rampa(M, e, o) { const z = M.nivel(e.niv).z + e.z, a = e.r * Math.PI / 180, P = (x, y, h) => [...suma(e.p, G.gira([x, y], a)), z + h], w = e.w / 2, L = e.largo, H = e.alto; o.cara(e.mat, [P(0, -w, 0), P(L, -w, H), P(L, w, H), P(0, w, 0)]); o.cara(e.mat, [P(0, -w, 0), P(L, -w, 0), P(L, -w, H)]); o.cara(e.mat, [P(L, w, 0), P(0, w, 0), P(L, w, H)]); o.cara(e.mat, [P(L, -w, 0), P(L, w, 0), P(L, w, H), P(L, -w, H)]); }
export function baranda(M, e, o) { const z = M.nivel(e.niv).z + e.z, k = e.k === 'madera' ? (e.mat === 'acero-negro' ? 'roble' : e.mat) : e.mat; for (let i = 1; i < e.pts.length; i++) { const a = e.pts[i - 1], b = e.pts[i], L = dist(a, b), t = uni(resta(b, a)), n = Math.max(1, Math.round(L / 1200)); for (let j = i > 1 ? 1 : 0; j <= n; j++) o.caja(k, suma(a, t, L * j / n), t, 45, 45, z, z + e.h - 20); o.caja(k, G.med(a, b), t, L, 55, z + e.h - 40, z + e.h); if (e.k === 'cristal') o.caja('cristal', G.med(a, b), t, L - 60, 10, z + 80, z + e.h - 60); else { o.caja(k, G.med(a, b), t, L, 30, z + 80, z + 110); const m = Math.round(L / (e.k === 'verja' ? 130 : 110)); for (let j = 1; j < m; j++) o.caja(k, suma(a, t, L * j / m), t, 16, 16, z + 110, z + e.h - 40); } } }
export function columna(M, e, o) { const z = M.nivel(e.niv).z + e.z; o.prisma(e.mat, D.huella(M, e), z, z + M.altoDe(e)); }
export function viga(M, e, o) { const z = M.nivel(e.niv).z + e.z; o.prisma(e.mat, D.huella(M, e), z, z + e.h); }

// Muebles del catálogo: se dibujan con el mismo código del diseñador de interiores
const C3 = class extends T.CanvasTexture { constructor(c) { super(c); this.colorSpace = T.SRGBColorSpace; } };
let shim = null; export async function preparaMuebles() { const { RoundedBoxGeometry } = await import('three/addons/geometries/RoundedBoxGeometry.js'); shim = { ...T, RoundedBoxGeometry, CanvasTexture: C3, REVISION: T.REVISION }; }
export function mueble(M, e, cat, papel) {
  const g = new T.Group(), F = cat[e.c] || cat.propio, w = e.w * K, d = e.d * K, h = e.h * K, pal = M.d.estilo?.pal || papel, sur = M.d.estilo?.sur || {}, col = (c, i) => { c = c || F.c?.[i] || '#999999'; if (c[0] === '#') return c; return c[0] === '@' ? sur[c.slice(1)] || { gab: '#e9e4da', marco: '#d9d2c4', tope: '#d8d3ca', salp: '#eceae4' }[c.slice(1)] || '#dddddd' : pal[c] || '#999999'; }, a = col(e.c1, 0), b = col(e.c2, 1);
  const antes = globalThis.THREE; globalThis.THREE = shim; try { F.f({ L: globalThis.lapiz(g), g, w, d, h, a, b, sur: { gab: '#e9e4da', marco: '#d9d2c4', tope: '#d8d3ca', ...sur }, foto: e.foto, i: e }); } catch { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshStandardMaterial({ color: a, roughness: .8 })); m.position.y = h / 2; g.add(m); } finally { globalThis.THREE = antes; }
  return funde(g);
}
// Une las piezas del mismo material para dibujar más rápido
export function funde(g) { g.updateMatrixWorld(true); const m = new Map(), r = new T.Group(); g.traverse(o => { if (!o.isMesh || Array.isArray(o.material)) return; let q = o.geometry.clone().applyMatrix4(o.matrixWorld); if (o.matrixWorld.determinant() < 0) return; if (q.index) q = q.toNonIndexed(); for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); const k = o.material.uuid + o.castShadow; if (!m.has(k)) m.set(k, { l: [], m: o.material, s: o.castShadow }); m.get(k).l.push(q); }); for (const { l, m: mt, s } of m.values()) { const q = l.length > 1 ? mergeGeometries(l) : l[0]; if (!q) continue; const x = new T.Mesh(q, mt); x.castShadow = s && !mt.transparent; x.receiveShadow = true; r.add(x); } return r; }
