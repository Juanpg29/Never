// Cielo, clima, agua, lluvia y vegetación interactiva.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, GLSL_CASAS, mat, lim, mez, acercar, semilla, suave } from './base.js';

export const SOL = new THREE.Vector3(-0.62, 0.36, 0.52).normalize();
const RUIDO = `float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float rn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*rn(p);p=p*2.03+7.1;a*=.5;}return s;}`;
const CIELO = `uniform vec3 uAlto,uBajo,uLuz,uSol;
vec3 cielo(vec3 d){ float y=max(d.y,0.); vec3 c=mix(uBajo,uAlto,pow(1.-exp(-y*3.2),.9)); float s=max(dot(d,uSol),0.); return c+uLuz*(.10*pow(s,6.)+.22*pow(s,60.)); }`;

// Espectro JONSWAP (viento 5,5 m/s) repartido en trenes de olas; las largas mueven la malla, las cortas solo la normal
const OLAS = (() => {
  const az = semilla(41), tabla = (n, l0, l1, abre, g) => Array.from({ length: n }, (_, i) => { const q = (i + 0.5) / n, l = l0 * (l1 / l0) ** q, k = (2 * Math.PI) / l, w = Math.sqrt(9.8 * k), wp = 1.75, sg = w < wp ? 0.07 : 0.09, S = (0.0081 * 96 / w ** 5) * Math.exp(-1.25 * (wp / w) ** 4) * 3.3 ** Math.exp(-((w - wp) ** 2) / (2 * (sg * wp) ** 2)), dw = w * Math.log(l0 / l1) / n / 2, a = Math.sqrt(2 * S * dw) * g, t = Math.PI / 2 + 0.1 + (az() - 0.5) * abre; return `vec4(${[Math.cos(t), Math.sin(t), k, a].map((v) => v.toFixed(5)).join()})`; });
  const L = tabla(7, 17, 2.6, 1.6, 1.25), C = tabla(6, 2.2, 0.34, 2.8, 2.1); return { largas: `const int NL=${L.length}; const vec4 OL[NL]=vec4[NL](${L.join()});`, cortas: `const int NC=${C.length}; const vec4 OC[NC]=vec4[NC](${C.join()});`, L };
})();

