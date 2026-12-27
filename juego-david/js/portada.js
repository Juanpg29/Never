// Escena de portada: David pastor, tocando la lira al atardecer. Se ve siempre como mosaico.
import * as T from 'three';
import { P, ambiente, malla, pieza, formas, olivo, cipres, david, lira, oveja, azar } from './figuras.js';
export default { crear(j) {
  const e = ambiente({ alto: 0x0f6d74, bajo: 0x58b0ae, niebla: [40, 160], sol: [7, 9, 12], luz: 0xfff1d6, fuerza: 2.6, cielo: 0xd6ece8, tierra: 0xa9713f, sombras: 14 });
  const sol = new T.Mesh(new T.CircleGeometry(4.3, 44), new T.MeshBasicMaterial({ color: P.oro, fog: false })); sol.position.set(0, 4.4, -13); const halo = new T.Mesh(new T.RingGeometry(4.7, 5.3, 44), new T.MeshBasicMaterial({ color: P.cal, fog: false })); halo.position.copy(sol.position); e.add(sol, halo);
  const v = [pieza(formas.esfera(30, 40, 20), P.ocre, [0, -29.7, -8]), pieza(formas.esfera(26, 40, 20), P.oliva, [-22, -23.5, -18]), pieza(formas.esfera(26, 40, 20), P.olivaO, [24, -23.2, -20]), pieza(new T.DodecahedronGeometry(1.1), P.piedra, [0, 0.35, -0.1], [0.4, 0.2, 0], [1.2, 0.75, 1])]; v.push(...olivo(-5.6, -0.6, -4, 1.7), ...cipres(6.2, -0.7, -5, 1.5), ...cipres(7.7, -1.2, -6, 1.15)); e.add(malla(v));
  const yo = david({ alto: 1.25 }); yo.position.set(0, 0.25, 0.15); yo.rotation.y = 0.18; const u = yo.userData; u.piernaI.rotation.x = -1.35; u.piernaD.rotation.x = -1.2; const l = lira(1.35); l.position.set(0.12, 1, 0.45); u.cuerpo.add(l); u.brazoI.rotation.set(-1.15, 0, -0.2); e.add(yo);
  const ov = [[-2.7, 0.7, 0.9], [2.7, 0.9, -0.8], [3.9, -0.4, -1.2], [-3.9, -0.5, 1.2]].map(([x, z, r]) => { const o = oveja(); o.position.set(x, -0.06 - Math.abs(x) * 0.05, z); o.rotation.y = r; o.scale.setScalar(1.15); o.userData.f = azar(6); e.add(o); return o; });
  let t = 0; return { escena: e, paso(dt) { t += dt; u.brazoD.rotation.set(-1.1 + Math.sin(t * 3) * 0.16, 0, 0.35); u.cabeza.rotation.set(0.05, Math.sin(t * 0.7) * 0.2, Math.sin(t * 1.4) * 0.06); ov.forEach((o) => { o.userData.cab.rotation.x = Math.sin(t * 0.8 + o.userData.f) * 0.3 + 0.2; }); const ver = innerWidth < innerHeight; j.fijar(ver ? [0, 3, innerHeight < 740 ? 14 : 12.5] : [0, 2.4, 10.5], ver ? [0, innerHeight < 740 ? -1.7 : 0.2, 0] : [-3.1, 1.75, 0]); } };
} };
