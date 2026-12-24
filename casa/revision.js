// Geometría del diseño y revisión de circulación, choques y distancias.
const esMural = i => !!(i.mural || (CATALOGO[i.t] || {}).mural);
function colorDe(st, i) { const T = CATALOGO[i.t] || CATALOGO.propio; return [i.c1, i.c2].map((c, k) => { c = c || T.c[k]; if (c[0] === '#') return c; return c[0] === '@' ? st.sur[c.slice(1)] : (st.pal || PAPEL)[c] || PAPEL[c] || '#999999'; }); }
function esquinas(i, m = 0) { const a = i.r * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), w = i.w / 2 + m, d = i.d / 2 + m; return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, z]) => [i.x + x * c + z * s, i.z - x * s + z * c]); }
// superficies de pared a las que se pega un mueble: n = normal hacia el cuarto
function caras(p) {
  const o = []; for (const w of p.paredes) for (const s of [1, -1]) if (s > 0 ? w.mas : w.menos) o.push({ id: w.id, eje: w.eje, p: w.p + s * w.t / 2, a: w.a, b: w.b, n: s });
  o.push({ id: 'reloj', eje: 'z', p: p.esc.x + .06, a: p.esc.muro, b: p.Z(5.2), n: 1 }); return o;
}
function paredCerca(p, i, max = .45) { let m = null, md = max; for (const c of caras(p)) { const [u, v] = c.eje === 'x' ? [i.x, i.z] : [i.z, i.x], d = (v - c.p) * c.n; if (u > c.a - .05 && u < c.b + .05 && d > -.25 && d < md + (0) && Math.abs(d) < md) { md = Math.abs(d); m = c; } } return m; }
const giroDe = c => c.eje === 'x' ? (c.n > 0 ? 0 : 180) : (c.n > 0 ? 90 : -90);
function encaja(p, i, x, z, iman = true) {
  const T = CATALOGO[i.t] || CATALOGO.propio, { W, L } = p.d;
  if (esMural(i)) { const c = paredCerca(p, { ...i, x, z }, 99); if (c) { i.r = giroDe(c); const f = c.p + c.n * (i.d / 2 + .004), u = Math.max(c.a + i.w / 2, Math.min(c.b - i.w / 2, c.eje === 'x' ? x : z)); if (c.eje === 'x') { i.x = u; i.z = f; } else { i.x = f; i.z = u; } } return; }
  i.x = x; i.z = z; const e = esquinas(i), xs = e.map(q => q[0]), zs = e.map(q => q[1]); let x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs); const q = iman && !T.plano && !T.techo ? .1 : 0;
  if (x0 < q) i.x += .01 - x0; else if (x1 > W - q) i.x -= x1 - W + .01; if (z0 < q) i.z += .01 - z0; else if (z1 > L - q) i.z -= z1 - L + .01;
}
function chocan(a, b) { const A = esquinas(a, -.025), B = esquinas(b, -.025); for (const P of [A, B]) for (let k = 0; k < 2; k++) { const ex = P[k + 1][0] - P[k][0], ez = P[k + 1][1] - P[k][1], pr = Q => { const v = Q.map(q => q[0] * -ez + q[1] * ex); return [Math.min(...v), Math.max(...v)]; }, [a0, a1] = pr(A), [b0, b1] = pr(B); if (a1 <= b0 || b1 <= a0) return false; } return true; }
// el sofá en L ocupa dos rectángulos: respaldo y extensión
function partes(i) { if (i.t !== 'sofaL') return [i]; const a = i.r * Math.PI / 180, en = (x, z, w, d) => ({ ...i, t: 'parte', w, d, x: i.x + x * Math.cos(a) + z * Math.sin(a), z: i.z - x * Math.sin(a) + z * Math.cos(a) }); return [en(0, -i.d / 2 + .46, i.w, .92), en(i.w / 2 - .37, 0, .74, i.d)]; }
const segD = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz); };
function separa(a, b) { if (chocan(a, b)) return 0; const A = esquinas(a), B = esquinas(b); let m = 9; for (const [P, Q] of [[A, B], [B, A]]) for (const p of P) for (let k = 0; k < 4; k++) m = Math.min(m, segD(p, Q[k], Q[(k + 1) % 4])); return m; }

