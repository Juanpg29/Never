import { crearProyector } from './proyector.js';
import { leerVerso, separarPasaje } from './biblia.js';
import { leerCita } from './citas.js';
import { conectar } from './conexion.js';
import { ES_CLAVE, nuevaClave, salaDe } from './sala.js';

const $ = id => document.getElementById(id);
let recientes = [], versos = {};
let ventana = null; // la del proyector, abierta desde aquí

// La clave viene en el enlace de control; si no, la que ya tenía este navegador, o una nueva.
const enlace = location.hash.slice(1);
let clave = ES_CLAVE.test(enlace) ? enlace : localStorage.getItem('clave');
if (!ES_CLAVE.test(clave || '')) clave = nuevaClave();
localStorage.setItem('clave', clave);
history.replaceState(null, '', '/');
addEventListener('hashchange', () => location.reload());
const sala = await salaDe(clave);

function avisar(texto) { $('aviso').textContent = texto || ''; $('aviso').hidden = !texto; }

let biblia = null; // RV1909 completa
const enWeb = () => $('singuardar').value === 'web';
const proyector = crearProyector(id => leerVerso(versos, id), () => enWeb() ? false : biblia, estado => { ultimo = estado; vivo.enviar({ clave, estado }); pintar(estado); });
let ultimo = null; // lo último mostrado, venga de aquí o de otro control
const vivo = conectar(sala, 'control', {
  alRecibir({ estado, pantallas }) {
    if (estado) { ultimo = estado; proyector.adoptar(estado); pintar(estado); }
    if (pantallas !== undefined) $('cuenta').textContent = pantallas === 0 ? 'Sin pantallas abiertas' : pantallas === 1 ? '1 pantalla abierta' : pantallas + ' pantallas abiertas';
  },
  alCambiar: conectado => { if (!conectado) $('cuenta').textContent = 'Reconectando…'; },
});

function decir(texto, voz = false) {
  avisar('');
  const r = proyector.decir(texto, { voz });
  // Hablando, una frase sin cita es lo normal: no se avisa.
  if (r.aviso) avisar(r.aviso); else if (!r.hecho && !voz) avisar('No entendí la cita. Ejemplo: Juan 3:16');
  else if (r.estado?.externo && !(ventana && !ventana.closed)) avisar(`${r.estado.referencia} no está guardado. Pulse «Abrir pantalla» para verlo en RV1960.`);
  return r;
}

$('abrir').onclick = () => {
  ventana = window.open('/pantalla#' + sala, 'pantalla', 'popup,width=1000,height=600');
  if (!ventana) return avisar('Chrome bloqueó la ventana. Permita las ventanas emergentes de esta página.');
  avisar(''); fuera = false; llevar(proyector.estado());
};

let fuera = false;
// Cambia la ventana del proyector entre la pantalla propia y Bible Gateway.
function llevar(e) {
  if (!ventana || ventana.closed) return;
  if (e.externo) { ventana.location.href = e.externo; fuera = true; }
  else if (fuera) { ventana.location.href = location.origin + '/pantalla#' + sala; fuera = false; }
}

function pintar(e) {
  llevar(e);
  $('vista').classList.toggle('vacia', !e.visible);
  $('texto').textContent = e.externo ? 'Abierto en Bible Gateway' : e.visible ? e.versos.map(v => (e.versos.length > 1 ? v.n + ' ' : '') + v.texto).join(' ') : 'Nada en pantalla';
  $('referencia').textContent = e.visible ? `${e.referencia} · ${e.version}` + (e.paginas > 1 ? ` (parte ${e.pagina} de ${e.paginas})` : '') : '';
  if (!e.visible || recientes[0] === e.referencia) return;
  recientes = [e.referencia, ...recientes.filter(x => x !== e.referencia)].slice(0, 8);
  $('recientes').hidden = false;
  $('lista').replaceChildren(...recientes.map(x => {
    const b = document.createElement('button');
    b.textContent = x; b.onclick = () => decir(x);
    return b;
  }));
}

$('escribir').onsubmit = e => {
  e.preventDefault();
  if (decir($('cita').value).hecho) $('cita').value = '';
};
for (const b of document.querySelectorAll('[data-orden]')) b.onclick = () => decir(b.dataset.orden);
addEventListener('keydown', e => {
  if (e.target.closest('input, textarea, select')) return;
  const orden = { ArrowRight: 'siguiente', PageDown: 'siguiente', ArrowLeft: 'anterior', PageUp: 'anterior', Escape: 'limpiar' }[e.key];
  if (orden) { e.preventDefault(); decir(orden); }
});

// ---- Micrófono ----
const Reconocedor = window.SpeechRecognition || window.webkitSpeechRecognition;
let escuchando = false, rec = null;
if (!Reconocedor) {
  $('micro').disabled = true;
  $('oido').textContent = 'Este navegador no reconoce la voz. Abra esta página en Google Chrome o escriba las citas.';
}

