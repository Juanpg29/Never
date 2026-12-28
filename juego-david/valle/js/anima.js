// Animación de personajes: mezcla de clips, locomoción, aditivos, mirada, IK y dedos. Sin dependencias (usa los Object3D que recibe).
// Movimiento: CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu), de libre uso; ver taller/clips.py.
// Todo se calcula en espacio de modelo (bajo «Root»), así que la raíz puede ir trasladada, girada y escalada (uniforme).
const { sin, cos, sqrt, abs, min, max, exp, acos, atan2, PI } = Math;
const lim = (x, a, b) => x < a ? a : x > b ? b : x, sua = x => { x = lim(x, 0, 1); return x * x * (3 - 2 * x); };

// ---- cuaterniones y vectores sobre arrays planos (xyzw) ----
const mulq = (o, i, a, j, b, k) => {
  const ax = a[j], ay = a[j + 1], az = a[j + 2], aw = a[j + 3], bx = b[k], by = b[k + 1], bz = b[k + 2], bw = b[k + 3];
  o[i] = aw * bx + ax * bw + ay * bz - az * by; o[i + 1] = aw * by - ax * bz + ay * bw + az * bx;
  o[i + 2] = aw * bz + ax * by - ay * bx + az * bw; o[i + 3] = aw * bw - ax * bx - ay * by - az * bz;
};
const inmul = (o, i, a, j, b, k) => {           // conj(a)·b
  const ax = -a[j], ay = -a[j + 1], az = -a[j + 2], aw = a[j + 3], bx = b[k], by = b[k + 1], bz = b[k + 2], bw = b[k + 3];
  o[i] = aw * bx + ax * bw + ay * bz - az * by; o[i + 1] = aw * by - ax * bz + ay * bw + az * bx;
  o[i + 2] = aw * bz + ax * by - ay * bx + az * bw; o[i + 3] = aw * bw - ax * bx - ay * by - az * bz;
};
const mulin = (o, i, a, j, b, k) => {           // a·conj(b)
  const ax = a[j], ay = a[j + 1], az = a[j + 2], aw = a[j + 3], bx = -b[k], by = -b[k + 1], bz = -b[k + 2], bw = b[k + 3];
  o[i] = aw * bx + ax * bw + ay * bz - az * by; o[i + 1] = aw * by - ax * bz + ay * bw + az * bx;
  o[i + 2] = aw * bz + ax * by - ay * bx + az * bw; o[i + 3] = aw * bw - ax * bx - ay * by - az * bz;
};
const rota = (o, i, q, j, x, y, z) => {
  const qx = q[j], qy = q[j + 1], qz = q[j + 2], w = q[j + 3], tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
  o[i] = x + w * tx + qy * tz - qz * ty; o[i + 1] = y + w * ty + qz * tx - qx * tz; o[i + 2] = z + w * tz + qx * ty - qy * tx;
};
const normq = (o, i) => { const l = 1 / (sqrt(o[i] * o[i] + o[i + 1] * o[i + 1] + o[i + 2] * o[i + 2] + o[i + 3] * o[i + 3]) || 1); o[i] *= l; o[i + 1] *= l; o[i + 2] *= l; o[i + 3] *= l; };
const potq = (o, i, q, j, t) => {               // slerp(1, q, t)
  let x = q[j], y = q[j + 1], z = q[j + 2], w = q[j + 3]; if (w < 0) { x = -x; y = -y; z = -z; w = -w; }
  const s = sqrt(x * x + y * y + z * z); if (s < 1e-7) { o[i] = o[i + 1] = o[i + 2] = 0; o[i + 3] = 1; return; }
  const a = atan2(s, w) * t, k = sin(a) / s; o[i] = x * k; o[i + 1] = y * k; o[i + 2] = z * k; o[i + 3] = cos(a);
};
const slerpq = (o, i, a, j, b, k, t) => { inmul(U, 0, a, j, b, k); potq(U, 0, U, 0, t); mulq(o, i, a, j, U, 0); };
const ejeq = (o, i, x, y, z, a) => { const s = sin(a / 2); o[i] = x * s; o[i + 1] = y * s; o[i + 2] = z * s; o[i + 3] = cos(a / 2); };
const norm = (v, i = 0) => { const l = sqrt(v[i] * v[i] + v[i + 1] * v[i + 1] + v[i + 2] * v[i + 2]), k = l > 1e-9 ? 1 / l : 0; v[i] *= k; v[i + 1] *= k; v[i + 2] *= k; return l; };
const cruz = (o, a, b) => { const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0]; o[0] = x; o[1] = y; o[2] = z; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const matq = (o, i, a, b, c) => {               // columnas a,b,c -> cuaternión
  const m00 = a[0], m10 = a[1], m20 = a[2], m01 = b[0], m11 = b[1], m21 = b[2], m02 = c[0], m12 = c[1], m22 = c[2], t = m00 + m11 + m22; let s;
  if (t > 0) { s = .5 / sqrt(t + 1); o[i + 3] = .25 / s; o[i] = (m21 - m12) * s; o[i + 1] = (m02 - m20) * s; o[i + 2] = (m10 - m01) * s; }
  else if (m00 > m11 && m00 > m22) { s = 2 * sqrt(1 + m00 - m11 - m22); o[i + 3] = (m21 - m12) / s; o[i] = .25 * s; o[i + 1] = (m01 + m10) / s; o[i + 2] = (m02 + m20) / s; }
  else if (m11 > m22) { s = 2 * sqrt(1 + m11 - m00 - m22); o[i + 3] = (m02 - m20) / s; o[i] = (m01 + m10) / s; o[i + 1] = .25 * s; o[i + 2] = (m12 + m21) / s; }
  else { s = 2 * sqrt(1 + m22 - m00 - m11); o[i + 3] = (m10 - m01) / s; o[i] = (m02 + m20) / s; o[i + 1] = (m12 + m21) / s; o[i + 2] = .25 * s; }
};
const F = n => new Float64Array(n), U = F(4), Q1 = F(4), Q2 = F(4), Q3 = F(4), A = F(3), B = F(3), C = F(3), D0 = F(3), D1 = F(3), P0 = F(3), P1 = F(3), X0 = F(3), X1 = F(3), Y0 = F(3), Y1 = F(3), V = F(3), W = F(3);
const marco = (o, u, p) => { cruz(X1, u, p); norm(X1); cruz(Y1, X1, u); matq(o, 0, u, Y1, X1); };     // base (u, p⊥, u×p)

