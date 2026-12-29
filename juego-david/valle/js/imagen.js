// Imagen final: escena HDR con MSAA, oclusión (N8AO), desenfoque de lente, resplandor, rayos de sol, revelado y resolución dinámica.
import * as T from 'three'; import { N8AOPass } from 'n8ao'; import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'; import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
export const NOMBRES = ['BAJO', 'MEDIO', 'ALTO', 'ULTRA CINEMATOGRÁFICO'];
const NIV = [{ px: 1, min: 0.5, ms: 2, ao: 0, bloom: 0, rayos: 0, lente: 0 }, { px: 1.25, min: 0.55, ms: 4, ao: 1, bloom: 1, rayos: 0, lente: 0 }, { px: 1.75, min: 0.6, ms: 4, ao: 2, bloom: 1, rayos: 1, lente: 22 }, { px: 2, min: 0.5, ms: 4, ao: 3, bloom: 1, rayos: 1, lente: 44 },
  { px: 2, min: 0.5, ms: 2, ao: 1, bloom: 1, rayos: 1, lente: 18, meta: 40, ini: 0.8 }]; // 4: cinematográfico para celular;
const V = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const mat = (u, f, d = {}) => new T.ShaderMaterial({ uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), vertexShader: V, fragmentShader: 'varying vec2 vUv;\n' + f, defines: d, depthTest: false, depthWrite: false, toneMapped: false });
const PROF = 'uniform sampler2D tProf; uniform vec2 uClip; float met(vec2 u){ float z=texture2D(tProf,u).x; return uClip.x*uClip.y/(uClip.y-z*(uClip.y-uClip.x)); }\n';

