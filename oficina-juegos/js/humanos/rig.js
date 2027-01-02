// Rig de control + emparejado de movimiento sobre captura CMU (mocap.cs.cmu.edu, uso libre).
// Pose = lista plana de metas (caderas, pecho, cabeza, pies, manos); el esqueleto se resuelve por cinemática inversa.
// Capas: motion matching, stride warping, foot locking, additive lean, acción superpuesta, inertialization, cadena cinética, motion warping, IK de manos y ragdoll con recuperación.
import * as THREE from 'three';
import { Cuerpo, pierna, orientar, ik, X, cerrar, PISO, contacto, asienta } from './cuerpo.js';
import { omoplato, ANATOMIA } from './anatomia.js';
import { Salud } from './salud.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), EU = new THREE.Euler(), ABAJO = V(0, -1, 0), FRENTE = V(0, 0, -1), ARR = V(0, 1, 0);
const { sin, cos, abs, min, max, exp, PI, hypot } = Math, lim = (x, a = 0, b = 1) => max(a, min(b, x)), mez = (a, b, t) => a + (b - a) * t, sua = t => (t = lim(t), t * t * (3 - 2 * t)), ang = d => Math.atan2(sin(d), cos(d));
// canales: [inicio, tipo]
export const C = { cad: 0, qc: 3, qp: 7, qh: 11, pie: [15, 25], man: [35, 47] }, N = 59; // pie: p3 q4 rod3 · man: p3 ded3 pal3 cod3
const QS = [3, 7, 11, 18, 28], VS = [0, 15, 22, 25, 32, 35, 38, 41, 44, 47, 50, 53, 56];
export const pose = () => { const p = new Float32Array(N); for (const q of QS) p[q + 3] = 1; return p; };
const q1 = Q(), q2 = Q(), q3 = Q(), v1 = V(), v2 = V(), v3 = V(), UNO = V(1, 1, 1);
export function mezcla(a, b, w, o = a) { for (const i of VS) for (let k = 0; k < 3; k++) o[i + k] = mez(a[i + k], b[i + k], w); for (const i of QS) { q1.fromArray(a, i).slerp(q2.fromArray(b, i), w).toArray(o, i); } return o; }
export async function cargarMov(u) {
  const J = await (await fetch(u)).json(), M = { ...J, db: [] };
  for (const n in J.clips) {
    const c = J.clips[n]; c.nombre = n; c.P = []; c.dur = (c.n - 1) / c.fps; c.v = c.zanc ? c.zanc * (n === 'huir' ? 2 : 1) / c.dur : 0;
    for (let i = 0; i < c.n; i++) { const p = pose(); p.set(c.cad[i], 0); p.set(c.qc[i], 3); p.set(c.qp[i], 7); p.set(c.qh[i], 11); for (const [k, s] of [[0, 'I'], [1, 'D']]) { const f = C.pie[k], m = C.man[k], h = c['hom' + s][i]; p.set(c['pie' + s][i], f); p.set(c['qf' + s][i], f + 3); p.set(c['rod' + s][i], f + 7); for (let j = 0; j < 3; j++) { p[m + j] = (c['man' + s][i][j] - h[j]) / J.brazo; p[m + 9 + j] = (c['cod' + s][i][j] - h[j]) / J.brazo; } p.set(c['ded' + s][i], m + 3); p.set(c['pal' + s][i], m + 6); } c.P.push(p); }
    for (const k of ['cad', 'qc', 'qp', 'qh', 'pieI', 'pieD', 'qfI', 'qfD', 'rodI', 'rodD', 'codI', 'codD', 'homI', 'homD', 'manI', 'manD', 'dedI', 'dedD', 'palI', 'palD']) delete c[k];
    if (c.v || n === 'quieto') for (let i = 0; i < c.n - (c.bucle ? 1 : 0); i += n === 'quieto' ? 6 : 1) M.db.push({ c, i, f: rasgos(c, i) });
  }
  return M;
}
// rasgos: pies relativos a la cadera, su velocidad y la velocidad de marcha
function rasgos(c, i) { const a = c.P[i], j = (i + 1) % (c.n - 1 || 1), b = c.P[j], f = []; for (const k of C.pie) f.push(a[k], a[k + 1], a[k + 2], (b[k] - a[k]) * c.fps * .1, (b[k + 1] - a[k + 1]) * c.fps * .1, (b[k + 2] - a[k + 2]) * c.fps * .1); f.push(c.v * .55); return f; }
export function muestra(c, t, o) { let x = t * c.fps; const n = c.n - 1; x = c.bucle ? ((x % n) + n) % n : lim(x, 0, n - 1e-3); const i = x | 0; return mezcla(c.P[i], c.P[min(n, i + 1)], x - i, o); }
// Pose por claves: ángulos en grados; cu/pe/ca = [cabeceo, giro, ladeo] de cadera/pecho/cabeza; pI,pD=[x,y,z,cabeceo,giro]; mI,mD=[x,y,z] en brazos desde el hombro; dI,dD dedos; aI,aD palma; kI,kD rodilla; eI,eD codo
const G = PI / 180, eq = (a, o, i) => q1.setFromEuler(EU.set(a[0] * G, (a[1] || 0) * G, (a[2] || 0) * G, 'YXZ')).toArray(o, i);
export const REPOSO = { cad: [0, .96, 0], cu: [0, 0, 0], pe: [-4, 0, 0], ca: [0, 0, 0], pI: [-.11, .078, -.03], pD: [.11, .078, .05], mI: [-.12, -.93, -.12], mD: [.12, -.93, -.12], dI: [0, -1, -.12], dD: [0, -1, -.12], aI: [1, 0, 0], aD: [-1, 0, 0] };
export function clave(k, base = REPOSO, o = pose()) {
  const g = n => k[n] || base[n]; o.set(g('cad'), 0); eq(g('cu'), o, 3); eq(g('pe'), o, 7); eq(g('ca'), o, 11); const cad = g('cad'), cu = g('cu');
  for (const [i, s] of [[0, 'I'], [1, 'D']]) { const p = g('p' + s), f = C.pie[i], m = C.man[i], sg = i ? 1 : -1; o.set([p[0], p[1], p[2]], f); eq([p[3] || 0, p[4] ?? -sg * 8, 0], o, f + 3); const r = k['k' + s], mx = (p[0] + cad[0]) / 2 + sg * .05, my = (p[1] + cad[1]) / 2, mz = (p[2] + cad[2]) / 2; v1.set(sg * .12, .15, -1).applyAxisAngle(ARR, (cu[1] || 0) * G); if (r) v1.set(...r); o.set([mx + v1.x * .3, my + v1.y * .3, mz + v1.z * .3], f + 7); const h = g('m' + s); o.set(h, m); const d = g('d' + s), a = g('a' + s); o.set(d, m + 3); o.set(a, m + 6); const e = k['e' + s] || [sg * .35, -.5, .75]; o.set([h[0] / 2 + e[0] * .5, h[1] / 2 + e[1] * .5, h[2] / 2 + e[2] * .5], m + 9); } return o;
}
/** Acción: claves [{t, ...pose, fac?}] con cadena cinética: cadera primero, luego pecho, manos y cabeza */
export function accion(def) { const K = def.claves.map(k => ({ t: k.t, e: k.e || 's', p: clave(k, { ...REPOSO, ...(def.base || {}) }), k })); return { ...def, K, dur: K[K.length - 1].t }; }
const curva = { s: sua, l: t => t, in: t => t * t, out: t => 1 - (1 - t) * (1 - t), golpe: t => t < 1 ? 1 - Math.pow(1 - t, 3) : 1 };
const RET = [[0, 7, 0], [15, 35, 0], [7, 11, .035], [35, 59, .055], [11, 15, .02]], tmpP = pose();
function claves(A, t, o) { const cad = A.cadena ?? 1; for (const [a, b, r] of RET) { const u = max(0, t - r * cad), K = A.K; let i = 0; while (i < K.length - 2 && K[i + 1].t <= u) i++; const k0 = K[i], k1 = K[min(i + 1, K.length - 1)], w = k1 === k0 ? 1 : (curva[k1.e] || sua)(lim((u - k0.t) / (k1.t - k0.t || 1))); mezcla(k0.p, k1.p, w, tmpP); for (let j = a; j < b; j++) o[j] = tmpP[j]; } return o; }