// ---- clips ----
export function creaClips(J, buf) { const D = new Int16Array(buf); J.D = D; J.ix = {}; J.huesos.forEach((h, i) => J.ix[h] = i); J.paso = 3 + 4 * J.huesos.length; for (const n in J.clips) { const c = J.clips[n]; c.nombre = n; c.dur = (c.n - 1) / J.fps; } return J; }
export async function cargaClips(url = './recursos/clips.json') {
  const r = await Promise.all([fetch(url), fetch(url.replace(/\.json(?=$|\?)/, '.bin'))]); if (!r[0].ok || !r[1].ok) throw Error('No se pudieron cargar los clips: ' + url);
  return creaClips(await r[0].json(), await r[1].arrayBuffer());
}
const TORSO = ['spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r'];
const MASC = { todo: () => true, torso: h => TORSO.includes(h), brazos: h => TORSO.indexOf(h) > 4, brazo_r: h => TORSO.indexOf(h) > 8, brazo_l: h => TORSO.indexOf(h) > 4 && TORSO.indexOf(h) < 9, cabeza: h => h === 'head' || h === 'neck_01' };
const DED = ['index', 'middle', 'ring', 'pinky', 'thumb'], g = PI / 180;
// grados de flexión por falange [01,02,03] de índice, corazón, anular, meñique y pulgar (pulgar: oposición, flexión, flexión)
const AGARRE = {
  puno: [[68, 88, 62], [72, 92, 64], [74, 92, 62], [74, 88, 58], [34, 46, 58]], asta: [[50, 62, 40], [55, 66, 42], [58, 66, 42], [60, 64, 40], [34, 34, 44]],
  pinza: [[44, 42, 16], [46, 48, 22], [40, 46, 26], [36, 42, 26], [36, 10, 12]], palma: [[-8, -8, -5], [-10, -9, -6], [-9, -9, -6], [-6, -8, -5], [-14, -6, -6]],
  relajado: [[12, 20, 12], [18, 26, 16], [24, 30, 18], [28, 32, 18], [8, 8, 8]] };

