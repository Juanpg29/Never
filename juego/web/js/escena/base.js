// Utilidades compartidas: azar con semilla, ruido, texturas procedurales y materiales con humedad e interiores.
import * as THREE from 'three';

export const lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mez = (a, b, t) => a + (b - a) * t;
export const suave = (a, b, x) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const acercar = (a, b, k, dt) => mez(a, b, 1 - Math.exp(-k * dt));
export const angulo = (d) => Math.atan2(Math.sin(d), Math.cos(d));

export function semilla(s) { return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// Ruido de valor; con periodo p se repite sin costura
export function ruido(x, y, p = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const m = (a) => (p ? ((a % p) + p) % p : a), x0 = m(xi), x1 = m(xi + 1), y0 = m(yi), y1 = m(yi + 1);
  return mez(mez(hash(x0, y0), hash(x1, y0), u), mez(hash(x0, y1), hash(x1, y1), u), v);
}
export function fbm(x, y, oct = 4, p = 0) { let s = 0, a = 0.5, t = 0; for (let i = 0; i < oct; i++) { s += a * ruido(x, y, p); t += a; a *= 0.5; x *= 2; y *= 2; p *= 2; } return s / t; }

// Uniformes que comparten todos los materiales
export const U = {
  uTiempo: { value: 0 }, uMojado: { value: 0 }, uViento: { value: 0.35 },
  uCasas: { value: [0, 1, 2].map(() => new THREE.Vector4()) }, uTechos: { value: new THREE.Vector3() },
  uCuerpos: { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, 0, 0, 0)) },
};
const GLSL_CASAS = `uniform vec4 uCasas[3]; uniform vec3 uTechos;
float dentro(vec3 p){ float d=0.; for(int i=0;i<3;i++){ vec4 c=uCasas[i]; float e=min(min(p.x-c.x,c.z-p.x),min(p.z-c.y,c.w-p.z)); float t=i==0?uTechos.x:i==1?uTechos.y:uTechos.z; d=max(d,smoothstep(-.06,.09,e)*step(p.y,t)); } return d; }`;
export { GLSL_CASAS };

export function parche(m, { vertice = '', cabVert = '', cabFrag = '', color = '', rug = '', luz = '' } = {}) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, m.userData.uniformes || {});
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vMundo; uniform float uTiempo,uViento; uniform vec4 uCuerpos[10];\n${cabVert}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertice}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 w_=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          w_=instanceMatrix*w_;
        #endif
        vMundo=(modelMatrix*w_).xyz; }`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vMundo; uniform float uMojado;\n${GLSL_CASAS}\n${cabFrag}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\nfloat dentro_=0.;\n${color}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${rug}
        { dentro_=dentro(vMundo+inverseTransformDirection(normalize(vNormal),viewMatrix)*.3); float mo=uMojado*(1.-dentro_);
          roughnessFactor=mix(roughnessFactor,max(.12,roughnessFactor*.42),mo); diffuseColor.rgb*=1.-.38*mo; }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n{ float a_=mix(1.,.36,dentro_); reflectedLight.indirectDiffuse*=a_; reflectedLight.indirectSpecular*=a_; }
${luz}`);
  };
  m.customProgramCacheKey = () => vertice + cabVert + cabFrag + color + rug + luz;
  return m;
}
// La rugosidad viaja en el canal libre (alfa) de la textura de normales: una textura menos por material
export const mat = ({ rugAlfa, ...o }, p = {}) => parche(new THREE.MeshStandardMaterial(o), { ...p, rug: (rugAlfa ? 'roughnessFactor*=texture2D(normalMap,vNormalMapUv).a;' : '') + (p.rug || '') });

// f(u,v) -> [alto 0..1, r, g, b, rugosidad]; genera color, normal y rugosidad
function textura(n, f, fuerza) {
  const alto = new Float32Array(n * n), col = new Uint8Array(n * n * 4), nor = new Uint8Array(n * n * 4), rug = new Uint8Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const k = y * n + x, [h, r, g, b, q] = f(x / n, y / n); alto[k] = h;
    col[k * 4] = lim(r) * 255; col[k * 4 + 1] = lim(g) * 255; col[k * 4 + 2] = lim(b) * 255; col[k * 4 + 3] = 255;
    rug[k] = lim(q) * 255;
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const h = (i, j) => alto[((y + j + n) % n) * n + ((x + i + n) % n)];
    const dx = (h(-1, 0) - h(1, 0)) * fuerza, dy = (h(0, -1) - h(0, 1)) * fuerza, l = 1 / Math.hypot(dx, dy, 1), k = (y * n + x) * 4;
    nor[k] = (dx * l * 0.5 + 0.5) * 255; nor[k + 1] = (dy * l * 0.5 + 0.5) * 255; nor[k + 2] = (l * 0.5 + 0.5) * 255; nor[k + 3] = rug[k / 4];
  }
  const t = (d, srgb) => { const x = new THREE.DataTexture(d, n, n); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.magFilter = THREE.LinearFilter; x.minFilter = THREE.LinearMipmapLinearFilter; x.generateMipmaps = true; x.anisotropy = 4; if (srgb) x.colorSpace = THREE.SRGBColorSpace; x.needsUpdate = true; return x; };
  return { map: t(col, true), normalMap: t(nor), rugAlfa: true };
}
const grieta = (u, v) => { const a = Math.abs(fbm(u * 5, v * 5, 4, 5) - 0.5); return 1 - lim(a * 45); };

