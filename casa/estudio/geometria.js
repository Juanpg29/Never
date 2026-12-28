// Geometría plana. Puntos [x, y] en mm; x a la derecha, y hacia arriba.
import pc from 'polygon-clipping';
import * as F from '@flatten-js/core';
export const suma = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k], resta = (a, b) => [a[0] - b[0], a[1] - b[1]], largo = v => Math.hypot(v[0], v[1]), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const cruz = (a, b) => a[0] * b[1] - a[1] * b[0], punto = (a, b) => a[0] * b[0] + a[1] * b[1], uni = v => { const l = largo(v) || 1; return [v[0] / l, v[1] / l]; }, izq = v => [-v[1], v[0]], med = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
export const gira = (p, a, c = [0, 0]) => { const s = Math.sin(a), k = Math.cos(a), x = p[0] - c[0], y = p[1] - c[1]; return [c[0] + x * k - y * s, c[1] + x * s + y * k]; };
export const refleja = (p, a, b) => { const d = uni(resta(b, a)), v = resta(p, a), k = 2 * punto(v, d); return [a[0] + d[0] * k - v[0], a[1] + d[1] * k - v[1]]; };
// Corte de dos rectas p+t·d y q+s·e
export const corte = (p, d, q, e) => { const k = cruz(d, e); if (Math.abs(k) < 1e-9 * (largo(d) * largo(e) || 1)) return null; const t = cruz(resta(q, p), e) / k; return { p: suma(p, d, t), t, s: cruz(resta(q, p), d) / k }; };
export const aSeg = (p, a, b) => { const d = resta(b, a), l2 = punto(d, d), t = l2 ? Math.max(0, Math.min(1, punto(resta(p, a), d) / l2)) : 0, q = suma(a, d, t); return { p: q, t, d: dist(p, q) }; };
export const areaP = p => { let s = 0; for (let i = 0; i < p.length; i++) s += cruz(p[i], p[(i + 1) % p.length]); return s / 2; };
export const perim = (p, cerrado = true) => { let s = 0; for (let i = cerrado ? 0 : 1; i < p.length; i++) s += dist(p[i], p[(i || p.length) - 1]); return s; };
export const dentro = (p, g) => { let d = false; for (let i = 0, j = g.length - 1; i < g.length; j = i++) { const a = g[i], b = g[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) d = !d; } return d; };
export const caja = l => { let a = 1 / 0, b = 1 / 0, c = -1 / 0, d = -1 / 0; for (const p of l) { if (p[0] < a) a = p[0]; if (p[0] > c) c = p[0]; if (p[1] < b) b = p[1]; if (p[1] > d) d = p[1]; } return [a, b, c, d]; };
export const centro = g => { const A = areaP(g); if (Math.abs(A) < 1) { const c = caja(g); return [(c[0] + c[2]) / 2, (c[1] + c[3]) / 2]; } let x = 0, y = 0; for (let i = 0; i < g.length; i++) { const a = g[i], b = g[(i + 1) % g.length], k = cruz(a, b); x += (a[0] + b[0]) * k; y += (a[1] + b[1]) * k; } return [x / 6 / A, y / 6 / A]; };
// Punto interior lejos de los bordes, para rótulos y para reconocer cuartos.
export function interior(g, hoyos = []) {
  const c = centro(g), ok = p => dentro(p, g) && !hoyos.some(h => dentro(p, h)), hol = p => Math.min(...[g, ...hoyos].flatMap(q => q.map((a, i) => aSeg(p, a, q[(i + 1) % q.length]).d)));
  const b = caja(g); let mejor = ok(c) ? c : null, m = mejor ? hol(c) * 1.35 : -1;
  for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) { const p = [b[0] + (b[2] - b[0]) * i / 12, b[1] + (b[3] - b[1]) * j / 12]; if (!ok(p)) continue; const h = hol(p); if (h > m) { m = h; mejor = p; } }
  return mejor || c;
}
export const rect = (p, w, d, r = 0) => { const a = r * Math.PI / 180; return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(q => suma(p, gira(q, a))); };
// Arco desde a hasta b con flecha f (positiva: panza a la izquierda de a→b)
export function arcoDe(a, b, f) { const c = dist(a, b), n = izq(uni(resta(b, a))), r = (c * c / 4 + f * f) / (2 * Math.abs(f)), ap = suma(med(a, b), n, f), o = suma(ap, n, -Math.sign(f) * r), a0 = Math.atan2(a[1] - o[1], a[0] - o[0]); return { c: o, r, a0, g: -Math.sign(f) * 4 * Math.atan(2 * Math.abs(f) / c) }; }
export const enArco = (o, r, a) => [o[0] + r * Math.cos(a), o[1] + r * Math.sin(a)];
export const puntosArco = (o, r, a0, g, tol = 4) => { const n = Math.max(2, Math.ceil(Math.abs(g) / Math.max(.03, 2 * Math.acos(Math.max(-1, 1 - Math.min(tol, r) / r))))); return Array.from({ length: n + 1 }, (_, i) => enArco(o, r, a0 + g * i / n)); };
// Paralela de una polilínea a distancia d (izquierda positiva)
export function paralela(pts, d, cerrada) {
  const n = pts.length, D = [].concat(d), h = i => D[i % D.length], seg = []; for (let i = 0; i < (cerrada ? n : n - 1); i++) { const a = pts[i], b = pts[(i + 1) % n]; if (dist(a, b) < 1e-6) continue; const u = uni(resta(b, a)), k = izq(u); seg.push({ p: suma(a, k, h(i)), q: suma(b, k, h(i)), u }); }
  if (!seg.length) return []; const r = [], m = seg.length; if (!cerrada) r.push(seg[0].p);
  for (let i = cerrada ? 0 : 1; i < m; i++) { const A = seg[(i - 1 + m) % m], B = seg[i], x = Math.abs(cruz(A.u, B.u)) > 1e-5 && corte(A.p, A.u, B.p, B.u), tope = 8 * Math.max(Math.abs(h(0)), dist(A.q, B.p), ...D.map(Math.abs)) + 1; if (x && Math.max(dist(x.p, A.q), dist(x.p, B.p)) < tope) r.push(x.p); else { r.push(A.q); if (dist(A.q, B.p) > .01) r.push(B.p); } }
  if (!cerrada) r.push(seg[m - 1].q); return r;
}
// Unión, resta y cruce de polígonos: [[anillo, ...hoyos], ...]
const cerr = g => [...g, g[0]], abre = l => l.map(p => p.map(r => r.slice(0, -1)));
const seguro = (f, a) => { try { return abre(f(...a)); } catch { return null; } };
export const une = l => l.length ? seguro(pc.union, l.map(g => [cerr(g)])) || l.map(g => [g]) : [];
export const quita = (g, l) => l.length ? seguro(pc.difference, [[cerr(g)], ...l.map(h => [cerr(h)])]) || [[g]] : [[g]];
export const cruce = (g, h) => seguro(pc.intersection, [[cerr(g)], [cerr(h)]]) || [];
export const solape = (g, h) => {
  const a = caja(g), b = caja(h); if (a[0] >= b[2] || b[0] >= a[2] || a[1] >= b[3] || b[1] >= a[3]) return 0;
  // con una pieza convexa se recorta lado por lado: es exacto y no falla con bordes que coinciden
  const [q, w] = convexo(h) ? [g, h] : convexo(g) ? [h, g] : [null]; if (q) { const s = Math.sign(areaP(w)) || 1; let r = q; for (let i = 0; i < w.length && r.length; i++) { const p = w[i], t = resta(w[(i + 1) % w.length], p), l = largo(t); if (l < 1e-6) continue; const n = [t[1] * s / l, -t[0] * s / l]; r = recorta(r, n, punto(n, p)); } return r.length > 2 ? Math.abs(areaP(r)) : 0; }
  return cruce(g, h).reduce((s, p) => s + Math.abs(areaP(p[0])), 0);
};
export const convexo = g => { let s = 0; for (let i = 0; i < g.length; i++) { const k = cruz(resta(g[(i + 1) % g.length], g[i]), resta(g[(i + 2) % g.length], g[(i + 1) % g.length])); if (Math.abs(k) < 1) continue; if (s && Math.sign(k) !== s) return false; s = Math.sign(k); } return true; };
// Quita puntos repetidos o en línea
export const limpia = (g, tol = .5) => { let r = g.filter((p, i) => dist(p, g[(i + 1) % g.length]) > tol); return r.filter((p, i) => { const a = r[(i - 1 + r.length) % r.length], b = r[(i + 1) % r.length]; return Math.abs(cruz(resta(p, a), resta(b, p))) > tol * dist(a, b) * .02; }); };
// Media intersección: parte de g donde n·p <= k
export const recorta = (g, n, k) => { const r = []; for (let i = 0; i < g.length; i++) { const a = g[i], b = g[(i + 1) % g.length], x = punto(n, a) - k, y = punto(n, b) - k; if (x <= 1e-7) r.push(a); if ((x < -1e-7 && y > 1e-7) || (x > 1e-7 && y < -1e-7)) r.push(suma(a, resta(b, a), x / (x - y))); } return r; };
// Rectángulos máximos que cubren un polígono de lados ortogonales (girado o no)
export function rectangulos(g) {
  const u = uni(resta(g[1], g[0])), a = Math.atan2(u[1], u[0]), q = g.map(p => gira(p, -a)); if (q.some((p, i) => { const b = q[(i + 1) % q.length]; return Math.abs(p[0] - b[0]) > 1 && Math.abs(p[1] - b[1]) > 1; })) return null;
  const uq = v => [...new Set(v.map(x => Math.round(x)))].sort((x, y) => x - y), X = uq(q.map(p => p[0])), Y = uq(q.map(p => p[1])), lleno = X.slice(1).map((x, i) => Y.slice(1).map((y, j) => dentro([(x + X[i]) / 2, (y + Y[j]) / 2], q))), R = [];
  for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < Y.length - 1; j++) for (let k = i; k < X.length - 1; k++) for (let m = j; m < Y.length - 1; m++) { let ok = true; for (let x = i; x <= k && ok; x++) for (let y = j; y <= m; y++) if (!lleno[x][y]) { ok = false; break; } if (!ok) break; R.push([i, j, k, m]); }
  return R.filter(r => !R.some(s => s !== r && s[0] <= r[0] && s[1] <= r[1] && s[2] >= r[2] && s[3] >= r[3])).map(([i, j, k, m]) => [[X[i], Y[j]], [X[k + 1], Y[j]], [X[k + 1], Y[m + 1]], [X[i], Y[m + 1]]].map(p => gira(p, a)));
}
// Cortes exactos entre rectas, arcos y círculos con Flatten.js. e = {a,b} | {c,r} | {c,r,a0,g}
const forma = e => { const P = p => new F.Point(p[0], p[1]); if (e.a) return new F.Segment(P(e.a), P(e.b)); if (e.g === undefined || Math.abs(e.g) >= 2 * Math.PI - 1e-9) return new F.Circle(P(e.c), e.r); return e.g > 0 ? new F.Arc(P(e.c), e.r, e.a0, e.a0 + e.g, true) : new F.Arc(P(e.c), e.r, e.a0, e.a0 + e.g, false); };
export const cortes = (a, b) => { try { return forma(a).intersect(forma(b)).map(p => [p.x, p.y]); } catch { return []; } };
export const distancia = (p, e) => { const [d, s] = new F.Point(p[0], p[1]).distanceTo(forma(e)); return { d, p: [s.end.x, s.end.y] }; };