const FUENTES = {
  paso: ['Homestyler: anchos de paso', 'https://www.homestyler.com/article/ideas/walkway-width-guide-sofa-coffee-table-bed-and-door-clearances'],
  sala: ['Homes & Gardens: distancias en la sala', 'https://www.homesandgardens.com/interior-design/living-rooms/a-guide-to-living-room-clearances-measurements-and-spacing'],
  comedor: ['Room & Board: cómo medir el comedor', 'https://www.roomandboard.com/ideas-advice/design-your-space/dining-kitchen/how-to-measure-your-dining-space'],
  cocina: ['NKBA: guía de planificación de cocinas', 'https://kb.nkba.org/uploads/2022/05/Kitchen-Planning-Guidelines.pdf'],
  tv: ['TechRadar: distancia al televisor', 'https://www.techradar.com/news/tv-viewing-distance'],
  color: ['Bob Vila: la regla 60-30-10', 'https://bobvila.com/articles/60-30-10-rule'],
};

function revisar(st, fmt) {
  const p = plano(st.dims), { W, L } = st.dims, av = [], rutas = [], T = i => CATALOGO[i.t] || CATALOGO.propio, nom = i => (i.n || T(i).n).toLowerCase();
  const suelo = st.items.filter(i => !T(i).plano && !T(i).techo && !T(i).encima && !(esMural(i) && (i.y || 0) > .4) && i.t !== 'cortina' && i.t !== 'tv' && i.t !== 'ducha');
  const pon = (ok, txt, ids = [], f) => av.push({ ok, txt, ids, f }), asiento = i => /^(silla|banqueta)/.test(i.t), mesa = i => /^(mesaR|mesaCristal|peninsula|isla|escritorio)/.test(i.t);
  // choques
  for (let a = 0; a < suelo.length; a++) for (let b = a + 1; b < suelo.length; b++) { const A = suelo[a], B = suelo[b]; if ((A.fijo && B.fijo) || (asiento(A) && mesa(B)) || (asiento(B) && mesa(A)) || !partes(A).some(k => partes(B).some(l => chocan(k, l)))) continue; pon(0, `Chocan: ${nom(A)} y ${nom(B)}.`, [A.id, B.id]); }
  for (const z of p.libres) { const r = { x: (z.x0 + z.x1) / 2, z: (z.z0 + z.z1) / 2, w: z.x1 - z.x0, d: z.z1 - z.z0, r: 0 }; const e = suelo.filter(i => partes(i).some(k => chocan(r, k))); if (e.length) pon(0, `${e.map(nom).join(' y ')} ${e.length > 1 ? 'estorban' : 'estorba'} en ${z.n}.`.replace(/^./, c => c.toUpperCase()), e.map(i => i.id)); }
  // circulación en cuadrícula de 5 cm
  const q = .05, nx = Math.ceil(W / q), nz = Math.ceil(L / q), D = new Float32Array(nx * nz).fill(99), ix = (x, z) => z * nx + x;
  const cajas = suelo.flatMap(partes).map(i => ({ i, a: i.r * Math.PI / 180 })), e = p.esc;
  for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
    const X = (x + .5) * q, Z = (z + .5) * q; let b = x === 0 || z === 0 || x === nx - 1 || z === nz - 1 || (X < e.x + .06 && Z > e.z0 && Z < p.Z(5.2)) || p.paredes.some(w => !w.out && (w.eje === 'x' ? Math.abs(Z - w.p) < w.t / 2 + .02 && X > w.a && X < w.b : Math.abs(X - w.p) < w.t / 2 + .02 && Z > w.a && Z < w.b));
    if (!b) for (const { i, a } of cajas) { const dx = X - i.x, dz = Z - i.z; if (Math.abs(dx * Math.cos(a) - dz * Math.sin(a)) < i.w / 2 && Math.abs(dx * Math.sin(a) + dz * Math.cos(a)) < i.d / 2) { b = true; break; } }
    if (b) D[ix(x, z)] = 0;
  }
  const r2 = Math.SQRT2; for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) { const k = ix(x, z); if (x) D[k] = Math.min(D[k], D[k - 1] + 1); if (z) { D[k] = Math.min(D[k], D[k - nx] + 1); if (x) D[k] = Math.min(D[k], D[k - nx - 1] + r2); if (x < nx - 1) D[k] = Math.min(D[k], D[k - nx + 1] + r2); } }
  for (let z = nz - 1; z >= 0; z--) for (let x = nx - 1; x >= 0; x--) { const k = ix(x, z); if (x < nx - 1) D[k] = Math.min(D[k], D[k + 1] + 1); if (z < nz - 1) { D[k] = Math.min(D[k], D[k + nx] + 1); if (x < nx - 1) D[k] = Math.min(D[k], D[k + nx + 1] + r2); if (x) D[k] = Math.min(D[k], D[k + nx - 1] + r2); } }
  const cerca = (m, u) => { let b = -1, bd = 9; const R = 10; const cx = Math.floor(m.x / q), cz = Math.floor(m.z / q); for (let z = cz - R; z <= cz + R; z++) for (let x = cx - R; x <= cx + R; x++) { if (x < 0 || z < 0 || x >= nx || z >= nz || D[ix(x, z)] < u) continue; const d = Math.hypot(x - cx, z - cz); if (d < R && d / R < bd) { bd = d / R; b = ix(x, z); } } return b; };
  const camino = (a, b, u) => { const s = cerca(a, u), g = cerca(b, u); if (s < 0 || g < 0) return null; const de = new Int32Array(nx * nz).fill(-1), c = [s]; de[s] = s; for (let k = 0; k < c.length; k++) { const n = c[k]; if (n === g) { const o = []; for (let v = g; v !== s; v = de[v]) o.push([(v % nx + .5) * q, (Math.floor(v / nx) + .5) * q]); return o.reverse(); } for (const v of [n - 1, n + 1, n - nx, n + nx]) if (v >= 0 && v < D.length && de[v] < 0 && D[v] >= u) { de[v] = n; c.push(v); } } return null; };
  for (const m of p.metas) {
    let best = null, u = 0; for (let k = 12; k >= 4; k--) { const c = camino(p.entrada, m, k); if (c) { best = c; u = k; break; } }
    const an = u * 2 * q; if (best) rutas.push({ pts: best, ok: an >= .9 ? 1 : an >= .7 ? .5 : 0 });
    if (!best) pon(0, `No queda paso hasta ${m.n}.`, [], 'paso'); else pon(an >= .9 ? 1 : an >= .7 ? .5 : 0, `Paso hasta ${m.n}: ${an >= 1.2 ? 'más de ' : 'unos '}${fmt(an)}${an >= .9 ? '' : `. Lo cómodo son ${fmt(.9)}`}.`, [], 'paso');
  }
  // sala
  const sofas = suelo.filter(i => /^sofa/.test(i.t) && i.t !== 'sofaCama'), centro = suelo.filter(i => /^mesaCentro/.test(i.t)), tv = st.items.find(i => i.t === 'tv');
  for (const m of centro) { const s = sofas.map(k => { return [k, separa(partes(k)[0], m)]; }).sort((a, b) => a[1] - b[1])[0]; if (!s || s[1] > 1.6) continue; const g = s[1]; pon(g >= .33 && g <= .6 ? 1 : .5, `Entre sofá y mesa de centro hay ${fmt(g)}. Lo ideal es ${fmt(.35)} a ${fmt(.45)}.`, [m.id], 'sala'); }
  if (tv && sofas.length) { const s = sofas.reduce((a, b) => (Math.hypot(a.x - tv.x, a.z - tv.z) < Math.hypot(b.x - tv.x, b.z - tv.z) && a.w >= b.w ? a : b)), g = Math.hypot(s.x - tv.x, s.z - tv.z), di = Math.hypot(tv.w, tv.h); pon(g >= di * 1.2 && g <= di * 2.6 ? 1 : .5, `El sofá queda a ${fmt(g)} del televisor de ${Math.round(di / .0254)}". Suele recomendarse de ${fmt(di * 1.5)} a ${fmt(di * 2.5)}.`, [s.id], 'tv'); }
  // comedor
  for (const m of suelo.filter(i => /^(mesaR|mesaCristal)/.test(i.t))) { const o = suelo.filter(i => i !== m && !asiento(i)).map(i => [nom(i), separa(m, i)]); const es = esquinas(m), xs = es.map(k => k[0]), zs = es.map(k => k[1]); o.push(['la pared del patio', W - Math.max(...xs)]); if (Math.max(...zs) > e.muro && Math.min(...zs) < p.Z(5.2)) o.push(['la pared del reloj', Math.min(...xs) - e.x - .06]); o.sort((a, b) => a[1] - b[1]); const [n, g] = o[0]; pon(g >= .88 ? 1 : g >= .6 ? .5 : 0, `Alrededor de la mesa, lo más cerca es ${n} a ${fmt(Math.max(0, g))}. Para sacar las sillas conviene ${fmt(.91)}.`, [m.id], 'comedor'); }
  // cocina
  const pe = suelo.find(i => i.t === 'peninsula' || i.t === 'isla'), es = suelo.filter(i => /^(estufa|base|torre)/.test(i.t)); if (pe && es.length) { const g = Math.min(...es.map(i => separa(pe, i))); pon(g >= 1.05 ? 1 : g >= .9 ? .5 : 0, `Pasillo de la cocina: ${fmt(g)}. La guía pide ${fmt(1.067)} para una persona.`, [], 'cocina'); }
  av.sort((a, b) => a.ok - b.ok); return { av, rutas };
}
