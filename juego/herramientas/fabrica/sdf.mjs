// Sólidos por funciones de distancia, en milímetros. u = hacia delante, y = arriba, x = derecha.
// Cada sólido es { f(u, y, x), lo, hi, fino? }. `fino` añade grabados que solo van a las texturas.
const H = Math.hypot, MX = Math.max, MN = Math.min, AB = Math.abs;
const sol = (f, lo, hi) => ({ f, lo, hi });
// Canto biselado (c) o redondeado (r) al cruzar una distancia 2D con un grosor
const canto = (a, b, c, r) => { if (r) { const p = a + r, q = b + r; return MN(MX(p, q), 0) + H(MX(p, 0), MX(q, 0)) - r; } return c ? MX(a, b, (a + b + c) * 0.70710678) : MX(a, b); };
// Polígono con radio opcional por vértice: [u, y, radio]
export function contorno(pts, seg = 5) {
  const o = []; pts.forEach((p, i) => {
    const r0 = p[2] || 0; if (!r0) return o.push([p[0], p[1]]); const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length], ux = a[0] - p[0], uy = a[1] - p[1], vx = b[0] - p[0], vy = b[1] - p[1], lu = H(ux, uy), lv = H(vx, vy), cs = (ux * vx + uy * vy) / lu / lv, an = Math.acos(MN(1, MX(-1, cs))), t = MN(r0 / Math.tan(an / 2), lu * 0.48, lv * 0.48);
    const A = [p[0] + (ux / lu) * t, p[1] + (uy / lu) * t], B = [p[0] + (vx / lv) * t, p[1] + (vy / lv) * t]; for (let k = 0; k <= seg; k++) { const s = k / seg, m = 1 - s; o.push([m * m * A[0] + 2 * m * s * p[0] + s * s * B[0], m * m * A[1] + 2 * m * s * p[1] + s * s * B[1]]); }
  }); return o;
}
function poli(P) {
  const n = P.length, E = new Float64Array(n * 5); for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], ex = b[0] - a[0], ey = b[1] - a[1]; E.set([a[0], a[1], ex, ey, 1 / (ex * ex + ey * ey || 1e-9)], i * 5); }
  return (u, y) => { let d = 1e9, s = 1; for (let i = 0; i < n; i++) { const k = i * 5, wx = u - E[k], wy = y - E[k + 1], ex = E[k + 2], ey = E[k + 3], t = MN(1, MX(0, (wx * ex + wy * ey) * E[k + 4])), bx = wx - ex * t, by = wy - ey * t, q = bx * bx + by * by; if (q < d) d = q; const c1 = wy >= 0, c2 = wy < ey, c3 = ex * wy > ey * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s; } return s * Math.sqrt(d); };
}
const lims = (P, k) => [MN(...P.map((p) => p[k])), MX(...P.map((p) => p[k]))];
// Perfil lateral extruido a lo ancho
export function P(pts, w, { x = 0, c = 0.8, r = 0, seg } = {}) { const Q = contorno(pts, seg), g = poli(Q), [u0, u1] = lims(Q, 0), [y0, y1] = lims(Q, 1), h = w / 2; return sol((u, y, X) => canto(g(u, y), AB(X - x) - h, c, r), [u0, y0, x - h], [u1, y1, x + h]); }
// Perfil visto desde arriba (u, x), extruido en altura
export function PY(pts, y0, y1, { c = 0.8, r = 0 } = {}) { const Q = contorno(pts), g = poli(Q), [u0, u1] = lims(Q, 0), [a, b] = lims(Q, 1), m = (y0 + y1) / 2, h = (y1 - y0) / 2; return sol((u, y, X) => canto(g(u, X), AB(y - m) - h, c, r), [u0, y0, a], [u1, y1, b]); }
// Sección frontal (x, y), extruida hacia delante
export function PU(pts, u0, u1, { c = 0.8, r = 0 } = {}) { const Q = contorno(pts), g = poli(Q), [a, b] = lims(Q, 0), [y0, y1] = lims(Q, 1), m = (u0 + u1) / 2, h = (u1 - u0) / 2; return sol((u, y, X) => canto(g(X, y), AB(u - m) - h, c, r), [u0, y0, a], [u1, y1, b]); }
export function K(u0, u1, y0, y1, w, { x = 0, c = 0.8, r = 0 } = {}) { const mu = (u0 + u1) / 2, hu = (u1 - u0) / 2, my = (y0 + y1) / 2, hy = (y1 - y0) / 2, h = w / 2; return sol((u, y, X) => canto(canto(AB(u - mu) - hu, AB(y - my) - hy, c, r), AB(X - x) - h, c, r), [u0, y0, x - h], [u1, y1, x + h]); }
export function C(u0, u1, y, r, { x = 0, c = 0.6, lados = 0, giro = 0 } = {}) { const m = (u0 + u1) / 2, h = (u1 - u0) / 2, paso = (Math.PI * 2) / (lados || 1), R = lados ? r / Math.cos(paso / 2) : r; return sol((u, Y, X) => { let d = H(Y - y, X - x); if (lados) { const a = Math.atan2(X - x, Y - y) + giro, q = a - paso * Math.round(a / paso); d = d * Math.cos(q); } return canto(d - r, AB(u - m) - h, c, 0); }, [u0, y - R, x - R], [u1, y + R, x + R]); }
export function CX(u, y, x0, x1, r, { c = 0.4 } = {}) { const m = (x0 + x1) / 2, h = AB(x1 - x0) / 2; return sol((U, Y, X) => canto(H(U - u, Y - y) - r, AB(X - m) - h, c, 0), [u - r, y - r, m - h], [u + r, y + r, m + h]); }
export function CY(u, x, y0, y1, r, { c = 0.4 } = {}) { const m = (y0 + y1) / 2, h = (y1 - y0) / 2; return sol((U, Y, X) => canto(H(U - u, X - x) - r, AB(Y - m) - h, c, 0), [u - r, y0, x - r], [u + r, y1, x + r]); }
// Torneado alrededor de un eje hacia delante: perfil [u, radio]
export function L(pts, y, x = 0) { const Q = contorno(pts), g = poli(Q), [u0, u1] = lims(Q, 0), R = lims(Q, 1)[1]; return sol((u, Y, X) => g(u, H(Y - y, X - x)), [u0, y - R, x - R], [u1, y + R, x + R]); }
export function cap(a, b, r, r2 = r) { const d = b.map((v, i) => v - a[i]), l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1, R = MX(r, r2); return sol((u, y, x) => { const p = u - a[0], q = y - a[1], s = x - a[2], t = MN(1, MX(0, (p * d[0] + q * d[1] + s * d[2]) / l)); return H(p - d[0] * t, q - d[1] * t, s - d[2] * t) - r - (r2 - r) * t; }, a.map((v, i) => MN(v, b[i]) - R), a.map((v, i) => MX(v, b[i]) + R)); }
const caja = (s, u, y, x) => H(MX(s.lo[0] - u, u - s.hi[0], 0), MX(s.lo[1] - y, y - s.hi[1], 0), MX(s.lo[2] - x, x - s.hi[2], 0));
export function U(...L) { L = L.flat(9).filter(Boolean); if (L.length === 1) return L[0]; const n = L.length, lo = [0, 1, 2].map((k) => MN(...L.map((s) => s.lo[k]))), hi = [0, 1, 2].map((k) => MX(...L.map((s) => s.hi[k]))); return sol((u, y, x) => { let d = 1e9; for (let i = 0; i < n; i++) { const s = L[i]; if (d < 1e8 && caja(s, u, y, x) >= d) continue; const q = s.f(u, y, x); if (q < d) d = q; } return d; }, lo, hi); }
// Unión con soldadura suave de radio k
export function S(k, ...L) { L = L.flat(9); const u = U(L); return sol((a, y, x) => { let d = 1e9; for (const s of L) { if (caja(s, a, y, x) > d + k) continue; const q = s.f(a, y, x), h = MX(k - AB(d - q), 0) / k; d = MN(d, q) - h * h * k * 0.25; } return d; }, u.lo.map((v) => v - k), u.hi.map((v) => v + k)); }
// Resta; b opcional: bisel en el borde del corte
export function R(a, ...L) { L = L.flat(9).filter(Boolean); const b = U(L), n = sol((u, y, x) => { const d = a.f(u, y, x); if (caja(b, u, y, x) > 0 && -caja(b, u, y, x) < d) return d; return MX(d, -b.f(u, y, x)); }, a.lo, a.hi); return n; }
export function Rb(k, a, ...L) { const b = U(L); return sol((u, y, x) => { const d = a.f(u, y, x); if (caja(b, u, y, x) > k + AB(d)) return d; const q = -b.f(u, y, x); return MX(d, q, (d + q + k) * 0.70710678); }, a.lo, a.hi); }
export function I(a, b) { return sol((u, y, x) => MX(a.f(u, y, x), b.f(u, y, x)), a.lo.map((v, i) => MX(v, b.lo[i])), a.hi.map((v, i) => MN(v, b.hi[i]))); }
export const M = (s, [du, dy, dx]) => ({ ...sol((u, y, x) => s.f(u - du, y - dy, x - dx), s.lo.map((v, i) => v + [du, dy, dx][i]), s.hi.map((v, i) => v + [du, dy, dx][i])), ...(s.fino ? { fino: M(s.fino, [du, dy, dx]) } : {}) });
// Giro en el plano lateral (grados, positivo sube la punta) alrededor de (u0, y0)
export function G(s, g, u0 = 0, y0 = 0) { const a = (g * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a), Z = [[0, 1], [0, 0], [1, 0], [1, 1]].map(([i, j]) => { const u = (i ? s.hi : s.lo)[0] - u0, y = (j ? s.hi : s.lo)[1] - y0; return [u0 + u * c - y * n, y0 + u * n + y * c]; }); return sol((u, y, x) => { const p = u - u0, q = y - y0; return s.f(u0 + p * c + q * n, y0 - p * n + q * c, x); }, [...[0, 1].map((k) => MN(...Z.map((z) => z[k]))), s.lo[2]], [...[0, 1].map((k) => MX(...Z.map((z) => z[k]))), s.hi[2]]); }
export const par = (f) => [f(1), f(-1)];
export const rep = (n, f) => Array.from({ length: n }, (_, i) => f(i));
// Grabados: solo existen en las texturas (normales, desgaste y suciedad)
export const F = (s, ...L) => ({ ...s, fino: R(s, L.flat(9)) });
// Tornillo hundido con cabeza hexagonal: devuelve [corte, pieza]
export const tornillo = (u, y, x, s, r = 3) => { const a = x - s * 0.9; const hex = sol((U, Y, X) => { const p = AB(U - u), q = AB(Y - y); return MX(MX(p * 0.866 + q * 0.5, q) - r * 0.5, AB(X - x) - 1.3); }, [u - r, y - r, x - 1.3], [u + r, y + r, x + 1.3]); return [CX(u, y, x + s * 0.5, a, r + 0.35), R(CX(u, y, x - s * 0.2, x - s * 4, r, { c: 0.5 }), hex)]; };
// Alfabeto de trazos en una cuadrícula de 4 x 6: pares «xy», con | entre trazos
const Z = { A: '002640|1232', B: '0006364534030343413000', C: '46060040', D: '00062644422000', E: '46060040|0333', F: '000646|0333', G: '460600404323', I: '2026', K: '0006|460340', L: '060040', M: '0006234640', N: '00064046', O: '0006464000', P: '0006464303', Q: '0006464000|2240', R: '0006464303|2340', S: '460603434000', T: '0646|2620', U: '06004046', V: '062046', X: '0046|0640', Y: '062346|2320', Z: '06464000'.replace('4000', '0040'), 0: '0006464000', 1: '152620', 2: '064643030040', 3: '06464000|0343', 4: '060343|4640', 5: '460603434000', 6: '460600404303', 7: '064620', 8: '0006464000|0343', 9: '004046060343', '-': '1333', ' ': '' };
export function texto(t, u, y, x, lado, alto = 4, traza = 0.42, hondo = 0.5) {
  const s = alto / 6, seg = []; let cur = 0; for (const c of t) { const d = Z[c] || ''; for (const tr of d.split('|')) { const p = tr.match(/../g) || []; for (let i = 0; i + 1 < p.length; i++) seg.push([(+p[i][0] + cur) * s, +p[i][1] * s, (+p[i + 1][0] + cur) * s, +p[i + 1][1] * s]); } cur += c === '-' || c === '1' ? 4.4 : 5.8; }
  const w = cur * s, G2 = seg.map(([a, b, c, d]) => [a, b, c - a, d - b, 1 / ((c - a) ** 2 + (d - b) ** 2)]), u0 = lado > 0 ? u : u - w;
  return sol((U, Y, X) => { const p = lado > 0 ? U - u : u - U, q = Y - y; let m = 1e9; for (const g of G2) { const a = p - g[0], b = q - g[1], k = MN(1, MX(0, (a * g[2] + b * g[3]) * g[4])); const e = (a - g[2] * k) ** 2 + (b - g[3] * k) ** 2; if (e < m) m = e; } return MX(Math.sqrt(m) - traza, AB(X - x) - hondo); }, [u0 - 1, y - 1, x - hondo], [u0 + w + 1, y + alto + 1, x + hondo]);
}
