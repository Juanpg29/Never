// Rostros: malla y expresiones derivadas de los recursos CC0 de MakeHuman (herramientas/rostro.py), con mirada, parpadeo y nivel lejano.
import * as THREE from 'three';
import { lim, mez, acercar, mat } from './base.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const LEJOS = 7, PIEL = { A: [0xdcb39c, 0.55, 0x5b7a78], B: [0x85604a, 0.75, 0x4a2f1e], C: [0xb38a72, 0, 0x5a3a24], D: [0xd6ac96, 0.65, 0x55616b] }; // tono, barba, iris
export const IDENTIDAD = { Iria: 'C', Taro: 'B', Tú: 'A' };
let D = null, ojos = null; const cache = {};

export async function cargarRostro(raiz = 'recursos/') {
  try {
    const [b, map] = await Promise.all([fetch(raiz + 'rostro.bin').then((r) => { if (!r.ok) throw new Error('rostro ' + r.status); return r.arrayBuffer(); }), new THREE.TextureLoader().loadAsync(raiz + 'rostro.jpg')]); map.flipY = false;
    const l = new DataView(b).getUint32(0, true), c = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, l))), t = (k, T) => new T(b, 4 + l + c.tab[k][0], c.tab[k][1] / T.BYTES_PER_ELEMENT); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; D = { c, t, map };
  } catch (e) { console.warn('Sin rostro, se usa la máscara:', e.message); D = null; }
  return !!D;
}
export const hayRostro = () => !!D;

function normales(P, I, n) { // suaves también en las costuras de la textura
  const N = new Float32Array(n * 3), mapa = new Map(), rep = new Uint32Array(n), a = V(), b = V(), c = V(); for (let i = 0; i < n; i++) { const k = P.slice(i * 3, i * 3 + 3).map((v) => Math.round(v * 2e5)).join(); if (!mapa.has(k)) mapa.set(k, i); rep[i] = mapa.get(k); }
  for (let i = 0; i < I.length; i += 3) { a.fromArray(P, I[i] * 3); b.fromArray(P, I[i + 1] * 3).sub(a); c.fromArray(P, I[i + 2] * 3).sub(a); b.cross(c); for (let j = 0; j < 3; j++) { const r = rep[I[i + j]] * 3; N[r] += b.x; N[r + 1] += b.y; N[r + 2] += b.z; } }
  for (let i = 0; i < n; i++) a.fromArray(N, rep[i] * 3).normalize().toArray(N, i * 3); return N;
}
function modelo(id) {
  return (cache[id] ||= (() => {
    const { c, t, map } = D, P = Float32Array.from(t('pos0', Int16Array), (v) => v * c.esc); if (c.tab['id' + id]) t('id' + id, Int16Array).forEach((v, i) => (P[i] += v * c.esc)); const I = t('idx', Uint16Array), g = new THREE.BufferGeometry(), [tono, barba, iris] = PIEL[id];
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(normales(P, I, c.n), 3)); g.setAttribute('uv', new THREE.BufferAttribute(t('uv', Uint16Array), 2, true)); g.setAttribute('barba', new THREE.BufferAttribute(t('barba', Uint8Array), 1, true)); g.setAttribute('pest', new THREE.BufferAttribute(t('pest', Uint8Array), 1, true)); g.setIndex(new THREE.BufferAttribute(I, 1));
    const lejos = g.clone(); lejos.setIndex(new THREE.BufferAttribute(t('idxLejos', Uint16Array), 1)); for (const k of Object.keys(g.attributes)) lejos.attributes[k] = g.attributes[k];
    g.morphTargetsRelative = true; g.morphAttributes.position = c.morfos.map((m) => new THREE.BufferAttribute(Float32Array.from(t('m_' + m, Int16Array), (v) => v * c.esc), 3));
    const m = mat({ map, color: tono, roughness: 0.56 }, { cabVert: 'attribute float barba,pest; varying float vBar,vPes,vAl;', vertice: 'vBar=barba;vPes=pest;vAl=position.y;', cabFrag: 'varying float vBar,vPes; uniform float uBarba,uSol; varying float vAl; float gr(vec3 p){ return fract(sin(dot(floor(p),vec3(12.99,78.23,37.72)))*43758.5); }',
      color: 'float ba_=vBar*uBarba; diffuseColor.rgb*=mix(vec3(1.),vec3(.34,.33,.36),ba_*.8); if(vPes>.5) diffuseColor.rgb=vec3(.012,.01,.009);', rug: 'roughnessFactor=mix(roughnessFactor,.8,ba_);',
      // Dispersión bajo la piel: la luz del sol entra un poco más allá del borde de sombra y vuelve rojiza
      luz: '#if NUM_DIR_LIGHTS > 0\n{ float nl=dot(normal,directionalLights[0].direction), so_=uSol*(1.-.75*smoothstep(.178,.212,vAl)); reflectedLight.directDiffuse-=(1.-so_)*clamp(nl,0.,1.)*directionalLights[0].color*diffuseColor.rgb*RECIPROCAL_PI; reflectedLight.directSpecular*=so_; vec3 w_=clamp((nl+vec3(.3,.14,.1))/(1.+vec3(.3,.14,.1)),0.,1.)-clamp(nl,0.,1.); reflectedLight.directDiffuse+=so_*w_*directionalLights[0].color*diffuseColor.rgb*RECIPROCAL_PI*(1.-dentro_)*(1.-vPes)*.45; }\n#endif' });
    m.userData.uniformes = { uBarba: { value: barba }, uSol: { value: 1 } }; return { g, lejos, m, iris: new THREE.Color(iris), ojos: c.ojos[c.ids.indexOf(id)].map((q) => V(...q)), radio: c.radio };
  })());
}
// Todos los ojos en una sola llamada de dibujo
function globos(escena) {
  if (ojos && ojos.parent === escena) return ojos; const g = new THREE.SphereGeometry(1, 20, 14).rotateX(-Math.PI / 2), m = mat({ color: 0xffffff, roughness: 0.08, envMapIntensity: 0.9 }, { cabVert: 'varying vec3 vO;', vertice: 'vO=position;', cabFrag: 'varying vec3 vO;',
    color: 'float a_=acos(clamp(-normalize(vO).z,-1.,1.)), an_=atan(vO.y,vO.x); vec3 ir_=diffuseColor.rgb*.75*(.7+.35*sin(an_*37.)*sin(an_*11.+1.)+.5*smoothstep(.3,.17,a_)); vec3 bl_=mix(vec3(.74,.70,.66),vec3(.62,.36,.31),smoothstep(.55,1.15,a_)*.55); diffuseColor.rgb=mix(ir_,bl_,smoothstep(.385,.425,a_)); diffuseColor.rgb*=1.-.75*smoothstep(.31,.385,a_)*(1.-smoothstep(.39,.43,a_)); diffuseColor.rgb=mix(vec3(.004),diffuseColor.rgb,smoothstep(.145,.17,a_)); diffuseColor.rgb*=.55+.45*smoothstep(.5,-.35,vO.y);' });
  ojos = new THREE.InstancedMesh(g, m, 16); ojos.instanceMatrix.setUsage(THREE.DynamicDrawUsage); ojos.frustumCulled = false; ojos.count = 0; ojos.libres = Array.from({ length: 8 }, (_, i) => i); ojos.setColorAt(0, new THREE.Color(1, 1, 1)); escena.add(ojos); return ojos;
}
const m4 = new THREE.Matrix4(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), va = V(), vb = V(), NADA = new THREE.Matrix4().makeScale(0, 0, 0);

