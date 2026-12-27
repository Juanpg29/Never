// Personajes, animales y piezas del mundo, hechos con geometría pintada por vértice (sin modelos ni texturas externas).
import * as T from 'three';

const tonos = new T.DataTexture(new Uint8Array([95, 165, 220, 255]), 4, 1, T.RedFormat);
tonos.minFilter = tonos.magFilter = T.NearestFilter; tonos.needsUpdate = true;
export const pintura = new T.MeshToonMaterial({ vertexColors: true, gradientMap: tonos });

export const P = { cal: 0xefe6d2, arena: 0xd9b27c, tierra: 0xa9713f, barro: 0x7a4a2c, granada: 0xc22f36, vino: 0x7c1f33, pavo: 0x0f6d74, pavoO: 0x0a474e, ocre: 0xdf9a2b, oro: 0xf1c04a, oliva: 0x7f8b3a, olivaO: 0x55652f, piedra: 0xb9a88f, piedraO: 0x85786a, tinta: 0x241c1b, piel: 0xc98a5e, pielC: 0xd9a072, bronce: 0xb87a34, hierro: 0x6d7075, lana: 0xf4ecdc, cobre: 0x8f4a25 };
export const azar = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));

/** Una pieza: geometría + color + posición, giro y escala. */
export function pieza(geo, color, p = [0, 0, 0], r = [0, 0, 0], s = 1) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  const e = typeof s === 'number' ? [s, s, s] : s;
  g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), new T.Vector3(...e)));
  const c = new T.Color(color); const n = g.attributes.position.count; const v = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(v, i * 3);
  g.setAttribute('color', new T.BufferAttribute(v, 3)); return g;
}
/** Une muchas piezas en una sola malla: menos trabajo para el teléfono. */
export function fundir(piezas) {
  const n = piezas.reduce((a, g) => a + g.attributes.position.count, 0); const f = new T.BufferGeometry();
  for (const k of ['position', 'normal', 'color']) {
    const v = new Float32Array(n * 3); let o = 0;
    for (const g of piezas) { v.set(g.attributes[k].array, o); o += g.attributes[k].array.length; }
    f.setAttribute(k, new T.BufferAttribute(v, 3));
  }
  for (const g of piezas) g.dispose();
  return f;
}
export function malla(piezas, sombra = true) { const m = new T.Mesh(fundir(piezas), pintura); m.castShadow = sombra; m.receiveShadow = true; return m; }

const esfera = (r, a = 14, b = 10) => new T.SphereGeometry(r, a, b);
const caja = (x, y, z) => new T.BoxGeometry(x, y, z);
const tubo = (a, b, h, n = 10) => new T.CylinderGeometry(a, b, h, n);
const torno = (puntos, n = 14) => new T.LatheGeometry(puntos.map(([x, y]) => new T.Vector2(x, y)), n);
export const formas = { esfera, caja, tubo, torno };

