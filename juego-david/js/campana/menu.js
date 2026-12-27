// Pantallas de la campaña: misiones, pasajes, ajustes, entrada, cierre y final. Todo sale del catálogo.
import { ACTOS, EDICION, MISIONES } from './catalogo.js';
import { GUIONES } from './guiones.js';
import { AYUDA } from './ayuda.js';

const ROM = ['I', 'II', 'III', 'IV', 'V']; const dos = (n) => String(n).padStart(2, '0'); const uno = (t) => `${t[0].toUpperCase()}${t.slice(1)}`;
const enlaces = (m) => (m.urls ?? [m.url]).map((u, i, l) => `<a href="${u}" target="_blank" rel="noopener">Abrir ${l.length > 1 ? `el capítulo ${m.cap + i}` : 'el capítulo'} en ${EDICION}</a>`).join('');
/** Mecánicas que aparecen por primera vez en la campaña; se explican antes de jugar. */
export const nuevas = (n) => { const antes = new Set(); for (let i = 1; i < n; i++) for (const s of GUIONES[i]) antes.add(s.t); return [...new Set(GUIONES[n].map((s) => s.t))].filter((t) => AYUDA[t] && !antes.has(t)); };

export function crearMenu({ prog, abrir, $, son, inicio, jugar, desafios, vibra }) {
  const cada = (q, f) => document.querySelector('#hoja').querySelectorAll(q).forEach((b) => { b.onclick = () => { son.abrir(); son.toque(); f(b); }; });
  const avance = () => `<div class="avance" role="img" aria-label="${prog.hechas} de 50 misiones">${ACTOS.map((_, a) => `<span>${Array.from({ length: 10 }, (_x, i) => `<i class="${a * 10 + i < prog.hechas ? 'si' : a * 10 + i === prog.hechas ? 'ya' : ''}"></i>`).join('')}</span>`).join('')}</div>`;
  const menu = {
    avance,
    misiones(sel = prog.actual) {
      const m = MISIONES[sel - 1]; const hecha = prog.hecha(sel); const enCurso = !hecha && prog.paso > 0;
      abrir(`<h2>Misiones</h2><p>${prog.hechas} de 50 completadas</p>${ACTOS.map((t, a) => { const ve = prog.abierta(a * 10 + 1); return `<section class="acto"><h3>Acto ${ROM[a]}${ve ? `. ${t}` : ''}</h3><div>${Array.from({ length: 10 }, (_, i) => { const n = a * 10 + i + 1; const si = prog.abierta(n); return `<button type="button" data-n="${n}" class="${prog.hecha(n) ? 'si' : ''}"${si ? ` aria-pressed="${n === sel}" aria-label="Misión ${n}: ${MISIONES[n - 1].titulo}"` : ` disabled aria-label="Misión ${n}, bloqueada"`}>${n}</button>`; }).join('')}</div></section>`; }).join('')}<div class="ficha"><b>${dos(m.id)}. ${m.titulo}</b><span>${m.pasaje}. ${m.lugar}</span><div class="filas"><button class="fuerte" id="ir">${hecha ? 'Repetir' : enCurso ? 'Continuar' : 'Jugar'}</button><button class="suave" id="volver">Inicio</button></div></div>`, 'lista');
      cada('[data-n]', (b) => { const y = $('#hoja').scrollTop; menu.misiones(+b.dataset.n); $('#hoja').scrollTop = y; $(`[data-n="${b.dataset.n}"]`)?.focus({ preventScroll: true }); }); cada('#ir', () => menu.entrada(sel)); cada('#volver', inicio);
    },
    pasajes() {
      const l = MISIONES.filter((m) => prog.hecha(m.id));
      abrir(`<h2>Pasajes</h2><p>${l.length ? 'Las escenas que ya jugaste, con su referencia.' : 'Aquí aparecerá el pasaje de cada misión que completes.'}</p><div class="indice">${l.map((m) => `<button type="button" data-p="${m.id}"><b>${dos(m.id)}. ${m.titulo}</b><span>${m.pasaje}</span></button>`).join('')}</div><div class="filas"><button class="${l.length ? 'suave' : 'fuerte'}" id="volver">Inicio</button></div>`, 'lista');
      cada('[data-p]', (b) => menu.pasaje(+b.dataset.p, menu.pasajes)); cada('#volver', inicio);
    },
    pasaje(n, volver) {
      const m = MISIONES[n - 1];
      abrir(`<p class="lugar">${m.pasaje}</p><h2>${m.titulo}</h2><h3>Qué relata la Biblia</h3><ol class="hechos">${m.hechos.map((h) => `<li>${h}.</li>`).join('')}</ol><h3>Qué se recreó para jugar</h3><p>${m.recreado}</p><h3>Dónde leerlo</h3><p>${m.pasaje}, ${EDICION}. El resumen usa palabras propias y está pendiente de cotejo con esa edición.</p><p class="enlaces">${enlaces(m)}</p><div class="filas"><button class="fuerte" id="volver">Volver</button></div>`, 'lista'); $('#hoja').scrollTop = 0; cada('#volver', volver);
    },
    entrada(n) {
      const m = MISIONES[n - 1]; const sigue = !prog.hecha(n) && prog.paso > 0; jugar.preparar(n);
      const nu = nuevas(n).slice(0, 4); abrir(`<p class="lugar">Acto ${ROM[m.acto - 1]}. Misión ${dos(n)} de 50</p><h2>${m.titulo}</h2><p>${m.lugar}. ${m.pasaje}.</p>${nu.length ? `<ul>${nu.map((t) => `<li>${AYUDA[t]}</li>`).join('')}</ul>` : `<p>${uno(m.juego.toLowerCase())}.</p>`}<div class="filas"><button class="fuerte" id="jugar">${sigue ? 'Continuar' : 'Jugar'}</button>${sigue ? '<button class="suave" id="cero">Desde el principio</button>' : ''}<button class="suave" id="volver">Inicio</button></div>`);
      cada('#jugar', () => jugar.empezar()); cada('#cero', () => { jugar.preparar(n, 0); jugar.empezar(); }); cada('#volver', inicio);
    },
    cierre(n, nueva) {
      const m = MISIONES[n - 1]; const acto = nueva && n % 10 === 0; const ultima = n === 50;
      abrir(`${m.sobria ? '' : avance()}<h2>${m.titulo}</h2><p>${nueva ? `Misión ${n} de 50 completada.` : 'Misión repetida. Tu avance sigue igual.'}${acto ? ` Terminaste el acto ${ROM[m.acto - 1]}.` : ''}</p><p>${m.pasaje}</p><div class="filas"><button class="fuerte" id="sigue">Continuar</button><button class="suave" id="ver">Ver el pasaje</button><button class="suave" id="volver">Inicio</button></div>`, m.sobria ? '' : 'gano');
      cada('#sigue', () => { if (ultima) menu.final(); else if (nueva) menu.entrada(n + 1); else menu.misiones(Math.min(50, n + 1)); }); cada('#ver', () => menu.pasaje(n, () => menu.cierre(n, nueva))); cada('#volver', inicio);
    },
    final() {
      jugar.fondo(); abrir(`${avance()}<h2>De Belén al trono</h2><p>Completaste las 50 misiones. El relato va de 1 Samuel 16:1 a 1 Reyes 2:12, desde que Samuel buscó al menor de los hijos de Isaí hasta que Salomón se sentó en el trono de David.</p><h3>Créditos</h3><p>Narración adaptada, con referencias de la Reina-Valera 1960. El juego no reproduce el texto de la edición. Gráficos con Three.js, licencia MIT. Tipografías Suez One y Mona Sans, licencia OFL. Música y sonidos creados para el juego.</p><div class="filas"><button class="fuerte" id="indice">Índice de pasajes</button><button class="suave" id="repetir">Repetir misiones</button><button class="suave" id="volver">Inicio</button></div>`, 'gano lista'); cada('#indice', menu.pasajes); cada('#repetir', () => menu.misiones(1)); cada('#volver', inicio);
    },
    ajustes(volver = inicio) {
      const a = prog.ajustes; const L = [['precision', 'Precisión asistida', 'Marcas más amplias y señales más largas'], ['sinTiempo', 'Sin prisa en la música', 'La lira espera tu respuesta'], ['dosPulsos', 'Dos pulsaciones', 'Pulsa para empezar y otra vez para soltar'], ['quieta', 'Menos movimiento de cámara', 'Sin sacudidas ni pausas de impacto'], ['vibra', 'Vibración', 'En teléfonos que la admiten']];
      abrir(`<h2>Ajustes</h2><div class="ajustes"><div class="sens"><b id="tn">Dificultad</b><div role="group" aria-labelledby="tn">${['Serena', 'Difícil', 'Muy difícil'].map((t, v) => `<button type="button" data-d="${v}" aria-pressed="${a.nivel === v}">${t}</button>`).join('')}</div></div>${L.map(([id, t, d]) => `<button type="button" role="switch" data-a="${id}" aria-checked="${!!a[id]}"><b>${t}</b><span>${d}</span><i></i></button>`).join('')}<div class="sens"><b id="ts">Sensibilidad</b><div role="group" aria-labelledby="ts">${[[0.65, 'Baja'], [1, 'Media'], [1.45, 'Alta']].map(([v, t]) => `<button type="button" data-s="${v}" aria-pressed="${a.sens === v}">${t}</button>`).join('')}</div></div></div><div class="filas"><button class="fuerte" id="volver">Listo</button></div>`, 'lista');
      cada('[data-a]', (b) => { a[b.dataset.a] = !a[b.dataset.a]; b.setAttribute('aria-checked', String(a[b.dataset.a])); prog.guarda(); if (b.dataset.a === 'vibra' && a.vibra) vibra(30); }); cada('[data-d]', (b) => { a.nivel = +b.dataset.d; prog.guarda(); $('#hoja').querySelectorAll('[data-d]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }); cada('[data-s]', (b) => { a.sens = +b.dataset.s; prog.guarda(); $('#hoja').querySelectorAll('[data-s]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }); cada('#volver', volver);
    },
    desafios,
  };
  return menu;
}
