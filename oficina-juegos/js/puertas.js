// Puertas de vidrio con manija, pestillo, bisagra vaivén y cierrapuertas. Quien pasa pone la mano, gira la manija y empuja.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { agarre } from './humanos/cuerpo.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lim = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sua = t => (t = lim(t), t * t * (3 - 2 * t)), QI = new THREE.Quaternion(), CERO = V();
const ANCHO = .792, ALTO = 2.30, HIN = .818, EJE = ANCHO - .062, YM = 1.03, LARGO = .125, SEP = .052, MASA = 34, INERCIA = MASA * ANCHO * ANCHO / 3, TOPE = 1.5;
export const VANOS = [[-16, -2], [0, -2], [16, -2], [-18, 2], [18, 2], [-5, 2], [7, 2]];
export class Puertas {
  constructor(escena, O, sonido) {
    this.O = O; this.son = sonido; this.ops = new Map(); this.L = VANOS.map(([x, z]) => ({ x, z, hojas: [1, -1].map(s => this.hoja(escena, x, z, s)), cerca: 0 })); this.mover();
  }
  hoja(escena, x, z, s) {
    if (!this.mat) { const e = this.O.salas.pasillo.env, m = (c, r, me, k = 1) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: me, envMap: e, envMapIntensity: k }); this.mat = { marco: m(0x141414, .42, .75), acero: m(0xb9b6ae, .24, 1, 1.25), goma: m(0x0a0a0a, .9, 0), vidrio: this.O.vidrio };
      const c = (w, h, d, px, py, pz, r = .003) => new RoundedBoxGeometry(w, h, d, 2, r).translate(px, py, pz), A = ANCHO, F = .042, y0 = .012; this.geo = { marco: mergeGeometries([c(F, ALTO, .036, -F / 2 + 0, y0 + ALTO / 2, 0), c(F, ALTO, .036, -A + F / 2, y0 + ALTO / 2, 0), c(A - F * 2, F, .036, -A / 2, y0 + ALTO - F / 2, 0), c(A - F * 2, .10, .036, -A / 2, y0 + .05, 0)]),
        goma: mergeGeometries([c(.006, ALTO - .01, .022, -A - .002, y0 + ALTO / 2, 0, .002), c(A - .01, .012, .012, -A / 2, .008, 0, .003)]), vidrio: new THREE.BoxGeometry(A - F * 2, ALTO - F - .10, .010).translate(-A / 2, y0 + .10 + (ALTO - F - .10) / 2, 0),
        placa: mergeGeometries([1, -1].flatMap(k => [new THREE.CylinderGeometry(.024, .026, .008, 28).rotateX(Math.PI / 2).translate(0, 0, k * .022), new THREE.CylinderGeometry(.0085, .0085, SEP - .018, 16).rotateX(Math.PI / 2).translate(0, 0, k * (.018 + (SEP - .018) / 2))])), palanca: mergeGeometries([1, -1].map(k => new THREE.CapsuleGeometry(.0095, LARGO, 6, 14).rotateZ(Math.PI / 2).scale(1, 1, .82).translate(LARGO / 2 - .004, 0, k * SEP))), eje: mergeGeometries([c(.03, .02, .03, -.016, .004, 0), c(.03, .02, .03, -.016, y0 + ALTO + .006, 0)]) }; }
    const g = new THREE.Group(); g.position.set(x + s * HIN, 0, z); const esp = new THREE.Group(); esp.scale.x = s; g.add(esp); const M = (geo, mat, so = true) => { const q = new THREE.Mesh(geo, mat); q.castShadow = so; q.receiveShadow = so; esp.add(q); return q; };
    const G = this.geo, dm = this.mat; M(G.marco, dm.marco); M(G.goma, dm.goma, false); const vi = M(G.vidrio, dm.vidrio, false); vi.renderOrder = 5; M(G.eje, dm.acero, false); const man = new THREE.Group(); man.position.set(-EJE, YM, 0); esp.add(man); const pl = M(G.placa, dm.acero, false); pl.position.copy(man.position); const pa = new THREE.Mesh(G.palanca, dm.acero); pa.castShadow = true; man.add(pa); escena.add(g);
    return { g, man, s, a: 0, w: 0, m: 0, mM: 0, suelta: false, cerrada: true, x: x + s * HIN, z };
  }
  /** punto de la manija donde agarra la mano, del lado de quien empuja hacia dz */
  punto(h, dz) { const u = EJE - LARGO * .56, c = Math.cos(h.a), n = Math.sin(h.a); return V(h.x - h.s * c * u - h.s * n * dz * SEP, YM - Math.sin(h.m) * LARGO * .5 + .010, h.z + n * u - c * dz * SEP); }
  meta(h, dz, i, curl) { const c = Math.cos(h.a), n = Math.sin(h.a), d = [h.s * n * dz, -.42, c * dz], p = [h.s * n * dz * .35, -1, c * dz * .35], k = this.punto(h, dz); return Object.assign(agarre(i, k.toArray(), d, p, QI, CERO, curl), { d: V(...d), n: V(...p), punto: k }); }
  vano(x, z, r = 1.1) { return this.L.find(d => Math.abs(z - d.z) < r && Math.abs(x - d.x) < 1.0); }
  /** ¿hay que abrir para pasar? devuelve la operación en marcha o una nueva */
  pide(id, pos, dz, dist = .95) {
    let o = this.ops.get(id); if (o) return o; const d = this.L.find(d => (d.z - pos.z) * dz > .08 && (d.z - pos.z) * dz < dist && Math.abs(pos.x - d.x) < .82); if (!d) return null; const der = -dz, lx = (pos.x - d.x) * der, s = lx < -.24 ? -der : der, h = d.hojas.find(q => q.s === s); if (h.a * dz > .55 || h.dueno && h.dueno !== id) return null;
    o = { id, d, h, dz, i: s === der ? 1 : 0, f: 'alcanza', t: 0, k: 0, quieto: 0 }; h.dueno = id; this.ops.set(id, o); return o;
  }
  /** avanza la operación. Devuelve { v: velocidad máxima, meta: mano } o null al terminar */
  opera(o, pos, dt, avance) {
    const { h, dz, d } = o, falta = (d.z - pos.z) * dz; o.t += dt; const fin = () => { this.ops.delete(o.id); h.dueno = null; h.mM = 0; h.empuje = 0; return null; };
    if (falta > 1.25 || Math.abs(pos.x - d.x) > 1.15 || o.t > 7) return fin(); const cerca = falta < .50;
    if (o.f === 'alcanza') { o.k = lim(o.t / .42); if (o.k >= 1 && cerca) { o.f = 'gira'; o.t = 0; this.son('manija', h); } return { v: cerca ? 0 : .75, meta: this.meta(h, dz, o.i, .10 + .30 * o.k), w: sua(o.k), ax: d.x + h.s * .10 }; }
    if (o.f === 'gira') { const k = lim(o.t / .26); h.mM = .62 * sua(k); if (k >= 1) { o.f = 'empuja'; o.t = 0; for (const q of d.hojas) q.suelta = true; if (h.cerrada) this.son('pestillo', h); } return { v: 0, meta: this.meta(h, dz, o.i, .40 + .42 * k), w: 1, ax: d.x + h.s * .10 }; }
    // empujar: el brazo lleva la hoja por delante del cuerpo; la fuerza tiene un tope humano y la hoja pesa
    const U = EJE - LARGO * .56, ad = lim((-falta + .40 + Math.min(.16, o.t * .4)) / U, -.2, 1), des = ad >= .995 ? TOPE : Math.asin(ad); h.mM = o.t < .35 ? .62 : 0; const par = lim((des - h.a * dz) * 170 - h.w * dz * 34, -8, 74); h.empuje = par * dz; if (Math.abs(h.a) > .06) d.hojas.forEach(q => { if (q !== h) q.suelta = true; });
    if (h.a * dz > 1.12 || falta < -.32) return fin(); if (!avance) { o.quieto += dt; if (o.quieto > 1.4) return fin(); } else o.quieto = 0; return { v: .95 + .5 * lim(h.a * dz), meta: this.meta(h, dz, o.i, .82 - .35 * lim(o.t - .4)), w: 1, ax: d.x + h.s * (.10 + .24 * lim(h.a * dz)) };
  }
  suelta(id) { const o = this.ops.get(id); if (o) { this.ops.delete(id); o.h.dueno = null; o.h.mM = 0; o.h.empuje = 0; } }
  /** cuerpos: [{x, z, r, empuja}] corrige su posición si la hoja no cede */
  paso(dt, cuerpos) {
    const n = Math.max(1, Math.ceil(dt / .009)), h0 = dt / n;
    for (const d of this.L) {
      const B = cuerpos.filter(b => Math.abs(b.pos.x - d.x) < 1.9 && Math.abs(b.pos.z - d.z) < 1.5), paso = B.some(b => Math.abs(b.pos.z - d.z) < 1.0 && Math.abs(b.pos.x - d.x) < 1.0); d.activo = B.length > 0 || d.hojas.some(h => !h.cerrada || h.m > .001); if (!d.activo) continue;
      for (const h of d.hojas) {
        h.m += (h.mM - h.m) * (1 - Math.exp(-(h.mM > h.m ? 26 : 15) * dt));
        for (let q = 0; q < n; q++) {
          if (h.cerrada && !h.suelta) { h.a = h.w = 0; continue; } const abre = h.a * h.w > 0, rete = Math.abs(h.a) > 1.36 && paso; let t = h.empuje || 0;
          if (!rete) t += -Math.sign(h.a) * (Math.abs(h.a) > .015 ? 5.5 : 1.5) - h.a * 5; t -= h.w * (abre ? 5 : h.empuje ? 7 : 13); if (rete) t -= h.w * 22; h.w += t / INERCIA * h0; h.a += h.w * h0; if (Math.abs(h.a) > TOPE) { h.a = Math.sign(h.a) * TOPE; h.w *= -.18; if (!h.golpe && Math.abs(h.w) > .12) { h.golpe = 1; this.son('tope', h, lim(Math.abs(h.w) * 2)); } } else if (Math.abs(h.a) < 1.2) h.golpe = 0;
          for (const b of B) this.toca(h, b, h0);
          if (!h.empuje && !h.dueno && Math.abs(h.a) < .012 && Math.abs(h.w) < .9 && !B.some(b => this.dist(h, b) < b.r + .02)) { if (!h.cerrada) this.son('cierra', h, lim(.35 + Math.abs(h.w))); h.a = h.w = 0; h.cerrada = true; h.suelta = false; } else if (Math.abs(h.a) > .012) h.cerrada = false;
        }
        if (h.cerrada) for (const b of B) this.toca(h, b, dt);
      }
    }
    this.mover();
  }
  dist(h, b) { const c = Math.cos(h.a), n = Math.sin(h.a), px = b.pos.x - h.x, pz = b.pos.z - h.z, u = lim(px * -h.s * c + pz * n, 0, ANCHO); return Math.hypot(px + h.s * c * u, pz - n * u); }
  toca(h, b, dt) {
    const c = Math.cos(h.a), n = Math.sin(h.a), ux = -h.s * c, uz = n, nx = h.s * n, nz = c, px = b.pos.x - h.x, pz = b.pos.z - h.z, u = px * ux + pz * uz; if (u < -.1 || u > ANCHO + b.r) return; const uc = lim(u, 0, ANCHO), ex = px - ux * uc, ez = pz - uz * uc, l = Math.hypot(ex, ez), pen = b.r - l; if (pen <= 0) return; const lado = Math.sign(px * nx + pz * nz) || 1;
    if (h.cerrada && !h.suelta) { if (b.libre) { h.suelta = true; return; } b.pos.x += (l > 1e-4 ? ex / l : nx * lado) * pen; b.pos.z += (l > 1e-4 ? ez / l : nz * lado) * pen; return; }
    // la hoja cede según el brazo de palanca y le quita algo de paso al cuerpo
    const br = Math.max(.22, uc), da = pen / br * .7, tope = Math.abs(h.a - lado * da) > TOPE; if (!tope) { h.a -= lado * da; const w = da / Math.max(dt, .004) * .12; if (h.w * -lado < w) h.w = -lado * Math.min(2.4, w); } const k = tope ? 1 : .3; if (l > 1e-4) { b.pos.x += ex / l * pen * k; b.pos.z += ez / l * pen * k; }
  }
  mover() { for (const d of this.L) for (const h of d.hojas) { h.g.rotation.y = h.s * h.a; h.man.rotation.z = -h.m; } }
  abierta(sala) { return this.L.some(d => this.O.salaDe(d.x, d.z + Math.sign(d.z) * .5) === sala && d.hojas.some(h => Math.abs(h.a) > .3)); }
}
