// Anatomía funcional: lo que Blender calculó al doblar cada articulación (volumen y músculos) se suma a la malla según el ángulo de cada hueso,
// y la tela se arruga por el lado que se comprime. Los datos salen de herramientas/anatomia.py.
import * as THREE from 'three';
const lim = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), W = 1024, v = new THREE.Vector3(), u = new THREE.Vector3(), q = new THREE.Quaternion();
/** interruptor para comparar con y sin */
export const ANATOMIA = { value: 1 };
export async function cargarAnatomia(url, n) {
  try { const r = await fetch(url); if (!r.ok) return null; const b = await r.arrayBuffer(), [N, K] = new Uint32Array(b, 0, 2); if (N !== n || K !== 7) return null; const esc = Array.from(new Float32Array(b, 8, K)), H = Math.ceil(N * K * 2 / W), d = new Int8Array(W * H * 4); d.set(new Int8Array(b, 8 + K * 4)); const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat, THREE.ByteType); t.internalFormat = 'RGBA8_SNORM'; t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.unpackAlignment = 1; t.needsUpdate = true; return { t, N, esc }; } catch { return null; }
}
const CAB = `uniform sampler2D uAnat; uniform int uAnN; uniform float uAnE[7]; uniform float uJ[13]; uniform float uAnSi; uniform float uAnK; uniform float uPan;
vec3 an_(int i){ return texelFetch(uAnat,ivec2(i%${W},i/${W}),0).xyz; }
float pe_(int k,float s){ return k==5?uJ[12]:k==6?mix(uJ[5],uJ[11],s):mix(uJ[k],uJ[6+k],s); }`;
const NOR = `#include <skinnormal_vertex>
#ifdef USE_SKINNING
if(uAnSi>.5){ float s_=clamp((position.x*uAnK+.035)/.07,0.,1.); vec3 d_=vec3(0.); for(int k=0;k<7;k++){ float w_=pe_(k,s_); if(w_>.004) d_+=an_(gl_VertexID+uAnN*(7+k))*2.*w_; } objectNormal=normalize(objectNormal)+mat3(boneMatX)*d_; }
#endif`;
const POS = `#include <skinning_vertex>
#ifdef USE_SKINNING
if(uAnSi>.5){ float s_=clamp((position.x*uAnK+.035)/.07,0.,1.); vec3 d_=vec3(0.); for(int k=0;k<7;k++){ float w_=pe_(k,s_); if(w_>.004) d_+=an_(gl_VertexID+uAnN*k)*uAnE[k]*w_; } transformed+=(bindMatrixInverse*vec4(mat3(boneMatX)*d_,0.)).xyz; }
#endif`;
// pliegues: surcos que cruzan la articulación por el lado que se cierra; su hondura crece con el ángulo
// el pantalón se dibuja 2 cm más atrás de cintura a rodilla: la prenda de arriba nunca deja que asome
const CAPA = `#include <project_vertex>
if(abs(aux.x-uPan)<.5){ float b_=.022*smoothstep(.30,.42,position.y*uAnK)*uAnSi; vec4 c_=projectionMatrix*vec4(mvPosition.xy,mvPosition.z-b_,1.); gl_Position.z=c_.z/c_.w*gl_Position.w; }`;
/** tela de la pierna: la que más aparece en la espinilla */
function pantalon(d) { const p = d.ropa.position, x = d.ropa.aux, c = new Array(8).fill(0); if (!x) return -9; for (let i = 0; i < p.count; i++) { const y = p.getY(i) * d.c.E, m = Math.round(x.getX(i)); if (y > .2 && y < .4 && m !== 5) c[m]++; } return c.indexOf(Math.max(...c)); }
const PLIEGUE = `uniform float uJ[13]; uniform vec3 uArt[4]; uniform float uAnSi; uniform float uPli;
float su_(vec3 p,vec3 c,vec3 e,vec3 m,float w,float an,float fr){ vec3 q=p-c; float t=dot(q,e); vec3 r=q-e*t; float l=length(r)+1e-4; float ca=dot(r/l,m); float lado=smoothstep(-.35,.75,ca); float n=ruidoT(p,vec3(.3,.6,.7),3.7).b-.5, n2=ruidoT(p+.21,vec3(.6,.3,.7),8.).b-.5; float x=t*fr*(1.+.35*(1.-ca))+n*5.5+ca*1.3; float o=pow(.5+.5*sin(x),1.6)*(.75+n2); return w*lado*exp(-t*t/(an*an))*o; }
float pliegues_(vec3 p){ float s=step(0.,p.x); vec3 a=vec3(abs(p.x),p.yz); float h=0.; float co=mix(uJ[0],uJ[6],s)+.5*mix(uJ[5],uJ[11],s), ab=mix(uJ[1],uJ[7],s), fr=mix(uJ[2],uJ[8],s), ca=mix(uJ[3],uJ[9],s), ro=mix(uJ[4],uJ[10],s);
 h+=su_(a,uArt[1],vec3(1.,0.,0.),vec3(0.,0.,-1.),.16+co,.085,150.); h+=.35*su_(a,uArt[1],vec3(1.,0.,0.),vec3(0.,0.,1.),.25,.12,95.);
 h+=.8*su_(a,uArt[0]+vec3(-.01,0.,0.),vec3(.83,-.55,0.),vec3(0.,-.6,-.8),.10+.55*ab+.6*fr,.085,120.);
 h+=su_(a,uArt[2]+vec3(0.,-.01,0.),vec3(.25,.97,0.),vec3(-.2,0.,-.98),.12+ca,.085,120.);
 h+=su_(a,uArt[3],vec3(0.,1.,0.),vec3(0.,0.,1.),.18+ro,.10,125.); h+=.4*su_(a,uArt[3]+vec3(0.,-.05,0.),vec3(0.,1.,0.),vec3(0.,0.,-1.),.30,.13,80.); return h; }`;
