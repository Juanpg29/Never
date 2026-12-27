// Marcador sobre la escena. Todo entra como texto, nunca como HTML.
import * as T from 'three';
export function crearHud(cam) {
  const $ = (q) => document.querySelector(q); const v = new T.Vector3(); let dicho = 0; let lista = []; const marcas = []; let ultimo = ''; let meta = '';
  const h = {
    meta(t) { meta = t; $('#meta').textContent = t; }, repetir() { $('#meta').textContent = meta; },
    cuenta(l, nombre) { const e = $('#cuenta'); e.setAttribute('aria-label', `${nombre}: ${l.filter((x) => x === 'si').length} de ${l.length}`); e.replaceChildren(...l.map((c) => { const i = document.createElement('i'); if (c) i.className = c; return i; })); },
    marcador(t, m) { $('#puntos').firstElementChild.textContent = t; const e = $('#puntos').lastElementChild; const x = m > 1 ? `×${m}` : ''; if (e.textContent !== x) { e.textContent = x; e.className = ''; void e.offsetWidth; e.className = `m${m}`; } },
    flota(t, x, y, grande) { if ($('#flotas').childElementCount > 14) return; const e = document.createElement('b'); e.textContent = t; if (grande) e.className = 'grande'; e.style.left = `${Math.max(60, Math.min(innerWidth - 60, x))}px`; e.style.top = `${Math.max(110, y)}px`; e.onanimationend = () => e.remove(); setTimeout(() => e.remove(), 1200); $('#flotas').append(e); },
    vidas(n) { $('#vidas').textContent = n > 0 ? `${n} ${n === 1 ? 'vida' : 'vidas'}` : ''; },
    /** Misión en curso y personaje que se controla. */
    quien(t) { $('#vidas').textContent = t; },
    barra(t, x) { const e = $('#barra'); e.hidden = !t; if (t) { if (t !== ultimo) { ultimo = t; e.firstElementChild.textContent = t; } e.lastElementChild.firstElementChild.style.transform = `scaleX(${Math.max(0, Math.min(1, x))})`; e.classList.toggle('alto', /viendo|Tormento/.test(t) && x > 0.6); } else ultimo = ''; },
    carga(x) { $('#accion').style.setProperty('--c', x); $('#accion').classList.toggle('listo', x >= 0.99); },
    decir(t, s = 2, quien) { const e = $('#dicho'); e.replaceChildren(); if (quien) { const b = document.createElement('b'); b.textContent = quien; e.append(b); } e.append(t); e.classList.add('ver'); dicho = s; },
    golpe() { const e = $('#golpe'); e.classList.remove('ver'); void e.offsetWidth; e.classList.add('ver'); },
    marcas(l) { lista = l; },
    paso(dt) { if (dicho > 0 && (dicho -= dt) <= 0) $('#dicho').classList.remove('ver'); const c = $('#marcas'); while (marcas.length < lista.length) { const i = document.createElement('i'); c.append(i); marcas.push(i); } const W = innerWidth; const H = innerHeight;
      marcas.forEach((m, i) => { const q = lista[i]; if (!q) { m.hidden = true; return; } v.set(q.p.x, q.p.y + q.y, q.p.z).project(cam); let x = v.x; let y = v.y; const atras = v.z > 1; if (atras) { x = -x; y = -Math.abs(y) - 1; } const fuera = atras || Math.abs(x) > 0.94 || Math.abs(y) > 0.88; if (q.solo && !fuera && q.c === 'oveja') { m.hidden = true; return; } let a = 0; if (fuera) { const k = Math.max(Math.abs(x) / 0.88, Math.abs(y) / 0.74); x /= k; y /= k; a = Math.atan2(-y * H, x * W) - Math.PI / 2; } m.hidden = false; m.className = q.c; m.style.transform = `translate(${(x + 1) / 2 * W}px,${(1 - y) / 2 * H}px) rotate(${a}rad)`; }); },
    limpiarTextos() { $('#dicho').classList.remove('ver'); h.carga(0); }, limpiar() { lista = []; h.limpiarTextos(); h.barra(null); h.meta(''); h.vidas(0); $('#cuenta').replaceChildren(); $('#flotas').replaceChildren(); },
  };
  return h;
}