export class Ambiente {
  constructor(escena, renderer, mundo, calidad) {
    Object.assign(this, { escena, mundo, renderer });
    this.clima = { lluvia: 0, niebla: 0, noche: 0 }; this.meta = { lluvia: 0, niebla: 0, noche: 0 }; this.rayo = 0;
    this.UC = { uAlto: { value: new THREE.Color() }, uBajo: { value: new THREE.Color() }, uLuz: { value: new THREE.Color() }, uSol: { value: SOL }, uNubes: { value: 0.3 } };
    const g = new THREE.SphereGeometry(400, 32, 20);
    this.cielo = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...this.UC, uTiempo: U.uTiempo },
      vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: `varying vec3 vD; uniform float uTiempo,uNubes; ${CIELO} ${RUIDO}
        void main(){ vec3 d=normalize(vD); vec3 c=cielo(d); float s=max(dot(d,uSol),0.); c+=uLuz*smoothstep(.9993,.9997,s)*14.*(1.-uNubes);
        if(d.y>.01){ vec2 p=d.xz/(d.y+.12)*1.1+uTiempo*.006; float n=fb(p+fb(p*1.7)*.6), m=smoothstep(.62-.42*uNubes,.95-.3*uNubes,n), l=clamp(n-fb(p+uSol.xz*.22)+.5,0.,1.);
          vec3 nube=mix(uBajo*.62,uLuz*.34+uBajo*.75,l)*mix(1.,.6,uNubes); c=mix(c,nube,m*smoothstep(.01,.16,d.y)*.92); }
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }` }));
    this.cielo.frustumCulled = false; this.cielo.renderOrder = -1; escena.add(this.cielo);
    this.sol = new THREE.DirectionalLight(0xffffff, 3); this.sol.castShadow = true; const s = this.sol.shadow; s.mapSize.set(calidad.sombra, calidad.sombra); s.bias = -0.0004; s.normalBias = 0.045; s.radius = 1.9; Object.assign(s.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 110 }); escena.add(this.sol, this.sol.target);
    escena.fog = new THREE.FogExp2(0xffffff, 0.008);
    this.pmrem = new THREE.PMREMGenerator(renderer); this.escEnv = new THREE.Scene(); this.escEnv.add(new THREE.Mesh(g, this.cielo.material));
    const piso = new THREE.Mesh(new THREE.CircleGeometry(300, 24).rotateX(-Math.PI / 2).translate(0, -30, 0), new THREE.MeshBasicMaterial({ color: 0x4a4235, fog: false })); this.escEnv.add(piso); this.pisoEnv = piso; this.ultimo = -9;
    this.agua(); this.lluvia(calidad); this.pasto(calidad); this.plantas(); this.aplicar(true);
  }
  aplicar(forzar) {
    const c = this.clima, n = c.noche, g = lim(c.lluvia * 0.9 + c.niebla * 0.6), C = (o, a, b, d) => o.setHex(a).lerp(tmp.setHex(b), g).lerp(tmp.setHex(d), n), tmp = new THREE.Color();
    C(this.UC.uAlto.value, 0x2f6189, 0x59656b, 0x070d16); C(this.UC.uBajo.value, 0xe9b07c, 0x8b9293, 0x141d28); C(this.UC.uLuz.value, 0xffb469, 0x5d5e5c, 0x222f40);
    this.UC.uNubes.value = mez(0.28, 0.95, g); C(this.sol.color, 0xffc286, 0xc4ccd0, 0x7f9ac4); this.sol.intensity = mez(mez(3.6, 0.7, g), 0.32, n);
    this.escena.fog.color.copy(this.UC.uBajo.value); this.escena.fog.density = 0.006 + 0.016 * c.lluvia + 0.05 * c.niebla;
    U.uMojado.value = Math.max(U.uMojado.value, c.lluvia); if (c.lluvia < 0.1) U.uMojado.value = Math.max(0, U.uMojado.value - 0.0002); U.uViento.value = 0.35 + 0.9 * c.lluvia;
    const h = n * 3 + g * 2; if (forzar || Math.abs(h - this.ultimo) > 0.25) { this.ultimo = h; const v = this.env; this.pisoEnv.material.color.setHex(0x4a4235).multiplyScalar(1 - 0.85 * n); this.env = this.pmrem.fromScene(this.escEnv, 0, 1, 900); this.escena.environment = this.env.texture; v?.dispose(); }
  }
  agua() {
    const g = new THREE.PlaneGeometry(240, 130, 150, 90).rotateX(-Math.PI / 2).translate(0, 0, 80); this.ondas = Array.from({ length: 10 }, () => new THREE.Vector4(0, 0, -99, 0)); this.iOnda = 0;
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = (p.getZ(i) - 15) / 130; p.setZ(i, 15 + 130 * (0.35 * z + 0.65 * z ** 2.4)); const x = p.getX(i) / 120; p.setX(i, 120 * (0.45 * x + 0.55 * x ** 3)); }
    this.UA = { ...this.UC, uTiempo: U.uTiempo, uAltura: { value: this.mundo.mapaAltura }, uOndas: { value: this.ondas }, uFog: { value: this.escena.fog.color }, uDens: { value: 0 }, uFuerza: { value: 1 }, uCasas: U.uCasas, uTechos: U.uTechos, uDestello: { value: 0 } };
    this.mar = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, uniforms: this.UA,
      vertexShader: `uniform float uTiempo,uFuerza; uniform sampler2D uAltura; varying vec3 vP; varying vec3 vO; varying vec2 vN; varying float vF,vJ; ${OLAS.largas}
        void main(){ vec3 p=position; vO=p; float h=texture2D(uAltura,p.xz/128.+.5).r; if(abs(p.x)>63.||p.z>63.)h=-3.; float am=mix(.22,1.,clamp(-h/2.2,0.,1.))*uFuerza;
        // Olas de Gerstner: el agua gira en círculos, la cresta se afila y el plegado (jacobiano) marca dónde rompe
        vec2 n=vec2(0.), dx=vec2(0.); float y=0., j=1.; for(int i=0;i<NL;i++){ vec4 o=OL[i]; vec2 d=o.xy; float k=o.z,a=o.w*am,f=k*dot(d,p.xz)+uTiempo*sqrt(9.8*k*tanh(k*3.)),se=sin(f),co=cos(f); y+=a*se; dx-=d*a*co*.95; n+=d*k*a*co; j-=k*a*se*.95; }
        p.y+=y+.05*sin(uTiempo*.6); p.xz-=dx*vec2(1.); vF=y; vJ=j; vN=n/max(j,.35); vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `uniform float uTiempo,uDens,uFuerza,uDestello; uniform sampler2D uAltura; uniform vec4 uOndas[10]; uniform vec3 uFog; varying vec3 vP; varying vec3 vO; varying vec2 vN; varying float vF,vJ; ${CIELO} ${RUIDO} ${OLAS.cortas}
        vec2 gr(vec2 p){ float e=.06,a=rn(p); return vec2(rn(p+vec2(e,0))-a,rn(p+vec2(0,e))-a)/e; }
        void main(){ vec3 v=normalize(cameraPosition-vP); float dist=length(cameraPosition-vP); float cerca=1./(1.+dist*.05);
        float alto_=mix(.35,1.,clamp((vP.y-texture2D(uAltura,vP.xz/128.+.5).r)/1.2,0.,1.)); vec2 n=vN; for(int i=0;i<NC;i++){ vec4 o=OC[i]; float k=o.z; n+=o.xy*k*o.w*alto_*cos(k*dot(o.xy,vO.xz)+uTiempo*sqrt(9.8*k))*smoothstep(70./k,14./k,dist*.22); } n+=cerca*(gr(vP.xz*1.9+uTiempo*vec2(.5,.8))*.11+gr(vP.xz*4.7-uTiempo*vec2(.7,.4))*.07)*mix(1.,1.7,uFuerza-1.);
        float esp=0.; for(int i=0;i<10;i++){ vec4 o=uOndas[i]; float t=uTiempo-o.z; if(t<0.||t>3.)continue; vec2 d=vP.xz-o.xy; float r=length(d)+.001,a=o.w*exp(-t*1.4)*exp(-abs(r-t*1.3)*4.5); n+=d/r*cos((r-t*1.3)*16.)*a*.5; esp+=a*smoothstep(.75,1.,cos((r-t*1.3)*16.))*.5; }
        vec3 N=normalize(vec3(-n.x,1.,-n.y)); float h=texture2D(uAltura,vP.xz/128.+.5).r; if(abs(vP.x)>63.||vP.z>63.)h=-3.;
        float prof=max(vP.y-h,0.), F=.02+.98*pow(1.-max(dot(N,v),0.),5.); vec3 R=reflect(-v,N); R.y=abs(R.y);
        float lum=dot(uBajo,vec3(.33)); vec3 agua=mix(vec3(.16,.36,.33),vec3(.012,.07,.085),1.-exp(-prof*.75))*(lum*1.5+.05)+uLuz*.05*max(vF,0.); // luz que atraviesa la cresta fina a contraluz
        float tras=pow(max(dot(-v,normalize(uSol+N*.25)),0.),3.)*smoothstep(.02,.32,vF); agua+=uLuz*vec3(.07,.42,.34)*tras*.55;
        vec3 c=mix(agua,cielo(R),F); c+=uLuz*pow(max(dot(R,uSol),0.),420.)*9.+uLuz*pow(max(dot(R,uSol),0.),60.)*.35;
        float orilla=smoothstep(.42,.02,prof+.12*sin(uTiempo*.8+vP.x*.35)+.18*(rn(vP.xz*2.2+uTiempo*.25)-.5)), es=orilla*smoothstep(.32,.62,fb(vP.xz*3.1+vec2(0.,uTiempo*.3)))+esp; es+=smoothstep(.84,.6,vJ)*smoothstep(.42,.72,fb(vO.xz*2.4+uTiempo*.1))*.85;
        c=mix(c,vec3(.95)*(lum*1.35+.06),clamp(es,0.,.92)); c+=uDestello*.25; float f=1.-exp(-uDens*uDens*dist*dist); c=mix(c,uFog,f);
        gl_FragColor=vec4(c,clamp(max(smoothstep(0.,.55,prof)*.9+F*.3,es),0.,1.));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }` })); this.mar.frustumCulled = false; this.escena.add(this.mar);
  }
  onda(x, z, fuerza) { this.ondas[this.iOnda].set(x, z, U.uTiempo.value, fuerza); this.iOnda = (this.iOnda + 1) % 10; }
  lluvia({ lluvia: n }) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 0, 1, 0], 3)); const a = new Float32Array(n * 3), r = semilla(5); for (let i = 0; i < n * 3; i++) a[i] = r(); g.setAttribute('ini', new THREE.InstancedBufferAttribute(a, 3)); g.instanceCount = n;
    this.UL = { uTiempo: U.uTiempo, uCam: { value: new THREE.Vector3() }, uCant: { value: 0 }, uCol: { value: new THREE.Color() }, uCasas: U.uCasas, uTechos: U.uTechos };
    this.gotas = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.UL, vertexShader: `attribute vec3 ini; uniform float uTiempo; uniform vec3 uCam; varying float vA; ${GLSL_CASAS}
      void main(){ vec3 s=vec3(18.,11.,18.); vec3 p=ini*s; p.y-=uTiempo*13.; p.x-=uTiempo*2.2; p=mod(p-uCam+s*.5,s)+uCam-s*.5; vA=1.-dentro(p); vec3 v=normalize(p-uCam); vec3 l=normalize(cross(v,vec3(.17,1.,0.))); p+=l*position.x*.007+vec3(.17,1.,0.)*position.y*.55; vA*=smoothstep(9.,5.,length(p-uCam))*smoothstep(.4,1.4,length(p-uCam)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: 'varying float vA; uniform float uCant; uniform vec3 uCol; void main(){ gl_FragColor=vec4(uCol,vA*uCant*.6);\n#include <colorspace_fragment>\n}' })); this.gotas.frustumCulled = false; this.escena.add(this.gotas);
  }
  // Pasto que acompaña a la cámara y se dobla bajo los cuerpos
  pasto({ pasto: n }) {
    const pos = [], nor = [], alt = [], r = semilla(8);
    for (let b = 0; b < 7; b++) { const a = r() * 6.28, d = r() * 0.17, x = Math.cos(a * 3) * d, z = Math.sin(a * 3) * d, w = 0.008 + r() * 0.007, h = 0.2 + r() * 0.26, c = Math.cos(a), s = Math.sin(a), v = r() * 0.16; const P = (l, t) => { pos.push(x + c * w * l * (1 - t) + s * v * t * t, h * t, z + s * w * l * (1 - t) - c * v * t * t); nor.push(s * 0.35, 1, -c * 0.35); alt.push(t); }; for (const [i, j] of [[0, 0.55], [0.55, 1]]) { P(-1, i); P(1, i); P(1, j); if (j < 1) { P(-1, i); P(1, j); P(-1, j); } } }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('alt', new THREE.Float32BufferAttribute(alt, 1)); const a = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) a[i] = r(); g.setAttribute('ini', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
    this.uCam = { value: new THREE.Vector3() };
    const M = mat({ color: 0xffffff, roughness: 0.75, side: THREE.DoubleSide }, {
      cabVert: `attribute float alt; attribute vec4 ini; uniform vec3 uCam; uniform sampler2D uAltura; varying float vAl; varying float vTo;`,
      vertice: `{ float R=30.; vec2 q=mod(ini.xy*R-uCam.xz,R)-R*.5+uCam.xz; vec4 t=texture2D(uAltura,q/128.+.5); float d=distance(q,uCam.xz); float k=smoothstep(.15,.6,t.g-ini.w*.35)*smoothstep(R*.5,R*.36,d)*(.7+.6*ini.z);
        float a=ini.w*6.28; mat2 m=mat2(cos(a),sin(a),-sin(a),cos(a)); transformed.xz=m*transformed.xz; transformed*=vec3(k,k,k); float o=sin(uTiempo*1.9+q.x*.35+q.y*.28)+.5*sin(uTiempo*4.3+q.x*1.3); vec2 dob=vec2(.7,.4)*o*uViento*.11;
        for(int i=0;i<10;i++){ vec4 c=uCuerpos[i]; vec2 e=q-c.xy; float l=length(e); dob+=e/(l+.02)*c.w*smoothstep(c.z,c.z*.25,l)*.34; }
        float dl=min(length(dob),.36); transformed.xz+=dob*alt*alt; transformed.y=transformed.y*(1.-dl*1.9*alt); transformed+=vec3(q.x,t.r-.02,q.y); vAl=alt; vTo=ini.z; }`,
      cabFrag: 'varying float vAl; varying float vTo;', color: 'diffuseColor.rgb=mix(vec3(.09,.12,.035),mix(vec3(.27,.36,.1),vec3(.45,.4,.17),vTo*.8),vAl);' });
    M.userData.uniformes = { uCam: this.uCam, uAltura: { value: this.mundo.mapaAltura } }; const m = new THREE.Mesh(g, M); m.frustumCulled = false; m.receiveShadow = true; this.escena.add(m); this.hierba = m;
  }
  plantas() {
    const r = semilla(21), T = this.mundo.T, viento = (f) => `{ vec3 io=instanceMatrix[3].xyz; float o=sin(uTiempo*1.3+io.x*.4+io.z*.3)+.4*sin(uTiempo*3.1+position.x*1.7+position.z); transformed.x+=o*uViento*${f}*blando; transformed.z+=.6*o*uViento*${f}*blando; transformed.y+=.25*sin(uTiempo*4.7+position.x*4.+io.z)*uViento*${f}*blando; ${f === '.05' ? 'for(int i=0;i<10;i++){ vec2 e=io.xz-uCuerpos[i].xy; float l=length(e); transformed.xz+=(e/(l+.05))*uCuerpos[i].w*smoothstep(1.2,.3,l)*.35*blando; }' : ''} }`;
    const hoja = (P, N, B, c, p, u, v, L, w, bl) => { // rombo doblado
      const m = p.clone().addScaledVector(u, L * 0.45), f = p.clone().addScaledVector(u, L); f.y -= L * 0.18; const a = m.clone().addScaledVector(v, w), b = m.clone().addScaledVector(v, -w), n = u.clone().cross(v).normalize(); if (n.y < 0) n.negate();
      for (const q of [p, a, f, p, f, b]) { P.push(q.x, q.y, q.z); N.push(n.x * 0.6, n.y * 0.6 + 0.4, n.z * 0.6); B.push(bl); } }; const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const geo = (P, N, B) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('blando', new THREE.Float32BufferAttribute(B, 1)); return g; };
    const copa = (radio, alto, y0, n, L, w) => { const P = [], N = [], B = []; const bolas = Array.from({ length: 7 }, (_, i) => V((r() - 0.5) * radio, y0 + alto * (0.2 + 0.7 * (i / 7)), (r() - 0.5) * radio)); for (let i = 0; i < n; i++) { const b = bolas[i % 7], d = V(r() - 0.5, r() - 0.42, r() - 0.5).normalize(), p = b.clone().addScaledVector(d, radio * (0.36 + 0.2 * r())), u = d.clone().add(V(r() - 0.5, r() * 0.5 - 0.35, r() - 0.5)).normalize(), v = u.clone().cross(V(r() - 0.5, 1, r() - 0.5)).normalize(); hoja(P, N, B, 0, p, u, v, L * (0.7 + r() * 0.6), w, 1); const k = N.length - 18; for (let q = 0; q < 6; q++) { N[k + q * 3] = d.x * 0.7 + N[k + q * 3] * 0.3; N[k + q * 3 + 1] = d.y * 0.6 + 0.4; N[k + q * 3 + 2] = d.z * 0.7 + N[k + q * 3 + 2] * 0.3; } } return geo(P, N, B); };
    const palma = () => { const P = [], N = [], B = []; for (let f = 0; f < 11; f++) { const a = f * 0.571 * 2 + r() * 0.3, sube = 0.75 - (f % 4) * 0.22, L = 2.5 + r() * 0.5; const c = (t) => { const d = L * t; return V(Math.cos(a) * d * (1 - 0.12 * t), 5.1 + sube * d - 0.42 * d * d * (0.55 + 0.1 * (f % 4)), Math.sin(a) * d * (1 - 0.12 * t)); }; for (let i = 1; i <= 17; i++) { const t = i / 17, p = c(t), q = c(Math.min(1.02, t + 0.05)), u = q.clone().sub(p).normalize(), lado = V(-Math.sin(a), 0, Math.cos(a)), l = 0.62 * Math.sin(Math.PI * (0.13 + t * 0.8)) + 0.1; for (const s of [-1, 1]) { const d = lado.clone().multiplyScalar(s).addScaledVector(u, 0.75).add(V(0, -0.3, 0)).normalize(); hoja(P, N, B, 0, p, d, u, l, 0.028, t); } if (i < 17) { const w = lado.clone().multiplyScalar(0.02); hoja(P, N, B, 0, p, u, w.normalize(), L / 15, 0.014, t); } } } return geo(P, N, B); };
    const tronco = (h, r0, r1, curva) => { const c = new THREE.CatmullRomCurve3([V(0, -0.4, 0), V(curva * 0.3, h * 0.35, 0), V(0, h, 0)]), g = new THREE.TubeGeometry(c, 9, 1, 9, false), p = g.attributes.position; for (let i = 0; i <= 9; i++) { const o = c.getPointAt(i / 9), k = mez(r0, r1, i / 9) * (i === 0 ? 1.35 : 1); for (let j = 0; j <= 9; j++) { const q = i * 10 + j; p.setXYZ(q, o.x + (p.getX(q) - o.x) * k, o.y + (p.getY(q) - o.y) * k, o.z + (p.getZ(q) - o.z) * k); } } const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * h * 0.7, uv.getY(i) * 2); return g.toNonIndexed(); };
    const rama = (g) => { for (let i = 0; i < 5; i++) { const a = i * 1.3, t = tronco(1.6, 0.07, 0.02, 0.2); t.rotateZ(0.85).rotateY(a).translate(0, 2 + i * 0.35, 0); g.push(t); } return mergeGeometries(g); };
    const pon = (g, m, L, sombra = true) => { const q = new THREE.InstancedMesh(g, m, L.length), o = new THREE.Object3D(), c = new THREE.Color(); L.forEach((a, i) => { o.position.set(a.x, this.mundo.altura(a.x, a.z), a.z); o.rotation.set(0, a.g, 0); o.scale.setScalar(a.e); o.updateMatrix(); q.setMatrixAt(i, o.matrix); const k = 0.8 + ((a.g * 7) % 1) * 0.4; q.setColorAt(i, c.setRGB(k, k, k * 0.95)); }); q.castShadow = sombra; q.receiveShadow = true; q.frustumCulled = false; this.escena.add(q); return q; };
    const P = this.mundo.arboles.filter((a) => a.tipo === 'palma'), A = this.mundo.arboles.filter((a) => a.tipo === 'arbol'), Mt = mat({ ...T.corteza }), H = (c, f) => mat({ color: c, roughness: 0.62, side: THREE.DoubleSide }, { cabVert: 'attribute float blando;', vertice: viento(f) });
    pon(tronco(5.15, 0.19, 0.11, 0.9), Mt, P); pon(palma(), H(0x55722c, '.16'), P); pon(rama([tronco(4.4, 0.24, 0.07, 0.3)]), Mt, A); pon(copa(2.5, 3.2, 2.5, 560, 0.42, 0.13), H(0x41591f, '.09'), A);
    const B = []; for (let k = 0; k < 2500 && B.length < 110; k++) { const x = (r() - 0.5) * 92, z = mez(-46, 15, r()); if (this.mundo.pasto(x, z) > 0.4 && this.mundo.cajas.every((c) => x < c.x0 - 0.7 || x > c.x1 + 0.7 || z < c.z0 - 0.7 || z > c.z1 + 0.7) && Math.hypot(x + 7, z + 33) > 2.5) B.push({ x, z, e: 0.55 + r() * 0.6, g: r() * 6.28 }); }
    pon(copa(1, 0.75, 0.05, 130, 0.27, 0.06), H(0x4a6127, '.05'), B); this.matojos = B;
  }
  enMatojo(x, z) { return this.matojos.some((b) => Math.hypot(b.x - x, b.z - z) < 0.7 * b.e); }
  paso(dt, cam) {
    let cambio = false; for (const k in this.clima) { const a = this.clima[k]; this.clima[k] = acercar(a, this.meta[k], 0.22, dt); if (Math.abs(this.clima[k] - a) > 1e-5) cambio = true; } if (cambio) this.aplicar();
    let trueno = 0; if (this.clima.lluvia > 0.6 && Math.random() < dt * 0.07) { this.rayo = 1; trueno = 1 + Math.random() * 3; } this.rayo = Math.max(0, this.rayo - dt * 3.2); const f = this.rayo * (0.5 + 0.5 * Math.sin(this.rayo * 40));
    this.escena.environmentIntensity = 1.5 + f * 3; this.UA.uDestello.value = f; this.UA.uDens.value = this.escena.fog.density; this.UA.uFuerza.value = 1 + this.clima.lluvia * 0.9;
    this.UL.uCam.value.copy(cam); this.UL.uCant.value = this.clima.lluvia; this.UL.uCol.value.copy(this.UC.uBajo.value).multiplyScalar(1.5); this.gotas.visible = this.clima.lluvia > 0.02; this.uCam.value.copy(cam);
    const q = 48 / this.sol.shadow.mapSize.x, x = Math.round(cam.x / q) * q, z = Math.round(cam.z / q) * q; this.sol.target.position.set(x, 1, z); this.sol.position.set(x, 1, z).addScaledVector(SOL, 55); return trueno;
  }
  // Alcance visual para la IA: niebla, lluvia y noche ciegan a todos por igual
  get visibilidad() { const c = this.clima; return lim(1 - 0.35 * c.lluvia - 0.55 * c.niebla - 0.45 * c.noche, 0.2); }
}