export class Rostro {
  constructor(escena, nombre) {
    this.id = IDENTIDAD[nombre] || 'D'; this.d = modelo(this.id); this.malla = new THREE.Mesh(this.d.g, this.d.m); this.malla.matrixAutoUpdate = false; this.malla.frustumCulled = false; this.malla.receiveShadow = false; this.malla.name = 'rostro'; escena.add(this.malla); this.o = globos(escena); this.hueco = this.o.libres.shift() ?? -1; if (this.hueco >= 0) { this.o.setColorAt(this.hueco * 2, this.d.iris); this.o.setColorAt(this.hueco * 2 + 1, this.d.iris); this.o.instanceColor.needsUpdate = true; this.o.count = 16; for (const i of [0, 1]) this.o.setMatrixAt(this.hueco * 2 + i, NADA); }
    this.t = Math.random() * 9; this.parpadeo = 1 + Math.random() * 3; this.cierre = 0; this.salto = 0; this.az = V(); this.mira = V(); this.m = Object.fromEntries(D.c.morfos.map((k) => [k, 0])); this.habla = 0; this.escala = 1;
  }
  // e: { p, q (hueso de la cabeza), cam, foco (punto o null), dolor 0..1, esfuerzo 0..1, caido, fuera, alerta }
  paso(e, dt) {
    this.t += dt; const { malla, d, m } = this, dist = e.cam.distanceTo(e.p), cerca = dist < LEJOS; malla.matrix.compose(e.p, e.q, va.set(1, 1, 1)); malla.matrixWorldNeedsUpdate = true; malla.geometry = cerca ? d.g : d.lejos; if (cerca && !malla.morphTargetInfluences) malla.updateMorphTargets(); if (!cerca) malla.morphTargetInfluences = undefined;
    // Sol directo o sombra: un solo rayo cada 0,25 s evita el dentado del mapa de sombras sobre la piel
    if ((this.rayo = (this.rayo ?? 0) - dt) <= 0) { this.rayo = 0.25; this.sol = e.alSol(va.set(0, 0.12, -0.12).applyQuaternion(e.q).add(e.p)) ? 1 : 0; } const us = d.m.userData.uniformes.uSol; us.value = acercar(us.value, this.sol, 7, dt);
    // Mirada: fija el punto de interés con sacudidas breves, sin salir del rango del ojo
    if ((this.salto -= dt) <= 0) { this.salto = 0.35 + Math.random() * (e.alerta ? 0.7 : 2.2); this.az.set((Math.random() - 0.5) * (e.foco ? 0.05 : 0.5), (Math.random() - 0.5) * (e.foco ? 0.04 : 0.2), 0); if (Math.random() < 0.12) this.parpadeo = 0; }
    let gx = this.az.x, gy = this.az.y; if (e.foco) { va.copy(e.foco).sub(e.p).applyQuaternion(qa.copy(e.q).invert()).sub(vb.set(0, 0.125, -0.09)); if (va.z < -0.1) { gx += Math.atan2(-va.x, -va.z); gy += Math.atan2(va.y, Math.hypot(va.x, va.z)); } } if (e.caido) { gx *= 0.4; gy = gy * 0.4 + 0.08; } gx = lim(gx, -0.55, 0.55); gy = lim(gy, -0.38, 0.3); this.mira.x = acercar(this.mira.x, gx, 45, dt); this.mira.y = acercar(this.mira.y, gy, 45, dt);
    // Parpadeo: cierra en 70 ms y abre en 130 ms
    if ((this.parpadeo -= dt) <= 0) { this.parpadeo = (e.caido ? 1.2 : 2) + Math.random() * 4; this.cierre = 0.2; } this.cierre = Math.max(0, this.cierre - dt); const b = this.cierre > 0.13 ? (0.2 - this.cierre) / 0.07 : this.cierre / 0.13, bajo = lim(-this.mira.y * 1.1), base = e.fuera ? 1 : e.caido ? 0.38 : 0.06 + 0.3 * e.dolor; const parp = lim(Math.max(b, base + bajo * 0.45));
    this.habla = Math.max(0, this.habla - dt); const voz = this.habla > 0 ? 0.16 + 0.3 * Math.abs(Math.sin(this.t * 11) * Math.sin(this.t * 6.3 + 1)) : 0, jadeo = e.fuera ? 0.12 : (e.caido ? 0.16 : 0.22 * e.esfuerzo) * (0.6 + 0.4 * Math.sin(this.t * (e.caido ? 2.2 : 4.2)));
    const ir = (k, v, r = 9) => (m[k] = acercar(m[k], v, r, dt)); m.parpI = m.parpD = parp; ir('dolor', e.fuera ? 0 : lim(e.dolor)); ir('cejas', e.fuera ? 0 : e.alerta ? 0.55 : 0.05); ir('alza', e.fuera || e.alerta ? 0 : 0.12 + (this.habla > 0 ? 0.35 : 0)); ir('boca', Math.max(voz, jadeo), 22); ir('aprieta', e.alerta && !voz ? 0.4 : 0);
    if (cerca) D.c.morfos.forEach((k, i) => (malla.morphTargetInfluences[i] = m[k]));
    if (this.hueco >= 0) { for (const i of [0, 1]) { if (dist > 22) m4.copy(NADA); else { qb.setFromEuler(new THREE.Euler(this.mira.y, this.mira.x, 0, 'YXZ')).premultiply(e.q); m4.compose(va.copy(d.ojos[i]).applyQuaternion(e.q).add(e.p), qb, vb.setScalar(d.radio)); } this.o.setMatrixAt(this.hueco * 2 + i, m4); } this.o.instanceMatrix.needsUpdate = true; }
  }
  visible(v) { this.malla.visible = v; }
  quitar() { this.malla.removeFromParent(); if (this.hueco >= 0) { for (const i of [0, 1]) this.o.setMatrixAt(this.hueco * 2 + i, NADA); this.o.instanceMatrix.needsUpdate = true; this.o.libres.push(this.hueco); this.hueco = -1; } }
}
