// Imagen: tono de cámara fotográfica, oclusión de contacto, brillo de luces, grano y espejo del suelo. Tres niveles según el equipo.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { N8AOPass } from './lib/n8ao.js';
import { COMUN } from './oficina.js';
import { CL } from './clima.js';
// AgX con más contraste y color, igual en los dos caminos (con y sin posproceso)
export const TONO = `vec3 CustomToneMapping( vec3 color ) { vec3 c = AgXToneMapping( color ); float l = dot( c, vec3( .2126, .7152, .0722 ) ); c = max( vec3( 0. ), mix( vec3( l ), c, 1.13 ) ); vec3 g = pow( c, vec3( .4545 ) ); g = mix( g, g * g * ( 3. - 2. * g ), .30 ); g = g * 1.035 - .012; return pow( clamp( g, 0., 1. ), vec3( 2.2 ) ); }`;
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', TONO);
export class Imagen {
  constructor(R, E, cam, { movil, nivel }) {
    Object.assign(this, { R, E, cam }); this.nivel = nivel ?? (movil ? 0 : 2); R.toneMapping = THREE.CustomToneMapping; this.exp = 1.55; this.t = 0; this.expo = 1;
    if (this.nivel > 0) {
      const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }); const C = this.C = new EffectComposer(R, rt); this.ao = new N8AOPass(E, cam, 4, 4); Object.assign(this.ao.configuration, { aoRadius: .55, distanceFalloff: .6, intensity: 2.6, halfRes: true, depthAwareUpsampling: true, gammaCorrection: false, transparencyAware: false, screenSpaceRadius: false }); this.ao.configuration.color = new THREE.Color(.05, .035, .03); this.ao.setQualityMode('Medium'); this.ao.beautyRenderTarget.samples = 4; C.addPass(this.ao);
      this.bl = new UnrealBloomPass(new THREE.Vector2(4, 4), .16, .7, 1.6); C.addPass(this.bl);
      this.fin = new ShaderPass(new THREE.ShaderMaterial({ toneMapped: false, uniforms: { tDiffuse: { value: null }, t: { value: 0 }, ex: { value: 1.5 }, px: { value: new THREE.Vector2() }, tD: { value: this.ao.beautyRenderTarget.depthTexture }, iPV: { value: new THREE.Matrix4() }, oj: { value: cam.position }, sol: CL.sol }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `#define saturateT(a) clamp(a,0.,1.)\nuniform sampler2D tDiffuse;uniform float t,ex;uniform vec2 px;uniform sampler2D tD;uniform mat4 iPV;uniform vec3 oj;uniform float sol;varying vec2 v;\n${THREE.ShaderChunk.tonemapping_pars_fragment.replace('uniform float toneMappingExposure;', 'float toneMappingExposure=1.;').replace(/#ifndef saturate[\s\S]*?#endif/, '#ifndef saturate\n#define saturate(a) clamp(a,0.,1.)\n#endif')}\nfloat h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
// aire iluminado por el sol que entra por las ventanas del sur: se recorre el rayo de vista dentro de cada sala
vec3 aire(vec2 u){float z=texture2D(tD,u).x;vec4 q=iPV*vec4(vec3(u,z)*2.-1.,1.);vec3 p=q.xyz/q.w,d=p-oj;float L=min(length(d),18.);d=normalize(d);float a=d.z>0.?(2.1-oj.z)/d.z:(oj.z<2.1?99.:0.),b=d.z>0.?L:min(L,(2.1-oj.z)/min(d.z,-1e-4));a=max(a,0.);if(oj.z>2.1&&d.z>0.)a=0.;if(b<=a||sol<.02)return vec3(0.);vec3 S=normalize(vec3(.38,.52,.78));float s=0.,h0=h(gl_FragCoord.xy+fract(t)*vec2(37.,17.)),st=(b-a)/12.;for(int i=0;i<12;i++){vec3 m=oj+d*(a+st*(float(i)+h0));if(m.z>13.9)break;vec2 w=m.xy+S.xy*(14.-m.z)/S.z;float e=abs(fract((w.x+24.)*.5)-.5)*2.;float muro=1.;for(int j=0;j<1;j++){float xs=w.x;float c0=m.x<-12.?-24.:m.x<2.?-12.:m.x<12.?2.:12.,c1=m.x<-12.?-12.:m.x<2.?2.:m.x<12.?12.:24.;muro=step(c0,xs)*step(xs,c1);}s+=smoothstep(.44,.58,w.y)*smoothstep(2.76,2.62,w.y)*smoothstep(1.,.93,e)*muro;}return vec3(1.,.86,.66)*s*st*(.011+.05*pow(max(dot(d,S),0.),5.))*sol;}
void main(){vec2 d=v-.5;float r=dot(d,d);vec2 ca=d*r*.0035;vec3 c=vec3(texture2D(tDiffuse,v-ca).r,texture2D(tDiffuse,v).g,texture2D(tDiffuse,v+ca).b);vec3 s=(texture2D(tDiffuse,v+vec2(px.x,0.)).rgb+texture2D(tDiffuse,v-vec2(px.x,0.)).rgb+texture2D(tDiffuse,v+vec2(0.,px.y)).rgb+texture2D(tDiffuse,v-vec2(0.,px.y)).rgb)*.25;c=max(vec3(0.),c+clamp((c-s)*.28,-.06,.06));c+=aire(v);c*=1.-r*.42;c=CustomToneMapping(c*ex);c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(.41666))-.055,step(.0031308,c));float g=h(gl_FragCoord.xy+fract(t)*vec2(91.7,53.1))-.5;c+=g*(.020-.012*dot(c,vec3(.33)));gl_FragColor=vec4(c,1.);}` })); C.addPass(this.fin);
    }
    if (this.nivel > 1) { this.es = new Reflector(new THREE.PlaneGeometry(60, 40), { textureWidth: 4, textureHeight: 4, clipBias: .003, multisample: 0 }); const t = this.es.getRenderTarget().texture; t.type = THREE.HalfFloatType; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; this.es.rotation.x = -Math.PI / 2; this.es.updateMatrixWorld(); this.neg = new THREE.DataTexture(new Uint8Array(4), 1, 1); this.neg.needsUpdate = true; COMUN.tEsp.value = this.neg; }
  }
  talla(w, h, pr) { this.w = w; this.h = h; this.pr = pr; if (this.C) { this.C.setPixelRatio(pr); this.C.setSize(w, h); this.fin.uniforms.px.value.set(1 / (w * pr), 1 / (h * pr)); } if (this.es) this.es.getRenderTarget().setSize(Math.max(4, w * pr * .7 | 0), Math.max(4, h * pr * .7 | 0)); }
  baja() { if (this.nivel === 2) { this.nivel = 1; this.es?.dispose(); this.es = null; COMUN.uEsp.value = 0; COMUN.tEsp.value = this.neg; return true; } if (this.nivel === 1) { this.nivel = 0; this.C = null; return true; } return false; }
  pinta(dt = .016, meta = 1) {
    this.t += dt; this.expo += (meta - this.expo) * (1 - Math.exp(-1.6 * dt)); const ex = this.exp * this.expo, R = this.R;
    if (this.es) { COMUN.uEsp.value = 0; COMUN.tEsp.value = this.neg; const a = R.shadowMap.needsUpdate; this.es.camera = this.cam; this.es.onBeforeRender(R, this.E, this.cam); COMUN.tEsp.value = this.es.getRenderTarget().texture; COMUN.uMEsp.value.copy(this.es.material.uniforms.textureMatrix.value).multiply(this.inv ||= this.es.matrixWorld.clone().invert()); COMUN.uEsp.value = .92; }
    if (this.C) { this.fin.uniforms.t.value = this.t; this.fin.uniforms.iPV.value.multiplyMatrices(this.cam.matrixWorld, this.cam.projectionMatrixInverse); this.fin.uniforms.tD.value = this.ao.beautyRenderTarget.depthTexture; this.fin.uniforms.ex.value = ex; this.C.render(dt); } else { R.toneMappingExposure = ex; R.render(this.E, this.cam); }
  }
}