function piezasTorso({ tunica, faja, manto, largo }) {
  const b = largo ? 0.07 : 0.46; const v = [
    pieza(torno([[0.001, b], [largo ? 0.36 : 0.33, b], [largo ? 0.33 : 0.31, b + 0.12], [0.225, 0.92], [0.255, 1.18], [0.21, 1.36], [0.08, 1.45], [0.001, 1.46]]), tunica),
    pieza(torno([[0.2, 0.9], [0.25, 0.9], [0.25, 1], [0.2, 1]]), faja)];
  if (manto) v.push(pieza(torno([[0.27, 1.4], [0.31, 1.22], [0.36, 0.7], [0.42, 0.24], [0.4, 0.24]], 12), manto, [0, 0, -0.03], [0, Math.PI, 0]));
  return v;
}
function piezasCabeza({ piel, pelo, barba, tocado, corona, casco }) {
  const v = [pieza(esfera(0.2), piel, [0, 0.17, 0], [0, 0, 0], [0.92, 1.08, 0.95]), pieza(tubo(0.075, 0.09, 0.14), piel, [0, -0.04, 0]), pieza(esfera(0.035, 6, 5), piel, [0, 0.15, 0.2])];
  // Ojos grandes y cejas de tesela, como en los mosaicos antiguos.
  for (const x of [-0.075, 0.075]) v.push(pieza(esfera(0.042, 8, 6), 0xfffaf0, [x, 0.2, 0.155], [0, 0, 0], [1, 0.85, 0.6]), pieza(esfera(0.024, 7, 5), P.tinta, [x, 0.2, 0.18]), pieza(caja(0.085, 0.018, 0.03), barba ?? pelo, [x, 0.262, 0.175], [0, 0, x > 0 ? -0.15 : 0.15]));
  if (barba) v.push(pieza(esfera(0.17), barba, [0, 0.05, 0.05], [0, 0, 0], [0.98, 1, 0.92]), pieza(caja(0.09, 0.016, 0.02), 0x8c3f36, [0, 0.09, 0.208]));
  else v.push(pieza(caja(0.075, 0.016, 0.02), 0x9c4a3c, [0, 0.075, 0.178]));
  if (tocado) v.push(pieza(esfera(0.235), tocado, [0, 0.21, -0.045]), pieza(torno([[0.22, 0.2], [0.27, -0.12], [0.24, -0.14]], 12), tocado, [0, 0, -0.07]), pieza(new T.TorusGeometry(0.215, 0.022, 5, 16), P.tinta, [0, 0.27, -0.03], [Math.PI / 2 + 0.12, 0, 0]));
  else if (casco) v.push(pieza(new T.SphereGeometry(0.235, 14, 8, 0, 7, 0, 1.75), P.bronce, [0, 0.2, -0.015]), pieza(caja(0.04, 0.16, 0.03), P.bronce, [0, 0.2, 0.225]), pieza(torno([[0.21, 0], [0.27, 0.05], [0.29, 0.24]], 14), P.vino, [0, 0.38, 0], [0, 0, 0], [0.8, 0.9, 0.8]));
  else for (const [x, y, z, r] of [[0, 0.32, -0.02, 0.15], [-0.12, 0.29, 0.02, 0.1], [0.12, 0.29, 0.02, 0.1], [0, 0.31, 0.1, 0.09], [-0.15, 0.18, -0.06, 0.1], [0.15, 0.18, -0.06, 0.1], [0, 0.16, -0.12, 0.15], [0.07, 0.35, 0.05, 0.08], [-0.07, 0.35, 0.05, 0.08]]) v.push(pieza(esfera(r, 8, 6), pelo, [x, y, z]));
  if (corona) { v.push(pieza(torno([[0.2, 0], [0.215, 0], [0.225, 0.1], [0.2, 0.1]], 14), P.oro, [0, 0.3, 0])); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; v.push(pieza(new T.ConeGeometry(0.035, 0.1, 5), P.oro, [Math.sin(a) * 0.21, 0.44, Math.cos(a) * 0.21])); } }
  return v;
}
const piezasBrazo = (manga, piel) => [pieza(tubo(0.075, 0.1, 0.3, 8), manga, [0, -0.13, 0]), pieza(tubo(0.05, 0.045, 0.3, 7), piel, [0, -0.4, 0]), pieza(esfera(0.062, 7, 6), piel, [0, -0.57, 0])];

