// Dibuja una planta como lista de trazos. La misma lista va a la pantalla, al PDF, al SVG y al DXF.
// Trazos: L polilínea {pts, cerr}, A arco {c, r, a0, g}, T texto {p, txt, alt (mm de papel), r, al}. lw y dash en mm de papel.
import * as G from './geometria.js';
import * as D from './derivado.js';
import { escribe, area } from './unidades.js';
const { suma, resta, izq, uni, dist } = G;

// Símbolos de muebles en coordenadas propias: el respaldo queda en +d/2
export function simbolo(s, w, d) {
  const o = [], x = w / 2, y = d / 2, R = (x0, y0, x1, y1) => o.push({ k: 'L', cerr: 1, pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] }), L = (...p) => o.push({ k: 'L', pts: p }), E = (cx, cy, rx, ry = rx) => Math.abs(rx - ry) < 1 ? o.push({ k: 'A', c: [cx, cy], r: rx, a0: 0, g: 2 * Math.PI }) : o.push({ k: 'L', cerr: 1, pts: Array.from({ length: 28 }, (_, i) => [cx + rx * Math.cos(i * Math.PI / 14), cy + ry * Math.sin(i * Math.PI / 14)]) });
  switch (s) {
    case 'sofa': { const b = Math.min(170, w * .12), r = Math.min(220, d * .28); R(-x, -y, x, y); R(-x, -y, -x + b, y); R(x - b, -y, x, y); L([-x + b, y - r], [x - b, y - r]); break; }
    case 'sofaL': { const q = Math.min(920, d * .65), c = Math.min(740, w * .4); o.push({ k: 'L', cerr: 1, pts: [[-x, y], [x, y], [x, -y], [x - c, -y], [x - c, y - q], [-x, y - q]] }); L([-x, y - 220], [x, y - 220]); break; }
    case 'cama': R(-x, -y, x, y); L([-x, y - d * .32], [x, y - d * .32]); if (w > 1200) { R(-x + 80, y - 460, -40, y - 120); R(40, y - 460, x - 80, y - 120); } else R(-x + 80, y - 460, x - 80, y - 120); break;
    case 'lavadora': R(-x, -y, x, y); E(0, -20, Math.min(w, d) * .32); break;
    case 'carro': o.push({ k: 'L', cerr: 1, pts: [[-x, -y + 350], [-x + 250, -y], [x - 250, -y], [x, -y + 350], [x, y - 300], [x - 250, y], [-x + 250, y], [-x, y - 300]] }); R(-x + 180, -d * .2, x - 180, d * .28); break;
    case 'silla': R(-x, -y, x, y); L([-x, y - 80], [x, y - 80]); break;
    case 'red': E(0, 0, x, y); break;
    case 'alfombra': R(-x, -y, x, y); R(-x + 80, -y + 80, x - 80, y - 80); break;
    case 'alfombraR': E(0, 0, x, y); E(0, 0, Math.max(10, x - 100), Math.max(10, y - 100)); break;
    case 'planta': for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; L([0, 0], [x * Math.cos(a), y * Math.sin(a)]); } E(0, 0, x * .55, y * .55); break;
    case 'lampara': E(0, 0, x, y); L([-x * .7, 0], [x * .7, 0]); L([0, -y * .7], [0, y * .7]); break;
    case 'abanico': for (let i = 0; i < 5; i++) { const a = i * 2 * Math.PI / 5, c = Math.cos(a), t = Math.sin(a), v = 60; o.push({ k: 'L', cerr: 1, pts: [[80, -v], [x, -v], [x, v], [80, v]].map(([p, q]) => [p * c - q * t, p * t + q * c]) }); } E(0, 0, 80); break;
    case 'cortina': { const p = []; for (let i = 0; i <= 24; i++) p.push([-x + w * i / 24, (i % 2 ? 1 : -1) * 25]); L(...p); break; }
    case 'alto': o.push({ k: 'L', cerr: 1, dash: [1.2, .8], pts: [[-x, -y], [x, -y], [x, y], [-x, y]] }); break;
    case 'fregadero': { R(-x, -y, x, y); const q = Math.min(370, x - 40), v = Math.min(200, y - 40); R(-q, -v, -10, v); R(10, -v, q, v); break; }
    case 'estufa': R(-x, -y, x, y); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) E(a * w * .24, b * d * .2, Math.min(w, d) * .13); break;
    case 'inodoro': R(-x, y - 200, x, y); E(0, -100, x * .9, Math.max(40, d / 2 - 110)); break;
    case 'lavamanos': R(-x, -y, x, y); E(0, -20, Math.min(x * .7, 240), y * .62); break;
    case 'ducha': R(-x, -y, x, y); L([-x, -y], [x, y]); L([-x, y], [x, -y]); E(0, 0, 40); break;
    default: R(-x, -y, x, y);
  }
  return o;
}
const giro = (t, p, r) => { const a = r * Math.PI / 180, f = q => suma(p, G.gira(q, a)); return t.k === 'A' ? { ...t, c: f(t.c), a0: t.a0 + a } : { ...t, pts: t.pts.map(f) }; };

