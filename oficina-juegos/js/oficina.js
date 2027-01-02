// Edificio: une la geometría por textura, aplica la luz horneada y crea reflejos por sala.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const R = './recursos/', TL = new THREE.TextureLoader(), col = new THREE.Color(), TEX = {};
export const FINO = { ani: 16 };
export const tex = (u, c = true, rep = true) => TEX[u] ??= (() => { const t = TL.load(u); if (c) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = FINO.ani; return t; })();
const CON_TEX = { roble: 1, nogal: 1, porcelanato: 1, yeso: 1, piedra: 1, tela: 2, cuero: 2, alfombra: 2, fieltro: 2, roca: 2, roblem: 1, nogalm: 1 }; // 2 = gris que se tiñe
const RUG = { roble: [1, 0], nogal: [.8, 0], porcelanato: [1, 0], yeso: [1, 0], piedra: [1, 0], tela: [1, 0], cuero: [1, 0], alfombra: [1, 0], fieltro: [1, 0], roca: [1, 0], roblem: [1, 0], nogalm: [.8, 0] };
const LUZ = `#if defined( RE_IndirectDiffuse )
#ifdef USE_LIGHTMAP
vec3 lmL = texture2D(lightMap, vLightMapUv).rgb; lmL *= lmL; lmL /= 1. + max(lmL.r, max(lmL.g, lmL.b)) * 7. * uNub; vec3 lightMapIrradiance = lmL * lightMapIntensity * uDia; irradiance += lightMapIrradiance; float ocE = clamp(dot(lmL, vec3(.3333)) * uOcE, .0, 1.);
#else
float ocE = 1.;
#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
{ vec3 rE = normalize(mix(reflect(-geometryViewDir, geometryNormal), geometryNormal, material.roughness * material.roughness)); rE = inverseTransformDirection(rE, viewMatrix);
// el reflejo se proyecta en las paredes reales de la sala: así las lámparas y ventanas caen en su sitio
vec3 iR = 1. / rE, tA = (uB1 - pMun) * iR, tB = (uB0 - pMun) * iR, tM = max(tA, tB); float tC = max(min(min(tM.x, tM.y), tM.z), .0); vec3 rC = pMun + rE * tC - uBC;
vec3 refE = textureCubeUV(envMap, rC, material.roughness).rgb * envMapIntensity * uDia * ocE;
#ifdef SUELO_ESPEJO
if (uEsp > .0 && pMun.y < .03 && nMun.y > .5) { vec4 pe = uMEsp * vec4(pMun.x, .0, pMun.z, 1.); vec2 ue = pe.xy / pe.w + (nMun.xz * .10 + (hV3 - .5) * .012 * material.roughness); float lo = clamp(material.roughness * 7., .0, 5.); vec3 es = textureLod(tEsp, ue, lo).rgb * .5 + textureLod(tEsp, ue + vec2(.004, -.003) * lo, lo).rgb * .5; refE = mix(refE, es, uEsp * (1. - smoothstep(.35, .85, material.roughness))); }
#endif
if (refE.x >= 0. && refE.x < 60.) radiance += refE; }
#endif`;
const RUIDO = `
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
`;
// las luces en tiempo real solo dejan sombra sobre lo fijo: su luz ya está horneada
const DIR = (() => { let c = THREE.ShaderChunk.lights_fragment_begin; const k = 'getDirectionalLightInfo( directionalLight, directLight );', i = c.indexOf(k); let a = c.slice(0, i) + k + ' directLight.color = vec3(1.); float caeS = max(dot(geometryNormal, directLight.direction), 0.);', b = c.slice(i + k.length); b = b.replace('RE_Direct(', 'sombraV = min(sombraV, mix(1., directLight.color.x, smoothstep(.02, .45, caeS))); directLight.color = vec3(0.); RE_Direct('); return 'float sombraV = 1.;\n' + a + b; })();
export const LLU = { l: { value: 0 }, t: { value: 0 } };
export const COMUN = { uDia: { value: 1 }, uNub: { value: 0 }, tEsp: { value: null }, uMEsp: { value: new THREE.Matrix4() }, uEsp: { value: 0 } };
// nM lleva la rugosidad en el canal azul y la normal en rojo/verde (la z se reconstruye)
function parche(m, { liso, nM, S, suelo } = {}) {
  m.onBeforeCompile = s => {
    s.uniforms.uOcE = { value: 9 }; const cj = S.caja; Object.assign(s.uniforms, COMUN, { uB0: { value: new THREE.Vector3(cj[0], 0, cj[2]) }, uB1: { value: new THREE.Vector3(cj[1], 3.25, cj[3]) }, uBC: { value: S.ojo } }); if (nM) s.uniforms.uNM = { value: nM };
    s.fragmentShader = (suelo ? '#define SUELO_ESPEJO\nuniform sampler2D tEsp;uniform mat4 uMEsp;uniform float uEsp;\n' : '') + 'uniform float uOcE,uDia,uNub;uniform vec3 uB0,uB1,uBC;\n' + RUIDO + (nM ? 'uniform sampler2D uNM;\n' : '') + (liso ? 'varying vec2 vRM;\n' : '') + s.fragmentShader.replace('#include <lights_fragment_begin>', DIR).replace('#include <lights_fragment_maps>', LUZ).replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= mix(vec3(.34,.36,.42), vec3(1.), sombraV); reflectedLight.indirectSpecular *= mix(.6, 1., sombraV);').replace('#include <map_fragment>', '#include <map_fragment>\nvec3 pMun = cameraPosition + inverseTransformDirection(-vViewPosition, viewMatrix) * length(vViewPosition), nMun = inverseTransformDirection(normalize(vNormal), viewMatrix); vec2 pV = abs(nMun.y) > .6 ? pMun.xz : abs(nMun.x) > .6 ? pMun.zy + 7. : pMun.xy + 3.; float hV1 = n2(pV * .55) * .6 + n2(pV * 1.9) * .4, hV2 = n2(pV * 6.3 + 4.) * .55 + n2(pV * 17.) * .45, hV3 = h2(floor(pV * 900.));');
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= .93 + .11 * hV1 + .05 * hV2 - (pMun.y < .03 ? .05 * smoothstep(.62, .9, hV2) : 0.);');
    if (liso) { s.vertexShader = 'attribute vec2 aRM;varying vec2 vRM;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRM=aRM;'); s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vRM.x*(.86+.34*hV2),.04,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vRM.y;'); }
    if (nM) s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'vec3 nmT=texture2D(uNM,vMapUv).xyz;float roughnessFactor=clamp(roughness*nmT.z*(.78+.30*hV1+.26*smoothstep(.45,.85,hV2)),.05,1.);')
      .replace('#include <normal_fragment_maps>', `vec2 nd=(nmT.xy*2.-1.);{float ceF=smoothstep(3.2,.6,length(vViewPosition));if(ceF>.0){vec3 m1=texture2D(uNM,vMapUv*5.3+.17).xyz,m2=texture2D(uNM,vMapUv.yx*17.1+.41).xyz;nd+=((m1.xy*2.-1.)*.38+(m2.xy*2.-1.)*.26)*ceF;}}vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);vec2 s0=dFdx(vMapUv),s1=dFdy(vMapUv);vec3 Nn=normal,c0=cross(q1,Nn),c1=cross(Nn,q0),Tt=c0*s0.x+c1*s1.x,Bb=c0*s0.y+c1*s1.y;float dt=max(dot(Tt,Tt),dot(Bb,Bb));float sc=dt==0.?0.:inversesqrt(dt)*faceDirection;normal=normalize(Tt*nd.x*sc+Bb*nd.y*sc+Nn*sqrt(max(0.,1.-dot(nd,nd))));`);
  };
  m.customProgramCacheKey = () => 'of2' + (liso ? 1 : 0) + (nM ? 1 : 0) + (suelo ? 1 : 0); return m;
}
function hojaTex() { const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d'), k = g.createLinearGradient(0, 0, 128, 0); k.addColorStop(0, '#2f5a22'); k.addColorStop(.48, '#477c31'); k.addColorStop(.5, '#a9c37a'); k.addColorStop(.52, '#416f2c'); k.addColorStop(1, '#2a5220'); g.fillStyle = k; g.fillRect(0, 0, 128, 256); g.lineWidth = 1.4; for (let i = -4; i < 18; i++) for (const s of [-1, 1]) { g.strokeStyle = 'rgba(160,190,110,.35)'; g.beginPath(); g.moveTo(64, i * 16); g.quadraticCurveTo(64 + s * 30, i * 16 + 10, 64 + s * 64, i * 16 + 40); g.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function vinilo() { const c = document.createElement('canvas'); c.width = 8; c.height = 64; const g = c.getContext('2d'); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(0, 0, 8, 10); g.fillRect(0, 22, 8, 20); g.fillRect(0, 54, 8, 10); return new THREE.CanvasTexture(c); }
export async function cargarOficina(escena, renderer, { avance = () => {}, movil = false } = {}) {
  const gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), [J, G] = await Promise.all([fetch(R + 'oficina/oficina.json').then(r => r.json()), gl.loadAsync(R + 'oficina/oficina.glb', e => avance(e.loaded / 9059988))]);
  const salas = {}, vidrio = new THREE.MeshStandardMaterial({ color: 0x9fb4b0, transparent: true, opacity: .10, roughness: .03, metalness: 0, side: 2, depthWrite: false, envMapIntensity: 1.6 }), vin = new THREE.MeshBasicMaterial({ map: vinilo(), transparent: true, opacity: .35, side: 2, depthWrite: false }), emi = new THREE.MeshBasicMaterial({ vertexColors: true, side: 2, toneMapped: true }), hoja = hojaTex();
  vidrio.onBeforeCompile = s => { Object.assign(s.uniforms, { uLl: LLU.l, uT: LLU.t }); s.vertexShader = 'varying vec3 pV;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\npV=(modelMatrix*vec4(transformed,1.)).xyz;'); s.fragmentShader = `varying vec3 pV;uniform float uLl,uT;float hG(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 gota(vec2 u,float e,float v){u*=e;vec2 c=vec2(1.,.45);u.y*=c.y;float co=floor(u.x);u.y+=uT*v*(.5+hG(vec2(co,3.))*.9)+hG(vec2(co,7.))*9.;vec2 i=floor(u),f=fract(u)-.5;float r=hG(i+e);if(r<.42)return vec3(0.);vec2 o=vec2(hG(i+1.7)-.5,sin(uT*(.6+r)+r*30.)*.22)*.55;vec2 d=(f-o)/c;d.x+=sin(u.y*8.+r*9.)*.03;float R=.10+.13*r,m=smoothstep(R,R*.72,length(d));float es=v>0.?smoothstep(.09,.0,abs(d.x))*step(0.,f.y-o.y)*.35*smoothstep(.5,.0,f.y-o.y):0.;return vec3(d/R*m,max(m,es));}
` + s.fragmentShader.replace('#include <opaque_fragment>', `if(uLl>.01&&(abs(pV.z)>13.8||abs(pV.x)>23.8)){vec2 u=abs(pV.z)>13.8?pV.xy:pV.zy;vec3 a=gota(u,7.,.32),b=gota(u+3.1,19.,0.),g=a+b*(1.-a.z);float lu=.18+.9*smoothstep(-.9,1.,-g.y)*(1.-.5*length(g.xy));outgoingLight=mix(outgoingLight,vec3(.80,.87,.95)*lu,g.z*uLl);diffuseColor.a=max(diffuseColor.a,g.z*uLl*(.42+.35*length(g.xy)));}\n#include <opaque_fragment>`); };
  for (const n of [...G.scene.children]) {
    const sala = n.name, grupos = {}, g = new THREE.Group(); g.name = sala; n.updateMatrix(); g.matrix.copy(n.matrix); g.matrixAutoUpdate = false; const prims = n.isMesh ? [n] : n.children;
    for (const p of prims) {
      const nm = p.material.name.replace(/\.\d{3}$/, ''), [b, c, r, m] = nm.split('#'), geo = p.geometry, N = geo.attributes.position.count; for (const u of ['uv', 'uv1']) { const q = geo.attributes[u]; if (!(q.array instanceof Float32Array) || q.isInterleavedBufferAttribute) { const a = new Float32Array(N * 2); for (let i = 0; i < N; i++) { a[i * 2] = q.getX(i); a[i * 2 + 1] = q.getY(i); } geo.setAttribute(u, new THREE.BufferAttribute(a, 2)); } } let k = b || 'liso'; col.set(c ? '#' + c : '#ffffff'); let f = 1; if (k === 'emi') f = 1.15; else if (CON_TEX[k] === 2) f = 2; else if (k === 'yeso' && c) f = 1.45; else if (k === 'piedra' && c) f = 1.6; else if (k === 'porcelanato' && c) f = 1.1;
      if (k !== 'vidrio' && k !== 'vinilo' && !k.startsWith('pantalla') && !k.startsWith('cuadro') && k !== 'placa') { const a = new Uint8Array(N * 4); const q = [col.r * f, col.g * f, col.b * f].map(v => Math.min(255, Math.round(v / 2 * 255))); for (let i = 0; i < N; i++) a.set([...q, 255], i * 4); geo.setAttribute('color', new THREE.BufferAttribute(a, 4, true)); }
      if (k === 'liso') { const a = new Uint8Array(N * 2); for (let i = 0; i < N; i++) { a[i * 2] = +r * 255; a[i * 2 + 1] = +m * 255; } geo.setAttribute('aRM', new THREE.BufferAttribute(a, 2, true)); }
      (grupos[k] ??= []).push(geo);
    }
    const lm = TL.load(`${R}oficina/luz_${sala}.webp`); lm.flipY = false; lm.channel = 1; lm.anisotropy = 4; const S = salas[sala] = { g, mats: [], pantallas: {}, ...J.pts[sala], ojo: new THREE.Vector3() }, luz = { lightMap: lm, lightMapIntensity: J.rango * Math.PI };
    for (const k in grupos) {
      const geo = grupos[k].length > 1 ? mergeGeometries(grupos[k]) : grupos[k][0]; let m;
      if (k === 'vidrio') m = vidrio; else if (k === 'vinilo') m = vin; else if (k === 'emi') { m = emi; }
      else if (k.startsWith('pantalla_') || k === 'placa') { m = new THREE.MeshBasicMaterial({ color: 0xffffff }); S.pantallas[k.replace('pantalla_', '')] = m; }
      else if (k.startsWith('cuadro')) { const t = tex(R + `texturas/${k}.webp`, true, false); m = parche(new THREE.MeshStandardMaterial({ map: t, roughness: .8, ...luz }), { S }); }
      else if (k === 'hoja') m = parche(new THREE.MeshStandardMaterial({ map: hoja, side: 2, roughness: .5, ...luz }), { S });
      else if (k === 'liso') m = parche(new THREE.MeshStandardMaterial({ vertexColors: true, color: new THREE.Color(2, 2, 2), ...luz }), { liso: 1, S });
      else m = parche(new THREE.MeshStandardMaterial({ map: tex(R + `texturas/${movil ? '' : 'alta/'}${k}_c.webp`), vertexColors: true, color: new THREE.Color(2, 2, 2), roughness: RUG[k][0], normalScale: new THREE.Vector2(1, 1), ...luz }), { nM: tex(R + `texturas/${movil ? '' : 'alta/'}${k}_n.webp`, false), S, suelo: ['porcelanato', 'roble', 'nogal'].includes(k) });
      const q = new THREE.Mesh(geo, m); q.name = k; q.matrixAutoUpdate = false; if (k === 'vidrio') q.renderOrder = 5; if (k === 'vinilo') q.renderOrder = 6; if (m.isMeshStandardMaterial) { S.mats.push(m); q.receiveShadow = true; } g.add(q);
    }
    escena.add(g); g.updateMatrixWorld(true);
  }
  const O = { salas, col: J.col, alto: J.alto, vidrio };
  // un reflejo por sala, tomado a la altura de la vista
  O.reflejos = (nombres = Object.keys(salas)) => { const pm = new THREE.PMREMGenerator(renderer), rt = new THREE.WebGLCubeRenderTarget(movil ? 256 : 512, { type: THREE.HalfFloatType }), cc = new THREE.CubeCamera(.1, 200, rt), tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping;
    // segunda pasada: quita valores infinitos o inválidos que dejarían en negro a las personas
    rt.texture.minFilter = rt.texture.magFilter = THREE.NearestFilter; rt.texture.generateMipmaps = false; const r2 = new THREE.WebGLCubeRenderTarget(movil ? 256 : 512, { type: THREE.HalfFloatType }), c2 = new THREE.CubeCamera(.1, 10, r2), limpia = new THREE.Scene(); limpia.add(new THREE.Mesh(new THREE.BoxGeometry(4, 4, 4), new THREE.ShaderMaterial({ side: 1, toneMapped: false, uniforms: { c: { value: rt.texture } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;uniform samplerCube c;void main(){vec3 k=textureCube(c,normalize(d)).rgb;for(int i=0;i<3;i++)if(!(k[i]>=0.))k[i]=.3;gl_FragColor=vec4(min(k,vec3(40.)),1.);}' })));
    for (const n of nombres) { const S = salas[n], c = S.caja; cc.position.set((c[0] + c[1]) / 2 + (n === 'mio' ? 1 : 0), 1.7, (c[2] + c[3]) / 2); S.ojo.copy(cc.position); cc.update(renderer, escena); c2.update(renderer, limpia); S.env?.dispose(); S.rt = pm.fromCubemap(r2.texture); S.env = S.rt.texture; } for (const n of nombres) { const S = salas[n]; for (const m of S.mats) { m.envMap = S.env; m.envMapIntensity = 1; m.needsUpdate = true; } } vidrio.envMap = salas.pasillo.env; vidrio.needsUpdate = true; renderer.toneMapping = tm; rt.dispose(); r2.dispose(); pm.dispose(); };
  O.salaDe = (x, z) => { for (const n in salas) { const c = salas[n].caja; if (x >= c[0] && x <= c[1] && z >= c[2] && z <= c[3]) return n; } return 'fuera'; };
  // altura real del piso: se dibuja la geometría que mira hacia arriba (alfombras, hogar, camas) en una cuadrícula de 4 cm
  { const nx = 1200, nz = 700, H = new Float32Array(nx * nz), v = [0, 1, 2].map(() => new THREE.Vector3()); escena.updateMatrixWorld(true);
    escena.traverse(o => { if (!o.isMesh || !salas[o.parent?.name]) return; const p = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : p.count; for (let t = 0; t < n; t += 3) { let mx = -1; for (let j = 0; j < 3; j++) { v[j].fromBufferAttribute(p, I ? I.getX(t + j) : t + j).applyMatrix4(o.matrixWorld); mx = Math.max(mx, v[j].y); } if (mx < .004 || mx > .17) continue; const [a, b, c] = v, d = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z); if (Math.abs(d) < 1e-7) continue;
      const x0 = Math.max(0, Math.ceil((Math.min(a.x, b.x, c.x) + 24) * 25 - .5)), x1 = Math.min(nx - 1, (Math.max(a.x, b.x, c.x) + 24) * 25 - .5), z0 = Math.max(0, Math.ceil((Math.min(a.z, b.z, c.z) + 14) * 25 - .5)), z1 = Math.min(nz - 1, (Math.max(a.z, b.z, c.z) + 14) * 25 - .5); for (let k = z0; k <= z1; k++) for (let i = x0; i <= x1; i++) { const x = (i + .5) / 25 - 24, z = (k + .5) / 25 - 14, w1 = ((x - a.x) * (c.z - a.z) - (c.x - a.x) * (z - a.z)) / d, w2 = ((b.x - a.x) * (z - a.z) - (x - a.x) * (b.z - a.z)) / d; if (w1 < 0 || w2 < 0 || w1 + w2 > 1) continue; const y = a.y + (b.y - a.y) * w1 + (c.y - a.y) * w2, q = k * nx + i; if (y > H[q]) H[q] = y; } } });
    O.piso = (x, z) => { const i = Math.floor((x + 24) * 25), k = Math.floor((z + 14) * 25); return i < 0 || k < 0 || i >= nx || k >= nz ? 0 : H[k * nx + i]; }; O.alfombra = (x, z) => { const h = O.piso(x, z); return h < .035 ? h : 0; }; }
  // círculo contra cajas: devuelve la posición corregida
  O.choca = (p, r = .27, y = .3) => { for (let it = 0; it < 3; it++) for (const c of J.col) { if (c[4] < y || c[5] > y + 1.4) continue; const x = Math.max(c[0], Math.min(c[1], p.x)), z = Math.max(c[2], Math.min(c[3], p.z)), dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d < r) { if (d > 1e-5) { p.x = x + dx / d * r; p.z = z + dz / d * r; } else { const a = p.x - c[0], b = c[1] - p.x, e = p.z - c[2], f = c[3] - p.z, m = Math.min(a, b, e, f); if (m === a) p.x = c[0] - r; else if (m === b) p.x = c[1] + r; else if (m === e) p.z = c[2] - r; else p.z = c[3] + r; } } } return p; };
  return O;
}
