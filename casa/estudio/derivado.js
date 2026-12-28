// Lo que se calcula a partir del modelo: uniones de muros, cuartos, contorno, escalones, techos y sólidos.
import * as G from './geometria.js';
const { suma, resta, dist, izq, uni, cruz, punto, corte } = G;

// Recorrido del centro de un muro: L largo, en(s) → {p, t}, pasos para curvas
export function camino(m) {
  if (Math.abs(m.f || 0) < .5) { const t = uni(resta(m.b, m.a)); return { L: dist(m.a, m.b), en: s => ({ p: suma(m.a, t, s), t }), pasos: [], recto: true }; }
  const { c, r, a0, g } = G.arcoDe(m.a, m.b, m.f), L = Math.abs(r * g), sg = Math.sign(g), n = Math.max(6, Math.ceil(L / 180)); return { L, en: s => { const a = a0 + g * s / L; return { p: G.enArco(c, r, a), t: [-Math.sin(a) * sg, Math.cos(a) * sg] }; }, pasos: Array.from({ length: n - 1 }, (_, i) => L * (i + 1) / n), c, r, a0, g };
}
export const puntosMuro = m => { const c = camino(m); return [0, ...c.pasos, c.L].map(s => c.en(s).p); };

const memo = new Map(), recuerda = (k, f) => { if (memo.has(k)) return memo.get(k); const v = f(); memo.set(k, v); if (memo.size > 60) memo.delete(memo.keys().next().value); return v; };
const firma = l => l.map(m => [m.id, m.t, ...m.a, ...m.b, m.e, m.f].join()).join('|');

