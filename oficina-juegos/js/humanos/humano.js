// Personas del juego: mallas y texturas de la fábrica (herramientas/humanos), piel con dispersión, ojos con córnea, pelo anisótropo, tejidos y cara FACS.
import * as THREE from 'three';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { lim, mez, acercar, mat, ruido, fbm, semilla } from './base.js';
import { Cara, EXPRESIONES } from './facs.js';
import * as capas from './capas.js';
import * as anatomia from './anatomia.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), RAIZ = new URL('../../recursos/humanos/', import.meta.url).href;
// Quién es quién. El jugador y los rivales usan su propia ficha
export const PERSONA = { Tú: 'tu', Taro: 'taro', Iria: 'iria', Bruno: 'bruno', Noa: 'noa', Anselmo: 'anselmo', Edna: 'edna' }, RIVALES = ['rival1', 'rival2'];
const MOD = {}; let COM = null, ktx = null, formato = '', PELO = null, FINO = null, ojos = null; export const estado = { morfos: 0, formato: () => formato };
export const hayHumanos = () => !!COM, listo = (id) => !!MOD[id]?.d;
export function prepararHumanos(r) { ktx = new KTX2Loader().setTranscoderPath(new URL('../../recursos/basis/', import.meta.url).href).setWorkerLimit(2).detectSupport(r); }

async function caja(f) {
  const r = await fetch(RAIZ + f); if (!r.ok) throw Error(f + ' ' + r.status); const b = await r.arrayBuffer(), l = new DataView(b).getUint32(0, true), c = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, l))), T = { Int16: Int16Array, Int8: Int8Array, Uint8: Uint8Array, Uint16: Uint16Array, Uint32: Uint32Array };
  c.t = (k) => { const q = c.tab[k], s = new Uint8Array(q.n * q.p); MeshoptDecoder.decodeGltfBuffer(s, q.n, q.p, new Uint8Array(b, 4 + l + q.d[0], q.d[1]), q.m, 'NONE'); return new T[q.t](s.buffer); }; return c;
}
const conLimite = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(Error('tiempo')), ms))]);
async function tex(id, k, cal) {
  let t; try { if (formato === 'webp' || !ktx) throw 0; t = await conLimite(ktx.loadAsync(`${RAIZ}${id}_${k}_${cal}.ktx2`), 15000); formato = 'ktx2'; } catch { if (cal === 'alta') return null; formato = 'webp'; t = await new THREE.TextureLoader().loadAsync(`${RAIZ}${id}_${k}.webp`); t.flipY = false; }
  t.colorSpace = k.endsWith('color') ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 12; t.needsUpdate = true; return t;
}
const MAPAS = ['ropa_color', 'ropa_normal', 'ropa_orm', 'piel_color', 'piel_normal', 'piel_mapa'];
let espera = null; // una sola carga aunque la pidan el menú, la partida y el laboratorio a la vez
export const cargarHumanos = () => (espera ||= cargarBase().then((ok) => { if (!ok) espera = null; return ok; }));
async function cargarBase() {
  try { await MeshoptDecoder.ready; const [c, p] = await Promise.all([caja('comun.bin'), new THREE.TextureLoader().loadAsync(RAIZ + 'pelo.webp')]); if (c.expr.join() !== EXPRESIONES.join()) throw Error('expresiones'); p.flipY = false; p.colorSpace = THREE.NoColorSpace; p.anisotropy = 4; PELO = p; COM = c; comun(); FINO = finos(); } catch (e) { console.warn('Sin humanos detallados:', e.message); COM = null; } return !!COM;
}
function comun() { // expresiones dispersas: solo se guardan los vértices que se mueven
  const n = COM.n, uv = COM.uv = COM.t('uv'), reg = COM.t('reg'); COM.reg = Uint8Array.from({ length: n }, (_, i) => reg[i * 4]); COM.niveles = [0, 1, 2, 3].map((l) => COM.t('i' + l)); COM.mor = COM.expr.map((e, k) => { const d = COM.t('e_' + e), esc = COM.mx[k] / 32767, ix = [], v = []; for (let i = 0; i < n; i++) { const a = d[i * 4], b = d[i * 4 + 1], c = d[i * 4 + 2]; if (Math.abs(a) + Math.abs(b) + Math.abs(c) > 90) { ix.push(i); v.push(a * esc, b * esc, c * esc); } } return { ix: Uint16Array.from(ix), v: Float32Array.from(v) }; });
}
const CON_ANATOMIA = new Set(['bruno', 'noa', 'anselmo', 'edna', 'marta']);
export function cargarHumano(id) {
  return (MOD[id] ||= {}).p ||= (async () => {
    const [c, ...m] = await Promise.all([caja(id + '.bin'), ...MAPAS.map((k) => tex(id, k, 'media'))]), d = { id, c, P: Array.from({ length: 46 }, (_, i) => V(c.P[i * 3], c.P[i * 3 + 1], c.P[i * 3 + 2])), mapas: Object.fromEntries(MAPAS.map((k, i) => [k, m[i]])), usos: new Set() }; armar(d); if (CON_ANATOMIA.has(id)) d.anat = await anatomia.cargarAnatomia(`${RAIZ}${id}_anat.bin`, d.ropa.position.count); MOD[id].d = d; return d;
  })().catch((e) => { console.warn('Humano', id, e.message); MOD[id].p = null; return null; });
}
// Persona nueva a partir de las de la fábrica: ropa y cuerpo de una, cabeza de otra (o mezcla de dos caras), y colores propios
const REF = { bruno: [[0.29, 0.045, 0.026], [0.075, 0.115, 0.2]], noa: [[0.06, 0.034, 0.02], [0.022, 0.022, 0.026]], anselmo: [[0.04, 0.09, 0.06], [0.1, 0.075, 0.055]], edna: [[0.09, 0.022, 0.035], [0.022, 0.022, 0.026]], marta: [[0.055, 0.085, 0.075], [0.045, 0.062, 0.1]] };
const TONO = {tu: [0.558, 0.275, 0.191], taro: [0.296, 0.127, 0.067], iria: [0.597, 0.332, 0.223], bruno: [0.515, 0.27, 0.171], noa: [0.672, 0.376, 0.266], anselmo: [0.631, 0.342, 0.246], edna: [0.558, 0.314, 0.202], marta: [0.491, 0.25, 0.156], rival1: [0.61, 0.275, 0.205], rival2: [0.617, 0.386, 0.258]};
export async function cargarVariante(nid, q) {
  if (MOD[nid]?.d) return MOD[nid].d; const [A, H, M] = await Promise.all([q.cuerpo, q.cabeza, q.mezcla?.[0]].map((k) => k && cargarHumano(k))); if (!A || !H) return null;
  const n = COM.n, E = A.c.E, k3 = 32767 / E, dif = A.P[3].clone().sub(H.P[3]), base = new Float32Array(n * 3), t = M ? q.mezcla[1] : 0, dm = M && A.P[3].clone().sub(M.P[3]), D = [dif.x, dif.y, dif.z], F = M && [dm.x, dm.y, dm.z];
  for (let i = 0; i < n * 3; i++) { const j = i % 3; base[i] = mez(H.base[i] + D[j], M ? M.base[i] + F[j] : 0, t); }
  const d = { ...A, id: nid, base, usos: new Set(), fina: null, padre: { A, H } }, p = A.piel; d.c = { ...A.c, pelo: q.pelo || H.c.pelo, iris: q.iris || H.c.iris, pest: H.c.pest, radio: H.c.radio, estilo: { ...A.c.estilo, ...(q.estilo || {}) } };
  const pos = Int16Array.from(p.pos), nor = Int8Array.from(p.nor), si = Uint8Array.from(p.si), sw = Uint8Array.from(p.sw), aux = Uint8Array.from(p.aux); for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) pos[i * 4 + j] = base[i * 3 + j] * k3; aux[i * 4] = H.piel.aux[i * 4]; const w = Math.round(255 * lim((base[i * 3 + 1] - A.P[3].y + 0.085) / 0.1)); sw[i * 4] = w; sw[i * 4 + 1] = 255 - w; }
  d.piel = { ...p, pos, nor, si, sw, aux }; d.area0 = new Float32Array(n); d.normales0 = new Float32Array(n * 3); normales(base, COM.niveles[0], d.normales0, d.area0); escribeN(d.normales0, nor);
  const hp0 = H.pelo.position.array, hp = new Int16Array(hp0.length), kh = H.c.E / 32767; for (let i = 0; i < hp.length; i += 4) for (let j = 0; j < 3; j++) hp[i + j] = (hp0[i + j] * kh + D[j]) * k3; d.pelo = { ...H.pelo, position: BA(hp, 4, true) }; d.peloG = H.peloG.map((g) => { const o = geo(d.pelo, g.index.array); o.setDrawRange(0, g.drawRange.count); return o; });
  d.pesta = { L: H.pesta.L, de: H.pesta.de, p0: hp }; const oj = (X, i) => X.ojos[i].clone(); d.ojos = [0, 1].map((i) => (M ? oj(H, i).lerp(oj(M, i), t) : oj(H, i))); d.iris = new THREE.Color(...d.c.iris); d.tinte = { ...q, tezM: [0, 1, 2].map((j) => ((TONO[q.cabeza][j] * (q.tez?.[j] ?? 1)) / TONO[q.cuerpo][j])) }; d.manoMapa = () => A.mapas.piel_color; d.ref = REF[q.cuerpo];
  Object.defineProperty(d, 'mapas', { get: () => ({ ropa_color: A.mapas.ropa_color, ropa_normal: A.mapas.ropa_normal, ropa_orm: A.mapas.ropa_orm, piel_color: H.mapas.piel_color, piel_normal: H.mapas.piel_normal, piel_mapa: H.mapas.piel_mapa }) });
  (MOD[nid] ||= {}).d = d; return d;
}
// Texturas finas solo para quien se ve de cerca
export function afinarHumano(id) { const d = MOD[id]?.d; if (!d || formato !== 'ktx2' || estado.sinFinas) return; if (d.padre) return (d.fina ||= Promise.all([afinarHumano(d.padre.A.id), afinarHumano(d.padre.H.id)]).then(refrescar)); return (d.fina ||= (async () => { const m = await Promise.all(MAPAS.map((k) => tex(id, k, 'alta'))); MAPAS.forEach((k, i) => { if (!m[i]) return; const v = d.mapas[k]; d.mapas[k] = m[i]; v.dispose(); }); refrescar(); d.detalle = 'alta'; })()); }
function refrescar() { for (const k in MOD) if (MOD[k].d) for (const h of MOD[k].d.usos) h.texturas(); }
export const memoriaHumanos = () => { let b = 0; for (const k in MOD) if (MOD[k].d) for (const t of Object.values(MOD[k].d.mapas)) b += t.mipmaps?.length ? t.mipmaps.reduce((a, q) => a + (q.data?.byteLength || 0), 0) : (t.image?.width || 0) * (t.image?.height || 0) * 5.33; return b; };