export function crearTexturas() {
  const tono = (c, k) => c.map((x) => x * k);
  return {
    muro: textura(512, (u, v) => {
      const g = fbm(u * 6, v * 6, 5, 6), f = ruido(u * 170, v * 170, 170), caido = suave(0.64, 0.7, fbm(u * 3 + 9, v * 3, 5, 3)) * 0.8, c = grieta(u, v) * 0.6 * (g > 0.5 ? 1 : 0);
      const p = tono([0.78, 0.74, 0.66], 0.72 + 0.34 * g), l = tono([0.47, 0.42, 0.37], 0.7 + 0.5 * f);
      return [0.6 + 0.12 * f - 0.4 * caido - 0.35 * c, ...p.map((x, i) => mez(x, l[i], caido) * (1 - 0.45 * c)), 0.82 + 0.15 * caido];
    }, 2.2),
    concreto: textura(512, (u, v) => {
      const g = fbm(u * 5, v * 5, 5, 5), f = ruido(u * 200, v * 200, 200), c = grieta(u + 0.3, v), m = suave(0.55, 0.7, fbm(u * 3, v * 3 + 4, 4, 3));
      const k = (0.36 + 0.2 * g + 0.07 * f) * (1 - 0.4 * c) * (1 - 0.22 * m);
      return [0.5 + 0.25 * f * g - 0.5 * c, k, k * 0.98, k * 0.93, 0.9 - 0.35 * m];
    }, 1.8),
    madera: textura(512, (u, v) => {
      const t = Math.floor(u * 5), e = Math.abs((u * 5) % 1 - 0.5) * 2, junta = suave(0.93, 1, e), z = hash(t, 7);
      const veta = fbm(u * 60, v * 4 + z * 9, 4, 0), k = (0.55 + 0.5 * veta) * (0.75 + 0.4 * z) * (1 - 0.75 * junta);
      return [0.6 + 0.3 * veta - junta, 0.46 * k, 0.32 * k, 0.21 * k, 0.72 + 0.2 * veta];
    }, 2),
    lamina: textura(256, (u, v) => {
      const onda = 0.5 + 0.5 * Math.sin(u * Math.PI * 2 * 8), o = suave(0.52, 0.85, fbm(u * 4, v * 3, 5, 0) * 0.75 + 0.25 * fbm(u * 24, v * 3, 3, 0)) * 0.8, g = fbm(u * 9, v * 3, 4, 0) * 0.3 + 0.72;
      return [onda + 0.06 * o, mez(g, 0.4 * g, o), mez(g, 0.2 * g, o), mez(g, 0.11 * g, o), 0.42 + 0.5 * o];
    }, 7),
    arena: textura(512, (u, v) => {
      const o = 0.5 + 0.5 * Math.sin((v * 14 + fbm(u * 4, v * 4, 3, 4) * 2.2) * Math.PI * 2), f = ruido(u * 256, v * 256, 256), g = fbm(u * 4, v * 4, 4, 4), k = 0.72 + 0.16 * g + 0.14 * f;
      return [0.35 * o + 0.25 * f, 0.74 * k, 0.63 * k, 0.47 * k, 0.94];
    }, 1.6),
    tierra: textura(512, (u, v) => {
      const g = fbm(u * 8, v * 8, 5, 8), f = fbm(u * 60, v * 60, 3, 60), v2 = suave(0.42, 0.6, fbm(u * 5 + 3, v * 5, 5, 5)), k = 0.5 + 0.6 * f;
      const a = tono([0.25, 0.19, 0.125], k + 0.3 * g), b = tono([0.17, 0.215, 0.085], k + 0.4 * g);
      return [0.6 * f + 0.3 * g, ...a.map((x, i) => mez(x, b[i], v2)), 0.95];
    }, 3),
    tela: textura(256, (u, v) => {
      const a = Math.sin(u * Math.PI * 2 * 48), b = Math.sin(v * Math.PI * 2 * 48), t = Math.max(a * (Math.floor(u * 48 + v * 48) % 2 ? 1 : 0.3), b * 0.8), arr = fbm(u * 4, v * 7, 4, 0), k = 0.78 + 0.1 * t + 0.28 * arr;
      return [0.12 * t + 1.3 * arr, k, k, k, 0.9];
    }, 1.8),
    corteza: textura(256, (u, v) => {
      const a = fbm(u * 14, v * 5, 4, 0), k = 0.55 + 0.7 * a, an = 0.5 + 0.5 * Math.sin(v * Math.PI * 2 * 6 + a * 2);
      return [a + 0.4 * an, 0.34 * k, 0.28 * k, 0.21 * k, 0.95];
    }, 3),
  };
}

// UV en metros según la cara dominante, para que ninguna textura se estire
export function uvMundo(g, escala = 2) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)), x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const [a, b] = ay >= ax && ay >= az ? [x, z] : ax > az ? [z, y] : [x, y];
    uv[i * 2] = a / escala; uv[i * 2 + 1] = b / escala;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
