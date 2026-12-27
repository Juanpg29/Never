// Gabaa: tocar la lira para calmar a Saúl. Juego de ritmo con cuatro cuerdas.
import * as T from 'three';
import { P, ambiente, malla, pieza, formas, david, persona, lira } from './figuras.js';

const BPM = 88; const GRADOS = [0, 1, 4, 5, 7, 8, 10, 12, 13, 16]; const BASE = 293.66;
// Melodía original: [grado, tiempos].
const A = [[0, 1], [2, 1], [4, 2], [3, 1], [2, 1], [1, 2], [2, 1], [3, 1], [4, 1], [5, 1], [4, 4]]; const B = [[4, 1], [5, 1], [7, 2], [6, 1], [5, 1], [4, 2], [3, 1], [4, 1], [2, 1], [1, 1], [0, 4]];
const C = [[0, 0.5], [1, 0.5], [2, 1], [4, 1], [3, 1], [2, 0.5], [3, 0.5], [4, 1], [6, 2], [5, 0.5], [4, 0.5], [3, 1], [2, 1], [1, 1], [2, 4]]; const D = [[7, 0.5], [6, 0.5], [5, 1], [6, 1], [4, 1], [5, 0.5], [4, 0.5], [3, 1], [2, 2], [3, 0.5], [2, 0.5], [1, 1], [2, 1], [1, 1], [0, 4]];
const COLOR = ['#c22f36', '#df9a2b', '#efe6d2', '#2ea3a6']; const TECLAS = ['d', 'f', 'j', 'k'];