// Muros cortados a la altura zc, sin las aberturas que la cruzan
export function murosCortados(M, niv, zc = 1200) {
  const ms = M.en(niv, 'muro'), U = D.uniones(ms), hu = M.en(niv, 'hueco'), r = [];
  for (const m of ms) {
    const H = M.altoDe(m), corta = H + m.z > zc, c = D.camino(m), hs = hu.filter(h => h.muro === m.id && h.z < zc && h.z + h.h > zc).map(h => { const q = D.hueco(M, h); return [q.s - h.w / 2, q.s + h.w / 2]; }).sort((a, b) => a[0] - b[0]); let s = 0; const tr = []; for (const [a, b] of hs) { if (a > s + 1) tr.push([s, a]); s = Math.max(s, b); } if (s < c.L - 1) tr.push([s, c.L]);
    const u = U.get(m.id); for (const [a, b] of tr) { const S = [a, ...c.pasos.filter(p => p > a && p < b), b], g = S.map(q => D.lado(m, c, U, q, 1)); if (b >= c.L && u.nb) g.push(u.nb); g.push(...S.reverse().map(q => D.lado(m, c, U, q, -1))); if (a <= 0 && u.na) g.push(u.na); r.push({ m, g, corta }); }
  }
  return r;
}

export function cota(M, a, b, off, u, capa = 'cotas', id, txt) {
  const n = izq(uni(resta(b, a))), p = suma(a, n, off), q = suma(b, n, off), t = uni(resta(b, a)), s = Math.sign(off) || 1; let r = Math.atan2(t[1], t[0]) * 180 / Math.PI; if (r > 90.01) r -= 180; if (r <= -89.99) r += 180;
  const arriba = G.gira([0, 1], r * Math.PI / 180), o = [{ k: 'L', pts: [p, q], capa, id, lw: .18, col: 'cota' }];
  for (const [x, y] of [[a, p], [b, q]]) { if (Math.abs(off) > 60) o.push({ k: 'L', pts: [suma(x, n, s * Math.min(50, Math.abs(off) / 3)), y], capa, id, lw: .13, col: 'cota' }); o.push({ k: 'K', p: y, a: Math.atan2(t[1], t[0]) + Math.PI / 4, capa, id, lw: .35, col: 'cota' }); }
  o.push({ k: 'T', p: G.med(p, q), txt: txt || escribe(dist(a, b), u), alt: 2.2, r, dy: 1, capa, id, col: 'cota', arriba }); return o;
}

