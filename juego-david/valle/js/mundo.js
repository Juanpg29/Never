// Valle de Ela: terreno, cielo, agua, vegetación, rocas y campamentos. Código propio; texturas CC0 (ver taller/texturas_mundo.py).
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const REC = new URL('../recursos/mundo/', import.meta.url).href;
const K = .6;                                   // escala general de luz: pensada para toneMappingExposure = 1
const SOL = new THREE.Vector3(-.83690653, .37376887, -.39985534);   // dirección del sol en la foto, ya elevada 12,5 grados
const V3 = THREE.Vector3, { sin, cos, abs, min, max, floor, hypot, PI, exp, sqrt, random } = Math;
const ss = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const mezcla = (a, b, t) => a + (b - a) * t;
const azar = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---------- niveles
const NIVELES = [
 { sombra: 1024, radio: 20, tex: 512, aniso: 1, anti: 0, cerca: .16, lejos: .25, L: 26, L2: 80, cantos: .35, lod: 18, lod2: 100, vegLejos: .4, humo: .4 },
 { sombra: 1536, radio: 28, tex: 512, aniso: 4, anti: 0, cerca: .34, lejos: .45, L: 30, L2: 100, cantos: .6, lod: 28, lod2: 80, vegLejos: .65, humo: .7 },
 { sombra: 2048, radio: 36, tex: 1024, aniso: 8, anti: 1, cerca: .62, lejos: .7, L: 36, L2: 120, cantos: .85, lod: 40, lod2: 110, vegLejos: .85, humo: 1 },
 { sombra: 4096, radio: 46, tex: 1024, aniso: 16, anti: 1, cerca: 1, lejos: 1, L: 42, L2: 140, cantos: 1, lod: 55, lod2: 150, vegLejos: 1, humo: 1 },
 { sombra: 2048, radio: 26, tex: 512, aniso: 4, anti: 0, cerca: .42, lejos: .5, L: 32, L2: 110, cantos: .8, lod: 30, lod2: 90, vegLejos: .7, humo: .8 }]; // el último es el de celular

// ---------- relieve
const TAB = new Float32Array(65536); { const r = azar(7); for (let i = 0; i < 65536; i++) TAB[i] = r(); }
const ruido = (x, z) => { const i = floor(x), j = floor(z); let u = x - i, v = z - j; u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10); const a = (i & 255) | (j & 255) << 8, b = (i + 1 & 255) | (j & 255) << 8, c = (i & 255) | (j + 1 & 255) << 8, d = (i + 1 & 255) | (j + 1 & 255) << 8; return mezcla(mezcla(TAB[a], TAB[b], u), mezcla(TAB[c], TAB[d], u), v); };
const fbm = (x, z, n) => { let s = 0, a = .5, t = 0; for (let i = 0; i < n; i++) { s += a * ruido(x, z); t += a; a *= .5; const X = x * 1.62 + z * 1.18 + 17.3; z = -x * 1.18 + z * 1.62 + 5.1; x = X; } return s / t; };
export const ejeArroyo = x => 22 + 5 * sin(x * .035) + 2 * sin(x * .09);
const nivelX = x => -.13 + .0012 * max(-150, min(150, x));
const CAMINO = new THREE.CatmullRomCurve3([[-10, 88], [-9.5, 78], [-5, 68], [-8.5, 57], [-3.5, 45], [-.5, 34], [0, 26], [0, 18], [1, 9], [4, 0]].map(p => new V3(p[0], 0, p[1]))).getSpacedPoints(90);
const distCamino = (x, z) => { if (z < -6 || z > 96 || x < -24 || x > 18) return 99; let m = 1e9; for (let i = 0; i < 90; i++) { const a = CAMINO[i], b = CAMINO[i + 1], dx = b.x - a.x, dz = b.z - a.z, t = max(0, min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz))), ex = a.x + dx * t - x, ez = a.z + dz * t - z; m = min(m, ex * ex + ez * ez); } return sqrt(m); };
const SAUL = { x: -14, z: 92, r: 9 };
function lomas(x, z) {   // relieve sin cauce ni camino
  const A = ss(43, 95, z + 5 * (ruido(x * .02 + 3, 1.5) - .5)), B = ss(-54, -108, z + 7 * (ruido(x * .018, 9.5) - .5)), lad = max(A, B), ax = abs(x);
  let h = 15 * A + 15.5 * B + .0012 * max(-150, min(150, x));
  const comb = ss(46, 34, ax) * ss(-56, -47, z) * ss(12, 4, z);                             // campo de combate casi llano
  h += (fbm(x * .045, z * .045, 4) - .5) * (mezcla(.55, .16, comb) + 2.4 * lad * (1 - lad * .45)) + (fbm(x * .28 + 9, z * .28, 3) - .5) * (.10 + .22 * lad);
  const dz = max(0, abs(z) - 112); h += ss(0, 420, dz) * (22 + 95 * fbm(x * .0032 + 4, z * .0032 + 2, 4) ** 1.5) + ss(0, 60, dz) * 5 * fbm(x * .02, z * .02, 3);
  h += ss(70, 260, ax) * lad * 14 * (fbm(x * .011 + 7, z * .011, 3) - .35) + ss(300, 950, ax) * 75 * fbm(x * .0035, z * .0035 + 8, 4);
  return h;
}
const hSaul = lomas(SAUL.x, SAUL.z);
function relieve(x, z) {
  let h = lomas(x, z); const ds = hypot(x - SAUL.x, z - SAUL.z); if (ds < 17) h = mezcla(hSaul, h, ss(SAUL.r + .5, 17, ds));
  const d = z - ejeArroyo(x), ad = abs(d), cauce = ss(230, 170, abs(x)), piso = .0012 * max(-150, min(150, x));
  if (ad < 14) h = mezcla(h, piso + (ruido(x * .5, z * .5) - .5) * .07 + .05 * ss(2.4, 4.5, ad), ss(12, 4, ad) * cauce);
  const c = distCamino(x, z); if (c < 4) { const q = ss(3.6, .6, c); h -= .07 * q * (ad > 4 ? 1 : 0) + 0; }
  if (ad < 4) { const vado = exp(-((x / 3.2) ** 2)); h -= (.47 + .1 * (ruido(x * .3 + 5, z * .1) - .5)) * (1 - ss(.7, 3.1, ad + (ruido(x * .33, z * .2 + 40) - .5) * 1.0 + (ruido(x * 1.1, z * .9 + 70) - .5) * .5)) * (1 - .48 * vado) * cauce - (ruido(x * 1.3, z * 1.3) - .5) * .06 * cauce; }
  return h;
}

// ---------- malla tensorial: densa en la zona jugable y el cauce, creciente hacia las lomas lejanas
function eje(tramos, lim) { const v = [tramos[0][0]]; for (const [a, b, p] of tramos) { const n = Math.round((b - a) / p); for (let i = 1; i <= n; i++) v.push(a + (b - a) * i / n); } let p = tramos.at(-1)[2], x = v.at(-1); while (x < lim) { p *= 1.095; x += p; v.push(x); } p = tramos[0][2]; x = v[0]; const w = []; while (x > -lim) { p *= 1.095; x -= p; w.push(x); } return Float32Array.from([...w.reverse(), ...v]); }
const XS = eje([[-78, 78, .75]], 1250), ZS = eje([[-116, 9, 1], [9, 36, .3], [36, 116, 1]], 1250), NX = XS.length, NZ = ZS.length;
const indice = E => { const m = E[0], n = Math.ceil((E.at(-1) - m) * 2) + 1, t = new Uint16Array(n); let i = 0; for (let k = 0; k < n; k++) { while (i < E.length - 2 && E[i + 1] <= m + k * .5) i++; t[k] = i; } return v => { let i = t[max(0, min(n - 1, floor((v - m) * 2)))]; while (i < E.length - 2 && E[i + 1] <= v) i++; return i; }; };
const ix = indice(XS), iz = indice(ZS); let H = null;
function altura(x, z) { const i = ix(x), j = iz(z), u = (x - XS[i]) / (XS[i + 1] - XS[i]), v = (z - ZS[j]) / (ZS[j + 1] - ZS[j]), k = i * NZ + j, a = H[k], b = H[k + 1], c = H[k + NZ], d = H[k + NZ + 1]; return u + v <= 1 ? a + (c - a) * u + (b - a) * v : d + (b - d) * (1 - u) + (c - d) * (1 - v); }
function normal(x, z, o) { const e = .35; return o.set(altura(x - e, z) - altura(x + e, z), 2 * e, altura(x, z - e) - altura(x, z + e)).normalize(); }
function nivelAgua(x, z) { const l = nivelX(x); return abs(x) < 170 && abs(z - ejeArroyo(x)) < 3.4 && altura(x, z) < l ? l : -Infinity; }