function escuchar() {
  rec = new Reconocedor();
  rec.lang = 'es-US'; rec.continuous = true; rec.interimResults = true;
  let espera = null, enviado = '', atendido = -1;
  const mandar = (i, texto, final) => {
    clearTimeout(espera);
    if (i > atendido && texto !== enviado) { enviado = texto; decir(texto, true); }
    if (final) { atendido = i; enviado = ''; }
  };
  rec.onresult = e => {
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const texto = e.results[i][0].transcript.trim(), final = e.results[i].isFinal;
      $('oido').textContent = '«' + texto + '»';
      clearTimeout(espera);
      // Si la frase queda quieta un segundo, no hace falta esperar a que Chrome la cierre.
      if (final) mandar(i, texto, true); else espera = setTimeout(mandar, 1000, i, texto, false);
    }
  };
  rec.onerror = e => {
    if (e.error === 'no-speech' || e.error === 'aborted') return;
    const m = { 'not-allowed': 'Chrome no tiene permiso para usar el micrófono. Actívelo junto a la dirección de la página.', 'audio-capture': 'No se encontró ningún micrófono.', network: 'El reconocimiento de voz necesita internet.' }[e.error];
    avisar(m || 'El micrófono falló (' + e.error + ').');
    if (e.error !== 'network') apagar();
  };
  // Chrome corta la escucha cada cierto tiempo: se reanuda sola.
  rec.onend = () => { if (escuchando) setTimeout(() => { if (escuchando) escuchar(); }, 300); };
  rec.start();
}
function apagar() {
  escuchando = false; rec?.abort();
  $('micro').textContent = 'Encender micrófono'; $('micro').setAttribute('aria-pressed', 'false');
}
$('micro').onclick = () => {
  if (escuchando) return apagar();
  escuchando = true; avisar('');
  $('micro').textContent = 'Escuchando. Toque para apagar'; $('micro').setAttribute('aria-pressed', 'true');
  escuchar();
};

async function pedir(dato) {
  try {
    const r = await fetch(`/api/${sala}/versos`, { method: dato ? 'POST' : 'GET', headers: { 'x-clave': clave }, body: dato && JSON.stringify(dato) });
    return await r.json();
  } catch { return { aviso: 'No hay conexión. Inténtelo de nuevo.' }; }
}
$('guardar').onsubmit = async e => {
  e.preventDefault();
  const decirlo = t => { $('guardado').textContent = t; };
  const c = leerCita($('nueva').value);
  if (!c || c.error || c.soloCapitulo) return decirlo(c?.error || 'Escriba la cita con versículo. Ejemplo: Romanos 8:28-29');
  const partes = separarPasaje($('pasaje').value, c.desde, c.hasta);
  if (!partes) return decirlo(c.hasta > c.desde ? 'Pegue el pasaje con el número delante de cada versículo.' : 'Pegue el texto del versículo.');
  const nuevos = Object.fromEntries(partes.map((p, i) => [`${c.libro.id}.${c.cap}.${c.desde + i}`, p]));
  const r = await pedir(nuevos);
  if (!r.hecho) return decirlo(r.aviso);
  Object.assign(versos, nuevos);
  decirlo(`Guardado ${$('nueva').value}. Hay ${r.total} versículos.`);
  $('nueva').value = ''; $('pasaje').value = '';
};

// ---- Enlaces y arranque ----
$('e-obs').value = `${location.origin}/obs#${sala}`;
$('e-pantalla').value = `${location.origin}/pantalla#${sala}`;
$('e-control').value = `${location.origin}/#${clave}`;
for (const b of document.querySelectorAll('[data-copiar]')) b.onclick = async () => {
  $(b.dataset.copiar).select();
  try { await navigator.clipboard.writeText($(b.dataset.copiar).value); b.textContent = 'Copiado'; } catch { /* queda seleccionado para copiarlo a mano */ }
};

$('singuardar').value = localStorage.getItem('singuardar') === 'web' ? 'web' : 'app';
$('singuardar').onchange = () => localStorage.setItem('singuardar', $('singuardar').value);
async function cargarBiblia() {
  try {
    const r = await fetch('/rv1909.json');
    if (!r.ok) throw new Error(r.status);
    biblia = await r.json();
    if (ultimo) proyector.adoptar(ultimo);
  } catch { setTimeout(cargarBiblia, 3000); }
}
cargarBiblia();

async function cargarVersos() {
  const r = await pedir();
  if (r.aviso) { setTimeout(cargarVersos, 3000); return; }
  versos = { ...r, ...versos };
  if (ultimo) proyector.adoptar(ultimo);
}
cargarVersos();