/** Una persona articulada: partes con pivote en hombros, cuello y cadera. Mide 1.9 de alto a escala 1. */
export function persona(o = {}) {
  const d = { tunica: P.cal, faja: P.granada, manto: null, piel: P.piel, pelo: P.tinta, barba: null, largo: false, alto: 1, ...o };
  const g = new T.Group(); const cuerpo = new T.Group(); g.add(cuerpo);
  const torso = malla(piezasTorso(d)); cuerpo.add(torso);
  const cabeza = new T.Group(); cabeza.position.y = 1.5; cabeza.add(malla(piezasCabeza(d))); cuerpo.add(cabeza);
  const brazo = (x) => { const b = new T.Group(); b.position.set(x, 1.32, 0); b.rotation.z = x > 0 ? 0.14 : -0.14; b.add(malla(piezasBrazo(d.manga ?? d.tunica, d.piel))); cuerpo.add(b); return b; };
  const pierna = (x) => { const b = new T.Group(); b.position.set(x, 0.62, 0); b.add(malla([pieza(tubo(0.07, 0.055, 0.56, 7), d.piel, [0, -0.28, 0]), pieza(caja(0.11, 0.06, 0.24), P.barro, [0, -0.59, 0.04])])); g.add(b); return b; };
  // Brazo derecho en x negativa: la figura mira hacia +z.
  g.userData = { cuerpo, torso, cabeza, brazoD: brazo(-0.27), brazoI: brazo(0.27), piernaD: pierna(-0.11), piernaI: pierna(0.11), fase: azar(6) };
  g.scale.setScalar(d.alto); return g;
}
/** Persona ligera para multitudes: un cuerpo y dos brazos. */
export function vecino(o = {}) {
  const d = { tunica: P.cal, faja: P.ocre, piel: P.piel, pelo: P.tinta, largo: true, alto: 1, ...o };
  const g = new T.Group(); const cab = piezasCabeza(d).map((x) => x.translate(0, 1.5, 0));
  const cuerpo = malla([...piezasTorso(d), ...cab], false); g.add(cuerpo);
  const brazo = (x) => { const b = malla(piezasBrazo(d.tunica, d.piel), false); b.position.set(x, 1.32, 0); g.add(b); return b; };
  g.userData = { cuerpo, brazoD: brazo(-0.27), brazoI: brazo(0.27), fase: azar(6) }; g.scale.setScalar(d.alto); return g;
}
export function caminar(f, dt, vel) {
  const u = f.userData; u.v = (u.v ?? 0) + (vel - (u.v ?? 0)) * Math.min(1, dt * 12); u.fase += dt * (3 + u.v * 1.7); const a = Math.min(1, u.v / 4) * 0.75; const s = Math.sin(u.fase);
  u.piernaI.rotation.x = s * a; u.piernaD.rotation.x = -s * a;
  if (!u.ocupadoI) u.brazoI.rotation.x = -s * a * 0.8; if (!u.ocupadoD) u.brazoD.rotation.x = s * a * 0.8;
  u.cuerpo.position.y = Math.abs(Math.cos(u.fase)) * a * 0.07; u.cuerpo.rotation.x = a * 0.12;
}
export function mirar(f, dx, dz, dt, k = 10) { let d = Math.atan2(dx, dz) - f.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); f.rotation.y += d * Math.min(1, dt * k); }

export const DAVID = { tunica: 0xf0e2c0, faja: P.granada, manto: P.pavo, pelo: P.cobre, piel: P.pielC, alto: 0.94 };
/** Ropa que se gana con teselas. */
export const ROPA = [
  { id: 'pastor', nombre: 'Pastor', pide: 0, tunica: 0xf0e2c0, faja: P.granada, manto: P.pavo },
  { id: 'olivo', nombre: 'Olivar', pide: 3, tunica: 0xe8d9a8, faja: P.barro, manto: 0x66782f },
  { id: 'colores', nombre: 'Granada', pide: 6, tunica: P.ocre, faja: P.pavoO, manto: P.granada },
  { id: 'noche', nombre: 'Noche', pide: 9, tunica: 0x2c4a63, faja: P.oro, manto: 0x182c40 },
  { id: 'purpura', nombre: 'Púrpura', pide: 12, tunica: 0xf6ead0, faja: P.oro, manto: 0x6d2a6b },
  { id: 'oro', nombre: 'Rey', pide: 15, tunica: P.oro, faja: P.vino, manto: P.vino, corona: true },
];
export function vestir(id) { const { tunica, faja, manto, corona } = ROPA.find((x) => x.id === id) ?? ROPA[0]; Object.assign(DAVID, { tunica, faja, manto, corona: !!corona }); }
export function david(o = {}) { return persona({ ...DAVID, ...o }); }

