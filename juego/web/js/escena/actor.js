// Un actor es cualquier persona del mundo. El jugador y los NPC comparten cuerpo, salud, movimiento y reglas.
import * as THREE from 'three';
import { lim, mez, acercar, angulo } from './base.js';
import { Salud } from '../nucleo/salud.js';
import { rol } from '../nucleo/mision.js';
import { hayRostro } from './rostro.js';
import { SOL } from './ambiente.js';
import { Cuerpo, REGION_SEG } from './cuerpo.js';
import { Arma, CADENCIA } from './arma.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const CARGADOR = 30;

export class Actor {
  constructor(j, { equipo, rolId = 'apoyo', x, z, yaw = 0, nombre, propio = false }) {
    this.j = j; this.equipo = equipo; this.rolId = rolId; this.rol = rol(rolId); this.nombre = nombre; this.propio = propio; this.pos = V(x, j.mundo.suelo(x, z), z); this.vel = V(); this.yaw = yaw; this.pitch = 0; this.salud = new Salud(this.rol); this.cap = this.salud.capacidades();
    this.cuerpo = new Cuerpo(j.escena, equipo, j.T, { propio, rostro: hayRostro() && equipo === 'alfa' && !propio ? nombre : null }); this.cuerpo.yaw = yaw; this.arma = new Arma(j.escena, j.T, equipo); this.cargador = CARGADOR; this.reserva = Math.round(90 * this.rol.reserva); this.botiquines = this.rol.botiquines; this.agachado = false; this.apunta = false; this.corriendo = false; this.gatillo = 0; this.espera = 0; this.accion = null; this.dispersion = 0; this.marcado = 0; this.ultimoDano = -99; this.dt = 0.016;
    this.cuerpo.alPisar = (p, i, v) => { const s = j.mundo.superficie(p.x, p.z), f = lim(v / 4, 0.15, 1.2) * (this.agachado ? 0.4 : 1) * this.rol.sigilo, coj = i ? this.cap.cojeraD : this.cap.cojeraI; j.audio.suena('paso', p, [s, f * (1 - 0.45 * coj)]); if (v > 1.2) j.ruido(p, (this.corriendo ? 16 : 8) * f, equipo); if (s === 'agua') { j.ambiente.onda(p.x, p.z, 0.35 + 0.3 * f); j.efectos.nube(p, 5, { c: [0.85, 0.9, 0.9], a: 0.5, v: 1.2 * f, d: 0.5, s: 0.05, g: 7 }); } else if ((s === 'arena' || s === 'tierra') && v > 3) j.efectos.nube(p, 2, { c: [0.6, 0.52, 0.4], a: 0.22, v: 0.4, d: 0.8, s: 0.2, g: 0 }); };
  }
  get activo() { return this.salud.activo; }
  get vitalidad() { const r = this.salud.r; return Math.min(1, (Math.min(r.cabeza, r.torso) * 0.75 + (r.piernaI + r.piernaD + r.brazoI + r.brazoD) * 0.0625) / 100); }
  get pecho() { return this.cuerpo.J.cue; }
  mirada(dp = 0, dy = 0) { return V(0, 0, -1).applyEuler(new THREE.Euler(this.pitch + dp, this.yaw + dy, 0, 'YXZ')); }

