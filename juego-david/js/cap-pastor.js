// Belén: reunir el rebaño y defenderlo del león y del oso.
import * as T from 'three';
import { P, azar, ambiente, suelo, malla, olivo, cipres, roca, mata, pieza, formas, david, honda, oveja, fiera, caminar, trotar, mirar, anillo, polvo } from './figuras.js';

const R = 36; const altura = (x, z) => { const d = Math.hypot(x, z); return Math.sin(x * 0.13) * Math.cos(z * 0.11) * 0.55 * Math.min(1, d / 14) + Math.max(0, d - R) * 0.42 + Math.max(0, d - R - 8) * 0.3; };

export default {
  id: 'pastor', nombre: 'El pastor', lugar: 'Belén, al amanecer',
  relato: 'David es el menor de ocho hermanos y cuida las ovejas de Isaí, su padre. Esta mañana el rebaño se ha dispersado y algo ronda entre los olivos.',
  ayuda: ['Acércate a cada oveja para que te siga y llévala al redil.', 'Si ataca una fiera, mantén pulsada la honda para girarla y suelta la piedra.'],
  boton: 'Honda',
  victoria: 'Ese día el profeta Samuel llegó a la casa de Isaí. Vio pasar a siete hijos y preguntó por el que faltaba. David entró del campo, y Samuel lo ungió delante de sus hermanos.',
  cita: 'El hombre mira lo que está delante de sus ojos, mas Jehová mira el corazón.', ref: '1 Samuel 16:7',
  crear(j) {
    const e = ambiente({ alto: 0x3f8f9c, bajo: 0xf6cf9a, niebla: [34, 100], sol: [-14, 13, 9], luz: 0xffdca8, fuerza: 2.7, cielo: 0xcfe3dc, tierra: 0xa06a3c, disco: { r: 13, c: 0xfff1c9, p: [-46, 26, -140] } });
    e.add(suelo({ ancho: 130, largo: 130, celdas: 72, altura, color: (x, z) => { const d = Math.hypot(x, z); return d < 7 ? P.arena : d > R + 6 ? 0xb98a55 : Math.sin(x * 0.4) + Math.cos(z * 0.33) > 0.7 ? 0xb9a24d : 0x98993f; } }));
    const v = []; for (let i = 0; i < 26; i++) { const a = i / 26 * 6.28 + azar(0.15); const d = azar(R + 3, R + 17); const x = Math.sin(a) * d; const z = Math.cos(a) * d; if (z > 18 && Math.abs(x) < 22) continue; v.push(...(i % 3 ? olivo(x, altura(x, z), z, azar(1.1, 1.9)) : cipres(x, altura(x, z), z, azar(1.2, 1.9)))); }
    const troncos = []; for (const [x, z] of [[-15, -9], [17, -14], [21, 9], [-21, 12], [6, 23], [-6, -25]]) { v.push(...olivo(x, altura(x, z), z, 1.35)); troncos.push([x, z, 0.8]); }
    for (let i = 0; i < 26; i++) { const a = azar(6.28); const d = azar(9, R + 12); v.push(...roca(Math.sin(a) * d, altura(Math.sin(a) * d, Math.cos(a) * d) - 0.1, Math.cos(a) * d, azar(0.25, 0.7))); }
    for (let i = 0; i < 130; i++) { const a = azar(6.28); const d = azar(7, R + 5); const x = Math.sin(a) * d; const z = Math.cos(a) * d; v.push(...mata(x, altura(x, z), z, i % 9 ? (i % 2 ? P.oliva : 0xc2ab52) : P.granada, azar(0.8, 1.4))); }
    // Redil de piedra con la entrada hacia la cámara.
    for (let f = 0; f < 3; f++) for (let i = 0; i < 30; i++) { const a = 0.42 + (i + (f % 2) / 2) / 30 * (6.283 - 0.84); v.push(pieza(formas.caja(1, 0.42, 0.62), i % 3 ? P.piedra : P.piedraO, [Math.sin(a) * 4.9, 0.2 + f * 0.4, Math.cos(a) * 4.9], [azar(-0.05, 0.05), a, azar(-0.05, 0.05)])); }
    e.add(malla(v));
    const yo = david(); yo.position.set(0, 0, 9); yo.rotation.y = Math.PI; e.add(yo); const h = honda(); h.position.y = -0.58; yo.userData.brazoD.add(h);
    const mira = anillo(1.25, P.granada); mira.visible = false; e.add(mira); const luz = anillo(5.6, P.oro, 0.2); e.add(luz); const chispas = polvo(e);
    const rebano = Array.from({ length: 7 }, (_, i) => { const o = oveja(); const a = i / 7 * 6.28 + 0.5; const d = azar(16, 29); o.position.set(Math.sin(a) * d, 0, Math.cos(a) * d); o.rotation.y = azar(6); e.add(o); return { o, modo: 'pasta', v: 0, balar: azar(2, 12), a: a * 1.3 }; });
    const fieras = []; const piedras = []; let salvas = 0; let perdidas = 0; let t = 0; let carga = 0; let fin = false; let olas = 0;
    const bolita = () => { const m = malla([pieza(formas.esfera(0.13, 7, 5), P.piedraO)]); e.add(m); return m; };
    function soltarFiera(tipo) { const f = fiera(tipo); const a = azar(-2.3, 2.3) + Math.PI; f.position.set(Math.sin(a) * 38, 0, Math.cos(a) * 38); e.add(f); fieras.push({ f, tipo, vida: tipo === 'leon' ? 2 : 3, presa: null, quieto: 0, huye: false }); j.son.rugido(); j.hud.decir(tipo === 'leon' ? '¡Un león! Usa la honda' : '¡Un oso! Aguanta más golpes', 3); }
    j.hud.meta('Lleva las ovejas al redil'); j.son.musica({ bpm: 92, lento: true });
    const cuenta = () => j.hud.cuenta(rebano.map((o) => (o.modo === 'salva' ? 'si' : o.modo === 'perdida' ? 'no' : '')), 'Ovejas en el redil'); cuenta();
    const objetivo = () => fieras.filter((x) => !x.huye).map((x) => [x, x.f.position.distanceTo(yo.position)]).filter(([, d]) => d < 21).sort((a, b) => a[1] - b[1])[0]?.[0];

    return { escena: e, prueba: { yo, rebano, fieras },
      paso(dt) {
        t += dt; const p = yo.position; const vel = carga > 0.1 ? 3.6 : 7; const m = Math.hypot(j.mando.x, j.mando.y);
        p.x += j.mando.x * vel * dt; p.z -= j.mando.y * vel * dt; const d = Math.hypot(p.x, p.z); if (d > R) { p.x *= R / d; p.z *= R / d; }
        for (const [x, z, r] of [...troncos, [0, 0, 5.5]]) { const q = Math.hypot(p.x - x, p.z - z); if (q < r) { p.x = x + (p.x - x) / q * r; p.z = z + (p.z - z) / q * r; } }
        p.y = altura(p.x, p.z); caminar(yo, dt, m * vel); const ob = objetivo();
        // Honda: girar mientras se mantiene, lanzar al soltar.
        const u = yo.userData; if (j.boton.abajo) { if (carga === 0) j.son.soplo({ d: 0.3, f: 500, f2: 900, v: 0.12 }); carga += dt; u.ocupadoD = true; u.brazoD.rotation.x = Math.PI * 0.93; h.rotation.set(Math.PI / 2, 0, 0); h.rotation.z += t * (9 + Math.min(1, carga) * 14); h.rotation.order = 'ZXY'; if (Math.floor(t * 5) !== Math.floor((t - dt) * 5)) j.son.soplo({ d: 0.16, f: 500 + Math.min(1, carga) * 700, v: 0.14 }); }
        if (ob && carga > 0) mirar(yo, ob.f.position.x - p.x, ob.f.position.z - p.z, dt, 14); else if (m > 0.1) mirar(yo, j.mando.x, -j.mando.y, dt);
        j.hud.carga(Math.min(1, carga / 0.7)); mira.visible = !!ob; if (ob) { mira.position.copy(ob.f.position); mira.position.y += 0.12; mira.rotation.y = t * 2; }
        if (j.boton.soltado && carga > 0) { const fuerza = Math.min(1, carga / 0.7); carga = 0; u.ocupadoD = false; h.rotation.set(0, 0, 0); const b = bolita(); b.position.set(p.x, p.y + 1.7, p.z); piedras.push({ b, ob: fuerza >= 0.95 ? ob : null, dir: new T.Vector3(Math.sin(yo.rotation.y), 0, Math.cos(yo.rotation.y)), t: 0, y: 2 + fuerza * 3, k: 9 + fuerza * 14 }); j.son.soplo({ d: 0.25, f: 1500, f2: 500, v: 0.35 }); if (ob && fuerza < 0.95) j.hud.decir('Gira más la honda antes de soltar', 1.6); }
        for (let i = piedras.length - 1; i >= 0; i--) { const q = piedras[i]; q.t += dt; if (q.ob) { q.dir.copy(q.ob.f.position).sub(q.b.position).setY(0); const l = q.dir.length(); q.dir.divideScalar(l || 1); if (l < 1.3) { golpe(q.ob); q.t = 9; } else q.b.position.y += (1.2 - q.b.position.y) * dt * 5; } else { q.y -= 13 * dt; q.b.position.y += q.y * dt; } q.b.position.addScaledVector(q.dir, q.k * dt); if (q.t > 2.5 || q.b.position.y < altura(q.b.position.x, q.b.position.z)) { if (q.t < 9) chispas.soltar(q.b.position.x, q.b.position.y + 0.1, q.b.position.z, P.arena, 5); e.remove(q.b); q.b.geometry.dispose(); piedras.splice(i, 1); } }
        let fila = 0;
        for (const o of rebano) { const q = o.o.position; const w = o.o.userData;
          if (o.modo === 'pasta') { o.a += azar(-1, 1) * dt * 2; q.x += Math.sin(o.a) * 0.35 * dt; q.z += Math.cos(o.a) * 0.35 * dt; w.cab.rotation.x = 0.7 + Math.sin(t * 2 + w.fase) * 0.12; mirar(o.o, Math.sin(o.a), Math.cos(o.a), dt, 2); if (q.distanceTo(p) < 3.2) { o.modo = 'sigue'; j.son.balido(); chispas.soltar(q.x, q.y + 1, q.z, P.oro, 6); if (!j.visto) { j.visto = 1; j.hud.decir('Te sigue. Al redil', 2); } } }
          else if (o.modo === 'sigue') { fila++; const dx = p.x - q.x; const dz = p.z - q.z; const l = Math.hypot(dx, dz); const k = l > 1.5 + fila * 0.55 ? Math.min(7.2, l * 2) : 0; o.v += (k - o.v) * dt * 6; q.x += dx / l * o.v * dt; q.z += dz / l * o.v * dt; for (const n of rebano) if (n !== o && n.modo === 'sigue') { const a = q.x - n.o.position.x; const b = q.z - n.o.position.z; const c = Math.hypot(a, b) || 1; if (c < 1.1) { q.x += a / c * dt * 3; q.z += b / c * dt * 3; } } mirar(o.o, dx, dz, dt); w.cab.rotation.x = 0; if (Math.hypot(q.x, q.z) < 7 || (l < 9 && Math.hypot(p.x, p.z) < 6.6)) { o.modo = 'entra'; o.sitio = salvas++; j.son.cuerda(440 * 2 ** (salvas / 12 * 2), { v: 0.3 }); j.son.balido(); cuentaPronto(); } }
          else if (o.modo === 'entra' || o.modo === 'salva') { const a = o.sitio / 7 * 6.28; const X = Math.sin(a) * 2.5; const Z = Math.cos(a) * 2.5; const enPuerta = o.modo === 'entra' && Math.hypot(q.x, q.z) > 4.6; const tx = enPuerta ? 0 : X; const tz = enPuerta ? 4.4 : Z; const dx = tx - q.x; const dz = tz - q.z; const l = Math.hypot(dx, dz); if (l > 0.15) { q.x += dx / l * 6 * dt; q.z += dz / l * 6 * dt; mirar(o.o, dx, dz, dt); o.v = 5; } else o.v = 0; if (o.modo === 'entra' && l < 0.3 && !enPuerta) { o.modo = 'salva'; chispas.soltar(q.x, 1, q.z, P.oro, 10); cuenta(); } }
          else if (o.modo === 'presa') { w.cab.rotation.x = Math.sin(t * 30) * 0.3; }
          if (o.modo !== 'presa' && o.modo !== 'perdida') q.y = altura(q.x, q.z) + (o.v > 0.5 ? Math.abs(Math.sin(t * 11 + w.fase)) * 0.16 : 0);
          if ((o.balar -= dt) < 0) { o.balar = azar(6, 18); if (q.distanceTo(p) < 16 && o.modo !== 'perdida') j.son.balido(); } }
        const hechas = salvas + perdidas; if (olas === 0 && (t > 14 || hechas >= 1)) { olas = 1; soltarFiera('leon'); } if (olas === 1 && hechas >= 3) { olas = 2; soltarFiera('oso'); } if (olas === 2 && hechas >= 5) { olas = 3; soltarFiera('leon'); soltarFiera('oso'); }
        for (let i = fieras.length - 1; i >= 0; i--) { const x = fieras[i]; const q = x.f.position; const l0 = Math.hypot(q.x, q.z); let vx = 0; let k = 0; let vz = 0;
          if (x.quieto > 0) x.quieto -= dt;
          else if (x.huye || x.presa) { vx = q.x / l0; vz = q.z / l0; k = x.huye ? 9 : 3; if (l0 > 41) { if (x.presa) { x.presa.modo = 'perdida'; x.presa.o.visible = false; perdidas++; cuenta(); j.hud.decir('La fiera se llevó una oveja', 2.4); } e.remove(x.f); fieras.splice(i, 1); continue; } }
          else { const s = rebano.filter((o) => o.modo === 'pasta' || o.modo === 'sigue').sort((a, b) => a.o.position.distanceTo(q) - b.o.position.distanceTo(q))[0]; if (!s) { x.huye = true; continue; } const a = s.o.position; vx = a.x - q.x; vz = a.z - q.z; const l = Math.hypot(vx, vz); vx /= l; vz /= l; k = x.tipo === 'leon' ? 4.1 : 3.3; if (l < 1.5) { x.presa = s; s.modo = 'presa'; j.son.rugido(); j.hud.decir('¡Atrapó una oveja! Golpéalo para que la suelte', 2.6); } }
          if (l0 < 7.5 && !x.huye) { vx += q.x / l0 * 1.4; vz += q.z / l0 * 1.4; }
          q.x += vx * k * dt; q.z += vz * k * dt; q.y = altura(q.x, q.z); if (k) mirar(x.f, vx, vz, dt, 7); trotar(x.f, dt, k); x.f.userData.cuerpo.rotation.z = x.quieto > 0 ? Math.sin(t * 40) * 0.12 : 0;
          if (x.presa) { x.presa.o.position.set(q.x + Math.sin(x.f.rotation.y) * 1.7, q.y + 0.35, q.z + Math.cos(x.f.rotation.y) * 1.7); x.presa.o.rotation.y = x.f.rotation.y + 1.57; } }
        chispas.paso(dt); luz.material.opacity = 0.45 + Math.sin(t * 4) * 0.25; const cerca = rebano.filter((o) => o.modo === 'pasta').sort((a, b) => a.o.position.distanceTo(p) - b.o.position.distanceTo(p));
        j.hud.marcas([...fieras.filter((x) => !x.huye).map((x) => ({ p: x.f.position, y: 2.4, c: 'peligro' })), ...(rebano.some((o) => o.modo === 'sigue') ? [{ p: luz.position, y: 2, c: 'casa', solo: true }] : []), ...cerca.slice(0, 2).map((o) => ({ p: o.o.position, y: 1.6, c: 'oveja', solo: true }))]);
        e.userData.enfocar(p.x, p.z - 5); j.seguir(p.x, p.y + 1.2, p.z - 2.5, [0, 10.5, 13], dt);
        if (!fin && perdidas >= 3) { fin = true; j.perder('Se perdieron tres ovejas. El buen pastor vuelve a intentarlo.'); } else if (!fin && rebano.every((o) => o.modo === 'salva' || o.modo === 'perdida')) { fin = true; j.ganar(3 - perdidas, perdidas ? `Salvaste ${7 - perdidas} de 7 ovejas.` : 'Las siete ovejas están a salvo.'); }
      } };
    function cuentaPronto() { if (salvas === 1) j.hud.decir('Una a salvo. Busca las demás', 2); }
    function golpe(x) { x.vida--; const q = x.f.position; chispas.soltar(q.x, q.y + 1.3, q.z, P.cal, 12, 4); j.son.piedra(); if (x.presa) { x.presa.modo = 'sigue'; x.presa.o.position.y = 0; x.presa = null; j.hud.decir('¡La soltó!', 1.4); } if (x.vida <= 0) { x.huye = true; x.quieto = 0; j.hud.decir(x.tipo === 'leon' ? 'El león huye' : 'El oso huye', 1.8); j.son.rugido(); } else x.quieto = 0.7; }
  },
};
