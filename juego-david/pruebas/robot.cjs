// Juega las misiones en Chromium con los controles reales. Uso: node pruebas/robot.cjs [desde] [hasta] [puerto]
// Cuarto argumento: dificultad (0, 1 o 2). Quinto, «torpe»: reacciona tarde, para medir cuántos fallos provoca cada nivel.
// Necesita Playwright y el juego servido en http://localhost:<puerto>.
const { chromium } = require('playwright'); const [a = 1, b = 50, puerto = 8124, nivel = 1] = process.argv.slice(2, 6).map(Number); const torpe = process.argv[6] === 'torpe'; let suma = 0;
(async () => {
  const nav = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const p = await nav.newPage({ viewport: { width: 420, height: 300 } }); const err = []; p.on('pageerror', (e) => err.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') err.push(m.text()); }); await p.goto(`http://localhost:${puerto}/`); await p.waitForFunction(() => window.juego && !document.querySelector('#carga'));
  let malas = 0;
  for (let n = a; n <= b; n++) {
    await p.evaluate(([h, nivel]) => { localStorage.setItem('david-campana-v1', JSON.stringify({ hechas: h, paso: 0, ajustes: { nivel } })); }, [n - 1, nivel]); await p.reload(); await p.waitForFunction(() => window.juego && !document.querySelector('#carga'));
    await p.evaluate((m) => { window.juego.mision(m); window.requestAnimationFrame = () => 0; }, n);
    const r = await p.evaluate(async (torpe) => {
      const { juego: g } = window; const A = g.acto; const q = A.prueba; const j = g.j; const dt = 1 / 60; let t = 0; let i0 = -1; let ti = 0; // Sigilo: anticipa las rondas de los guardias unos segundos y elige el camino libre que más acerca a la meta.
      let plan = null; const sigilo = (R, y) => {
        if (plan && plan.act === q.act && t - plan.t < 0.3) return plan.x; const D = 0.3; const N = 12; const fut = []; const gs = R.gu.map((o) => ({ ...o }));
        for (let n = 0; n <= N; n++) { fut.push(gs.map((o) => [o.x, o.z, o.w])); for (const o of gs) for (let m = 0; m < 6; m++) { const h = D / 6; const [bx, bz] = o.r[o.i]; const l = Math.hypot(bx - o.x, bz - o.z); if (o.e > 0) o.e -= h; else if (l < 0.2) { o.i = (o.i + 1) % o.r.length; o.e = R.pausa; } else { const w = Math.atan2(bx - o.x, bz - o.z); o.w += Math.atan2(Math.sin(w - o.w), Math.cos(w - o.w)) * Math.min(1, 5 * h); o.x += Math.sin(w) * R.v * h; o.z += Math.cos(w) * R.v * h; } } }
        const libre = (x, z, n) => x > R.lim[0] && x < R.lim[1] && z > R.lim[2] && z < R.lim[3] && !R.obst.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + 0.5) && fut[n].every(([gx, gz, w]) => { const d = Math.hypot(x - gx, z - gz); const a = Math.atan2(x - gx, z - gz) - w; return d > 1.6 && (d > R.lejos + 0.5 || Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > R.ab + 0.14); });
        let capa = [{ x: y.x, z: y.z, p: null }]; let mejor = null; for (let n = 1; n <= N && capa.length; n++) { const vis = new Map(); for (const c of capa) for (let m = 0; m < 17; m++) { const lento = R.grava.some(([a, b, r]) => Math.hypot(c.x - a, c.z - b) < r + 0.7); const v = m === 16 ? 0 : (lento ? 2.05 : 5.2) * D; const nx = c.x + Math.sin(m * Math.PI / 8) * v; const nz = c.z + Math.cos(m * Math.PI / 8) * v; const kk = `${Math.round(nx * 1.4)},${Math.round(nz * 1.4)}`; if (vis.has(kk) || !libre(nx, nz, n) || !libre((nx + c.x) / 2, (nz + c.z) / 2, n)) continue; const h = { x: nx, z: nz, p: c.p ?? { x: nx, z: nz } }; vis.set(kk, h); const d = Math.hypot(nx - R.meta.x, nz - R.meta.z); if (d < 1.4) { mejor = { d: -99 + n, h }; } else if (n === N && (!mejor || d < mejor.d)) mejor = { d, h }; } if (mejor?.d < -50) break; capa = [...vis.values()]; }
        const g0 = R.grava.some(([a, b, r]) => Math.hypot(y.x - a, y.z - b) < r + 0.7); const m = mejor?.h.p; plan = { act: q.act, t, x: { abajo: g0, palo: m && Math.hypot(m.x - y.x, m.z - y.z) > 0.2 ? [(m.x - y.x) / Math.hypot(m.x - y.x, m.z - y.z), -(m.z - y.z) / Math.hypot(m.x - y.x, m.z - y.z)] : [0, 0] } }; return plan.x;
      };
      const cola = []; let r = 0.06; const botones = document.querySelector('#accion');
      const pulsa = (v) => { if (v && !j.boton.abajo) { if (!botones.hidden) { j.boton.abajo = j.boton.recien = true; } } else if (!v && j.boton.abajo) { j.boton.abajo = false; j.boton.soltado = true; } };
      while (!q.fin && t < 1500) {
        if (q.i !== i0) { i0 = q.i; ti = 0; } ti += dt; t += dt; let x = q.act.ronda ? sigilo(q.act.ronda(), q.k.yo.position) : q.act.bot() ?? {}; if (torpe) { const z = q.guion[q.i].t; cola.push([t, q.i, x]); if (Math.floor(t) !== Math.floor(t - dt)) r = Math.random() * 0.09; const ret = ['SIGILO', 'ESQUIVA', 'CUERDA', 'ESPERA'].includes(z) ? 0.22 + r : r; x = {}; while (cola.length && cola[0][0] <= t - ret) { const w = cola.shift(); if (w[1] === q.i) x = w[2]; } if (cola.length) { const v = cola.ult; if (!Object.keys(x).length && v && v[0] === q.i) x = v[1]; cola.ult = [q.i, x]; } } let mx = 0; let my = 0; const y = q.k.yo.position;
        if (x.ir) { const dx = x.ir.x - y.x; const dz = x.ir.z - y.z; const l = Math.hypot(dx, dz); if (l > 0.3) { mx = dx / l; my = -dz / l; } } if (x.palo) [mx, my] = x.palo; j.mando.x = mx; j.mando.y = my;
        if (x.clic && Math.floor(t * 60) % 6 === 0) { if (x.clic.onclick) x.clic.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
        if ('abajo' in x) pulsa(!!x.abajo); else if (x.boton) pulsa(!j.boton.abajo); else pulsa(false);
        if (Math.floor(t * 60) % 300 === 0 && ti > 100) { const s = q.guion[q.i]; return { mal: `atascado en paso ${q.i} ${s.t} «${s.meta ?? s.texto}» yo=${y.x.toFixed(1)},${y.z.toFixed(1)} bot=${JSON.stringify(x.ir ? { x: x.ir.x, z: x.ir.z } : { ...x, clic: !!x.clic })}` }; }
        A.paso(dt); j.boton.recien = j.boton.soltado = false; if (Math.floor(t * 60) % 1200 === 0) await new Promise((o) => setTimeout(o, 0));
      }
      return { t: Math.round(t), fin: q.fin, fallos: q.k.total, prog: [g.prog.hechas, g.prog.paso] };
    }, torpe).catch((e) => ({ mal: e.message.split('\n')[0] }));
    const bien = r.fin && r.prog[0] === n && r.prog[1] === 0 && !err.length; if (!bien) malas++; suma += r.fallos ?? 0; console.log(`${String(n).padStart(2, '0')} ${bien ? `bien ${r.t} s, ${r.fallos} fallos` : `MAL ${JSON.stringify(r)} ${err.splice(0).slice(0, 2).join(' | ')}`}`);
  }
  console.log(`fallos en total: ${suma}`); await nav.close(); process.exit(malas ? 1 : 0);
})();