  // dir: dirección en el mundo con magnitud 0..1
  mover(dir, correr, dt) {
    const c = this.cap, prof = Math.max(0, -this.j.mundo.suelo(this.pos.x, this.pos.z)); const quiere = correr && c.puedeCorrer && !this.agachado && !this.accion && !this.traslada && dir.lengthSq() > 0.6 && dir.dot(this.mirada()) > 0.35; this.corriendo = quiere;
    let v = (quiere ? 4.9 : this.agachado ? 1.35 : 2.35) * c.velocidad * this.rol.velocidad * (this.apunta ? 0.62 : 1) * (1 - 0.6 * lim(prof / 1.1)); if (this.traslada) v *= 0.5 * this.rol.cargar; if (this.accion && this.accion.tipo !== 'recargar') v *= this.accion.tipo === 'curar' ? 0.4 : 0;
    const m = V(dir.x, 0, dir.z).multiplyScalar(v); if (m.lengthSq() > v * v) m.setLength(v); this.vel.lerp(m, 1 - Math.exp(-(6 + 4 * c.equilibrio) * dt));
    if (c.equilibrio < 0.6 && this.vel.lengthSq() > 1) { const t = this.j.t; this.vel.x += Math.sin(t * 1.7 + this.pos.z) * (0.6 - c.equilibrio) * 0.12; this.vel.z += Math.cos(t * 1.3 + this.pos.x) * (0.6 - c.equilibrio) * 0.12; }
    const p = this.pos, x = p.x, z = p.z; p.x += this.vel.x * dt; p.z += this.vel.z * dt; this.j.mundo.chocar(p, 0.28, this.agachado ? 1.2 : 1.75, Math.hypot(this.vel.x, this.vel.z) * 1.4); if (this.j.mundo.suelo(p.x, p.z) < -1.15) { p.x = x; p.z = z; }
    p.y = acercar(p.y, this.j.mundo.suelo(p.x, p.z), 16, dt); if (dt > 0) { const r = Math.hypot(p.x - x, p.z - z) / dt, w = Math.hypot(this.vel.x, this.vel.z); if (r < w * 0.8) this.vel.multiplyScalar(Math.max(0.05, r / (w || 1))); }
    this.salud.paso(dt, quiere ? 1 : this.traslada && w2(this.vel) > 0.1 ? 0.7 : 0);
  }
  disparar() {
    if (this.espera > 0 || this.accion || this.traslada || !this.activo || this.corriendo || this.cap.manosUtiles === 0) return false; if (this.cargador <= 0) { this.espera = 0.3; this.j.audio.suena('vacio', this.propio ? null : this.cuerpo.ojo); return false; }
    this.cargador--; this.espera = CADENCIA; const c = this.cap, v = Math.hypot(this.vel.x, this.vel.z), base = (this.apunta ? 0.0025 : 0.017) + 0.008 * Math.min(1, v / 3) + 0.03 * c.temblor * (this.apunta ? 0.45 : 1) + this.dispersion * 0.02 + (c.manosUtiles < 2 ? 0.015 : 0), s = base * this.rol.dispersion * (this.agachado ? 0.7 : 1) * (this.error || 1), a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * s; this.dispersion = Math.min(1, this.dispersion + 0.16);
    const d = this.mirada(Math.sin(a) * r, Math.cos(a) * r), ret = 1 + 1.3 * Math.max(c.brazoI, c.brazoD) + (c.manosUtiles < 2 ? 0.8 : 0); this.arma.disparar(); if (this.propio) { this.pitch += 0.0065 * ret * (this.agachado ? 0.7 : 1); this.yaw += (Math.random() - 0.45) * 0.005 * ret; } this.j.disparo(this, this.cuerpo.ojo.clone(), d); return true;
  }
  empezar(tipo, dur, obj = null, meta = null, fin = null) { if (this.accion || !this.activo) return false; this.accion = { tipo, t: 0, dur, obj, meta, fin }; return true; }
  recargar() { if (this.cargador >= CARGADOR || this.reserva <= 0 || this.traslada || this.cap.manosUtiles === 0) return false; const d = 2.1 / this.cap.manejo; if (!this.empezar('recargar', d, null, null, () => { const n = Math.min(CARGADOR - this.cargador, this.reserva); this.cargador += n; this.reserva -= n; })) return false; this.j.audio.suena('recarga', this.propio ? null : this.cuerpo.ojo, d); return true; }
  curarse() { if (this.botiquines <= 0 || !this.cap.puedeInteractuar || !this.salud.curable) return false; return this.empezar('curar', 2.6 / this.cap.manejo, null, this.pecho, () => { this.botiquines--; this.salud.usarBotiquin(); this.j.audio.suena('tela', this.cuerpo.ojo); }); }
  // Levantar a un compañero caído
  asistir(o) { if (!o.salud.caido || o.salud.fuera || !this.cap.puedeInteractuar) return false; const kit = this.botiquines > 0; return this.empezar('asistir', 3.8 / this.rol.asistir / (0.5 + 0.5 * this.cap.manejo), o, o.cuerpo.J.cue, () => { if (!o.salud.levantar(kit)) return; if (kit) this.botiquines--; o.levantarse(); this.j.alAsistir(this, o); }); }
  cancelar() { this.accion = null; }
  soltar() { if (this.traslada) { if (this.traslada.cuerpo.trapo) this.traslada.cuerpo.trapo.arrastre = null; this.traslada.por = null; this.traslada = null; } }
  trasladar(o) { if (this.traslada) return this.soltar(); if (!o?.salud.caido || o.por || !this.cap.puedeTrasladar || this.accion) return; this.traslada = o; o.por = this; o.cuerpo.trapo.arrastre = V(); }
  recibir(region, cant, dir, de) {
    if (this.salud.fuera || this.intocable) return; const antes = this.activo, e0 = this.salud.estado; this.salud.recibir(region, cant); this.cap = this.salud.capacidades(); this.ultimoDano = this.j.t; this.agresor = de; this.cuerpo.impacto(dir, 0.8); if (this.accion && region.startsWith('mano')) this.cancelar(); this.j.audio.suena('golpe', this.propio ? null : this.pecho); if (antes) this.j.audio.suena('quejido', this.propio ? null : this.cuerpo.ojo);
    if (antes && !this.activo) { this.soltar(); this.accion = null; this.gatillo = 0; this.cuerpo.caer(dir.clone().multiplyScalar(1.1), this.j.mundo); this.cuerpo.vivo = !this.salud.fuera; this.j.alCaer(this, de); } else if (e0 !== this.salud.estado || !antes) this.cuerpo.vivo = !this.salud.fuera;
  }
  levantarse() { this.pos.set(this.cuerpo.P[0].x, 0, this.cuerpo.P[0].z); this.j.mundo.chocar(this.pos, 0.28, 1.7); this.pos.y = this.j.mundo.suelo(this.pos.x, this.pos.z); if (this.por) this.por.soltar(); this.cuerpo.levantarse(); this.cap = this.salud.capacidades(); this.vel.set(0, 0, 0); this.cuerpo.vel.set(0, 0, 0); }
  // Devuelve { t, region } si el rayo toca el cuerpo
  tocar(o, d, max) { const p = this.pecho, k = lim((p.x - o.x) * d.x + (p.y - o.y) * d.y + (p.z - o.z) * d.z, 0, max); if ((o.x + d.x * k - p.x) ** 2 + (o.y + d.y * k - p.y) ** 2 + (o.z + d.z * k - p.z) ** 2 > 1.9) return null; let m = null; for (const [r, a, b, rad] of REGION_SEG) { const t = rayoCapsula(o, d, this.cuerpo.J[a], this.cuerpo.J[b], rad); if (t != null && t < max && (!m || t < m.t)) m = { t, region: r }; } return m; }
  paso(dt) {
    this.dt = dt; this.espera -= dt; this.dispersion = Math.max(0, this.dispersion - dt * 2.4); this.marcado = Math.max(0, this.marcado - dt); this.gatillo = Math.max(0, this.gatillo - dt); const s = this.salud;
    if (!this.activo) { const quien = this.j.actores.find((a) => a.accion?.tipo === 'asistir' && a.accion.obj === this); if (!s.fuera) { s.paso(dt, 0, !!quien || !!this.intocable); if (s.fuera) { this.cuerpo.vivo = false; this.j.alMorir(this); } } if (this.por) { const y = this.por; if (this.cuerpo.trapo?.arrastre) this.cuerpo.trapo.arrastre.copy(y.pos).addScaledVector(V(-Math.sin(y.yaw), 0, -Math.cos(y.yaw)), 0.62).setY(y.pos.y + 0.62); } this.pos.copy(this.cuerpo.P[0]).setY(this.j.mundo.suelo(this.cuerpo.P[0].x, this.cuerpo.P[0].z)); }
    this.cap = s.capacidades(); const a = this.accion; if (a) { if (a.tipo === 'asistir' && (!a.obj.salud.caido || a.obj.salud.fuera)) this.accion = null; else { a.t += dt; if (a.tipo !== 'recargar' && a.tipo !== 'curar') this.agachado = this.agachado || a.tipo === 'asistir'; if (a.t >= a.dur) { this.accion = null; a.fin?.(); if (a.tipo === 'asistir') this.agachado = false; } } }
    this.muroCerca = 0; if (this.activo && !this.agacheMuro) { const h = this.j.mundo.rayo(this.cuerpo.ojo, this.mirada(), 0.75, { sinVidrio: true }); if (h) this.muroCerca = lim((0.75 - h.t) / 0.45); }
  }
  posar(dt) {
    this.cuerpo.posar({ pos: this.pos, yaw: this.yaw, pitch: this.pitch, vel: this.vel, agachado: this.agachado, cap: this.cap, armado: 1, suelo: (x, z) => this.j.mundo.suelo(x, z), agarre: (c) => this.arma.colocar(c, this, dt) }, dt);
    this.cuerpo.detalle(this.j.cam); this.cuerpo.rostro?.paso(this.gesto(), dt);
    if (this.cuerpo.trapo) { const g = this.arma.g; if (!this.cayoArma) { this.cayoArma = true; this.va = V(0, 0.5, 0); } this.arma.fogon.visible = false; const s = this.j.mundo.suelo(g.position.x, g.position.z) + 0.03; if (g.position.y > s) { this.va.y -= 9.8 * dt; g.position.addScaledVector(this.va, dt); if (g.position.y < s) { g.position.y = s; g.rotation.set(0, g.rotation.y, Math.PI / 2); } } } else this.cayoArma = false;
  }
  // Lo que expresa la cara según el estado real del personaje
  gesto() { const c = this.cuerpo, m = this.cerebro?.memoria, J = this.j.jugador, cam = this.j.cam.position, s = this.salud; let foco = null; if (m && m.t < 2 && m.quien) foco = m.quien.pecho; else if (J && J !== this && d2(J.pos, this.pos) < 5) foco = J.cuerpo.ojo; return { p: c.P[3], q: c.R[3], cam, foco, dolor: Math.max(c.dolorT, 0.55 * this.cap.dolor, s.caido ? 0.5 : 0), esfuerzo: Math.max(s.fatiga || 0, this.corriendo ? 0.5 : 0), caido: s.caido && !s.fuera, fuera: s.fuera, alerta: !!(m && m.t < 5), alSol: (p) => this.j.mundo.visible(p, V().copy(p).addScaledVector(SOL, 60)) }; }
  quitar() { this.cuerpo.rostro?.quitar(); this.cuerpo.mallas.forEach((m) => m.removeFromParent()); this.cuerpo.esq.dispose(); this.arma.g.removeFromParent(); }
}
const w2 = (v) => v.x * v.x + v.z * v.z;
export function rayoCapsula(o, d, a, b, r) { const bx = b.x - a.x, by = b.y - a.y, bz = b.z - a.z, ox = o.x - a.x, oy = o.y - a.y, oz = o.z - a.z, bb = bx * bx + by * by + bz * bz, bd = bx * d.x + by * d.y + bz * d.z, bo = bx * ox + by * oy + bz * oz, od = d.x * ox + d.y * oy + d.z * oz, oo = ox * ox + oy * oy + oz * oz, A = bb - bd * bd, B = bb * od - bo * bd, C = bb * oo - bo * bo - r * r * bb, h = B * B - A * C; if (h >= 0 && A > 1e-9) { const t = (-B - Math.sqrt(h)) / A, y = bo + t * bd; if (y > 0 && y < bb) return t > 0 ? t : null; } const e = (cx, cy, cz) => { const x = o.x - cx, y = o.y - cy, z = o.z - cz, q = d.x * x + d.y * y + d.z * z, w = x * x + y * y + z * z - r * r, k = q * q - w; if (k < 0) return null; const t = -q - Math.sqrt(k); return t > 0 ? t : null; }; const p = e(a.x, a.y, a.z), q = e(b.x, b.y, b.z); return p == null ? q : q == null ? p : Math.min(p, q); }