// ---------- colocación determinista
function siembra() {
  const r = azar(1957), S = { arboles: [], lejanos: [], matas: [], penas: [], piedras: [], cantos: [], tiendas: [], fuegos: [], col: [], sitios: [] };
  const lejos = (l, x, z, d) => l.every(o => hypot(o.x - x, o.z - z) > d + (o.r || 0));
  const libre = (x, z, m) => distCamino(x, z) > m && hypot(x - SAUL.x, z - SAUL.z) > SAUL.r + 1 + m && !(abs(x) < 34 && z > -50 && z < 9) && abs(z - ejeArroyo(x)) > 3.4 + m;
  for (const [n, z0, z1, giro] of [[24, 74, 109, PI], [26, -112, -80, 0]]) for (let i = 0, t = 0; i < n && t < 900; t++) {
    const x = (r() * 2 - 1) * 66, z = mezcla(z0, z1, r()), R = 3.3; if (hypot(x - SAUL.x, z - SAUL.z) < 15 || distCamino(x, z) < 5 || !lejos(S.tiendas, x, z, 8.2) || abs(x) < 4 && z < 0) continue;
    S.tiendas.push({ x, z, r: R, g: giro + (r() - .5) * 1.1, lino: r() < (z > 0 ? .4 : .3), e: .85 + r() * .35 }); S.col.push({ x, z, r: 2.7 }); i++; }
  for (const [x, z] of [[-26, 81], [6, 86], [27, 92], [44, 80], [-46, 90], [-20, -88], [12, -84], [36, -95], [-42, -97], [58, -86]]) if (lejos(S.tiendas, x, z, 1.5)) { S.fuegos.push({ x, z, r: 1, humo: r() < .6 }); S.col.push({ x, z, r: .6 }); }
  const todo = () => S.tiendas.concat(S.fuegos);
  // árboles: [x,z] escogidos para componer las vistas y el resto al azar
  const T = todo(); const pon = (x, z, tipo, e) => { S.arboles.push({ x, z, tipo, e, g: r() * 6.28, r: 2 }); S.col.push({ x, z, r: .42 * e }); };
  pon(-21, 61, 0, 1.08); pon(13, 66, 1, .95); pon(24, 33, 0, 1.12); pon(-27, 30, 1, .98); pon(-37, 13, 0, 1); pon(41, 9, 2, 1.1); pon(-6, -62, 2, 1); pon(20, -64, 0, 1.05); pon(-32, -58, 3, 1);
  for (let t = 0; S.arboles.length < 62 && t < 4000; t++) { const x = (r() * 2 - 1) * 98, z = (r() * 2 - 1) * 124, lad = abs(z - 0) > 50, p = fbm(x * .03 + 2, z * .03, 2); if (!lad && abs(x) < 38 || p < .42 || !libre(x, z, 3) || !lejos(S.arboles, x, z, 5) || !lejos(T, x, z, 4.2)) continue; pon(x, z, r() < .5 ? (r() < .5 ? 0 : 1) : r() < .55 ? 2 : 3, .72 + r() * .45); }
  for (let t = 0; S.lejanos.length < 2600 && t < 40000; t++) { const a = r() * 6.283, d = 100 + 820 * r() ** 1.35, x = cos(a) * d, z = sin(a) * d; if (abs(x) < 100 && abs(z) < 126 || abs(z - ejeArroyo(x)) < 9) continue; const p = fbm(x * .012 + 30, z * .012, 3), lla = abs(z) < 52 ? .30 : 0; if (r() > ss(.47 + lla, .60 + lla, p) + .018) continue; S.lejanos.push({ x, z, tipo: floor(r() * 4), e: .5 + r() ** 1.4 * .95 }); }
  for (let t = 0; S.matas.length < 620 && t < 9000; t++) { const x = (r() * 2 - 1) * 100, z = (r() * 2 - 1) * 126, lad = abs(z) > 48; if (fbm(x * .06 + 11, z * .06, 3) < (lad ? .46 : .56) || !libre(x, z, 1.4) || !lejos(T, x, z, 1.2)) continue; S.matas.push({ x, z, e: .55 + r() ** 2 * 1.15, tipo: r() < .62 ? 0 : 1, g: r() * 6.28 }); }
  for (let t = 0; t < 260; t++) { const x = (r() * 2 - 1) * 105, l = r() < .5 ? -1 : 1, z = ejeArroyo(x) + l * (3.9 + r() * 2.6); if (abs(x) < 7 || fbm(x * .11 + 90, l * 3, 2) < .52 || distCamino(x, z) < 3 || x > -29 && x < 29 && l > 0 && r() < .6 || !lejos(S.matas, x, z, .7)) continue; S.matas.push({ x, z, e: .8 + r() * .9, tipo: 2, g: r() * 6.28 }); }
  for (let t = 0; S.penas.length < 150 && t < 9000; t++) { const x = (r() * 2 - 1) * 100, z = (r() * 2 - 1) * 126, lad = abs(z) > 47, e = (lad ? .35 : .2) + r() ** 3 * (lad ? 1.5 : .6); if (fbm(x * .05 + 60, z * .05, 3) < (lad ? .5 : .6) || !libre(x, z, 1 + e) || !lejos(T, x, z, .8 + e) || !lejos(S.arboles, x, z, e)) continue; S.penas.push({ x, z, e, g: r() * 6.28, v: floor(r() * 3) }); if (e > .34) S.col.push({ x, z, r: e * .95 }); }
  // sitios de recogida: borde seco de ambas orillas, sin obstáculos
  for (let i = 0; i < 20; i++) { const x = -27 + i * 2.85 + (r() - .5), l = i % 3 === 2 ? -1 : 1; let d = 2.2; while (altura(x, ejeArroyo(x) + l * d) < nivelX(x) + .035 && d < 4) d += .05; S.sitios.push({ x, z: ejeArroyo(x) + l * (d + .1 + r() * .25) }); }
  for (const s of S.sitios) s.y = altura(s.x, s.z);
  // piedras medianas: orillas, dentro del agua y sueltas por las laderas
  for (let t = 0; t < 2100; t++) { const ag = r() < .6, x = (r() * 2 - 1) * (ag ? 84 : 98); let z, e; if (ag) { z = ejeArroyo(x) + (r() < .5 ? -1 : 1) * (r() ** .7 * 4.6); e = .06 + r() ** 3.2 * .34; if (distCamino(x, z) < 1.3 && e > .1 || !lejos(S.sitios, x, z, .35 + e)) continue; } else { z = (r() * 2 - 1) * 124; e = .05 + r() ** 3 * .24; if (!libre(x, z, .6) || !lejos(T, x, z, .3) || fbm(x * .08, z * .08, 2) < .42) continue; } S.piedras.push({ x, z, e, g: r() * 6.28, ag }); if (e > .3) S.col.push({ x, z, r: e * .9 }); }
  for (let i = 0; i < 15000; i++) { const x = (r() * 2 - 1) * 80, q = r(), d = (r() < .5 ? -1 : 1) * (q < .72 ? mezcla(1.5, 3.5, r()) : mezcla(3.2, 5.4, r() ** 1.5)); S.cantos.push({ x, z: ejeArroyo(x) + d, e: .022 + r() ** 2.8 * .085, g: r() * 6.28 }); }
  for (const f of S.fuegos) for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + r() * .2; S.piedras.push({ x: f.x + cos(a) * .52, z: f.z + sin(a) * .52, e: .10 + r() * .05, g: r() * 6, ag: false, fuego: true }); }
  return S;
}
function densidades(S) {   // rasgos del suelo: camino, hierba, roca (y hierba para las matas)
  const T = S.tiendas; const o = [0, 0, 0];
  return (x, z, ny) => { const lad = max(ss(46, 70, z), ss(-58, -80, z)), c = distCamino(x, z), ad = abs(z - ejeArroyo(x)), ds = hypot(x - SAUL.x, z - SAUL.z), comb = ss(38, 26, abs(x)) * ss(-52, -42, z) * ss(10, 2, z), camp = ss(80, 66, abs(x)) * max(ss(68, 78, z) * ss(118, 108, z), ss(-76, -84, z) * ss(-120, -110, z));
    let piso = max(ss(1.7, .55, c + (ruido(x * .7, z * .7) - .5) * .9), ss(SAUL.r + 3, SAUL.r - 1, ds) * .9, camp * .45, comb * .22); for (const t of T) { const d = hypot(t.x - x, t.z - z); if (d < 5) piso = max(piso, ss(4.8, 2.6, d) * .95); }
    for (const f of S.fuegos) { const d = hypot(f.x - x, f.z - z); if (d < 3) piso = max(piso, ss(2.9, 1.5, d)); }
    const n = fbm(x * .055 + 4, z * .055, 4); let hi = ss(.24, .56, n + .10) * (1 - .35 * comb) * (1 - ss(.15, .75, piso)) * ss(4, 9, ad) + .8 * ss(9, 5.5, ad) * ss(.46, .66, fbm(x * .16 + 70, z * .16, 3)); hi *= ss(3.5, 4.6, ad);
    const est = sin(altura(x, z) * 3.3 + 5 * fbm(x * .03, z * .03, 2)); let ro = ss(.05, .16, 1 - ny) * .7 + lad * ss(.35, .95, est) * ss(.42, .6, fbm(x * .04 + 50, z * .04, 3)) * .9; ro *= (1 - piso) * ss(5, 8, ad); hi *= 1 - .7 * min(1, ro);
    o[0] = piso; o[1] = min(1, hi); o[2] = min(1, ro); return o; };
}

// ---------- GLSL común
const f3 = v => `vec3(${v.x.toFixed(6)},${v.y.toFixed(6)},${v.z.toFixed(6)})`;
const GL_NIEBLA = `
#ifndef NIEBLA_VALLE
#define NIEBLA_VALLE
const vec3 SOL_V=${f3(SOL)};
vec3 calima(vec3 d){float s=max(dot(d,SOL_V),0.);float s2=s*s;return ${K.toFixed(2)}*(mix(vec3(.80,1.10,1.40),vec3(1.05,1.30,1.50),clamp(d.y*2.+.4,0.,1.)*.4)+vec3(1.25,1.12,.88)*s2*s2*.42+vec3(1.9,1.5,1.0)*pow(s,24.)*.30);}
float opaco(vec3 v,float y0){float L=length(v);float a=v.y/160.,b=v.y/14.;float ea=abs(a)<1e-3?1.:(1.-exp(-a))/a,eb=abs(b)<1e-3?1.:(1.-exp(-b))/b;
 float t=L*(.00062*exp(-max(y0,-2.)/160.)*ea+.00085*exp(-max(y0,-2.)/14.)*eb);return 1.-exp(-t*smoothstep(4.,60.,L));}
vec3 niebla(vec3 c,vec3 v){return mix(c,calima(normalize(v)),opaco(v,cameraPosition.y));}
#endif
`;
// La niebla estándar de three se sustituye por la del valle: así todo material con fog (personajes incluidos) recibe la misma perspectiva aérea
let parcheado = false;
function parcheaNiebla() {
  if (parcheado) return; parcheado = true; const C = THREE.ShaderChunk;
  C.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vNieblaW;\n#endif'; C.fog_vertex = '#ifdef USE_FOG\nvNieblaW=transpose(mat3(viewMatrix))*mvPosition.xyz;\n#endif';
  C.fog_pars_fragment = '#ifdef USE_FOG\nvarying vec3 vNieblaW;\n' + GL_NIEBLA + '#endif'; C.fog_fragment = '';
  C.opaque_fragment += '\n#ifdef USE_FOG\ngl_FragColor.rgb=niebla(gl_FragColor.rgb,vNieblaW);\n#endif\n';
}
const GL_COMUN = `
uniform float uT;uniform vec2 uViento;uniform sampler2D uRuido,uAlt,uRizo;
float ejeA(float x){return 22.+5.*sin(x*.035)+2.*sin(x*.09);}
float nivelA(float x){return -.13+.0012*clamp(x,-150.,150.);}
vec4 rasgo(vec2 p){return textureLod(uAlt,(p+vec2(110.,130.))/vec2(220.,260.),0.);}
float racha(vec2 p){return textureLod(uRuido,p*.011-uViento*uT*.012,0.).r;}
// humedad, absorción y cáusticas de lo que queda bajo el agua o en su borde
void moja(vec3 w,inout vec3 c,inout float ru,float porosa){float ad=abs(w.z-ejeA(w.x));if(ad<6.&&abs(w.x)<190.){float y=w.y-nivelA(w.x);float n=texture2D(uRuido,w.xz*.35).b;
 float h=1.-smoothstep(.0,.13,y-(n-.5)*.09);c*=mix(1.,porosa,h);c=mix(c,c*c*2.2,h*.25);ru=mix(ru,.34,h*.8);
 if(y<0.){float p=-y;vec3 V=normalize(cameraPosition-w);float rec=p*(1.+1./max(V.y,.3));
  float s=w.x*.9,t=(w.z-ejeA(w.x))*.9;float a=texture2D(uRizo,vec2(s*.55-uT*.33,t*.55)).b,b=texture2D(uRizo,vec2(s*.42-uT*.21+.4,-t*.5+.3)).b;float ca=pow(1.-abs(a-b),9.);
  c*=.72+ca*1.15*smoothstep(0.,.1,p);c=c*exp(-rec*vec3(1.25,.70,.85))+vec3(.030,.036,.022)*(1.-exp(-rec*1.6));ru=.9;}}}
`;
const GL_CIELO = `uniform sampler2D uCielo;
vec3 cieloFoto(vec3 d,float l){vec2 uv=vec2(atan(d.z,d.x)*.15915494+.5,(asin(clamp(d.y,-1.,1.))*57.29578+6.)/96.);uv.y=clamp(uv.y,.002,.998);vec3 v=pow(textureLod(uCielo,uv,l).rgb,vec3(2.2));return v/max(1.-v,vec3(.02));}
`;

const cargaImg = u => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error('No se pudo cargar ' + u)); i.src = REC + u; });
const pixeles = (img, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h); return g.getImageData(0, 0, w, h).data; };