/** Lira de la época: dos brazos curvos, yugo y cuerdas. */
export function lira(e = 1) {
  const v = [pieza(esfera(0.2, 12, 8), P.barro, [0, 0, 0], [0, 0, 0], [1.1, 0.75, 0.4]), pieza(tubo(0.025, 0.025, 0.62, 6), P.ocre, [0, 0.62, 0], [0, 0, Math.PI / 2])];
  for (const x of [-1, 1]) { const c = new T.CatmullRomCurve3([[0.14 * x, 0.05, 0], [0.27 * x, 0.25, 0], [0.2 * x, 0.45, 0], [0.26 * x, 0.68, 0]].map((p) => new T.Vector3(...p))); v.push(pieza(new T.TubeGeometry(c, 10, 0.032, 6), P.cobre)); }
  for (let i = 0; i < 5; i++) v.push(pieza(tubo(0.006, 0.006, 0.6, 3), P.cal, [-0.1 + i * 0.05, 0.32, 0.05]));
  const m = malla(v); m.scale.setScalar(e); return m;
}
export function honda() { const g = new T.Group(); const c = malla([pieza(tubo(0.012, 0.012, 0.75, 4), P.barro, [0, -0.37, 0]), pieza(esfera(0.07, 7, 5), P.barro, [0, -0.76, 0], [0, 0, 0], [1.2, 0.8, 1])]); g.add(c); return g; }

export function oveja() {
  const g = new T.Group(); const lana = [];
  for (const [x, y, z, r] of [[0, 0.62, 0, 0.36], [0, 0.66, 0.28, 0.27], [0, 0.64, -0.3, 0.3], [0.17, 0.6, 0.1, 0.25], [-0.17, 0.6, 0.1, 0.25], [0.16, 0.58, -0.2, 0.24], [-0.16, 0.58, -0.2, 0.24], [0, 0.84, 0.02, 0.24]]) lana.push(pieza(esfera(r, 9, 7), P.lana, [x, y, z]));
  for (const [x, z] of [[0.15, 0.24], [-0.15, 0.24], [0.15, -0.28], [-0.15, -0.28]]) lana.push(pieza(tubo(0.045, 0.04, 0.4, 6), P.tinta, [x, 0.2, z]));
  g.add(malla(lana)); const cab = new T.Group(); cab.position.set(0, 0.86, 0.46);
  const c = [pieza(esfera(0.15, 9, 7), 0x3a2d2a, [0, 0, 0.08], [0.35, 0, 0], [0.85, 0.95, 1.35]), pieza(esfera(0.15, 8, 6), P.lana, [0, 0.12, -0.02])];
  for (const x of [-1, 1]) c.push(pieza(esfera(0.07, 6, 5), 0x3a2d2a, [0.17 * x, 0.03, 0], [0, 0, -0.5 * x], [1.5, 0.6, 0.7]), pieza(esfera(0.03, 6, 5), 0xfffaf0, [0.09 * x, 0.06, 0.17]), pieza(esfera(0.016, 5, 4), 0, [0.1 * x, 0.06, 0.193]));
  cab.add(malla(c)); g.add(cab); g.userData = { cab, fase: azar(6) }; return g;
}
export function fiera(tipo) {
  const L = tipo === 'leon'; const c = L ? 0xd89a45 : 0x5b3a29; const c2 = L ? 0x8a3f1f : 0x3e271d; const g = new T.Group(); const cuerpo = new T.Group(); g.add(cuerpo); const k = L ? 1 : 1.18;
  cuerpo.add(malla([pieza(esfera(0.46), c, [0, 0.9, -0.1], [0, 0, 0], [L ? 0.85 : 1.1, L ? 0.85 : 1.05, 1.75]), pieza(esfera(0.42), c, [0, 1, 0.5], [0, 0, 0], [L ? 0.95 : 1.1, 1, 1])]));
  const cab = new T.Group(); cab.position.set(0, 1.28, 0.95); const v = [pieza(esfera(0.3), c, [0, 0, 0.08]), pieza(esfera(0.17), L ? 0xf0cf95 : 0x9a704e, [0, -0.09, 0.33], [0, 0, 0], [1.05, 0.8, 1]), pieza(esfera(0.06, 6, 5), P.tinta, [0, -0.02, 0.49])];
  for (const x of [-1, 1]) v.push(pieza(esfera(0.1, 7, 6), c, [0.23 * x, 0.25, 0.05]), pieza(esfera(0.05, 7, 5), 0xfff3b0, [0.12 * x, 0.08, 0.32]), pieza(esfera(0.026, 6, 5), P.tinta, [0.12 * x, 0.08, 0.362]), pieza(caja(0.12, 0.03, 0.04), c2, [0.12 * x, 0.15, 0.32], [0, 0, 0.45 * x]));
  if (L) for (let i = 0; i < 13; i++) { const a = i / 13 * 6.283; v.push(pieza(new T.ConeGeometry(0.17, 0.42, 6), i % 2 ? c2 : 0xa9552a, [Math.sin(a) * 0.32, Math.cos(a) * 0.32, -0.06], [0, 0, -a])); }
  cab.add(malla(v)); cuerpo.add(cab); const patas = [];
  for (const [x, z] of [[0.26, 0.5], [-0.26, 0.5], [0.26, -0.6], [-0.26, -0.6]]) { const p = new T.Group(); p.position.set(x, 0.8, z); p.add(malla([pieza(tubo(0.14, 0.1, 0.7, 8), c, [0, -0.36, 0]), pieza(esfera(0.13, 7, 5), c, [0, -0.72, 0.06], [0, 0, 0], [1, 0.6, 1.3])])); g.add(p); patas.push(p); }
  if (L) { const q = new T.CatmullRomCurve3([[0, 1, -0.85], [0, 0.9, -1.25], [0, 1.2, -1.5]].map((p) => new T.Vector3(...p))); cuerpo.add(malla([pieza(new T.TubeGeometry(q, 8, 0.05, 6), c), pieza(esfera(0.13, 7, 5), c2, [0, 1.24, -1.52])])); }
  g.scale.setScalar(k); g.userData = { cuerpo, cab, patas, fase: 0 }; return g;
}
export function trotar(f, dt, vel) { const u = f.userData; u.fase += dt * (2 + vel * 2.4); const a = Math.min(1, vel / 3) * 0.7; u.patas.forEach((p, i) => { p.rotation.x = Math.sin(u.fase + (i === 1 || i === 2 ? Math.PI : 0)) * a; }); u.cuerpo.position.y = Math.abs(Math.sin(u.fase)) * a * 0.1; u.cab.rotation.x = Math.sin(u.fase * 0.5) * 0.08; }

