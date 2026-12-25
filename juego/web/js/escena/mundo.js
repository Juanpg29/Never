// Escenario: terreno, edificios con interiores, puertas, vidrios, muelle, props, colisiones y rayos.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, mat, fbm, lim, mez, suave, uvMundo, semilla } from './base.js';
import { Rejilla } from '../nucleo/ruta.js';

export const PISO = 1.5, LADO = 96, MUELLE = { x0: 11.8, x1: 15.2, z0: 21, z1: 42, y: 1.0 }, SALIDA = { x: 13.5, z: 38, r: 5.5 };
const CASAS = [
  { x0: -9, z0: -8, x1: 9, z1: 4, alto: 3.3, piel: 'muro' },
  { x0: -33, z0: -7, x1: -24, z1: 2, alto: 3, piel: 'muro' },
  { x0: 22, z0: -15, x1: 32, z1: -5, alto: 4.2, piel: 'lamina' },
];
export const SITIOS = [
  { x: 6.5, z: -5.8, nombre: 'Sala de bombas' }, { x: -30.5, z: -4.6, nombre: 'Casa azul' }, { x: 29.5, z: -11.5, nombre: 'Almacén' },
  { x: -7, z: -33, nombre: 'Claro del bosque' }, { x: 30, z: 13.6, nombre: 'Patio de carga' },
];

export class Mundo {
  constructor(escena, T) {
    this.escena = escena; this.T = T; this.cajas = []; this.puertas = []; this.vidrios = []; this.lamparas = []; this.sueltos = []; this.arboles = [];
    this.azar = semilla(11); this.capas = {};
    CASAS.forEach((c, i) => { U.uCasas.value[i].set(c.x0, c.z0, c.x1, c.z1); U.uTechos.value.setComponent(i, PISO + c.alto + 0.05); });
    this.M = {
      muro: mat({ ...T.muro }), lamina: mat({ ...T.lamina, metalness: 0.35, color: 0x9fb0ad }), concreto: mat({ ...T.concreto }), madera: mat({ ...T.madera }),
      azul: mat({ ...T.muro, color: 0x7fa3ad }), contA: mat({ ...T.lamina, color: 0xb4532f, metalness: 0.3 }), contB: mat({ ...T.lamina, color: 0x3c6c74, metalness: 0.3 }),
      metal: mat({ color: 0x5a5f60, metalness: 0.85, roughness: 0.42, normalMap: T.concreto.normalMap }), piel: mat({ ...T.tela, color: 0x59606a }),
      foco: mat({ color: 0xfff1d8, emissive: 0xffd9a0, emissiveIntensity: 4 }),
      vidrio: new THREE.MeshStandardMaterial({ color: 0xa9c4c2, transparent: true, opacity: 0.24, roughness: 0.04, metalness: 0.2, envMapIntensity: 1.4, side: THREE.DoubleSide, depthWrite: false }),
    };
    this.terreno(); this.edificios(); this.muelle(); this.exteriores(); this.muebles();
    for (const k in this.capas) {
      const m = new THREE.Mesh(mergeGeometries(this.capas[k]), this.M[k]); m.castShadow = k !== 'foco'; m.receiveShadow = true; escena.add(m);
    }
    this.capas = null;
  }

