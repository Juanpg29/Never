// Física del billar: bolas con giro real (deslizan, ruedan y llevan efecto), bandas, troneras y reglas de bola 8. Sin dependencias; metros y segundos.
export const R = .0285, LX = 1.115, LZ = .545, Y = .802; const G = 9.81, MU = .20, RUEDA = .0105, TROMPO = 9, CAP = [[-1.137, -.567, .066], [1.137, -.567, .066], [1.137, .567, .066], [-1.137, .567, .066], [0, -.592, .060], [0, .592, .060]];
export const TRON = CAP.map(([x, z, r]) => ({ x, z, r }));
// punto al que se apunta en cada tronera: la boca, no el fondo
export const BOCA = [[-1.108, -.538], [1.108, -.538], [1.108, .538], [-1.108, .538], [0, -.565], [0, .565]];
const SEG = (() => { const q = [[[-1.095, -.592], [-1.045, -.545], [-.060, -.545], [-.085, -.592]], [[.085, -.592], [.060, -.545], [1.045, -.545], [1.095, -.592]], [[1.162, -.525], [1.115, -.475], [1.115, .475], [1.162, .525]]], t = [...q, ...q.map(l => l.map(([x, z]) => [-x, -z]))]; return t.flatMap(l => [0, 1, 2].map(i => { const [ax, az] = l[i], [bx, bz] = l[i + 1], d = Math.hypot(bx - ax, bz - az); return { ax, az, ux: (bx - ax) / d, uz: (bz - az) / d, d }; })); })();
export class Mesa {
  constructor() { this.b = Array.from({ length: 16 }, (_, n) => ({ n, x: 0, z: 0, vx: 0, vz: 0, wx: 0, wy: 0, wz: 0, en: true, cae: 0, t: null })); this.oye = null; this.reparte(); }
  /** triángulo: la 8 en el centro y una lisa y una rayada en las esquinas de atrás */
  reparte(azar = Math.random) {
    const l = [1, 2, 3, 4, 5, 6, 7], r = [9, 10, 11, 12, 13, 14, 15], baraja = a => { for (let i = a.length - 1; i > 0; i--) { const j = azar() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }; baraja(l); baraja(r); const li = l.pop(), ra = r.pop(), esq = azar() < .5 ? [li, ra] : [ra, li], res = baraja([...l, ...r]), d = R * 2 + .0003; let k = 0;
    for (let f = 0; f < 5; f++) for (let c = 0; c <= f; c++) { const n = f === 2 && c === 1 ? 8 : f === 4 && c === 0 ? esq[0] : f === 4 && c === 4 ? esq[1] : res[k++]; this.pon(n, .5575 + f * d * .8661, (c - f / 2) * d); } this.pon(0, -.5575, 0);
  }
  pon(n, x, z) { Object.assign(this.b[n], { x, z, vx: 0, vz: 0, wx: 0, wy: 0, wz: 0, en: true, cae: 0, t: null }); }
  libre(x, z, salvo = -1, m = R * 2.02) { return Math.abs(x) < LX - R && Math.abs(z) < LZ - R && this.b.every(b => !b.en || b.n === salvo || Math.hypot(b.x - x, b.z - z) > m); }
  quieta() { return this.b.every(b => !b.en || b.vx === 0 && b.vz === 0 && Math.abs(b.wy) < .5); }
  /** golpe de taco: dirección, velocidad del taco, y punto de contacto (ex a la derecha, ey arriba) en radios, máximo .5 */
  golpe(dx, dz, v, ex = 0, ey = 0) { const b = this.b[0], l = Math.hypot(ex, ey), k = l > .5 ? .5 / l : 1; ex *= k; ey *= k; b.vx = dx * v; b.vz = dz * v; const w = 2.5 * v / R; /* eje horizontal perpendicular: arriba corre, abajo retrocede */ b.wx = dz * w * ey; b.wz = -dx * w * ey; b.wy = -w * ex * -1; }
  paso(h) {
    const B = this.b, o = this.oye;
    for (const b of B) { if (!b.en) { if (b.cae > 0 && b.cae < 1) b.cae = Math.min(1, b.cae + h * 2.6); continue; } const mv = b.vx || b.vz || b.wx || b.wz;
      if (mv) { const sx = b.vx + b.wz * R, sz = b.vz - b.wx * R, s = Math.hypot(sx, sz);
        if (s > 3.5 * MU * G * h) { const ax = -MU * G * sx / s * h, az = -MU * G * sz / s * h; b.vx += ax; b.vz += az; b.wx -= 2.5 / R * az; b.wz += 2.5 / R * ax; }
        else { b.vx -= sx / 3.5; b.vz -= sz / 3.5; const v = Math.hypot(b.vx, b.vz), q = v - RUEDA * G * h; if (q <= .002) b.vx = b.vz = b.wx = b.wz = 0; else { b.vx *= q / v; b.vz *= q / v; b.wx = b.vz / R; b.wz = -b.vx / R; } }
        b.x += b.vx * h; b.z += b.vz * h; }
      if (b.wy) { const d = TROMPO * h; b.wy = Math.abs(b.wy) < d ? 0 : b.wy - Math.sign(b.wy) * d; } }
    for (let i = 0; i < 16; i++) { const a = B[i]; if (!a.en) continue; for (let j = i + 1; j < 16; j++) { const c = B[j]; if (!c.en) continue; const x = c.x - a.x, z = c.z - a.z, d2 = x * x + z * z; if (d2 >= 4 * R * R || d2 < 1e-12) continue; const d = Math.sqrt(d2), nx = x / d, nz = z / d, s = (2 * R - d) / 2; a.x -= nx * s; a.z -= nz * s; c.x += nx * s; c.z += nz * s; const vn = (a.vx - c.vx) * nx + (a.vz - c.vz) * nz; if (vn <= 0) continue;
        const J = .975 * vn; /* (1+e)/2 con e=.95 */ // roce entre bolas: la que recibe se desvía un pelo y toma algo de giro
        const tx = -nz, tz = nx, vt = (a.vx - c.vx) * tx + (a.vz - c.vz) * tz - (a.wy + c.wy) * R, F = Math.max(-.05 * J, Math.min(.05 * J, vt / 7)); a.vx -= J * nx + F * tx; a.vz -= J * nz + F * tz; c.vx += J * nx + F * tx; c.vz += J * nz + F * tz; a.wy += 2.5 / R * F; c.wy += 2.5 / R * F; o?.('bola', a, c, vn); } }
    for (const b of B) { if (!b.en) continue; const ax = Math.abs(b.x), az = Math.abs(b.z); if (ax < LX - R && az < LZ - R) continue;
      let t = null; for (const q of TRON) if (Math.hypot(b.x - q.x, b.z - q.z) < q.r - .004) t = q; if (!t && (ax > 1.21 || az > .66)) t = TRON.reduce((m, q) => Math.hypot(b.x - q.x, b.z - q.z) < Math.hypot(b.x - m.x, b.z - m.z) ? q : m);
      if (t) { b.en = false; b.cae = .001; b.t = t; b.v0 = Math.hypot(b.vx, b.vz); o?.('tronera', b, t, b.v0); b.vx = b.vz = b.wx = b.wy = b.wz = 0; continue; }
      for (const s of SEG) { const u = Math.max(0, Math.min(s.d, (b.x - s.ax) * s.ux + (b.z - s.az) * s.uz)), x = b.x - s.ax - s.ux * u, z = b.z - s.az - s.uz * u, d = Math.hypot(x, z); if (d >= R || d < 1e-9) continue; const nx = x / d, nz = z / d; b.x += nx * (R - d); b.z += nz * (R - d); const vn = -(b.vx * nx + b.vz * nz); if (vn <= 0) continue;
        const e = Math.max(.55, .84 - .035 * vn), J = (1 + e) * vn, tx = -nz, tz = nx, vt = b.vx * tx + b.vz * tz + b.wy * R, F = Math.max(-.16 * J, Math.min(.16 * J, vt / 3.5)); b.vx += J * nx - F * tx; b.vz += J * nz - F * tz; b.wy -= 2.5 / R * F; b.wx *= .55; b.wz *= .55; o?.('banda', b, null, vn); } }
  }
  copia() { const m = Object.create(Mesa.prototype); m.b = this.b.map(b => ({ ...b })); m.oye = null; return m; }
  /** corre el tiro entero y cuenta qué pasó */
  simula(dx, dz, v, ex, ey, max = 9) { const r = { primera: null, caen: [], banda: false }; this.oye = (q, a, c) => { if (q === 'bola' && a.n === 0 && r.primera == null) r.primera = c.n; if (q === 'tronera') r.caen.push(a.n); if (q === 'banda' && r.primera != null) r.banda = true; }; this.golpe(dx, dz, v, ex, ey); for (let t = 0; t < max && !this.quieta(); t += .002) this.paso(.002); this.oye = null; return r; }
}
/** primera bola que tocaría la blanca en línea recta: { b, d, x, z } o la banda */
export function trazo(m, dx, dz) { const a = m.b[0]; let r = { b: null, d: 9 }; for (const b of m.b) { if (!b.en || !b.n) continue; const x = b.x - a.x, z = b.z - a.z, u = x * dx + z * dz, h2 = x * x + z * z - u * u; if (u <= 0 || h2 >= 4 * R * R) continue; const d = u - Math.sqrt(4 * R * R - h2); if (d < r.d) r = { b, d: Math.max(0, d) }; } if (!r.b) { const tx = dx ? ((dx > 0 ? 1 : -1) * (LX - R) - a.x) / dx : 9, tz = dz ? ((dz > 0 ? 1 : -1) * (LZ - R) - a.z) / dz : 9; r.d = Math.max(0, Math.min(tx, tz)); } r.x = a.x + dx * r.d; r.z = a.z + dz * r.d; return r; }
const limpia = (m, ax, az, bx, bz, sin) => { const l = Math.hypot(bx - ax, bz - az) || 1e-6, ux = (bx - ax) / l, uz = (bz - az) / l; return m.b.every(b => { if (!b.en || sin.includes(b.n)) return true; const u = (b.x - ax) * ux + (b.z - az) * uz; return u < 0 || u > l || Math.abs((b.x - ax) * uz - (b.z - az) * ux) > R * 2.03; }); };
/** tiros directos posibles, del más fácil al más difícil */
export function candidatos(m, validas) { const a = m.b[0], L = []; for (const n of validas) { const b = m.b[n]; if (!b.en) continue; BOCA.forEach(([px, pz], k) => { const l = Math.hypot(px - b.x, pz - b.z), ux = (px - b.x) / l, uz = (pz - b.z) / l, gx = b.x - ux * 2 * R, gz = b.z - uz * 2 * R, d = Math.hypot(gx - a.x, gz - a.z) || 1e-6, dx = (gx - a.x) / d, dz = (gz - a.z) / d, c = dx * ux + dz * uz; if (c < .26 || Math.abs(gx) > LX - R || Math.abs(gz) > LZ - R) return; if (k > 3 && Math.abs(uz) < .42) return; if (!limpia(m, a.x, a.z, gx, gz, [0, n]) || !limpia(m, b.x, b.z, px, pz, [0, n])) return; L.push({ n, k, dx, dz, d, l, c, v: Math.min(4.2, .75 + 1.05 * Math.sqrt(d + l / Math.max(.3, c * c)) + .25 * (1 - c)), p: c * c / ((.35 + d) * (.35 + l)) }); }); } return L.sort((x, y) => y.p - x.p); }
/** elige tiro probándolo antes en la cabeza: mano = pulso (0 firme, .02 flojo) */
export function piensa(m, validas, pulso = .006, azar = Math.random) {
  const ok = r => r.primera != null && validas.includes(r.primera) && !r.caen.includes(0) && (validas.includes(8) || !r.caen.includes(8)); let mejor = null;
  for (const t of candidatos(m, validas).slice(0, 4)) for (const [kv, ey] of [[1, 0], [1.25, .15], [1.1, -.25]]) { const q = m.copia(), r = q.simula(t.dx, t.dz, t.v * kv, 0, ey, 7); if (!ok(r)) continue; let p = (r.caen.includes(t.n) ? 10 : 0) + t.p; if (r.caen.includes(t.n)) p += Math.min(1.5, candidatos(q, validas.filter(n => q.b[n].en))[0]?.p || 0); if (!mejor || p > mejor.p) mejor = { dx: t.dx, dz: t.dz, v: t.v * kv, ex: 0, ey, p, n: t.n, k: t.k, entra: r.caen.includes(t.n) }; if (p > 11) break; }
  if (!mejor) { /* sin tiro directo: busca tocar una suya, con o sin banda */ for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2 + azar() * .06, dx = Math.cos(a), dz = Math.sin(a), r = m.copia().simula(dx, dz, 1.9, 0, 0, 3.5), p = (ok(r) ? 2 : 0) + (r.banda ? .5 : 0) + r.caen.filter(n => validas.includes(n)).length; if (!mejor || p > mejor.p) mejor = { dx, dz, v: 1.9, ex: 0, ey: 0, p, n: r.primera }; if (p >= 2.5) break; } }
  const g = () => (azar() + azar() + azar() - 1.5) * 1.15, e = g() * pulso, c = Math.cos(e), s = Math.sin(e); return { ...mejor, dx: mejor.dx * c - mejor.dz * s, dz: mejor.dx * s + mejor.dz * c, v: mejor.v * (1 + g() * pulso * 6) };
}
// ---------- reglas de bola 8: 0 eres tú, 1 es el rival
export const grupo = n => n === 0 || n === 8 ? null : n < 8 ? 'lisas' : 'rayadas';
export class Partida {
  constructor(solo = true) { this.solo = solo; this.nueva(); }
  nueva() { this.turno = 0; this.g = [null, null]; this.abre = true; this.fin = null; this.tiros = 0; this.mano = false; }
  validas(m, j = this.turno) { const en = m.b.filter(b => b.en && b.n).map(b => b.n); if (this.solo) return en; const g = this.g[j]; if (!g) return this.abre ? en : en.filter(n => n !== 8); const L = en.filter(n => grupo(n) === g); return L.length ? L : [8]; }
  quedan(m, j) { return this.g[j] ? m.b.filter(b => b.en && grupo(b.n) === this.g[j]).length : 7; }
  /** r: { primera, caen, banda }, ok: las que valían antes del tiro */
  tras(m, r, ok) {
    const j = this.turno, otro = 1 - j, blanca = r.caen.includes(0), ocho = r.caen.includes(8); this.tiros++; const buenas = r.caen.filter(n => n && n !== 8); this.mano = false;
    if (this.solo) { this.abre = false; if (blanca) this.mano = true; if (!m.b.some(b => b.en && b.n)) this.fin = { gana: 0 }; return { falta: blanca ? 'metiste la blanca' : null, sigue: true, metio: r.caen.filter(n => n).length }; }
    let falta = blanca ? 'blanca' : r.primera == null ? 'nada' : !ok.includes(r.primera) ? 'otra' : !r.caen.length && !r.banda && !this.abre ? 'banda' : null;
    if (ocho) { if (this.abre) { this.reponer(m, 8); } else { this.fin = { gana: !falta && ok.includes(8) && ok.length === 1 ? j : otro }; return { falta, sigue: false, metio: 1 }; } }
    if (!this.g[0] && !this.abre && !falta && buenas.length) { const g = grupo(buenas[0]); this.g[j] = g; this.g[otro] = g === 'lisas' ? 'rayadas' : 'lisas'; var asigna = g; }
    const mias = buenas.filter(n => !this.g[j] || grupo(n) === this.g[j]).length, sigue = !falta && mias > 0; this.abre = false; if (falta) this.mano = true; if (!sigue) this.turno = otro; return { falta, sigue, metio: mias, asigna };
  }
  reponer(m, n) { for (let x = .5575; x < LX - R; x += .01) if (m.libre(x, 0, n)) return m.pon(n, x, 0); for (let x = .5; x > -1; x -= .01) if (m.libre(x, 0, n)) return m.pon(n, x, 0); }
  reponeBlanca(m) { for (let i = 0; i < 60; i++) { const x = -.5575 + Math.sin(i * 2.4) * i * .012, z = Math.cos(i * 2.4) * i * .008; if (m.libre(x, z, 0)) return m.pon(0, x, z); } }
}
