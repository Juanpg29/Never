// Tela simulada: cortinas de lino por integración de Verlet. El viento del clima las mueve, y las apartan los cuerpos que pasan.
import * as THREE from 'three';
import { CL } from './clima.js';
const NX = 26, NY = 20, N = NX * NY, H = 1 / 60, SOL = new THREE.Vector3(.38, .52, .78).normalize();
function material(env, movil) {
  const m = new THREE.MeshStandardMaterial({ color: 0xe9dfcc, roughness: .92, side: THREE.DoubleSide, envMap: env, envMapIntensity: .9 });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, { uSolC: CL.sol, uNubC: CL.nube, uS: { value: SOL } });
    s.vertexShader = 'varying vec2 vT;varying vec3 vP;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=uv;vP=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = 'varying vec2 vT;varying vec3 vP;uniform float uSolC,uNubC;uniform vec3 uS;\n' + s.fragmentShader
      // trama de lino: hilos irregulares que se funden con la distancia
      .replace('#include <map_fragment>', `vec2 h_=vT*vec2(520.,900.);float f_=1.-smoothstep(.25,.9,max(fwidth(h_.x),fwidth(h_.y)));vec2 hi_=.5+.5*sin(h_*6.2832);float gr_=fract(sin(floor(h_.x)*12.9)*437.5)*.6+fract(sin(floor(h_.y)*78.2)*913.1)*.4;diffuseColor.rgb*=1.+f_*((hi_.x*hi_.y-.25)*.35+(gr_-.5)*.16);diffuseColor.rgb*=.95+.05*sin(vT.x*37.+sin(vT.y*9.));`)
      // el lino deja pasar luz: brilla del lado de la sala cuando el sol o el cielo dan por detrás
      .replace('#include <opaque_fragment>', `{vec3 w_=inverseTransformDirection(normal,viewMatrix);float d_=abs(dot(w_,uS)),v_=smoothstep(.42,.60,vP.y)*smoothstep(2.80,2.66,vP.y);outgoingLight+=diffuseColor.rgb*(vec3(1.,.83,.62)*d_*uSolC*.42+vec3(.62,.74,.9)*(.16-.07*uNubC))*mix(.25,1.,v_);}\n#include <opaque_fragment>`); };
  return m;
}
export class Cortina {
  // x: centro; z: riel; ancho recogido y ancho de tela
  constructor(escena, { x, z, alto = 2.92, bajo = .05, ancho = 1.15, env, fase = 0, movil }) {
    this.t = fase; this.fase = fase; this.resto = 0; this.p = new Float32Array(N * 3); this.a = new Float32Array(N * 3); this.riel = new Float32Array(NX * 3); this.z = z; this.x = x; this.r = ancho / 2 + 1;
    const L = alto - bajo, uv = new Float32Array(N * 2), I = []; let largo = 0; for (let i = 0; i < NX; i++) { const u = i / (NX - 1); this.riel.set([x + (u - .5) * ancho, alto, z + .045 * Math.sin(u * Math.PI * 2 * 6.5 + fase)], i * 3); if (i) largo += Math.hypot(this.riel[i * 3] - this.riel[i * 3 - 3], this.riel[i * 3 + 2] - this.riel[i * 3 - 1]); }
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = (j * NX + i) * 3; this.p[k] = this.riel[i * 3]; this.p[k + 1] = alto - L * j / (NY - 1); this.p[k + 2] = this.riel[i * 3 + 2]; uv.set([i / (NX - 1), j / (NY - 1)], (j * NX + i) * 2); if (i < NX - 1 && j < NY - 1) { const q = j * NX + i; I.push(q, q + NX, q + 1, q + 1, q + NX, q + NX + 1); } } this.a.set(this.p);
    const dx = largo / (NX - 1), dy = L / (NY - 1), R = []; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const q = j * NX + i; if (i < NX - 1 && j) R.push([q, q + 1, dx, .9]); if (j < NY - 1) R.push([q, q + NX, dy, 1]); if (i < NX - 2 && j) R.push([q, q + 2, Math.hypot(this.p[(q % NX) * 3] - this.p[(q % NX + 2) * 3], this.p[(q % NX) * 3 + 2] - this.p[(q % NX + 2) * 3 + 2]), .06]); if (j < NY - 2) R.push([q, q + 2 * NX, dy * 2, .12]); }
    this.R = R; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(I); g.computeVertexNormals(); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, L / 2, z), 2.2);
    this.m = new THREE.Mesh(g, material(env, movil)); this.m.receiveShadow = !movil; this.m.name = 'cortina'; escena.add(this.m);
    const ba = new THREE.Mesh(new THREE.CylinderGeometry(.013, .013, ancho + .22, 12).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1b1a19, roughness: .35, metalness: .9, envMap: env })); ba.position.set(x, alto + .02, z); escena.add(ba); for (let k = 0; k < 90; k++) this.sub([]);
  }
  sub(cuerpos) {
    const { p, a, R, riel } = this, t = (this.t += H), v = CL.viento.value, raf = Math.max(0, .35 + .65 * Math.sin(t * .43 + this.fase) + .4 * Math.sin(t * 1.27 + 2 * this.fase)) * v;
    for (let k = NX; k < N; k++) { const i = k * 3, x = p[i], y = p[i + 1], z = p[i + 2], b = 1 - y / 3, f = raf * b * (1 + .6 * Math.sin(x * 5.1 + t * 2.3) + .5 * Math.sin(y * 4.3 - t * 3.1 + x * 9.)), vx = (x - a[i]) * .982, vy = (y - a[i + 1]) * .982, vz = (z - a[i + 2]) * .982; a[i] = x; a[i + 1] = y; a[i + 2] = z; p[i] = x + vx + (.35 * Math.sin(t * 1.9 + y * 3.) * raf) * H * H; p[i + 1] = y + vy - 9.8 * H * H; p[i + 2] = z + vz - f * 2.6 * H * H; }
    for (let n = 0; n < 5; n++) { for (let r = 0; r < R.length; r++) { const q = R[r], i = q[0] * 3, j = q[1] * 3, dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], dz = p[j + 2] - p[i + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, e = (l - q[2]) / l * .5 * q[3]; p[i] += dx * e; p[i + 1] += dy * e; p[i + 2] += dz * e; p[j] -= dx * e; p[j + 1] -= dy * e; p[j + 2] -= dz * e; } p.set(riel); }
    // choque con personas y perras (cápsulas verticales), el vidrio y el piso
    for (const c of cuerpos) for (let k = NX; k < N; k++) { const i = k * 3; if (p[i + 1] > c.h) continue; const dx = p[i] - c.x, dz = p[i + 2] - c.z, d = Math.hypot(dx, dz); if (d < c.r) { const e = (c.r - d) / (d || 1); p[i] += dx * e; p[i + 2] += dz * e; } }
    for (let k = NX; k < N; k++) { const i = k * 3; if (p[i + 2] > this.z + .13) p[i + 2] = this.z + .13; if (p[i + 1] < .012) { p[i + 1] = .012; a[i] = p[i]; a[i + 2] = p[i + 2]; } }
  }
  paso(dt, cuerpos) { const c = []; for (const b of cuerpos) if (Math.abs(b.pos.x - this.x) < this.r + .4 && Math.abs(b.pos.z - this.z) < 1.4) c.push({ x: b.pos.x, z: b.pos.z, r: b.r + .06, h: b.alto || 1.75 }); this.resto = Math.min(this.resto + dt, .05); while (this.resto >= H) { this.resto -= H; this.sub(c); } this.m.geometry.attributes.position.needsUpdate = true; this.m.geometry.computeVertexNormals(); }
}