export class Imagen {
  constructor(renderer, scene, camera, nivel) {
    Object.assign(this, { renderer, scene, camera }); renderer.toneMapping = T.NoToneMapping; this.escala = 1; this.auto = true; this.meta = 60; this.med = 16; this.espera = 60; this.exp = 1; this.expS = 1; this.foco = { d: 4, f: 0 }; this.focoS = { d: 4, f: 0 }; this.tinte = 0; this.negro = 0; this.sol = new T.Vector3(0, 1, 0); this.quad = new FullScreenQuad();
    this.mLente = mat({ tC: null, tProf: null, uClip: new T.Vector2(), uPx: new T.Vector2(), uD: 4, uF: 0 }, PROF + `uniform sampler2D tC; uniform vec2 uPx; uniform float uD,uF;
      float coc(float z){ return clamp((1.-uD/z)*uF, -uF*.8, uF); }
      void main(){ float z0=met(vUv), c0=coc(z0); vec3 a=min(texture2D(tC,vUv).rgb,vec3(12.)); float w=1.; float an=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283; float R=max(abs(c0),uF*.55);
       for(int i=1;i<MUES;i++){ float r=sqrt(float(i)/float(MUES)); an+=2.39996; vec2 o=vec2(cos(an),sin(an))*r*R; vec2 u=vUv+o*uPx; float z=met(u), c=coc(z); float k=(z<z0? abs(c): min(abs(c),abs(c0)+.0)); float m=smoothstep(r*R-1.,r*R+1.,k); a+=min(texture2D(tC,u).rgb,vec3(12.))*m; w+=m; }
       gl_FragColor=vec4(a/w,1.); }`, { MUES: 32 });
    this.mMasc = mat({ tC: null, tProf: null, uClip: new T.Vector2(), uSol: new T.Vector3(), uAsp: 1 }, PROF + `uniform sampler2D tC; uniform vec3 uSol; uniform float uAsp; void main(){ float c=smoothstep(uClip.y*.35,uClip.y*.8,met(vUv)); vec2 d=(vUv-uSol.xy)*vec2(uAsp,1.); gl_FragColor=vec4(min(texture2D(tC,vUv).rgb,vec3(3.))*c*exp(-dot(d,d)*4.),1.); }`);
    this.mRad = mat({ tC: null, uSol: new T.Vector3(), uL: 1 }, `uniform sampler2D tC; uniform vec3 uSol; uniform float uL; void main(){ vec2 s=(uSol.xy-vUv)*uL/12.; vec2 u=vUv+s*fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.2)))*43758.5); vec3 a=vec3(0.); float k=1.,w=0.; for(int i=0;i<12;i++){ a+=texture2D(tC,clamp(u,0.,1.)).rgb*k; w+=k; k*=.93; u+=s; } gl_FragColor=vec4(a/w,1.); }`);
    this.mFin = mat({ tC: null, tR: null, uR: 0, uExp: 1, uT: 0, uPx: new T.Vector2(), uAf: 0.25, uNegro: 0, uTinte: 0, uGrano: 0.022, uVin: 0.3 }, `uniform sampler2D tC,tR; uniform float uR,uExp,uT,uAf,uNegro,uTinte,uGrano,uVin; uniform vec2 uPx;
      vec3 rrt(vec3 v){ vec3 a=v*(v+.0245786)-.000090537; vec3 b=v*(.983729*v+.4329510)+.238081; return a/b; }
      vec3 aces(vec3 c){ const mat3 A=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777); const mat3 B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); return clamp(B*rrt(A*(c*uExp/.6)),0.,1.); }
      vec3 lee(vec2 u){ return aces(texture2D(tC,u).rgb + texture2D(tR,u).rgb*uR); }
      void main(){ vec2 q=vUv-.5; vec3 c=lee(vUv);
       if(uAf>0.){ vec3 a=lee(vUv+vec2(uPx.x,0.)),b=lee(vUv-vec2(uPx.x,0.)),d=lee(vUv+vec2(0.,uPx.y)),e=lee(vUv-vec2(0.,uPx.y)); vec3 mi=min(c,min(min(a,b),min(d,e))),ma=max(c,max(max(a,b),max(d,e))); c=clamp(c+(c*4.-a-b-d-e)*uAf*.35,mi,ma); }
       float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(c,mix(vec3(.93,.98,1.04),vec3(1.05,1.0,.93),smoothstep(.1,.7,l))*c,.8); c=mix(vec3(l),c,1.06-uTinte*.55); c=mix(c,c*c*(3.-2.*c),.18);
       c*=1.-uVin*smoothstep(.12,.62,dot(q,q)*1.35); c=mix(c,vec3(0.),uNegro);
       vec3 s=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c)); float g=fract(sin(dot(gl_FragCoord.xy+fract(uT)*91.7,vec2(12.9898,78.233)))*43758.5453)-.5; s+=g*uGrano*(1.-l*.6); gl_FragColor=vec4(s,1.); }`);
    this.vacia = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.vacia.needsUpdate = true; this.nivel(nivel);
  }
  nivel(n) { this.n = n; this.N = NIV[n]; this.escala = this.N.ini || 1; this.meta = this.N.meta || 60; this.espera = 90; this.crea(); }
  crea() {
    const N = this.N, w = innerWidth, h = innerHeight, r = this.renderer, tope = Math.min(devicePixelRatio || 1, N.px); r.setPixelRatio(tope); r.setSize(w, h); const W = this.W = Math.max(2, Math.round(w * tope * this.escala)), H = this.H = Math.max(2, Math.round(h * tope * this.escala)); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    for (const k of ['rt', 'rt2', 'r1', 'r2']) { this[k]?.depthTexture?.dispose(); this[k]?.dispose(); this[k] = null; } const o = { type: T.HalfFloatType, magFilter: T.LinearFilter, minFilter: T.LinearFilter, depthBuffer: false };
    if (N.ao) {
      if (!this.ao || this.ao.nn !== this.n) { this.ao?.dispose?.(); this.ao = new N8AOPass(this.scene, this.camera, W, H); this.ao.nn = this.n; this.ao.beautyRenderTarget.samples = N.ms; const c = this.ao.configuration; c.aoRadius = 1.1; c.distanceFalloff = 0.7; c.intensity = 2.6; c.gammaCorrection = false; c.halfRes = N.ao < 3; c.aoSamples = [0, 8, 12, 20][N.ao]; c.denoiseSamples = [0, 4, 6, 8][N.ao]; c.denoiseRadius = 8; c.color = new T.Color(0.02, 0.012, 0.008); }
      this.ao.setSize(W, H); this.rt = new T.WebGLRenderTarget(W, H, o); this.prof = this.ao.beautyRenderTarget.depthTexture;
    } else { this.rt = new T.WebGLRenderTarget(W, H, { ...o, depthBuffer: true, samples: N.ms }); this.prof = null; }
    if (N.lente) { this.rt2 = new T.WebGLRenderTarget(W, H, o); if (this.mLente.defines.MUES !== N.lente) { this.mLente.defines.MUES = N.lente; this.mLente.needsUpdate = true; } } if (N.rayos) { this.r1 = new T.WebGLRenderTarget(W >> 2, H >> 2, o); this.r2 = new T.WebGLRenderTarget(W >> 2, H >> 2, o); }
    if (N.bloom) { this.bloom ??= new UnrealBloomPass(new T.Vector2(W, H), 0.16, 0.55, 1.5); this.bloom.setSize(W, H); }
  }
  pasa(m, a) { this.quad.material = m; this.renderer.setRenderTarget(a); this.quad.render(this.renderer); }
  pinta(dt, t) {
    const r = this.renderer, N = this.N, cam = this.camera, k = 1 - Math.exp(-dt * 5); this.expS += (this.exp - this.expS) * k; this.focoS.d += (this.foco.d - this.focoS.d) * k; this.focoS.f += (this.foco.f - this.focoS.f) * k; let a = this.rt;
    if (N.ao) this.ao.render(r, this.rt, null, dt); else { r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, cam); }
    const f = this.focoS.f * this.H / 900; if (N.lente && f > 0.4) { const u = this.mLente.uniforms; u.tC.value = a.texture; u.tProf.value = this.prof; u.uClip.value.set(cam.near, cam.far); u.uPx.value.set(1 / this.W, 1 / this.H); u.uD.value = this.focoS.d; u.uF.value = f; this.pasa(this.mLente, this.rt2); a = this.rt2; }
    let ray = 0; if (N.rayos) { const s = this._s ??= new T.Vector3(); s.copy(this.sol).multiplyScalar(500).add(cam.position); const z = this._z ??= new T.Vector3(); cam.getWorldDirection(z); const de = z.dot(this.sol); s.project(cam); if (de > 0.15) { ray = Math.min(1, (de - 0.15) * 1.6) * 0.15; let u = this.mMasc.uniforms; u.tC.value = a.texture; u.tProf.value = this.prof; u.uClip.value.set(cam.near, cam.far); u.uSol.value.set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5, 0); u.uAsp.value = cam.aspect; this.pasa(this.mMasc, this.r1); u = this.mRad.uniforms; u.uSol.value.set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5, 0); u.tC.value = this.r1.texture; u.uL.value = 0.35; this.pasa(this.mRad, this.r2); u.tC.value = this.r2.texture; u.uL.value = 0.9; this.pasa(this.mRad, this.r1); } }
    if (N.bloom) { const c = r.autoClear; this.bloom.render(r, null, a, dt, false); r.autoClear = c; }
    const u = this.mFin.uniforms; u.tC.value = a.texture; u.tR.value = ray ? this.r1.texture : this.vacia; u.uR.value = ray; u.uExp.value = this.expS; u.uT.value = t; u.uPx.value.set(1 / this.W, 1 / this.H); u.uAf.value = 0.3 + (1 - this.escala) * 0.6; u.uNegro.value = this.negro; u.uTinte.value = this.tinte; u.uGrano.value = this.n ? 0.022 : 0; this.pasa(this.mFin, null);
  }
  /** Resolución dinámica: baja o sube la escala interna según lo que tarda cada fotograma de verdad. */
  mide(ms) { if (!this.auto || ms > 400) return; this.med += (ms - this.med) * 0.05; if (--this.espera > 0) return; const obj = 1000 / this.meta, e = this.escala; if (this.med > obj * 1.18 && e > this.N.min) this.escala = Math.max(this.N.min, e - 0.1); else if (this.med < obj * 1.03 && e < 1) this.escala = Math.min(1, e + 0.05); if (this.escala !== e) { this.crea(); this.espera = 80; } else this.espera = 20; }
}
