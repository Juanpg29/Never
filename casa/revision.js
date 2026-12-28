// Geometría del diseño y revisión de circulación, choques y distancias.
const esMural = i => !!(i.mural || (CATALOGO[i.t] || {}).mural);
function colorDe(st, i) { const T = CATALOGO[i.t] || CATALOGO.propio; return [i.c1, i.c2].map((c, k) => { c = c || T.c[k]; if (c[0] === '#') return c; return c[0] === '@' ? st.sur[c.slice(1)] : (st.pal || PAPEL)[c] || PAPEL[c] || '#999999'; }); }
function esquinas(i, m = 0) { const a = i.r * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), w = i.w / 2 + m, d = i.d / 2 + m; return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, z]) => [i.x + x * c + z * s, i.z - x * s + z * c]); }
// superficies de pared a las que se pega un mueble: n = normal hacia el cuarto
function caras(p) {
  const o = []; for (const w of p.paredes) for (const s of [1, -1]) if (s > 0 ? w.mas : w.menos) o.push({ id: w.id, eje: w.eje, p: w.p + s * w.t / 2, a: w.a, b: w.b, n: s });
  if (p.esc) o.push({ id: 'reloj', eje: 'z', p: p.esc.x + .06, a: p.esc.muro, b: p.Z(5.2), n: 1 }); return o;
}
function paredCerca(p, i, max = .45) { let m = null, md = max; for (const c of caras(p)) { const [u, v] = c.eje === 'x' ? [i.x, i.z] : [i.z, i.x], d = (v - c.p) * c.n; if (u > c.a - .05 && u < c.b + .05 && d > -.25 && d < md + (0) && Math.abs(d) < md) { md = Math.abs(d); m = c; } } return m; }
// ¿El punto, con un margen, está dentro de la casa?
const enHuella = (p, x, z, r = 0) => [[-r, -r], [r, -r], [r, r], [-r, r]].every(([a, b]) => p.huella.some(h => x + a >= h[0] && x + a <= h[2] && z + b >= h[1] && z + b <= h[3]));
const pasable = h => h.y0 === 0 && h.k !== 'closet';
// Tramos macizos de una pared al nivel del piso
function tramos(w) { const o = []; let c = w.a; for (const h of w.hu) if (pasable(h)) { if (h.a - c > .01) o.push([c, h.a]); c = h.b; } if (w.b - c > .01) o.push([c, w.b]); return o; }
// En casas con paredes interiores, el mueble no las atraviesa y se pega a la más cercana.
function empuja(p, i, iman) {
  for (let v = 0; v < 4; v++) { const e = esquinas(i), hx = Math.max(...e.map(q => q[0])) - i.x, hz = Math.max(...e.map(q => q[1])) - i.z; let movio = false;
    for (const w of p.paredes) for (const [a, b] of tramos(w)) { const x = w.eje === 'x', u = x ? i.x : i.z, n = x ? i.z : i.x, hu = x ? hx : hz, hn = x ? hz : hx, dn = n - w.p, s = dn < 0 ? -1 : 1, f = w.t / 2 + hn + .01, m = f - Math.abs(dn), ma = u + hu - a, mb = b - u + hu; if (Math.min(ma, mb) < .03 || m < (iman && !v ? -.1 : .001) || Math.abs(m) < .001) continue; const k = Math.min(ma, mb); if (m > 0 && k < m) { const d = ma < mb ? -ma : mb; if (x) i.x += d; else i.z += d; } else if (x) i.z = w.p + s * f; else i.x = w.p + s * f; movio = true; }
    if (!movio) break; }
}
// Distancia libre desde los lados de la pieza hasta las paredes: [izquierda, derecha, arriba, abajo] en coordenadas del plano
function limites(p, i) {
  const { W, L } = p.d, o = [0, W, 0, L]; if (!p.interior) return o;
  for (const w of p.paredes) { const x = w.eje === 'x', u = x ? i.x : i.z, n = x ? i.z : i.x; if (!tramos(w).some(([a, b]) => u > a && u < b)) continue; const k = x ? 2 : 0; if (w.p < n) o[k] = Math.max(o[k], w.p + w.t / 2); else o[k + 1] = Math.min(o[k + 1], w.p - w.t / 2); }
  return o;
}
const zonaDe = (p, x, z) => p.zonas.find(q => x >= q.x0 && x <= q.x1 && z >= q.z0 && z <= q.z1);
const giroDe = c => c.eje === 'x' ? (c.n > 0 ? 0 : 180) : (c.n > 0 ? 90 : -90);
function encaja(p, i, x, z, iman = true) {
  const T = CATALOGO[i.t] || CATALOGO.propio, { W, L } = p.d;
  if (esMural(i)) { const c = paredCerca(p, { ...i, x, z }, 99); if (c) { i.r = giroDe(c); const f = c.p + c.n * (i.d / 2 + .004), u = Math.max(c.a + i.w / 2, Math.min(c.b - i.w / 2, c.eje === 'x' ? x : z)); if (c.eje === 'x') { i.x = u; i.z = f; } else { i.x = f; i.z = u; } } return; }
  i.x = x; i.z = z;
  if (p.interior) { let m = null, md = 1e9; for (const h of p.huella) { const a = Math.max(h[0], Math.min(h[2], x)), b = Math.max(h[1], Math.min(h[3], z)), d = Math.hypot(a - x, b - z); if (d < md) { md = d; m = [a, b]; } } [i.x, i.z] = m; if (!T.plano && !T.techo) empuja(p, i, iman); return; }
  const e = esquinas(i), xs = e.map(q => q[0]), zs = e.map(q => q[1]); let x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs); const q = iman && !T.plano && !T.techo ? .1 : 0;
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
  for (const z of p.libres) { const r = { x: (z.x0 + z.x1) / 2, z: (z.z0 + z.z1) / 2, w: z.x1 - z.x0, d: z.z1 - z.z0, r: 0 }; const e = suelo.filter(i => !(p.interior && i.fijo) && partes(i).some(k => chocan(r, k))); if (e.length) pon(0, `${e.map(nom).join(' y ')} ${e.length > 1 ? 'estorban' : 'estorba'} en ${z.n}.`.replace(/^./, c => c.toUpperCase()), e.map(i => i.id)); }
  // circulación en cuadrícula de 5 cm; se compara con la casa sin muebles para no culparlos de una puerta estrecha
  const q = .05, nx = Math.ceil(W / q), nz = Math.ceil(L / q), ix = (x, z) => z * nx + x, muros = p.paredes.flatMap(w => tramos(w).map(([a, b]) => w.eje === 'x' ? [a, w.p - w.t / 2 - .02, b, w.p + w.t / 2 + .02] : [w.p - w.t / 2 - .02, a, w.p + w.t / 2 + .02, b]));
  const e = p.esc, r2 = Math.SQRT2;
  const mapa = piezas => { const D = new Float32Array(nx * nz).fill(99);
  for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) { const X = (x + .5) * q, Z = (z + .5) * q; if (x === 0 || z === 0 || x === nx - 1 || z === nz - 1 || (e && X < e.x + .06 && Z > e.z0 && Z < p.Z(5.2)) || (p.interior && !enHuella(p, X, Z))) D[ix(x, z)] = 0; }
  const cubre = (x0, z0, x1, z1, f) => { for (let z = Math.max(0, Math.floor(z0 / q)); z < Math.min(nz, Math.ceil(z1 / q)); z++) for (let x = Math.max(0, Math.floor(x0 / q)); x < Math.min(nx, Math.ceil(x1 / q)); x++) { const X = (x + .5) * q, Z = (z + .5) * q; if (X > x0 && X < x1 && Z > z0 && Z < z1 && (!f || f(X, Z))) D[ix(x, z)] = 0; } };
  muros.forEach(m => cubre(...m));
  for (const i of piezas.flatMap(partes)) { const a = i.r * Math.PI / 180, R = Math.hypot(i.w, i.d) / 2; cubre(i.x - R, i.z - R, i.x + R, i.z + R, (X, Z) => { const dx = X - i.x, dz = Z - i.z; return Math.abs(dx * Math.cos(a) - dz * Math.sin(a)) < i.w / 2 && Math.abs(dx * Math.sin(a) + dz * Math.cos(a)) < i.d / 2; }); }

  for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) { const k = ix(x, z); if (x) D[k] = Math.min(D[k], D[k - 1] + 1); if (z) { D[k] = Math.min(D[k], D[k - nx] + 1); if (x) D[k] = Math.min(D[k], D[k - nx - 1] + r2); if (x < nx - 1) D[k] = Math.min(D[k], D[k - nx + 1] + r2); } }
  for (let z = nz - 1; z >= 0; z--) for (let x = nx - 1; x >= 0; x--) { const k = ix(x, z); if (x < nx - 1) D[k] = Math.min(D[k], D[k + 1] + 1); if (z < nz - 1) { D[k] = Math.min(D[k], D[k + nx] + 1); if (x < nx - 1) D[k] = Math.min(D[k], D[k + nx + 1] + r2); if (x) D[k] = Math.min(D[k], D[k + nx - 1] + r2); } }
  return D; };
  // Para cada ancho, de mayor a menor, una sola inundación desde la entrada alcanza todas las metas.
  const caminos = D => { const o = p.metas.map(() => null);
    const cerca = (m, u) => { let b = -1, bd = 9; const R = 10, cx = Math.floor(m.x / q), cz = Math.floor(m.z / q); for (let z = cz - R; z <= cz + R; z++) for (let x = cx - R; x <= cx + R; x++) { if (x < 0 || z < 0 || x >= nx || z >= nz || D[ix(x, z)] < u) continue; const d = Math.hypot(x - cx, z - cz); if (d < R && d < bd) { bd = d; b = ix(x, z); } } return b; };
    bucle: for (let u = 12; u >= 4 && o.includes(null); u--) { const s = cerca(p.entrada, u); if (s < 0) continue bucle; const de = new Int32Array(nx * nz).fill(-1), c = [s]; de[s] = s; for (let k = 0; k < c.length; k++) { const n = c[k]; for (const v of [n - 1, n + 1, n - nx, n + nx]) if (v >= 0 && v < D.length && de[v] < 0 && D[v] >= u) { de[v] = n; c.push(v); } }
      p.metas.forEach((m, j) => { if (o[j]) return; const g = cerca(m, u); if (g < 0 || de[g] < 0) return; const pts = []; for (let v = g; v !== s; v = de[v]) pts.push([(v % nx + .5) * q, (Math.floor(v / nx) + .5) * q]); o[j] = { u, pts: pts.reverse() }; }); }
    return o; };
  const con = caminos(mapa(suelo)), sin = caminos(mapa(suelo.filter(i => i.fijo)));
  p.metas.forEach((m, j) => { const c = con[j], t = sin[j]; if (!c) return pon(0, `No queda paso hasta ${m.n}.`, [], 'paso'); const an = c.u * 2 * q, casa = p.interior && t && c.u >= t.u, ok = an >= .9 || casa ? 1 : an >= .7 ? .5 : 0; if (c.pts.length) rutas.push({ pts: c.pts, ok });
    pon(ok, `Paso hasta ${m.n}: ${an >= 1.2 ? 'más de ' : 'unos '}${fmt(an)}${an >= .9 ? '' : casa ? ', lo que da la puerta o el pasillo' : `. Lo cómodo son ${fmt(.9)}`}.`, [], 'paso'); });
  // sala
  const sofas = suelo.filter(i => /^sofa/.test(i.t) && i.t !== 'sofaCama'), centro = suelo.filter(i => /^mesaCentro/.test(i.t)), tv = st.items.find(i => i.t === 'tv');
  for (const m of centro) { const s = sofas.map(k => { return [k, separa(partes(k)[0], m)]; }).sort((a, b) => a[1] - b[1])[0]; if (!s || s[1] > 1.6) continue; const g = s[1]; pon(g >= .33 && g <= .6 ? 1 : .5, `Entre sofá y mesa de centro hay ${fmt(g)}. Lo ideal es ${fmt(.35)} a ${fmt(.45)}.`, [m.id], 'sala'); }
  if (p.interior) { for (const t of st.items.filter(i => i.t === 'tv')) { const z = zonaDe(p, t.x, t.z), s = z && sofas.filter(k => zonaDe(p, k.x, k.z) === z).sort((a, b) => b.w - a.w)[0]; if (!s) continue; const g = Math.hypot(s.x - t.x, s.z - t.z), di = Math.hypot(t.w, t.h); pon(g >= di * 1.2 && g <= di * 2.6 ? 1 : .5, `${z.n}: el sofá queda a ${fmt(g)} del televisor de ${Math.round(di / .0254)}". Suele recomendarse de ${fmt(di * 1.5)} a ${fmt(di * 2.5)}.`, [s.id], 'tv'); }
    for (const c of suelo.filter(i => /^cama/.test(i.t))) { const es = esquinas(c), xs = es.map(k => k[0]), zs = es.map(k => k[1]), l = limites(p, c), h = Math.abs(Math.sin(c.r * Math.PI / 180)) > .7, [a, b] = h ? [Math.min(...zs) - l[2], l[3] - Math.max(...zs)] : [Math.min(...xs) - l[0], l[1] - Math.max(...xs)], g = Math.max(a, b), z = zonaDe(p, c.x, c.z); pon(g >= .6 ? 1 : g >= .45 ? .5 : 0, `${z ? z.n + ': a' : 'A'} los lados de la cama quedan ${fmt(Math.max(0, a))} y ${fmt(Math.max(0, b))}. Conviene al menos ${fmt(.6)} por un lado.`, [c.id], 'paso'); } }
  else if (tv && sofas.length) { const s = sofas.reduce((a, b) => (Math.hypot(a.x - tv.x, a.z - tv.z) < Math.hypot(b.x - tv.x, b.z - tv.z) && a.w >= b.w ? a : b)), g = Math.hypot(s.x - tv.x, s.z - tv.z), di = Math.hypot(tv.w, tv.h); pon(g >= di * 1.2 && g <= di * 2.6 ? 1 : .5, `El sofá queda a ${fmt(g)} del televisor de ${Math.round(di / .0254)}". Suele recomendarse de ${fmt(di * 1.5)} a ${fmt(di * 2.5)}.`, [s.id], 'tv'); }
  // comedor
  for (const m of suelo.filter(i => /^(mesaR|mesaCristal)/.test(i.t))) { const o = suelo.filter(i => i !== m && !asiento(i)).map(i => [nom(i), separa(m, i)]); const es = esquinas(m), xs = es.map(k => k[0]), zs = es.map(k => k[1]); if (p.interior) { const l = limites(p, m); o.push(['la pared', Math.min(Math.min(...xs) - l[0], l[1] - Math.max(...xs), Math.min(...zs) - l[2], l[3] - Math.max(...zs))]); } else o.push(['la pared del patio', W - Math.max(...xs)]); if (e && Math.max(...zs) > e.muro && Math.min(...zs) < p.Z(5.2)) o.push(['la pared del reloj', Math.min(...xs) - e.x - .06]); o.sort((a, b) => a[1] - b[1]); const [n, g] = o[0]; pon(g >= .88 ? 1 : g >= .6 ? .5 : 0, `Alrededor de la mesa, lo más cerca es ${n} a ${fmt(Math.max(0, g))}. Para sacar las sillas conviene ${fmt(.91)}.`, [m.id], 'comedor'); }
  // cocina
  const pe = suelo.find(i => (i.t === 'peninsula' || i.t === 'isla') && (!p.interior || (zonaDe(p, i.x, i.z) || {}).id === 'cocina')), es = suelo.filter(i => /^(estufa|base|torre)/.test(i.t) && (!p.interior || (pe && zonaDe(p, i.x, i.z) === zonaDe(p, pe.x, pe.z)))); if (pe && es.length) { const g = Math.min(...es.map(i => separa(pe, i))); pon(g >= 1.05 ? 1 : g >= .9 ? .5 : 0, `Pasillo de la cocina: ${fmt(g)}. La guía pide ${fmt(1.067)} para una persona.`, [], 'cocina'); }
  av.sort((a, b) => a.ok - b.ok); return { av, rutas };
}