// ---------- geometrías
function roca(seed, det, lisa) {
  const r = azar(seed); let g = new THREE.IcosahedronGeometry(1, det); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); const p = g.attributes.position, v = new V3(), pl = [];
  if (!lisa) for (let i = 0; i < 13; i++) { const a = r() * 6.283, y = r() * 1.7 - .7, q = sqrt(max(0, 1 - y * y)); pl.push([new V3(cos(a) * q, y, sin(a) * q).normalize(), .62 + r() * .3]); }
  const o = r() * 50, sx = lisa ? .85 + r() * .4 : 1.05 + r() * .35, sy = lisa ? .5 + r() * .22 : .62 + r() * .25, sz = lisa ? .8 + r() * .25 : .85 + r() * .3;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let R = 1; if (!lisa) for (const [n, d] of pl) { const k = v.dot(n); if (k > .05) { const q = d / k; R = min(R, q + (R - q) * .12 * (q < R)); } } const n = fbm(v.x * 1.3 + o + v.y * .7, v.z * 1.3 + v.y * 1.1 + o, 3) - .5, m = fbm(v.x * 4 + o, v.z * 4 + v.y * 4.3, 3) - .5; R *= 1 + n * (lisa ? .32 : .22) + m * (lisa ? .03 : .16); p.setXYZ(i, v.x * R * sx, v.y * R * sy, v.z * R * sz); }
  g.computeVertexNormals(); return g;
}
function tubo(P, R, lados, col, vs) {   // tubo a lo largo de los puntos P con radios R
  const n = P.length, pos = [], nor = [], uv = [], idx = [], c = [], T = new V3(), A = new V3(1, 0, 0), B = new V3(); let l = 0; const giro = P[0].x * 7;
  for (let i = 0; i < n; i++) { T.subVectors(P[min(n - 1, i + 1)], P[max(0, i - 1)]).normalize(); A.addScaledVector(T, -A.dot(T)); if (A.lengthSq() < 1e-4) A.set(0, 0, 1).addScaledVector(T, -T.z); A.normalize(); B.crossVectors(T, A); if (i) l += P[i].distanceTo(P[i - 1]);
    for (let k = 0; k <= lados; k++) { const a = k / lados * 6.2832 + giro, x = cos(a), y = sin(a), nx = A.x * x + B.x * y, ny = A.y * x + B.y * y, nz = A.z * x + B.z * y, q = R[i] * (1 + (i < 2 && col ? .18 * sin(a * 3 + giro) : 0)); pos.push(P[i].x + nx * q, P[i].y + ny * q, P[i].z + nz * q); nor.push(nx, ny, nz); uv.push(k / lados * max(1, Math.round(R[0] * vs * 5)), l * vs); const s = col ? col(P[i]) : 1; c.push(s, s, s); } }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < lados; k++) { const a = i * (lados + 1) + k, b = a + lados + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx); return g;
}
// tarjetas de ramitas: cada una nace en un punto, crece hacia dir y se comba; normales esféricas para que la copa sombree como volumen
function tarjetas(L, celda, centro, radio, plano) {
  const n = L.length, pos = new Float32Array(n * 18), nor = new Float32Array(n * 18), uv = new Float32Array(n * 12), col = new Float32Array(n * 18), idx = [], a = new V3(), b = new V3(), q = new V3(), N = new V3(), u0 = celda % 2 * .5, v0 = celda < 2 ? .5 : 0;
  L.forEach((t, i) => { a.crossVectors(t.d, t.l).normalize(); b.crossVectors(a, t.d).normalize(); for (let k = 0; k < 6; k++) { const s = k % 2 ? 1 : -1, f = floor(k / 2) / 2, j = i * 6 + k; q.copy(t.p).addScaledVector(t.d, t.s * (f - .03)).addScaledVector(a, s * t.s * .5).addScaledVector(b, t.s * (.22 * f * f - .1 * (f === .5))); if (plano) q.y = max(q.y, .02); pos.set([q.x, q.y, q.z], j * 3); N.subVectors(q, centro); const pr = N.length() / radio; N.normalize(); N.y += .35; N.addScaledVector(b, .35 * (b.y > 0 ? 1 : -1)).normalize(); nor.set([N.x, N.y, N.z], j * 3); uv.set([u0 + (s * .492 + .5) * .5, v0 + (f * .985 + .008) * .5], j * 2); const o = min(1.5, .72 + .85 * pr * pr) * (.85 + .2 * max(0, N.y)); col.set([o, o, f], j * 3); } const o = i * 6; idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3, o + 2, o + 3, o + 4, o + 4, o + 3, o + 5); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); return g;
}
const TIPOS = [   // terebinto x2, encina, olivo silvestre
 { sem: 11, celda: 0, tronco: 1.7, r: .30, l: 2.5, abre: .74, up: .30, hoja: .86, n: 7, tex: 1 },
 { sem: 29, celda: 0, tronco: 1.3, r: .26, l: 2.3, abre: .86, up: .22, hoja: .82, n: 7, tex: 1 },
 { sem: 47, celda: 1, tronco: 1.4, r: .28, l: 2.0, abre: .78, up: .26, hoja: .72, n: 8, tex: 1 },
 { sem: 83, celda: 2, tronco: 1.2, r: .27, l: 1.8, abre: .84, up: .34, hoja: .74, n: 8, tex: 1 }];
function arbol(t) {
  const r = azar(t.sem), M = [], M2 = [], L = [], rnd = () => r() * 2 - 1, som = p => .45 + .55 * min(1, p.y / 3 < .5 ? 1 : .55);
  (function rama(p, d, l, R, niv, n0) { const n = niv ? 5 : 7, P = [p.clone()], Rs = [R * (niv ? 1 : 1.5)], q = p.clone(), e = d.clone(); for (let i = 1; i <= n; i++) { e.x += rnd() * .20; e.z += rnd() * .20; e.y += (niv ? t.up * .16 : 0) + rnd() * .1; e.normalize(); q.addScaledVector(e, l / n); P.push(q.clone()); Rs.push(R * mezcla(1, .58, i / n)); }
    M.push(tubo(P, Rs, [9, 7, 5, 4, 3][niv], som, 1.1)); if (niv < 2) M2.push(tubo([P[0], P[n >> 1], P[n]], [Rs[0], Rs[n >> 1], Rs[n]], 4, som, 1.1));
    if (niv >= 2) for (let k = 0; k < (niv === 3 ? t.n : 2); k++) { const i = niv === 3 ? 1 + floor(r() * n) : n - floor(r() * 2), v = new V3(rnd(), rnd() * .7 + .25, rnd()).normalize().addScaledVector(e, .9).normalize(); L.push({ p: P[i], d: v, l: new V3(rnd(), rnd() + .8, rnd()).normalize(), s: t.hoja * (.75 + r() * .5) }); }
    if (niv === 3) return; const h = [5, 4, 4][niv]; for (let i = 0; i < h; i++) { const a = (i + r() * .7) / h * 6.283 + n0, ab = t.abre * (.75 + r() * .5) * (niv ? 1 : 1.05), u = new V3(cos(a), 0, sin(a)); u.addScaledVector(e, -u.dot(e)).normalize(); const v = e.clone().multiplyScalar(cos(ab)).addScaledVector(u, sin(ab)).normalize(), k = i === 0 ? n : n - floor(r() * (niv ? 3 : 2)); rama(P[k], v, l * (niv ? .68 : t.l / t.tronco * .72) * (.8 + r() * .4), Rs[k] * .66, niv + 1, a); } })(new V3(0, -.25, 0), new V3(rnd() * .16, 1, rnd() * .16).normalize(), t.tronco + .25, t.r, 0, r() * 6);
  const c = new V3(), bb = new THREE.Box3(); L.forEach(o => bb.expandByPoint(o.p)); bb.getCenter(c); const R = bb.getSize(new V3()).length() * .36 + .5; c.y -= R * .25;
  return { tronco: mergeGeometries(M), troncoL: mergeGeometries(M2), hojas: tarjetas(L, t.celda, c, R), hojasL: tarjetas(L.filter((_, i) => i % 4 === 0).map(o => ({ ...o, s: o.s * 1.85 })), t.celda, c, R), alto: bb.max.y + .8, ancho: max(-bb.min.x, bb.max.x, -bb.min.z, bb.max.z) + .8 };
}
function mata(sem, celda, n, alto) { const r = azar(sem), L = []; for (let i = 0; i < n; i++) { const a = r() * 6.283, y = .25 + r() * .9, d = new V3(cos(a), y, sin(a)).normalize(), q = r() ** .6 * .38; L.push({ p: new V3(cos(a) * q, r() * .28 * alto, sin(a) * q), d, l: new V3(r() - .5, 1, r() - .5).normalize(), s: alto * (.62 + r() * .5) }); } return tarjetas(L, celda, new V3(0, -.1, 0), 1.0 * alto, true); }
function tienda(w, d, h, sem) {   // paño tensado sobre postes, faldones a tierra y frente abierto
  const r = azar(sem), nx = 32, nz = 20, pos = [], uv = [], idx = [], col = [], ej = .9, ew = w / 2, ed = d / 2;
  const techo = (x, z) => { const a = min(1, abs(x) / ew), fr = z > 0, b = min(1, abs(z) / ed), cum = h - .13 * sin(abs(x) / ew * PI * 1.5) ** 2 - .42 * a ** 2.2, al = fr ? 1.62 : ej; return mezcla(cum, al - .1 * a - .07 * (1 - cos(x / ew * PI * 3)) * (fr ? 1 : .6), b ** .82) - .16 * sin(b * PI) + (ruido(x * 2.1 + sem, z * 2.1) - .5) * .07; };
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { const a = i / nx * 2 - 1, b = j / nz * 2 - 1, kx = .84, X = min(1, abs(a) / kx) * Math.sign(a) * ew, fx = max(0, (abs(a) - kx) / (1 - kx)), Z = b < -.72 ? -ed : (b + .72) / 1.72 * 2 * ed - ed, fz = max(0, (-b - .72) / .28); let y = techo(X, Z), f = max(fx, fz), x = X + Math.sign(a) * fx * .32, z = Z - fz * .4; const pl = sin((fx > fz ? Z : X) * 7 + sem) * .06 * f; if (fx > 0) x += pl; if (fz > 0) z += pl; y = mezcla(y, -.12, f); pos.push(x, y, z); uv.push(x * 1.9 + Math.sign(a) * f * y * 2, z * 1.9 + fz * 2.4); const s = .82 + .2 * r() - .28 * ss(.5, 0, y); col.push(s, s, s); }
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = i * (nz + 1) + j, b = a + nz + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const P = [], palo = (x, y, z, X, Y, Z, R) => P.push(tubo([new V3(x, y, z), new V3((x + X) / 2 + .015, (y + Y) / 2, (z + Z) / 2), new V3(X, Y, Z)], [R, R * .93, R * .85], 6, null, 2));
  for (const x of [-.6, 0, .6]) { palo(x * ew, -.2, 0, x * ew, techo(x * ew, 0) + .1, 0, .042); palo(x * ew * 1.35, -.2, ed + .02, x * ew * 1.32, 1.66, ed - .03, .036); }
  for (const x of [-1, -.35, .35, 1]) { const y = techo(x * ew, ed); P.push(tubo([new V3(x * ew, y, ed), new V3(x * ew * 1.12, y * .5 - .04, ed + .75), new V3(x * ew * 1.24, 0, ed + 1.5)], [.011, .011, .011], 4, null, 2)); palo(x * ew * 1.24, -.1, ed + 1.46, x * ew * 1.26, .16, ed + 1.6, .02); const y2 = techo(x * ew, -ed); P.push(tubo([new V3(x * ew, y2, -ed), new V3(x * ew * 1.1, y2 * .5, -ed - .55), new V3(x * ew * 1.2, 0, -ed - 1.1)], [.011, .011, .011], 4, null, 2)); }
  return { pano: g, palos: mergeGeometries(P) };
}

