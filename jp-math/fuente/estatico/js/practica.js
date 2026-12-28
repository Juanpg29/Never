import { crearChat } from './pista.js';

const CLAVE = 'jpmath-practica';
const tarjetas = [...document.querySelectorAll('.ej')];
const num = document.querySelectorAll('.indice a[data-id]');
const LETRAS = 'ABCD';
let respuestas = {};
try {
  const g = JSON.parse(localStorage.getItem(CLAVE)) || {};
  for (const t of tarjetas) if ([0, 1, 2, 3].includes(g[t.dataset.id])) respuestas[t.dataset.id] = g[t.dataset.id];
} catch { respuestas = {}; }
const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(respuestas)); } catch { /* sin almacenamiento */ } };
let actual = 0;
const tutor = new Map(); // ejercicios con PiSta abierto
const fallidas = new Map(); // opciones incorrectas marcadas mientras se usa PiSta

function pintar(t) {
  const id = t.dataset.id, ok = Number(t.dataset.ok), dada = respuestas[id], hecha = dada !== undefined;
  const conTutor = tutor.has(id), malas = conTutor ? fallidas.get(id) || [] : [];
  t.querySelectorAll('.op').forEach((b, k) => {
    b.disabled = hecha || malas.includes(k);
    b.classList.toggle('bien', hecha && k === ok);
    b.classList.toggle('mal', malas.includes(k) || hecha && k === dada && k !== ok);
    b.querySelector('.marca').textContent = malas.includes(k) ? '✗ No es esta' : !hecha ? '' : k === ok ? '✓ Correcta' : k === dada ? '✗ Tu respuesta' : '';
  });
  t.querySelector('.veredicto').textContent = !hecha ? (malas.length ? 'Todavía no. Cuéntale a PiSta cómo lo pensaste.' : '') : dada === ok ? '¡Correcto!' : `Todavía no. La respuesta correcta es ${LETRAS[ok]}. Repasa los pasos:`;
  // Mientras se usa el tutor, la solución queda oculta.
  t.querySelector('details').hidden = conTutor;
  t.querySelector('details').open = hecha && !conTutor;
  t.querySelector('.pedir').hidden = conTutor || hecha;
  t.querySelector('.otra').hidden = !hecha;
}

function resumen() {
  const ids = Object.keys(respuestas);
  const bien = tarjetas.filter(t => respuestas[t.dataset.id] === Number(t.dataset.ok)).length;
  document.querySelector('#cuenta').textContent = ids.length ? `${ids.length} de ${tarjetas.length} respondidos, ${bien} correctos` : `${tarjetas.length} ejercicios por resolver`;
  document.querySelector('#barra').style.width = ids.length / tarjetas.length * 100 + '%';
  document.querySelector('#reiniciar').hidden = !ids.length;
  num.forEach(a => {
    const t = tarjetas.find(x => x.dataset.id === a.dataset.id), d = respuestas[a.dataset.id];
    a.classList.toggle('bien', d === Number(t.dataset.ok));
    a.classList.toggle('mal', d !== undefined && d !== Number(t.dataset.ok));
    a.setAttribute('aria-label', `Ejercicio ${a.dataset.id}${d === undefined ? '' : d === Number(t.dataset.ok) ? ', correcto' : ', incorrecto'}`);
    if (t === tarjetas[actual]) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
  });
  document.querySelectorAll('.indice [data-tema]').forEach(el => {
    const del = tarjetas.filter(t => t.dataset.tema === el.dataset.tema);
    el.textContent = `${del.filter(t => respuestas[t.dataset.id] === Number(t.dataset.ok)).length}/${del.length}`;
  });
}

function ir(k, enfocar = true) {
  actual = Math.max(0, Math.min(tarjetas.length - 1, k));
  tarjetas.forEach((t, j) => { t.hidden = j !== actual; });
  document.querySelector('#previo').disabled = actual === 0;
  document.querySelector('#proximo').disabled = actual === tarjetas.length - 1;
  resumen();
  if (enfocar) {
    history.replaceState(null, '', '#e' + tarjetas[actual].dataset.id);
    tarjetas[actual].querySelector('h2').focus({ preventScroll: true });
    document.querySelector('.estudio').scrollIntoView({ block: 'start' });
  }
}

tarjetas.forEach(t => {
  t.querySelectorAll('.op').forEach((b, k) => b.addEventListener('click', () => {
    const id = t.dataset.id;
    if (tutor.has(id) && k !== Number(t.dataset.ok)) fallidas.set(id, [...fallidas.get(id) || [], k]);
    else { respuestas[id] = k; guardar(); }
    pintar(t); resumen();
    t.querySelector('.veredicto').focus({ preventScroll: true });
  }));
  t.querySelector('.otra').addEventListener('click', () => {
    delete respuestas[t.dataset.id]; guardar(); pintar(t); resumen(); t.querySelector('.op').focus();
  });
  t.querySelector('.pedir').addEventListener('click', () => {
    const id = t.dataset.id;
    const chat = crearChat({
      ejercicio: Number(id),
      saludo: 'Hola, soy PiSta. Te ayudo con una pista a la vez, sin decirte la respuesta. ¿Qué has intentado hasta ahora?',
      alCerrar: () => { tutor.get(id).remove(); tutor.delete(id); fallidas.delete(id); pintar(t); (t.querySelector('.pedir:not([hidden])') || t.querySelector('.veredicto')).focus(); },
    });
    tutor.set(id, chat); t.append(chat); pintar(t); chat.querySelector('textarea').focus();
  });
  pintar(t);
});
num.forEach(a => a.addEventListener('click', e => {
  e.preventDefault(); ir(tarjetas.findIndex(t => t.dataset.id === a.dataset.id));
  if (matchMedia('(max-width: 860px)').matches) document.querySelector('.indice').open = false;
}));
document.querySelector('#previo').onclick = () => ir(actual - 1);
document.querySelector('#proximo').onclick = () => ir(actual + 1);
document.querySelector('#reiniciar').onclick = () => {
  if (!confirm('¿Borrar tus respuestas y empezar de nuevo?')) return;
  respuestas = {}; guardar(); tutor.forEach(c => c.remove()); tutor.clear(); fallidas.clear(); tarjetas.forEach(pintar); ir(0);
};
const desdeHash = () => tarjetas.findIndex(t => '#e' + t.dataset.id === location.hash);
addEventListener('hashchange', () => { if (desdeHash() >= 0) ir(desdeHash()); });
if (matchMedia('(max-width: 860px)').matches) document.querySelector('.indice').open = false;
document.documentElement.classList.add('js');
const pendiente = tarjetas.findIndex(t => respuestas[t.dataset.id] === undefined);
ir(desdeHash() >= 0 ? desdeHash() : Math.max(0, pendiente), false);