export default {
  id: 'arpa', nombre: 'El arpa', lugar: 'Gabaa, palacio de Saúl',
  relato: 'El rey Saúl no duerme; un espíritu lo atormenta. Sus siervos conocen a un joven de Belén que sabe tocar, y lo llaman a palacio.',
  ayuda: ['Toca cada cuerda cuando la tesela llegue a la marca.', 'Las teselas brillantes valen triple. En la segunda mitad llegan acordes de dos cuerdas.', 'Cada acierto calma a Saúl; cada fallo lo altera. En teclado: D, F, J y K.'],
  victoria: 'Saúl descansó, y David se quedó a su servicio. Iba y venía entre el palacio y las ovejas de su padre, hasta que los filisteos juntaron su ejército en el valle de Ela.',
  cita: 'David tomaba el arpa, y tañía con su mano; y Saúl tenía refrigerio, y estaba mejor.', ref: '1 Samuel 16:23',
  crear(j) {
    const e = ambiente({ alto: 0x071f24, bajo: 0x12363b, niebla: [16, 48], sol: [5, 11, 9], luz: 0xffc27a, fuerza: 1.5, cielo: 0x4d8f96, tierra: 0x5a2d20, relleno: 1.25, sombras: 12 });
    const v = [pieza(formas.caja(22, 0.3, 26), 0x8b7156, [0, -0.15, 0])]; for (let x = -5; x <= 5; x++) for (let z = -5; z <= 5; z++) v.push(pieza(formas.caja(1.7, 0.04, 1.7), (x + z) % 2 ? 0xb59a78 : 0x7b2b2a, [x * 1.8, 0.01, z * 1.8]));
    v.push(pieza(formas.caja(22, 11, 0.6), 0x1c5a5f, [0, 5.5, -8]));
    for (const x of [-7.5, -4.2, 4.2, 7.5]) { v.push(pieza(formas.tubo(0.55, 0.65, 7.5, 14), P.cal, [x, 3.7, -5.6]), pieza(formas.caja(1.7, 0.45, 1.7), P.ocre, [x, 7.5, -5.6]), pieza(formas.caja(1.6, 0.4, 1.6), P.piedra, [x, 0.2, -5.6])); }
    v.push(pieza(formas.caja(5, 0.35, 3.8), P.piedra, [0, 0.17, -4.8]), pieza(formas.caja(3.8, 0.35, 3), P.cal, [0, 0.5, -5])); for (const x of [-1, 1]) v.push(pieza(formas.caja(0.3, 0.9, 1.2), P.ocre, [x * 0.95, 1.35, -5]), pieza(formas.esfera(0.2), P.oro, [x * 0.95, 1.85, -4.45]), pieza(formas.caja(0.22, 2.9, 0.22), P.ocre, [x * 0.9, 2.2, -5.7]), pieza(formas.esfera(0.24), P.oro, [x * 0.9, 3.75, -5.7])); v.push(pieza(formas.caja(1.8, 2.5, 0.16), P.vino, [0, 2.1, -5.72]), pieza(formas.caja(1.7, 0.35, 1.3), P.vino, [0, 1.05, -5]));
    e.add(malla(v)); const llamas = [];
    for (const x of [-2.9, 2.9]) { e.add(malla([pieza(formas.tubo(0.05, 0.05, 2, 6), P.bronce, [x, 1.1, -4.2]), pieza(formas.torno([[0.05, 0], [0.4, 0.2], [0.42, 0.28], [0.1, 0.12]]), P.bronce, [x, 2.05, -4.2]), pieza(formas.torno([[0.4, 0], [0.05, 0.2]]), P.bronce, [x, 0, -4.2])])); const l = new T.Mesh(new T.ConeGeometry(0.2, 0.65, 7), new T.MeshBasicMaterial({ color: 0xffc355 })); l.position.set(x, 2.6, -4.2); e.add(l); const q = new T.PointLight(0xff9a3d, 26, 14, 1.7); q.position.set(x * 0.8, 3, -3.4); e.add(q); llamas.push([l, q]); }
    const saul = persona({ tunica: P.vino, faja: P.oro, manto: 0x4a1b3d, largo: true, barba: 0x5c504b, pelo: 0x5c504b, corona: true, alto: 1.12 }); saul.position.set(0, 0.52, -4.75); e.add(saul); const su = saul.userData; su.piernaI.visible = su.piernaD.visible = false;
    const lanza = malla([pieza(formas.tubo(0.03, 0.03, 2.6, 6), P.barro), pieza(new T.ConeGeometry(0.08, 0.3, 5), P.hierro, [0, 1.4, 0])]); lanza.position.set(1.35, 2, -4.4); lanza.rotation.z = -0.12; e.add(lanza);
    const yo = david(); yo.position.set(-1.75, -0.15, -1.9); yo.rotation.y = 0.75; e.add(yo); const u = yo.userData; u.piernaI.rotation.x = u.piernaD.rotation.x = -1.45; e.add(malla([pieza(formas.caja(0.8, 0.45, 0.8), P.barro, [-1.85, 0.2, -2])])); const ar = lira(1.15); ar.position.set(0.1, 1.02, 0.42); u.cuerpo.add(ar); u.brazoI.rotation.set(-1.15, 0, -0.25); u.brazoD.rotation.set(-1.1, 0, 0.35);
    const lienzo = document.createElement('canvas'); lienzo.className = 'cuerdas'; lienzo.setAttribute('aria-label', 'Cuatro cuerdas de la lira'); j.capa.append(lienzo); const g = lienzo.getContext('2d');
    const seg = 60 / BPM; const notas = []; let b = 0; for (const f of [A, B, C, D, A, B]) for (const [n, d] of f) { notas.push({ t: b * seg, n, c: Math.min(3, Math.floor(n / 2)), d: d * seg, r: null }); b += d; }
    notas.forEach((n, i) => { n.oro = i % 9 === 8; }); for (const n of notas.filter((x) => x.t > b * seg * 0.5 && x.d > seg * 1.5)) notas.push({ ...n, n: Math.min(9, n.n + 2), c: (n.c + 2) % 4, oro: false }); notas.sort((p, q) => p.t - q.t);
    j.son.musica(null); const total = b * seg; const salida = 3.2; let inicio = null; let tormento = 0.55; let t = 0; let aciertos = 0; let perfectas = 0; let racha = 0; let fin = false; const vib = [0, 0, 0, 0]; const chispas = []; let W; let H; let geo = { x: 0, a: 0, y: 0, arriba: 0 };
    const medir = () => { W = innerWidth; H = innerHeight; const r = Math.min(devicePixelRatio, 2); lienzo.width = W * r; lienzo.height = H * r; g.setTransform(r, 0, 0, r, 0, 0); const a = Math.min(W * 0.92, 460) / 4; geo = { a, x: W / 2 - a * 2, y: H * (H < 500 ? 0.86 : 0.84), arriba: H * (W < H ? 0.465 : 0.45) }; }; medir(); addEventListener('resize', medir);
    const arriba = () => geo.arriba; const reloj = () => j.son.ahora - inicio; j.hud.meta('Calma al rey'); let marcaAyuda = 0;
    function tocar(c) {
      if (fin || inicio === null || j.pausado) return; const r = reloj(); vib[c] = 1; const n = notas.filter((x) => x.c === c && x.r === null && Math.abs(x.t - r) < 0.19).sort((p, q) => Math.abs(p.t - r) - Math.abs(q.t - r))[0]; u.brazoD.rotation.x = -1.35;
      if (n) { n.r = 'si'; const fino = Math.abs(n.t - r) < 0.085; aciertos++; perfectas += fino; racha++; j.puntos((fino ? 20 : 10) * (n.oro ? 3 : 1), null, '', 9); if (racha % 10 === 0 || n.oro) j.hud.flota(n.oro ? '¡Tesela de oro!' : `${racha} seguidas`, W / 2, arriba() - 26, true); if (n.oro) tormento -= 0.03; tormento = Math.max(0, tormento - (fino ? 0.021 : 0.013)); j.son.cuerda(BASE * 2 ** (GRADOS[n.n] / 12), { v: 0.42, d: 1.1 + n.d }); if (n.d > 1) j.son.cuerda(BASE / 2 * 2 ** (GRADOS[n.n % 3] / 12), { v: 0.2, d: 2 }); for (let i = 0; i < (fino ? 9 : 5); i++) chispas.push({ x: geo.x + (c + 0.5) * geo.a, y: geo.y, a: Math.random() * 260 - 130, b: -Math.random() * 280, t: 0.6, c: COLOR[c] }); }
      else { racha = 0; j.fallo(); tormento += 0.012; j.son.cuerda(110 + c * 12, { v: 0.14, d: 0.25, tipo: 'square' }); }
    }
    const punta = (ev) => { const c = Math.floor((ev.clientX - geo.x) / geo.a); if (ev.clientY > geo.arriba) { ev.preventDefault(); tocar(Math.max(0, Math.min(3, c))); } }; lienzo.addEventListener('pointerdown', punta);
    const tecla = (ev) => { if (ev.repeat) return; const c = TECLAS.indexOf(ev.key.toLowerCase()); if (c >= 0) tocar(c); }; addEventListener('keydown', tecla);
    function pintar(r) {
      g.clearRect(0, 0, W, H); const { x, a, y, arriba } = geo; g.fillStyle = 'rgba(6,33,37,.86)'; g.beginPath(); g.moveTo(x - 6, arriba + 26); g.quadraticCurveTo(W / 2, arriba - 18, x + a * 4 + 6, arriba + 26); g.lineTo(x + a * 4 + 6, H); g.lineTo(x - 6, H); g.fill();
      for (let c = 0; c < 4; c++) { const cx = x + (c + 0.5) * a; vib[c] = Math.max(0, vib[c] - 0.03); g.strokeStyle = COLOR[c]; g.globalAlpha = 0.45 + vib[c] * 0.5; g.lineWidth = 3 - c * 0.45; g.beginPath(); for (let k = 0; k <= 24; k++) g.lineTo(cx + Math.sin(k / 24 * Math.PI) * Math.sin(r * 70 + k) * vib[c] * 7, arriba + 14 + (H - arriba - 14) * k / 24); g.stroke(); g.globalAlpha = 1; const l = Math.min(a * 0.62, 58); g.lineWidth = 3; g.strokeStyle = COLOR[c]; g.fillStyle = vib[c] > 0.4 ? `${COLOR[c]}88` : 'rgba(6,33,37,.9)'; g.beginPath(); g.roundRect(cx - l / 2, y - l / 2, l, l, 7); g.fill(); g.stroke(); if (matchMedia('(hover:hover)').matches) { g.fillStyle = COLOR[c]; g.font = '600 15px "Mona Sans",sans-serif'; g.textAlign = 'center'; g.fillText(TECLAS[c].toUpperCase(), cx, Math.min(H - 10, y + l / 2 + 24)); } }
      for (const n of notas) { const q = n.t - r; const viaje = n.t > total * 0.66 ? 1.55 : 2.1; if (q > viaje || q < -0.5 || n.r === 'si') continue; const k = 1 - q / viaje; const cy = arriba + 10 + (y - arriba - 10) * k; const l = Math.min(a * 0.5, 46) * (0.6 + 0.4 * Math.min(1, k)); const cx = x + (n.c + 0.5) * a; g.save(); g.translate(cx, cy); g.rotate(Math.sin(n.t * 9) * 0.1); g.globalAlpha = n.r === 'no' ? 0.25 : Math.min(1, k * 5); g.fillStyle = n.oro ? '#fff6d0' : '#04191c'; const o = n.oro ? 6 + Math.sin(r * 14) * 2 : 3; g.beginPath(); g.roundRect(-l / 2 - o, -l / 2 - o, l + o * 2, l + o * 2, 6); g.fill(); g.fillStyle = COLOR[n.c]; g.beginPath(); g.roundRect(-l / 2, -l / 2, l, l, 4); g.fill(); g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.moveTo(-l / 2 + 3, l / 2 - 3); g.lineTo(-l / 2 + 3, -l / 2 + 3); g.lineTo(l / 2 - 3, -l / 2 + 3); g.fill(); g.restore(); }
      for (let i = chispas.length - 1; i >= 0; i--) { const q = chispas[i]; q.t -= 1 / 60; q.b += 11; q.x += q.a / 60; q.y += q.b / 60; g.fillStyle = q.c; g.fillRect(q.x, q.y, 7, 7); if (q.t < 0) chispas.splice(i, 1); }
    }
    return { escena: e, prueba: { notas, tocar, reloj, tormento: () => tormento }, sinPalanca: true,
      quitar() { removeEventListener('resize', medir); removeEventListener('keydown', tecla); lienzo.remove(); },
      alPausar(si) { if (si) marcaAyuda = j.son.ahora; else if (inicio !== null) inicio += j.son.ahora - marcaAyuda; },
      paso(dt, vivo) {
        t += dt; for (const [l, q] of llamas) { const k = 0.85 + Math.sin(t * 13 + l.position.x) * 0.08 + Math.sin(t * 7.3) * 0.07; l.scale.set(1, k + 0.2, 1); q.intensity = (14 + (1 - tormento) * 26) * k; }
        const a = tormento; su.cabeza.rotation.set(0.28 + Math.sin(t * (1 + a * 7)) * 0.1 * a - (1 - a) * 0.12, Math.sin(t * (1.4 + a * 4)) * 0.45 * a, 0); su.brazoI.rotation.set(-0.7 - a * 1.35 + Math.sin(t * 9) * 0.08 * a, 0, 0.1 - a * 0.35); su.brazoD.rotation.set(-0.7 - a * 1.35 + Math.cos(t * 8) * 0.08 * a, 0, -0.1 + a * 0.35); su.cuerpo.rotation.x = 0.08 + a * 0.16; u.cabeza.rotation.set(0.12, Math.sin(t * 1.2) * 0.15, Math.sin(t * 2.2) * 0.06); u.brazoD.rotation.x += (-1.1 - u.brazoD.rotation.x) * dt * 9;
        const ver = innerWidth < innerHeight; j.fijar(ver ? [0.2, 3.1, 7.4] : [0.2, 2.9, 6.2], ver ? [0, -0.2, -3] : [0, 0.25, -3]); if (!vivo) return; if (inicio === null) inicio = j.son.ahora + salida; const r = reloj();
        for (const n of notas) if (n.r === null && r - n.t > 0.19) { n.r = 'no'; racha = 0; j.fallo(); tormento += 0.034; }
        j.hud.barra('Tormento de Saúl', tormento); pintar(r); if (fin) return;
        if (tormento >= 1) { fin = true; j.son.soplo({ d: 0.4, f: 1800, f2: 400, v: 0.5 }); j.perder('Saúl se enfureció y arrojó su lanza. David la esquivó.'); }
        else if (r > total + 0.6) { fin = true; const p = aciertos / notas.length; if (tormento > 0.45) j.perder('La canción terminó, pero Saúl sigue inquieto.'); else j.ganar(p > 0.93 ? 3 : p > 0.78 ? 2 : 1, `${aciertos} de ${notas.length} notas, ${perfectas} exactas.`); }
      } };
  },
};