/** Goliat: escamas de bronce, casco, grebas y lanza como rodillo de telar (1 Samuel 17:5-7). */
export function goliat() {
  const g = persona({ tunica: P.vino, faja: P.barro, piel: 0xb0754c, barba: P.tinta, casco: true, alto: 1.9, manga: P.bronce }); const u = g.userData; const v = [];
  for (let f = 0; f < 5; f++) for (let i = 0; i < 14; i++) { const a = (i + (f % 2) / 2) / 14 * 6.283; const y = 0.86 + f * 0.105; const r = 0.262 + Math.sin(f / 4 * 3.1) * 0.015; v.push(pieza(esfera(0.065, 6, 4), f % 2 ? P.bronce : 0xcf9544, [Math.sin(a) * r, y, Math.cos(a) * r], [0, a, 0], [1, 1.1, 0.45])); }
  u.cuerpo.add(malla(v)); for (const p of [u.piernaI, u.piernaD]) p.add(malla([pieza(tubo(0.095, 0.075, 0.42, 9), P.bronce, [0, -0.34, 0.01])]));
  const lanza = malla([pieza(tubo(0.035, 0.035, 2.3, 7), P.barro), pieza(new T.ConeGeometry(0.09, 0.36, 5), P.hierro, [0, 1.3, 0])]); lanza.position.set(0, -0.55, 0.05); u.brazoD.add(lanza); u.lanza = lanza; return g;
}
export function escudo() { return malla([pieza(tubo(0.62, 0.62, 0.08, 20), P.vino, [0, 0, 0], [Math.PI / 2, 0, 0], [0.8, 1, 1.25]), pieza(new T.TorusGeometry(0.6, 0.05, 6, 22), P.bronce, [0, 0, 0.03], [0, 0, 0], [0.8, 1.25, 1]), pieza(esfera(0.17, 9, 7), P.bronce, [0, 0, 0.05], [0, 0, 0], [1, 1, 0.6])]); }

