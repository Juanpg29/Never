// Se ejecuta dentro de la página: un jugador automático que usa los mismos controles que una persona.
window.bot = {
  crear(op = {}) {
    const g = window.__juego, j = g.j, E = j.entrada, d2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), b = { eventos: [], max: {}, op };
    const ang = (d) => Math.atan2(Math.sin(d), Math.cos(d)); let ruta = null, fin = null, i = 1, tr = 0;
    const mirar = (p, dt, k = 9) => { const J = j.jugador, o = J.cuerpo.ojo, x = p.x - o.x, y = p.y - o.y, z = p.z - o.z; E.lx = -ang(Math.atan2(-x, -z) - J.yaw) * Math.min(1, k * dt); E.ly = -(Math.atan2(y, Math.hypot(x, z)) - J.pitch) * Math.min(1, k * dt); return Math.abs(E.lx) / Math.min(1, k * dt); };
    const ir = (p, dt, cerca) => { const J = j.jugador; if (d2(p, J.pos) < cerca) { E.my = 0; ruta = null; return true; } tr -= dt; if (!ruta || tr <= 0 || d2(fin, p) > 1) { const r = j.mundo.rejilla.buscar(J.pos.x, J.pos.z, p.x, p.z); if (!r) { b.eventos.push('sin ruta'); return true; } ruta = r; fin = { x: p.x, z: p.z }; i = 1; tr = 2; } while (i < ruta.length - 1 && Math.hypot(ruta[i][0] - J.pos.x, ruta[i][1] - J.pos.z) < 0.5) i++; const q = ruta[Math.min(i, ruta.length - 1)], e = mirar({ x: q[0], y: J.cuerpo.ojo.y - 0.2, z: q[1] }, dt); E.my = e < 0.6 ? 1 : 0.1; E.correr = e < 0.25; const it = j.interaccion(); if (it?.tipo === 'puerta' && !it.obj.meta) j.usar(); b.lento = Math.hypot(J.vel.x, J.vel.z) < 0.3 && e < 0.4 && !J.accion && it?.tipo !== 'puerta' ? (b.lento || 0) + dt : 0; if (b.lento > 1.2) b.ladea = 0.7, b.lado = -(b.lado || 1), b.lento = 0; if (b.ladea > 0) { b.ladea -= dt; E.mx = b.lado; E.my = 0.3; E.correr = false; } return false; };
    b.paso = (dt) => {
      const J = j.jugador; E.usar = E.disparar = false; E.mx = E.my = 0; J.apunta = false; if (!J.activo) { if (!b.pidio) { b.pidio = true; j.senal('ayuda'); } return; } b.pidio = false; if (j.resumen) return;
      let foe = null, md = 45; if (!op.pacifico) for (const a of j.actores) if (a.equipo === 'rival' && a.activo) { const d = a.pos.distanceTo(J.pos); if (d < md * j.ambiente.visibilidad && j.mundo.visible(J.cuerpo.ojo, a.pecho)) { md = d; foe = a; } }
      const caido = j.actores.find((a) => a.equipo === 'alfa' && a !== J && a.salud.caido && !a.salud.fuera);
      if (J.cargador === 0 && J.reserva === 0 && !J.accion) J.cambiar(); if (foe) { J.apunta = md > 5; const e = mirar(foe.pecho, dt, 6); E.disparar = e < 0.05 && J.espera <= 0 && (Math.floor(j.t * 2.5) % 2 === 0); E.mx = Math.sin(j.t * 1.3) > 0 ? 0.7 : -0.7; return; }
      if (caido) { if (J.accion?.tipo === 'asistir') { E.usar = true; mirar(caido.pecho, dt); return; } if (ir(caido.pos, dt, 1.4)) { mirar(caido.pecho, dt); E.usar = true; j.usar(); } return; }
      if (J.cargador < 12) J.recargar(); if (J.vitalidad < 0.6 && J.botiquines) J.curarse();
      const n = j.mision.nucleos.filter((q) => !q.dueno).sort((a, c) => d2(a, J.pos) - d2(c, J.pos))[0]; if (j.mision.asegurados('alfa') < 2 && n) { if (J.accion?.tipo === 'extraer') { E.usar = true; mirar(n, dt); return; } if (ir(n, dt, 1.3)) { mirar(n, dt); E.usar = true; j.usar(); } } else ir({ x: 13.5, z: 37 }, dt, 1.5);
    }; return b;
  },
  correr(seg, op = {}, dt = 1 / 30) { const b = (window.B ||= window.bot.crear(op)), j = window.__juego.j; for (let k = 0; k < seg / dt && !j.resumen; k++) { b.paso(dt); j.simular(dt); op.cada?.(j, k); } return { t: j.t, resumen: j.resumen, eventos: b.eventos }; },
};