// Cotas automáticas por fuera de la casa: una cadena con aberturas y otra con el total
export function cotasAuto(M, niv, k) {
  const o = [], u = M.d.u, ms = M.en(niv, 'muro');
  for (const g of D.contorno(M, niv)) { const L = G.limpia(g, 2); L.forEach((a, i) => { const b = L[(i + 1) % L.length], l = dist(a, b); if (l < 400) return; const t = uni(resta(b, a)), n = izq(t), s = [];
    for (const m of ms) { if (m.f || Math.abs(G.cruz(uni(resta(m.b, m.a)), t)) > .01 || Math.abs(Math.abs(G.punto(resta(m.a, a), n)) - m.e / 2) > 3) continue; for (const h of M.en(niv, 'hueco')) if (h.muro === m.id) { const q = D.hueco(M, h), c = G.punto(resta(q.p, a), t); if (c > 0 && c < l) s.push(c - h.w / 2, c + h.w / 2); } }
    s.sort((x, y) => x - y); const c = [0, ...s, l].filter((x, j, v) => !j || x - v[j - 1] > 20), d = 7 * k; if (c.length > 2) for (let j = 1; j < c.length; j++) o.push(...cota(M, suma(a, t, c[j - 1]), suma(a, t, c[j]), -d, u)); o.push(...cota(M, a, b, c.length > 2 ? -d - 7 * k : -d, u)); }); }
  return o;
}
// Medidas libres de un cuarto rectangular
export function medidasCuarto(c) { const g = c.neto; if (g.length !== 4) return null; const a = dist(g[0], g[1]), b = dist(g[1], g[2]); if (Math.abs(a - dist(g[2], g[3])) > 2 || Math.abs(G.punto(uni(resta(g[1], g[0])), uni(resta(g[2], g[1])))) > .01) return null; const h = Math.abs(g[1][0] - g[0][0]) > Math.abs(g[1][1] - g[0][1]); return h ? [a, b] : [b, a]; }
export const ordenCuadro = l => l.slice().sort((a, b) => a.id < b.id ? -1 : 1);
export function marcas(M) { const o = {}, n = { P: 0, V: 0 }; for (const nv of M.d.niveles) for (const h of M.en(nv.id, 'hueco').sort((a, b) => a.id < b.id ? -1 : 1)) { if (h.k === 'abertura') continue; const q = D.esPuerta(h) ? 'P' : 'V'; o[h.id] = q + ++n[q]; } return o; }