export class Actor {
  constructor(raiz, clips, { semilla = Math.random() * 1e3 } = {}) {
    this.raiz = raiz; this.J = clips; const n = this.n = clips.huesos.length, ix = this.ix = clips.ix; this.reloj = 0; this.sem = semilla * 12.9898 % 97;
    this.mapa = {}; raiz.traverse(o => { if (!this.mapa[o.name]) this.mapa[o.name] = o; });
    this.H = clips.huesos.map(h => { const b = this.mapa[h]; if (!b) throw Error('Falta el hueso ' + h); return b; }); this.origen = this.mapa.Root || this.H[0].parent;
    this.pa = Int8Array.from(this.H, b => this.H.indexOf(b.parent)); this.O = F(n * 3); this.R = F(n * 3);          // desfases y posiciones de reposo (modelo)
    this.H.forEach((b, i) => { const p = this.pa[i], O = this.O, R = this.R; b.position.toArray(O, i * 3); for (let k = 0; k < 3; k++) R[i * 3 + k] = O[i * 3 + k] + (p < 0 ? 0 : R[p * 3 + k]); });
    this.alt = this.R[1]; this.L = F(n * 4); this.S = F(n * 4); this.G = F(n * 4); this.P = F(n * 3); this.p = F(3); this.sp = F(3);
    this.dq = F(n * 4); this.dp = F(3); this.ft = F(n + 1).fill(1e9); this.fd = F(n + 1).fill(1); this.nuevo = new Uint8Array(n + 1); this.nd = F(n + 1); this.fuera = F(3); this.primero = true;
    for (let i = 0; i < n; i++) this.L[i * 4 + 3] = this.S[i * 4 + 3] = this.G[i * 4 + 3] = this.dq[i * 4 + 3] = 1;
    this.b = { c: null, t: 0, v: 1 }; this.a = { c: null, t: 0, v: 1, bucle: false, m: new Uint8Array(n), todo: false, fun: .3, alFin: null, mant: false, fin: false, avanza: false, pelv: F(4) };
    this.lo = false; this.vel = 0; this.vs = 0; this.fase = (this.sem % 1 + 1) % 1; this.w = F(4); this.pasoL = 0; this.est = { quieto: 'quieto', andar: 'andar', trotar: 'trotar', correr: 'correr' }; this.tq = this.sem;
    this.esf = this.esfS = 0; this.fr = this.sem; this.inc = this.incS = 0; this.incL = this.incLS = 0; this.mv = null; this.mp = 0; this.mw = 0; this.my = 0; this.mc = 0;
    this.iv = F(16); this.esc = 1; this.fnP = null; this.pd = F(2); this.pc = F(2); this.pw = 0; this.py = 0; this.det = 0; this.alPaso = null; this.alEvento = null; this.desplaz = { x: 0, z: 0 };
    const lado = (l, s) => {
      const i = h => ix[h + l], R = this.R, v = (h, o) => { for (let k = 0; k < 3; k++) o[k] = R[i(h) * 3 + k]; return o; };
      const a = v('upperarm', F(3)), b = v('lowerarm', F(3)), c = v('hand', F(3)), d = c.map((x, k) => x - a[k]); norm(d); const e = b.map((x, k) => x - a[k]), q = dot(e, d), h = F(3); for (let k = 0; k < 3; k++) e[k] -= d[k] * q; norm(e); cruz(h, e, d); norm(h);
      const t = v('thigh', F(3)), f = v('foot', F(3)), dl = f.map((x, k) => x - t[k]); norm(dl); const hl = F(3); cruz(hl, [0, 0, 1], dl); norm(hl);
      const m = { s, i: [i('upperarm'), i('lowerarm'), i('hand')], cl: i('clavicle'), pi: [i('thigh'), i('calf'), i('foot')], ba: i('ball'), h, hl, obj: null, peso: 0, w: 0, codo: null, cw: 0, uc: F(3), ori: null, oq: F(4), ow: 0, u: F(3), dedos: [], ag: null, agq: 0, tip: 'relajado', quieto: 0, eje: null, hueco: F(3) };
      m.oq[3] = 1; const o = this.O, ih = m.i[2] * 3, fa = F(3); fa[0] = o[ih]; fa[1] = o[ih + 1]; fa[2] = o[ih + 2]; norm(fa); m.eje = fa;
      // dedos: ejes de flexión a partir del reposo de cada personaje
      const B = DED.map(x => [1, 2, 3].map(k => this.mapa[`${x}_0${k}${l}`])); m.nor = F(3); m.dir = F(3);
      if (B.every(x => x.every(Boolean))) {
        const p = B.map(x => { const q = []; let b = F(3); for (const y of x) { b = b.slice(); b[0] += y.position.x; b[1] += y.position.y; b[2] += y.position.z; q.push(b); } return q; });
        const dm = F(3), tr = F(3), nn = m.nor; for (let k = 0; k < 3; k++) { dm[k] = (p[1][0][k] + p[2][0][k]) / 2; tr[k] = p[0][0][k] - p[3][0][k]; } cruz(nn, dm, tr); norm(nn); for (let k = 0; k < 3; k++) nn[k] *= s; m.dir.set(dm); norm(m.dir); for (let k = 0; k < 3; k++) m.hueco[k] = dm[k] * .92 + nn[k] * .032;
        B.forEach((x, f) => x.forEach((hu, k) => {
          const d = F(3), e = F(3), z = F(3); for (let j = 0; j < 3; j++) d[j] = k < 2 ? p[f][k + 1][j] - p[f][k][j] : p[f][2][j] - p[f][1][j]; norm(d);
          if (f < 4) cruz(e, d, nn); else { for (let j = 0; j < 3; j++) z[j] = k ? p[2][0][j] * .75 + nn[j] * .03 - p[4][1][j] : p[2][0][j] * .8 + nn[j] * .075 - p[4][0][j]; norm(z); cruz(e, d, z); }
          norm(e); m.dedos.push({ hu, e, f, k, a: 0 });
        }));
      }
      return m;
    };
    this.M = { l: lado('_l', 1), r: lado('_r', -1) }; this.c3 = ix.spine_03; this.esc3 = this.H[this.c3].scale.x; this.respS = 1; this.hij = this.H.filter((b, i) => this.pa[i] === this.c3);
  }
  // ---- órdenes ----
  hueso(n) { return this.mapa[n]; }
  clip(n) { const c = this.J.clips[n]; if (!c) throw Error('Clip desconocido: ' + n); return c; }
  duracion(n) { return this.clip(n).dur; }
  evento(n, e) { return this.clip(n).ev?.[e]; }
  /** velocidad natural (m/s) de un ciclo para este cuerpo y escala */
  velocidad(n) { const c = this.clip(n); return (c.zanc || 0) * c.ciclos * this.alt * this.esc / c.dur || 0; }
  _cambia(m, dur) { for (let i = 0; i <= this.n; i++) if (!m || (i < this.n ? m[i] : m[0])) { this.nuevo[i] = 1; this.nd[i] = max(dur, 1e-3); } }
  _libres(dur) { const a = this.a; for (let i = 0; i <= this.n; i++) if (!a.c || !(i < this.n ? a.m[i] : a.m[0])) { this.nuevo[i] = 1; this.nd[i] = max(dur, 1e-3); } }
  base(nombre, { fundido = .3, vel = 1, t = 0 } = {}) { const c = this.clip(nombre); if (this.b.c === c && !this.lo) { this.b.v = vel; return this; } this.lo = false; this.b.c = c; this.b.t = t; this.b.v = vel; this._libres(fundido); return this; }
  locomocion(v, { fundido = .3 } = {}) { this.vel = v; if (!this.lo) { this.lo = true; this.vs = this.b.c && !this.b.c.zanc ? 0 : v; this.b.c = null; this._libres(fundido); } return this; }
  /** nombres de clip que usa la locomoción: {quieto, andar, trotar, correr}; null = no usar ese paso */
  estilo(e) { Object.assign(this.est, e); if (this.lo) this._libres(.35); return this; }
  accion(nombre, { mascara = 'todo', fundido = .25, bucle, vel = 1, alFin = null, mantiene, avanza = false, t = 0 } = {}) {
    const c = this.clip(nombre), a = this.a, f = MASC[mascara] || MASC.todo, antes = a.c; a.c = c; a.t = t; a.v = vel; a.bucle = bucle ?? !!c.bucle; a.fun = fundido; a.alFin = alFin; a.mant = mantiene ?? !!c.mantiene; a.fin = false; a.avanza = avanza; a.todo = f === MASC.todo;
    for (let i = 0; i <= this.n; i++) { const j = i < this.n ? i : 0, v = antes && a.m[j], n = f(this.J.huesos[j]); if (v || n) { this.nuevo[i] = 1; this.nd[i] = max(fundido, 1e-3); } }
    for (let i = 0; i < this.n; i++) a.m[i] = f(this.J.huesos[i]) ? 1 : 0; return this;
  }
  velAccion(v) { this.a.v = v; return this; }
  paraAccion(fundido = .3) { const a = this.a; if (a.c) { this._cambia(a.m, fundido); a.c = null; a.alFin = null; } return this; }
  get enAccion() { return this.a.c ? this.a.c.nombre : null; }
  get tAccion() { return this.a.t; }
  mira(v, peso = 1) { this.mv = v || null; this.mp = v ? peso : 0; if (v) { this.mu ??= { x: 0, y: 0, z: 0 }; } return this; }
  /** v y codo: puntos de mundo (se guardan por referencia); orienta: giro de mundo del hueso de la mano (ver orientaMano) */
  mano(l, v, peso = 1, { codo = null, orienta = null } = {}) { const m = this.M[l]; if (v) { m.obj = v; m.codo = codo; m.ori = orienta; m.peso = peso; } else { m.peso = 0; } return this; }
  agarre(l, cant, tipo = 'puno') { const m = this.M[l]; if (cant == null) m.ag = null; else { m.ag = AGARRE[tipo] || AGARRE.relajado; m.agq = cant; } m.quieto = 0; return this; }
  pies(fn) { this.fnP = fn || null; return this; }
  esfuerzo(x) { this.esf = lim(x, 0, 1); return this; }
  inclina(rad, lateral = 0) { this.inc = rad; this.incL = lateral; return this; }
  /** 0 completo; 1 sin apoyo de pies ni dedos; 2 además sin mirada ni IK de manos */
  detalle(n) { this.det = n; return this; }
  /** giro de mundo de la mano cuyos dedos apuntan a `dedos` y cuya palma mira a `palma` */
  orientaMano(l, dedos, palma, q) {
    const m = this.M[l]; marco(Q1, m.dir, m.nor); V[0] = dedos.x; V[1] = dedos.y; V[2] = dedos.z; norm(V); W[0] = palma.x; W[1] = palma.y; W[2] = palma.z; marco(Q2, V, W); mulin(Q3, 0, Q2, 0, Q1, 0); normq(Q3, 0); return q.set(Q3[0], Q3[1], Q3[2], Q3[3]);
  }
  /** muñeca (mundo) para que el hueco del puño quede en `punto` con la mano girada `orienta`; el resultado sirve de objetivo a mano() */
  empuna(l, punto, orienta, out) {
    const m = this.M[l], k = this.esc; Q1[0] = orienta.x; Q1[1] = orienta.y; Q1[2] = orienta.z; Q1[3] = orienta.w; rota(V, 0, Q1, 0, m.hueco[0] * k, m.hueco[1] * k, m.hueco[2] * k); return out.set(punto.x - V[0], punto.y - V[1], punto.z - V[2]);
  }
  // ---- muestreo ----
  _lee(c, t, m, peso, ini) {                                // acumula en S/sp con peso
    const D = this.J.D, e = this.J.paso; let x = t * this.J.fps; x = lim(x, 0, c.n - 1); let i = x | 0; if (i > c.n - 2) i = c.n - 2; const f = x - i, o = c.o + i * e, o2 = o + e, S = this.S, n = this.n, k = 1 / 32767;
    if (!m || m[0]) { const r = peso * this.alt / this.J.escP; for (let j = 0; j < 3; j++) { const v = (D[o + j] * (1 - f) + D[o2 + j] * f) * r; this.sp[j] = ini ? v : this.sp[j] + v; } }
    for (let b = 0, q = 0; b < n; b++, q += 4) {
      if (m && !m[b]) continue; const j = o + 3 + q, j2 = j + e, g0 = (1 - f) * k, g1 = f * k;
      let x = D[j] * g0 + D[j2] * g1, y = D[j + 1] * g0 + D[j2 + 1] * g1, z = D[j + 2] * g0 + D[j2 + 2] * g1, w = D[j + 3] * g0 + D[j2 + 3] * g1; let l = peso / sqrt(x * x + y * y + z * z + w * w);
      if (ini) { S[q] = x * l; S[q + 1] = y * l; S[q + 2] = z * l; S[q + 3] = w * l; } else { if (x * S[q] + y * S[q + 1] + z * S[q + 2] + w * S[q + 3] < 0) l = -l; S[q] += x * l; S[q + 1] += y * l; S[q + 2] += z * l; S[q + 3] += w * l; }
    }
  }
  _ev(c, t0, t1) { if (this.alEvento && c.ev) for (const e in c.ev) if (c.ev[e] >= t0 && c.ev[e] < t1) this.alEvento(e, c.nombre); }
  _avanza(o, dt, bucle) { const c = o.c, t0 = o.t; let t = t0 + dt * o.v; if (bucle) { if (t >= c.dur) { this._ev(c, t0, c.dur); t %= c.dur; this._ev(c, 0, t); } else if (t < 0) t = t % c.dur + c.dur; else this._ev(c, t0, t); } else { if (t > c.dur) t = c.dur; this._ev(c, t0, t); } o.t = t; }
  _loco(dt, cubierta) {
    const C = this.J.clips, e = this.est, cq = C[e.quieto], ca = C[e.andar], ct = C[e.trotar], cc = C[e.correr], H = this.alt * this.esc, w = this.w; this.vs += (this.vel - this.vs) * (1 - exp(-dt * 9)); if (abs(this.vel) < 1e-3 && abs(this.vs) < .02) this.vs = 0;
    const v = abs(this.vs), va = this.velocidad(e.andar), vt = ct ? this.velocidad(e.trotar) : 1e9, vc = cc ? this.velocidad(e.correr) : 1e9; w[0] = w[1] = w[2] = w[3] = 0;
    // del andar al trote el cambio se concentra en la zona natural de transición (~1,7–2,5 m/s para 1,7 m)
    const t0 = va + (vt - va) * .28, t1 = va + (vt - va) * .75;
    if (v < va) { w[1] = v > 0 ? Math.pow(v / va, .45) : 0; w[0] = 1 - w[1]; } else if (v < t0 || !ct) w[1] = 1; else if (v < t1) { w[2] = sua((v - t0) / (t1 - t0)); w[1] = 1 - w[2]; } else if (v < vt || !cc) w[2] = 1; else { w[3] = lim((v - vt) / (vc - vt), 0, 1); w[2] = 1 - w[3]; }
    const z = (w[1] * ca.zanc + (ct ? w[2] * ct.zanc : 0) + (cc ? w[3] * cc.zanc : 0)) * H; let f = this.fase; if (z > 1e-6) f += this.vs * dt / z;
    const f0 = this.fase; this.fase = f - Math.floor(f); this.tq += dt; const F = this.fase;
    if (this.alPaso && w[0] < .85) { if (Math.floor(f) !== Math.floor(f0)) this.alPaso('l', v); else if ((f0 - .5) * (f - .5) < 0) this.alPaso('r', v); }
    if (cubierta) return; let ini = true, tq = this.tq % cq.dur; if (tq < 0) tq += cq.dur;
    if (w[0] > 1e-3) { this._lee(cq, tq, null, w[0], ini); ini = false; } if (w[1] > 1e-3) { this._lee(ca, F * ca.dur / ca.ciclos, null, w[1], ini); ini = false; }
    if (w[2] > 1e-3) { this._lee(ct, F * ct.dur / ct.ciclos, null, w[2], ini); ini = false; } if (w[3] > 1e-3) this._lee(cc, F * cc.dur / cc.ciclos, null, w[3], ini);
    for (let i = 0; i < this.n; i++) normq(this.S, i * 4);
  }
  // ---- fotograma ----
  actualiza(dt) {
    if (dt > .1) dt = .1; this.reloj += dt; const n = this.n, S = this.S, L = this.L, G = this.G, a = this.a, ix = this.ix;
    this.origen.updateWorldMatrix(true, false); const me = this.origen.matrixWorld.elements; this.esc = sqrt(me[0] * me[0] + me[1] * me[1] + me[2] * me[2]) || 1;
    // fin de acción
    if (a.c) {
      const c = a.c; this._avanza(a, dt, a.bucle);
      if (!a.bucle && !a.fin && a.t >= c.dur - 1e-6) {
        a.fin = true; const cb = a.alFin, fx = c.fin && a.todo ? c.fin[0] * this.alt : 0, fz = c.fin && a.todo ? c.fin[1] * this.alt : 0; this.desplaz.x = me[0] * fx + me[8] * fz; this.desplaz.z = me[2] * fx + me[10] * fz;
        if (!a.mant) { if (a.avanza && c.fin) { this.raiz.position.x += this.desplaz.x; this.raiz.position.z += this.desplaz.z; this.fuera[0] -= fx; this.fuera[2] -= fz; this.origen.updateWorldMatrix(true, false); } this.paraAccion(a.fun); }
        if (cb) cb(this.desplaz);
      }
    }
    // capa base
    const cub = a.c && a.todo; if (this.lo) this._loco(dt, cub); else { if (!this.b.c) { this.b.c = this.clip(this.est.quieto); this.b.t = (this.sem % this.b.c.dur + this.b.c.dur) % this.b.c.dur; } this._avanza(this.b, dt, !!this.b.c.bucle); if (!cub) this._lee(this.b.c, this.b.t, null, 1, true); }
    // capa de acción
    if (a.c) {
      const tr = !a.todo && a.m[ix.spine_01]; this._lee(a.c, a.t, a.m, 1, true);
      if (tr) {                                             // el tronco conserva parte de la orientación que tenía sobre su propia pelvis
        const D = this.J.D, o = a.c.o + min(a.c.n - 1, a.t * this.J.fps | 0) * this.J.paso + 3; for (let k = 0; k < 4; k++) Q1[k] = D[o + k] / 32767; normq(Q1, 0);
        inmul(Q2, 0, S, 0, Q1, 0); potq(Q3, 0, Q2, 0, .34); mulq(S, 4, Q3, 0, S, 4); mulq(S, 8, Q3, 0, S, 8);
      }
    }
    // fundidos: el salto entre la postura anterior y la nueva se guarda y se disuelve
    const pr = this.primero; this.primero = false;
    for (let i = 0; i < n; i++) {
      const q = i * 4; if (this.nuevo[i]) { this.nuevo[i] = 0; if (pr) this.ft[i] = 1e9; else { mulin(this.dq, q, L, q, S, q); this.ft[i] = 0; this.fd[i] = this.nd[i]; } } else this.ft[i] += dt;
      const f = this.ft[i] / this.fd[i]; if (f < 1) { potq(Q1, 0, this.dq, q, 1 - sua(f)); mulq(L, q, Q1, 0, S, q); normq(L, q); } else { L[q] = S[q]; L[q + 1] = S[q + 1]; L[q + 2] = S[q + 2]; L[q + 3] = S[q + 3]; }
    }
    if (this.nuevo[n]) { this.nuevo[n] = 0; if (pr) this.ft[n] = 1e9; else { for (let k = 0; k < 3; k++) this.dp[k] = this.p[k] + this.fuera[k] - this.sp[k]; this.ft[n] = 0; this.fd[n] = this.nd[n]; } } else this.ft[n] += dt;
    this.fuera[0] = this.fuera[1] = this.fuera[2] = 0; const fp = this.ft[n] / this.fd[n], kp = fp < 1 ? 1 - sua(fp) : 0; for (let k = 0; k < 3; k++) this.p[k] = this.sp[k] + this.dp[k] * kp;
    S.set(L); this.v0 = this.R[0] + this.p[0]; this.v1 = this.R[1] + this.p[1]; this.v2 = this.R[2] + this.p[2];       // S pasa a ser la postura final; L queda como memoria de la mezcla
    this._aditivos(dt); this._fk(0);
    if (this.det < 2) { this._mirada(dt, me); this._inversa(me); }
    if (this.det < 1 && this.fnP) this._pies(dt, me);
    if (this.det < 2) { this._mano(this.M.l, dt); this._mano(this.M.r, dt); }
    const H = this.H; for (let i = 0; i < n; i++) { const q = i * 4; normq(S, q); H[i].quaternion.set(S[q], S[q + 1], S[q + 2], S[q + 3]); } H[0].position.set(this.v0, this.v1, this.v2);
    if (this.det < 1) { this._dedos(this.M.l, dt, 'l'); this._dedos(this.M.r, dt, 'r'); }
  }
  _fk(d) {                                                  // d: primer hueso que ha cambiado
    const G = this.G, P = this.P, O = this.O, pa = this.pa, S = this.S; for (let i = d; i < this.n; i++) {
      const p = pa[i], q = i * 4, t = i * 3; if (p < 0) { G[q] = S[q]; G[q + 1] = S[q + 1]; G[q + 2] = S[q + 2]; G[q + 3] = S[q + 3]; P[t] = this.v0; P[t + 1] = this.v1; P[t + 2] = this.v2; continue; }
      mulq(G, q, G, p * 4, S, q); const s = p === this.c3 ? this.respS : 1; rota(V, 0, G, p * 4, O[t] * s, O[t + 1] * s, O[t + 2] * s); P[t] = P[p * 3] + V[0]; P[t + 1] = P[p * 3 + 1] + V[1]; P[t + 2] = P[p * 3 + 2] + V[2];
    }
  }
  _suma(b, x, y, z) { const c = 1 - (x * x + y * y + z * z) / 8, S = this.S, q = b * 4; Q1[0] = x / 2; Q1[1] = y / 2; Q1[2] = z / 2; Q1[3] = c; mulq(S, q, S, q, Q1, 0); }
  _aditivos(dt) {
    const ix = this.ix, k = 1 - exp(-dt * 1.2), s = this.sem, t = this.reloj; this.esfS += (this.esf - this.esfS) * k; const e = this.esfS; this.fr += dt * (.24 + .5 * e) * 2 * PI; const r = sin(this.fr) + .22 * sin(2 * this.fr + .9), q = .010 + .038 * e;
    this.incS += (this.inc - this.incS) * (1 - exp(-dt * 8)); this.incLS += (this.incL - this.incLS) * (1 - exp(-dt * 8)); const i = this.incS / 3, il = this.incLS / 3, w = .007 * (1 - .5 * e);
    const n1 = sin(t * .53 + s) + sin(t * .91 + s * 2.1), n2 = sin(t * .41 + s * 1.7) + sin(t * .77 + s * .6), n3 = sin(t * .37 + s * .9) + sin(t * 1.13 + s);
    this._suma(ix.spine_01, i + n1 * w * .5 + e * .02, n2 * w * .6, il); this._suma(ix.spine_02, i - r * q * .45 + e * .03, n3 * w * .5, il); this._suma(ix.spine_03, i - r * q * .75, n2 * w * .4, il + n1 * w * .3);
    this._suma(ix.neck_01, r * q * .7 - i * .8, 0, -il); this._suma(ix.head, r * q * .5 - i * .8 + n3 * w * .8, n1 * w * 1.6, n2 * w * .6);
    const h = r * q * 1.25 + e * .035; this._suma(ix.clavicle_l, 0, -r * q * .3, h); this._suma(ix.clavicle_r, 0, r * q * .3, -h);
    this._suma(ix.upperarm_l, 0, 0, -h * .9); this._suma(ix.upperarm_r, 0, 0, h * .9);
    this.respS = 1 + (r + .4) * (.0045 + .013 * e); this.H[this.c3].scale.setScalar(this.esc3 * this.respS); const v = 1 / this.respS; for (let j = 0; j < this.hij.length; j++) this.hij[j].scale.setScalar(v);
  }
  _inversa(m) {                                             // inversa de la transformación (giro·escala uniforme + traslado)
    const k = 1 / (this.esc * this.esc), o = this.iv; o[0] = m[0] * k; o[1] = m[1] * k; o[2] = m[2] * k; o[4] = m[4] * k; o[5] = m[5] * k; o[6] = m[6] * k; o[8] = m[8] * k; o[9] = m[9] * k; o[10] = m[10] * k; o[12] = m[12]; o[13] = m[13]; o[14] = m[14];
  }
  _local(o, v) { const i = this.iv, x = v.x - i[12], y = v.y - i[13], z = v.z - i[14]; o[0] = i[0] * x + i[1] * y + i[2] * z; o[1] = i[4] * x + i[5] * y + i[6] * z; o[2] = i[8] * x + i[9] * y + i[10] * z; }
  _mirada(dt, me) {
    if (!this.mv && this.mw < 1e-3 && abs(this.my) + abs(this.mc) < 1e-3) return; const ix = this.ix, G = this.G, P = this.P, h = ix.head, c = this.c3; let ty = 0, tc = 0;
    if (this.mv) {
      this._inversa(me); this._local(A, this.mv); const y = P[h * 3 + 1] + .07 * this.alt; V[0] = A[0] - P[h * 3]; V[1] = A[1] - y; V[2] = A[2] - P[h * 3 + 2]; norm(V);
      Q1[0] = -G[c * 4]; Q1[1] = -G[c * 4 + 1]; Q1[2] = -G[c * 4 + 2]; Q1[3] = G[c * 4 + 3]; rota(V, 0, Q1, 0, V[0], V[1], V[2]); rota(W, 0, G, h * 4, 0, 0, 1); rota(W, 0, Q1, 0, W[0], W[1], W[2]);
      const yo = atan2(V[0], V[2]), co = -Math.asin(lim(V[1], -1, 1)), y0 = atan2(W[0], W[2]), c0 = -Math.asin(lim(W[1], -1, 1)), det = 1 - sua((abs(yo) - 1.75) / .7);   // si queda a la espalda, deja de mirar
      ty = (lim(yo, -1.35, 1.35) - y0) * this.mp * det; tc = (lim(co, -.75, .65) - c0) * this.mp * det;
    }
    const k = 1 - exp(-dt * 7); this.my += (ty - this.my) * k; this.mc += (tc - this.mc) * k; this.mw = this.mp;
    const S = this.S; let q = c * 4; this._gc(this.my * .22, this.mc * .10); mulq(S, q, S, q, Q1, 0);                       // algo de tronco
    q = ix.neck_01 * 4; this._gc(this.my * .34, this.mc * .38); mulq(S, q, Q1, 0, S, q); this._gc(this.my * .44, this.mc * .52); q = h * 4; inmul(Q2, 0, S, ix.neck_01 * 4, Q1, 0); mulq(Q2, 0, Q2, 0, S, ix.neck_01 * 4); mulq(S, q, Q2, 0, S, q); this._fk(c);
  }
  _gc(y, c) { const a = sin(y / 2), b = cos(y / 2), d = sin(c / 2), e = cos(c / 2); Q1[0] = b * d; Q1[1] = a * e; Q1[2] = -a * d; Q1[3] = b * e; }  // guiñada·cabeceo
  /** IK de dos huesos sobre G/P/S. T en D-modelo; h: eje de bisagra en reposo; polo: dirección (V3) o null */
  _ik(I, T, peso, h, polo, pw, tierra) {
    const G = this.G, P = this.P, S = this.S, a = I[0] * 3, b = I[1] * 3, c = I[2] * 3; for (let k = 0; k < 3; k++) { A[k] = P[a + k]; B[k] = P[b + k]; C[k] = P[c + k]; D1[k] = C[k] + (T[k] - C[k]) * peso - A[k]; D0[k] = C[k] - A[k]; X0[k] = B[k] - A[k]; Y0[k] = C[k] - B[k]; }
    const l1 = norm(X0), l2 = norm(Y0), d0 = norm(D0); let d = norm(D1); const M = (l1 + l2) * .9995, k0 = M * .985; if (d > k0) d = k0 + (M - k0) * (1 - exp(-(d - k0) / (M - k0))); d = max(d, abs(l1 - l2) + .06 * l1);
    // dirección en que asoma el codo o la rodilla: geométrica si está doblado, por la bisagra si está recto
    let e = dot(X0, D0) * l1; for (let k = 0; k < 3; k++) P0[k] = X0[k] * l1 - D0[k] * e; const fl = norm(P0); rota(V, 0, G, I[0] * 4, h[0], h[1], h[2]); cruz(W, D0, V); norm(W); const r = sua(fl / (.12 * l1)); for (let k = 0; k < 3; k++) P0[k] = P0[k] * r + W[k] * (1 - r); norm(P0);
    // giro mínimo D0->D1 aplicado al polo
    cruz(V, D0, D1); const w = 1 + dot(D0, D1); if (w > 1e-4) { Q1[0] = V[0]; Q1[1] = V[1]; Q1[2] = V[2]; Q1[3] = w; normq(Q1, 0); rota(P1, 0, Q1, 0, P0[0], P0[1], P0[2]); } else P1.set(P0);
    if (polo && pw > 1e-3) { const q = dot(polo, D1); for (let k = 0; k < 3; k++) W[k] = polo[k] - D1[k] * q; if (norm(W) > 1e-3) for (let k = 0; k < 3; k++) P1[k] = P1[k] * (1 - pw) + W[k] * pw; }
    e = dot(P1, D1); for (let k = 0; k < 3; k++) P1[k] -= D1[k] * e; if (norm(P1) < 1e-6) P1.set(P0);
    const ca = lim((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), sa = sqrt(1 - ca * ca); for (let k = 0; k < 3; k++) { B[k] = D1[k] * ca * l1 + P1[k] * sa * l1; C[k] = D1[k] * d - B[k]; } norm(B); norm(C);
    const ga = I[0] * 4, gb = I[1] * 4, gc = I[2] * 4; Q3[0] = G[gc]; Q3[1] = G[gc + 1]; Q3[2] = G[gc + 2]; Q3[3] = G[gc + 3];
    marco(Q1, X0, P0); marco(Q2, B, P1); mulin(Q1, 0, Q2, 0, Q1, 0); mulq(G, ga, Q1, 0, G, ga); marco(Q1, Y0, P0); marco(Q2, C, P1); mulin(Q1, 0, Q2, 0, Q1, 0); mulq(G, gb, Q1, 0, G, gb); normq(G, ga); normq(G, gb);
    inmul(S, ga, G, this.pa[I[0]] * 4, G, ga); inmul(S, gb, G, ga, G, gb); if (tierra) inmul(S, gc, G, gb, Q3, 0);
    for (let k = 0; k < 3; k++) { P[b + k] = A[k] + B[k] * l1; P[c + k] = P[b + k] + C[k] * l2; } mulq(G, gc, G, gb, S, gc);
  }
  _mano(m, dt) {
    m.w += (m.peso - m.w) * (1 - exp(-dt * 11)); if (abs(m.w - m.peso) < 2e-3) m.w = m.peso; if (m.w < 1e-3 || !m.obj) { if (m.peso === 0 && m.w < 1e-3) { m.w = 0; m.obj = null; } return; }
    const w = m.w, S = this.S, G = this.G, P = this.P, T = m.u; this._local(T, m.obj); const u = m.i[0] * 3, L = this.alt * .55;
    // la clavícula acompaña
    V[0] = T[0] - P[u]; V[1] = T[1] - P[u + 1]; V[2] = T[2] - P[u + 2]; const c = this.c3 * 4; Q1[0] = -G[c]; Q1[1] = -G[c + 1]; Q1[2] = -G[c + 2]; Q1[3] = G[c + 3]; rota(V, 0, Q1, 0, V[0], V[1], V[2]); const y = lim(V[1] / L, -.2, 1) * w, z = lim(V[2] / L, -.5, 1) * w;
    this._suma(m.cl, 0, -m.s * z * .13, m.s * (y > 0 ? y * .26 : y * .12)); this._fkBrazo(m);
    let polo = null; m.cw += ((m.codo ? 1 : 0) - m.cw) * (1 - exp(-dt * 10)); if (m.codo) { this._local(m.uc, m.codo); } if (m.cw > 1e-3) { polo = Y1p; for (let k = 0; k < 3; k++) polo[k] = m.uc[k] - (P[u + k] + T[k]) / 2; norm(polo); }
    this._ik(m.i, T, w, m.h, polo, m.cw * w, false);
    m.ow += ((m.ori ? 1 : 0) - m.ow) * (1 - exp(-dt * 10));
    if (m.ori) { const q = m.ori, i = this.iv, e = this.esc; A[0] = i[0] * e; A[1] = i[1] * e; A[2] = i[2] * e; B[0] = i[4] * e; B[1] = i[5] * e; B[2] = i[6] * e; C[0] = i[8] * e; C[1] = i[9] * e; C[2] = i[10] * e; matq(Q1, 0, A, B, C); Q2[0] = q.x; Q2[1] = q.y; Q2[2] = q.z; Q2[3] = q.w; inmul(m.oq, 0, Q1, 0, Q2, 0); }
    if (m.ow > 1e-3) {
      const f = m.i[1] * 4, h = m.i[2] * 4; slerpq(Q3, 0, G, h, m.oq, 0, m.ow * w); inmul(Q2, 0, G, f, Q3, 0);                       // mano respecto al antebrazo
      const s = Q2[0] * m.eje[0] + Q2[1] * m.eje[1] + Q2[2] * m.eje[2]; let a = 2 * atan2(s, Q2[3]); if (a > PI) a -= 2 * PI; else if (a < -PI) a += 2 * PI; ejeq(Q1, 0, m.eje[0], m.eje[1], m.eje[2], a * .55);   // la pronación se reparte
      mulq(G, f, G, f, Q1, 0); mulq(S, f, S, f, Q1, 0); inmul(S, h, G, f, Q3, 0); G[h] = Q3[0]; G[h + 1] = Q3[1]; G[h + 2] = Q3[2]; G[h + 3] = Q3[3];
    }
  }
  _fkBrazo(m) { const c = m.cl; this._fkUno(c); this._fkUno(m.i[0]); this._fkUno(m.i[1]); this._fkUno(m.i[2]); }
  _fkUno(i) { const p = this.pa[i], G = this.G, P = this.P, t = i * 3, O = this.O, s = p === this.c3 ? this.respS : 1; mulq(G, i * 4, G, p * 4, this.S, i * 4); rota(V, 0, G, p * 4, O[t] * s, O[t + 1] * s, O[t + 2] * s); P[t] = P[p * 3] + V[0]; P[t + 1] = P[p * 3 + 1] + V[1]; P[t + 2] = P[p * 3 + 2] + V[2]; }
  _pies(dt, m) {
    const P = this.P, G = this.G, S = this.S, R = this.R, e = this.esc, H = this.alt, fn = this.fnP, k = 1 - exp(-dt * 16), my = m[13], M0 = this.M.l, M1 = this.M.r, en = sua((this.v1 / H - .3) / .3);   // tumbado: sin apoyo
    this.pw += (en - this.pw) * k; let mn = 1e9;
    for (let j = 0; j < 2; j++) {
      const M = j ? M1 : M0, f = M.pi[2] * 3, b = M.ba * 3, x = m[0] * P[f] + m[4] * P[f + 1] + m[8] * P[f + 2] + m[12], z = m[2] * P[f] + m[6] * P[f + 1] + m[10] * P[f + 2] + m[14], x2 = m[0] * P[b] + m[4] * P[b + 1] + m[8] * P[b + 2] + m[12], z2 = m[2] * P[b] + m[6] * P[b + 1] + m[10] * P[b + 2] + m[14];
      const h = fn(x, z), h2 = fn(x2, z2), lar = max(.02, sqrt((x2 - x) * (x2 - x) + (z2 - z) * (z2 - z))), alto = min(P[f + 1] - R[f + 1], P[b + 1] - R[b + 1]) / H, ap = 1 - sua(alto / .12);
      const d = lim(((h + h2) / 2 - my) / e, -.4 * H, .4 * H); this.pd[j] += (d - this.pd[j]) * k; this.pc[j] += (lim(Math.atan2(h2 - h, lar), -.55, .55) * ap - this.pc[j]) * k; if (this.pd[j] < mn) mn = this.pd[j];
    }
    // la pelvis baja con el pie más bajo; en subida solo acompaña un poco
    const alto = max(this.pd[0], this.pd[1]), dy = (mn < 0 ? mn : mn * .9 + (alto - mn) * .05) * this.pw; this.v1 += dy; for (let i = 0; i < this.n; i++) P[i * 3 + 1] += dy;
    for (let j = 0; j < 2; j++) {
      const M = j ? M1 : M0, f = M.pi[2], q = f * 4, t = f * 3, T = M.u; T[0] = P[t]; T[1] = P[t + 1] - dy + this.pd[j] * this.pw; T[2] = P[t + 2]; if (abs(T[1] - P[t + 1]) < 1e-5 && abs(this.pc[j]) < 1e-3) continue;
      if (abs(this.pc[j]) > 1e-3) { rota(W, 0, G, q, 1, 0, 0); W[1] = 0; norm(W); ejeq(Q1, 0, W[0], W[1], W[2], -this.pc[j] * this.pw); mulq(G, q, Q1, 0, G, q); normq(G, q); }
      this._ik(M.pi, T, 1, M.hl, null, 0, true); this._fkUno(M.ba);
    }
  }
  _dedos(m, dt, l) {
    if (!m.dedos.length) return; let t = m.ag, q = m.agq; if (!t) { const c = (this.a.c && (this.a.todo || this.a.m[m.i[2]]) ? this.a.c : this.lo ? (this.w[3] + this.w[2] > .5 ? this.J.clips[this.est.correr || this.est.trotar] : null) : this.b.c), d = c && c.dedos && c.dedos[l]; if (d) { t = AGARRE[d[0]]; q = d[1]; } else { t = AGARRE.relajado; q = .8; } }
    if (m.ult === t && m.ulq === q && m.quieto > .8) return; if (m.ult !== t || m.ulq !== q) { m.ult = t; m.ulq = q; m.quieto = 0; } m.quieto += dt;
    const R = AGARRE.relajado, D = m.dedos; for (let i = 0; i < D.length; i++) { const d = D[i], z = (R[d.f][d.k] * .35 * (1 - q) + t[d.f][d.k] * q) * g; d.a += (z - d.a) * (1 - exp(-dt * (13 - d.f * .9))); const s = sin(d.a / 2); d.hu.quaternion.set(d.e[0] * s, d.e[1] * s, d.e[2] * s, cos(d.a / 2)); }
  }
}
const Y1p = F(3);
