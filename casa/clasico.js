// El diseñador anterior sigue completo; se carga solo cuando se abre.
{
  let listo = null; const carga = u => new Promise((a, b) => { const s = document.createElement('script'); s.src = u; s.onload = a; s.onerror = () => b(new Error(u)); document.body.append(s); }), T = 'https://cdn.jsdelivr.net/npm/three@0.147.0/', ve = c => { document.querySelector('#clasico').hidden = !c; document.querySelector('#estudio').hidden = c; dispatchEvent(new Event('resize')); };
  window.abreClasico = async () => { await window.estudio?.guarda(); ve(true); listo ||= (async () => { for (const u of [T + 'build/three.min.js', T + 'examples/js/controls/OrbitControls.js', T + 'examples/js/geometries/RoundedBoxGeometry.js', 'escena.js', 'plano.js', 'app.js']) await carga(u); })(); try { await listo; } catch (e) { console.error(e); listo = null; ve(false); window.estudio?.ed.aviso('No se pudo abrir. Revisa la conexión.'); } };
  document.querySelector('#v-estudio').onclick = () => ve(false);
}
