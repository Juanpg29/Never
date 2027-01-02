// Tu cuerpo en primera persona: pies que caminan, y manos que llegan a las cosas con cinemática inversa.
import * as THREE from 'three';
import { Cuerpo, agarre } from './humanos/cuerpo.js';
import { cargarVariante } from './humanos/humano.js';
import { Salud } from './humanos/salud.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), lim = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sua = t => (t = lim(t), t * t * (3 - 2 * t)), CERO = V(), QI = Q();
export class Yo {
  constructor() { this.c = null; this.m = [0, 1].map(() => ({ w: 0, meta: null, ult: null })); this.g = null; this.t = 0; }
  async cargar(escena, env) { await cargarVariante('yo', { cuerpo: 'bruno', cabeza: 'tu', arriba: [.05, .065, .10], abajo: [.045, .045, .055] }); this.c = new Cuerpo(escena, 'civil', null, { persona: 'yo', propio: true }); this.cap = new Salud().capacidades(); this.c.humano.solFijo = 1; this.env(env); }
  env(e) { if (this.c && e && this.e !== e) { this.e = e; for (const m of this.c.humano.mallas) if (m.material.envMap !== undefined) { m.material.envMap = e; m.material.envMapIntensity = 1.3; } } }
  /** la mano va a un punto, hace algo y vuelve. fn(k 0..1) puede mover el punto */
  gesto(i, dur, fn, alTocar, baja = false) { this.g = { i, dur, fn, t: 0, alTocar, baja }; }
  /** pide una mano para este cuadro */
  mano(i, meta, w = 1) { this.m[i].pide = { meta, w }; }
  paso(dt, { pos, yaw, pitch, vel, suelo = () => 0, inclina = 0, mira = null }) {
    const c = this.c; if (!c) return; this.ag = (this.ag || 0) + ((this.g?.baja && this.g.t < this.g.dur * .8 ? 1 : 0) - (this.ag || 0)) * (1 - Math.exp(-5 * dt)); this.t += dt; const g = this.g; if (g) { g.t += dt; const k = g.t / g.dur; if (k >= 1) this.g = null; else { const r = g.fn(k, yaw); if (r) this.mano(g.i, agarre(g.i, r.p.toArray(), r.d, r.n, QI, CERO, r.c ?? .3), Math.min(sua(k * 4.5), sua((1 - k) * 4))); if (k > .24 && g.alTocar) { g.alTocar(); g.alTocar = null; } } }
    const metas = [null, null]; this.m.forEach((m, i) => { const p = m.pide; m.pide = null; const obj = p ? p.w : 0; m.w += (obj - m.w) * (1 - Math.exp(-(p ? 16 : 9) * dt)); if (p) m.meta = p.meta; if (m.w < .012 || !m.meta) { m.w = p ? m.w : 0; if (!p) { m.meta = null; return; } }
      // mano en reposo, para salir y volver sin saltos
      const s = i ? 1 : -1, D = c.md, qp = c.R[2], r = V((Math.abs(D.hom[i].x) + .02) * s, D.hom[i].y - .505 * D.brazo, -.05).applyQuaternion(qp).add(c.P[2]), q0 = this.reposo(i, qp); const k = sua(m.w), cur = p ? null : m.rel; if (p) m.rel = p.meta.p.clone().sub(c.P[2]); const pm = cur ? cur.clone().add(c.P[2]) : m.meta.p; metas[i] = { p: r.lerp(pm, k), q: q0.slerp(m.meta.q, k), flex: m.meta.flex.map((x, j) => x * k + (j === 15 ? .5 : .32) * (1 - k)) }; });
    const s = Math.sin(yaw), k = Math.cos(yaw); this.p = this.p || V(); this.p.set(pos.x + s * .10, 0, pos.z + k * .10); c.posar({ pos: this.p, yaw, pitch, vel, cap: this.cap, armado: 0, aire: 0, agachado: !!(this.g?.baja && this.g.t < this.g.dur * .8), suelo, inclina, miraY: mira, agarre: () => metas }, dt);
  }
  reposo(i, qp) { const s = i ? 1 : -1, f = V(.05 * -s, -1, -.25).applyQuaternion(qp), a = agarre(i, [0, 0, 0], f.toArray(), V(-s, 0, .1).applyQuaternion(qp).toArray(), QI, CERO, .3); return a.q; }
}
