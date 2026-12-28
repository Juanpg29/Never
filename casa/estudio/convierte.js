// Pasa una casa del diseñador de interiores al modelo del estudio, con sus medidas, huecos, colores y muebles.
import { Modelo, vacio } from './modelo.js';
import { cuartos } from './derivado.js';
const K = 1000, P = (x, z) => [x * K, -z * K];
const HUE = { persiana: 'persiana', puerta: 'puerta', puertaInt: 'puerta', puertaVidrio: 'puerta', corrediza: 'corrediza', closet: 'closet', bloques: 'bloque', vacio: 'abertura', ventana: 'ventana' };
const PISO = { mosaico: 'ceramica', porcelana: 'porcelanato', barro: 'terracota', cemento: 'hormigon', marmol: 'marmol', madera: 'roble', espiga: 'roble', terrazo: 'granito', loseta: 'ceramica' };
export function convierte(st, n, { plano, catalogo }) {
  const p = plano(st.dims), M = new Modelo(vacio(n)), s = st.sur, col = k => /^#[0-9a-f]{6}$/i.test(s[k]) ? s[k] : undefined, pisoM = k => { const f = s.pisos[k]; return f && PISO[f.m] ? PISO[f.m] + '@' + f.c : undefined; }, niv = 'n1', H = p.H * K;
  M.d.niveles[0].h = H; M.d.estilo = { pal: st.pal || null, sur: Object.fromEntries(Object.entries(s).filter(([, v]) => typeof v === 'string')) }; M.d.origen = { casa: st.dims.casa || 'primera' }; M.d.acab.techo = col('techo') || M.d.acab.techo; const f0 = col('fachada'); if (f0) M.d.acab.ext = f0;
  M.cambia('Convertir', () => {
    for (const w of p.paredes) { const x = w.eje === 'x', a = x ? P(w.a, w.p) : P(w.p, w.a), b = x ? P(w.b, w.p) : P(w.p, w.b), iz = x ? w.menos : w.mas, de = x ? w.mas : w.menos, m = M.pon({ t: 'muro', niv, a, b, e: w.t * K, h: w.h ? w.h * K : 0, clase: w.out ? 'ext' : 'int', mi: iz && col(iz), md: de && col(de) }); if (!m) continue;
      for (const h of w.hu) { const [g, l] = h.g || ['a', 1]; M.pon({ t: 'hueco', muro: m.id, k: HUE[h.k] || (h.y0 > .1 ? 'ventana' : 'abertura'), s: ((h.a + h.b) / 2 - w.a) * K, w: (h.b - h.a) * K, z: h.y0 * K, h: (h.y1 - h.y0) * K, mano: g === 'b' ? -1 : 1, lado: x ? -l : l, ...(h.k === 'puertaVidrio' ? { mat: 'aluminio' } : h.k.startsWith('puerta') && col('puerta') ? { mat: col('puerta') } : {}) }); } }
    // límites entre zonas abiertas
    const Z = p.zonas, muroEn = (eje, c, a, b) => p.paredes.some(w => w.eje === eje && Math.abs(w.p - c) < .3 && w.a <= a + .3 && w.b >= b - .3 && !w.hu.some(h => h.k === 'vacio' && h.y0 < .1)); const ya = [];
    for (const A of Z) for (const B of Z) { if (A === B) continue; if (Math.abs(A.x1 - B.x0) < .4) { const a = Math.max(A.z0, B.z0), b = Math.min(A.z1, B.z1), c = (A.x1 + B.x0) / 2; if (b - a > .5 && !muroEn('z', c, a, b)) ya.push([P(c, a - .25), P(c, b + .25)]); } if (Math.abs(A.z1 - B.z0) < .4) { const a = Math.max(A.x0, B.x0), b = Math.min(A.x1, B.x1), c = (A.z1 + B.z0) / 2; if (b - a > .5 && !muroEn('x', c, a, b)) ya.push([P(a - .25, c), P(b + .25, c)]); } }
    for (const [a, b] of ya) M.pon({ t: 'separa', niv, a, b });
    for (const z of Z) { const lx = z.lx ?? (z.x0 + z.x1) / 2, lz = z.lz ?? (z.z0 + z.z1) / 2, q = p.pisos.filter(f => lx >= f.r[0] && lx <= f.r[2] && lz >= f.r[1] && lz <= f.r[3]).at(-1); M.pon({ t: 'cuarto', niv, p: P(lx, lz), n: z.n, piso: q && pisoM(q.k) }); }
    // pisos que quedan fuera de los cuartos cerrados (marquesina, terraza)
    const C = cuartos(M.en(niv, 'muro'), M.en(niv, 'separa')).cuartos.map(c => c.neto); for (const q of p.pisos) { const [x0, z0, x1, z1] = q.r, c = P((x0 + x1) / 2, (z0 + z1) / 2); if (!C.some(g => dentro(c, g))) M.pon({ t: 'losa', niv, k: 'terraza', z: -10, e: 120, pts: [P(x0, z1), P(x1, z1), P(x1, z0), P(x0, z0)], mat: pisoM(q.k) }); }
    for (const [x, z, a] of p.columnas || []) M.pon({ t: 'columna', niv, p: P(x, z), w: a * K, d: a * K }); if (p.esc && p.esc.z1) M.pon({ t: 'escalera', niv, p: P(p.esc.x / 2, p.esc.z0), r: 270, w: p.esc.x * K, largo: (p.esc.z1 - p.esc.z0) * K, alto: p.esc.alto * K, n: p.esc.n, mat: col('escalera') || 'roble' });
    for (const i of st.items) { const q = catalogo[i.t] || catalogo.propio; M.pon({ t: 'mueble', niv, c: catalogo[i.t] ? i.t : 'propio', p: P(i.x, i.z), w: (i.w ?? q.t[0]) * K, d: (i.d ?? q.t[1]) * K, h: (i.h ?? q.t[2]) * K, z: q.techo ? Math.max(0, H - (i.h ?? q.t[2]) * K) : (i.y ?? q.y ?? 0) * K, r: ((i.r || 0) % 360 + 360) % 360, c1: i.c1, c2: i.c2, ...(i.n ? { n: i.n } : {}) }); }
  }); M.atras = []; return M.d;
}
const dentro = (p, g) => { let d = false; for (let i = 0, j = g.length - 1; i < g.length; j = i++) { const a = g[i], b = g[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) d = !d; } return d; };
// Diseño inicial de una casa, cuando todavía no hay ninguno guardado
export function base(c, casas, catalogo, arregla = l => l) { const C = casas[c], arma = a => { const [t, x, z, r = 0, o = {}] = a, q = catalogo[t] || catalogo.propio; return { t, x, z, r, w: q.t[0], d: q.t[1], h: q.t[2], ...o }; }; return { dims: { ...C.base }, sur: JSON.parse(JSON.stringify(C.sur)), pal: null, items: arregla([...C.fijos, ...C.dist[C.inicial][1]].map(arma), C) }; }