// Uniones: esquina izquierda y derecha en cada punta (inglete), y tope cuando el muro muere contra otro
export function uniones(muros) {
  return recuerda('u' + firma(muros), () => {
    const R = new Map(), C = new Map(muros.map(m => [m.id, camino(m)])), nudos = [];
    for (const m of muros) for (const fin of ['a', 'b']) { const c = C.get(m.id), q = c.en(fin === 'a' ? 0 : c.L), d = fin === 'a' ? q.t : [-q.t[0], -q.t[1]], x = { m, fin, d, h: m.e / 2 }; let n = nudos.find(k => dist(k.p, m[fin]) < 2); if (!n) nudos.push(n = { p: m[fin], l: [] }); n.l.push(x); }
    const pon = (x, lado, p) => { const o = R.get(x.m.id) || {}; o[x.fin + ((x.fin === 'a') === (lado === 1) ? 'I' : 'D')] = p; R.set(x.m.id, o); };
    for (const n of nudos) {
      const l = n.l.sort((a, b) => Math.atan2(a.d[1], a.d[0]) - Math.atan2(b.d[1], b.d[0])), k = l.length, fuera = new Set(l.map(x => x.m.id));
      for (const x of l) { const v = izq(x.d); pon(x, 1, suma(n.p, v, x.h)); pon(x, -1, suma(n.p, v, -x.h)); }
      if (k > 1) for (let i = 0; i < k; i++) { const A = l[i], B = l[(i + 1) % k]; if (Math.abs(cruz(A.d, B.d)) < .02) continue; const X = corte(suma(n.p, izq(A.d), A.h), A.d, suma(n.p, izq(B.d), -B.h), B.d); if (X && dist(X.p, n.p) < 5 * Math.max(A.h, B.h) + 5) { pon(A, 1, X.p); pon(B, -1, X.p); } }
      if (k > 1) for (const x of l) R.get(x.m.id)['n' + x.fin] = n.p;
      // en T: la cara más cercana del muro que lo recibe
      const rec = muros.find(w => { if (fuera.has(w.id)) return false; const c = C.get(w.id); let e; if (c.recto) { e = G.aSeg(n.p, w.a, w.b); return e.d <= w.e / 2 + 1.5 && e.t > 0 && e.t < 1; } const an = Math.abs(dist(n.p, c.c) - c.r); let q = (Math.atan2(n.p[1] - c.c[1], n.p[0] - c.c[0]) - c.a0) * Math.sign(c.g); q = ((q % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI); return an <= w.e / 2 + 1.5 && q < Math.abs(c.g); });
      if (rec) for (const x of l) { const c = C.get(rec.id); let t, o; if (c.recto) { t = c.en(0).t; o = G.aSeg(n.p, rec.a, rec.b).p; } else { const a = Math.atan2(n.p[1] - c.c[1], n.p[0] - c.c[0]); o = G.enArco(c.c, c.r, a); t = [-Math.sin(a), Math.cos(a)]; } const nn = izq(t), s = Math.sign(punto(x.d, nn)); if (Math.abs(punto(x.d, nn)) < .08) continue; const f = suma(o, nn, s * rec.e / 2); for (const q of [1, -1]) { const X = corte(suma(n.p, izq(x.d), q * x.h), x.d, f, t); if (X) pon(x, q, X.p); } const y = R.get(x.m.id); y['t' + x.fin] = rec.id; if (k > 1) delete y['n' + x.fin]; }
      if (k === 1 && !rec) R.get(l[0].m.id)['x' + l[0].fin] = 1;
    }
    return R;
  });
}
// Lado izquierdo (1) o derecho (-1) del muro en la distancia s, con las esquinas ya resueltas
export function lado(m, c, U, s, q) { const u = U.get(m.id); if (s <= 0) return q > 0 ? u.aI : u.aD; if (s >= c.L) return q > 0 ? u.bI : u.bD; const e = c.en(s); return suma(e.p, izq(e.t), q * m.e / 2); }
export function poliMuro(m, U) { const c = camino(m), u = U.get(m.id), S = [0, ...c.pasos, c.L], r = S.map(s => lado(m, c, U, s, 1)); if (u.nb) r.push(u.nb); r.push(...S.slice().reverse().map(s => lado(m, c, U, s, -1))); if (u.na) r.push(u.na); return r; }
// Tramos macizos del muro: [{s0, s1, z0, z1}] y los huecos recortados a su muro
export function tramosMuro(m, huecos, H) {
  const c = camino(m), hs = huecos.map(h => ({ h, a: Math.max(0, h.s - h.w / 2), b: Math.min(c.L, h.s + h.w / 2), z0: Math.max(0, h.z), z1: Math.min(H, h.z + h.h) })).filter(h => h.b - h.a > 10 && h.z1 - h.z0 > 10);
  const S = [...new Set([0, c.L, ...c.pasos, ...hs.flatMap(h => [h.a, h.b])])].sort((a, b) => a - b), r = [];
  for (let i = 0; i < S.length - 1; i++) { if (S[i + 1] - S[i] < .01) continue; const md = (S[i] + S[i + 1]) / 2, v = hs.filter(h => h.a < md && h.b > md).sort((a, b) => a.z0 - b.z0); let z = 0; const l = []; for (const h of v) { if (h.z0 > z + .01) l.push([z, h.z0]); z = Math.max(z, h.z1); } if (z < H - .01) l.push([z, H]); r.push({ s0: S[i], s1: S[i + 1], l }); }
  return { c, r, hs };
}

// Cuartos: caras cerradas del grafo de muros, con medidas netas entre acabados
export function cuartos(muros, separa = []) {
  return recuerda('c' + firma([...muros, ...separa]), () => {
    const seg = []; for (const m of [...muros, ...separa]) { const p = m.t === 'muro' ? puntosMuro(m) : [m.a, m.b]; for (let i = 1; i < p.length; i++) seg.push({ a: p[i - 1], b: p[i], h: (m.e || 0) / 2, m, i0: i === 1, i1: i === p.length - 1 }); }
    // alarga las puntas que mueren en la cara de otro muro hasta su centro
    for (const s of seg) for (const k of ['a', 'b']) { if (!(k === 'a' ? s.i0 : s.i1)) continue; if (seg.some(o => o.m !== s.m && (dist(o.a, s[k]) < 2 || dist(o.b, s[k]) < 2))) continue; for (const o of seg) { if (o.m === s.m) continue; const q = G.aSeg(s[k], o.a, o.b); if (q.d > .5 && q.d <= o.h + s.h * .01 + 3) { const X = corte(s.a, resta(s.b, s.a), o.a, resta(o.b, o.a)); if (X && dist(X.p, s[k]) < o.h * 4 + 10) s[k] = X.p; else s[k] = q.p; break; } } }
    const V = [], idx = new Map(), ver = p => { const i = Math.round(p[0]), j = Math.round(p[1]); for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) { const k = idx.get((i + x) + ',' + (j + y)); if (k !== undefined && dist(V[k], p) < 1.6) return k; } V.push(p); idx.set(i + ',' + j, V.length - 1); return V.length - 1; };
    const T = seg.map(() => [0, 1]), cj = seg.map(s => G.caja([s.a, s.b]));
    for (let i = 0; i < seg.length; i++) for (let j = i + 1; j < seg.length; j++) { const A = cj[i], B = cj[j]; if (A[0] > B[2] + 2 || B[0] > A[2] + 2 || A[1] > B[3] + 2 || B[1] > A[3] + 2) continue; const s = seg[i], o = seg[j], ls = dist(s.a, s.b), lo = dist(o.a, o.b), X = corte(s.a, resta(s.b, s.a), o.a, resta(o.b, o.a)); if (X && Math.abs(cruz(uni(resta(s.b, s.a)), uni(resta(o.b, o.a)))) > .003) { const es = 1.5 / ls, eo = 1.5 / lo; if (X.t > -es && X.t < 1 + es && X.s > -eo && X.s < 1 + eo) { T[i].push(X.t); T[j].push(X.s); } } else for (const [u, v, w] of [[s, o, j], [o, s, i]]) for (const p of [u.a, u.b]) { const q = G.aSeg(p, v.a, v.b); if (q.d < 1.5) T[w].push(q.t); } }
    const ar = new Map(); seg.forEach((s, i) => { const l = [...new Set(T[i].map(t => Math.max(0, Math.min(1, t))))].sort((a, b) => a - b).map(t => ver(suma(s.a, resta(s.b, s.a), t))); for (let k = 1; k < l.length; k++) { const a = l[k - 1], b = l[k]; if (a === b) continue; const q = a < b ? a + ',' + b : b + ',' + a, x = ar.get(q); if (!x || x.h < s.h) ar.set(q, { a, b, h: s.h, m: s.m }); } });
    const vec = V.map(() => new Map()); for (const e of ar.values()) { vec[e.a].set(e.b, e); vec[e.b].set(e.a, e); }
    const cola = V.map((_, i) => i).filter(i => vec[i].size === 1); while (cola.length) { const i = cola.pop(); if (vec[i].size !== 1) continue; const j = vec[i].keys().next().value; vec[i].clear(); vec[j].delete(i); if (vec[j].size === 1) cola.push(j); }
    const ord = vec.map((m, i) => [...m.keys()].sort((a, b) => Math.atan2(V[a][1] - V[i][1], V[a][0] - V[i][0]) - Math.atan2(V[b][1] - V[i][1], V[b][0] - V[i][0]))), visto = new Set(), caras = [], fuera = [];
    for (let i = 0; i < V.length; i++) for (const j of ord[i]) { if (visto.has(i + '>' + j)) continue; const c = []; let a = i, b = j; while (!visto.has(a + '>' + b)) { visto.add(a + '>' + b); c.push({ v: a, e: vec[a].get(b) }); const o = ord[b], k = (o.indexOf(a) - 1 + o.length) % o.length; [a, b] = [b, o[k]]; } const g = c.map(x => V[x.v]), A = G.areaP(g); if (A > 1000) caras.push({ g, c, A }); else if (A < -1000) fuera.push({ g, c, A }); }
    const neto = (c, sg) => { const g = c.map(x => V[x.v]); return G.limpia(G.paralela(g, c.map(x => x.e.h * sg), true), .3); };
    const R = caras.map(k => ({ eje: k.g, neto: neto(k.c, 1), hoyos: [], muros: [...new Set(k.c.map(x => x.e.m.id))], lados: k.c.map((x, i) => ({ m: x.e.m.id, a: V[x.v], b: V[k.c[(i + 1) % k.c.length].v] })) })).filter(r => r.neto.length > 2 && G.areaP(r.neto) > 2e4);
    const cont = fuera.map(f => { const g = f.g; return { g: neto(f.c, 1), c: g }; });
    for (const f of cont) { const p = f.c[0], r = R.filter(q => !q.eje.some(v => dist(v, p) < 2) && G.dentro(p, q.eje)).sort((a, b) => G.areaP(a.eje) - G.areaP(b.eje))[0]; if (r) r.hoyos.push(f.g); else f.ext = 1; }
    for (const r of R) { r.area = Math.abs(G.areaP(r.neto)) - r.hoyos.reduce((s, h) => s + Math.abs(G.areaP(h)), 0); r.per = G.perim(r.neto); r.cen = G.interior(r.neto, r.hoyos); }
    return { cuartos: R, contorno: cont.filter(f => f.ext).map(f => G.areaP(f.g) < 0 ? f.g.slice().reverse() : f.g) };
  });
}
const orden = new Map();
// Cuartos del nivel con nombre: los puntos «cuarto» del modelo los bautizan
export function espacios(M, niv) {
  const r = cuartos(M.en(niv, 'muro'), M.en(niv, 'separa')), et = M.en(niv, 'cuarto'); let n = 0;
  return r.cuartos.map(c => { const e = et.find(q => G.dentro(q.p, c.neto) && !c.hoyos.some(h => G.dentro(q.p, h))); return { ...c, id: e ? e.id : 'auto' + Math.round(c.cen[0]) + '_' + Math.round(c.cen[1]), ent: e || null, n: e ? e.n : 'Espacio ' + ++n, niv }; });
}
export const contorno = (M, niv) => cuartos(M.en(niv, 'muro'), M.en(niv, 'separa')).contorno;

