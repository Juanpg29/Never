// Modelos del arsenal: carga progresiva, material PBR con desgaste, suciedad, huellas y lluvia, accesorios y niveles de detalle.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ruido, fbm, lim, parche } from './base.js';
import { ARMAS, COLORES, METALES, ACABADOS, PATRONES, ACENTOS, aspecto } from '../nucleo/arsenal.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), RUTA = new URL('../../recursos/', import.meta.url).href, MOD = {}, E = 0.5;
export const estado = { formato: '', geometria: '', bytes: 0 };
let ktx = null, gl = null;
export function prepararArsenal(renderer) { gl = renderer; ktx = new KTX2Loader().setTranscoderPath(RUTA + 'basis/').setWorkerLimit(2).detectSupport(renderer); }
const conLimite = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(Error('tiempo')), ms))]);
async function glb(id) {
  const l = new GLTFLoader(); try { if (!MeshoptDecoder.supported) throw 0; l.setMeshoptDecoder(MeshoptDecoder); const g = await l.loadAsync(`${RUTA}arsenal/${id}.glb`); estado.geometria = 'meshopt'; return g; } catch { estado.geometria = 'sin comprimir'; return new GLTFLoader().loadAsync(`${RUTA}arsenal/${id}_plano.glb`); }
}
async function textura(id, k, cal) {
  let t; try { if (estado.formato === 'webp') throw 0; t = await conLimite(ktx.loadAsync(`${RUTA}arsenal/${id}_${k}_${cal}.ktx2`), 12000); estado.formato = 'ktx2'; } catch { estado.formato = 'webp'; t = await new THREE.TextureLoader().loadAsync(`${RUTA}arsenal/${id}_${k}_media.webp`); t.flipY = false; }
  t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t;
}
// Carga una pieza del arsenal: primero lo que cabe en pocos kilobytes; el detalle fino llega con afinar()
export function cargar(id) {
  return (MOD[id] ||= { u: { uMasc: { value: null }, normal: null }, lista: null }).lista ||= (async () => {
    const m = MOD[id], [g, n, q] = await Promise.all([glb(id), textura(id, 'n', 'media'), textura(id, 'm', 'media')]); m.nodos = {}; m.u.uMasc.value = q; m.normal = n; m.mats = new Set();
    g.scene.traverse((o) => { if (!o.isMesh) return; const { nodo, nivel, eje } = o.userData.nodo ? o.userData : o.parent.userData, a = (m.nodos[nodo] ||= { eje: V(...eje), geo: [] }); a.geo[nivel] = o.geometry; o.geometry.computeBoundingSphere(); });
    m.unida = [1, 2].map((k) => mergeGeometries(Object.entries(m.nodos).filter(([n]) => id === 'equipo' || !['cartucho', 'anillo'].includes(n)).map(([, a]) => a.geo[k]))); return m;
  })();
}
export async function afinar(id) { const m = await cargar(id); return (m.fina ||= (async () => { if (estado.formato !== 'ktx2') return m; const [n, q] = await Promise.all([textura(id, 'n', 'alta'), textura(id, 'm', 'alta')]); const v = [m.normal, m.u.uMasc.value]; m.normal = n; m.u.uMasc.value = q; for (const k of m.mats) { k.normalMap = n; k.needsUpdate = true; } v.forEach((t) => t.dispose()); m.detalle = 'alta'; return m; })()); }
export const cargado = (id) => !!MOD[id]?.nodos;
export const memoria = () => { let b = 0; for (const k in MOD) for (const t of [MOD[k].normal, MOD[k].u.uMasc.value]) if (t) b += t.mipmaps?.length ? t.mipmaps.reduce((a, q) => a + (q.data?.byteLength || 0), 0) : (t.image?.width || 0) * (t.image?.height || 0) * 5.33; return b; };

