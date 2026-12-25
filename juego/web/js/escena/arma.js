// Equipo ficticio «Marcador PL-7»: modelo original y su manejo (retroceso, recarga, bajar, apuntar).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lim, mez, acercar, mat, uvMundo, suave } from './base.js';
import { agarre } from './cuerpo.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const perfil = (pts, ancho, bisel = 0.004) => { const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y))); return new THREE.ExtrudeGeometry(s, { depth: ancho - bisel * 2, bevelSize: bisel, bevelThickness: bisel, bevelSegments: 2, steps: 1 }).translate(0, 0, -(ancho / 2 - bisel)).rotateY(Math.PI / 2); }; // z negativo = adelante
const cil = (r, l, z, y, r2 = r) => new THREE.CylinderGeometry(r2, r, l, 14).rotateX(-Math.PI / 2).translate(0, y, z);
const bl = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
let P = null;
function piezas() {
  if (P) return P; const f = (L) => uvMundo(mergeGeometries(L.map((g) => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); q.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2)); return q; })), 0.12);
  P = {
    cuerpo: f([perfil([[-0.2, 0.012], [-0.2, 0.062], [-0.16, 0.07], [0.11, 0.07], [0.13, 0.05], [0.24, 0.05], [0.265, 0.04], [0.265, -0.075], [0.245, -0.082], [0.21, -0.03], [0.12, -0.006], [0.02, -0.006], [-0.06, -0.012], [-0.11, 0.004]], 0.044), perfil([[-0.018, 0], [0.026, 0], [0.05, -0.088], [0.044, -0.098], [0.012, -0.098], [0.004, -0.09]], 0.031, 0.007)]),
    metal: f([cil(0.0085, 0.16, -0.3, 0.04), cil(0.0155, 0.07, -0.385, 0.04, 0.0145), bl(0.02, 0.008, 0.27, 0, 0.076, -0.03), ...Array.from({ length: 11 }, (_, i) => bl(0.022, 0.004, 0.012, 0, 0.081, -0.155 + i * 0.024)), bl(0.004, 0.022, 0.085, 0.0235, 0.046, -0.02), bl(0.005, 0.006, 0.05, 0, -0.037, -0.045), bl(0.005, 0.034, 0.005, 0, -0.02, -0.07), bl(0.005, 0.022, 0.005, 0, -0.014, -0.032), bl(0.022, 0.02, 0.04, 0, 0.09, -0.035), bl(0.042, 0.005, 0.022, 0, 0.102, -0.035), bl(0.042, 0.003, 0.022, 0, 0.1465, -0.035), bl(0.0028, 0.046, 0.022, 0.0197, 0.124, -0.035), bl(0.0028, 0.046, 0.022, -0.0197, 0.124, -0.035)]),
    goma: f([perfil([[-0.185, 0.008], [-0.185, 0.03], [-0.07, 0.03], [-0.07, -0.016], [-0.12, -0.002]], 0.052, 0.006), bl(0.046, 0.125, 0.014, 0, -0.018, 0.27), bl(0.048, 0.01, 0.11, 0, 0.055, 0.19)]),
    cargador: f([perfil([[-0.028, 0.0], [0.03, 0.0], [0.044, -0.12], [0.036, -0.128], [-0.008, -0.128], [-0.016, -0.12]], 0.024, 0.004)]).translate(0, 0.0, 0.115), acento: f([bl(0.0455, 0.012, 0.05, 0, 0.03, 0.09), bl(0.0255, 0.01, 0.034, 0, -0.095, 0.127)]),
  }; return P;
}
export const MIRA = 0.124, CADENCIA = 0.105;
export class Arma {
  constructor(escena, T, equipo) {
    const p = piezas(), m = (c, r, me) => mat({ color: c, roughness: r, metalness: me, normalMap: T.concreto.normalMap, normalScale: new THREE.Vector2(0.18, 0.18) });
    this.g = new THREE.Group(); const M = [m(equipo === 'alfa' ? 0x55574a : 0x35373b, 0.55, 0.1), m(0x1d1f20, 0.38, 0.8), m(0x151514, 0.9, 0), m(0x24262a, 0.5, 0.3), m(equipo === 'alfa' ? 0x1fa39a : 0xd94a1e, 0.45, 0)];
    ['cuerpo', 'metal', 'goma', 'cargador', 'acento'].forEach((k, i) => { const o = new THREE.Mesh(p[k], M[i]); o.castShadow = true; o.receiveShadow = true; this.g.add(o); if (k === 'cargador') this.cargador = o; });
    this.punto = new THREE.Mesh(new THREE.CircleGeometry(0.0011, 12).translate(0, MIRA, -0.036), new THREE.MeshBasicMaterial({ color: 0xff5a36, toneMapped: false })); this.g.add(this.punto); escena.add(this.g);
    this.fogon = new THREE.Mesh(mergeGeometries([0, 1, 2].map((i) => new THREE.PlaneGeometry(0.05, 0.2).translate(0, 0.08, 0).rotateX(-Math.PI / 2).rotateZ((i * Math.PI) / 3))), new THREE.MeshBasicMaterial({ color: 0xffb35c, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })); this.fogon.position.set(0, 0.04, -0.42); this.fogon.visible = false; this.g.add(this.fogon);
    this.ret = 0; this.vr = 0; this.baja = 0; this.muro = 0; this.apunta = 0; this.vx = 0; this.vy = 0; this.t = 0; this.tf = 0; this.boca = V(0, 0, 0); this.rec = 0;
  }
  disparar() { this.vr += 2.1; this.tf = 0.045; this.fogon.rotation.z = Math.random() * 6; this.fogon.scale.setScalar(0.7 + Math.random() * 0.6); }
  // Devuelve las metas de las dos manos después de colocar el arma respecto al ojo
  colocar(cuerpo, a, dt) {
    const c = a.cap, ocupado = a.accion && a.accion.tipo !== 'recargar', carga = a.traslada; this.t += dt; this.tf -= dt; this.fogon.visible = this.tf > 0;
    for (let q = dt; q > 0; q -= 1 / 90) { const h = Math.min(q, 1 / 90); this.vr += (-this.ret * 420 - this.vr * 26) * h; this.ret += this.vr * h; } // pasos cortos: el resorte se vuelve inestable a pocos FPS this.baja = acercar(this.baja, ocupado || carga ? 1 : a.corriendo ? 0.55 : 0, 9, dt); this.apunta = acercar(this.apunta, a.apunta && !a.accion && !carga ? 1 : 0, (11 * (0.5 + 0.5 * c.manejo)), dt); this.muro = acercar(this.muro, a.muroCerca || 0, 12, dt);
    this.vx = acercar(this.vx, lim((a.giroX || 0) * 0.02, -0.09, 0.09), 9, dt); this.vy = acercar(this.vy, lim((a.giroY || 0) * 0.02, -0.07, 0.07), 9, dt);
    const re = a.accion?.tipo === 'recargar' ? a.accion.t / a.accion.dur : -1, rk = re < 0 ? 0 : suave(0, 0.14, re) * (1 - suave(0.86, 1, re)), ap = this.apunta, b = this.baja, F = cuerpo.fase * Math.PI * 2, v = Math.hypot(a.vel.x, a.vel.z), pa = Math.min(1, v / 3) * (1 - 0.8 * ap), res = Math.sin(this.t * (1.3 + 3.2 * c.respiracion)) * (0.002 + 0.006 * c.respiracion) * (1 - 0.5 * ap);
    const tb = c.temblor * (1 - 0.4 * ap), tx = (Math.sin(this.t * 6.1) + Math.sin(this.t * 9.7)) * 0.0022 * tb, ty = (Math.sin(this.t * 7.3) + Math.cos(this.t * 11.1)) * 0.0022 * tb, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(a.pitch, a.yaw, 0, 'YXZ'));
    const o = V(mez(0.095, 0, ap), mez(-0.215, -MIRA, ap), mez(-0.3, -0.235, ap)); o.x += Math.sin(F) * 0.007 * pa - this.vx * 0.3 + tx + 0.03 * b; o.y += Math.abs(Math.cos(F)) * 0.009 * pa + res + ty - 0.06 * b + 0.05 * rk - 0.03 * (c.brazoI + c.brazoD) * (1 - ap); o.z += this.ret * 0.35 - 0.12 * rk + 0.1 * this.muro + 0.04 * b;
    const l = new THREE.Euler(this.ret * 0.45 - 0.75 * b - 0.12 * rk + 0.9 * this.muro + this.vy + ty * 2, this.vx + 0.75 * b + 0.62 * rk, -0.7 * rk + 0.35 * b + 0.02 * Math.sin(F) * pa - 0.25 * c.brazoI * (1 - ap), 'YXZ');
    this.g.position.copy(o).applyQuaternion(q).add(cuerpo.ojo); this.g.quaternion.copy(q).multiply(new THREE.Quaternion().setFromEuler(l)); this.g.updateMatrixWorld(); this.boca.set(0, 0.04, -0.43).applyMatrix4(this.g.matrixWorld); this.punto.visible = ap > 0.5;
    const pos = this.g.position, Q = this.g.quaternion, der = agarre(1, [0.004, -0.045, 0.018], [0, -0.12, -1], [-1, 0, 0], Q, pos, 0.93, a.gatillo > 0 ? 0.62 : 0.32);
    const apoyo = agarre(0, [-0.002, 0.004, -0.135], [0.62, 0.22, -0.72], [0.25, 1, 0], Q, pos, 0.62); let izq = apoyo; this.cargador.visible = true; this.cargador.position.set(0, 0, 0);
    if (re >= 0) { // toma el cargador, lo lleva al chaleco, trae otro y lo asienta
      const enCargador = (dy) => agarre(0, [0, -0.085 - dy, 0.125], [0.35, 0.25, -0.9], [1, 0.1, 0.2], Q, pos, 0.72), qp = cuerpo.R[2], bolsa = agarre(0, [0, 0, 0], [0.5, -0.75, -0.25], [0.2, -0.1, 1], qp, V(-0.08, -0.08, -0.2).applyQuaternion(qp).add(cuerpo.P[2]), 0.72), M = (x, y, t) => ({ p: x.p.clone().lerp(y.p, t), q: x.q.clone().slerp(y.q, t), curl: mez(x.curl, y.curl, t) }); const t = re, S = (i, f) => suave(i, f, t);
      const saca = 0.13 * S(0.27, 0.4), mete = 0.13 * (1 - S(0.7, 0.8)); if (t < 0.27) izq = M(apoyo, enCargador(0), S(0.06, 0.24)); else if (t < 0.53) izq = M(enCargador(saca), bolsa, S(0.36, 0.52)); else if (t < 0.7) izq = M(bolsa, enCargador(0.13), S(0.56, 0.7)); else if (t < 0.83) izq = enCargador(mete); else izq = M(enCargador(0), apoyo, S(0.84, 0.97));
      this.cargador.position.y = t < 0.4 ? -saca : t < 0.62 ? -9 : -mete; this.cargador.visible = t < 0.4 || t > 0.6;
    }
    const m = a.accion?.meta || carga?.cuerpo.J.cue; let D = der;
    if (m && (ocupado || carga)) { const mov = Math.sin(this.t * 5) * 0.04, qy = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a.yaw, 0)), h = (i) => agarre(i, [0, 0, 0], [i ? -0.15 : 0.15, -0.55, -0.8], [0, -0.8, 0.5], qy, m.clone().add(V((i ? 0.07 : -0.07) + (i ? mov : -mov) * 0.4, 0.05 + (carga ? 0 : Math.abs(mov)), 0.03).applyQuaternion(qy)), carga ? 0.9 : 0.4); if (c.manoI < 0.85) izq = h(0); if (c.manoD < 0.85) D = h(1); }
    return [c.manoI >= 0.85 ? null : izq, c.manoD >= 0.85 && !ap ? der : D];
  }
}