// Escaleras: huellas y descansos como polígonos con su altura
export function escalones(M, e) {
  const H = e.alto > 0 ? e.alto : M.nivel(e.niv).h, n = Math.max(2, Math.round(e.n > 1 ? e.n : H / 178)), dz = H / n, a = e.r * Math.PI / 180, w = e.w, g = e.giro, l = [], P = q => suma(e.p, G.gira(q, a)), caja = (x0, y0, x1, y1, z) => l.push({ g: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(P), z });
  let huella; if (e.k === 'recta') { huella = e.largo / (n - 1); for (let i = 0; i < n - 1; i++) caja(i * huella, -w / 2, (i + 1) * huella, w / 2, (i + 1) * dz); }
  else if (e.k === 'L') { const n1 = Math.ceil((n - 2) / 2), n2 = n - 2 - n1; huella = Math.max(150, (e.largo - w) / Math.max(1, n - 2)); for (let i = 0; i < n1; i++) caja(i * huella, -w / 2, (i + 1) * huella, w / 2, (i + 1) * dz); const x = n1 * huella; caja(x, -w / 2, x + w, w / 2, (n1 + 1) * dz); for (let i = 0; i < n2; i++) { const y = w / 2 + i * huella, q = [y, y + huella].map(v => v * g); caja(x, Math.min(...q), x + w, Math.max(...q), (n1 + 2 + i) * dz); } }
  else { const n1 = Math.ceil((n - 2) / 2), n2 = n - 2 - n1, c = w + 100; huella = Math.max(150, (e.largo - w) / Math.max(1, n1)); for (let i = 0; i < n1; i++) caja(i * huella, -w / 2, (i + 1) * huella, w / 2, (i + 1) * dz); const x = n1 * huella, y = [-w / 2 * g, (c + w / 2) * g]; caja(x, Math.min(...y), x + w, Math.max(...y), (n1 + 1) * dz); for (let i = 0; i < n2; i++) { const q = [c - w / 2, c + w / 2].map(v => v * g); caja(x - (i + 1) * huella, Math.min(...q), x - i * huella, Math.max(...q), (n1 + 2 + i) * dz); } }
  return { l, n, dz, huella, H, huella2d: G.une(l.map(q => q.g)).map(p => p[0]) };
}
export const baseEsc = (M, e) => e.t === 'rampa' ? [G.rect(suma(e.p, G.gira([e.largo / 2, 0], e.r * Math.PI / 180)), e.largo, e.w, e.r)] : escalones(M, e).huella2d;