// Microtexturas repetibles, hechas al cargar: relieve de polímero y arañazos; huellas, polvo y manchas
let MICRO = null;
function micro() {
  if (MICRO) return MICRO; const n = 256, alto = new Float32Array(n * n), a = new Uint8Array(n * n * 4), b = new Uint8Array(n * n * 4), ar = new Float32Array(n * n), hu = new Float32Array(n * n);
  let s = 11; const az = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 150; i++) { let x = az() * n, y = az() * n; const an = (az() < 0.7 ? 0.25 : az() * 3) + (az() - 0.5) * 0.5, l = 12 + az() * az() * 150, f = 0.25 + az() * 0.75, cu = (az() - 0.5) * 0.004; for (let k = 0; k < l; k++) { const q = ((y | 0) & 255) * n + ((x | 0) & 255); ar[q] = Math.max(ar[q], f * Math.sin((Math.PI * k) / l)); x += Math.cos(an + cu * k); y += Math.sin(an + cu * k); } }
  for (let i = 0; i < 7; i++) { const cx = az() * n, cy = az() * n, an = az() * 3, rx = 17, ry = 24, ox = az() * 9 - 4, f = 0.6 + az() * 0.4; for (let y = -26; y <= 26; y++) for (let x = -26; x <= 26; x++) { const u = x * Math.cos(an) - y * Math.sin(an), v = x * Math.sin(an) + y * Math.cos(an), r = Math.hypot(u / rx, v / ry); if (r > 1) continue; const w = Math.hypot(u + ox, (v + 6) * 0.8) + 1.6 * Math.sin(v * 0.21 + u * 0.1), c = (0.5 + 0.5 * Math.sin(w * 2.3)) * (1 - r ** 3) * f, q = ((cy + y) & 255) * n + ((cx + x) & 255); hu[q] = Math.max(hu[q], c); } }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) alto[y * n + x] = ruido(x / 2.6, y / 2.6, 0) * 0.5 + ruido(x / 2 + 40, y / 2, 128) * 0.7;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = y * n + x, h = (i, j) => alto[((y + j) & 255) * n + ((x + i) & 255)]; a[k * 4] = lim(0.5 + (h(-1, 0) - h(1, 0)) * 0.55) * 255; a[k * 4 + 1] = lim(0.5 + (h(0, -1) - h(0, 1)) * 0.55) * 255; a[k * 4 + 2] = lim(ar[k]) * 255; a[k * 4 + 3] = 255; const u = x / n, v = y / n; b[k * 4] = lim(hu[k]) * 255; b[k * 4 + 1] = fbm(u * 6, v * 6, 5, 6) * 255; b[k * 4 + 2] = fbm(u * 22, v * 22, 3, 22) * 255; b[k * 4 + 3] = ruido(u * 4 + 9, v * 90, 0) * 255; }
  const t = (d) => { const q = new THREE.DataTexture(d, n, n); q.wrapS = q.wrapT = THREE.RepeatWrapping; q.magFilter = THREE.LinearFilter; q.minFilter = THREE.LinearMipmapLinearFilter; q.generateMipmaps = true; q.anisotropy = 4; q.needsUpdate = true; return q; }; return (MICRO = { uMicro: { value: t(a) }, uSucio: { value: t(b) } });
}
const GLSL = `varying float vMat; varying vec3 vO, vNO; uniform sampler2D uMasc,uMicro,uSucio,uGrabado; uniform vec3 uCol[7]; uniform vec3 uCol2; uniform vec2 uMR[7]; uniform vec4 uUso; uniform float uPatron,uVer,uTiempoA; uniform vec4 uPlaca; uniform float uPlacaX;
float az2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec4 gotas(vec2 p){ vec4 r=vec4(0.); for(int k=0;k<2;k++){ float e=k==0?1.:2.3; vec2 q=p*e+float(k)*7.3, c=floor(q), f=fract(q)-.5; float a=az2(c), b=az2(c+9.1), vida=fract(uTiempoA*(.05+.09*b)+a); vec2 d=f-(vec2(a,b)-.5)*.5; float rad=(.1+.22*b)*smoothstep(0.,.25,vida)*(1.-smoothstep(.85,1.,vida)); float l=length(d); if(l<rad&&a>.3){ float h=sqrt(max(0.,1.-l*l/(rad*rad))); r=vec4(d/rad*(1.-.5*h),h,1.); } } return r; }
float patron(vec3 p){ vec2 q=vec2(p.z,p.y); if(uPatron<1.5){ float n=texture2D(uSucio,q*2.6).g*.62+texture2D(uSucio,q*6.1+.3).g*.38; return smoothstep(.5,.515,n); } if(uPatron<2.5) return smoothstep(.0,.06,abs(fract((q.x*.8+q.y)*17.)-.5)-.27); if(uPatron<3.5){ vec2 s=vec2(1.,1.732),h=q*78.; vec4 c=floor(vec4(h,h-vec2(.5,.866))/s.xyxy)+.5; vec4 g=vec4(h-c.xy*s,h-(c.zw+.5)*s); vec2 m=dot(g.xy,g.xy)<dot(g.zw,g.zw)?g.xy:g.zw; vec2 a=abs(m); return smoothstep(.40,.44,max(dot(a,vec2(.5,.866)),a.x)); } if(uPatron<4.5){ float n=texture2D(uSucio,q*1.7).g*11.; float f=abs(fract(n)-.5); return 1.-smoothstep(.05,.11,f); } return smoothstep(-.28,.16,-q.x+.15*(texture2D(uSucio,q*5.).b-.5)); }`;
// uUso: desgaste, suciedad, polvo, calor
const COLOR = `vec3 ms_=texture2D(uMasc,vNormalMapUv).rgb; int im_=int(vMat+.5); vec3 an_=abs(vNO); vec2 tq_=an_.x>max(an_.y,an_.z)?vO.zy:an_.y>an_.z?vO.zx:vO.xy;
vec4 mi_=texture2D(uMicro,tq_*(im_==1?16.:9.)), ra_=texture2D(uMicro,tq_*5.3+.17), su_=texture2D(uSucio,tq_*7.5), gr_=texture2D(uSucio,tq_*2.1+.4);
vec3 base_=uCol[im_]; vec2 mr_=uMR[im_]; float duro_=im_==2||im_==3?1.:0., pin_=im_==0||im_==4?1.:0.; if(im_==0&&uPatron>.5) base_=mix(base_,uCol2,patron(vO));
float gb_=0.; if(uPlaca.z>0.&&abs(vO.x)>uPlacaX-.004&&im_!=1){ vec2 g=(vec2(vO.x>0.?-vO.z:vO.z,vO.y)-vec2(vO.x>0.?uPlaca.x:-uPlaca.x,uPlaca.y))/uPlaca.zw+.5; if(all(greaterThan(g,vec2(0.)))&&all(lessThan(g,vec2(1.)))&&an_.x>.7) gb_=texture2D(uGrabado,g).r; }
float borde_=ms_.g, hue_=ms_.b, uso_=uUso.x, n_=gr_.g*.55+su_.b*.45;
float gas_=smoothstep(.0,.22,borde_*(.45+1.1*n_)*1.25-(1.02-uso_*.95))*step(.02,uso_); gas_=max(gas_,smoothstep(.55,.95,ra_.b*(.6+.8*gr_.g))*smoothstep(.05,.8,uso_)*(1.-hue_)); gas_*=im_>4?0.:1.;
float cep_=duro_*(texture2D(uSucio,vO.zy*vec2(3.,.9)).a-.5); base_*=1.+cep_*.16;
vec3 vivo_=duro_>.5?vec3(.62,.6,.57):im_==1?base_*2.1+.03:(im_==4?base_*1.5+.06:mix(base_*1.7+.09,vec3(.5,.48,.45),.45)); base_=mix(base_,vivo_,gas_*(duro_>.5?.8:.62));
float rg_=mr_.y+(mi_.r-.5)*(duro_>.5?.05:.16)+cep_*.12+(gr_.g-.5)*.12; rg_=mix(rg_,duro_>.5?.24:.42,gas_*.7); float met_=mix(mr_.x,duro_>.5?1.:pin_*.45,gas_);
float hl_=su_.r*smoothstep(.45,.7,gr_.b*.5+gr_.g*.6)*(im_==1?.15:1.); rg_+=hl_*(rg_<.4?.2:-.1)*(1.-gas_);
float suc_=clamp(uUso.y*1.5*smoothstep(.25,.95,hue_*1.25+(1.-ms_.r)*.55+n_*.45-.25),0.,.92); base_=mix(base_,vec3(.075,.062,.048),suc_); rg_=mix(rg_,.95,suc_); met_*=1.-suc_;
float pol_=clamp(uUso.z*(smoothstep(.1,.9,vNO.y)*.8+hue_*.55)*(.35+su_.g),0.,.7)*(im_>4?.4:1.); base_=mix(base_,vec3(.44,.38,.3),pol_*.6); rg_=mix(rg_,.93,pol_); met_*=1.-pol_*.8;
base_=mix(base_,duro_>.5?vec3(.05):base_*.28+vec3(.5,.49,.46)*.32,gb_*.85); rg_=mix(rg_,.5,gb_); diffuseColor.rgb=base_*mix(.55,1.,ms_.r);`;
const RUG = `roughnessFactor=clamp(rg_,.07,1.); metalnessFactor=0.;`;
function material(id, ficha) {
  const m = MOD[id], M = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, normalMap: m.normal, normalMapType: THREE.ObjectSpaceNormalMap, envMapIntensity: 1.15 }); m.mats.add(M);
  M.userData.uniformes = { ...m.u, ...micro(), ...ficha }; parche(M, { cabVert: 'attribute float _mat; varying float vMat; varying vec3 vO,vNO;', vertice: 'vMat=_mat; vO=position*.5; vNO=normal;', cabFrag: GLSL, color: COLOR, rug: RUG }); const antes = M.onBeforeCompile;
  M.onBeforeCompile = (s, r) => { antes(s, r); s.fragmentShader = s.fragmentShader
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=met_;').replace('metalnessFactor=0.;', '')
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 no_=texture2D(normalMap,vNormalMapUv).xyz*2.-1.; float gr=im_==1?.5:im_==0?.3:im_==4?.12:im_==3||im_==2?.05:0.; vec2 d_=(mi_.rg-.5)*gr; vec3 pe_=an_.x>max(an_.y,an_.z)?vec3(0.,d_.y,d_.x):an_.y>an_.z?vec3(d_.y,0.,d_.x):vec3(d_.x,d_.y,0.); no_+=pe_;
        float mo_=uMojado*(1.-dentro_)*uLluviaA; if(mo_>.02){ vec4 g_=gotas(tq_*vec2(170.,150.)+vec2(0.,an_.y>.7?0.:uTiempoA*.35*step(.72,gr_.g))); float si_=g_.a*mo_*step(.15,ms_.r); vec3 w_=an_.x>max(an_.y,an_.z)?vec3(0.,g_.y,g_.x):an_.y>an_.z?vec3(g_.y,0.,g_.x):vec3(g_.x,g_.y,0.); no_+=w_*si_*1.1; roughnessFactor=mix(roughnessFactor,.05,si_); diffuseColor.rgb*=1.-.25*si_; }
        normal=normalize(normalMatrix*normalize(no_)); }`)
    .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse*=ms_.r; reflectedLight.indirectSpecular*=clamp(pow(clamp(dot(normal,geometryViewDir),0.,1.)+ms_.r,2.)-1.+ms_.r,0.,1.)*mix(1.,ms_.r,.35);
      if(uUso.w>0.) totalEmissiveRadiance+=vec3(1.,.16,.02)*uUso.w*smoothstep(-.33,-.42,vO.z)*duro_*.35;`)
    .replace('#include <opaque_fragment>', `#include <opaque_fragment>
      if(uVer>.5){ vec3 v_=uVer<1.5?vec3(ms_.r):uVer<2.5?vec3(ms_.g,ms_.b,gas_):uVer<3.5?normal*.5+.5:uVer<4.5?vec3(roughnessFactor):uVer<5.5?vec3(met_):vec3(.72)*(.25+.75*max(0.,dot(normal,normalize(vec3(.4,.8,.6)))))*ms_.r; gl_FragColor=vec4(v_,1.); }`)
    .replace('uniform float uMojado;', 'uniform float uMojado,uLluviaA;'); };
  M.customProgramCacheKey = () => 'arsenal3'; return M;
}
const VIDRIO = () => new THREE.MeshStandardMaterial({ color: 0x86b4a8, transparent: true, opacity: 0.16, roughness: 0.04, metalness: 0.6, envMapIntensity: 1.6, depthWrite: false });
const REL = { uTiempoA: { value: 0 }, uLluviaA: { value: 1 } }; export const reloj = (t) => (REL.uTiempoA.value = t);
function lienzoTexto(t) { const c = document.createElement('canvas'); c.width = 512; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 512, 64); x.fillStyle = '#fff'; x.font = '700 50px "Sofia Sans Condensed","Arial Narrow",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.letterSpacing = '6px'; x.fillText(t, 256, 34, 500); const q = new THREE.CanvasTexture(c); q.flipY = true; q.anisotropy = 4; return q; }
const PLACA = { pl7: [-0.155, 0.043, 0.1, 0.0125, 0.0205], e4: [0.05, 0.0465, 0.09, 0.0112, 0.0195], s2: [0.046, 0.0265, 0.05, 0.0062, 0.012], r6: [0.022, 0.0465, 0.052, 0.0065, 0.0075] };
// Uniformes de un aspecto; se pueden reescribir sin recompilar
export function ficha(id) { return { uCol: { value: Array.from({ length: 7 }, () => new THREE.Color()) }, uCol2: { value: new THREE.Color() }, uMR: { value: Array.from({ length: 7 }, () => new THREE.Vector2()) }, uUso: { value: new THREE.Vector4(0.3, 0.2, 0.1, 0) }, uPatron: { value: 0 }, uVer: { value: 0 }, uGrabado: { value: null }, uPlaca: { value: new THREE.Vector4() }, uPlacaX: { value: 0 }, ...REL, id }; }
export function vestir(f, id, a, extra = 0) {
  const C = f.uCol.value, M = f.uMR.value, [mc, mr] = METALES[a.metal], [ar, am] = ACABADOS[a.acabado]; C[0].setHex(COLORES[a.color][0]); C[1].setHex(0x141516); C[2].setHex(mc); C[3].setHex(a.metal === 'pavonado' ? 0x2a2c30 : 0x55575a); C[4].setHex(ACENTOS[a.acento][0]); C[5].setHex(0x0b1412); C[6].setHex(0x050505); f.uCol2.value.setHex(COLORES[a.color2][0]);
  [[am, ar], [0, 0.86], [0.92, mr], [1, 0.32], [0, 0.48], [0.1, 0.08], [0, 0.95]].forEach((v, i) => M[i].set(...v)); f.uUso.value.set(Math.min(1, a.desgaste + extra), a.suciedad, 0.1 + 0.5 * a.suciedad, 0); f.uPatron.value = PATRONES[a.patron][0];
  const p = PLACA[id]; if (p && a.grabado) { if (f.texto !== a.grabado) { f.uGrabado.value?.dispose(); f.uGrabado.value = lienzoTexto(a.grabado); f.texto = a.grabado; } f.uPlaca.value.set(p[0], p[1], p[2], p[3]); f.uPlacaX.value = p[4]; } else f.uPlaca.value.z = 0; return f;
}
const COMUN = {}; // los personajes comparten material por equipo: una sola versión en la tarjeta gráfica
// Puntos de montaje de los accesorios (metros, ejes del objeto)
const MONTA = { pl7: { mira: [0, 0.084, -0.036], linterna: [0.032, 0.044, -0.262], empunadura: [0, 0.024, -0.245] }, e4: { mira: [0, 0.072, -0.03], linterna: [0.036, 0.046, -0.335] } };
export const OJO_MIRA = 0.04;
export class ModeloArma {
  constructor(id, { propio = false, equipo = 'alfa', aspecto: a = null } = {}) {
    this.id = id; this.propio = propio; this.g = new THREE.Group(); this.m = MOD[id]; this.nodo = {}; this.acc = {}; const d = aspecto(id, a || {}); if (!a && equipo === 'rival') Object.assign(d, { color: 'noche', acento: 'senal', desgaste: 0.5 }); this.a = d; const clave = id + equipo;
    if (propio) { this.f = vestir(ficha(id), id, d); this.mat = material(id, this.f); } else { const c = (COMUN[clave] ||= (() => { const f = vestir(ficha(id), id, d); return { f, mat: material(id, f) }; })()); this.f = c.f; this.mat = c.mat; }
    for (const [n, x] of Object.entries(this.m.nodos)) { const o = new THREE.Mesh(x.geo[propio ? 0 : 1], this.mat); o.scale.setScalar(E); o.castShadow = o.receiveShadow = true; const p = new THREE.Group(); p.position.copy(x.eje); o.position.copy(x.eje).negate(); p.add(o); this.g.add(p); this.nodo[n] = p; p.malla = o; p.eje = x.eje; }
    for (const n of ['cartucho', 'anillo']) if (this.nodo[n]) this.nodo[n].visible = false;
    if (!propio) { this.todo = new THREE.Mesh(this.m.unida[0], this.mat); this.todo.scale.setScalar(E); this.todo.castShadow = this.todo.receiveShadow = true; this.todo.visible = false; this.g.add(this.todo); }
    this.accesorios(d); this.cerca = true;
  }
  accesorios(a) {
    for (const k in this.acc) { this.acc[k].removeFromParent(); } this.acc = {}; const M = MONTA[this.id], Q = MOD.equipo; if (!M || !Q?.nodos) return; if (!this.fe) { if (this.propio) { this.fe = vestir(ficha('equipo'), 'equipo', a); this.me = material('equipo', this.fe); } else { const c = (COMUN['equipo' + this.a.acento] ||= (() => { const f = vestir(ficha('equipo'), 'equipo', a); return { f, mat: material('equipo', f) }; })()); this.fe = c.f; this.me = c.mat; } }
    const pon = (n, p, mat = this.me) => { const x = Q.nodos[n], o = new THREE.Mesh(x.geo[this.propio ? 0 : 1], mat); o.scale.setScalar(E); o.position.set(...p); o.castShadow = o.receiveShadow = mat === this.me; this.g.add(o); return (this.acc[n] = o); };
    if (a.mira !== 'ninguna') { const n = a.mira === 'ventana' ? 'miraVentana' : 'miraTubo'; pon(n, M.mira); if (this.propio) pon(n + 'V', M.mira, (this.vid ||= VIDRIO())); this.mira = V(...M.mira); this.mira.y += OJO_MIRA; } else this.mira = null; if (a.linterna) pon('linterna', M.linterna); if (a.empunadura) pon('empunadura', M.empunadura); this.a = a;
  }
  vestir(a, extra = 0) { vestir(this.f, this.id, a, extra); this.accesorios(a); if (this.fe) vestir(this.fe, 'equipo', a, extra); }
  // Nivel de detalle para los demás personajes: de lejos, una sola malla
  detalle(d) { if (this.propio) return; const c = d < 7; if (c !== this.cerca) { this.cerca = c; for (const k in this.nodo) this.nodo[k].malla.visible = c; for (const k in this.acc) this.acc[k].visible = d < 14; this.todo.visible = !c; } if (!c) { this.todo.geometry = this.m.unida[d < 14 ? 0 : 1]; this.todo.castShadow = d < 26; } for (const k in this.acc) this.acc[k].visible = d < 14; }
  nivel(k) { for (const n in this.nodo) { const g = this.m.nodos[n].geo; this.nodo[n].malla.geometry = g[Math.min(k, g.length - 1)]; } }
  triangulos() { let t = 0; this.g.traverseVisible((o) => { if (o.isMesh) t += o.geometry.index.count / 3; }); return t; }
  quitar() { this.g.removeFromParent(); if (this.propio) { this.m.mats.delete(this.mat); this.mat.dispose(); this.f.uGrabado.value?.dispose(); if (this.me) { MOD.equipo.mats.delete(this.me); this.me.dispose(); } } }
}
// Objeto suelto del equipo (botiquín, bote de humo, radio, cargador): malla lista para llevar en la mano o soltar
export function pieza(id, nodo, mat = null, nivel = 1) { const x = MOD[id].nodos[nodo], o = new THREE.Mesh(x.geo[nivel], mat || (COMUN['suelto' + id] ||= (() => { const f = vestir(ficha(id), id, aspecto('pl7', { color: 'oliva', acento: 'senal' })); return { f, mat: material(id, f) }; })()).mat); o.scale.setScalar(E); o.castShadow = true; return o; }
