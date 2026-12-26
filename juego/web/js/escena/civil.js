// Vecinos de la costa: personas sin equipo de combate. Tienen rutina, miran, hablan, se protegen de la lluvia y huyen del ruido.
// No cuentan para la misión ni pueden recibir daño: los disparos se detienen y se avisa al jugador.
import * as THREE from 'three';
import { U, lim, angulo, acercar } from './base.js';
import { Salud } from '../nucleo/salud.js';
import { SOL } from './ambiente.js';
import { Cuerpo, REGION_SEG } from './cuerpo.js';
import { PERSONA, listo } from './humano.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// Cada vecino: dónde pasa el día, dónde se refugia y qué comenta
export const VECINOS = [
  { nombre: 'Bruno', zona: [[-20, 16], [-15.5, 18.5], [-18, 12.5]], refugio: [-27, -3], frases: ['Mira la marea: en media hora no habrá playa.', 'Si van al norte, no pisen la zanja.'], susto: 'Yo me quito de en medio.' },
  { nombre: 'Noa', zona: [[4, 11], [7.5, 9], [1.5, 13]], refugio: [4, 0.5], frases: ['Llevo toda la mañana esperando esta luz.', 'Oí un generador detrás de la estación.'], susto: '¡Adentro, rápido!' },
  { nombre: 'Anselmo', zona: [[-8, 7.5], [-6, 9.5]], refugio: [-6.4, -2.2], frases: ['Ese viento trae agua, se lo digo yo.', 'Con cuidado, que el muelle resbala.'], susto: 'Otra vez no…' },
  { nombre: 'Edna', zona: [[-24, 5], [-21, 7]], refugio: [-27.5, -2.5], frases: ['Tranquilo, conozco un camino por detrás.', 'No me gusta cómo suena eso.'], susto: 'Todos a casa, ya.' },
];
export class Civil {
  constructor(j, d) {
    this.j = j; this.d = d; this.nombre = d.nombre; this.equipo = 'civil'; this.salud = new Salud(); this.cap = this.salud.capacidades(); const [x, z] = this.sitio(...d.zona[0]); this.pos = V(x, j.mundo.suelo(x, z), z); this.vel = V(); this.yaw = Math.random() * 6; this.pitch = 0; this.activo = true;
    this.cuerpo = new Cuerpo(j.escena, 'civil', j.T, { persona: PERSONA[d.nombre] }); this.cuerpo.yaw = this.yaw; this.modo = 'estar'; this.espera = 2 + Math.random() * 6; this.k = 0; this.miedo = 0; this.dijo = -20; this.ruta = null; this.fatiga = 0;
  }
  sitio(x, z) { const R = this.j.mundo.rejilla; for (let r = 0; r < 5; r += 0.4) for (let i = 0; i < 10; i++) { const a = i * 0.628, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; if (R.libre(X, Z) && this.j.mundo.suelo(X, Z) > 0.05) return [X, Z]; } return [x, z]; }
  oir(p, radio) { if (d2(p, this.pos) > radio * 0.9 || radio < 20) return; const nuevo = this.miedo < 0.3; this.miedo = 1; this.t0 = this.j.t; if (nuevo) { this.modo = 'huir'; this.ruta = null; this.decir(this.d.susto); } }
  decir(t) { if (this.j.t - this.dijo < 7) return; this.dijo = this.j.t; const J = this.j.jugador; this.cuerpo.humano?.hablar(t); if (J && d2(J.pos, this.pos) < 9) { this.j.ui.radio(this.nombre, t); this.j.voz?.(t, this.cuerpo.humano?.d.c.estilo.voz); } }
  ir(x, z) { if (this.ruta) return; if (this.j.cupoRutas <= 0) return; this.j.cupoRutas--; const [X, Z] = this.sitio(x, z), r = this.j.mundo.rejilla.buscar(this.pos.x, this.pos.z, X, Z); this.ruta = r ? { r, i: 1 } : null; if (!r) this.modo = 'estar'; }
  paso(dt) {
    const j = this.j, J = j.jugador, c = j.ambiente.clima, est = this.cuerpo.porte, dJ = J && j.modo !== 'menu' ? d2(J.pos, this.pos) : 99; this.miedo = Math.max(0, this.miedo - dt / 25); const lluvia = c.lluvia > 0.35, dentro = j.mundo.casaEn(this.pos.x, this.pos.z) >= 0;
    if (this.modo !== 'huir' && lluvia && !dentro && this.modo !== 'guarecer') { this.modo = 'guarecer'; this.ruta = null; }
    let v = 0, ty = null; this.cerca = dJ < 3.2 && this.miedo < 0.3;
    if (this.modo === 'huir' || this.modo === 'guarecer') { if (!this.llego) { this.ir(...this.d.refugio); v = this.modo === 'huir' ? 3.4 * est.cadencia : 1.9 * est.cadencia; } }
    else if (this.cerca) { this.ruta = null; ty = Math.atan2(this.pos.x - J.pos.x, this.pos.z - J.pos.z); if (!this.saludo) { this.saludo = true; const F = this.d.frases; this.decir(F[(this.nf = ((this.nf ?? -1) + 1) % F.length)]); } }
    else { if (dJ > 6) this.saludo = false; if (this.modo === 'andar') { this.ir(...this.d.zona[this.k]); v = 1.15 * est.cadencia * this.cuerpo.porte.paso ** 2; } else if ((this.espera -= dt) <= 0) { this.k = (this.k + 1) % this.d.zona.length; this.modo = 'andar'; } }
    // Quien abre, cierra: la deja como estaba al alejarse si no hay nadie en el paso
    const pu = this.puerta; if (pu && !pu.meta) this.puerta = null; else if (pu && Math.hypot(pu.x - this.pos.x, pu.z - this.pos.z) > 1.7 && ![...j.actores, ...j.civiles].some((o) => Math.hypot(pu.x - o.pos.x, pu.z - o.pos.z) < 1.3)) { j.abrirPuerta(pu, this); this.puerta = null; }
    const dir = V(), R = this.ruta; if (R && v) { while (R.i < R.r.length && Math.hypot(R.r[R.i][0] - this.pos.x, R.r[R.i][1] - this.pos.z) < 0.4) R.i++; if (R.i >= R.r.length) { this.ruta = null; if (this.modo === 'andar') { this.modo = 'estar'; this.espera = 6 + Math.random() * 14; } else this.llego = true; } else { dir.set(R.r[R.i][0] - this.pos.x, 0, R.r[R.i][1] - this.pos.z).normalize(); for (const p of j.mundo.puertas) if (!p.meta && Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < 1.5 && (p.x - this.pos.x) * dir.x + (p.z - this.pos.z) * dir.z > -0.2) { j.abrirPuerta(p, this); this.puerta = p; } ty = Math.atan2(-dir.x, -dir.z); } }
    if (this.llego && this.miedo <= 0 && !lluvia) { this.llego = false; this.modo = 'estar'; this.espera = 3; } for (const o of [...j.actores, ...j.civiles]) if (o !== this && o.activo) { const q = d2(o.pos, this.pos); if (q < 0.7 && q > 0.01) dir.add(V(this.pos.x - o.pos.x, 0, this.pos.z - o.pos.z).multiplyScalar((0.7 - q) / q)); }
    this.vel.lerp(dir.clampLength(0, 1).multiplyScalar(v || (dir.lengthSq() > 0.05 ? 0.6 : 0)), 1 - Math.exp(-5 * dt)); this.pos.addScaledVector(this.vel, dt); j.mundo.chocar(this.pos, 0.28, 1.75, 0.4); this.pos.y = acercar(this.pos.y, j.mundo.suelo(this.pos.x, this.pos.z), 14, dt); if (ty !== null) { const g = angulo(ty - this.yaw); if (Math.abs(g) > 0.25 || v) this.yaw = angulo(this.yaw + lim(g, -1, 1) * Math.min(1, dt * 4)); }
    this.corriendo = this.vel.length() > 2.5; this.fatiga = lim(this.fatiga + (this.corriendo ? 0.09 : -0.03) * dt); this.salud.fatiga = this.fatiga; this.agachado = !!this.llego && this.miedo > 0.55; this.cap = this.salud.capacidades(); this.seg = (this.seg || 0) + dt; const at = Math.hypot(this.vel.x, this.vel.z); if (R && v && at < 0.2) { if ((this.atasco = (this.atasco || 0) + dt) > 1.5) { this.ruta = null; this.atasco = 0; } } else this.atasco = 0;
  }
  // Manos en reposo: una sujeta la otra muñeca cuando espera; si anda, balancea
  posar(dt) {
    const c = this.cuerpo, j = this.j, J = j.jugador, h = c.humano, cl = j.ambiente.clima; c.posar({ pos: this.pos, yaw: this.yaw, pitch: 0, vel: this.vel, agachado: this.agachado, cap: this.cap, armado: 0, aire: 0, suelo: (x, z) => j.mundo.suelo(x, z), agarre: null }, dt); c.detalle(j.cam); if (!h) return;
    vida(j, this, h, dt); const emo = this.miedo > 0.3 ? ['miedo', 0.8] : cl.lluvia > 0.5 ? ['preocupacion', 0.5] : this.cerca ? ['confianza', 0.6] : ['neutra', 1]; h.paso({ ...ojos(j, c), foco: this.cerca && J ? J.cuerpo.ojo : null, dolor: 0, esfuerzo: this.corriendo ? 0.6 : this.fatiga, fatiga: this.fatiga * 0.6, resp: c.t * (1.3 + 2 * this.fatiga) / 6.283, emocion: emo[0], fuerza: emo[1], alerta: this.miedo > 0.3 }, dt);
  }
  tocar(o, d, max) { return tocar(this.cuerpo.J, o, d, max); }
  quitar() { this.cuerpo.humano?.quitar(); this.cuerpo.mallas.forEach((m) => m.removeFromParent()); this.cuerpo.esq.dispose(); }
}
// Datos de mirada y luz que comparten combatientes y vecinos
export function ojos(j, c) { const cl = j.ambiente.clima, dentro = j.mundo.casaEn(c.P[3].x, c.P[3].z) >= 0; return { p: c.P[3], q: c.R[3], cam: j.cam.position, luz: lim(1 - 0.8 * cl.noche - 0.35 * cl.lluvia - 0.25 * cl.niebla - (dentro ? 0.45 : 0), 0.05, 1), alSol: (p) => j.mundo.visible(p, V().copy(p).addScaledVector(SOL, 60)) }; }
// Sudor, lluvia, barro y polvo según dónde está y qué hace
export function vida(j, a, h, dt) { const p = a.pos, s = j.mundo.suelo(p.x, p.z), cl = j.ambiente.clima; h.entorno({ lluvia: cl.lluvia, noche: cl.noche, viento: U.uViento.value, dentro: j.mundo.casaEn(p.x, p.z) >= 0, suelo: j.mundo.superficie(p.x, p.z), hondo: Math.max(0, -s), v: Math.hypot(a.vel.x, a.vel.z), agachado: a.agachado, tumbado: !!a.salud.caido, fatiga: a.salud.fatiga, corriendo: a.corriendo, dano: a.vitalidad == null ? 0 : lim((1 - a.vitalidad) * 1.3) }, s, dt); }
function tocar(J, o, d, max) { const p = J.cue; let m = null; const k = lim((p.x - o.x) * d.x + (p.y - o.y) * d.y + (p.z - o.z) * d.z, 0, max); if ((o.x + d.x * k - p.x) ** 2 + (o.y + d.y * k - p.y) ** 2 + (o.z + d.z * k - p.z) ** 2 > 1.9) return null; for (const [, a, b, r] of REGION_SEG) { const A = J[a], B = J[b]; for (let i = 0; i <= 4; i++) { const f = i / 4, x = A.x + (B.x - A.x) * f - o.x, y = A.y + (B.y - A.y) * f - o.y, z = A.z + (B.z - A.z) * f - o.z, t = x * d.x + y * d.y + z * d.z, e = x * x + y * y + z * z - t * t; if (t > 0 && t < max && e < r * r && (!m || t < m.t)) m = { t: t - Math.sqrt(r * r - e) }; } } return m; }
export const hayVecino = (n) => listo(PERSONA[n]);