// Techos: caras {pts:[x,y,z]} de la superficie superior; z desde el arranque del techo
export function techo(e) {
  let g = G.limpia(G.areaP(e.pts) < 0 ? e.pts.slice().reverse() : e.pts); const ext = (q, a) => a ? G.paralela(q, -a, true) : q, tg = Math.tan(e.pend * Math.PI / 180);
  if (e.k === 'plano' || tg < .001) return [{ base: ext(g, e.alero), caras: [ext(g, e.alero).map(p => [p[0], p[1], 0])], ali: [] }];
  const partes = G.convexo(g) ? [g] : G.rectangulos(g) || [g];
  return partes.map(q => {
    const n = q.length, lad = q.map((p, i) => { const b = q[(i + 1) % n]; return { n: izq(uni(resta(b, p))), k: 0, p, b }; }); lad.forEach(l => l.k = punto(l.n, l.p)); const B = ext(q, e.alero); let act = lad.map((_, i) => i);
    if (e.k === 'una') act = [((e.dir | 0) % n + n) % n]; if (e.k === 'dos') { const i = n === 4 ? (dist(q[0], q[1]) >= dist(q[1], q[2]) ? 0 : 1) : 0, j = n === 4 ? i + 2 : lad.map((l, k) => [punto(l.n, lad[i].n), k]).sort((a, b) => a[0] - b[0])[0][1], s = (e.dir | 0) % 2 && n === 4 ? 1 : 0; act = [(i + s) % n, (j + s) % n]; }
    const z = (i, p) => (punto(lad[i].n, p) - lad[i].k) * tg, caras = act.map(i => { let f = B; for (const j of act) if (j !== i) f = G.recorta(f, resta(lad[i].n, lad[j].n), lad[i].k - lad[j].k); return f.length > 2 ? f.map(p => [p[0], p[1], z(i, p)]) : null; }).filter(Boolean);
    // hastiales: el triángulo de muro que cierra los lados sin pendiente
    const alt = p => Math.min(...act.map(i => z(i, p))), ali = lad.map((l, i) => { if (act.includes(i)) return null; const c = [0, 1]; for (let a = 0; a < act.length; a++) for (let b = a + 1; b < act.length; b++) { const A = lad[act[a]], C = lad[act[b]], u = resta(l.b, l.p), v = resta(A.n, C.n), d = punto(v, u); if (Math.abs(d) > 1e-9) { const t = (A.k - C.k - punto(v, l.p)) / d; if (t > .001 && t < .999) c.push(t); } } return { a: l.p, b: l.b, top: c.sort((x, y) => x - y).map(t => { const p = suma(l.p, resta(l.b, l.p), t); return [t, Math.max(0, alt(p))]; }) }; }).filter(x => x && x.top.some(t => t[1] > 5));
    return { base: B, caras, ali, alt };
  });
}
export const cumbrera = e => Math.max(0, ...techo(e).flatMap(p => p.caras.flat().map(q => q[2])));
export const basTecho = (M, e) => e.z > 0 ? e.z : M.nivel(e.niv).h;