  // ---------- terreno
  altura(x, z) {
    let h = PISO + (fbm(x * 0.06 + 20, z * 0.06 + 20, 4) - 0.5) * 2.2 + suave(-18, -46, z) * 3.2;
    h = mez(h, -3 + (fbm(x * 0.1, z * 0.1, 2) - 0.5), suave(15, 41, z));
    for (const c of CASAS) {
      const d = Math.hypot(Math.max(c.x0 - x, 0, x - c.x1), Math.max(c.z0 - z, 0, z - c.z1)); h = mez(PISO - 0.02, h, suave(1.2, 6, d));
    }
    const d = Math.hypot(Math.max(23 - x, 0, x - 37), Math.max(7 - z, 0, z - 19)); return mez(PISO, h, suave(0.5, 5, d));
  }
  casaEn(x, z) { return CASAS.findIndex((c) => x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1); }
  suelo(x, z) {
    if (this.casaEn(x, z) >= 0) return PISO + 0.03;
    const h = this.altura(x, z);
    return x > MUELLE.x0 && x < MUELLE.x1 && z > MUELLE.z0 && z < MUELLE.z1 ? Math.max(h, MUELLE.y) : h;
  }
  superficie(x, z) {
    const c = this.casaEn(x, z); if (c >= 0) return c === 1 ? 'madera' : 'concreto';
    const h = this.altura(x, z);
    if (x > MUELLE.x0 && x < MUELLE.x1 && z > MUELLE.z0 && h < MUELLE.y) return 'madera';
    if (h < 0.02) return 'agua'; return this.pasto(x, z) > 0.35 ? 'hierba' : h < 1.1 || z > 14 ? 'arena' : 'tierra';
  }
  pasto(x, z) {
    let p = suave(0.36, 0.56, fbm(x * 0.09 + 5, z * 0.09, 3)) * suave(17, 9, z);
    for (const c of CASAS) p *= suave(0.4, 2.2, Math.hypot(Math.max(c.x0 - x, 0, x - c.x1), Math.max(c.z0 - z, 0, z - c.z1)));
    return p * suave(0.2, 2, Math.hypot(Math.max(23 - x, 0, x - 37), Math.max(7 - z, 0, z - 19)));
  }
  terreno() {
    const n = 192, L = 200, g = new THREE.PlaneGeometry(L, L, n, n).rotateX(-Math.PI / 2), p = g.attributes.position, m = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) {
      // Más detalle en la zona jugable: la malla se comprime hacia el centro
      const s = (v) => { const t = v / (L / 2); return Math.sign(t) * (Math.abs(t) * 0.42 + 0.58 * Math.abs(t) ** 3) * (L / 2); };
      const x = s(p.getX(i)), z = s(p.getZ(i)); p.setXYZ(i, x, this.altura(x, z), z); m[i] = suave(19, 10, z + (fbm(x * 0.3, z * 0.3, 2) - 0.5) * 8);
    }
    g.setAttribute('tierra', new THREE.BufferAttribute(m, 1)); g.computeVertexNormals(); uvMundo(g, 3.2);
    const M = mat({ ...this.T.arena }, {
      cabVert: 'attribute float tierra; varying float vT;', vertice: 'vT=tierra;', cabFrag: 'varying float vT; uniform sampler2D uTierra; uniform float uTiempo;',
      color: `{ vec3 t1=texture2D(uTierra,vMapUv*1.3).rgb; vec3 t2=texture2D(uTierra,vMapUv*.21).rgb; vec3 t_=t1*(.95+t2*3.4);
        float o=smoothstep(.35,.65,vT+(t1.g-.15)*1.2); vec3 ar=diffuseColor.rgb*(.82+.4*texture2D(map,vMapUv*.13).r);
        float hum=smoothstep(.55,-.1,vMundo.y); diffuseColor.rgb=mix(ar*(1.-.5*hum),t_,o);
        // Cáusticas: la luz que las olas concentran sobre el fondo
        if(vMundo.y<.02){ vec2 q=vMundo.xz*2.1,i_=q; float c_=0.; for(int k=0;k<3;k++){ float t=uTiempo*.8*(1.-.3*float(k)); i_=q+vec2(cos(t-i_.x)+sin(t+i_.y),sin(t-i_.y)+cos(t+i_.x)); c_+=1./length(vec2(sin(i_.x+t),cos(i_.y+t))*9.+.6); } diffuseColor.rgb*=1.+1.5*pow(clamp(c_*.55,0.,1.6),1.6)*smoothstep(.02,-.25,vMundo.y)*smoothstep(-2.4,-.5,vMundo.y); } }`,
      rug: 'roughnessFactor*=1.-.55*smoothstep(.4,0.,vMundo.y);',
    });
    M.userData.uniformes = { uTierra: { value: this.T.tierra.map } };
    // 9 trozos que comparten vértices: lo que queda fuera de la vista no se dibuja
    const K = 3, I = Array.from({ length: K * K }, () => []), ix = g.index.array, c = (v) => Math.min(K - 1, Math.floor((v / (n + 1)) * K)); for (let i = 0; i < ix.length; i += 6) { const v = ix[i]; I[c(Math.floor(v / (n + 1))) * K + c(v % (n + 1))].push(...ix.subarray(i, i + 6)); }
    for (const l of I) { const h = new THREE.BufferGeometry(); Object.assign(h.attributes, g.attributes); h.setIndex(l); const b = new THREE.Box3(), q = new THREE.Vector3(); for (const v of l) b.expandByPoint(q.fromBufferAttribute(p, v)); h.boundingBox = b; h.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); const t = new THREE.Mesh(h, M); t.receiveShadow = true; this.escena.add(t); }
    // Altura y pasto en una textura para agua y vegetación
    const q = 192, d = new Float32Array(q * q * 4);
    for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) { const x = ((i + 0.5) / q - 0.5) * 128, z = ((j + 0.5) / q - 0.5) * 128, k = (j * q + i) * 4; d[k] = this.altura(x, z); d[k + 1] = this.pasto(x, z); d[k + 3] = 1; }
    const h = new Uint16Array(d.length); for (let i = 0; i < d.length; i++) h[i] = THREE.DataUtils.toHalfFloat(d[i]);
    this.mapaAltura = new THREE.DataTexture(h, q, q, THREE.RGBAFormat, THREE.HalfFloatType); this.mapaAltura.magFilter = this.mapaAltura.minFilter = THREE.LinearFilter; this.mapaAltura.needsUpdate = true;
  }

  // ---------- piezas
  capa(k, g, escala) { (this.capas[k] ||= []).push(uvMundo(g.index ? g.toNonIndexed() : g, escala)); }
  caja(k, x0, y0, z0, x1, y1, z1, { solido = true, tipo, escala = k === 'muro' || k === 'azul' ? 3.7 : undefined } = {}) {
    this.capa(k, new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), escala);
    if (solido) return this.solido(x0, y0, z0, x1, y1, z1, tipo || { lamina: 'metal', contA: 'metal', contB: 'metal', metal: 'metal', madera: 'madera' }[k] || 'concreto');
  }
  solido(x0, y0, z0, x1, y1, z1, tipo, extra = {}) { const c = { x0, y0, z0, x1, y1, z1, tipo, activa: true, ...extra }; this.cajas.push(c); return c; }

  // Muro recto a lo largo de x o z, con huecos [centro, ancho, 'puerta'|'ventana'|'libre']
  muro(k, eje, fijo, a, b, y, alto, huecos = [], g = 0.22) {
    const pon = (u0, u1, y0, y1) => { if (u1 - u0 < 0.01) return; eje === 'x' ? this.caja(k, u0, y0, fijo - g / 2, u1, y1, fijo + g / 2) : this.caja(k, fijo - g / 2, y0, u0, fijo + g / 2, y1, u1); };
    let u = a;
    for (const [c, w, tipo] of [...huecos].sort((p, q) => p[0] - q[0])) {
      const i = c - w / 2, f = c + w / 2, sup = tipo === 'ventana' ? 2.15 : tipo === 'libre' ? 3 : 2.15;
      pon(u, i, y, y + alto); if (alto > sup) pon(i, f, y + sup, y + alto);
      if (tipo === 'ventana') {
        pon(i, f, y, y + 0.95);
        const m = (x0, x1, y0, y1, e = 0.07) => (eje === 'x' ? this.caja('madera', x0, y0, fijo - e, x1, y1, fijo + e, { solido: false }) : this.caja('madera', fijo - e, y0, x0, fijo + e, y1, x1, { solido: false }));
        m(i, f, y + 0.95, y + 1, 0.15); m(i, f, y + 2.1, y + 2.15); m(i, i + 0.05, y + 1, y + 2.1); m(f - 0.05, f, y + 1, y + 2.1);
        this.vidrio(eje, fijo, i + 0.05, f - 0.05, y + 1, y + 2.1);
      }
      if (tipo === 'puerta') this.puerta(eje, fijo, i, f, y);
      u = f;
    }
    pon(u, b, y, y + alto);
  }
  vidrio(eje, fijo, a, b, y0, y1) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(b - a, y1 - y0), this.M.vidrio.clone());
    m.position.set(eje === 'x' ? (a + b) / 2 : fijo, (y0 + y1) / 2, eje === 'x' ? fijo : (a + b) / 2); if (eje === 'z') m.rotation.y = Math.PI / 2; this.escena.add(m);
    const e = 0.02, v = { malla: m, vida: 2, eje, a, b, y0, y1, fijo };
    v.caja = eje === 'x' ? this.solido(a, y0, fijo - e, b, y1, fijo + e, 'vidrio', { transparente: true, vidrio: v }) : this.solido(fijo - e, y0, a, fijo + e, y1, b, 'vidrio', { transparente: true, vidrio: v });
    this.vidrios.push(v);
  }
  puerta(eje, fijo, i, f, y) {
    const w = f - i - 0.02, g = [new THREE.BoxGeometry(w, 2.1, 0.05).translate(w / 2, 1.05, 0)];
    for (const [cy, h] of [[0.55, 0.7], [1.5, 0.8]]) for (const s of [-1, 1]) g.push(new THREE.BoxGeometry(w - 0.26, h, 0.02).translate(w / 2, cy, s * 0.028));
    const p = new THREE.Group(), hoja = new THREE.Mesh(uvMundo(mergeGeometries(g.map((q) => q.toNonIndexed())), 1), this.M.madera), pomo = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.1, 3, 8).rotateZ(Math.PI / 2), this.M.metal);
    pomo.position.set(w - 0.1, 1.02, 0.06); const p2 = pomo.clone(); p2.position.z = -0.06; hoja.castShadow = hoja.receiveShadow = true; p.add(hoja, pomo, p2);
    p.position.set(eje === 'x' ? i + 0.01 : fijo, y + 0.03, eje === 'x' ? fijo : i + 0.01); const giro = eje === 'x' ? 0 : -Math.PI / 2; p.rotation.y = giro; this.escena.add(p);
    const e = 0.04, d = { grupo: p, giro, abierta: 0, meta: 0, x: eje === 'x' ? (i + f) / 2 : fijo, z: eje === 'x' ? fijo : (i + f) / 2, eje, y };
    d.caja = eje === 'x' ? this.solido(i, y, fijo - e, f, y + 2.13, fijo + e, 'madera', { puerta: d }) : this.solido(fijo - e, y, i, fijo + e, y + 2.13, f, 'madera', { puerta: d }); this.puertas.push(d);
  }
  usarPuerta(d, desde) {
    if (d.meta) d.meta = 0; else { const lado = d.eje === 'x' ? desde.z - d.z : desde.x - d.x; d.meta = (lado > 0 ? 1 : -1) * (d.eje === 'x' ? 1 : -1) * 1.75; }
  }
  lampara(x, y, z, potencia = 1) {
    this.caja('metal', x - 0.32, y - 0.05, z - 0.09, x + 0.32, y, z + 0.09, { solido: false });
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.03, 0.12), this.M.foco.clone()); parcheClon(m.material, this.M.foco); m.position.set(x, y - 0.065, z); this.escena.add(m);
    const luz = new THREE.PointLight(0xffc98a, 9 * potencia, 11, 1.8); luz.position.set(x, y - 0.25, z); this.escena.add(luz);
    const l = { x, y, z, malla: m, luz, viva: true, base: 9 * potencia, fase: x * 3.1 }; l.caja = this.solido(x - 0.32, y - 0.09, z - 0.1, x + 0.32, y, z + 0.1, 'vidrio', { lampara: l, transparente: true }); this.lamparas.push(l);
  }

  edificios() {
    const [E, C, A] = CASAS, y = PISO;
    // Estación de bombeo: tres salas, cuatro accesos
    this.muro('muro', 'x', E.z1, E.x0, E.x1, y, E.alto, [[-5, 1.1, 'puerta'], [-1.8, 1.5, 'ventana'], [5, 1.7, 'ventana']]);
    this.muro('muro', 'x', E.z0, E.x0, E.x1, y, E.alto, [[-5, 1.6, 'ventana'], [2.4, 1.1, 'puerta']]);
    this.muro('muro', 'z', E.x0, E.z0, E.z1, y, E.alto, [[-2.4, 1.7, 'ventana']]);
    this.muro('muro', 'z', E.x1, E.z0, E.z1, y, E.alto, [[1, 1.1, 'puerta'], [-5, 1.4, 'ventana']]);
    this.muro('muro', 'z', 0, E.z0, E.z1, y, E.alto, [[1.3, 1.1, 'puerta'], [-6.2, 1.2, 'libre']], 0.16);
    this.muro('muro', 'x', -2, 0, E.x1, y, E.alto, [[6.8, 1.1, 'puerta']], 0.16);
    this.muro('azul', 'x', C.z1, C.x0, C.x1, y, C.alto, [[-28.5, 1.1, 'puerta'], [-31, 1.3, 'ventana'], [-26, 1.3, 'ventana']]);
    this.muro('azul', 'x', C.z0, C.x0, C.x1, y, C.alto, [[-29.5, 1.5, 'ventana']]);
    this.muro('azul', 'z', C.x0, C.z0, C.z1, y, C.alto, [[-4, 1.2, 'ventana']]);
    this.muro('azul', 'z', C.x1, C.z0, C.z1, y, C.alto, [[-1.6, 1.1, 'puerta'], [-5, 1.2, 'ventana']]);
    this.muro('azul', 'x', -2.6, C.x0, -28, y, C.alto, [[-29.4, 1.1, 'libre']], 0.14);
    this.muro('lamina', 'x', A.z1, A.x0, A.x1, y, A.alto, [[25.5, 1.8, 'ventana'], [30, 1.1, 'puerta']], 0.12);
    this.muro('lamina', 'x', A.z0, A.x0, A.x1, y, A.alto, [], 0.12);
    this.muro('lamina', 'z', A.x0, A.z0, A.z1, y, A.alto, [[-10, 3.2, 'libre']], 0.12);
    this.muro('lamina', 'z', A.x1, A.z0, A.z1, y, A.alto, [[-8, 1.6, 'ventana']], 0.12);
    for (const [c, k] of [[E, 'concreto'], [C, 'madera'], [A, 'concreto']]) {
      this.caja(k, c.x0 - 0.12, y - 0.5, c.z0 - 0.12, c.x1 + 0.12, y + 0.03, c.z1 + 0.12, { solido: false });
      this.caja(c === E ? 'concreto' : 'lamina', c.x0 - 0.5, y + c.alto, c.z0 - 0.5, c.x1 + 0.5, y + c.alto + 0.2, c.z1 + 0.5, { tipo: 'concreto' });
      if (c === E) for (const [a, b, d, e] of [[c.x0 - 0.5, c.z0 - 0.5, c.x1 + 0.5, c.z0 - 0.3], [c.x0 - 0.5, c.z1 + 0.3, c.x1 + 0.5, c.z1 + 0.5], [c.x0 - 0.5, c.z0 - 0.5, c.x0 - 0.3, c.z1 + 0.5], [c.x1 + 0.3, c.z0 - 0.5, c.x1 + 0.5, c.z1 + 0.5]]) this.caja('muro', a, y + c.alto + 0.2, b, d, y + c.alto + 0.6, e, { solido: false });
      for (let x = c.x0 + 1.5; x < c.x1; x += 2.4) this.caja(c === E ? 'concreto' : 'madera', x - 0.07, y + c.alto - 0.2, c.z0, x + 0.07, y + c.alto, c.z1, { solido: false });
    }
    this.lampara(-4.6, y + 3.05, -2); this.lampara(4.6, y + 3.05, 1); this.lampara(4.6, y + 3.05, -5); this.lampara(-27, y + 2.75, -3); this.lampara(27, y + 3.95, -10, 1.6);
  }
  muelle() {
    const { x0, x1, z0, z1, y } = MUELLE;
    for (let z = z0; z < z1; z += 0.32) this.caja('madera', x0, y - 0.07, z, x1, y, z + 0.29, { solido: false, escala: 1.4 });
    this.solido(x0, y - 0.1, z0 + 6, x1, y - 0.01, z1, 'madera');
    for (let z = 27; z <= z1; z += 3) for (const x of [x0 - 0.1, x1 + 0.1]) { this.capa('madera', new THREE.CylinderGeometry(0.13, 0.15, 5, 9).translate(x, y - 1.7, z), 1); this.solido(x - 0.13, y - 2, z - 0.13, x + 0.13, y + 0.8, z + 0.13, 'madera'); }
    // Lancha de extracción
    const f = new THREE.Shape(); f.moveTo(-1.05, 2.5); f.lineTo(-1.1, -0.8); f.quadraticCurveTo(-0.9, -2.6, 0, -3.4); f.quadraticCurveTo(0.9, -2.6, 1.1, -0.8); f.lineTo(1.05, 2.5); f.closePath();
    const h = new THREE.Path(); h.moveTo(-0.85, 2.2); h.lineTo(-0.9, -0.7); h.quadraticCurveTo(-0.7, -2.2, 0, -2.8); h.quadraticCurveTo(0.7, -2.2, 0.9, -0.7); h.lineTo(0.85, 2.2); h.closePath();
    const piso = f.clone(); f.holes.push(h); const ex = (s, d, y1) => new THREE.ExtrudeGeometry(s, { depth: d, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }).rotateX(Math.PI / 2).translate(0, y1, 0);
    const casco = uvMundo(mergeGeometries([ex(f, 0.8, 0.7), ex(piso, 0.25, 0.1)].map((g) => (g.index ? g.toNonIndexed() : g))), 1.5);
    this.lancha = new THREE.Group(); const c = new THREE.Mesh(casco, mat({ color: 0xd8d2c2, roughness: 0.42, normalMap: this.T.concreto.normalMap })); this.lancha.add(c);
    const cab = new THREE.Mesh(uvMundo(new THREE.BoxGeometry(1.1, 0.75, 0.6).translate(0, 0.75, 0).toNonIndexed(), 1), this.M.contA); const mot = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.4, 4, 12).translate(0, 0.8, 2.6), this.M.metal); this.lancha.add(cab, mot);
    this.lancha.traverse((o) => (o.castShadow = o.receiveShadow = true)); this.lancha.position.set(17, 0, 37); this.escena.add(this.lancha);
  }
  exteriores() {
    const y = PISO;
    const cont = (k, x, z, largo, girado, y0 = y) => { const a = girado ? 1.22 : largo / 2, b = girado ? largo / 2 : 1.22; this.caja(k, x - a, y0, z - b, x + a, y0 + 2.6, z + b, { escala: 1.6 }); for (const i of [-1, 1]) for (const j of [-1, 1]) this.caja('metal', x + i * a - 0.08, y0 - 0.02, z + j * b - 0.08, x + i * a + 0.08, y0 + 2.64, z + j * b + 0.08, { solido: false }); };
    cont('contA', 27, 9.5, 6, false); cont('contB', 34.5, 12, 6, true); cont('contB', 26, 16.5, 6, false); cont('contA', 25.4, 9.6, 6, false, y + 2.62);
    // Muretes y barreras: rutas con y sin cobertura
    for (const [x, z, w, d, h] of [[-14, 9, 3.4, 0.4, 1.05], [-3, 10.5, 2.6, 0.4, 1.05], [6, 11.5, 3, 0.4, 0.95], [15, 2, 0.4, 3, 1.05], [15.5, -9, 0.4, 2.6, 1.05], [-16, -3, 0.4, 3.2, 1.05], [-19, 5, 2.4, 0.4, 1], [2, -13, 3.2, 0.4, 1.05], [-13, -16, 2.6, 0.4, 1.05], [17, 13, 2.6, 0.4, 1], [10, 19, 2.4, 0.4, 0.95], [20, 20.5, 2.2, 0.4, 0.95], [-26, 9, 3, 0.4, 1.05], [19, -20, 3, 0.4, 1.05]]) { const s = this.altura(x, z); this.caja('concreto', x - w / 2, s - 0.6, z - d / 2, x + w / 2, s + h, z + d / 2); }
    // Tubería de la estación
    this.capa('metal', new THREE.CylinderGeometry(0.28, 0.28, 11, 16).rotateZ(Math.PI / 2).translate(14.6, y + 0.55, -6.4), 1.5); this.solido(9.1, y + 0.27, -6.7, 20.1, y + 0.83, -6.1, 'metal');
    for (const x of [11, 14.5, 18]) this.caja('concreto', x - 0.25, y - 0.5, -6.8, x + 0.25, y + 0.35, -6);
    // Árboles: troncos con colisión; la copa la dibuja vegetacion.js
    const r = this.azar, lejos = (x, z, d) => this.arboles.every((a) => Math.hypot(a.x - x, a.z - z) > d) && this.cajas.every((c) => x < c.x0 - 1.3 || x > c.x1 + 1.3 || z < c.z0 - 1.3 || z > c.z1 + 1.3);
    const pon = (n, x0, x1, z0, z1, tipo, d) => { for (let i = 0, k = 0; i < n && k < 900; k++) { const x = mez(x0, x1, r()), z = mez(z0, z1, r()); if (!lejos(x, z, d) || SITIOS.some((s) => Math.hypot(s.x - x, s.z - z) < 3) || Math.hypot(x + 30, z - 18) < 4 || (Math.abs(x - 13.5) < 4 && z > 14)) continue; this.arboles.push({ x, z, tipo, e: 0.8 + r() * 0.45, g: r() * 6.28 }); i++; } };
    pon(13, -44, 44, 9, 21, 'palma', 5); pon(5, -20, 20, 5, 12, 'palma', 5); pon(44, -46, 46, -46, -17, 'arbol', 3.1); pon(10, -46, -36, -16, 10, 'arbol', 3.4); pon(7, 35, 46, -14, 4, 'arbol', 3.4);
    for (const a of this.arboles) { const s = this.altura(a.x, a.z), g = a.tipo === 'palma' ? 0.17 : 0.24 * a.e; this.solido(a.x - g, s - 1, a.z - g, a.x + g, s + 5, a.z + g, 'madera'); }
  }
  suelta(obj, x, z, r, masa, tipo, vida, y = null) {
    obj.position.set(x, y ?? this.suelo(x, z), z); obj.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); this.escena.add(obj);
    const b = new THREE.Box3().setFromObject(obj), s = { obj, r, masa, tipo, vida, max: vida, v: new THREE.Vector3(), giro: 0, alto: b.max.y - b.min.y, fijoY: y }; s.caja = this.solido(b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z, tipo, { suelto: s }); s.hx = (b.max.x - b.min.x) / 2; s.hz = (b.max.z - b.min.z) / 2; this.sueltos.push(s); return s;
  }
  muebles() {
    const y = PISO + 0.03, M = this.M, cajon = (l) => { const g = [new THREE.BoxGeometry(l * 0.94, l * 0.94, l * 0.94).translate(0, l / 2, 0)], b = l * 0.09; for (const i of [-1, 1]) for (const j of [-1, 1]) { const a = i * (l - b) / 2, c = j * (l - b) / 2; g.push(new THREE.BoxGeometry(b, l, b).translate(a, l / 2, c), new THREE.BoxGeometry(l, b, b).translate(0, l / 2 + a, c), new THREE.BoxGeometry(b, b, l).translate(a, l / 2 + c, 0)); } return new THREE.Mesh(uvMundo(mergeGeometries(g.map((q) => q.toNonIndexed())), 0.9), M.madera); };
    // Mesas y estantes fijos
    const mesa = (x, z, w, d, h = 0.78) => { this.caja('madera', x - w / 2, y + h - 0.05, z - d / 2, x + w / 2, y + h, z + d / 2); for (const i of [-1, 1]) for (const j of [-1, 1]) this.caja('madera', x + i * (w / 2 - 0.06) - 0.03, y, z + j * (d / 2 - 0.06) - 0.03, x + i * (w / 2 - 0.06) + 0.03, y + h - 0.05, z + j * (d / 2 - 0.06) + 0.03, { solido: false }); };
    const estante = (x, z, w, d) => { for (const h of [0.1, 0.7, 1.3, 1.9]) this.caja('metal', x - w / 2, y + h, z - d / 2, x + w / 2, y + h + 0.035, z + d / 2, { solido: false }); for (const i of [-1, 1]) for (const j of [-1, 1]) this.caja('metal', x + i * w / 2 - 0.02, y, z + j * d / 2 - 0.02, x + i * w / 2 + 0.02, y + 2, z + j * d / 2 + 0.02, { solido: false }); this.solido(x - w / 2, y, z - d / 2, x + w / 2, y + 2, z + d / 2, 'metal'); for (let k = 0; k < 7; k++) { const a = this.azar(), h = [0.135, 0.735, 1.335][k % 3], s = 0.1 + a * 0.12; const px = x + (this.azar() - 0.5) * (w - 0.35), pz = z + (this.azar() - 0.5) * (d - 0.3); this.caja(['contA', 'piel', 'madera'][k % 3], px - s, y + h, pz - s * 0.7, px + s, y + h + s * 1.8, pz + s * 0.7, { solido: false, escala: 1 }); } };
    mesa(-6.8, -4.6, 1.8, 0.9); mesa(3.4, 2.9, 2, 0.8); mesa(-27, -5.6, 1.7, 0.8); mesa(25.5, -13.8, 2.6, 0.9, 0.9); estante(-8.5, 1.4, 0.5, 2); estante(8.5, -7, 0.5, 1.4); estante(-32.5, 0, 0.5, 2); estante(30.8, -6.8, 1.6, 0.5); estante(24, -14.5, 1.6, 0.5);
    // Bombas: volumen industrial en la sala
    for (const x of [2, 4]) { this.capa('metal', new THREE.CapsuleGeometry(0.42, 0.9, 6, 20).rotateX(Math.PI / 2).translate(x, y + 0.62, -6.6), 1); this.capa('contB', new THREE.CylinderGeometry(0.13, 0.13, 2.6, 14).translate(x, y + 1.95, -6.9), 1); this.caja('concreto', x - 0.4, y, -7.4, x + 0.4, y + 0.22, -5.8, { solido: false }); this.solido(x - 0.45, y, -7.6, x + 0.45, y + 1.05, -5.7, 'metal'); }
    for (const [x, z, l] of [[-3.3, -7.2, 0.8], [-1.2, 3.1, 0.7], [7.9, 3, 0.8], [24, -6.2, 1], [25.2, -6.3, 0.9], [28.7, -14, 1], [31, 9.4, 0.9], [22.5, 13, 1], [-24.8, 4, 0.9], [-10.7, 1, 0.8], [18.5, 8, 0.9], [-36, 1.5, 0.8], [10.5, 23, 0.8]]) this.suelta(cajon(l), x, z, l * 0.55, 5, 'madera', 90);
    const p = [[0, 0], [0.26, 0], [0.29, 0.03], [0.27, 0.06], [0.28, 0.28], [0.3, 0.3], [0.28, 0.32], [0.28, 0.58], [0.3, 0.6], [0.28, 0.62], [0.27, 0.84], [0.29, 0.87], [0.26, 0.9], [0, 0.88]].map((q) => new THREE.Vector2(...q)), gb = uvMundo(new THREE.LatheGeometry(p, 22).toNonIndexed(), 1);
    for (const [x, z, k] of [[-8, 5.6, 'contB'], [10.4, -1.6, 'contA'], [20.8, -7, 'contB'], [20.9, -12.6, 'contA'], [-23, 0.6, 'contB'], [33, 17, 'contA'], [29.4, 10.8, 'contB'], [-12, -9.5, 'contA']]) this.suelta(new THREE.Mesh(gb, M[k]), x, z, 0.3, 2.4, 'metal', 1e9);
    const silla = uvMundo(mergeGeometries([[0.42, 0.04, 0.42, 0, 0.46, 0], [0.42, 0.34, 0.03, 0, 0.8, 0.2], ...[-1, 1].flatMap((i) => [[0.035, 0.98, 0.035, i * 0.19, 0.49, 0.2], [0.035, 0.46, 0.035, i * 0.19, 0.23, -0.19]])].map(([a, b, c, x, h, z]) => new THREE.BoxGeometry(a, b, c).translate(x, h, z).toNonIndexed())), 0.7);
    for (const [x, z, g] of [[-6.4, -3.7, 0.4], [-7.6, -3.6, -0.5], [3.4, 2, 3], [-27.2, -4.7, 0.2]]) { const m = new THREE.Mesh(silla, M.madera); m.rotation.y = g; this.suelta(m, x, z, 0.28, 0.8, 'madera', 40); }
    // Objetos pequeños frágiles
    const gj = new THREE.LatheGeometry([[0, 0], [0.05, 0], [0.075, 0.07], [0.06, 0.15], [0.03, 0.19], [0.035, 0.23]].map((q) => new THREE.Vector2(...q)), 16), Mc = mat({ color: 0xc0632f, roughness: 0.35, side: THREE.DoubleSide }), Mb = mat({ color: 0x35604a, roughness: 0.12, metalness: 0.1 });
    for (const [x, z, h, m] of [[-7.3, -4.6, 0.78, Mc], [-6.4, -4.8, 0.78, Mb], [-6.1, -4.5, 0.78, Mb], [2.9, 2.9, 0.78, Mc], [4, 3, 0.78, Mb], [-27.4, -5.7, 0.78, Mc], [-26.6, -5.5, 0.78, Mb], [25, -13.8, 0.9, Mb], [26, -13.7, 0.9, Mc]]) this.suelta(new THREE.Mesh(gj, m), x, z, 0.07, 0.2, 'ceramica', 1, y + h);
  }

  // ---------- consultas
  prepararRutas() {
    const v = this.cajas.filter((c) => !c.puerta && !(c.suelto && (c.suelto.masa < 4 || c.suelto.fijoY)) && !c.transparente);
    this.rejilla = new Rejilla(LADO, 0.6, (x, z) => {
      const s = this.suelo(x, z); if (s < -0.55 || Math.abs(x) > 46.5 || z < -46.5 || z > 41.5) return true;
      return v.some((c) => c.y1 > s + 0.35 && c.y0 < s + 1.6 && x > c.x0 - 0.33 && x < c.x1 + 0.33 && z > c.z0 - 0.33 && z < c.z1 + 0.33);
    });
  }
  // Primer impacto de un rayo contra cajas y terreno
  rayo(o, d, max, { sinVidrio = false } = {}) {
    let t = max, hit = null, eje = 0;
    for (const c of this.cajas) {
      if (!c.activa || (sinVidrio && c.transparente)) continue;
      let a = 0, b = t, e = 0;
      for (let i = 0; i < 3 && a <= b; i++) {
        const oo = i === 0 ? o.x : i === 1 ? o.y : o.z, dd = i === 0 ? d.x : i === 1 ? d.y : d.z, m = i === 0 ? c.x0 : i === 1 ? c.y0 : c.z0, M = i === 0 ? c.x1 : i === 1 ? c.y1 : c.z1;
        if (Math.abs(dd) < 1e-9) { if (oo < m || oo > M) a = 1e9; continue; }
        let p = (m - oo) / dd, q = (M - oo) / dd; if (p > q) [p, q] = [q, p]; if (p > a) { a = p; e = i; } if (q < b) b = q;
      }
      if (a <= b && a > 0 && a < t) { t = a; hit = c; eje = e; }
    }
    let tierra = false;
    for (let s = 0.4, p = 0; s < t + 0.7; p = s, s += 0.7) {
      const q = Math.min(s, t), y = o.y + d.y * q; if (y > 9 && d.y >= 0) break;
      if (y < this.suelo(o.x + d.x * q, o.z + d.z * q)) { let a = p, b = q; for (let i = 0; i < 7; i++) { const m = (a + b) / 2; if (o.y + d.y * m < this.suelo(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; } t = b; tierra = true; break; }
      if (q === t) break;
    }
    if (tierra) { const x = o.x + d.x * t, z = o.z + d.z * t; return { t, tipo: this.superficie(x, z), n: new THREE.Vector3(0, 1, 0) }; }
    if (!hit) return null;
    const n = new THREE.Vector3(); n.setComponent(eje, d.getComponent(eje) > 0 ? -1 : 1); return { t, caja: hit, tipo: hit.tipo, n };
  }
  visible(a, b, opciones = { sinVidrio: true }) { const d = b.clone().sub(a), l = d.length(); return !this.rayo(a, d.divideScalar(l || 1), l - 0.05, opciones); }
  // Saca un círculo de las cajas y empuja los objetos sueltos
  chocar(p, r, alto, empuje = null) {
    const pie = p.y + 0.35, cab = p.y + alto;
    for (let k = 0; k < 2; k++) for (const c of this.cajas) {
      if (!c.activa || c.y1 < pie || c.y0 > cab || c.vidrio === 0) continue;
      const cx = lim(p.x, c.x0, c.x1), cz = lim(p.z, c.z0, c.z1), dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz; if (d2 >= r * r) continue;
      if (c.suelto?.fijoY) continue;
      let nx, nz, q; const d = Math.sqrt(d2);
      if (d > 1e-5) { nx = dx / d; nz = dz / d; q = r - d; } else { const l = [p.x - c.x0, c.x1 - p.x, p.z - c.z0, c.z1 - p.z], m = l.indexOf(Math.min(...l)); nx = [-1, 1, 0, 0][m]; nz = [0, 0, -1, 1][m]; q = l[m] + r; }
      if (c.suelto && empuje && c.suelto.masa < 4) { const s = c.suelto; s.v.x -= (nx * empuje) / s.masa; s.v.z -= (nz * empuje) / s.masa; }
      p.x += nx * q; p.z += nz * q;
    }
    p.x = lim(p.x, -46.5, 46.5); p.z = lim(p.z, -46.5, 41.6);
  }
  paso(dt, t, tormenta) {
    for (const d of this.puertas) {
      if (d.abierta === d.meta) continue; const v = d.meta - d.abierta; d.abierta = Math.abs(v) < 0.01 ? d.meta : d.abierta + Math.sign(v) * Math.min(Math.abs(v), dt * (1.2 + Math.abs(v) * 3));
      d.grupo.rotation.y = d.giro - d.abierta; d.caja.activa = Math.abs(d.abierta) < 0.5;
    }
    for (const s of this.sueltos) {
      const v = Math.hypot(s.v.x, s.v.z); if (v < 0.02 || s.vida <= 0) continue; const p = s.obj.position; p.x += s.v.x * dt; p.z += s.v.z * dt; s.c0 = s.caja.activa; s.caja.activa = false; const q = { x: p.x, y: p.y, z: p.z }; this.chocar(q, s.r, s.alto); p.x = q.x; p.z = q.z; s.caja.activa = s.c0; p.y = this.suelo(p.x, p.z);
      s.obj.rotation.y += s.v.x * dt * 1.5; s.v.multiplyScalar(Math.exp(-4 * dt)); Object.assign(s.caja, { x0: p.x - s.hx, x1: p.x + s.hx, z0: p.z - s.hz, z1: p.z + s.hz, y0: p.y, y1: p.y + s.alto });
    }
    for (const l of this.lamparas) { const on = l.viva && !l.apagada ? 1 : 0, f = on * (Math.sin(t * 13 + l.fase) * Math.sin(t * 3.7 + l.fase) > 0.93 ? 0.35 : 1) * (tormenta > 0.6 && Math.sin(t * 2.1 + l.fase) > 0.9 ? 0.2 : 1); l.luz.intensity = l.base * f; l.malla.material.emissiveIntensity = 4 * f; }
    this.lancha.position.y = Math.sin(t * 0.9) * 0.07 * (1 + tormenta) - 0.12; this.lancha.rotation.set(Math.sin(t * 0.7) * 0.03 * (1 + tormenta), 0.05, Math.sin(t * 1.1) * 0.04 * (1 + tormenta));
  }
  luzEn(x, z) { const c = this.casaEn(x, z); if (c < 0) return 1; return this.lamparas.some((l) => l.viva && !l.apagada && Math.hypot(l.x - x, l.z - z) < 7) ? 0.8 : 0.35; }
}
function parcheClon(m, de) { m.onBeforeCompile = de.onBeforeCompile; m.customProgramCacheKey = de.customProgramCacheKey; m.userData = {}; }
