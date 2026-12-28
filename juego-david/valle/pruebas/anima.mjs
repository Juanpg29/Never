// Prueba sin navegador: node juego-david/valle/pruebas/anima.mjs
import { readFileSync } from 'node:fs';
import * as T from '../../recursos/three.module.min.js';
import { creaClips, Actor } from '../js/anima.js';
const dir = new URL('../recursos/', import.meta.url), J = JSON.parse(readFileSync(new URL('clips.json', dir))), b = readFileSync(new URL('clips.bin', dir)), clips = creaClips(J, b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
let mal = 0, n = 0; const ok = (c, m) => { n++; if (!c) { mal++; console.log('  FALLO', m); } }, dt = 1 / 30, v3 = () => new T.Vector3();
// esqueleto de prueba; brazos/piernas: proporciones distintas (como Goliat)
function cuerpo(prop = 1, brazo = 1) {
  const raiz = new T.Group(), H = {}, R = J.reposo; for (const h in R) { const o = H[h] = new T.Object3D(); o.name = h; const [p, x, y, z] = R[h]; (p ? H[p] : raiz).add(o); const q = p ? R[p] : ['', 0, 0, 0]; o.position.set(x - q[1], y - q[2], z - q[3]); }
  for (const l of ['_l', '_r']) { H['lowerarm' + l].position.multiplyScalar(brazo); H['hand' + l].position.multiplyScalar(brazo); H['calf' + l].position.multiplyScalar(prop); H['foot' + l].position.multiplyScalar(prop); }
  if (prop !== 1) { const w = v3(); raiz.updateMatrixWorld(true); H.foot_l.getWorldPosition(w); H.pelvis.position.y += R.foot_l[2] - w.y; } return { raiz, H };
}
const pos = (o, v = v3()) => o.getWorldPosition(v);
const minimos = { quieto: 1, quieto2: 1, andar: 1, trotar: 1, correr: 1, andar_cayado: 1, agacharse_recoger: 0, arrodillarse: 0, orar: 1, sentarse: 0, sentado: 1, lanzar_honda: 0, honda_preparar: 0, honda_giro: 1, honda_suelta: 0, hablar1: 1, hablar2: 1, hablar3: 1, desafio: 0, andar_pesado: 1, caer_de_bruces: 0, vitorear: 1, huir: 1, marchar: 1, levantar_espada: 0, tocar_arpa: 1, trepar: 1, abrir_puerta: 0, empujar_guiar: 1 };
for (const c in minimos) ok(J.clips[c] && J.clips[c].bucle === minimos[c], 'clip mínimo ' + c);
ok(b.length < 2.5e6, 'tamaño');
// 1. datos: normalización, continuidad y cierre de bucles
for (const [k, c] of Object.entries(J.clips)) {
  let en = 0, salto = 0, cierre = 0; const D = clips.D, P = clips.paso;
  for (let f = 0; f < c.n; f++) for (let h = 0; h < J.huesos.length; h++) { const o = c.o + f * P + 3 + h * 4; let l = 0, d = 0; for (let i = 0; i < 4; i++) { const x = D[o + i] / 32767; l += x * x; if (f) d += x * D[o + i - P] / 32767; } en = Math.max(en, Math.abs(l - 1)); if (f) salto = Math.max(salto, 2 * Math.acos(Math.min(1, d)) * 57.3); }
  if (c.bucle) for (let h = 0; h < J.huesos.length; h++) { let d = 0; for (let i = 0; i < 4; i++) d += D[c.o + 3 + h * 4 + i] * D[c.o + (c.n - 1) * P + 3 + h * 4 + i] / 32767 ** 2; cierre = Math.max(cierre, 2 * Math.acos(Math.min(1, Math.abs(d))) * 57.3); }
  ok(en < 1e-3, `${k}: cuaternión sin normalizar ${en}`); ok(salto < 62, `${k}: salto de ${salto.toFixed(0)}° entre fotogramas`); ok(cierre < 1, `${k}: bucle abierto ${cierre.toFixed(2)}°`);
}
// 2. pies sobre el suelo en todos los clips
for (const k in J.clips) { if (k === 'trepar') continue; const { raiz, H } = cuerpo(), a = new Actor(raiz, clips, { semilla: 1 }), v = v3(); a.accion(k, { fundido: 0, bucle: false, mantiene: true }); let m = 9; for (let t = 0; t < a.duracion(k); t += dt) { a.actualiza(t ? dt : 0); raiz.updateMatrixWorld(true); for (const l of ['_l', '_r']) m = Math.min(m, pos(H['ball' + l], v).y, pos(H['foot' + l], v).y - .03, pos(H['head'], v).y - .03, pos(H['hand' + l], v).y); } ok(m > -.02, `${k}: bajo el suelo ${m.toFixed(3)}`); }
// 3. locomoción sin patinar, con distintas escalas y rumbos
let peor = 0; for (const [esc, prop, giro] of [[1, 1, 0], [1.68, 1.06, 2.1], [.8, .94, -1]]) for (const v of [.5, 1.2, 2, 3, 4.3]) {
  const { raiz, H } = cuerpo(prop), a = new Actor(raiz, clips, { semilla: 3 }); raiz.scale.setScalar(esc); raiz.rotation.y = giro; raiz.position.set(5, 0, -7); a.locomocion(v * esc); const B = [H.ball_l, H.ball_r], w = v3(), ant = [v3(), v3()]; let s = 0, c = 0, pasos = 0; a.alPaso = () => pasos++;
  for (let i = 0; i < 240; i++) { raiz.position.x += Math.sin(giro) * v * esc * dt; raiz.position.z += Math.cos(giro) * v * esc * dt; a.actualiza(dt); raiz.updateMatrixWorld(true); const y = B.map(o => pos(o, w).y); for (let j = 0; j < 2; j++) { pos(B[j], w); if (i > 40 && y[j] < y[1 - j] && w.y < .022 * esc) { s += Math.hypot(w.x - ant[j].x, w.z - ant[j].z) / dt; c++; } ant[j].copy(w); } }
  const r = s / Math.max(c, 1) / (v * esc); peor = Math.max(peor, r); if (process.argv[2]) console.log('  patina', esc, v, r.toFixed(2)); ok(c > 5 && r < .3, `patina ${(r * 100).toFixed(0)}% a ${v} m/s (escala ${esc})`); ok(pasos > 4, 'avisos de paso');
}
// 4. IK de manos: alcanza, respeta longitudes, orienta; con raíz escalada y girada
let em = 0; for (const [esc, br] of [[1, 1], [1.68, 1.1]]) for (const l of ['r', 'l']) for (let i = 0; i < 40; i++) {
  const { raiz, H } = cuerpo(1, br), a = new Actor(raiz, clips, { semilla: i }); raiz.position.set(3, 1, 2); raiz.rotation.y = i; raiz.scale.setScalar(esc); a.base('quieto'); a.actualiza(dt); raiz.updateMatrixWorld(true);
  const s = l === 'r' ? -1 : 1, q = i * 2.4, r = .24 + .2 * ((i * .37) % 1), o = v3().set(s * (.12 + r * Math.abs(Math.cos(q))), 1.32 + r * .8 * Math.sin(q * 1.3), .12 + r * .7 * Math.abs(Math.sin(q))); { const h = v3().set(s * .19, 1.4, .02); o.sub(h).clampLength(0, .44).add(h); } raiz.localToWorld(o); const codo = raiz.localToWorld(v3().set(s * .9, .9, -.4)), or = a.orientaMano(l, new T.Vector3(0, .3, 1), new T.Vector3(0, -1, .3), new T.Quaternion());
  a.mano(l, o, 1, { codo, orienta: or }); for (let k = 0; k < 90; k++) a.actualiza(dt); raiz.updateMatrixWorld(true); const e = pos(H['hand_' + l]).distanceTo(o) / esc; const falta = Math.max(0, pos(H['upperarm_' + l]).distanceTo(o) / esc - H['lowerarm_' + l].position.length() - H['hand_' + l].position.length());   // lo que excede del brazo estirado
  if (!falta) em = Math.max(em, e); ok(e < falta + .004, `mano ${l}: error ${e.toFixed(3)}, fuera de alcance ${falta.toFixed(3)}`);
  const g = H['hand_' + l].getWorldQuaternion(new T.Quaternion()); ok(g.angleTo(or) < .05, 'orientación de la mano ' + g.angleTo(or)); for (const h in H) { const u = H[h].quaternion; if (Math.abs(u.length() - 1) > 1e-6 || !isFinite(u.x)) ok(false, 'cuaternión ' + h); }
}
// 5. pies en pendiente
{ const { raiz, H } = cuerpo(), a = new Actor(raiz, clips, { semilla: 2 }), f = (x, z) => .22 * z + .1 * x; raiz.position.set(2, f(2, 3), 3); a.base('quieto2').pies(f); for (let i = 0; i < 120; i++) a.actualiza(dt); raiz.updateMatrixWorld(true); for (const l of ['_l', '_r']) { const w = pos(H['ball' + l]); ok(Math.abs(w.y - f(w.x, w.z) - .01) < .03, `pie en pendiente ${(w.y - f(w.x, w.z)).toFixed(3)}`); } }
// 6. mirada: apunta y respeta límites; fundidos sin saltos
{ const { raiz, H } = cuerpo(), a = new Actor(raiz, clips, { semilla: 2 }); a.base('quieto'); const t = new T.Vector3(3, 1.6, 3); a.mira(t); for (let i = 0; i < 90; i++) a.actualiza(dt); raiz.updateMatrixWorld(true); const d = new T.Vector3(0, 0, 1).applyQuaternion(H.head.getWorldQuaternion(new T.Quaternion())), e = t.clone().sub(pos(H.head)).setY(0).normalize(); ok(Math.atan2(d.x, d.z) - Math.atan2(e.x, e.z) < .15 && Math.atan2(d.x, d.z) > .5, 'mirada'); t.set(0, 1.6, -5); for (let i = 0; i < 90; i++) a.actualiza(dt); raiz.updateMatrixWorld(true); d.set(0, 0, 1).applyQuaternion(H.head.getWorldQuaternion(new T.Quaternion())); ok(Math.abs(Math.atan2(d.x, d.z)) < 1.3, 'mirada a la espalda');
  a.mira(null); let fin = 0, ev = 0; a.alEvento = e => { if (e === 'suelta') ev++; }; const ant = {}, orden = ['lanzar_honda', 'desafio', 'abrir_puerta']; a.locomocion(1.4); let s = 0; const k = J.huesos; for (let i = 0; i < 700; i++) { if (i % 170 === 20 && orden.length) a.accion(orden.shift(), { mascara: i < 100 ? 'todo' : 'torso', alFin: () => fin++ }); a.actualiza(dt); for (const h of k) { const q = H[h].quaternion; if (ant[h]) s = Math.max(s, q.angleTo(ant[h])); (ant[h] ??= new T.Quaternion()).copy(q); } } ok(fin === 3 && !a.enAccion, 'fin de acciones ' + fin); ok(ev === 1, 'evento suelta ' + ev); ok(s < 1.15, 'salto al fundir ' + s.toFixed(2)); }
// 7. coste
{ const L = []; for (let i = 0; i < 30; i++) { const c = cuerpo(), a = new Actor(c.raiz, clips, { semilla: i }); a.locomocion(1 + i * .1).pies((x, z) => x * .05); a.mira(new T.Vector3(3, 1, 5)); L.push(a); } for (let i = 0; i < 300; i++) for (const a of L) a.actualiza(1 / 60); const t = performance.now(), m0 = process.memoryUsage().heapUsed; for (let i = 0; i < 300; i++) for (const a of L) a.actualiza(1 / 60); console.log(`30 actores completos: ${((performance.now() - t) / 300).toFixed(2)} ms/fotograma, montón ${((process.memoryUsage().heapUsed - m0) / 300 / 1024).toFixed(1)} KB/fotograma`); }
console.log(`patinaje máx ${(peor * 100).toFixed(0)}% de la velocidad; error máx. de mano ${(em * 100).toFixed(2)} cm`); console.log(mal ? `${mal} fallos de ${n}` : `correcto: ${n} comprobaciones`); process.exit(mal ? 1 : 0);