// Posición de una abertura en planta
export function hueco(M, h) { const m = M.de(h.muro); if (!m) return null; const c = camino(m), s = Math.max(h.w / 2, Math.min(c.L - h.w / 2, h.s)), q = c.en(s), t = q.t, n = izq(t); return { m, c, s, p: q.p, t, n, a: suma(q.p, t, -h.w / 2), b: suma(q.p, t, h.w / 2) }; }
export const esPuerta = h => ['puerta', 'doble', 'corrediza', 'closet', 'garaje', 'porton', 'abertura'].includes(h.k);
// Zona que barre la hoja
export function barrido(M, h) { if (h.k !== 'puerta' && h.k !== 'doble') return null; const q = hueco(M, h); if (!q) return null; const hoja = h.k === 'doble' ? h.w / 2 : h.w, n = [q.n[0] * h.lado, q.n[1] * h.lado], f = q.m.e / 2; const uno = (o, s) => { const O = suma(o, n, f), a0 = Math.atan2(q.t[1] * s, q.t[0] * s), a1 = Math.atan2(n[1], n[0]); let g = a1 - a0; while (g > Math.PI) g -= 2 * Math.PI; while (g < -Math.PI) g += 2 * Math.PI; return { o: O, r: hoja, a0, g, pts: [O, ...G.puntosArco(O, hoja, a0, g, 20)] }; }; return h.k === 'doble' ? [uno(q.a, 1), uno(q.b, -1)] : [h.mano > 0 ? uno(q.a, 1) : uno(q.b, -1)]; }