const BA = (a, k, n) => new THREE.BufferAttribute(a, k, n), geo = (at, idx) => { const g = new THREE.BufferGeometry(); Object.assign(g.attributes, at); g.setIndex(BA(idx, 1)); g.boundingSphere = new THREE.Sphere(V(0, 1, 0), 2); return g; };
function armar(d) {
  const c = d.c, E = c.E, n = COM.n, P = d.P, hay = !!c.tab.mano_p, mp = hay ? c.t('mano_p') : new Int16Array(0), nm = mp.length / 4, N = n + nm, cara = c.t('cara'), ao = c.t('cara_ao'); d.nm = nm;
  const pos = new Int16Array(N * 4), nor = new Int8Array(N * 4), uv = new Uint16Array(N * 2), aux = new Uint8Array(N * 4), si = new Uint8Array(N * 4), sw = new Uint8Array(N * 4); pos.set(cara); pos.set(mp, n * 4); uv.set(COM.uv); if (hay) { nor.set(c.t('mano_n'), n * 4); uv.set(c.t('mano_uv'), n * 2); si.set(c.t('mano_si'), n * 4); sw.set(c.t('mano_sw'), n * 4); }
  // Cuello: reparto suave entre cabeza y pecho
  const cuello = (y, z) => lim((y - P[3].y + 0.085 - 0.25 * Math.max(0, z)) / 0.1), y3 = E / 32767; for (let i = 0; i < n; i++) { const w = Math.round(255 * cuello(cara[i * 4 + 1] * y3, 0)); si[i * 4] = 3; si[i * 4 + 1] = 2; sw[i * 4] = w; sw[i * 4 + 1] = 255 - w; aux[i * 4] = ao[i * 4]; aux[i * 4 + 1] = COM.reg[i]; } if (hay) { const x = c.t('mano_x'); for (let i = 0; i < nm; i++) { aux[(n + i) * 4] = x[i * 4]; aux[(n + i) * 4 + 1] = 6; } }
  d.base = Float32Array.from({ length: n * 3 }, (_, i) => cara[((i / 3) | 0) * 4 + (i % 3)] * y3);
  // Vértices repetidos en las costuras de la textura: comparten normal
  if (!COM.rep) { const m = new Map(); COM.rep = new Uint16Array(n); for (let i = 0; i < n; i++) { const k = cara[i * 4] + ',' + cara[i * 4 + 1] + ',' + cara[i * 4 + 2]; if (!m.has(k)) m.set(k, i); COM.rep[i] = m.get(k); } }
  d.piel = { pos, nor, uv, aux, si, sw, n, N }; d.pielI = COM.niveles.map((I, l) => { const M = hay ? c.t('mano_i' + l) : [], o = new Uint16Array(I.length + M.length); o.set(I); for (let i = 0; i < M.length; i++) o[I.length + i] = M[i] + n; return o; }); d.manosI = hay ? Uint16Array.from(c.t('mano_i0'), (v) => v + n) : new Uint16Array(3);
  d.area0 = new Float32Array(n); d.normales0 = new Float32Array(n * 3); normales(d.base, COM.niveles[0], d.normales0, d.area0); escribeN(d.normales0, nor);
  const x = c.t('ropa_x'), rp = c.t('ropa_p'), rsi = c.t('ropa_si'), ruv = c.t('ropa_uv'); d.ropa = { position: BA(rp, 4, true), normal: BA(c.t('ropa_n'), 4, true), uv: BA(ruv, 2, true), skinIndex: BA(rsi, 4), skinWeight: BA(c.t('ropa_sw'), 4, true), aux: BA(x, 4) }; d.ropaI = [0, 1, 2, 3].map((l) => c.t('ropa_i' + l));
  const cab = [], cue = [], I0 = d.ropaI[0], esCab = (v) => rsi[v * 4] === 3 || (rsi[v * 4 + 1] === 3 && rp[v * 4 + 1] * y3 > P[3].y - 0.03) || rp[v * 4 + 1] * y3 > P[3].y - 0.055; for (let i = 0; i < I0.length; i += 3) (esCab(I0[i]) || esCab(I0[i + 1]) || esCab(I0[i + 2]) ? cab : cue).push(I0[i], I0[i + 1], I0[i + 2]); d.ropaCab = new I0.constructor(cab.length ? cab : [0, 0, 0]); d.ropaCue = new I0.constructor(cue);
  let sue = 9; for (let i = 0; i < rp.length; i += 4) sue = Math.min(sue, rp[i + 1] * y3); d.suela = sue; const A3 = new Float32Array(8), AU = new Float32Array(8), a = V(), b = V(), q = V(), pv = (v, o) => o.set(rp[v * 4], rp[v * 4 + 1], rp[v * 4 + 2]).multiplyScalar(y3); for (let i = 0; i < I0.length; i += 3) { const [u, v, w] = [I0[i], I0[i + 1], I0[i + 2]], m = x[u * 4]; pv(u, a); pv(v, b).sub(a); pv(w, q).sub(a); A3[m] += b.cross(q).length(); AU[m] += Math.abs((ruv[v * 2] - ruv[u * 2]) * (ruv[w * 2 + 1] - ruv[u * 2 + 1]) - (ruv[v * 2 + 1] - ruv[u * 2 + 1]) * (ruv[w * 2] - ruv[u * 2])) / 65535 ** 2; }
  d.esc = Array.from(A3, (s, m) => (AU[m] ? Math.sqrt(s / AU[m]) / TRAMA[m] : 1));
  const hp = c.t('pelo_p'), hx = c.t('pelo_x'), hn = hp.length / 4, hsi = new Uint8Array(hn * 4), hsw = new Uint8Array(hn * 4); for (let i = 0; i < hn; i++) { const w = Math.round(255 * cuello(hp[i * 4 + 1] * y3, hp[i * 4 + 2] * y3 - P[3].z)); hsi[i * 4] = 3; hsi[i * 4 + 1] = 2; hsw[i * 4] = w; hsw[i * 4 + 1] = 255 - w; }
  const PI = c.t('pelo_i'), tri = PI.length / 3; d.pelo = { position: BA(hp, 4, true), normal: BA(c.t('pelo_n'), 4, true), tang: BA(c.t('pelo_t'), 4, true), uv: BA(c.t('pelo_uv'), 2, true), aux: BA(hx, 4, true), skinIndex: BA(hsi, 4), skinWeight: BA(hsw, 4, true) }; const g0 = geo(d.pelo, PI); d.peloG = [1, 0.55, 0.3, 0.2].map((f) => { const g = f === 1 ? g0 : geo(d.pelo, PI); g.setDrawRange(0, Math.round((c.pest + (tri - c.pest) * f)) * 3); return g; });
  d.ropaG = d.ropaI.map((I) => geo(d.ropa, I)); d.ojos = [V(...c.ojos.slice(0, 3)).sub(P[3]), V(...c.ojos.slice(3, 6)).sub(P[3])]; d.iris = new THREE.Color(...c.iris);
  // Proporciones que necesita la animación
  d.pesta = pestanas(d, hp, hx);
}
// Las pestañas siguen al párpado: cada una copia el movimiento del vértice de la cara más cercano a su raíz
function pestanas(d, hp, hx) { const y3 = d.c.E / 32767, L = []; for (let i = 0; i < hx.length / 4; i++) if (hx[i * 4 + 1] > 127) L.push(i); const de = new Uint16Array(L.length), par = []; for (let v = 0; v < COM.n; v++) if (COM.reg[v] === 0) { const x = d.base[v * 3] , y = d.base[v * 3 + 1] - d.P[3].y; if (Math.abs(y - 0.125) < 0.03 && Math.abs(Math.abs(x) - 0.033) < 0.026) par.push(v); } L.forEach((i, k) => { let m = 9; for (const v of par) { const q = (d.base[v * 3] - hp[i * 4] * y3) ** 2 + (d.base[v * 3 + 1] - hp[i * 4 + 1] * y3) ** 2 + (d.base[v * 3 + 2] - hp[i * 4 + 2] * y3) ** 2; if (q < m) { m = q; de[k] = v; } } }); return { L: Uint32Array.from(L), de, p0: Int16Array.from(hp) }; }
function normales(P, I, N, A) { N.fill(0); A.fill(0); const R = COM.rep; for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], u = P[c] - P[a], v = P[c + 1] - P[a + 1], w = P[c + 2] - P[a + 2], nx = y * w - z * v, ny = z * u - x * w, nz = x * v - y * u, s = Math.sqrt(nx * nx + ny * ny + nz * nz); for (let j = 0; j < 3; j++) { const r = R[I[i + j]], k = r * 3; N[k] += nx; N[k + 1] += ny; N[k + 2] += nz; A[r] += s; } } }
function escribeN(N, o) { const R = COM.rep; for (let i = 0; i < R.length; i++) { const k = R[i] * 3, l = 127 / (Math.hypot(N[k], N[k + 1], N[k + 2]) || 1); o[i * 4] = N[k] * l; o[i * 4 + 1] = N[k + 1] * l; o[i * 4 + 2] = N[k + 2] * l; } }

