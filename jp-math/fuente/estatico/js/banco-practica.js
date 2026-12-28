// Página del banco: muestra un ejercicio a la vez y recuerda el progreso en este navegador.
import { TIPOS, TEMAS_BANCO, ejercicio, disponibles, total } from './banco.js';
import { mat } from './mat.js';
import { crearChat } from './pista.js';

const CLAVE = 'jpmath-banco', $ = s => document.querySelector(s), LETRAS = 'ABCD', hoy = new Date();
const miles = n => n.toLocaleString('en-US');
let hechos = {}; // código → 1 correcto, 0 incorrecto
try { for (const [k, v] of Object.entries(JSON.parse(localStorage.getItem(CLAVE)) || {})) if (/^[A-H]\d\d-\d{1,4}$/.test(k)) hechos[k] = v ? 1 : 0; } catch { hechos = {}; }
const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(hechos)); } catch { /* sin almacenamiento */ } };
const tema = $('#tema'), nivel = $('#nivel'), modo = $('#modo'), hueco = $('#ejercicio');
const cuantos = new Map(TIPOS.map(t => [t.id, disponibles(t, hoy)]));
let actual = null, vistos = [];

const filtrados = () => TIPOS.filter(t => (!tema.value || (tema.value.length === 1 ? t.tema === tema.value : t.id === tema.value)) && (!nivel.value || t.nivel === Number(nivel.value)));

/** Escoge un ejercicio al azar que cumpla los filtros. Primero el tipo, para que haya variedad. */
function escoger() {
  const tipos = filtrados();
  if (modo.value === 'errores') {
    const l = Object.keys(hechos).filter(k => !hechos[k] && tipos.some(t => k.startsWith(t.id)) && ejercicio(k));
    const otros = l.filter(k => k !== actual?.id), de = otros.length ? otros : l;
    return de.length ? de[Math.floor(Math.random() * de.length)] : null;
  }
  const usados = new Map();
  for (const k of [...Object.keys(hechos), ...vistos]) { const [t, n] = k.split('-'); if (!usados.has(t)) usados.set(t, new Set()); usados.get(t).add(Number(n)); }
  let abiertos = tipos.filter(t => (usados.get(t.id)?.size || 0) < cuantos.get(t.id));
  if (abiertos.length > 1) abiertos = abiertos.filter(t => t.id !== actual?.tipo);
  if (!abiertos.length) return null;
  const t = abiertos[Math.floor(Math.random() * abiertos.length)], u = usados.get(t.id) || new Set(), libres = [];
  for (let n = 1; n <= cuantos.get(t.id); n++) if (!u.has(n)) libres.push(n);
  return `${t.id}-${libres[Math.floor(Math.random() * libres.length)]}`;
}

function resumen() {
  const v = Object.values(hechos), bien = v.filter(Boolean).length;
  $('#cuenta').textContent = v.length ? `${miles(v.length)} respondidos, ${miles(bien)} correctos` : 'Todavía no has respondido ninguno';
  $('#reiniciar').hidden = !v.length;
  const n = filtrados().reduce((s, t) => s + cuantos.get(t.id), 0);
  $('#cantidad').textContent = modo.value === 'errores' ? '' : n ? `${miles(n)} ejercicios con estos filtros` : '';
}