// Puntas reales de una cota: si nació en la esquina de un muro, la sigue cuando el muro se mueve
export function puntas(M, e) {
  const r = q => { const m = q && M.de(q.m); if (!m || m.t !== 'muro') return null; if (q.q === 'a' || q.q === 'b') return m[q.q]; const u = uniones(M.en(m.niv, 'muro')).get(m.id); return u && u[q.q] || null; };
  return [r(e.ra) || e.a, r(e.rb) || e.b];
}
export function ancla(M, niv, p, tol = 1) { const U = uniones(M.en(niv, 'muro')); for (const m of M.en(niv, 'muro')) { const u = U.get(m.id); for (const q of ['aI', 'aD', 'bI', 'bD']) if (u && dist(u[q], p) < tol) return { m: m.id, q }; for (const q of ['a', 'b']) if (dist(m[q], p) < tol) return { m: m.id, q }; } return undefined; }
// Contorno en planta de cualquier entidad (selección, choques, cajas)
export function huella(M, e) {
  switch (e.t) {
    case 'muro': { const U = uniones(M.en(e.niv, 'muro')); return U.get(e.id) ? poliMuro(e, U) : [e.a, e.b]; }
    case 'hueco': { const q = hueco(M, e); if (!q) return []; const k = q.m.e / 2; return [suma(q.a, q.n, k), suma(q.b, q.n, k), suma(q.b, q.n, -k), suma(q.a, q.n, -k)]; }
    case 'viga': { const n = izq(uni(resta(e.b, e.a))), k = e.w / 2; return [suma(e.a, n, k), suma(e.b, n, k), suma(e.b, n, -k), suma(e.a, n, -k)]; }
    case 'columna': return e.forma === 'circ' ? G.puntosArco(e.p, e.w / 2, 0, 2 * Math.PI, 6).slice(0, -1) : G.rect(e.p, e.w, e.d, e.r);
    case 'mueble': return G.rect(e.p, e.w, e.d, e.r); case 'fondo': return G.rect(e.p, e.w, e.d, e.r);
    case 'escalera': case 'rampa': return baseEsc(M, e)[0] || [e.p];
    case 'arco': return G.puntosArco(e.c, e.r, e.a0, e.g); case 'circulo': return G.puntosArco(e.c, e.r, 0, 2 * Math.PI).slice(0, -1);
    case 'cota': { const [a, b] = puntas(M, e), n = izq(uni(resta(b, a))); return [suma(a, n, e.off), suma(b, n, e.off)]; }
    case 'techo': return techo(e)[0].base; default: return e.pts || (e.a ? [e.a, e.b] : [e.p]);
  }
}
export const cajaDe = (M, l) => { const p = l.flatMap(e => huella(M, e)); return p.length ? G.caja(p) : null; };