// ---------- detalle fino hecho al cargar: poros, manchas y ocho tramas de tejido
const TRAMA = [0.011, 0.013, 0.0095, 0.02, 0.018, 0.022, 0.014, 0.03]; // metros por repetición: algodón, mezclilla, ripstop, punto, lana, cuero, goma, metal
function finos() {
  const r = semilla(5), n = 256, a = new Uint8Array(n * n * 4), h = new Float32Array(n * n), T = (d, w, F = THREE.DataTexture, cap) => { const t = cap ? new F(d, w, w, cap) : new F(d, w, w); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
  // Poros: hoyos irregulares unidos por surcos finos
  const G = 34, pt = Array.from({ length: G * G }, () => [r(), r(), 0.5 + r() * 0.5]); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = (x / n) * G, v = (y / n) * G, i = Math.floor(u), j = Math.floor(v); let d1 = 9, d2 = 9, f = 1; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const k = pt[((j + q + G) % G) * G + ((i + p + G) % G)], d = Math.hypot(i + p + k[0] - u, j + q + k[1] - v); if (d < d1) { d2 = d1; d1 = d; f = k[2]; } else if (d < d2) d2 = d; } h[y * n + x] = -0.55 * f * Math.exp(-((d1 / 0.24) ** 2)) - 0.5 * Math.exp(-(((d2 - d1) / 0.12) ** 2)) + 0.2 * ruido((x / n) * 90, (y / n) * 90, 90); }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = y * n + x, q = (i, j) => h[((y + j) & 255) * n + ((x + i) & 255)]; a[k * 4] = lim(0.5 + (q(-1, 0) - q(1, 0)) * 0.42) * 255; a[k * 4 + 1] = lim(0.5 + (q(0, -1) - q(0, 1)) * 0.42) * 255; a[k * 4 + 2] = lim(fbm((x / n) * 5, (y / n) * 5, 5, 5)) * 255; a[k * 4 + 3] = lim(fbm((x / n) * 24, (y / n) * 24, 3, 24)) * 255; }
  const m = 128, W = new Uint8Array(m * m * 4 * 8), al = new Float32Array(m * m), va = new Float32Array(m * m), arco = (t) => Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2));
  const hilo = (u, v, N, f) => { const i = Math.floor(u * N), j = Math.floor(v * N), fu = u * N - i, fv = v * N - j, s = f(i, j); return [s ? arco(fu) * (0.55 + 0.45 * arco(fv)) : arco(fv) * (0.55 + 0.45 * arco(fu)), s, i, j]; }, cel = Array.from({ length: 81 }, () => [r(), r()]);
  const F = [(u, v) => { const [a, s, i, j] = hilo(u, v, 18, (i, j) => (i + j) % 2); return [a * (0.8 + 0.2 * ruido(i * 1.7, j * 1.7)), 0.5 + 0.1 * ruido(i * 3.1 + s, j * 3.1)]; }, (u, v) => { const [a, s] = hilo(u, v, 16, (i, j) => (i + j) % 4 !== 0); return [a, s ? 0.46 : 0.78]; }, (u, v) => { const [a] = hilo(u, v, 24, (i, j) => (i + j) % 2), g = Math.max(Math.exp(-(((((u * 2) % 1) - 0.5) / 0.055) ** 2)), Math.exp(-(((((v * 2) % 1) - 0.5) / 0.055) ** 2))); return [a * 0.6 + g * 0.8, 0.5 + 0.07 * g]; },
    (u, v) => { const N = 6, x = u * N, i = Math.floor(x), fx = x - i, s = fx < 0.5 ? fx * 2 : 2 - fx * 2, y = (v * N * 1.0 + s * 0.55) % 1, a = arco(s) * 0.5 + arco(y) * 0.7; return [a * 1.5, 0.35 + 0.22 * a + 0.12 * ruido(u * 60, v * 60, 60)]; }, (u, v) => { const [a] = hilo(u, v, 9, (i, j) => (i + j) % 4 < 2); return [a * 0.7 + 1.1 * fbm(u * 26, v * 26, 3, 26), 0.36 + 0.3 * fbm(u * 18 + 3, v * 18, 3, 18)]; },
    (u, v) => { let a = 9, b = 9; const x = u * 9, y = v * 9, i = Math.floor(x), j = Math.floor(y); for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const k = cel[((j + q + 9) % 9) * 9 + ((i + p + 9) % 9)], d = Math.hypot(i + p + k[0] - x, j + q + k[1] - y); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return [1.3 * Math.min(1, (b - a) * 3.4) + 0.2 * ruido(u * 40, v * 40, 40), 0.47 + 0.05 * a]; }, (u, v) => [0.8 * fbm(u * 40, v * 40, 2, 40), 0.5], (u, v) => [0.5 * ruido(u * 3, v * 120, 0), 0.5]];
  F.forEach((f, l) => { for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) { const [p, q] = f(x / m, y / m); al[y * m + x] = p; va[y * m + x] = q; } const g = [0.34, 0.34, 0.3, 0.4, 0.32, 0.34, 0.3, 0.2][l]; for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) { const q = (i, j) => al[((y + j) & 127) * m + ((x + i) & 127)], k = (l * m * m + y * m + x) * 4; W[k] = lim(0.5 + (q(-1, 0) - q(1, 0)) * g) * 255; W[k + 1] = lim(0.5 + (q(0, -1) - q(0, 1)) * g) * 255; W[k + 2] = lim(al[y * m + x]) * 255; W[k + 3] = lim(va[y * m + x]) * 255; } });
  return { uPoro: { value: T(a, n) }, uTrama: { value: T(W, m, THREE.DataArrayTexture, 8) } };
}