export class Atleta {
  constructor(escena, persona, mov, { escala = 1 } = {}) {
    this.c = new Cuerpo(escena, 'civil', null, { persona }); this.D = this.c.md; this.H = this.D.cadera; this.m = mov; this.cap = new Salud().capacidades(); this.pos = V(); this.vel = V(); this.yaw = 0; this.T = pose(); this.S = pose(); this.t = Math.random() * 9;
    this.clip = mov.clips.quieto; this.ct = Math.random() * 5; this.busca = 0; this.dv = new Float32Array(N); this.dvv = new Float32Array(N); this.dq = QS.map(() => Q()); this.dqv = 0; this.vi = 12; this.ant = pose(); this.ant2 = pose(); this.dt0 = 1 / 60;
    this.lock = [{ p: V(), w: 0, on: false, y: 0 }, { p: V(), w: 0, on: false, y: 0 }]; this.lean = V(); this.leanV = V(); this.va = V(); this.golpe = V(); this.golpeV = V(); this.acc = null; this.at = 0; this.mano = [null, null]; this.manoW = [0, 0]; this.manoP = [{ p: V(), q: Q() }, { p: V(), q: Q() }]; this.mira = null; this.miraY = 0; this.miraP = 0; this.suelo = () => 0; this.aire = 0; this.flex = [cerrar(.45), cerrar(.45)]; this.estilo = null; this.persona = persona; this.normal = null; this.fijar = true; this.piso = [0, 0]; this.alPisar = null; this.emocion = 'neutra'; this.esfuerzo = 0; this.cabeza = 1; this.agache = 0; this.y0 = null;
  }
  get humano() { return this.c.humano; }
  /** Inercialización: guarda la diferencia entre lo que se ve y lo nuevo, y la apaga sin mezclar dos animaciones */
  inerte(nueva, vi = 12) { const S = this.S, A = this.ant2, d = max(this.dt0, 1 / 120); for (const i of VS) for (let k = i; k < i + 3; k++) { this.dv[k] = S[k] - nueva[k]; this.dvv[k] = lim((S[k] - A[k]) / d, -6, 6) * .5; } QS.forEach((i, j) => this.dq[j].fromArray(S, i).multiply(q1.fromArray(nueva, i).invert())); this.vi = vi; }
  hacer(A, { vi = 14, desde = 0, vel = 1 } = {}) { this.acc = A; this.at = desde; this.av = vel; this.aw = 1; claves(A, desde, this.T); this.inerte(this.T, vi); this.lock[0].on = this.lock[1].on = false; return A; }
  parar(vi = 10) { if (!this.acc) return; this.acc = null; this._loco(0, hypot(this.vel.x, this.vel.z), true); this.inerte(this.T, vi); }
  _loco(dt, v, forzar) {
    if (this.clipFijo && v < .15 && !forzar) { const f = this.m.clips[this.clipFijo]; if (this.clip !== f) { this.clip = f; this.ct = 0; muestra(f, 0, this.T); this.inerte(this.T, 6); } else { this.ct += dt; muestra(f, this.ct, this.T); } return; }
    const c = this.clip, rel = v / (this.H / .94); this.busca -= dt; const paso = c.v ? lim(rel / c.v, .55, 1.35) : 1; this.ct += dt * paso;
    if (forzar || this.busca <= 0) { // búsqueda del cuadro que mejor sigue la postura y la velocidad pedida
      this.busca = .13; const i0 = c.bucle ? Math.floor(((this.ct * c.fps) % (c.n - 1) + c.n - 1) % (c.n - 1)) : 0, q = rasgos(c, i0); q[12] = rel * .55; let m = null, mc = 1e9; const quieto = rel < .25;
      for (const e of this.m.db) { if (quieto !== (e.c.nombre === 'quieto')) continue; if (this.estilo && !quieto && !this.estilo.includes(e.c.nombre)) continue; let s = 0; for (let k = 0; k < 13; k++) { const d = e.f[k] - q[k]; s += d * d * (k === 12 ? 9 : 1); } if (e.c === c) s *= .55; if (s < mc) { mc = s; m = e; } }
      if (m && (m.c !== c || (forzar && !quieto))) { this.clip = m.c; this.ct = m.i / m.c.fps; muestra(this.clip, this.ct, this.T); if (!forzar) this.inerte(this.T, 9); return this._zanca(rel); }
    }
    muestra(this.clip, this.ct, this.T); this._zanca(rel);
  }
  _zanca(rel) { // stride warping: la zancada se estira o acorta para casar con la velocidad real
    const c = this.clip; if (!c.v) return; const paso = lim(rel / c.v, .55, 1.35), k = lim(rel / (c.v * paso), .35, 1.45), T = this.T; for (const f of C.pie) { T[f + 2] = T[0 + 2] + (T[f + 2] - T[2]) * k; T[f + 9] = T[2] + (T[f + 9] - T[2]) * k; } T[1] -= max(0, k - 1) * .06;
    const d = this.vel, L = hypot(d.x, d.z); if (L > .3) { const a = ang(Math.atan2(-d.x, -d.z) - this.yaw), at = abs(a) > PI / 2 ? ang(a + PI) : a, sg = abs(a) > PI / 2 ? -1 : 1; if (abs(at) > .04 || sg < 0) for (const f of C.pie) for (const o of [0, 7]) { const x = T[f + o] - T[0], z = (T[f + o + 2] - T[2]) * sg; if (o === 0) { T[f] = T[0] + x * cos(at) * mez(1, .8, abs(sin(at))) + z * sin(at); T[f + 2] = T[2] + z * cos(at) - x * sin(at) * .4; } } }
  }
  paso(dt, { emocion, cam } = {}) {
    if (this.c.trapo) { this.c.posar({}, dt); this._cara(dt, cam); return; } dt = max(1e-4, dt); this.t += dt; const T = this.T, D = this.D, H = this.H, v = hypot(this.vel.x, this.vel.z);
    if (this.acc) { this.at += dt * (this.av || 1); const A = this.acc; if (this.at >= A.dur && !A.mantiene) { if (A.bucle) this.at %= A.dur; else { const f = A.alFin; this.acc = null; this._loco(0, v, true); this.inerte(T, A.sale || 9); f?.(this); } } if (this.acc) claves(this.acc, this.at, T); } else this._loco(dt, v);
    if (this.agache > .01 && !this.acc) { const k = this.agache; T[1] -= .26 * k; q1.setFromEuler(EU.set(-.42 * k, 0, 0)); q2.fromArray(T, 7).multiply(q1).toArray(T, 7); T[2] += .08 * k; }
    // la diferencia guardada se apaga con un resorte crítico
    const S = this.S, y = this.vi, e = exp(-y * dt); this.ant2.set(this.ant); for (const i of VS) for (let k = i; k < i + 3; k++) { const x = this.dv[k], u = this.dvv[k], j = u + y * x; this.dv[k] = (x + j * dt) * e; this.dvv[k] = (u - j * y * dt) * e; S[k] = T[k] + this.dv[k]; } QS.forEach((i, j) => { this.dq[j].slerp(q3.identity(), 1 - exp(-y * .8 * dt)); q1.copy(this.dq[j]).multiply(q2.fromArray(T, i)).toArray(S, i); }); this.ant.set(S); this.dt0 = dt;
    // inclinación aditiva según la aceleración, y golpe recibido como resorte
    const sn = sin(this.yaw), cs = cos(this.yaw), ax = (this.vel.x - this.va.x) / dt, az = (this.vel.z - this.va.z) / dt; this.va.copy(this.vel); const af = lim(-ax * sn - az * cs, -14, 14), al = lim(ax * cs - az * sn, -14, 14), k = 70, am = 12; if (this.acc?.aire || this.aire) this.leanV.multiplyScalar(.9);
    this.leanV.x += ((-af * .012 - this.lean.x) * k - this.leanV.x * am) * dt; this.leanV.z += ((-al * .016 - (this.giro || 0) * v * .02 - this.lean.z) * k - this.leanV.z * am) * dt; this.lean.addScaledVector(this.leanV, dt); this.golpeV.addScaledVector(this.golpe, -140 * dt).multiplyScalar(exp(-13 * dt)); this.golpe.addScaledVector(this.golpeV, dt);
    this._resolver(dt, v); this._cara(dt, cam, emocion);
  }
  _resolver(dt, v) {
    const c = this.c, P = c.P, R = c.R, D = this.D, S = this.S, H = this.H, Y = q3.setFromAxisAngle(ARR, this.yaw).clone(), W = (x, y, z) => V(x * H, y * H, z * H).applyQuaternion(Y).add(this.pos), Lq = Q().setFromEuler(EU.set(lim(this.lean.x, -.4, .4), 0, lim(this.lean.z, -.4, .4)));
    this.pos0 = this.pos0 || V(); const pies = [0, 1].map(i => { const f = C.pie[i], p = W(S[f], S[f + 1] - this.m.tob, S[f + 2]); p.y += D.tob; const q = Y.clone().multiply(q1.fromArray(S, f + 3)), L = this.lock[i], bajo = S[f + 1] - this.m.tob < .035 && !this.aire && this.fijar && !this.acc?.libre;
      const su = this.aire || this.acc?.libre ? null : this.suelo(p.x, p.z, this.pos.y); let h = 0; if (su != null && abs(su - this.pos.y) < .5) h = su - this.pos.y; this.piso[i] = mez(this.piso[i], h, 1 - exp(-20 * dt)); p.y += this.piso[i];
      // foot locking: el pie apoyado no patina; se suelta con un retorno corto
      if (bajo && !L.on) { L.on = true; L.p.copy(p); if (L.o && PISO.on) { L.p.x += L.o.x; L.p.z += L.o.z; } L.w = 1; L.b = PISO.on && su != null ? asienta(L.p, Math.atan2(-v1.set(0, 0, -1).applyQuaternion(q).x, -v1.z), (x, z) => { const g = this.suelo(x, z, this.pos.y); return abs(g - this.pos.y) < .5 ? g : this.pos.y; }, D.suela) : null; L.m = L.b ? hypot(L.b[0], L.b[1]) : 0; if (v > .5) this.alPisar?.(p, i, v); } const d = hypot(L.p.x - p.x, L.p.z - p.z); if (L.on && (!bajo || d > .16 * (v < .3 ? 2 : 1) + (L.m || 0))) L.on = false; if (L.on && L.b) { const k = 1 - exp(-22 * dt), dx = L.b[0] * k, dz = L.b[1] * k; L.p.x += dx; L.p.z += dz; L.b[0] -= dx; L.b[1] -= dz; } if (L.on) { L.o = L.o || V(); L.o.set(L.p.x - p.x, 0, L.p.z - p.z); } else if (L.o) L.o.multiplyScalar(exp(-14 * dt)); if (L.o) { p.x += L.o.x; p.z += L.o.z; }
      // Foot IK: el trazo al suelo bajo talón y punta inclina el pie, y la suela queda justo en contacto: ni flota ni se hunde
      if (PISO.on && !this.aire && !this.acc?.libre && su != null) { const alt = (x, z) => { const g = this.suelo(x, z, this.pos.y); return abs(g - this.pos.y) < .5 ? g : this.pos.y; }, fr = v1.set(0, 0, -1).applyQuaternion(q), fl = hypot(fr.x, fr.z) || 1, ux = fr.x / fl, uz = fr.z / fl, r = lim(Math.atan2(alt(p.x + ux * .12, p.z + uz * .12) - alt(p.x - ux * .055, p.z - uz * .055), .175), -.45, .45); L.r = mez(L.r || 0, r, 1 - exp(-16 * dt)); if (abs(L.r) > .001) { q1.setFromAxisAngle(v1.set(-uz, 0, ux), L.r); q.premultiply(q1); } const c = contacto(p, q, D.tob, alt, D.suela); L.c = c; if (c > 0) p.y += c; else if (L.on) p.y += c; }
      if (this.normal && !this.aire) { q1.setFromUnitVectors(ARR, this.normal); q.premultiply(q1); } return { p, q, f, on: L.on }; }); this.pies = pies;
    const cad = P[0].copy(W(S[0], S[1], S[2])); cad.y += PISO.on ? min(this.piso[0], this.piso[1]) : min(0, this.piso[0], this.piso[1]) * .9; const qc = R[0].copy(Y).multiply(q1.copy(Lq).slerp(q2.identity(), .55)).multiply(q2.fromArray(S, 3));
    for (let i = 0; i < 2; i++) { v1.copy(D.mus[i]).applyQuaternion(qc); const q = pies[i].p, hx = hypot(q.x - cad.x - v1.x, q.z - cad.z - v1.z), lar = (D.P1 + D.P2) * .997; if (hx < lar && !this.aire) cad.y = min(cad.y, q.y - v1.y + Math.sqrt(lar * lar - hx * hx)); }
    const qp = R[2].copy(Y).multiply(Lq).multiply(q1.fromArray(S, 7)); if (this.golpe.lengthSq() > 1e-6) { v1.set(this.golpe.z, 0, -this.golpe.x); const l = v1.length(); q1.setFromAxisAngle(v1.normalize(), min(.9, l)); qp.premultiply(q1); }
    if (this.giroPecho) qp.premultiply(q1.setFromAxisAngle(ARR, this.giroPecho)); R[1].copy(qc).slerp(qp, .5); P[1].copy(D.abd).applyQuaternion(qc).add(cad); P[2].copy(D.pec).applyQuaternion(R[1]).add(P[1]); P[2].y += sin(this.t * (1.5 + this.esfuerzo * 3)) * (.003 + .006 * this.esfuerzo); P[3].copy(D.cab).applyQuaternion(qp).add(P[2]);
    const qh = R[3].copy(Y).multiply(q1.fromArray(S, 11)); if (this.mira) { v1.subVectors(this.mira, P[3]); const y = ang(Math.atan2(-v1.x, -v1.z) - this.yaw), pt = Math.atan2(v1.y - .1, hypot(v1.x, v1.z)), ok = abs(y) < 1.9 ? 1 : 0; this.miraY = mez(this.miraY, lim(y, -1.15, 1.15) * ok, 1 - exp(-7 * dt)); this.miraP = mez(this.miraP, lim(pt, -.6, .6) * ok, 1 - exp(-7 * dt)); q2.setFromEuler(EU.set(this.miraP, this.yaw + this.miraY, 0, 'YXZ')); qh.slerp(q2, .85 * ok); } else { this.miraY *= .95; this.miraP *= .95; }
    c.ojo.set(0, .125, -.085).applyQuaternion(qh).add(P[3]);
    for (let i = 0; i < 2; i++) { const h = 10 + i * 3, { p, q, f } = pies[i], a = P[h].copy(D.mus[i]).applyQuaternion(qc).add(cad), k = W(S[f + 7], S[f + 8], S[f + 9]), polo = V().addVectors(a, p).multiplyScalar(-.5).add(k); if (polo.lengthSq() < 1e-4) polo.copy(FRENTE).applyQuaternion(qc); v1.copy(FRENTE).applyQuaternion(qc); polo.normalize().addScaledVector(v1, .55); ik(a, p, D.P1, D.P2, polo, P[h + 1]); P[h + 2].copy(p); pierna(a, P[h + 1], p, polo, R[h], R[h + 1]); R[h + 2].copy(q); }
    const LB = D.L1 + D.L2, ref = this.acc && !this.acc.pecho ? Y : Q().copy(Y); for (let i = 0; i < 2; i++) {
      const h = 4 + i * 3, m = C.man[i], sg = i ? 1 : -1, ho = P[h].set(D.hom[i].x, D.hom[i].y - .03, D.hom[i].z).applyQuaternion(qp).add(P[2]), w = V(S[m], S[m + 1], S[m + 2]).multiplyScalar(LB).applyQuaternion(ref).add(ho), d = V(S[m + 3], S[m + 4], S[m + 5]).applyQuaternion(ref).normalize(), pa = V(S[m + 6], S[m + 7], S[m + 8]).applyQuaternion(ref), q = Q(); pa.addScaledVector(d, -pa.dot(d)).normalize(); orientar(X[i], ABAJO, d, pa, q);
      const ob = this.mano[i]; this.manoW[i] = lim(this.manoW[i] + (ob ? 1 : -1) * dt * (ob?.vel || 7)); if (ob) { this.manoP[i].p.copy(ob.p); if (ob.d) { const dd = ob.d.clone().normalize(), pp = ob.n.clone(); pp.addScaledVector(dd, -pp.dot(dd)).normalize(); orientar(X[i], ABAJO, dd, pp, this.manoP[i].q); } else this.manoP[i].q.copy(q); } if (this.manoW[i] > 0) { const k = sua(this.manoW[i]); w.lerp(this.manoP[i].p, k); q.slerp(this.manoP[i].q, k); }
      v1.subVectors(w, ho); const l = v1.length(), fa = l - LB * .985; if (fa > 0) { ho.addScaledVector(v1, min(.07, fa) / l); v1.subVectors(w, ho); const l2 = v1.length(); if (l2 > LB * .99) w.copy(ho).addScaledVector(v1, LB * .99 / l2); }
      const cod = V(S[m + 9], S[m + 10], S[m + 11]).multiplyScalar(LB).applyQuaternion(ref).add(ho), polo = V().addVectors(ho, w).multiplyScalar(-.5).add(cod); if (polo.lengthSq() < 4e-4) polo.set(sg * .3, -.4, 1).applyQuaternion(qp); polo.normalize(); ik(ho, w, D.L1, D.L2, polo, P[h + 1]); if (ANATOMIA.value) { omoplato(ho, P[h + 1], qp, sg, D.brazo); ik(ho, w, D.L1, D.L2, polo, P[h + 1]); } P[h + 2].copy(w); R[h + 2].copy(q); c.pulso = 1 - exp(-20 * dt); c.brazo(i, polo); c.dedos(i, this.flex[i]);
    }
    c.articulaciones(); if (c.volver > 0) { c.volver = max(0, c.volver - dt / 1.1); const w = sua(c.volver); for (let i = 0; i < 46; i++) { P[i].lerp(c.vP[i], w); R[i].slerp(c.vR[i], w); } } c.vel.copy(this.vel); c.escribir();
  }
  puno(i, a) { this.flex[i] = cerrar(a); }
  golpear(dir, f) { this.golpeV.addScaledVector(dir, f * 9); }
  caer(empuje, mundo) { this.c.vel.copy(this.vel); this.c.caer(empuje, mundo); }
  levantar() { const c = this.c; if (!c.trapo) return; const x = c.trapo.x; this.pos.x = (x.caI.x + x.caD.x) / 2; this.pos.z = (x.caI.z + x.caD.z) / 2; c.levantarse(); this.acc = null; this.vel.set(0, 0, 0); this._loco(0, 0, true); this.dv.fill(0); this.dvv.fill(0); this.dq.forEach(q => q.identity()); this.lock.forEach(l => { l.on = false; l.o = null; }); }
  _cara(dt, cam, emo) { const c = this.c, h = c.humano; if (!h || !cam) return; c.detalle(cam); h.paso({ p: c.P[3], q: c.R[3], cam: cam.position, foco: this.mira, dolor: c.trapo ? .6 : 0, esfuerzo: this.esfuerzo, fatiga: 0, emocion: emo || this.emocion, fuerza: 1, luz: .8 }, dt); }
  visible(v) { this.c.visible(v); }
}