// Mover arrastrando lo conectado: los muros vecinos se estiran y sus huecos conservan el sitio
export function mueve(M, ids, dx, dy, opt = {}) {
  const S = new Set(ids), sel = ids.map(i => M.de(i)).filter(e => e && !M.bloqueada(e)), v = [dx, dy], mur = sel.filter(e => e.t === 'muro'), otros = opt.suelto ? [] : M.en(null, 'muro').concat(M.en(null, 'separa')).filter(w => !S.has(w.id) && !M.bloqueada(w)), nuevos = new Map();
  for (const m of mur) for (const w of otros) { if (w.niv !== m.niv) continue; for (const k of ['a', 'b']) { const n = nuevos.get(w.id) || {}; if (n[k]) continue; if (dist(w[k], m.a) < 2 || dist(w[k], m.b) < 2) n[k] = suma(w[k], v); else { const q = G.aSeg(w[k], m.a, m.b); if (q.d <= m.e / 2 + 2 && q.t > 0 && q.t < 1 && !m.f) { const d = resta(w.b, w.a), X = corte(w.a, d, suma(m.a, v), resta(m.b, m.a)); if (X) { const u = uni(resta(m.b, m.a)), nn = izq(u), de = punto(resta(w[k], m.a), nn); n[k] = suma(X.p, d, de / punto(d, nn) || 0); } } } if (Object.keys(n).length) nuevos.set(w.id, n); } }
  for (const e of sel) { if (e.t === 'hueco') { if (S.has(e.muro)) continue; const q = hueco(M, e); M.edita(e.id, { s: Math.max(e.w / 2, Math.min(q.c.L - e.w / 2, e.s + punto(v, q.t))) }); continue; } M.toca(e.id); M.d.ents[e.id] = transformaMov(e, v); }
  for (const [id, n] of nuevos) { const w = M.de(id), c0 = camino(w), hs = M.en(w.niv, 'hueco').filter(h => h.muro === id).map(h => [h.id, c0.en(h.s).p]), r = { ...w, ...n }; if (dist(r.a, r.b) < 30) continue; M.toca(id); M.d.ents[id] = r; if (!w.f && w.t === 'muro') { const d = uni(resta(r.b, r.a)), L = dist(r.a, r.b); for (const [hi, p] of hs) { const h = M.de(hi); M.edita(hi, { s: Math.max(Math.min(h.w / 2, L / 2), Math.min(Math.max(L - h.w / 2, L / 2), punto(resta(p, r.a), d))) }); } } }
}
const transformaMov = (e, v) => { const r = { ...e }, f = p => suma(p, v); if (r.a) { r.a = f(r.a); r.b = f(r.b); } if (r.pts) r.pts = r.pts.map(f); if (r.p) r.p = f(r.p); if (Array.isArray(r.c)) r.c = f(r.c); return r; };
// Cambia el largo de un muro o línea desde su punto b
export function estira(M, id, L) { const e = M.de(id), u = uni(resta(e.b, e.a)), b = suma(e.a, u, L), v = resta(b, e.b); if (!(L > 30)) return; if (e.t !== 'muro') return M.edita(id, { b }); const ot = M.en(e.niv, 'muro').filter(w => w.id !== id && (dist(w.a, e.b) < 2 || dist(w.b, e.b) < 2)), gir = ot.filter(w => Math.abs(cruz(uni(resta(w.b, w.a)), u)) > .2); if (gir.length) mueve(M, gir.map(w => w.id), v[0], v[1]); const f = M.de(id); if (dist(f.b, b) > 1) M.edita(id, { b }); }
