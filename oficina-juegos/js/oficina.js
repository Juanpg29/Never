// Edificio: une la geometría por textura, aplica la luz horneada y crea reflejos por sala.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const R = './recursos/', TL = new THREE.TextureLoader(), col = new THREE.Color(), TEX = {};
export const tex = (u, c = true, rep = true) => TEX[u] ??= (() => { const t = TL.load(u); if (c) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; })();
const CON_TEX = { roble: 1, nogal: 1, porcelanato: 1, yeso: 1, piedra: 1, tela: 2, cuero: 2, alfombra: 2, fieltro: 2 }; // 2 = gris que se tiñe
const RUG = { roble: [1, 0], nogal: [.8, 0], porcelanato: [1, 0], yeso: [1, 0], piedra: [1, 0], tela: [1, 0], cuero: [1, 0], alfombra: [1, 0], fieltro: [1, 0] };
const LUZ = `#if defined( RE_IndirectDiffuse )
#ifdef USE_LIGHTMAP
vec3 lmL = texture2D(lightMap, vLightMapUv).rgb; lmL *= lmL; vec3 lightMapIrradiance = lmL * lightMapIntensity; irradiance += lightMapIrradiance; float ocE = clamp(dot(lmL, vec3(.3333)) * uOcE, .0, 1.);
#else
float ocE = 1.;
#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
vec3 refE = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness ) * ocE; if (refE.x >= 0. && refE.x < 60.) radiance += refE;
#endif`;
// nM lleva la rugosidad en el canal azul y la normal en rojo/verde (la z se reconstruye)
function parche(m, { liso, nM } = {}) {
  m.onBeforeCompile = s => {
    s.uniforms.uOcE = { value: 9 }; if (nM) s.uniforms.uNM = { value: nM };
    s.fragmentShader = 'uniform float uOcE;\n' + (nM ? 'uniform sampler2D uNM;\n' : '') + (liso ? 'varying vec2 vRM;\n' : '') + s.fragmentShader.replace('#include <lights_fragment_maps>', LUZ);
    if (liso) { s.vertexShader = 'attribute vec2 aRM;varying vec2 vRM;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRM=aRM;'); s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vRM.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vRM.y;'); }
    if (nM) s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'vec3 nmT=texture2D(uNM,vMapUv).xyz;float roughnessFactor=clamp(roughness*nmT.z,.04,1.);')
      .replace('#include <normal_fragment_maps>', `vec2 nd=(nmT.xy*2.-1.);vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);vec2 s0=dFdx(vMapUv),s1=dFdy(vMapUv);vec3 Nn=normal,c0=cross(q1,Nn),c1=cross(Nn,q0),Tt=c0*s0.x+c1*s1.x,Bb=c0*s0.y+c1*s1.y;float dt=max(dot(Tt,Tt),dot(Bb,Bb));float sc=dt==0.?0.:inversesqrt(dt)*faceDirection;normal=normalize(Tt*nd.x*sc+Bb*nd.y*sc+Nn*sqrt(max(0.,1.-dot(nd,nd))));`);
  };
  m.customProgramCacheKey = () => 'of' + (liso ? 1 : 0) + (nM ? 1 : 0); return m;
}
function hojaTex() { const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d'), k = g.createLinearGradient(0, 0, 128, 0); k.addColorStop(0, '#2f5a22'); k.addColorStop(.48, '#477c31'); k.addColorStop(.5, '#a9c37a'); k.addColorStop(.52, '#416f2c'); k.addColorStop(1, '#2a5220'); g.fillStyle = k; g.fillRect(0, 0, 128, 256); g.lineWidth = 1.4; for (let i = -4; i < 18; i++) for (const s of [-1, 1]) { g.strokeStyle = 'rgba(160,190,110,.35)'; g.beginPath(); g.moveTo(64, i * 16); g.quadraticCurveTo(64 + s * 30, i * 16 + 10, 64 + s * 64, i * 16 + 40); g.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function vinilo() { const c = document.createElement('canvas'); c.width = 8; c.height = 64; const g = c.getContext('2d'); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(0, 0, 8, 10); g.fillRect(0, 22, 8, 20); g.fillRect(0, 54, 8, 10); return new THREE.CanvasTexture(c); }
export async function cargarOficina(escena, renderer, { avance = () => {}, movil = false } = {}) {
  const gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), [J, G] = await Promise.all([fetch(R + 'oficina/oficina.json').then(r => r.json()), gl.loadAsync(R + 'oficina/oficina.glb', e => avance(e.loaded / 5.7e6))]);
  const salas = {}, vidrio = new THREE.MeshStandardMaterial({ color: 0x9fb4b0, transparent: true, opacity: .10, roughness: .03, metalness: 0, side: 2, depthWrite: false, envMapIntensity: 1.6 }), vin = new THREE.MeshBasicMaterial({ map: vinilo(), transparent: true, opacity: .35, side: 2, depthWrite: false }), emi = new THREE.MeshBasicMaterial({ vertexColors: true, side: 2, toneMapped: true }), hoja = hojaTex();
  for (const n of [...G.scene.children]) {
    const sala = n.name, grupos = {}, g = new THREE.Group(); g.name = sala; n.updateMatrix(); g.matrix.copy(n.matrix); g.matrixAutoUpdate = false; const prims = n.isMesh ? [n] : n.children;
    for (const p of prims) {
      const nm = p.material.name.replace(/\.\d{3}$/, ''), [b, c, r, m] = nm.split('#'), geo = p.geometry, N = geo.attributes.position.count; for (const u of ['uv', 'uv1']) { const q = geo.attributes[u]; if (!(q.array instanceof Float32Array) || q.isInterleavedBufferAttribute) { const a = new Float32Array(N * 2); for (let i = 0; i < N; i++) { a[i * 2] = q.getX(i); a[i * 2 + 1] = q.getY(i); } geo.setAttribute(u, new THREE.BufferAttribute(a, 2)); } } let k = b || 'liso'; col.set(c ? '#' + c : '#ffffff'); let f = 1; if (k === 'emi') f = 1.15; else if (CON_TEX[k] === 2) f = 2; else if (k === 'yeso' && c) f = 1.45; else if (k === 'piedra' && c) f = 1.6; else if (k === 'porcelanato' && c) f = 1.1;
      if (k !== 'vidrio' && k !== 'vinilo' && !k.startsWith('pantalla') && !k.startsWith('cuadro') && k !== 'placa') { const a = new Uint8Array(N * 4); const q = [col.r * f, col.g * f, col.b * f].map(v => Math.min(255, Math.round(v / 2 * 255))); for (let i = 0; i < N; i++) a.set([...q, 255], i * 4); geo.setAttribute('color', new THREE.BufferAttribute(a, 4, true)); }
      if (k === 'liso') { const a = new Uint8Array(N * 2); for (let i = 0; i < N; i++) { a[i * 2] = +r * 255; a[i * 2 + 1] = +m * 255; } geo.setAttribute('aRM', new THREE.BufferAttribute(a, 2, true)); }
      (grupos[k] ??= []).push(geo);
    }
    const lm = TL.load(`${R}oficina/luz_${sala}.webp`); lm.flipY = false; lm.channel = 1; lm.anisotropy = 4; const S = salas[sala] = { g, mats: [], pantallas: {}, ...J.pts[sala] }, luz = { lightMap: lm, lightMapIntensity: J.rango * Math.PI };
    for (const k in grupos) {
      const geo = grupos[k].length > 1 ? mergeGeometries(grupos[k]) : grupos[k][0]; let m;
      if (k === 'vidrio') m = vidrio; else if (k === 'vinilo') m = vin; else if (k === 'emi') { m = emi; }
      else if (k.startsWith('pantalla_') || k === 'placa') { m = new THREE.MeshBasicMaterial({ color: 0xffffff }); S.pantallas[k.replace('pantalla_', '')] = m; }
      else if (k.startsWith('cuadro')) { const t = tex(R + `texturas/${k}.webp`, true, false); m = parche(new THREE.MeshStandardMaterial({ map: t, roughness: .8, ...luz })); }
      else if (k === 'hoja') m = parche(new THREE.MeshStandardMaterial({ map: hoja, side: 2, roughness: .5, ...luz }));
      else if (k === 'liso') m = parche(new THREE.MeshStandardMaterial({ vertexColors: true, color: new THREE.Color(2, 2, 2), ...luz }), { liso: 1 });
      else m = parche(new THREE.MeshStandardMaterial({ map: tex(R + `texturas/${k}_c.webp`), vertexColors: true, color: new THREE.Color(2, 2, 2), roughness: RUG[k][0], normalScale: new THREE.Vector2(1, 1), ...luz }), { nM: tex(R + `texturas/${k}_n.webp`, false) });
      const q = new THREE.Mesh(geo, m); q.name = k; q.matrixAutoUpdate = false; if (k === 'vidrio') q.renderOrder = 5; if (k === 'vinilo') q.renderOrder = 6; if (m.isMeshStandardMaterial) S.mats.push(m); g.add(q);
    }
    escena.add(g); g.updateMatrixWorld(true);
  }
  const O = { salas, col: J.col, alto: J.alto, vidrio };
  // un reflejo por sala, tomado a la altura de la vista
  O.reflejos = (nombres = Object.keys(salas)) => { const pm = new THREE.PMREMGenerator(renderer), rt = new THREE.WebGLCubeRenderTarget(movil ? 128 : 256, { type: THREE.HalfFloatType }), cc = new THREE.CubeCamera(.1, 200, rt), tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; for (const n of nombres) { const S = salas[n], c = S.caja; cc.position.set((c[0] + c[1]) / 2 + (n === 'mio' ? 1 : 0), 1.7, (c[2] + c[3]) / 2); cc.update(renderer, escena); S.env?.dispose(); S.rt = pm.fromCubemap(rt.texture); S.env = S.rt.texture; } for (const n of nombres) { const S = salas[n]; for (const m of S.mats) { m.envMap = S.env; m.envMapIntensity = 1; m.needsUpdate = true; } } vidrio.envMap = salas.pasillo.env; vidrio.needsUpdate = true; renderer.toneMapping = tm; rt.dispose(); pm.dispose(); };
  O.salaDe = (x, z) => { for (const n in salas) { const c = salas[n].caja; if (x >= c[0] && x <= c[1] && z >= c[2] && z <= c[3]) return n; } return 'fuera'; };
  // círculo contra cajas: devuelve la posición corregida
  O.choca = (p, r = .27, y = .3) => { for (let it = 0; it < 3; it++) for (const c of J.col) { if (c[4] < y || c[5] > y + 1.4) continue; const x = Math.max(c[0], Math.min(c[1], p.x)), z = Math.max(c[2], Math.min(c[3], p.z)), dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d < r) { if (d > 1e-5) { p.x = x + dx / d * r; p.z = z + dz / d * r; } else { const a = p.x - c[0], b = c[1] - p.x, e = p.z - c[2], f = c[3] - p.z, m = Math.min(a, b, e, f); if (m === a) p.x = c[0] - r; else if (m === b) p.x = c[1] + r; else if (m === e) p.z = c[2] - r; else p.z = c[3] + r; } } } return p; };
  return O;
}