// ---------- materiales
// Interruptor global de la dispersión bajo la piel: 1 = la luz entra y sale, 0 = superficie opaca
export const SSS = { value: 1 };
const gancho = (m, f) => { const a = m.onBeforeCompile, k = m.customProgramCacheKey(); m.onBeforeCompile = (s, r) => { a(s, r); f(s); }; m.customProgramCacheKey = () => k + f.toString(); return m; };
const LUZ = (s, fn) => { s.fragmentShader = s.fragmentShader.replace('float mo=uMojado*(1.-dentro_);', 'float mo=0.;').replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>\n${fn}`).replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color*=sol_;')); };
const CAPAS = 'uniform float uSudor,uAgua,uBarro,uBarroAlto,uPolvo,uRubor,uMarca,uSuelo; uniform sampler2D uPoro;';
// Barro en salpicaduras y costras, polvo en lo que mira arriba, gotas y regueros
const CAPAFN = `vec4 ruidoT(vec3 p,vec3 n,float e){ vec3 a=abs(n); vec2 q=a.x>max(a.y,a.z)?p.zy:a.y>a.z?p.xz:p.xy; return texture2D(uPoro,q*e); }
float barro_(vec3 p,vec3 n){ float h=p.y-uSuelo; vec4 a=ruidoT(p,n,3.1), b=ruidoT(p+.37,n,11.); float m=a.b*.62+b.a*.38; float al=1.-smoothstep(uBarroAlto*.25,uBarroAlto*1.15+.02,h+(m-.5)*.5*uBarroAlto); float man=smoothstep(.62-.3*uBarro-.42*al,.70-.3*uBarro-.36*al,m); return man*smoothstep(0.,.06,uBarro)*max(al,.30*uBarro*step(.55,m)*step(h,uBarroAlto+.7)); }
vec4 gotas_(vec3 p,float d){ vec2 q=vec2(atan(p.x,-p.z+.02)*9.,p.y*62.); vec4 r=vec4(0.); for(int k=0;k<2;k++){ vec2 g=q*(k==0?1.:1.9)+float(k)*5.3; vec2 c=floor(g),f=fract(g)-.5; vec2 h=fract(sin(vec2(dot(c,vec2(12.98,78.2)),dot(c,vec2(39.3,11.1))))*43758.5); float s=step(1.-d,h.x)*(.12+.2*h.y); vec2 o=f-(h-.5)*.4; float l=length(o*vec2(1.,.8)); if(l<s){ r=vec4(o/s,sqrt(1.-min(1.,l*l/(s*s))),1.); } } return r; }`;
function matPiel(d, u) {
  const m = mat({ map: d.mapas.piel_color, normalMap: d.mapas.piel_normal, roughness: 1, metalness: 0 }, {
    cabVert: 'attribute vec4 aux; varying vec4 vAx; varying vec3 vB,vNB;', vertice: 'vAx=vec4(aux.x/255.,aux.y,aux.z/127.,aux.w); vB=position*' + d.c.E.toFixed(4) + '; vNB=normal;',
    cabFrag: `varying vec4 vAx; varying vec3 vB,vNB; uniform sampler2D uMapa; uniform sampler2D uManoC; uniform float uManoN; uniform vec3 uTez,uTezM; uniform float uSol,uBoca,uCab,uDet,uSSS,uMun; uniform vec3 uYema[5]; ${CAPAS}\n${CAPAFN} float ba_,hu_,sol_=1.,tr_,re_,alto_=0.; vec4 go_;
      // Dorso: venas que se ramifican hacia los nudillos. Palma y yemas: crestas de huella cada 0,47 mm, en remolino alrededor de cada yema
      float vena_(vec3 p,vec3 n){ float a=abs(p.x)-uMun; vec2 q=vec2(a*1.5+step(0.,p.x)*.37,p.z*4.6+a*.5); q.y+=.10*(texture2D(uPoro,q*vec2(.8,.3)).b-.5); float v=abs(texture2D(uPoro,q).b-.5), w=abs(texture2D(uPoro,q*vec2(1.7,1.5)+.31).b-.5); return max(smoothstep(.050,.008,v),.55*smoothstep(.035,.004,w))*smoothstep(.30,.75,n.y)*smoothstep(-.09,-.03,a)*smoothstep(.115,.075,a); }
      float huella_(vec3 p,vec3 n){ vec3 q=vec3(abs(p.x),p.yz); float d=1.; vec3 o=vec3(0.); for(int i=0;i<5;i++){ vec3 e=q-uYema[i]; float l=dot(e,e); if(l<d){ d=l; o=e; } } d=sqrt(d); vec4 r=texture2D(uPoro,q.xz*9.); float k_=6.2832/.00047,f1=sin((length(o*vec3(.72,1.,1.12))+.0011*(r.b-.5))*k_),f2=sin((q.x*.8+q.z*.35+.0045*r.b)*k_),t_=smoothstep(.011,.017,d),f=mix(f1,f2,t_)*(1.-1.1*t_*(1.-t_)); vec3 g=fwidth(p); float px=max(g.x,max(g.y,g.z)); return f*smoothstep(.00024,.00010,px)*smoothstep(.35,-.15,n.y); }`,
    color: `re_=floor(vAx.y+.5); sol_=uSol*(1.-.7*smoothstep(uCab+.185,uCab+.225,vB.y)*step(re_,3.)); vec4 mp_=texture2D(uMapa,vMapUv); tr_=re_>2.5?0.:mp_.g; float den_=step(4.5,re_)*step(re_,5.5), enc_=step(3.5,re_)*step(re_,4.5), pie_=1.-step(1.5,re_)*step(re_,5.5);
      vec3 vb_=vB-vec3(0.,uCab,0.); float meji_=exp(-dot((vec3(abs(vb_.x),vb_.y,vb_.z)-vec3(.045,.085,-.075))*vec3(26.,30.,16.),(vec3(abs(vb_.x),vb_.y,vb_.z)-vec3(.045,.085,-.075))*vec3(26.,30.,16.)))+.7*exp(-dot((vb_-vec3(0.,.088,-.115))*46.,(vb_-vec3(0.,.088,-.115))*46.));
      if(re_>5.5){ vec3 hm_=texture2D(uManoC,vMapUv).rgb; hm_=mix(hm_,dot(hm_,vec3(.3,.55,.15))*vec3(1.44,.89,.66),.90); diffuseColor.rgb=hm_*uTezM; mp_=vec4(.55,0.,0.,0.); } else diffuseColor.rgb*=mix(vec3(1.),uTez,pie_); { // la sangre absorbe verde y azul: más en mejillas, nariz, orejas, nudillos y yemas; las venas se ven menos con más melanina
        float ma_=re_>5.5?abs(vB.x)-uMun:0.; float sg_=re_>5.5?.20+.30*smoothstep(.085,.16,ma_)+.22*exp(-pow((ma_-.075)*55.,2.))*step(.2,vNB.y):re_<1.5?.17+.30*meji_+.34*tr_:0.; sg_*=(re_>5.5?1.:.8+.5*ruidoT(vB,vNB,6.).b)*smoothstep(.03,.34,dot(diffuseColor.rgb,vec3(.3,.5,.2)))*(re_>5.5?.42:1.); diffuseColor.rgb*=exp(-sg_*vec3(.03,.36,.32))*(1.+.10*sg_); { float lu_=dot(diffuseColor.rgb,vec3(.3,.55,.15)); diffuseColor.rgb=mix(vec3(lu_),diffuseColor.rgb,mix(.70,re_>5.5?.72:.90,smoothstep(.04,.30,lu_)))*mix(1.22,1.04,smoothstep(.05,.30,lu_)); }
        if(re_>5.5){ float cl_=smoothstep(.10,.36,dot(uTezM,vec3(.33))*.36), v_=vena_(vB,vNB); diffuseColor.rgb*=mix(vec3(1.),vec3(.70,.86,.93),v_*.85*cl_); float h_=huella_(vB,vNB); diffuseColor.rgb*=1.+.055*h_; alto_=v_*.00035+h_*.000028; } }
      diffuseColor.rgb*=mix(vec3(1.),vec3(1.10,.80,.78),clamp(uRubor*pie_*(re_<1.5?meji_*1.1+.12:.15),0.,1.));
      { float mk_=uMarca*pie_*smoothstep(.60,.72,ruidoT(vB,vNB,7.).b+.12*ruidoT(vB,vNB,31.).a); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.62,.36,.36),mk_*.8); }
      ba_=pie_*barro_(vMundo,normalize(vNB))*(re_>5.5?1.:.9); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.092,.064,.042)*(.75+.5*ruidoT(vB,vNB,19.).a),ba_*.93);
      float po_=pie_*uPolvo*(.25+.5*max(0.,vNB.y))*smoothstep(.35,.7,ruidoT(vB,vNB,9.).b); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.33,.25),po_*.5);
      hu_=pie_*max(uAgua,uSudor*.8); go_=pie_>.5?gotas_(vb_,(uAgua*.34+uSudor*.2)*smoothstep(1.6,.4,-0.+length(vViewPosition))):vec4(0.); diffuseColor.rgb*=1.-.10*hu_;
      float osc_=re_>1.5&&re_<5.5?mix(.16,.95,smoothstep(.0,.55,uBoca))*mix(.16,1.,smoothstep(-.062,-.100,vb_.z)):1.; if(re_>1.5&&re_<5.5) osc_*=mix(1.,.12,smoothstep(.013,.022,abs(vb_.x))); if(re_>1.5&&re_<2.5) osc_*=.8; diffuseColor.rgb*=osc_;`,
    rug: `roughnessFactor=re_>1.5&&re_<5.5?(den_>.5?.22:.3):mp_.r; roughnessFactor=mix(roughnessFactor,.24,hu_*.62*(.55+.9*ruidoT(vB,vNB,5.).b)); roughnessFactor=mix(roughnessFactor,mix(.92,.42,uAgua),ba_); if(go_.a>.5) roughnessFactor=.08; roughnessFactor=clamp(roughnessFactor,.08,1.);` });
  m.userData.uniformes = { ...u, uMapa: { value: d.mapas.piel_mapa }, uManoN: { value: d.tinte ? 0.15 : 1 }, uManoC: { value: d.manoMapa ? d.manoMapa() : d.mapas.piel_color }, uTezM: { value: V(...(d.tinte?.tezM || [1, 1, 1])) }, uTez: { value: V(...(d.tinte?.tez || [1, 1, 1])) }, uPoro: FINO.uPoro, uCab: { value: d.P[3].y }, uSSS: SSS, uMun: { value: Math.abs(d.P[6].x) }, uYema: { value: d.P.length > 45 ? [33, 36, 39, 42, 45].map((i, j) => V(Math.abs(d.P[i].x) + (j ? .011 : .008), d.P[i].y - (j ? .009 : .006), d.P[i].z - (j ? 0 : .012))) : [0, 1, 2, 3, 4].map(() => V()) } };
  return gancho(m, (s) => { LUZ(s, `vec3 nGeo_;
    void RE_Piel(const in IncidentLight L,const in vec3 pos,const in vec3 N,const in vec3 V_,const in vec3 cN,const in PhysicalMaterial material,inout ReflectedLight r){
      // Dispersión: el rojo viaja más lejos bajo la piel, así que ve un relieve más suave y cruza el borde de sombra
      vec3 nr=normalize(mix(N,nGeo_,.72*uSSS)), ng=normalize(mix(N,nGeo_,.34*uSSS)); vec3 nl=vec3(dot(nr,L.direction),dot(ng,L.direction),dot(N,L.direction)); float cu=re_>1.5&&re_<5.5?.25:1.; vec3 w=(re_>5.5?vec3(.17,.11,.085):vec3(.27,.13,.08))*uSSS*cu*(1.-ba_); vec3 df=clamp((nl+w)/((1.+w)*(1.+w)),0.,1.);
      r.directDiffuse+=df*L.color*BRDF_Lambert(material.diffuseColor);
      // Orejas y aletas de la nariz dejan pasar la luz
      float at=pow(clamp(dot(V_,-normalize(L.direction+N*.35)),0.,1.),3.)*tr_*uSSS; r.directDiffuse+=at*L.color*vec3(.95,.17,.06)*RECIPROCAL_PI*(1.-ba_);
      float n0=clamp(dot(N,L.direction),0.,1.); if(n0>0.){ vec3 H=normalize(L.direction+V_); float nv=clamp(dot(N,V_),0.,1.),nh=clamp(dot(N,H),0.,1.),vh=clamp(dot(V_,H),0.,1.); float a1=material.roughness*material.roughness,a2=a1*.42; float F=(.028+.972*pow(1.-vh,5.))*(1.-.85*smoothstep(.72,.9,texture2D(uMapa,vMapUv).r)*step(re_,1.5));
        r.directSpecular+=L.color*n0*F*(.82*V_GGX_SmithCorrelated(a1,n0,nv)*D_GGX(a1,nh)+.18*V_GGX_SmithCorrelated(a2,n0,nv)*D_GGX(a2,nh)); } }
    #undef RE_Direct
    #define RE_Direct RE_Piel`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `nGeo_=nonPerturbedNormal; vec2 ns_=normalScale;
      #ifdef USE_NORMALMAP_TANGENTSPACE
      { vec3 mn=texture2D(normalMap,vNormalMapUv).xyz*2.-1.; float ar_=1.+1.5*max(0.,vAx.z); mn.xy*=ns_*ar_*(re_>5.5?uManoN:1.); float ce_=uDet*smoothstep(1.5,.35,length(vViewPosition)); if(ce_>.01&&(re_<1.5||re_>5.5)) mn.xy+=((texture2D(uPoro,vNormalMapUv*21.).rg-.5)*.95+(texture2D(uPoro,vNormalMapUv*47.).rg-.5)*.45)*ce_; mn.xy*=1.-.5*ba_; if(go_.a>.5) mn.xy=mn.xy*.2+go_.xy*.55; normal=normalize(tbn*mn);
        if(re_>5.5){ vec3 px_=dFdx(-vViewPosition),py_=dFdy(-vViewPosition),r1_=cross(py_,normal),r2_=cross(normal,px_); float de_=dot(px_,r1_); normal=normalize(abs(de_)*normal-sign(de_)*(dFdx(alto_)*r1_+dFdy(alto_)*r2_)); } }
      #endif`).replace('#include <aomap_fragment>', `{ vec3 ao_=pow(vec3(clamp(vAx.x*(1.-.35*max(0.,vAx.z)),0.,1.)),vec3(.62,.86,.95)); if(re_<1.5){ float ab_=smoothstep(.15,-.85,inverseTransformDirection(normal,viewMatrix).y)*smoothstep(.12,.02,vB.y-uCab); ao_*=mix(vec3(1.),vec3(.50,.38,.35),ab_); } reflectedLight.indirectDiffuse*=ao_; reflectedLight.indirectSpecular*=ao_.g*ao_.g; }`).replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor=vec3(.028*(1.-.85*smoothstep(.72,.9,mp_.r)*step(re_,1.5)));')
      // La luz de la sala también se mezcla bajo la piel: el rojo llega de más lejos, y en orejas y aletas cruza desde atrás
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
      #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
      if(uSSS>.01){ vec3 a_=getIBLIrradiance(nGeo_), v_=getIBLIrradiance(normalize(nGeo_*.35+geometryViewDir)); iblIrradiance=mix(iblIrradiance,vec3(mix(a_.r,v_.r,.22),mix(iblIrradiance.g,a_.g,.5),mix(iblIrradiance.b,a_.b,.3)),uSSS); if(tr_>.02) iblIrradiance+=getIBLIrradiance(-nGeo_)*tr_*vec3(.32,.07,.03)*uSSS; }
      #endif`)
      // Borde de sombra teñido: donde la luz se apaga, el rojo se apaga el último
      .replace(/directLight\.color \*= \( directLight\.visible && receiveShadow \) \? (getShadow\( directionalShadowMap[^;]*?\)) : 1\.0;/, 'if(directLight.visible&&receiveShadow){ float sh_=$1; directLight.color*=mix(vec3(sh_),pow(vec3(sh_),vec3(.66,.88,.95)),uSSS); }'); });
}
export const BANDA = { alfa: [0.012, 0.42, 0.36], rival: [0.55, 0.035, 0.02] };
const brazos = (P) => (P[4].x < 0 ? [P[4], P[5], P[7], P[8]] : [P[7], P[8], P[4], P[5]]);
function matRopa(d, u) {
  const m = mat({ map: d.mapas.ropa_color, normalMap: d.mapas.ropa_normal, roughness: 1, metalness: 0, side: THREE.DoubleSide }, {
    cabVert: 'attribute vec4 aux; varying vec4 vAx; varying vec3 vB,vNB;', vertice: 'vAx=vec4(aux.x,aux.y/255.,aux.z,aux.w); vB=position*' + d.c.E.toFixed(4) + '; vNB=normal;',
    cabFrag: `precision highp sampler2DArray; varying vec4 vAx; varying vec3 vB,vNB; uniform sampler2D uOrm; uniform vec3 uRefA,uRefB,uTinA,uTinB; uniform sampler2DArray uTrama; uniform float uEsc[8]; uniform float uSol; uniform vec4 uBanda; uniform vec3 uHo[4]; ${CAPAS}\n${CAPAFN} float ba_,hu_,sol_=1.,pel_; int im_; vec4 tr_; vec3 orm_;`,
    color: `im_=int(vAx.x+.5); orm_=texture2D(uOrm,vMapUv).rgb; tr_=texture(uTrama,vec3(vMapUv*uEsc[im_],float(im_)));
      // Brazalete de equipo: tela cosida sobre la manga, visible a distancia
      if(uBanda.a>.5){ vec3 h_=uHo[vB.x>0.?2:0], c_=uHo[vB.x>0.?3:1]-h_; float t_=dot(vB-h_,c_)/dot(c_,c_), d_=length(vB-h_-c_*t_), b_=smoothstep(.40,.408,t_)*smoothstep(.66,.652,t_)*step(d_,.105); float co_=smoothstep(.006,.003,min(abs(t_-.425),abs(t_-.635)))*step(-.1,sin(t_*0.+atan(vB.z-h_.z,vB.x-h_.x)*90.)); diffuseColor.rgb=mix(diffuseColor.rgb,uBanda.rgb*(1.-.35*co_),b_); }
      if(uTinA.x>=0.){ vec3 b_=max(diffuseColor.rgb,vec3(.002)); vec3 la_=log(b_/uRefA), lb_=log(b_/uRefB); float ma_=dot(la_,vec3(.333)), mb_=dot(lb_,vec3(.333)); float da_=length(la_-ma_)+.22*abs(ma_), db_=length(lb_-mb_)+.22*abs(mb_); float w_=smoothstep(-.12,.12,db_-da_); float lej_=smoothstep(1.7,1.1,min(da_,db_)); if(vB.y<.17){ w_=0.; lej_=smoothstep(.75,.45,db_)*smoothstep(.01,.03,vB.y); } vec3 L_=vec3(.3,.5,.2); float ka_=clamp(dot(b_,L_)/dot(uRefA,L_),.4,1.9), kb_=clamp(dot(b_,L_)/dot(uRefB,L_),.4,1.9);
      if(im_!=6&&im_!=7) diffuseColor.rgb=mix(b_,min(vec3(.9),mix(uTinB*mix(1.,kb_,.75),uTinA*mix(1.,ka_,.6),w_)),lej_); }
      diffuseColor.rgb*=.62+.76*tr_.a; pel_=im_==4?1.:im_==3?.8:im_<3?.45:0.;
      float abs_=im_>4?.12:1.; float ax_=smoothstep(.72,.35,length((vB-vec3(sign(vB.x)*.17,${d.P[4].y.toFixed(3)}-.07,.0))*vec3(1.,.9,.8))*3.4)+.8*smoothstep(.6,.2,length((vB-vec3(0.,${(d.P[2].y + 0.02).toFixed(3)},.13))*vec3(1.1,.7,1.))*3.2); float su_=uSudor*step(vAx.x,4.5)*smoothstep(.35,.75,ax_*(.55+.8*ruidoT(vB,vNB,4.).b));
      hu_=clamp(max(uAgua*(.72+.5*ruidoT(vB,vNB,2.3).b),su_*.85),0.,1.); diffuseColor.rgb*=1.-.50*hu_*abs_; diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.5,.2))),diffuseColor.rgb,1.+.18*hu_*abs_);
      ba_=barro_(vMundo,normalize(vNB)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.105,.074,.048)*(.7+.6*ruidoT(vB,vNB,17.).a)*(1.-.35*uAgua),ba_*.95); float po_=uPolvo*(.22+.55*max(0.,vNB.y)+.35*smoothstep(.45,.0,vMundo.y-uSuelo)+.3*(1.-orm_.r))*(1.-uAgua)*smoothstep(.28,.72,ruidoT(vB,vNB,6.).b); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.35,.26),clamp(po_,0.,1.)*.55); sol_=uSol;`,
    rug: `roughnessFactor=orm_.g; roughnessFactor=mix(roughnessFactor,im_>4?.22:.5,hu_*.75); roughnessFactor=mix(roughnessFactor,mix(.95,.4,uAgua),ba_); pel_*=(1.-hu_)*(1.-ba_);` });
  m.userData.uniformes = { ...u, uOrm: { value: d.mapas.ropa_orm }, uTrama: FINO.uTrama, uPoro: FINO.uPoro, uEsc: { value: d.esc }, uRefA: { value: V(...(d.ref?.[0] || [1, 1, 1])) }, uRefB: { value: V(...(d.ref?.[1] || [1, 1, 1])) }, uTinA: { value: V(...(d.tinte?.arriba || [-1, 0, 0])) }, uTinB: { value: V(...(d.tinte?.abajo || d.ref?.[1] || [0, 0, 0])) }, uBanda: { value: new THREE.Vector4(0, 0, 0, 0) }, uHo: { value: brazos(d.P) } };
  return gancho(m, (s) => { LUZ(s, `void RE_Ropa(const in IncidentLight L,const in vec3 pos,const in vec3 N,const in vec3 V_,const in vec3 cN,const in PhysicalMaterial material,inout ReflectedLight r){
      RE_Direct_Physical(L,pos,N,V_,cN,material,r); float nl=dot(N,L.direction), nv=clamp(dot(N,V_),0.,1.); // pelusa: la fibra levantada recoge luz en el borde
      r.directDiffuse+=pel_*L.color*material.diffuseColor*RECIPROCAL_PI*(clamp((nl+.3)/1.69,0.,1.)-clamp(nl,0.,1.)*.4+pow(1.-nv,3.)*clamp(nl+.35,0.,1.)*.9); }
    #undef RE_Direct
    #define RE_Direct RE_Ropa`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `
      #ifdef USE_NORMALMAP_TANGENTSPACE
      { vec3 mn=texture2D(normalMap,vNormalMapUv).xyz*2.-1.; mn.xy*=normalScale; mn.xy+=(tr_.rg-.5)*1.5*(1.-.45*hu_)*(1.-.8*ba_); normal=normalize(tbn*mn); }
      #endif`).replace('#include <aomap_fragment>', `{ float ao_=vAx.y*mix(1.,orm_.r,.85)*(.72+.28*tr_.b); if(!gl_FrontFacing) ao_*=.6; reflectedLight.indirectDiffuse*=ao_*(1.+pel_*.25*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.)); reflectedLight.indirectSpecular*=ao_*ao_; reflectedLight.directDiffuse*=mix(1.,orm_.r,.35)*(gl_FrontFacing?1.:.7); }`); });
}
function matPelo(d, u) {
  const t = new THREE.Color(...d.c.pelo), m = mat({ color: t, roughness: 0.55, metalness: 0, side: THREE.DoubleSide, alphaTest: 0.3, alphaToCoverage: true, alphaMap: null }, {
    cabVert: 'attribute vec4 aux,tang; varying vec4 vAx; varying vec2 vU; varying vec3 vB,vT; uniform float uAguaP; uniform vec3 uInercia;',
    vertice: 'vAx=vec4(aux.xy,tang.w,0.); vU=uv; vB=position*' + d.c.E.toFixed(4) + '; { float s_=aux.x*aux.x*(1.-aux.y); float a_=tang.w*6.28; vec3 vi_=vec3(sin(uTiempo*2.3+a_+vB.y*9.),.35*sin(uTiempo*3.7+a_*2.),cos(uTiempo*1.9+a_))*uViento*.0065*(1.-.75*uAguaP); transformed+=s_*(vi_+uInercia+vec3(0.,-.006*uAguaP,0.))/' + d.c.E.toFixed(4) + '; }',
    cabFrag: `varying vec4 vAx; varying vec2 vU; varying vec3 vB,vT; uniform sampler2D uPelo; uniform float uAguaP,uSol; float sol_=1.; vec4 hp_;`,
    color: `hp_=texture2D(uPelo,vU); sol_=uSol; vec2 tx_=fwidth(vU)*1024.; float al_=hp_.a*(1.+.32*max(0.,log2(max(1.,max(tx_.x,tx_.y))))); diffuseColor.a*=al_; diffuseColor.rgb*=(.45+1.0*hp_.r)*(.84+.32*vAx.z)*mix(.55,1.12,smoothstep(0.,.55,vAx.x))*(1.-.45*uAguaP); if(vAx.y>.5){ diffuseColor.rgb=vec3(.022,.016,.013); diffuseColor.a=1.; }`, rug: 'roughnessFactor=mix(.55,.3,uAguaP);' });
  m.userData.uniformes = { ...u, uPelo: { value: PELO }, uAguaP: u.uAgua };
  return gancho(m, (s) => { LUZ(s, `void RE_Pelo(const in IncidentLight L,const in vec3 pos,const in vec3 N,const in vec3 V_,const in vec3 cN,const in PhysicalMaterial material,inout ReflectedLight r){
      vec3 T=normalize(vT); float nl=dot(N,L.direction), env=clamp((nl+.45)/1.45,0.,1.); vec3 H=normalize(L.direction+V_); float d=vAx.z-.5; vec3 T1=normalize(T+N*(.10+.16*d+.22*(hp_.g-.5))), T2=normalize(T+N*(-.16+.2*d)); float h1=dot(T1,H),h2=dot(T2,H),s1=sqrt(max(0.,1.-h1*h1)),s2=sqrt(max(0.,1.-h2*h2)); float tl=dot(T,L.direction); float kd=mix(1.,sqrt(max(0.,1.-tl*tl)),.55);
      r.directDiffuse+=env*kd*L.color*BRDF_Lambert(material.diffuseColor)*1.05; float e1=mix(90.,150.,uAguaP), k=1.-step(.5,vAx.y); r.directSpecular+=env*L.color*k*(.030*(1.+uAguaP*1.4)*pow(s1,e1)+material.diffuseColor*.75*pow(s2,26.))*(.4+.9*hp_.r);
      r.directDiffuse+=k*pow(clamp(dot(V_,-L.direction),0.,1.),5.)*L.color*material.diffuseColor*.35*(1.-vAx.x*.2); }
    #undef RE_Direct
    #define RE_Direct RE_Pelo`);
    s.vertexShader = s.vertexShader.replace('#include <skinnormal_vertex>', '#include <skinnormal_vertex>\nvec3 tn_=tang.xyz;\n#ifdef USE_SKINNING\n tn_=(skinMatrix*vec4(tn_,0.)).xyz;\n#endif\n vT=normalize((viewMatrix*vec4(tn_,0.)).xyz);');
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal; normal=normalize(normal+(hp_.g-.5)*.9*cross(normal,normalize(vT)));').replace('#include <alphatest_fragment>', 'if(vAx.y>.5?diffuseColor.a<.2:diffuseColor.a<.3) discard; diffuseColor.a=smoothstep(.3,.62,diffuseColor.a);').replace('#include <aomap_fragment>', '{ float ao_=mix(.28,1.,smoothstep(.0,.5,vAx.x))*(.6+.5*hp_.r); reflectedLight.indirectDiffuse*=ao_; reflectedLight.indirectSpecular*=ao_*.35; }'); });
}
// Todos los ojos del mundo en una sola llamada de dibujo
function globos(escena) {
  if (ojos && ojos.parent === escena) return ojos; const n = 64, g = new THREE.SphereGeometry(1, 28, 20).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.acos(lim(-p.getZ(i), -1, 1)), k = 1 + 0.085 * Math.max(0, 1 - (a / 0.52) ** 2); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
  const m = mat({ color: 0xffffff, roughness: 0.05, envMapIntensity: 1.9 }, { cabVert: 'attribute vec4 aOjo; varying vec3 vO,vVo; varying vec4 vOj;', vertice: 'vO=normalize(position); vOj=aOjo; { mat4 mi_=modelMatrix*instanceMatrix; vec3 wp_=(mi_*vec4(position,1.)).xyz; vVo=normalize(transpose(mat3(mi_))*(cameraPosition-wp_)); }', cabFrag: 'varying vec3 vO,vVo; varying vec4 vOj; uniform sampler2D uPoro; float sol_=1.,iri_;',
    color: `sol_=vOj.z; vec3 q_=normalize(vO), vv_=normalize(vVo); float a_=acos(clamp(-q_.z,-1.,1.)); iri_=0.; vec3 es_=vec3(.60,.545,.50); { vec2 ve_=vec2(atan(q_.y,q_.x)*1.4,a_*1.1); float v1=texture2D(uPoro,ve_*vec2(.55,.16)).b, v2=texture2D(uPoro,ve_*vec2(1.7,.35)+.3).a; float ven_=smoothstep(.035,.0,abs(v1-.5))*.5+smoothstep(.03,.0,abs(v2-.5))*.35; es_=mix(es_,vec3(.50,.16,.11),clamp((ven_*.75+.14)*smoothstep(.62,1.25,a_)+vOj.w*.12,0.,.7)); }
      vec3 co_=es_; if(a_<.60){ // refracción en la córnea hasta el plano del iris
        vec3 nc_=normalize(vec3(q_.xy*1.55,q_.z)); vec3 rf_=refract(-vv_,nc_,1./1.376); vec3 o_=q_*1.05; vec2 h_=o_.xy+rf_.xy*max(0.,-.865-o_.z)/max(.15,rf_.z); float r_=length(h_)/.485, an_=atan(h_.y,h_.x); float pu_=mix(.20,.62,vOj.x);
        float f1=texture2D(uPoro,vec2(an_*1.91,r_*.10)).a, f2=texture2D(uPoro,vec2(an_*4.2+.3,r_*.22)).a; float fi_=.45+1.15*f1*f1+.55*(f2-.5); vec3 ir_=instanceColorV_*fi_; float co2_=smoothstep(pu_+.20,pu_+.04,r_+.10*(f1-.5)); ir_=mix(ir_,ir_*vec3(1.6,1.15,.62)+vec3(.012,.006,.0),co2_*.65); ir_*=1.-.72*smoothstep(.76,1.02,r_); ir_*=.7+.6*smoothstep(-.6,.8,-h_.y/.485);
        ir_=mix(vec3(.0035),ir_,smoothstep(pu_-.035,pu_+.035,r_+.03*(f2-.5))); iri_=1.-smoothstep(.93,1.07,r_); co_=mix(es_*mix(1.,.55,smoothstep(1.22,1.,r_)),ir_,iri_); }
      diffuseColor.rgb=co_; float lid_=smoothstep(.55,-.02,q_.y+.12)*.72+.28; diffuseColor.rgb*=lid_*mix(.62,1.,smoothstep(1.35,.55,a_));` });
  m.userData.uniformes = { uPoro: FINO.uPoro }; gancho(m, (s) => { LUZ(s, `void RE_Ojo(const in IncidentLight L,const in vec3 pos,const in vec3 N,const in vec3 V_,const in vec3 cN,const in PhysicalMaterial material,inout ReflectedLight r){
      RE_Direct_Physical(L,pos,N,V_,cN,material,r); vec3 H=normalize(L.direction+V_); float h_=max(0.,dot(N,H)); // película de lágrima: destello nítido con halo
      r.directSpecular+=L.color*step(0.,dot(N,L.direction))*(smoothstep(.9962,.9985,h_)*.55+pow(h_,220.)*.05); }
    #undef RE_Direct
    #define RE_Direct RE_Ojo`); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 instanceColorV_;').replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING_COLOR\n instanceColorV_=instanceColor;\n#endif'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 instanceColorV_;').replace('#include <color_fragment>', '').replace('#include <aomap_fragment>', '{ float l_=smoothstep(.55,-.1,vO.y)*.75+.25; reflectedLight.indirectDiffuse*=l_; reflectedLight.indirectSpecular*=l_*l_; reflectedLight.directDiffuse*=mix(.55,1.,l_); vec3 Rj_=reflect(-normalize(vViewPosition),normal); float re_=max(smoothstep(.945,.972,dot(Rj_,normalize(vec3(-.42,.50,.76)))),.35*smoothstep(.985,.993,dot(Rj_,normalize(vec3(.45,-.12,.88))))); reflectedLight.directSpecular+=(irradiance+iblIrradiance*1.2+.02)*RECIPROCAL_PI*re_*1.1*smoothstep(1.35,1.,acos(clamp(-normalize(vO).z,-1.,1.))); /* la ventana del cielo sobre la lágrima */ }'); });
  ojos = new THREE.InstancedMesh(g, m, n); ojos.instanceMatrix.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aOjo', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage)); ojos.frustumCulled = false; ojos.count = 0; ojos.name = 'ojos'; ojos.libres = Array.from({ length: n / 2 }, (_, i) => i); for (let i = 0; i < n; i++) { ojos.setColorAt(i, new THREE.Color(1, 1, 1)); ojos.setMatrixAt(i, NADA); } escena.add(ojos); return ojos;
}
const NADA = new THREE.Matrix4().makeScale(0, 0, 0), m4 = new THREE.Matrix4(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), eu = new THREE.Euler(), va = V(), vb = V(), IDX = Object.fromEntries(EXPRESIONES.map((n, i) => [n, i]));
const NIVEL = [2.6, 7, 18]; // metros (con campo de visión de 70°) a los que baja el detalle

export class Humano {
  // esq: esqueleto compartido con el cuerpo. propio: primera persona, la cabeza solo proyecta sombra
  constructor(escena, id, esq, { propio = false, equipo = '' } = {}) {
    const d = (this.d = MOD[id].d); this.id = id; this.propio = propio; this.escena = escena; this.nivel = propio ? 0 : 2; this.capas = capas.nuevas(); d.usos.add(this);
    this.u = Object.fromEntries(['uSudor', 'uAgua', 'uBarro', 'uBarroAlto', 'uPolvo', 'uRubor', 'uMarca', 'uSuelo', 'uBoca'].map((k) => [k, { value: 0 }])); this.u.uSol = { value: 1 }; this.u.uDet = { value: 1 }; this.u.uInercia = { value: V() };
    const p = d.piel, n = p.n; this.pos = Int16Array.from(p.pos); this.nor = Int8Array.from(p.nor); this.aux = Uint8Array.from(p.aux); this.xyz = Float32Array.from(d.base); this.N = new Float32Array(n * 3); this.A = new Float32Array(n); const din = (a, k, nn) => { const b = BA(a, k, nn); b.setUsage(THREE.DynamicDrawUsage); return b; };
    this.at = { position: din(this.pos, 4, true), normal: din(this.nor, 4, true), uv: BA(p.uv, 2, true), aux: din(this.aux, 4), skinIndex: BA(p.si, 4), skinWeight: BA(p.sw, 4, true) }; this.pielG = d.pielI.map((I) => geo(this.at, I));
    this.mp = anatomia.pielDebajo(matPiel(d, this.u), d); this.ua = anatomia.uniformes(d); this.mr = anatomia.enMaterial(matRopa(d, this.u), this.ua); this.mh = matPelo(d, this.u); const bind = new THREE.Matrix4().makeScale(d.c.E, d.c.E, d.c.E), malla = (g, m, nombre, som = true) => { const o = new THREE.SkinnedMesh(g, m); o.bind(esq, bind); o.castShadow = som; o.receiveShadow = true; o.frustumCulled = false; o.name = nombre; escena.add(o); return o; };
    // Las pestañas se mueven con el párpado: el pelo cercano necesita su propia copia de posiciones
    this.pp = Int16Array.from(d.pesta.p0); this.peloA = { ...d.pelo, position: din(this.pp, 4, true) }; this.peloG = d.peloG.map((g) => { const q = geo(this.peloA, g.index.array); q.setDrawRange(0, g.drawRange.count); return q; });
    if (propio) { const fant = () => new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); this.piel = malla(geo(this.at, d.manosI), this.mp, 'piel'); this.ropa = malla(geo(d.ropa, d.ropaCue), this.mr, 'ropa'); this.sombra = [malla(geo(this.at, d.pielI[1]), fant(), 'sombraCara'), malla(geo(d.ropa, d.ropaCab), fant(), 'sombraCasco')]; this.mallas = [this.piel, this.ropa, ...this.sombra]; if (d.anat) this.ropa.customDepthMaterial = anatomia.sombra(this.ua); }
    else { this.piel = malla(this.pielG[2], this.mp, 'piel'); this.ropa = malla(d.ropaG[2], this.mr, 'ropa'); this.pelo = malla(this.peloG[2], this.mh, 'pelo'); this.mallas = [this.piel, this.ropa, this.pelo]; if (d.anat) this.ropa.customDepthMaterial = anatomia.sombra(this.ua); this.o = globos(escena); this.hueco = this.o.libres.shift() ?? -1; if (this.hueco >= 0) { for (const i of [0, 1]) this.o.setColorAt(this.hueco * 2 + i, d.iris); this.o.instanceColor.needsUpdate = true; this.o.count = this.o.instanceMatrix.count; } }
    if (BANDA[equipo]) this.mr.userData.uniformes.uBanda.value.set(...BANDA[equipo], 1);
    this.piel.receiveShadow = false; this.cara = new Cara({ base: 'neutra' }); this.act = new Float32Array(53); this.act[0] = -1; this.reloj = Math.random() * 0.03; this.pc = V(); this.vc = V(); this.iner = V(); this.fu = V(); this.dist = 9; this.cabYaw = 0; this.cabPitch = 0;
  }
  // Compatibilidad con el rostro anterior
  get malla() { return this.piel; } get mira() { return this.cara; } get habla() { return this.cara.habla ? 1 : 0; } get m() { const w = this.cara.w; return { parpI: w[IDX.eyeBlink_L], parpD: w[IDX.eyeBlink_R], boca: w[IDX.jawOpen], dolor: w[IDX.browDown_L], cejas: w[IDX.browDown_L], alza: w[IDX.browInnerUp_L] }; }
  hablar(texto, ritmo) { return this.cara.hablar(texto, ritmo); }
  texturas() { const M = this.d.mapas; this.mp.map = M.piel_color; this.mp.normalMap = M.piel_normal; this.mp.userData.uniformes.uMapa.value = M.piel_mapa; this.mp.userData.uniformes.uManoC.value = this.d.manoMapa ? this.d.manoMapa() : M.piel_color; this.mr.map = M.ropa_color; this.mr.normalMap = M.ropa_normal; this.mr.userData.uniformes.uOrm.value = M.ropa_orm; }
  detalle(cam) {
    const d = (this.dist = cam.position.distanceTo(vb.setFromMatrixPosition(this.piel.skeleton.bones[3].matrixWorld)) * (Math.tan((cam.fov * Math.PI) / 360) / 0.7)); if (this.propio) return; let k = 0; while (k < 3 && d > NIVEL[k] * (this.nivel === k ? 1.1 : 1)) k++; if (k !== this.nivel) { this.nivel = k; this.piel.geometry = this.pielG[k]; this.ropa.geometry = this.d.ropaG[k]; this.pelo.geometry = this.peloG[k]; this.pelo.castShadow = k < 2; this.piel.receiveShadow = k === 0; this.act[0] = -1; } this.mp.userData.uniformes.uDet.value = k ? 0 : 1; if (d < 4 && this.fino !== false) afinarHumano(this.id);
  }
  // e: { p, q (cabeza), cam, foco, dolor, esfuerzo, fatiga, caido, fuera, alerta, alSol, emocion, fuerza, luz, resp }
  paso(e, dt) {
    const c = this.cara; if (e.foco) { va.copy(e.foco).sub(e.p).applyQuaternion(qa.copy(e.q).invert()).sub(vb.set(0, 0.125, -0.085)); if (va.z < -0.05) { e.yaw = Math.atan2(va.x, -va.z); e.pitch = Math.atan2(va.y, Math.hypot(va.x, va.z)); e.dist = va.length(); } } if ((this.rayo = (this.rayo ?? 0) - dt) <= 0) { this.rayo = 0.25; this.sol = !e.alSol || e.alSol(va.set(0, 0.12, -0.12).applyQuaternion(e.q).add(e.p)) ? 1 : 0; } this.u.uSol.value = this.solFijo ?? acercar(this.u.uSol.value, this.sol, 7, dt); e.luz ??= 0.35 + 0.6 * this.sol;
    c.paso(e, dt); if (this.fijas) for (const k in this.fijas) c.w[IDX[k]] = this.fijas[k]; this.u.uBoca.value = c.w[IDX.jawOpen] + 0.4 * c.w[IDX.mouthFunnel];
    // El pelo se queda atrás cuando la cabeza se mueve
    if (dt > 0) { vb.copy(e.p).sub(this.pc).divideScalar(dt); this.pc.copy(e.p); if (vb.length() > 12) vb.set(0, 0, 0); this.vc.lerp(vb, 1 - Math.exp(-14 * dt)); va.copy(this.vc).multiplyScalar(-0.0045).applyQuaternion(qa.copy(e.q).invert()).clampLength(0, 0.03); this.fu.addScaledVector(va.sub(this.iner), 130 * dt).multiplyScalar(Math.exp(-9 * dt)); this.iner.addScaledVector(this.fu, dt); this.u.uInercia.value.copy(this.iner); }
    this.reloj -= dt; if (!this.propio && this.nivel < 2 && this.reloj <= 0) { this.reloj = this.nivel ? 0.066 : 0.03; this.deformar(); }
    if (this.hueco >= 0) { const a = this.o.geometry.attributes.aOjo; for (const i of [0, 1]) { if (this.dist > 20 || !this.piel.visible) m4.copy(NADA); else { eu.set(c.y + c.derY, -(c.x + c.derX) + (i ? 1 : -1) * c.verg, 0, 'YXZ'); qb.setFromEuler(eu).premultiply(e.q); m4.compose(va.copy(this.d.ojos[i]).applyQuaternion(e.q).add(e.p), qb, vb.setScalar(this.d.c.radio)); } this.o.setMatrixAt(this.hueco * 2 + i, m4); a.setXYZW(this.hueco * 2 + i, c.pupila, 1, this.u.uSol.value, e.fatiga || 0); } this.o.instanceMatrix.needsUpdate = a.needsUpdate = true; }
  }
  // Músculos de la cara: suma dispersa de expresiones, normales nuevas y compresión de la piel (arrugas)
  deformar(forzar) {
    const w = this.cara.w, a = this.act; let cam = 0; for (let i = 0; i < 53; i++) cam = Math.max(cam, Math.abs(w[i] - a[i])); if (cam < 0.004 && !forzar) return; a.set(w); const t0 = performance.now(), x = this.xyz, b = this.d.base, n = COM.n, k = 32767 / this.d.c.E, pos = this.pos; x.set(b);
    for (let e = 0; e < 53; e++) { const f = w[e]; if (f < 0.004) continue; const { ix, v } = COM.mor[e]; for (let i = 0, j = 0; i < ix.length; i++, j += 3) { const q = ix[i] * 3; x[q] += v[j] * f; x[q + 1] += v[j + 1] * f; x[q + 2] += v[j + 2] * f; } }
    for (let i = 0; i < n; i++) { pos[i * 4] = x[i * 3] * k; pos[i * 4 + 1] = x[i * 3 + 1] * k; pos[i * 4 + 2] = x[i * 3 + 2] * k; } normales(x, COM.niveles[0], this.N, this.A); escribeN(this.N, this.nor); const A = this.A, A0 = this.d.area0, R = COM.rep, au = this.aux; for (let i = 0; i < n; i++) { const r = R[i]; au[i * 4 + 2] = A0[r] > 0 ? lim((1 - A[r] / A0[r]) * 2.2) * 127 : 0; }
    for (const q of ['position', 'normal', 'aux']) { const t = this.at[q]; t.clearUpdateRanges(); t.addUpdateRange(0, n * 4); t.needsUpdate = true; }
    if (this.nivel === 0) { const { L, de, p0 } = this.d.pesta, p = this.pp; for (let i = 0; i < L.length; i++) { const o = L[i] * 4, v = de[i] * 3; for (let j = 0; j < 3; j++) p[o + j] = p0[o + j] + (x[v + j] - b[v + j]) * k; } this.peloA.position.needsUpdate = true; } estado.morfos = performance.now() - t0;
  }
  /** los músculos siguen a los huesos */
  musculos(P, R) { if (this.ropa.visible) anatomia.angulos(P, R, this.ua); }
  // Capas dinámicas según entorno y esfuerzo
  entorno(e, suelo, dt) { const c = capas.paso(this.capas, e, dt), u = this.u; this.ponCapas(c, suelo); return c; }
  ponCapas(c, suelo) { const u = this.u; u.uSudor.value = c.sudor; u.uAgua.value = c.agua; u.uBarro.value = c.barro; u.uBarroAlto.value = c.barroAlto; u.uPolvo.value = c.polvo; u.uRubor.value = c.rubor; u.uMarca.value = c.marca; u.uSuelo.value = suelo; }
  visible(v) { this.mallas.forEach((m) => (m.visible = v)); if (!v && this.hueco >= 0) { for (const i of [0, 1]) this.o.setMatrixAt(this.hueco * 2 + i, NADA); this.o.instanceMatrix.needsUpdate = true; } }
  quitar() { this.d.usos.delete(this); this.mallas.forEach((m) => { m.removeFromParent(); m.material.dispose(); }); [...this.pielG, ...this.peloG].forEach((g) => g.dispose()); if (this.hueco >= 0) { for (const i of [0, 1]) this.o.setMatrixAt(this.hueco * 2 + i, NADA); this.o.instanceMatrix.needsUpdate = true; this.o.libres.push(this.hueco); this.hueco = -1; } }
}