// ---------- mundo (devuelven piezas para poder unirlas en una sola malla) ----------
const mover = (v, x, y, z, e = 1, a = 0) => v.map((g) => g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), a), new T.Vector3(e, e, e))));
export const olivo = (x, y, z, e = 1) => { const v = [pieza(tubo(0.13, 0.26, 1.3, 7), P.barro, [0, 0.6, 0], [0.1, 0, 0.14]), pieza(tubo(0.08, 0.12, 0.8, 6), P.barro, [0.3, 1.4, 0], [0, 0, -0.7])]; for (const [a, b, c, r] of [[0, 2, 0, 0.8], [0.7, 1.8, 0.2, 0.6], [-0.6, 1.85, -0.1, 0.62], [0.1, 1.9, 0.6, 0.55], [0.1, 2.5, -0.1, 0.55]]) v.push(pieza(new T.IcosahedronGeometry(r, 1), azar() < 0.5 ? P.oliva : P.olivaO, [a, b, c], [azar(3), azar(3), 0], [1, 0.8, 1])); return mover(v, x, y, z, e, azar(6.28)); };
export const cipres = (x, y, z, e = 1) => mover([pieza(tubo(0.1, 0.14, 0.6, 6), P.barro, [0, 0.3, 0]), pieza(torno([[0.001, 0.4], [0.42, 0.9], [0.46, 1.6], [0.3, 2.8], [0.001, 4]], 9), P.olivaO)], x, y, z, e);
export const roca = (x, y, z, e = 1, c = P.piedra) => { const g = pieza(new T.DodecahedronGeometry(1, 0), c, [0, 0.35, 0], [azar(3), azar(3), azar(3)], [azar(0.8, 1.2), azar(0.6, 0.9), azar(0.8, 1.2)]); return mover([g], x, y, z, e); };
export const mata = (x, y, z, c = P.oliva, e = 1) => { const v = []; for (let i = 0; i < 5; i++) { const a = azar(6.28); v.push(pieza(new T.ConeGeometry(0.05, azar(0.35, 0.65), 4), c, [Math.sin(a) * 0.12, 0.2, Math.cos(a) * 0.12], [Math.cos(a) * 0.4, 0, -Math.sin(a) * 0.4])); } return mover(v, x, y, z, e); };
export const casa = (x, y, z, w, h, d, c = P.cal) => { const v = [pieza(caja(w, h, d), c, [0, h / 2, 0]), pieza(caja(w + 0.25, 0.3, d + 0.25), P.arena, [0, h + 0.1, 0]), pieza(caja(1, 1.8, 0.12), P.pavoO, [0, 0.9, d / 2]), pieza(caja(1.3, 0.22, 0.2), P.cobre, [0, 1.92, d / 2])]; for (const a of [-1, 1]) if (w > 4) v.push(pieza(caja(0.6, 0.75, 0.12), P.tinta, [a * w * 0.32, h * 0.62, d / 2])); return mover(v, x, y, z, 1, x < 0 ? Math.PI / 2 : -Math.PI / 2); };
export const tienda = (x, y, z, e, c1 = P.granada, c2 = P.cal) => { const v = []; const n = 12; for (let i = 0; i < n; i++) v.push(pieza(new T.CylinderGeometry(0.12, 2, 1.5, 1, 1, true, i / n * 6.2832, 6.2832 / n), i % 2 ? c1 : c2, [0, 2.6, 0]), pieza(new T.CylinderGeometry(2, 2.15, 1.9, 1, 1, true, i / n * 6.2832, 6.2832 / n), i % 2 ? c2 : c1, [0, 0.92, 0])); v.push(pieza(tubo(0.05, 0.05, 1, 6), P.barro, [0, 3.6, 0]), pieza(caja(1.1, 1.6, 0.1), P.tinta, [0, 0.8, 2.08])); return mover(v, x, y, z, e); };