export function planta(M, niv, op = {}) {
  const { k = M.d.escala, auto = true, muebles = true, cuartos = true, marcas: conMarcas = false, zc = 1200, techos = false } = op, o = [], u = M.d.u, ver = c => M.d.capas[c]?.ver !== false, pon = (e, t, x = {}) => o.push({ capa: e.capa, id: e.id, lw: .25, ...t, ...x }), E = M.en(niv);
  const cap = E.filter(e => ver(e.capa));
  for (const e of cap.filter(e => e.t === 'losa')) pon(e, { k: 'L', pts: e.pts, cerr: 1, lw: .18, trama: e.k, fill: 'losa-' + e.k });
  if (cuartos && ver('cuartos')) for (const c of D.espacios(M, niv)) o.push({ k: 'L', pts: c.neto, hoyos: c.hoyos, cerr: 1, capa: 'cuartos', id: c.id, lw: 0, fill: 'cuarto', cuarto: c });
  if (muebles) for (const e of cap.filter(e => e.t === 'mueble').sort((a, b) => a.z - b.z)) { const sb = op.simb?.(e) || 'caja'; for (const t of simbolo(sb, e.w, e.d)) pon(e, giro(t, e.p, e.r), { lw: .18, fill: t.k === 'L' && t.cerr || t.k === 'A' ? 'mueble' : undefined, col: 'mueble' }); }
  for (const e of cap.filter(e => e.t === 'escalera')) { const s = D.escalones(M, e); for (const q of s.l) pon(e, { k: 'L', pts: q.g, cerr: 1, fill: 'papel' }); const a = s.l[0].g, z = s.l.at(-1).g; const ps = s.l.map(q => G.centro(q.g)); pon(e, { k: 'L', pts: [G.med(a[0], a[3]), ...ps] }); const f = ps.at(-1), t = uni(resta(f, ps.at(-2) || G.med(a[0], a[3]))); pon(e, { k: 'L', pts: [suma(suma(f, t, -160), izq(t), 90), f, suma(suma(f, t, -160), izq(t), -90)] }); pon(e, { k: 'T', p: suma(G.med(a[0], a[3]), G.gira([-150, 0], e.r * Math.PI / 180)), txt: `SUBE ${s.n}`, alt: 1.8, r: 0 }); }
  for (const e of cap.filter(e => e.t === 'rampa')) { const g = D.baseEsc(M, e)[0], q = G.gira([e.largo, 0], e.r * Math.PI / 180), f = suma(e.p, q, .92), t = uni(q); pon(e, { k: 'L', pts: g, cerr: 1, fill: 'papel' }); pon(e, { k: 'L', pts: [e.p, f] }); pon(e, { k: 'L', pts: [suma(suma(f, t, -200), izq(t), 110), f, suma(suma(f, t, -200), izq(t), -110)] }); pon(e, { k: 'T', p: suma(e.p, q, .45), dy: 1, txt: `Rampa ${(e.alto / e.largo * 100).toFixed(1)} %`, alt: 1.8, r: 0 }); }
  // muros: relleno y contorno unido
  if (ver('muros')) {
    const pz = murosCortados(M, niv, zc); for (const p of pz) o.push({ k: 'L', pts: p.g, cerr: 1, capa: p.m.capa, id: p.m.id, lw: 0, fill: !p.corta ? 'bajo' : p.m.clase === 'cristal' ? 'cristal' : 'muro' });
    for (const corta of [true, false]) for (const p of G.une(pz.filter(p => p.corta === corta).map(p => p.g))) for (const r of p) o.push({ k: 'L', pts: r, cerr: 1, capa: 'muros', lw: corta ? .5 : .25, borde: 1 });
  }
  const mk = conMarcas ? marcas(M) : {};
  if (ver('huecos')) for (const h of E.filter(e => e.t === 'hueco')) {
    const q = D.hueco(M, h); if (!q) continue; const { a, b, n, t } = q, e = q.m.e / 2, P = (p, d) => suma(p, n, d), x = {}; const alto = h.z >= zc || h.z + h.h <= zc;
    if (alto) { pon(h, { k: 'L', pts: [P(a, e), P(b, e), P(b, -e), P(a, -e)], cerr: 1, dash: [1, .7], lw: .18, claro: 1 }); }
    else if (h.k === 'abertura') { for (const s of [e, -e]) pon(h, { k: 'L', pts: [P(a, s), P(b, s)], dash: [1.5, 1], lw: .18 }); }
    else if (h.k === 'puerta' || h.k === 'doble') { for (const z of D.barrido(M, h)) { const f = G.enArco(z.o, z.r, z.a0 + z.g), v = uni(resta(f, z.o)), w = izq(v), s = -Math.sign(z.g); pon(h, { k: 'L', pts: [z.o, f, suma(f, w, s * 40), suma(z.o, w, s * 40)], cerr: 1, lw: .35, fill: 'papel' }); pon(h, { k: 'A', c: z.o, r: z.r, a0: z.a0, g: z.g, lw: .18 }); } }
    else if (h.k === 'corrediza' || h.k === 'closet') { const m = q.p, s = 40; for (const [i, j, d] of [[a, suma(m, t, s), 12], [suma(m, t, -s), b, -12]]) pon(h, { k: 'L', pts: [P(i, d - 9), P(j, d - 9), P(j, d + 9), P(i, d + 9)], cerr: 1, lw: .25 }); }
    else if (h.k === 'garaje' || h.k === 'porton') { pon(h, { k: 'L', pts: [P(a, 0), P(b, 0)], dash: [2, 1], lw: .35 }); }
    else { for (const s of [e, -e]) pon(h, { k: 'L', pts: [P(a, s), P(b, s)], lw: .25 }); for (const s of h.k === 'panoramica' ? [0] : [14, -14]) pon(h, { k: 'L', pts: [P(a, s), P(b, s)], lw: .18 }); if (h.k === 'persiana' || h.k === 'bloque') for (let i = 1; i < 6; i++) { const c = suma(a, t, h.w * i / 6); pon(h, { k: 'L', pts: [P(c, 30), P(c, -30)], lw: .13 }); } }
    pon(h, { k: 'L', pts: [P(a, e), P(b, e), P(b, -e), P(a, -e)], cerr: 1, lw: 0, toca: 1 });
    if (mk[h.id]) { const a = D.esPuerta(h) ? h.lado || 1 : 1, en = v => D.espacios(M, niv).some(c => G.dentro(suma(q.p, n, v * (e + 4 * k)), c.neto)), s = en(a) ? a : en(-a) ? -a : a, p = suma(q.p, n, s * (e + 4 * k)); pon(h, { k: 'A', c: p, r: 2.6 * k, a0: 0, g: 2 * Math.PI, lw: .18, col: 'cota' }); pon(h, { k: 'T', p, txt: mk[h.id], alt: 1.9, r: 0, col: 'cota' }); }
  }
  for (const e of cap) switch (e.t) {
    case 'columna': pon(e, { k: 'L', pts: D.huella(M, e), cerr: 1, lw: .5, fill: 'columna' }); break;
    case 'viga': pon(e, { k: 'L', pts: D.huella(M, e), cerr: 1, dash: [2, 1], lw: .25 }); break;
    case 'baranda': { const a = G.paralela(e.pts, 25), b = G.paralela(e.pts, -25); pon(e, { k: 'L', pts: [...a, ...b.reverse()], cerr: 1, lw: .18 }); break; }
    case 'techo': if (techos) for (const p of D.techo(e)) for (const c of p.caras) pon(e, { k: 'L', pts: c.map(q => q.slice(0, 2)), cerr: 1, lw: .25 }); else pon(e, { k: 'L', pts: D.techo(e)[0].base, cerr: 1, dash: [3, 1.2], lw: .18 }); break;
    case 'luz': pon(e, { k: 'A', c: e.p, r: 90, a0: 0, g: 2 * Math.PI, lw: .25, col: 'luz' }); pon(e, { k: 'L', pts: [suma(e.p, [-130, 0]), suma(e.p, [130, 0])], lw: .18, col: 'luz' }); pon(e, { k: 'L', pts: [suma(e.p, [0, -130]), suma(e.p, [0, 130])], lw: .18, col: 'luz' }); break;
    case 'separa': pon(e, { k: 'L', pts: [e.a, e.b], dash: [1, 1], lw: .13, col: 'gris' }); break;
    case 'linea': pon(e, { k: 'L', pts: [e.a, e.b] }); break;
    case 'poli': pon(e, { k: 'L', pts: e.pts, cerr: e.cerrada ? 1 : 0 }); break;
    case 'arco': pon(e, { k: 'A', c: e.c, r: e.r, a0: e.a0, g: e.g }); break;
    case 'circulo': pon(e, { k: 'A', c: e.c, r: e.r, a0: 0, g: 2 * Math.PI }); break;
    case 'texto': pon(e, { k: 'T', p: e.p, txt: e.txt || 'Texto', alt: e.alt, r: e.r }); break;
    case 'cota': { const [a, b] = D.puntas(M, e); o.push(...cota(M, a, b, e.off, u, e.capa, e.id)); break; }
    case 'eje': case 'corte': { const t = uni(resta(e.b, e.a)); pon(e, { k: 'L', pts: [e.a, e.b], dash: [4, 1, 1, 1], lw: e.t === 'corte' ? .5 : .18, col: 'eje' }); for (const [p, s] of e.t === 'eje' ? [[e.a, -1]] : [[e.a, -1], [e.b, 1]]) { const c = suma(p, t, s * 3.5 * k); pon(e, { k: 'A', c, r: 3.5 * k, a0: 0, g: 2 * Math.PI, lw: .25, col: 'eje' }); pon(e, { k: 'T', p: c, txt: e.n || '1', alt: 2.8, r: 0, col: 'eje' }); if (e.t === 'corte') { const v = izq(t), f = suma(c, v, e.mira * 7 * k); pon(e, { k: 'L', cerr: 1, fill: 'muro', lw: .18, col: 'eje', pts: [f, suma(suma(c, v, e.mira * 3.6 * k), t, 2.2 * k), suma(suma(c, v, e.mira * 3.6 * k), t, -2.2 * k)] }); } } break; }
  }
  if (cuartos && ver('cuartos')) for (const c of D.espacios(M, niv)) { const m = medidasCuarto(c), b = G.caja(c.neto), an = (b[2] - b[0]) / k, cab = (t, a) => Math.max(1.5, Math.min(a, an / (t.length * .56))); o.push({ k: 'T', p: c.cen, dy: 1.3, txt: c.n, alt: cab(c.n, 2.9), r: 0, capa: 'cuartos', id: c.id, neg: 1 }, { k: 'T', p: c.cen, dy: -2.2, txt: area(c.area, u), alt: 2.1, r: 0, capa: 'cuartos', id: c.id }); if (m && an > 17) o.push({ k: 'T', p: c.cen, dy: -5.2, txt: m.map(v => escribe(v, u)).join(' × '), alt: 1.9, r: 0, capa: 'cuartos', id: c.id }); }
  if (auto && ver('cotas')) o.push(...cotasAuto(M, niv, k));
  return o;
}
// Caja de una lista de trazos
export function cajaTrazos(l, k = 48) { const p = []; for (const t of l) { if (t.pts) p.push(...t.pts); else if (t.k === 'A') p.push([t.c[0] - t.r, t.c[1] - t.r], [t.c[0] + t.r, t.c[1] + t.r]); else if (t.k === 'T') { const w = t.txt.length * t.alt * k * .3; p.push([t.p[0] - w, t.p[1] - t.alt * k], [t.p[0] + w, t.p[1] + t.alt * k]); } } return p.length ? G.caja(p) : [0, 0, 5000, 4000]; }