export async function creaMundo({ renderer, scene, camera, nivel = 2, avance = () => { } }) {
  parcheaNiebla(); let N = NIVELES[nivel], iN = nivel; const basura = [], guarda = o => (basura.push(o), o), grupo = new THREE.Group(); grupo.name = 'mundo'; let hechos = 0; const paso = () => avance(min(1, ++hechos / 18)); const cede = () => new Promise(r => setTimeout(r));
  // ---- carga
  const capas = ['tierra', 'pedregal', 'hierba', 'caliza', 'guijarros'], TX = N.tex;
  const maxA = renderer.capabilities.getMaxAnisotropy(), texs = [];
  const tex = async (u, srgb, rep = true) => { const i = await cargaImg(u); paso(); const t = guarda(new THREE.Texture(i)); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = min(maxA, N.aniso); t.needsUpdate = true; texs.push(t); return t; };
  const promCapas = Promise.all(capas.map(async c => { const r = await Promise.all([cargaImg(c + '_c.webp'), cargaImg(c + '_d.webp')]); paso(); return r; }));
  const promHdr = new RGBELoader().setDataType(THREE.HalfFloatType).loadAsync(REC + 'cielo.hdr');
  const [tRuido, tRizo, tHierba, tHojas, tCort, tCortN, tLana, tLanaN, tLino, tLinoN, tCielo] = await Promise.all([tex('ruido.webp'), tex('agua.webp'), tex('hierba.webp', 1, 0), tex('hojas.webp', 1, 0), tex('corteza_c.webp', 1), tex('corteza_n.webp'), tex('lana_c.webp', 1), tex('lana_n.webp'), tex('lino_c.webp', 1), tex('lino_n.webp'), tex('cielo.webp', 0, 0)]);
  tCielo.wrapS = THREE.RepeatWrapping; tCielo.generateMipmaps = false; tCielo.minFilter = THREE.LinearFilter;
  const imgs = await promCapas, px = TX * TX, A = new Uint8Array(px * 4 * 5), D = new Uint8Array(px * 4 * 5);
  for (let l = 0; l < 5; l++) { const c = pixeles(imgs[l][0], TX, TX), d = pixeles(imgs[l][1], TX * 2, TX * 2), o = l * px * 4, W = TX * 2; for (let y = 0, k = 0; y < TX; y++) for (let x = 0; x < TX; x++, k += 4) { const q = y * W + x; A[o + k] = c[k]; A[o + k + 1] = c[k + 1]; A[o + k + 2] = c[k + 2]; A[o + k + 3] = d[((y + TX) * W + x + TX) * 4]; D[o + k] = d[q * 4]; D[o + k + 1] = d[(q + TX) * 4]; D[o + k + 2] = d[((y + TX) * W + x) * 4]; D[o + k + 3] = 255; } await cede(); }
  const arr = (d, s) => { const t = guarda(new THREE.DataArrayTexture(d, TX, TX, 5)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = min(maxA, N.aniso); if (s) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; texs.push(t); return t; };
  const tA = arr(A, 1), tD = arr(D, 0);
  // ---- cielo e iluminación
  const hdr = await promHdr; hdr.mapping = THREE.EquirectangularReflectionMapping; const pm = new THREE.PMREMGenerator(renderer), env = guarda(pm.fromEquirectangular(hdr)); hdr.dispose(); pm.dispose(); paso();
  scene.environment = env.texture; scene.environmentIntensity = K; scene.fog = new THREE.FogExp2(0xb4bcc0, 1);
  const uTiempo = { value: 0 }, viento = { value: new THREE.Vector2(1.5, .7) };
  // ---- terreno
  H = new Float32Array(NX * NZ); for (let i = 0; i < NX; i++) { for (let j = 0; j < NZ; j++) H[i * NZ + j] = relieve(XS[i], ZS[j]); if (i % 60 === 0) await cede(); } paso();
  const S = siembra(), dens = densidades(S), n3 = new V3(); paso();
  const NOR = new Float32Array(NX * NZ * 3), CAP = new Float32Array(NX * NZ * 4);
  // sombra lejana horneada de árboles y tiendas (se ve fuera del mapa de sombras)
  const SW = 440, SH = 520, SOMB = new Float32Array(SW * SH), lx = -SOL.x / SOL.y, lz = -SOL.z / SOL.y;
  const mancha = (x, z, r, h, f) => { for (let k = 0; k < 9; k++) { const y = h * (.25 + .75 * k / 8), X = x + lx * y, Z = z + lz * y, q = r * (.75 + .35 * sin(k / 8 * PI)); for (let i = max(0, floor((X - q + 110) * 2)); i <= min(SW - 1, (X + q + 110) * 2); i++) for (let j = max(0, floor((Z - q + 130) * 2)); j <= min(SH - 1, (Z + q + 130) * 2); j++) { const d = hypot(i / 2 - 110 - X, j / 2 - 130 - Z) / q; if (d < 1) SOMB[i * SH + j] = max(SOMB[i * SH + j], f * ss(1, .55, d)); } } };
  for (const a of S.arboles) mancha(a.x, a.z, 2.7 * a.e, 5 * a.e, .8); for (const t of S.tiendas) mancha(t.x, t.z, 2.6 * t.e, 2 * t.e, .9); for (const m of S.matas) mancha(m.x, m.z, .6 * m.e, .8 * m.e, .6);
  const somb = (x, z) => { const i = Math.round((x + 110) * 2), j = Math.round((z + 130) * 2); return i < 0 || j < 0 || i >= SW || j >= SH ? 0 : SOMB[i * SH + j]; };
  for (let i = 0; i < NX; i++) { for (let j = 0; j < NZ; j++) { const k = i * NZ + j, a = max(0, i - 1), b = min(NX - 1, i + 1), c = max(0, j - 1), d = min(NZ - 1, j + 1); n3.set(-(H[b * NZ + j] - H[a * NZ + j]) / (XS[b] - XS[a]), 1, -(H[i * NZ + d] - H[i * NZ + c]) / (ZS[d] - ZS[c])).normalize(); NOR[k * 3] = n3.x; NOR[k * 3 + 1] = n3.y; NOR[k * 3 + 2] = n3.z; const o = dens(XS[i], ZS[j], n3.y); CAP[k * 4] = o[0]; CAP[k * 4 + 1] = o[1]; CAP[k * 4 + 2] = o[2]; CAP[k * 4 + 3] = somb(XS[i], ZS[j]); } if (i % 40 === 0) await cede(); } paso();
  const AX = 704, AZ = 832, alt = new Uint16Array(AX * AZ * 4), hf = THREE.DataUtils.toHalfFloat;
  for (let j = 0, k = 0; j < AZ; j++) { const z = (j + .5) / AZ * 260 - 130; for (let i = 0; i < AX; i++, k += 4) { const x = (i + .5) / AX * 220 - 110; normal(x, z, n3); alt[k] = hf(altura(x, z)); alt[k + 1] = hf(n3.x); alt[k + 2] = hf(n3.z); alt[k + 3] = hf(dens(x, z, n3.y)[1]); } if (j % 80 === 0) await cede(); } paso();
  const tAlt = guarda(new THREE.DataTexture(alt, AX, AZ, THREE.RGBAFormat, THREE.HalfFloatType)); tAlt.minFilter = tAlt.magFilter = THREE.LinearFilter; tAlt.needsUpdate = true;
  const U = { uT: uTiempo, uViento: viento, uRuido: { value: tRuido }, uAlt: { value: tAlt }, uRizo: { value: tRizo }, uCielo: { value: tCielo }, tA: { value: tA }, tD: { value: tD }, uFoco: { value: new THREE.Vector4(0, 0, 0, 40) }, uPies: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, -999, .8)) }, uOndas: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -99, 0)) } };
  const conU = (m, clave, f) => { m.onBeforeCompile = s => { Object.assign(s.uniforms, U); f(s); }; m.customProgramCacheKey = () => clave + (m.defines?.ANTI ? 'a' : ''); return guarda(m); };
  const mSuelo = conU(new THREE.MeshStandardMaterial({ roughness: 1 }), 'suelo', s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aCapas;varying vec4 vC;varying vec3 vW,vNg;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvC=aCapas;vW=position;vNg=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
precision highp sampler2DArray;uniform sampler2DArray tA,tD;uniform vec4 uFoco;varying vec4 vC;varying vec3 vW,vNg;${GL_COMUN}
vec4 gA;vec3 gN;float gB,gRz,gRi;vec2 gO1,gO2;float gM;
void capa(float l,float esc,float w,float nf){if(w<.012)return;vec2 uv=gRot/esc,dx=dFdx(gRot)/esc,dy=dFdy(gRot)/esc;
 vec4 c=textureGrad(tA,vec3(uv+gO1,l),dx,dy);vec3 d=textureGrad(tD,vec3(uv+gO1,l),dx,dy).rgb;
 #ifdef ANTI
 vec4 c2=textureGrad(tA,vec3(uv+gO2,l),dx,dy);vec3 d2=textureGrad(tD,vec3(uv+gO2,l),dx,dy).rgb;float m=smoothstep(.2,.8,gM-.25*(c.a-c2.a));c=mix(c,c2,m);d=mix(d,d2,m);
 #endif
 float b=w*exp2(c.a*6.5);gA+=c*b;gN+=vec3((d.xy*2.-1.)*nf,d.z)*b;gB+=b;}`.replace('vec4 gA;', 'vec2 gRot;vec4 gA;'))
    .replace('#include <map_fragment>', `
 vec3 Ng=normalize(vNg);float dcam=length(cameraPosition-vW);vec4 r1=texture2D(uRuido,vW.xz*.0073),r2=texture2D(uRuido,vW.zx*.041+.37),r3=texture2D(uRuido,vW.xz*.0011);
 float ad=abs(vW.z-ejeA(vW.x)),lx=smoothstep(190.,150.,abs(vW.x));float py=vW.y-nivelA(vW.x);
 gRot=vW.xz;if(py<0.&&ad<4.){vec2 q=vec2(vW.x*.5-uT*.36,(vW.z-ejeA(vW.x))*.5);gRot+=(texture2D(uRizo,q).xy-.5)*min(-py,.4)*.34;}
 float k=texture2D(uRuido,vW.xz*.017).g*9.,ki=floor(k);gM=fract(k);gO1=sin(vec2(3.1,7.7)*ki);gO2=sin(vec2(3.1,7.7)*(ki+1.));
 gA=vec4(0.);gN=vec3(0.);gB=0.;
 float gj=smoothstep(4.4,2.7,ad+(r2.g-.5)*2.4)*lx,cam=vC.x,hi=clamp(vC.y+(r2.b-.5)*.5,0.,1.),ro=clamp(vC.z*1.15+(r2.r-.5)*.5*step(.02,vC.z),0.,1.);
 ro*=1.-gj;hi*=(1.-gj)*(1.-ro*.8);cam*=1.-gj;float ti=(.18+.85*cam+.5*smoothstep(.55,.75,r1.g))*(1.-gj)*(1.-ro),pe=(.75-.62*cam)*(1.-gj)*(1.-ro*.7)*(1.-.75*hi);
 capa(0.,2.6,ti,1.);capa(1.,2.1,pe,1.15);capa(2.,.95,hi,1.);capa(3.,3.4,ro,1.6);capa(4.,1.15,gj,1.25);
 gA/=gB;gN/=gB;vec3 c=gA.rgb;
 float mac=.60+.34*r1.r+.26*r2.g;c*=mac;c=mix(c,c*vec3(1.10,.96,.80),smoothstep(.35,.75,r1.b)*.55);c=mix(c,c*vec3(.93,1.02,.80),hi*smoothstep(.5,.8,r1.g)*.6);
 vec4 r4=texture2D(uRuido,vW.xz*.013+.61);float mq=smoothstep(55.,170.,dcam)*smoothstep(48.,75.,abs(vW.z))*smoothstep(.50,.60,r4.b*.55+r1.r*.25+r3.r*.3);c=mix(c,vec3(.075,.080,.036)*(.7+.8*r2.b),mq*.8);c*=1.-.22*smoothstep(120.,400.,dcam)*r1.g;
 c*=mix(1.,.55+.6*gA.a,smoothstep(60.,8.,dcam)*.8);
 float rug=clamp(gN.z*.55+.42,.3,1.);moja(vW,c,rug,.50);diffuseColor.rgb=c;`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rug;')
    .replace('#include <normal_fragment_maps>', `{float nf=mix(1.,.35,smoothstep(20.,120.,dcam));if(py<0.&&ad<4.)nf*=.5;vec3 nw=normalize(vec3(Ng.x+gN.x*nf,Ng.y,Ng.z-gN.y*nf));normal=normalize((viewMatrix*vec4(nw,0.)).xyz);}`)
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
 {float fs=smoothstep(uFoco.w*.72,uFoco.w*.95,length(vW.xz-uFoco.xy));float o=1.-vC.w*fs;reflectedLight.directDiffuse*=o;reflectedLight.directSpecular*=o*mix(.35,1.,step(py,.12)*lx*step(ad,5.));reflectedLight.indirectDiffuse*=1.-vC.w*.25;reflectedLight.indirectSpecular*=.55;}`);
  });
  mSuelo.defines = { ...mSuelo.defines }; if (N.anti) mSuelo.defines.ANTI = '';
  const CX = 6, CZ = 6, corta = (E, n) => { const c = [0]; for (let i = 1; i < n; i++) c.push(Math.round(E.length * i / n)); c.push(E.length - 1); return c; }, cx = corta(XS, CX), cz = corta(ZS, CZ), suelos = [];
  for (let a = 0; a < CX; a++) for (let b = 0; b < CZ; b++) { const w = cx[a + 1] - cx[a] + 1, h = cz[b + 1] - cz[b] + 1, P = new Float32Array(w * h * 3), Q = new Float32Array(w * h * 3), C = new Uint8Array(w * h * 4), I = []; for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) { const k = i * h + j, g = (i + cx[a]) * NZ + j + cz[b]; P.set([XS[i + cx[a]], H[g], ZS[j + cz[b]]], k * 3); Q.set(NOR.subarray(g * 3, g * 3 + 3), k * 3); for (let q = 0; q < 4; q++) C[k * 4 + q] = max(0, min(1, CAP[g * 4 + q])) * 255; if (i < w - 1 && j < h - 1) I.push(k, k + 1, k + h, k + h, k + 1, k + h + 1); } const g = guarda(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 3)); g.setAttribute('aCapas', new THREE.BufferAttribute(C, 4, true)); const pi = [], pj = [], IL = []; for (let i = 0; i < w - 1; i += 2) pi.push(i); pi.push(w - 1); for (let j = 0; j < h - 1; j += 2) pj.push(j); pj.push(h - 1); for (let i = 0; i < pi.length - 1; i++) for (let j = 0; j < pj.length - 1; j++) { const a = pi[i] * h + pj[j], b = pi[i] * h + pj[j + 1], c = pi[i + 1] * h + pj[j], d = pi[i + 1] * h + pj[j + 1]; IL.push(a, b, c, c, b, d); }
    g.setIndex(I); const m = new THREE.Mesh(g, mSuelo); m.userData.ind = [new THREE.BufferAttribute(new Uint16Array(IL), 1), g.index]; m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = 'suelo'; suelos.push(m); grupo.add(m); }
  // ---- cúpula del cielo
  const mCielo = guarda(new THREE.ShaderMaterial({ uniforms: U, side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}',
    fragmentShader: GL_NIEBLA + GL_CIELO + `varying vec3 vD;void main(){vec3 d=normalize(vD);float r=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5,r2=fract(r*917.31+.5)-.5,s0=max(dot(d,SOL_V),0.);vec3 c=cieloFoto(d+vec3(r,r2,r2-r)*(.004+.05*s0*s0*s0*s0),0.);c/=1.+max(0.,max(c.r,max(c.g,c.b))-1.1)*.42;c*=${K.toFixed(2)};float s=max(dot(d,SOL_V),0.);c+=vec3(1.,.93,.78)*(smoothstep(.99985,.99996,s)*90.+pow(s,1800.)*5.+pow(s,220.)*.7);
    float k=exp(-max(d.y,0.)*13.);c=mix(c,calima(d),k*.85);c*=1.+r*.012;gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }));
  const cupula = new THREE.Mesh(guarda(new THREE.SphereGeometry(1, 48, 24)), mCielo); cupula.frustumCulled = false; cupula.renderOrder = 5; cupula.name = 'cielo'; grupo.add(cupula);
  const sol = new THREE.DirectionalLight(new THREE.Color(1, .87, .69), 8.8 * K); sol.castShadow = true; sol.shadow.bias = -.0004; sol.shadow.normalBias = .035; sol.shadow.radius = 2.2; grupo.add(sol, sol.target);
  // ---- rocas
  const GL_ROCA = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vNg;varying float vEs;').replace('#include <project_vertex>', '#include <project_vertex>\n{mat4 M=modelMatrix;\n#ifdef USE_INSTANCING\nM=M*instanceMatrix;\n#endif\nvW=(M*vec4(transformed,1.)).xyz;vNg=mat3(M)*objectNormal;vEs=length(M[0].xyz);}'); };
  const mRoca = conU(new THREE.MeshStandardMaterial({ roughness: 1 }), 'roca', s => { GL_ROCA(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nprecision highp sampler2DArray;uniform sampler2DArray tA,tD;varying vec3 vW,vNg;varying float vEs;${GL_COMUN}`)
    .replace('#include <map_fragment>', `vec3 Ng=normalize(vNg),bl=pow(abs(Ng),vec3(4.));bl/=bl.x+bl.y+bl.z;vec3 pp=vW/1.7;vec4 a=texture(tA,vec3(pp.zy,3.))*bl.x+texture(tA,vec3(pp.xz,3.))*bl.y+texture(tA,vec3(pp.xy,3.))*bl.z;
 vec3 nx=texture(tD,vec3(pp.zy,3.)).rgb,ny=texture(tD,vec3(pp.xz,3.)).rgb,nz=texture(tD,vec3(pp.xy,3.)).rgb;vec3 dn=vec3(0.,-(nx.y-.5),nx.x-.5)*bl.x+vec3(ny.x-.5,0.,-(ny.y-.5))*bl.y+vec3(nz.x-.5,-(nz.y-.5),0.)*bl.z;
 vec4 r1=texture2D(uRuido,vW.xz*.4+vW.y*.3);vec3 c=a.rgb*(.72+.5*a.a)*(.85+.3*r1.r)*1.08;
 #ifdef USE_COLOR
 c*=vColor;
 #endif
 #ifdef USE_INSTANCING_COLOR
 c*=vColor;
 #endif
 c=mix(c,vec3(.17,.155,.11),smoothstep(.62,.78,r1.g)*.4*step(0.,Ng.y));
 float hs=vW.y-rasgo(vW.xz).x;float ra=min(1.,vEs*2.4);float pol=(1.-smoothstep(0.,(.10+.1*r1.b)*ra,hs));c=mix(c,vec3(.27,.225,.165)*(.6+.5*r1.r),pol*.75);c*=.62+.38*smoothstep(-.02*ra,.12*ra,hs);
 float rug=.9;moja(vW,c,rug,.55);diffuseColor.rgb=c;`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rug;').replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(normalize(Ng+dn*1.5),0.)).xyz);'); });
  const mtx = new THREE.Matrix4(), qt = new THREE.Quaternion(), qg = new THREE.Quaternion(), pos = new V3(), esc = new V3(), UP = new V3(0, 1, 0), colr = new THREE.Color(), rz = azar(77);
  const inst = (g, m, L, f, o = {}) => { const M = new THREE.InstancedMesh(g, m, max(1, L.length)); L.forEach((e, i) => { f(e, i); mtx.compose(pos, qt, esc); M.setMatrixAt(i, mtx); if (o.color) M.setColorAt(i, o.color(e)); }); M.count = L.length; M.computeBoundingSphere(); M.castShadow = o.sombra ?? true; M.receiveShadow = true; M.name = o.n || ''; M.userData.total = L.length; guarda(M); grupo.add(M); return M; };
  const asienta = (e, hund, k = 1) => { normal(e.x, e.z, n3); qt.setFromUnitVectors(UP, n3); qg.setFromAxisAngle(UP, e.g || 0); qt.multiply(qg); esc.setScalar(e.e * k); pos.set(e.x, altura(e.x, e.z) - e.e * hund, e.z); };
  const tono = (a, b) => () => { const v = mezcla(a, b, rz()); return colr.setRGB(v * (1 + rz() * .06), v, v * (1 - rz() * .10)); };
  for (let v = 0; v < 3; v++) inst(guarda(roca(100 + v * 7, 5)), mRoca, S.penas.filter(p => p.v === v), e => { asienta(e, .22); esc.multiplyScalar(1.05); }, { color: tono(.8, 1.08), n: 'peñas' });
  const cantos = [], CEL = 20, gPied = [roca(5, 3, true), roca(17, 3, true), roca(23, 3)].map(guarda), gCanto = [roca(31, 1, true), roca(37, 1, true), roca(43, 1), roca(59, 1, true)].map(guarda);
  for (let c = -5; c < 5; c++) { const en = e => floor(e.x / CEL) === c; const P = S.piedras.filter(en), Q = 0; P.sort((a, b) => b.e - a.e); for (let v = 0; v < 2; v++) { const p = P.filter((e, i) => (e.ag ? i % 2 : 2) === v || !e.ag && v === 1); if (p.length) cantos.push(inst(gPied[v === 1 ? 2 : 0], mRoca, p.filter(e => (v === 1) === !e.ag || v === 0 && e.ag), e => asienta(e, e.ag ? .30 : .25), { color: tono(.64, 1.02), n: 'piedras' })), cantos.at(-1).userData.cel = (c + .5) * CEL; } }
  for (let c = -8; c < 8; c++) { const Q = S.cantos.filter(e => floor(e.x / 10) === c).sort((a, b) => b.e - a.e); const m = inst(gCanto[(c + 8) % 4], mRoca, Q, e => { asienta(e, .12); qg.setFromAxisAngle(UP, e.g * 3); qt.multiply(qg); esc.set(e.e * (.8 + e.g % .5), e.e * (.75 + e.g * 7 % .55), e.e * (.8 + e.g * 3 % .5)); }, { color: tono(.62, 1.14), sombra: false, n: 'cantos' }); m.userData.cel = (c + .5) * 10; m.userData.canto = true; cantos.push(m); }
  await cede();
  // ---- agua
  const EW = 2048, EH = 64, esp = new Uint8Array(EW * EH); for (const p of S.piedras) if (p.ag && p.e > .09) { const d = p.z - ejeArroyo(p.x); if (abs(d) > 3 || altura(p.x, p.z) + p.e * .45 < nivelX(p.x) - .03) continue; const u0 = (p.x + 84) / 168 * EW, v0 = (d + 3.2) / 6.4 * EH, r = p.e * 1.15, L = p.e * 7; for (let i = floor(u0 - r * 14); i < u0 + L * 12.2; i++) for (let j = max(0, floor(v0 - r * 15)); j < min(EH, v0 + r * 15); j++) { if (i < 0 || i >= EW) continue; const dx = (i - u0) / 12.19, dz = (j - v0) / 10, q = hypot(dx, dz) / r; let f = ss(1.45, 1.0, q) * .9; if (dx > 0) { const w = r * (.8 + dx * .25), b = abs(abs(dz) - w * .75); f = max(f, ss(.09, 0, b) * ss(L, 0, dx) * .8, ss(w, 0, abs(dz)) * ss(L * .5, 0, dx) * .45); } esp[j * EW + i] = max(esp[j * EW + i], f * 255); } }
  const tEsp = guarda(new THREE.DataTexture(esp, EW, EH, THREE.RedFormat)); tEsp.minFilter = tEsp.magFilter = THREE.LinearFilter; tEsp.needsUpdate = true; U.uEsp = { value: tEsp };
  const nA = 420, nB = 14, wp = [], wi = []; for (let i = 0; i <= nA; i++) { const u = i / nA * 2 - 1, x = 172 * (.55 * u + .45 * u * u * u); for (let j = 0; j <= nB; j++) wp.push(x, nivelX(x), ejeArroyo(x) + (j / nB * 2 - 1) * 3.2); } for (let i = 0; i < nA; i++) for (let j = 0; j < nB; j++) { const a = i * (nB + 1) + j; wi.push(a, a + 1, a + nB + 1, a + nB + 1, a + 1, a + nB + 2); }
  const gAgua = guarda(new THREE.BufferGeometry()); gAgua.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); gAgua.setIndex(wi); gAgua.computeBoundingSphere();
  const mAgua = guarda(new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'varying vec3 vW;void main(){vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
    fragmentShader: GL_NIEBLA + GL_COMUN + GL_CIELO + `uniform sampler2D uEsp;uniform vec4 uOndas[8];varying vec3 vW;
 void main(){float t=vW.z-ejeA(vW.x),s=vW.x;vec3 v=vW-cameraPosition;float L=length(v);vec3 V=-v/L;float h=abs(vW.x)<108.?rasgo(vW.xz).x:vW.y-.3;float p=vW.y-h;if(p<-.03)discard;
 float vado=exp(-s*s/14.),so=smoothstep(.26,.05,p);float am=.050+.15*vado+.07*so+.05*smoothstep(.55,.75,texture2D(uRuido,vec2(s*.021,.3)).r);
 vec2 a=texture2D(uRizo,vec2(s*.42-uT*.40,t*.42)).xy-.5,b=texture2D(uRizo,vec2(s*.23-uT*.17+.3,t*.31+.2+sin(s*.4)*.02)).xy-.5,c=texture2D(uRizo,vec2(s*1.15-uT*.85,t*1.05+.6)).xy-.5;
 vec2 n=(a*1.1+b*.9+c*.7*smoothstep(26.,4.,L))*am*2.2;n*=mix(1.,.55,smoothstep(10.,60.,L));float esF=0.;
 for(int i=0;i<8;i++){vec4 o=uOndas[i];float e=uT-o.z;if(e<0.||e>2.6)continue;vec2 d=vW.xz-o.xy;float r=length(d)+1e-3,R=e*.75;float q=(r-R)/.13;float w=exp(-q*q)*exp(-e*1.5)*o.w;n+=d/r*w*sin(q*3.)*.8;esF+=w*.25*step(e,.5);}
 float inc=.35*cos(s*.035)*.5+.18*cos(s*.09);vec2 nx=vec2(n.x-inc*n.y,n.y+inc*n.x);vec3 N=normalize(vec3(-nx.x,1.,-nx.y));float NV=max(dot(N,V),.02);float F=.02+.98*pow(1.-NV,5.);F=min(F,.86);
 vec3 R=reflect(-V,N);R.y=abs(R.y);vec3 ci=min(cieloFoto(R,0.),vec3(1.5,1.5,1.45))*${K.toFixed(2)};float ns=texture2D(uRuido,R.xz/(R.y+.3)*.12+vW.xz*.004).r;
 vec3 lom=mix(vec3(.20,.175,.115),vec3(.10,.100,.058),ns)*(1.+.9*max(-R.z,0.)*0.+.5*max(dot(R,-SOL_V),0.));float bor=smoothstep(.26,-.04,R.y-.16-.09*(ns-.5));lom=mix(lom,calima(R),.30);vec3 rf=mix(ci,lom,bor);
 vec3 Hm=normalize(V+SOL_V);float nh=max(dot(N,Hm),0.),al=.0013+.00012*min(L,60.);float dd=nh*nh*(al-1.)+1.;float sp=al/(3.1416*dd*dd);vec3 es=vec3(1.,.87,.69)*${(8.8 * K).toFixed(2)}*sp*F*.25/max(NV*.8,.12);es=min(es*.6,vec3(4.));
 float e0=abs(s)<83.?texture2D(uEsp,vec2((s+84.)/168.,(t+3.2)/6.4)).r:0.;float bu=texture2D(uRizo,vec2(s*1.3-uT*.75,t*1.6)).b*.6+texture2D(uRuido,vec2(s*.55-uT*.22,t*.7)).b*.6;
 float ori=smoothstep(.035,.0,p)*.35+vado*.22*smoothstep(.62,.8,bu);float ee=max(e0*.85,ori);float espu=clamp(smoothstep(1.02-.52*ee,1.30-.48*ee,bu)*.9+esF,0.,.8)*smoothstep(-.01,.02,p);
 vec3 col=rf*F+es;float A=F;vec3 fo=vec3(.80,.82,.80)*1.25*${K.toFixed(2)};col=mix(col,fo,espu*.7);A=mix(A,1.,espu*.7);float bd=smoothstep(-.025,.012,p);col*=bd;A*=bd;
 float fg=opaco(v,cameraPosition.y);col=mix(col,calima(-V)*A,fg);A=clamp(max(A,dot(col,vec3(.3))*.8),0.,1.);gl_FragColor=vec4(col/max(A,1e-3),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 gl_FragColor=vec4(gl_FragColor.rgb*A,A);
 }` })); const agua = new THREE.Mesh(gAgua, mAgua); agua.renderOrder = 6; agua.name = 'agua'; grupo.add(agua); paso();
  // ---- follaje: material común con viento, transmisión de luz y mips que conservan cobertura
  const GL_HOJA_F = (s, tr, k = '.28') => { s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', '{vec2 q=vMapUv*vec2(textureSize(map,0));float l=max(0.,.5*log2(max(dot(dFdx(q),dFdx(q)),dot(dFdy(q),dFdy(q)))));diffuseColor.a*=1.+l*'+k+';}\n#include <alphatest_fragment>').replace('#include <color_fragment>', 'diffuseColor.rgb*=vColor.r;')
      .replace('#include <normal_fragment_begin>', 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
 #if NUM_DIR_LIGHTS > 0
 {float at=pow(saturate(dot(-geometryViewDir,directLight.direction)),3.);float de=saturate(-dot(normal,directLight.direction)*.6+.4);reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*${tr}*(.10*de+.26*at);}
 #endif
 reflectedLight.directSpecular*=.35;reflectedLight.indirectSpecular*=.25;`); };
  const vHoja = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + GL_COMUN).replace('#include <begin_vertex>', `vec3 transformed=position;{vec3 o=instanceMatrix[3].xyz;float g=racha(o.xz+position.xz*.6);float f=color.b;vec2 w=uViento*(.35+1.3*g);float y=max(position.y,0.);vec3 dw=vec3(w.x,0.,w.y)*(y*y*.0011+f*f*.018);dw+=vec3(sin(uT*3.1+position.x*5.+o.x),sin(uT*4.3+position.z*6.),cos(uT*3.7+position.y*5.))*f*.012*(.4+g*1.6);float es=length(instanceMatrix[0].xyz);transformed+=transpose(mat3(instanceMatrix))*dw/(es*es);}`); };
  const mHojas = conU(new THREE.MeshStandardMaterial({ map: tHojas, alphaTest: .42, side: THREE.DoubleSide, roughness: .85, vertexColors: true }), 'hojas', s => { vHoja(s); GL_HOJA_F(s, '1.6'); });
  const mHojasD = conU(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tHojas, alphaTest: .35, side: THREE.DoubleSide }), 'hojasD', s => { vHoja(s); s.vertexShader = s.vertexShader.replace('#include <common>', 'attribute vec3 color;\n#include <common>'); });
  const mCort = conU(new THREE.MeshStandardMaterial({ map: tCort, normalMap: tCortN, normalScale: new THREE.Vector2(1.6, 1.6), roughness: .95, vertexColors: true }), 'corteza', s => { GL_ROCA(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vNg;' + GL_COMUN).replace('#include <color_fragment>', '#include <color_fragment>\n{float hs=vW.y-rasgo(vW.xz).x;float n=texture2D(uRuido,vW.xz*.9+vW.y*.4).g;diffuseColor.rgb*=.8+.5*n;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.22,.18,.13),(1.-smoothstep(.0,.22+.2*n,hs))*.7);diffuseColor.rgb*=.5+.5*smoothstep(-.02,.25,hs);}'); });
  const especies = TIPOS.map((t, i) => { const a = arbol(t), n = S.arboles.length; const mk = (g, m, s) => { const M = new THREE.InstancedMesh(guarda(g), m, n); M.count = 0; M.frustumCulled = false; M.castShadow = s; M.receiveShadow = true; if (m === mHojas) M.customDepthMaterial = mHojasD; M.name = 'árbol'; guarda(M); grupo.add(M); return M; }; return { a, i, cerca: [mk(a.tronco, mCort, true), mk(a.hojas, mHojas, true)], medio: [mk(a.troncoL, mCort, true), mk(a.hojasL, mHojas, true)] }; }); await cede(); paso();
  // impostores: se retratan los propios árboles para las lomas lejanas
  const RT = guarda(new THREE.WebGLRenderTarget(1024, 256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })); { const e2 = new THREE.Scene(), c2 = new THREE.OrthographicCamera(-1, 1, 1, 0, -30, 30), b1 = new THREE.MeshBasicMaterial({ map: tCort, vertexColors: true }), b2 = new THREE.MeshBasicMaterial({ map: tHojas, alphaTest: .35, side: THREE.DoubleSide, vertexColors: true }); b2.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb*=vColor.r;'); }; const pc = renderer.getClearColor(new THREE.Color()), pa = renderer.getClearAlpha(), pt = renderer.getRenderTarget(), au = renderer.autoClear; renderer.autoClear = false; renderer.setClearColor(new THREE.Color(.045, .055, .025), 0); renderer.setRenderTarget(RT); renderer.clear();
    especies.forEach((s, i) => { const m1 = new THREE.Mesh(s.a.tronco, b1), m2 = new THREE.Mesh(s.a.hojas, b2); e2.add(m1, m2); c2.left = -s.a.ancho; c2.right = s.a.ancho; c2.bottom = -.1; c2.top = s.a.alto; c2.updateProjectionMatrix(); RT.viewport.set(i * 256, 0, 256, 256); RT.scissor.set(i * 256, 0, 256, 256); RT.scissorTest = true; renderer.setRenderTarget(RT); renderer.render(e2, c2); e2.remove(m1, m2); }); renderer.setRenderTarget(pt); renderer.setClearColor(pc, pa); renderer.autoClear = au; b1.dispose(); b2.dispose(); }
  const todos = S.arboles.length + S.lejanos.length, gImp = guarda(new THREE.InstancedBufferGeometry()); { const p = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), p2 = p.clone(); p.setAttribute('aTen', new THREE.Float32BufferAttribute([0, 0, 0, 0], 1)); p2.setAttribute('aTen', new THREE.Float32BufferAttribute([1, 1, 1, 1], 1)); const u = mergeGeometries([p, p2]); p.index = u.index; p.attributes = u.attributes; gImp.setAttribute('aTen', p.attributes.aTen); gImp.index = p.index; gImp.attributes.position = p.attributes.position; gImp.attributes.uv = p.attributes.uv; gImp.attributes.normal = p.attributes.normal; } const aImp = new THREE.InstancedBufferAttribute(new Float32Array(todos * 4), 4), aTam = new THREE.InstancedBufferAttribute(new Float32Array(todos * 4), 4); const aCae = new THREE.InstancedBufferAttribute(new Float32Array(todos * 4), 4); gImp.setAttribute('aCae', aCae); aImp.setUsage(THREE.DynamicDrawUsage); aTam.setUsage(THREE.DynamicDrawUsage); gImp.setAttribute('aImp', aImp); gImp.setAttribute('aTam', aTam); let nImp = 0;
  const ponImp = (o, y) => { const s = especies[o.tipo].a; aImp.setXYZW(nImp, o.x, y - .15, o.z, o.tipo); aTam.setXYZW(nImp, s.ancho * 2 * o.e, s.alto * o.e, (o.x * 7.3 % 1 + 1) % 1, o.x * 3.1 % 1 > 0 ? 1 : -1); const l = s.alto * o.e * .9, px = -SOL.z * 2, pz = SOL.x * 2; aCae.setXYZW(nImp, lx * l, altura(o.x + lx * l, o.z + lz * l) - y, lz * l, (altura(o.x + px, o.z + pz) - altura(o.x - px, o.z - pz)) / 2 / hypot(px, pz)); nImp++; };
  for (const l of S.lejanos) l.y = altura(l.x, l.z); for (const a of S.arboles) a.y = altura(a.x, a.z);
  const mImp = conU(new THREE.MeshStandardMaterial({ map: RT.texture, alphaTest: .4, roughness: 1 }), 'impostor', s => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nconst vec2 SOL_VX=vec2(${SOL.x.toFixed(5)},${SOL.z.toFixed(5)});attribute vec4 aImp,aTam,aCae;attribute float aTen;varying float vTo;`).replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=vec2((aImp.w+clamp((uv.x-.5)*aTam.w+.5,.01,.99))*.25,uv.y);vTo=aTen>.5?-2.:aTam.z;').replace('#include <beginnormal_vertex>', 'vec2 dI=normalize(cameraPosition.xz-aImp.xz);vec3 rI=vec3(dI.y,0.,-dI.x);float qx=uv.x*2.-1.;vec3 objectNormal=normalize(rI*qx*.9+vec3(dI.x,0.,dI.y)*(1.-qx*qx*.7)*.7+vec3(0.,uv.y*1.1-.15,0.));').replace('#include <begin_vertex>', 'vec3 transformed=aImp.xyz+rI*position.x*aTam.x+vec3(0.,position.y*aTam.y,0.);if(aTen>.5){vec2 q=normalize(vec2(-SOL_VX.y,SOL_VX.x));float w=position.x*aTam.x;transformed=aImp.xyz+aCae.xyz*position.y+vec3(q.x*w,w*aCae.w*sign(q.x*-SOL_VX.y)+.35,q.y*w);}');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTo;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a*=1.15;if(vTo<-1.)diffuseColor.rgb=vec3(.035,.032,.026);else diffuseColor.rgb*=.8+.6*vTo;'); });
  const imp = new THREE.Mesh(gImp, mImp); imp.frustumCulled = false; imp.name = 'árboles lejanos'; grupo.add(imp);
  // matorral
  const gM = [guarda(mata(5, 3, 26, .85)), guarda(mata(9, 1, 30, .95)), guarda(mata(13, 2, 34, 1.15))], matas = gM.map((g, t) => { const M = inst(g, mHojas, S.matas.filter(m => m.tipo === t), e => { asienta(e, .02); }, { n: 'matorral' }); M.customDepthMaterial = mHojasD; M.frustumCulled = false; return M; }); paso();
  // ---- hierba: dos mantos toroidales que siguen a la cámara; toda la colocación ocurre en la GPU
  const manto = (n, cruces, seg) => { const g = new THREE.InstancedBufferGeometry(), P = [], Uv = [], I = []; for (let c = 0; c < cruces; c++) { const a = c / cruces * PI + .3, x = cos(a), z = sin(a); for (let i = 0; i <= seg; i++) for (const s of [-.5, .5]) { P.push(x * s, i / seg, z * s); Uv.push(s + .5, i / seg); } const o = c * (seg + 1) * 2; for (let i = 0; i < seg; i++) { const k = o + i * 2; I.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(Uv, 2)); g.setIndex(I);
    const q = Math.ceil(sqrt(n)), r = azar(n), d = new Float32Array(q * q * 4), ord = Uint32Array.from({ length: q * q }, (_, i) => i); for (let i = q * q - 1; i > 0; i--) { const j = floor(r() * (i + 1)); [ord[i], ord[j]] = [ord[j], ord[i]]; } ord.forEach((o, i) => { d[i * 4] = (o % q + r()) / q; d[i * 4 + 1] = (floor(o / q) + r()) / q; d[i * 4 + 2] = r(); d[i * 4 + 3] = r(); }); g.setAttribute('aP', new THREE.InstancedBufferAttribute(d, 4)); g.userData.n = q * q; return guarda(g); };
  const matHierba = lejos => { const u = { uCen: { value: new THREE.Vector4() }, uDes: { value: new THREE.Vector2(0, 0) } }; const m = conU(new THREE.MeshStandardMaterial({ map: tHierba, alphaTest: .4, side: THREE.DoubleSide, roughness: .9, vertexColors: true }), 'hierba' + lejos, s => { Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aP;uniform vec4 uCen;uniform vec2 uDes;uniform vec4 uPies[4];${GL_COMUN}`).replace('#include <color_vertex>', '').replace('#include <uv_vertex>', '').replace('#include <beginnormal_vertex>', `vec2 c0=uCen.xy;float LL=uCen.z;vec2 pw=c0+mod(aP.xy*LL-c0+LL*.5,LL)-LL*.5;vec4 ra=rasgo(pw);vec3 nT=vec3(ra.y,sqrt(max(0.,1.-ra.y*ra.y-ra.z*ra.z)),ra.z);
 vec4 rn=textureLod(uRuido,pw*.021,0.);float dc=distance(pw,cameraPosition.xz);float den=ra.w*smoothstep(.0,.3,ra.w)*(.75+.9*rn.b);float vive=step(aP.z,den)*step(abs(pw.x),109.)*step(abs(pw.y),129.);
 float fa=smoothstep(LL*.5,LL*.40,distance(pw,c0))${lejos ? '*smoothstep(uDes.x,uDes.y,dc)' : ''};
 float hum=exp(-pow((abs(pw.y-ejeA(pw.x))-4.2)/2.2,2.));float cb=smoothstep(40.,26.,abs(pw.x))*smoothstep(-54.,-44.,pw.y)*smoothstep(12.,3.,pw.y);float ta=step(.80-.42*smoothstep(.45,.75,rn.r)+.14*cb,fract(aP.w*23.7));float h8=fract(aP.w*8.3);float tipo=ta>.5?(h8<.3?0.:h8<.5?2.:h8<.7?4.:h8<.88?5.:6.):(h8<.4?3.:h8<.75?7.:1.);float alt=mix(.20,mix(.40,.66,rn.r),ta)*(.7+.6*fract(aP.w*57.))*(1.+.25*hum)*(1.-.30*cb)${lejos ? '*1.25' : ''};float anc=alt*mix(1.7,1.1,ta)${lejos ? '*1.5' : ''};
 float ag=fract(aP.z*91.)*6.283;mat2 ro=mat2(cos(ag),sin(ag),-sin(ag),cos(ag));vec3 objectNormal=normalize(nT+vec3(ro*vec2(position.x,position.z),0.).xzy*.7);
 vMapUv=vec2((mod(tipo,4.)+mix(.004,.996,uv.x))*.25,(floor(tipo/4.)+mix(.006,.985,uv.y))*.5);
 float cl=mix(.50,.80,rn.g)*(.82+.32*fract(aP.w*131.));vColor=vec3(cl,hum,uv.y);`).replace('#include <begin_vertex>', `float es=vive*fa;vec3 transformed;{vec2 l=ro*position.xz*anc;float y=position.y*alt;float g=racha(pw);vec2 w=uViento*(.05+.20*g*g)*(1.+.25*sin(uT*(2.2+aP.w)+pw.x*1.7+pw.y));float f=position.y*position.y;vec2 inc=w*f*alt*.9+vec2(sin(uT*5.+aP.w*40.),cos(uT*4.3+aP.z*50.))*.010*f*(.3+g);float aplasta=1.;
 for(int i=0;i<4;i++){vec2 d=pw-uPies[i].xy;float r=length(d)+1e-3;float k=(1.-smoothstep(uPies[i].w*.35,uPies[i].w,r))*step(abs(ra.x-uPies[i].z),1.2);inc+=d/r*k*f*alt*.75;aplasta*=1.-.55*k*f;}
 y*=aplasta*(1.-.35*min(1.,dot(inc,inc)/(alt*alt)));transformed=vec3(pw.x,ra.x-.035,pw.y)+vec3(l.x+inc.x,y+dot(vec2(-ra.y,-ra.z),l)/max(nT.y,.3),l.y+inc.y)*es;}`);
      GL_HOJA_F(s, '1.0', '.13'); s.fragmentShader = s.fragmentShader.replace('diffuseColor.rgb*=vColor.r;', 'diffuseColor.rgb*=vColor.r;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.60,.78,.42),clamp(vColor.g*.7,0.,.8));diffuseColor.rgb*=mix(.60+.28*smoothstep(10.,40.,length(vViewPosition)),1.06,smoothstep(0.,.42,vColor.b))*(1.+.50*smoothstep(12.,60.,length(vViewPosition)));'); });
    m.userData.u = u; return m; };
  const mk = (n, c, s, l) => { const g = manto(n, c, s), m = matHierba(l), M = new THREE.Mesh(g, m); M.frustumCulled = false; M.receiveShadow = true; M.name = l ? 'hierba media' : 'hierba'; grupo.add(M); return { M, g, m, u: m.userData.u }; };
  const hCerca = mk(34000, 3, 2, 0), hLejos = mk(26000, 2, 1, 1); paso();
  const uPied = { uCen: { value: new THREE.Vector4(0, 0, 30, 0) } }, mPied = conU(new THREE.MeshStandardMaterial({ roughness: 1 }), 'piedrecillas', s => { Object.assign(s.uniforms, uPied); GL_ROCA(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aP;uniform vec4 uCen;varying float vTn;' + GL_COMUN).replace('#include <beginnormal_vertex>', `vec2 pw=uCen.xy+mod(aP.xy*uCen.z-uCen.xy+uCen.z*.5,uCen.z)-uCen.z*.5;vec4 ra=rasgo(pw),rn=textureLod(uRuido,pw*.031+.2,0.);float ad=abs(pw.y-ejeA(pw.x));float ta=(.010+.050*pow(aP.w,5.))*step(aP.z,.12+1.1*smoothstep(.42,.8,rn.b))*step(3.4,ad)*smoothstep(uCen.z*.5,uCen.z*.38,distance(pw,uCen.xy))*step(abs(pw.x),109.)*step(abs(pw.y),129.);
 float gi=aP.w*40.;mat2 ro=mat2(cos(gi),sin(gi),-sin(gi),cos(gi));vec3 objectNormal=normal;objectNormal.xz=ro*objectNormal.xz;vTn=.55+.5*fract(aP.z*77.);`).replace('#include <begin_vertex>', 'vec3 transformed=position*ta;transformed.xz=ro*transformed.xz;transformed+=vec3(pw.x,ra.x+ta*.22-dot(ra.yz,transformed.xz),pw.y);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTn;'); return s; });
  { const f0 = mPied.onBeforeCompile, fr = mRoca.onBeforeCompile; mPied.onBeforeCompile = s => { const v = { uniforms: s.uniforms, vertexShader: s.vertexShader, fragmentShader: s.fragmentShader }; fr(v); s.fragmentShader = v.fragmentShader; f0(s); s.fragmentShader = s.fragmentShader.replace('float hs=', 'c*=vTn;float hs=').replace('pol*.75', 'pol*.35').replace('min(1.,vEs*2.4)', '.18'); }; }
  const gPs = guarda(new THREE.InstancedBufferGeometry()); { const g = roca(63, 1), q = 52, r = azar(8), d = new Float32Array(q * q * 4); for (let i = 0; i < q * q; i++) d.set([(i % q + r()) / q, (floor(i / q) + r()) / q, r(), r()], i * 4); gPs.index = g.index; gPs.attributes.position = g.attributes.position; gPs.attributes.normal = g.attributes.normal; gPs.setAttribute('aP', new THREE.InstancedBufferAttribute(d, 4)); gPs.instanceCount = gPs.userData.n = q * q; } const piedrec = new THREE.Mesh(gPs, mPied); piedrec.frustumCulled = false; piedrec.receiveShadow = true; piedrec.name = 'piedrecillas'; grupo.add(piedrec);
  // ---- campamentos
  const ti = [tienda(5.6, 3.7, 2.35, 3), tienda(4.6, 3.3, 2.15, 8)], mT = (a, b, r) => conU(new THREE.MeshStandardMaterial({ map: a, normalMap: b, side: THREE.DoubleSide, roughness: r, vertexColors: true }), 'tela', s => { GL_ROCA(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW,vNg;' + GL_COMUN).replace('#include <color_fragment>', '#include <color_fragment>\n{float n=texture2D(uRuido,vW.xz*.23+vW.y*.17).r,hs=vW.y-rasgo(vW.xz).x;diffuseColor.rgb*=.72+.55*n;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.24,.195,.14)*(.6+.6*n),(1.-smoothstep(.02,.55,hs+(n-.5)*.4))*.6);}').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS > 0\nreflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*.07*saturate(-dot(normal,directLight.direction));\n#endif'); });
  const mTela = [mT(tLana, tLanaN, .97), mT(tLino, tLinoN, .92)], mPalo = conU(new THREE.MeshStandardMaterial({ map: tCort, color: 0xc8b49a, roughness: .9 }), 'palo', () => { });
  ti.forEach((g, i) => { const L = S.tiendas.filter(t => t.lino === !!i), f = t => { pos.set(t.x, altura(t.x, t.z) - .02, t.z); normal(t.x, t.z, n3); n3.lerp(UP, .35).normalize(); qt.setFromUnitVectors(UP, n3).multiply(qg.setFromAxisAngle(UP, t.g)); esc.setScalar(t.e); }; inst(guarda(g.pano), mTela[i], L, f, { n: 'tiendas' }); inst(guarda(g.palos), mPalo, L, f, { n: 'postes' }); });
  { const P = []; const r = azar(4); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + r(), q = .1 + r() * .1; P.push(tubo([new V3(cos(a) * .42, .05, sin(a) * .42), new V3(cos(a) * .2, .09, sin(a) * .2), new V3(-cos(a) * q, .13 + r() * .06, -sin(a) * q)], [.045, .042, .035], 6, null, 2)); } const m = guarda(new THREE.MeshStandardMaterial({ map: tCort, color: 0x3a3430, roughness: 1 })); inst(guarda(mergeGeometries(P)), m, S.fuegos, f => { pos.set(f.x, altura(f.x, f.z), f.z); normal(f.x, f.z, n3); qt.setFromUnitVectors(UP, n3); esc.setScalar(1); }, { n: 'leña' }); }
  // ---- huellas y ceniza: calcos multiplicativos orientados con el sol
  const NH = 240, NF = S.fuegos.length, gH = guarda(new THREE.InstancedBufferGeometry()); { const p = new THREE.PlaneGeometry(1, 1, 1, 1).rotateX(-PI / 2); gH.index = p.index; gH.attributes.position = p.attributes.position; gH.attributes.uv = p.attributes.uv; } const aH = new THREE.InstancedBufferAttribute(new Float32Array((NH + NF) * 4), 4), aHn = new THREE.InstancedBufferAttribute(new Float32Array((NH + NF) * 4), 4); gH.setAttribute('aH', aH); gH.setAttribute('aN', aHn); for (let i = 0; i < NH; i++) aHn.setW(i, -999); let iH = 0, pie = 1;
  S.fuegos.forEach((f, i) => { normal(f.x, f.z, n3); aH.setXYZW(NH + i, f.x, altura(f.x, f.z) + .035, f.z, 0); aHn.setXYZW(NH + i, n3.x, n3.z, 2, 1e6); }); gH.instanceCount = NH + NF;
  const mH = guarda(new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcColorFactor, vertexShader: `attribute vec4 aH,aN;uniform float uT;varying vec2 vU;varying vec4 vS;varying vec3 vP;void main(){vU=uv*2.-1.;float ed=uT-aN.w;bool ce=aN.z>1.5;float a=ce?1.:clamp(1.-(ed-50.)/40.,0.,1.)*step(0.,ed);vec2 e=ce?vec2(1.1):vec2(.085,.165)*2.*1.25;if(a<=0.)e=vec2(0.);vec2 l=position.xz*e;float c=cos(aH.w),s=sin(aH.w);vec2 q=vec2(l.x*c+l.y*s,-l.x*s+l.y*c);float ny=sqrt(max(.01,1.-aN.x*aN.x-aN.y*aN.y));vec3 w=vec3(aH.x+q.x,aH.y-(aN.x*q.x+aN.y*q.y)/ny,aH.z+q.y);vS=vec4(a,aN.z,c,s);vP=w-cameraPosition;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: GL_NIEBLA + `uniform sampler2D uRuido;varying vec2 vU;varying vec4 vS;varying vec3 vP;
 float forma(vec2 p){p.x*=vS.y;p*=1.28;float t=p.y;p.x+=.10*t*t-.03;float w=mix(.46,.70,smoothstep(-.35,.45,t))-.10*exp(-pow((t+.12)/.28,2.));float d=max(abs(t)-.42,0.);float q=length(vec2(p.x/w,d/.50*step(0.,d)));return 1.-smoothstep(.50,1.12,q);}
 void main(){float at=1.-opaco(vP,cameraPosition.y);if(vS.y>1.5){float r=length(vU)+(texture2D(uRuido,vP.xz*.2+vU*.3).g-.5)*.5;float k=smoothstep(.95,.35,r)*.82*at;gl_FragColor=vec4(vec3(mix(.5,.06,k)),1.);return;}
 float n=(texture2D(uRuido,vU*.21+vP.xz*.0).b-.5)*.18;float e=.13;float h=forma(vU+n*.5),hx=forma(vU+n*.5+vec2(e,0.)),hy=forma(vU+n*.5+vec2(0.,e));vec2 g=vec2(h-hx,h-hy)*-1.;vec2 L=vec2(SOL_V.x*vS.z-SOL_V.z*vS.w,SOL_V.x*vS.w+SOL_V.z*vS.z);float lu=dot(g,L)*.75;float f=1.-h*.16+clamp(lu,-.38,.26);f=mix(1.,f,vS.x*at*smoothstep(1.,.86,max(abs(vU.x),abs(vU.y))));gl_FragColor=vec4(vec3(f*.5),1.);}` }));
  const mhu = new THREE.Mesh(gH, mH); mhu.frustumCulled = false; mhu.renderOrder = 4; mhu.name = 'huellas'; grupo.add(mhu);
  // ---- polvo y humo
  const NP = 160, HU = S.fuegos.filter(f => f.humo), NHU = HU.length * 16, NT = NP + NHU, gP = guarda(new THREE.InstancedBufferGeometry()); { const p = new THREE.PlaneGeometry(2, 2); gP.index = p.index; gP.attributes.position = p.attributes.position; } const at4 = () => new THREE.InstancedBufferAttribute(new Float32Array(NT * 4), 4), aA = at4(), aB = at4(), aC = at4(); gP.setAttribute('aA', aA); gP.setAttribute('aB', aB); gP.setAttribute('aC', aC); for (let i = 0; i < NP; i++) aA.setW(i, -999), aB.setW(i, 1); HU.forEach((f, k) => { for (let i = 0; i < 16; i++) { const j = NP + k * 16 + i, r = rz; aA.setXYZW(j, f.x + (r() - .5) * .3, altura(f.x, f.z) + .15, f.z + (r() - .5) * .3, i / 16 * 9); aB.setXYZW(j, (r() - .5) * .1, .55 + r() * .2, (r() - .5) * .1, 9); aC.setXYZW(j, .15, 1, .34, r()); } }); let iP = 0;
  const mP = guarda(new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: `attribute vec4 aA,aB,aC;uniform float uT;uniform vec2 uViento;varying vec2 vU;varying vec4 vK;varying vec3 vP;void main(){float hu=aC.y;float e=hu>.5?mod(uT+aA.w,aB.w):uT-aA.w;float q=e/aB.w;float viva=step(0.,q)*step(q,1.);vec3 p=aA.xyz;if(hu>.5){p+=aB.xyz*e;p.xz+=uViento*.11*e*(1.+q);p.x+=sin(e*1.3+aC.w*9.)*.12*q;}else{p+=aB.xyz*(1.-exp(-e*2.6))/2.6;p.y+=.10*e;p.xz+=uViento*.12*e;}
 float t=hu>.5?aC.x*(1.+q*7.):aC.x*(.5+2.2*sqrt(q));t*=viva;float r=aC.w*6.28+e*.25*(aC.w-.5);vec2 c=position.xy;vU=c;c=mat2(cos(r),sin(r),-sin(r),cos(r))*c;vec4 m=viewMatrix*vec4(p,1.);m.xy+=c*t;vP=p-cameraPosition;vK=vec4(hu,aC.z*(hu>.5?smoothstep(0.,.12,q)*(1.-q)*(1.-q):(1.-q)*(1.-q)*smoothstep(0.,.06,q)),aC.w,smoothstep(.4,1.6,-m.z));gl_Position=projectionMatrix*m;}`,
    fragmentShader: GL_NIEBLA + `uniform sampler2D uRuido;varying vec2 vU;varying vec4 vK;varying vec3 vP;void main(){float r=length(vU);if(r>1.)discard;float n=texture2D(uRuido,vU*.17+vK.z*3.).r*.65+texture2D(uRuido,vU*.4+vK.z*5.).b*.35;float a=smoothstep(1.,.15,r+(n-.5)*.9)*smoothstep(.25,.7,n+.18*(1.-r))*vK.y*vK.w;vec3 d=normalize(vP);float s=pow(max(dot(d,SOL_V),0.),4.);vec3 c=mix(vec3(.60,.49,.35),vec3(.50,.52,.55),vK.x)*(.80+.7*s+.25*vU.y)*${K.toFixed(2)}*1.35;c=mix(c,calima(d),opaco(vP,cameraPosition.y));gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 gl_FragColor=vec4(gl_FragColor.rgb*a,a);
 }` })); const part = new THREE.Mesh(gP, mP); part.frustumCulled = false; part.renderOrder = 8; part.name = 'polvo'; grupo.add(part);
  scene.add(grupo); paso();
  // ---- LOD de árboles
  let lodX = 1e9, lodZ = 1e9; function repartir(cx, cz) {
    lodX = cx; lodZ = cz; for (const e of especies) e.cerca[0].count = e.cerca[1].count = e.medio[0].count = e.medio[1].count = 0; nImp = 0;
    for (const a of S.arboles) { const d = hypot(a.x - cx, a.z - cz); if (d > N.lod2) { ponImp(a, a.y); continue; } const s = especies[a.tipo], q = d < N.lod ? s.cerca : s.medio, i = q[0].count; pos.set(a.x, a.y, a.z); qt.setFromAxisAngle(UP, a.g); esc.setScalar(a.e); mtx.compose(pos, qt, esc); q[0].setMatrixAt(i, mtx); q[1].setMatrixAt(i, mtx); q[0].count = q[1].count = i + 1; }
    const nl = floor(S.lejanos.length * N.vegLejos); for (let i = 0; i < nl; i++) ponImp(S.lejanos[i], S.lejanos[i].y); gImp.instanceCount = nImp; aImp.needsUpdate = aTam.needsUpdate = aCae.needsUpdate = true; for (const e of especies) for (const m of [...e.cerca, ...e.medio]) { m.instanceMatrix.needsUpdate = true; m.visible = m.count > 0; } }
  // ---- sombras que siguen al foco con ajuste a téxel
  const ex = new V3().crossVectors(UP, SOL).normalize(), ey = new V3().crossVectors(SOL, ex), fr = new V3(), cen = new V3();
  function ajusta(n) { iN = n; N = NIVELES[n]; const s = sol.shadow, c = s.camera; if (s.mapSize.x !== N.sombra) { s.mapSize.set(N.sombra, N.sombra); s.map?.dispose(); s.map = null; } c.left = c.bottom = -N.radio; c.right = c.top = N.radio; c.near = 1; c.far = 260; c.updateProjectionMatrix(); s.normalBias = .02 + N.radio * 2 / N.sombra * .8;
    hCerca.g.instanceCount = floor(hCerca.g.userData.n * N.cerca * (N.L / 42) ** 2); hLejos.g.instanceCount = floor(hLejos.g.userData.n * N.lejos * (N.L2 / 140) ** 2); hCerca.u.uCen.value.z = N.L; hLejos.u.uCen.value.z = N.L2; hLejos.u.uDes.value.set(N.L * .55, N.L * .80);
    piedrec.visible = n > 0; gPs.instanceCount = floor(gPs.userData.n * N.cantos ** 2); for (const m of suelos) m.geometry.setIndex(m.userData.ind[n ? 1 : 0]); for (const m of cantos) if (!m.userData.canto) m.castShadow = n === 2 || n === 3; for (const m of matas) m.castShadow = n > 0; part.geometry.instanceCount = NP + floor(NHU * N.humo); if (!!N.anti !== ('ANTI' in mSuelo.defines)) { if (N.anti) mSuelo.defines.ANTI = ''; else delete mSuelo.defines.ANTI; mSuelo.needsUpdate = true; } const an = min(maxA, N.aniso); for (const t of texs) if (t.anisotropy !== an) { t.anisotropy = an; t.needsUpdate = true; } lodX = 1e9; }
  function actualiza(dt, t, { foco, camera: cam = camera } = {}) {
    uTiempo.value = t; const c = cam.matrixWorld.elements, X = c[12], Z = c[14]; fr.set(-c[8], 0, -c[10]); const l = fr.length() || 1; fr.x /= l; fr.z /= l; const f = foco || cen.set(X + fr.x * 4, 0, Z + fr.z * 4);
    if (foco) U.uPies.value[0].set(foco.x, foco.z, foco.y, .75);
    hCerca.u.uCen.value.x = X + fr.x * N.L * .36; hCerca.u.uCen.value.y = Z + fr.z * N.L * .36; hLejos.u.uCen.value.x = X + fr.x * N.L2 * .36; hLejos.u.uCen.value.y = Z + fr.z * N.L2 * .36;
    uPied.uCen.value.x = X + fr.x * 11; uPied.uCen.value.y = Z + fr.z * 11; if (abs(X - lodX) + abs(Z - lodZ) > 5) repartir(X, Z);
    for (let i = 0; i < cantos.length; i++) { const m = cantos[i]; if (!m.userData.canto) { const d = hypot(max(0, abs(X - m.userData.cel) - 10), abs(Z - 22) * .5); m.count = max(1, floor(m.userData.total * min(1, max(.12, 1.25 - d / 70)) * (.5 + .5 * N.cantos))); } else { const d = hypot(max(0, abs(X - m.userData.cel) - 5), max(0, abs(Z - 22) - 6)), q = min(1, 1.1 - d / 48) * N.cantos; m.visible = q > .05; if (m.visible) m.count = floor(m.userData.total * q * (d > 8 ? q : 1)); } }
    // caja de sombras: algo por delante de la cámara, clavada a la rejilla del mapa
    const sx = f.x + fr.x * N.radio * .5, sz = f.z + fr.z * N.radio * .5, sy = foco ? foco.y : altura(sx, sz), q = 2 * N.radio / N.sombra, a = Math.round((sx * ex.x + sy * ex.y + sz * ex.z) / q) * q, b = Math.round((sx * ey.x + sy * ey.y + sz * ey.z) / q) * q, d = sx * SOL.x + sy * SOL.y + sz * SOL.z;
    sol.target.position.set(ex.x * a + ey.x * b + SOL.x * d, ex.y * a + ey.y * b + SOL.y * d, ex.z * a + ey.z * b + SOL.z * d); sol.position.copy(sol.target.position).addScaledVector(SOL, 130); sol.target.updateMatrixWorld(); U.uFoco.value.set(sx, sz, 0, N.radio);
  }
  let iO = 0;
  const huella = (x, z, rumbo = 0) => { if (nivelAgua(x, z) > -1e9) return; normal(x, z, n3); aH.setXYZW(iH, x, altura(x, z) + .012, z, rumbo); aHn.setXYZW(iH, n3.x, n3.z, pie, uTiempo.value); pie = -pie; aH.addUpdateRange(iH * 4, 4); aHn.addUpdateRange(iH * 4, 4); aH.needsUpdate = aHn.needsUpdate = true; iH = (iH + 1) % NH; };
  const polvo = (p, f = 1) => { const n = min(14, 2 + floor(f * 5)); for (let i = 0; i < n; i++) { const a = random() * 6.283, v = (.25 + random() * .9) * f; aA.setXYZW(iP, p.x + cos(a) * .08, p.y + .04, p.z + sin(a) * .08, uTiempo.value); aB.setXYZW(iP, cos(a) * v, .25 * f + random() * .35 * f, sin(a) * v, 1.1 + random() * 1.4); aC.setXYZW(iP, .14 + .16 * f * random() + .05 * f, 0, min(.55, .16 + .16 * f), random()); for (const q of [aA, aB, aC]) { q.addUpdateRange(iP * 4, 4); q.needsUpdate = true; } iP = (iP + 1) % NP; } };
  const onda = (x, z, f = 1) => { U.uOndas.value[iO].set(x, z, uTiempo.value, f); iO = (iO + 1) % 8; };
  const empuja = (i, x, y, z, r = .8) => U.uPies.value[1 + i % 3].set(x, z, y, r);   // hasta tres personajes más que doblan la hierba
  function libera() { scene.remove(grupo); if (scene.environment === env.texture) scene.environment = null; scene.fog = null; sol.shadow.map?.dispose(); for (const o of basura) o.dispose?.(); }
  ajusta(nivel); actualiza(0, 0, {}); avance(1);
  return { altura, normal, nivelAgua, actualiza, ajusta, sol, dirSol: SOL.clone(), colisiones: S.col, sitiosPiedras: S.sitios, viento, uTiempo, huella, polvo, onda, empuja, libera, grupo, tiendas: S.tiendas, fuegos: S.fuegos, ejeArroyo, get nivel() { return iN; } };
}
