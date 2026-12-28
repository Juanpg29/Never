// Cerebro de los personajes: percibir (vista, oído, memoria), puntuar acciones y ejecutarlas con el mismo cuerpo que el jugador.
import * as THREE from 'three';
import { lim, mez, angulo, acercar } from './base.js';
import { decidir } from '../nucleo/decision.js';
import { CARGADOR } from './actor.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const FRASES = { cubrirse: ['¡Me cubro!', 'Bajo fuego'], recargar: ['Recargando'], asistir: ['Voy por ti', 'Aguanta, ya llego'], curarse: ['Me atiendo'], pedirMunicion: ['Sin munición, ¿quién comparte?'], buscar: ['Lo perdí de vista'], investigar: ['Oí algo'], atacar: ['¡Contacto!'] };

export class Cerebro {
  constructor(actor, { puesto = null, habilidad = 1 } = {}) { this.a = actor; this.j = actor.j; this.puesto = puesto; this.hab = habilidad; this.pensar = Math.random() * 0.3; this.alerta = 0; this.memoria = { t: 99, p: V(), quien: null }; this.sonido = null; this.ruta = null; this.meta = null; this.accion = 'objetivo'; this.rafaga = 0; this.pausa = 0.5; this.lado = Math.random() < 0.5 ? 1 : -1; this.tl = 0; this.error = V(); this.ronda = Math.random() * 6; this.cob = null; this.hablo = -9; this.reaccion = 0; }
  oir(p, radio) { const a = this.a, d = d2(p, a.pos); if (d < radio * (1 - 0.45 * this.j.ambiente.clima.lluvia) * a.cap.percepcion && (!this.sonido || d < d2(this.sonido.p, a.pos))) this.sonido = { p: V(p.x, 0, p.z), t: this.j.t }; }
  percibir(dt) {
    const a = this.a, j = this.j, ojo = a.cuerpo.ojo, f = a.mirada(), alcance = 48 * j.ambiente.visibilidad * mez(0.5, 1, a.cap.percepcion); this.memoria.t += dt; let mejor = null, md = 1e9;
    for (const o of j.actores) { if (o.equipo === a.equipo || !o.activo) continue; const d = o.pecho.distanceTo(ojo); if (d > alcance * j.mundo.luzEn(o.pos.x, o.pos.z) * (o.marcado > 0 ? 1.3 : 1)) continue; const v = o.pecho.clone().sub(ojo).normalize(); if (v.dot(f) < (this.alerta > 0.5 ? 0.1 : 0.4) && d > 3) continue; if (o.agachado && d > 7 && j.ambiente.enMatojo(o.pos.x, o.pos.z)) continue; if (d < md && !j.tapado(ojo, o.pecho) && (j.mundo.visible(ojo, o.pecho) || j.mundo.visible(ojo, o.cuerpo.J.cab))) { md = d; mejor = o; } }
    if (mejor) { const rapidez = (md < 10 ? 4 : 1.7) * (mejor.agachado ? 0.6 : 1) * this.hab; this.reaccion = Math.min(1, this.reaccion + dt * rapidez); if (this.reaccion >= 1) { if (this.memoria.t > 8) this.avisar(mejor); this.memoria.t = 0; this.memoria.p.copy(mejor.pos); this.memoria.quien = mejor; this.alerta = 1; } } else this.reaccion = Math.max(0, this.reaccion - dt * 0.7);
    this.visto = mejor && this.reaccion >= 1 ? mejor : null; if (!this.visto) this.alerta = Math.max(0, this.alerta - dt * 0.05); if (this.sonido && j.t - this.sonido.t > 9) this.sonido = null;
  }
  avisar(o) { for (const b of this.j.actores) if (b !== this.a && b.equipo === this.a.equipo && b.cerebro && b.activo && d2(b.pos, this.a.pos) < 32 && b.cerebro.memoria.t > 3) { b.cerebro.memoria.t = 2; b.cerebro.memoria.p.copy(o.pos); b.cerebro.memoria.quien = o; b.cerebro.alerta = 1; } }
  ir(p, cerca = 0.6) { const a = this.a; if (d2(p, a.pos) < cerca) { this.ruta = null; return true; } if (!this.ruta || d2(this.ruta.fin, p) > 1.2 || this.atasco > 1.2) { if (this.j.cupoRutas > 0) { this.j.cupoRutas--; const r = this.j.mundo.rejilla.buscar(a.pos.x, a.pos.z, p.x, p.z); this.atasco = 0; if (!r) { this.ruta = null; return true; } this.ruta = { r, i: 1, fin: V(p.x, 0, p.z) }; } } return false; }
  direccion(dt) {
    const a = this.a, R = this.ruta; if (!R) return V(); while (R.i < R.r.length && Math.hypot(R.r[R.i][0] - a.pos.x, R.r[R.i][1] - a.pos.z) < 0.4) R.i++; if (R.i >= R.r.length) { this.ruta = null; return V(); } const d = V(R.r[R.i][0] - a.pos.x, 0, R.r[R.i][1] - a.pos.z).normalize();
    for (const p of this.j.mundo.puertas) if (!p.meta && Math.hypot(p.x - a.pos.x, p.z - a.pos.z) < 1.5 && (p.x - a.pos.x) * d.x + (p.z - a.pos.z) * d.z > -0.2) this.j.abrirPuerta(p, a);
    for (const o of this.j.actores) if (o !== a && o.activo) { const q = d2(o.pos, a.pos); if (q < 0.85 && q > 0.01) d.add(V(a.pos.x - o.pos.x, 0, a.pos.z - o.pos.z).multiplyScalar((0.85 - q) * 1.6 / q)); } if (Math.hypot(a.vel.x, a.vel.z) < 0.25) this.atasco = (this.atasco || 0) + dt; else this.atasco = 0; return d.normalize();
  }
  cobertura() { const a = this.a, am = this.memoria.p.clone().setY(this.memoria.p.y + 1.45), R = this.j.mundo.rejilla; let mejor = null, mv = 1e9; for (let i = 0; i < 22; i++) { const an = Math.random() * 6.28, r = 1.5 + Math.random() * 9, x = a.pos.x + Math.cos(an) * r, z = a.pos.z + Math.sin(an) * r; if (!R.libre(x, z)) continue; const y = this.j.mundo.suelo(x, z); if (this.j.mundo.visible(am, V(x, y + 0.85, z))) continue; const v = r + Math.abs(d2({ x, z }, this.memoria.p) - 15) * 0.25; if (v < mv) { mv = v; mejor = V(x, y, z); } } return mejor; }
  decir(k) { if (this.j.t - this.hablo < 6 || !FRASES[k]) return; this.hablo = this.j.t; const F = FRASES[k]; if (this.a.equipo === 'alfa') this.j.radio(this.a.nombre, F[Math.floor(Math.random() * F.length)]); }
  paso(dt) {
    const a = this.a, j = this.j; if (!a.activo) return; if ((this.pensar -= dt) <= 0) {
      const lapso = 0.22; this.pensar = lapso; this.percibir(lapso); let caido = null, cd = 1e9; for (const o of j.actores) if (o !== a && o.equipo === a.equipo && o.salud.caido && !o.salud.fuera && !o.intocable) { const otro = j.actores.some((b) => b !== a && ((b.cerebro?.caido === o && b.cerebro.accion === 'asistir') || b.accion?.obj === o) && b.activo), d = d2(o.pos, a.pos) + (otro ? 60 : 0) + (o.por ? 80 : 0); if (d < cd && d < 45) { cd = d; caido = o; } } this.caido = caido;
      const am = this.memoria.quien, prev = this.accion; if (am && !am.activo && !this.visto) { this.memoria.t = 99; this.memoria.quien = null; }
      const r = decidir({ vitalidad: a.vitalidad, cargador: a.cargador, capacidad: CARGADOR, reserva: a.reserva, botiquines: a.salud.curable ? a.botiquines : 0, manos: a.cap.manosUtiles, blancoVisible: !!this.visto, blancoDist: this.visto ? d2(this.visto.pos, a.pos) : 99, memoria: this.memoria.t, caidoDist: caido ? cd : null, sonido: this.sonido && this.memoria.t > 6 ? d2(this.sonido.p, a.pos) : null, cubierto: !!this.cob && d2(this.cob, a.pos) < 0.9, bajoFuego: j.t - a.ultimoDano < 3, orden: a.equipo === 'alfa' && j.orden.tipo !== 'seguir', actual: prev }); this.accion = r.accion; this.puntajes = r.puntajes; if (prev !== this.accion) { this.ruta = null; if (this.accion === 'cubrirse') this.cob = this.cobertura(); this.decir(this.accion); if (a.accion && a.accion.tipo !== 'recargar') a.cancelar(); }
    }
    let mira = null, correr = false, agachar = false, quieto = false; a.apunta = false; const m = this.memoria;
    switch (this.accion) {
      case 'atacar': { const o = this.visto; if (!o) break; const d = d2(o.pos, a.pos); mira = o; a.apunta = d > 6; this.tl -= dt; if (this.tl <= 0) { this.tl = 0.9 + Math.random() * 1.6; this.lado = Math.random() < 0.35 ? 0 : -this.lado || 1; this.agac = Math.random() < 0.4; } agachar = this.agac && d > 9; if (d > 26 * j.ambiente.visibilidad + 6) this.ir(o.pos, 5); else this.ruta = null; break; }
      case 'cubrirse': if (!this.cob) { this.cob = this.cobertura() || a.pos.clone(); } if (this.ir(this.cob, 0.7)) { agachar = true; mira = m; if (!a.accion) { if (a.cargador < CARGADOR * 0.7) a.recargar(); else if (a.vitalidad < 0.7) a.curarse(); } } else correr = true; break;
      case 'recargar': if (!a.accion) a.recargar(); agachar = m.t < 6; if (m.t < 8) mira = m; break;
      case 'curarse': if (!a.accion) a.curarse(); agachar = true; quieto = true; break;
      case 'asistir': { const o = this.caido; if (!o) break; if (a.accion?.tipo === 'asistir') { mira = o; quieto = true; agachar = true; } else if (this.ir(o.pos, 1.15) || d2(o.pos, a.pos) < 1.2) { this.ruta = null; mira = o; if (d2(o.pos, a.pos) < 1.6) a.asistir(o); } else correr = true; break; }
      case 'buscar': case 'investigar': { const p = this.accion === 'buscar' ? m.p : this.sonido?.p; if (!p || this.ir(p, 1.6)) { if (this.accion === 'buscar') m.t = Math.max(m.t, 14); this.sonido = null; this.giro = (this.giro || 0) + dt; a.yaw += Math.sin(j.t * 1.1 + this.ronda) * dt; } break; }
      case 'pedirMunicion': { const o = j.actores.find((b) => b !== a && b.equipo === a.equipo && b.activo && b.reserva > 30 && b.cerebro); if (o && this.ir(o.pos, 1.8)) { o.reserva -= 30; a.reserva += 30; } else if (!o) this.objetivo(dt); break; }
      default: { const r = this.objetivo(dt); correr = r.correr; mira = r.mira; quieto = r.quieto; }
    }
    // Mirar: gira con inercia y con el error de puntería propio de su estado
    let ty = a.yaw, tp = 0; const dir = quieto ? V() : this.direccion(dt);
    if (this.accion === 'atacar' && !this.ruta && this.lado && !quieto) { dir.add(V(Math.cos(a.yaw), 0, -Math.sin(a.yaw)).multiplyScalar(this.lado * 0.7)); if (!j.mundo.rejilla.libre(a.pos.x + dir.x * 0.8, a.pos.z + dir.z * 0.8)) { dir.set(0, 0, 0); this.lado *= -1; } }
    if (mira) { const p = mira.cuerpo ? mira.pecho : V(mira.p.x, mira.p.y + 1.2, mira.p.z), o = a.cuerpo.ojo, dx = p.x - o.x, dz = p.z - o.z, h = Math.hypot(dx, dz), e = (0.02 + 0.05 * a.cap.temblor + 0.02 * (1 - j.ambiente.visibilidad)) / this.hab; ty = Math.atan2(-dx, -dz) + Math.sin(j.t * 1.9 + this.ronda) * e; tp = Math.atan2(p.y - 0.08 - o.y, h) + Math.sin(j.t * 2.3 + this.ronda) * e * 0.6; } else if (dir.lengthSq() > 0.01) ty = Math.atan2(-dir.x, -dir.z); else if (this.accion === 'objetivo') ty = a.yaw + Math.sin(j.t * 0.35 + this.ronda) * 0.01;
    const g = lim(angulo(ty - a.yaw), -1, 1) * Math.min(1, dt * (7 * a.cap.percepcion)); a.yaw = angulo(a.yaw + g); a.pitch = acercar(a.pitch, tp, 7, dt); a.agachado = agachar || a.accion?.tipo === 'asistir'; a.error = 2.1 / this.hab;
    if (this.accion === 'atacar' && this.visto) { this.pausa -= dt; const des = Math.abs(angulo(ty - a.yaw)); if (this.pausa <= 0 && des < 0.09) { if (this.rafaga <= 0) this.rafaga = 2 + Math.floor(Math.random() * 4); if (!j.amigoEnLinea(a) && a.disparar()) { a.gatillo = 0.1; if (--this.rafaga <= 0) this.pausa = (0.55 + Math.random() * 0.9) / this.hab; } } }
    a.mover(dir, correr, dt);
  }
  objetivo(dt) {
    const a = this.a, j = this.j, o = j.orden, r = { correr: false, mira: null, quieto: false };
    if (a.equipo === 'alfa') { // acompañar al jugador o cumplir la orden
      const J = j.jugador, n = a.indice || 1, s = Math.sin(J.yaw), k = Math.cos(J.yaw), l = n % 2 ? 1 : -1; let p = V(J.pos.x + k * 1.9 * l + s * 1.7, 0, J.pos.z - s * 1.9 * l + k * 1.7); if (o.tipo === 'esperar') p = o.p[n] || (o.p[n] = a.pos.clone()); if (o.tipo === 'avanzar') p = V(o.p.x + l * 1.1, 0, o.p.z + 0.8 * l); const d = d2(p, a.pos); if (d > (this.ruta ? 0.7 : 2)) this.ir(p, 0.7); else this.ruta = null; r.correr = d > 6 || (J.corriendo && d > 3); if (!this.ruta && !a.accion) { a.agachadoP = J.agachado; } return r; }
    // Rival: vigila su puesto y, pasado un tiempo, intenta asegurar el núcleo
    const N = j.mision?.nucleos.filter((q) => !q.dueno) || []; if (!N.length) return r; let n = this.puesto && !this.puesto.dueno ? this.puesto : N.reduce((x, y) => (d2(x, a.pos) < d2(y, a.pos) ? x : y)); this.puesto = n; const captura = j.mision.t > j.dif.captura && (a.indice || 0) % 2 === 0;
    if (captura) { if (this.ir(n, 1.3)) { r.mira = { p: V(n.x, n.y - 0.9, n.z) }; r.quieto = true; if (j.mision.extraer(n, 'rival', dt)) j.alAsegurar(n, a); } } else { const q = this.ronda + Math.floor(j.t / 11) * 2.4, p = V(n.x + Math.cos(q) * 4.5, 0, n.z + Math.sin(q) * 4.5); this.ir(p, 0.9); } return r;
  }
}