function mostrar(id, enfocar = true) {
  const e = id && ejercicio(id);
  actual = e || actual;
  if (!e) {
    hueco.innerHTML = `<p class="veredicto">${modo.value === 'errores' ? 'No tienes errores por repasar con estos filtros.' : filtrados().length ? 'Respondiste todos los ejercicios de estos filtros.' : 'No hay ejercicios con esa combinación.'} Prueba con otro tema o nivel.</p>`;
    $('#proximo').hidden = true; resumen(); return;
  }
  vistos.push(e.id); $('#proximo').hidden = false;
  const t = TEMAS_BANCO.find(x => x.id === e.tema), repaso = modo.value === 'errores';
  let dada = repaso ? undefined : e.id in hechos ? (hechos[e.id] ? e.r : -1) : undefined, chat = null, malas = [];
  hueco.innerHTML = `<article class="ej"><p class="tema">${t.area}: ${t.n}. ${['', 'Básico', 'Intermedio', 'Avanzado'][e.nivel]}</p><h2 tabindex="-1">${e.nombre} <small>${e.id}</small></h2><p class="enun">${mat(e.p)}</p>
    <div role="group" aria-label="Opciones">${e.o.map((o, k) => `<button type="button" class="op"><b>${LETRAS[k]}</b><span>${mat(o)}</span><span class="marca"></span></button>`).join('')}</div>
    <p class="veredicto" tabindex="-1" role="status"></p><button type="button" class="boton claro pedir">Pedirle ayuda a PiSta</button>
    <details><summary>Solución paso a paso</summary><ol class="solucion">${e.s.map(s => `<li>${mat(s)}</li>`).join('')}</ol></details></article>`;
  const q = s => hueco.querySelector(s), ops = [...hueco.querySelectorAll('.op')];
  const pintar = () => {
    const hecha = dada !== undefined;
    ops.forEach((b, k) => {
      b.disabled = hecha || malas.includes(k);
      b.classList.toggle('bien', hecha && k === e.r);
      b.classList.toggle('mal', malas.includes(k) || hecha && k === dada && k !== e.r);
      b.querySelector('.marca').textContent = malas.includes(k) ? '✗ No es esta' : !hecha ? '' : k === e.r ? '✓ Correcta' : k === dada ? '✗ Tu respuesta' : '';
    });
    q('.veredicto').textContent = !hecha ? (malas.length ? 'Todavía no. Cuéntale a PiSta cómo lo pensaste.' : '') : dada === e.r ? '¡Correcto!' : `Todavía no. La respuesta correcta es ${LETRAS[e.r]}. Repasa los pasos:`;
    q('details').hidden = !!chat; q('details').open = hecha && !chat; // la solución queda oculta mientras se usa PiSta
    q('.pedir').hidden = !!chat || hecha;
  };
  ops.forEach((b, k) => b.addEventListener('click', () => {
    if (chat && k !== e.r) malas.push(k); else { dada = k; hechos[e.id] = k === e.r ? 1 : 0; guardar(); }
    pintar(); resumen(); q('.veredicto').focus({ preventScroll: true });
  }));
  q('.pedir').addEventListener('click', () => {
    chat = crearChat({ ejercicio: e.id, pistas: e.pistas, saludo: 'Hola, soy PiSta. Te ayudo con una pista a la vez, sin decirte la respuesta. ¿Qué has intentado hasta ahora?',
      alCerrar: () => { chat.remove(); chat = null; malas = []; pintar(); (q('.pedir:not([hidden])') || q('.veredicto')).focus(); } });
    q('.ej').append(chat); pintar(); chat.querySelector('textarea').focus();
  });
  pintar(); resumen();
  history.replaceState(null, '', '#' + e.id);
  if (enfocar) { q('h2').focus({ preventScroll: true }); $('#zona').scrollIntoView({ block: 'start' }); }
}

$('#total').textContent = miles(total(hoy));
tema.innerHTML = '<option value="">Todos los temas</option>' + TEMAS_BANCO.map(t => `<optgroup label="${t.area}: ${t.n}"><option value="${t.id}">Todo: ${t.n}</option>${TIPOS.filter(x => x.tema === t.id).map(x => `<option value="${x.id}">${x.n}</option>`).join('')}</optgroup>`).join('');
for (const s of [tema, nivel, modo]) s.addEventListener('change', () => mostrar(escoger(), false));
$('#proximo').onclick = () => mostrar(escoger());
$('#reiniciar').onclick = () => { if (confirm('¿Borrar tu progreso del banco?')) { hechos = {}; vistos = []; guardar(); mostrar(escoger()); } };
/** Solo se abre un enlace directo si ese ejercicio ya está publicado. */
const enlace = () => { const id = location.hash.slice(1), [t, n] = id.split('-'); return Number(n) <= (cuantos.get(t) || 0) && ejercicio(id) ? id : null; };
addEventListener('hashchange', () => { if (enlace()) mostrar(enlace()); });
document.documentElement.classList.add('js');
mostrar(enlace() || escoger(), false);