/** Terreno ondulado con color por altura y distancia. */
export function suelo({ ancho, largo, celdas = 60, altura, color }) {
  const g = new T.PlaneGeometry(ancho, largo, celdas, Math.round(celdas * largo / ancho)).rotateX(-Math.PI / 2).toNonIndexed(); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, altura(p.getX(i), p.getZ(i)));
  g.computeVertexNormals(); const v = new Float32Array(p.count * 3); const c = new T.Color();
  for (let i = 0; i < p.count; i += 3) { const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3; const z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3; c.set(color(x, z)).offsetHSL(0, 0, azar(-0.018, 0.018)); for (let k = 0; k < 3; k++) c.toArray(v, (i + k) * 3); }
  g.setAttribute('color', new T.BufferAttribute(v, 3)); g.deleteAttribute('uv'); const m = new T.Mesh(g, pintura); m.receiveShadow = true; return m;
}
/** Escena con cielo en degradado, sol con sombras y niebla. */
export function ambiente({ alto, bajo, niebla = [30, 95], sol = [12, 20, 8], luz = 0xfff0d0, fuerza = 2.4, cielo = 0xbfd8dc, tierra = 0x8a6540, relleno = 1.5, disco, sombras = 24 }) {
  const e = new T.Scene(); e.fog = new T.Fog(bajo, ...niebla); const g = new T.SphereGeometry(180, 24, 16); const c1 = new T.Color(alto); const c2 = new T.Color(bajo); const p = g.attributes.position; const v = new Float32Array(p.count * 3); const c = new T.Color();
  for (let i = 0; i < p.count; i++) c.copy(c2).lerp(c1, T.MathUtils.smoothstep(p.getY(i) / 180, 0.02, 0.5)).toArray(v, i * 3);
  g.setAttribute('color', new T.BufferAttribute(v, 3)); const b = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false })); b.renderOrder = -2; e.add(b);
  if (disco) { const d = new T.Mesh(new T.CircleGeometry(disco.r, 40), new T.MeshBasicMaterial({ color: disco.c, fog: false, depthWrite: false })); d.position.set(...disco.p); d.lookAt(0, 0, 0); d.renderOrder = -1; e.add(d); }
  e.add(new T.HemisphereLight(cielo, tierra, relleno)); const s = new T.DirectionalLight(luz, fuerza); s.castShadow = true; s.shadow.mapSize.set(1536, 1536); s.shadow.bias = -0.0006; s.shadow.normalBias = 0.03;
  Object.assign(s.shadow.camera, { left: -sombras, right: sombras, top: sombras, bottom: -sombras, near: 1, far: 90 }); e.add(s, s.target);
  e.userData.enfocar = (x, z) => { b.position.set(x, 0, z); s.position.set(x + sol[0] * 1.5, sol[1] * 1.5, z + sol[2] * 1.5); s.target.position.set(x, 0, z); }; e.userData.sol = s; e.userData.enfocar(0, 0); return e;
}
export function anillo(r, color, ancho = 0.14) { const m = new T.Mesh(new T.RingGeometry(r - ancho, r, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false })); m.position.y = 0.06; return m; }
/** Polvo y chispas: un puñado de puntos reutilizables. */
export function polvo(escena, n = 60) {
  const m = new T.InstancedMesh(new T.BoxGeometry(0.12, 0.12, 0.12), new T.MeshBasicMaterial(), n); m.frustumCulled = false; const v = Array.from({ length: n }, () => ({ t: 0 })); const o = new T.Object3D(); let k = 0; escena.add(m); const c = new T.Color();
  for (let i = 0; i < n; i++) m.setColorAt(i, c.set(0xffffff));
  return { soltar(x, y, z, color, cuantos = 8, f = 2.5) { for (let i = 0; i < cuantos; i++) { const q = v[k]; Object.assign(q, { t: azar(0.4, 0.9), x, y, z, a: azar(-f, f), b: azar(0.5, f * 1.4), c: azar(-f, f) }); m.setColorAt(k, c.set(color)); k = (k + 1) % n; } m.instanceColor.needsUpdate = true; },
    paso(dt) { v.forEach((q, i) => { if (q.t > 0) { q.t -= dt; q.b -= 7 * dt; q.x += q.a * dt; q.y = Math.max(0.05, q.y + q.b * dt); q.z += q.c * dt; o.position.set(q.x, q.y, q.z); o.rotation.set(q.t * 6, q.t * 9, 0); } o.scale.setScalar(Math.max(0.0001, Math.min(1, q.t * 2.5))); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.instanceMatrix.needsUpdate = true; } };
}
