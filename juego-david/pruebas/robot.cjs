// Juega las misiones en Chromium con los controles reales. Uso: node pruebas/robot.cjs [desde] [hasta] [puerto]
// Necesita Playwright y el juego servido en http://localhost:<puerto>.
const { chromium } = require('playwright'); const [a = 1, b = 50, puerto = 8124] = process.argv.slice(2).map(Number);
(async () => {
  const nav = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const p = await nav.newPage({ viewport: { width: 420, height: 300 } }); const err = []; p.on('pageerror', (e) => err.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') err.push(m.text()); }); await p.goto(`http://localhost:${puerto}/`); await p.waitForFunction(() => window.juego && !document.querySelector('#carga'));
  let malas = 0;
  for (let n = a; n <= b; n++) {
    await p.evaluate((h) => { localStorage.setItem('david-campana-v1', JSON.stringify({ hechas: h, paso: 0 })); }, n - 1); await p.reload(); await p.waitForFunction(() => window.juego && !document.querySelector('#carga'));
    await p.evaluate((m) => { window.juego.mision(m); window.requestAnimationFrame = () => 0; }, n);
    const r = await p.evaluate(async () => {
      const { juego: g } = window; const A = g.acto; const q = A.prueba; const j = g.j; const dt = 1 / 60; let t = 0; let i0 = -1; let ti = 0; const largo = []; const botones = document.querySelector('#accion');
      const pulsa = (v) => { if (v && !j.boton.abajo) { if (!botones.hidden) { j.boton.abajo = j.boton.recien = true; } } else if (!v && j.boton.abajo) { j.boton.abajo = false; j.boton.soltado = true; } };
      while (!q.fin && t < 1500) {
        if (q.i !== i0) { i0 = q.i; ti = 0; } ti += dt; t += dt; const x = q.act.bot() ?? {}; let mx = 0; let my = 0; const y = q.k.yo.position;
        if (x.ir) { const dx = x.ir.x - y.x; const dz = x.ir.z - y.z; const l = Math.hypot(dx, dz); if (l > 0.3) { mx = dx / l; my = -dz / l; } } if (x.palo) [mx, my] = x.palo; j.mando.x = mx; j.mando.y = my;
        if (x.clic && Math.floor(t * 60) % 6 === 0) { if (x.clic.onclick) x.clic.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
        if ('abajo' in x) pulsa(!!x.abajo); else if (x.boton) pulsa(!j.boton.abajo); else pulsa(false);
        if (Math.floor(t * 60) % 300 === 0 && ti > 100) { const s = q.guion[q.i]; return { mal: `atascado en paso ${q.i} ${s.t} «${s.meta ?? s.texto}» yo=${y.x.toFixed(1)},${y.z.toFixed(1)} bot=${JSON.stringify(x.ir ? { x: x.ir.x, z: x.ir.z } : { ...x, clic: !!x.clic })}` }; }
        A.paso(dt); j.boton.recien = j.boton.soltado = false; if (Math.floor(t * 60) % 1200 === 0) await new Promise((o) => setTimeout(o, 0));
      }
      return { t: Math.round(t), fin: q.fin, prog: [g.prog.hechas, g.prog.paso] };
    }).catch((e) => ({ mal: e.message.split('\n')[0] }));
    const bien = r.fin && r.prog[0] === n && r.prog[1] === 0 && !err.length; if (!bien) malas++; console.log(`${String(n).padStart(2, '0')} ${bien ? `bien ${r.t} s` : `MAL ${JSON.stringify(r)} ${err.splice(0).slice(0, 2).join(' | ')}`}`);
  }
  await nav.close(); process.exit(malas ? 1 : 0);
})();