const USA = `if(uAnSi>.5&&im_<5){ float ce_=smoothstep(7.,2.2,length(vViewPosition)); if(ce_>.01){ float hp_=pliegues_(vB)*.0052*uPli*ce_; vec3 px_=dFdx(-vViewPosition),py_=dFdy(-vViewPosition),r1_=cross(py_,normal),r2_=cross(normal,px_); float de_=dot(px_,r1_); vec3 g_=dFdx(hp_)*r1_+dFdy(hp_)*r2_; float lg_=length(g_)/max(abs(de_),1e-9); g_*=min(1.,.9/max(lg_,1e-4)); normal=normalize(abs(de_)*normal-sign(de_)*g_); } }
#include <clearcoat_normal_fragment_begin>`;
/** uniformes propios de una persona; d.anat puede llegar después */
export function uniformes(d) { const P = d.P, a = (i) => new THREE.Vector3(Math.abs(P[i].x), P[i].y, P[i].z); return { uAnat: { value: d.anat?.t || null }, uAnN: { value: d.anat?.N || 0 }, uAnE: { value: d.anat?.esc || new Array(7).fill(0) }, uJ: { value: new Float32Array(13) }, uAnSi: { value: d.anat ? 1 : 0 }, uAnK: { value: d.c.E }, uPli: { value: .8 }, uPan: { value: d.anat ? (d.pan ??= pantalon(d)) : -9 }, uArt: { value: [a(7), a(8), a(13), a(14)] } }; }
export function enMaterial(m, un) { Object.assign((m.userData.uniformes ||= {}), un); const a = m.onBeforeCompile, k = m.customProgramCacheKey(); m.onBeforeCompile = (s, r) => { a.call(m, s, r); Object.assign(s.uniforms, un); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + CAB).replace('#include <skinnormal_vertex>', NOR).replace('#include <skinning_vertex>', POS).replace('#include <project_vertex>', CAPA); s.fragmentShader = s.fragmentShader.replace('void main() {', PLIEGUE + '\nvoid main() {').replace('#include <clearcoat_normal_fragment_begin>', USA); }; m.customProgramCacheKey = () => k + 'anat'; return m; }
/** el pecho queda siempre debajo de la camisa */
export function pielDebajo(m, d) { const a = m.onBeforeCompile, k = m.customProgramCacheKey(), y = d.P[3].y; m.onBeforeCompile = (s, r) => { a.call(m, s, r); s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
{ float y_=position.y*${d.c.E.toFixed(4)}, b_=.03*smoothstep(${(y + .0).toFixed(3)},${(y - .05).toFixed(3)},y_)*step(abs(position.x)*${d.c.E.toFixed(4)},.24); vec4 c_=projectionMatrix*vec4(mvPosition.xy,mvPosition.z-b_,1.); if(b_>0.) gl_Position.z=c_.z/c_.w*gl_Position.w; }`); }; m.customProgramCacheKey = () => k + 'bajo' + y.toFixed(3); return m; }
/** la sombra usa la misma forma que el cuerpo */
export function sombra(un) { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, un); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + CAB).replace('#include <skinning_vertex>', POS); }; m.customProgramCacheKey = () => 'anatSombra'; return m; }
/** cuánto se abre cada articulación: 1 = la postura que se calculó en Blender */
export function angulos(P, R, un) {
  const J = un.uJ.value, si = ANATOMIA.value && un.uAnat.value ? 1 : 0; un.uAnSi.value = si; if (!si) return J; const dir = (a, b, k) => u.subVectors(P[b], P[a]).normalize().applyQuaternion(q.copy(R[k]).invert());
  for (let i = 0; i < 2; i++) { const o = i * 6, b = 4 + i * 3, l = 10 + i * 3; v.subVectors(P[b + 1], P[b]).normalize(); u.subVectors(P[b + 2], P[b + 1]).normalize(); const c = lim(v.angleTo(u) / 1.536, 0, 1.3), m = Math.max(0, 1 - Math.abs(c - .5) * 2); J[o] = lim(c * 2 - 1, 0, 1.5); J[o + 5] = m; let d = dir(b, b + 1, 2); J[o + 1] = d.y < 0 ? d.y * d.y : 0; J[o + 2] = d.z < 0 ? d.z * d.z : 0; d = dir(l, l + 1, 0); J[o + 3] = lim(Math.atan2(-d.z, -d.y) / 1.536, 0, 1.2); v.subVectors(P[l + 1], P[l]).normalize(); u.subVectors(P[l + 2], P[l + 1]).normalize(); J[o + 4] = lim(v.angleTo(u) / 1.536, 0, 1.35); }
  v.set(0, 1, 0).applyQuaternion(R[2]).applyQuaternion(q.copy(R[0]).invert()); J[12] = lim(Math.atan2(-v.z, v.y) / .785, 0, 1.2); return J;
}
/** ritmo escapulohumeral: por cada tres grados que sube el brazo, uno lo pone el omóplato. Mueve el hombro antes de cerrar el brazo */
export function omoplato(ho, codo, R2, lado, k) { u.subVectors(codo, ho).normalize().applyQuaternion(q.copy(R2).invert()); const e = Math.max(0, Math.acos(lim(-u.y, -1, 1)) - .52), f = lim(e / 2.1); v.set(-lado * .022 * f, .058 * f, -.020 * lim(-u.z) * Math.min(1, e)).multiplyScalar(k).applyQuaternion(R2); return ho.add(v); }
