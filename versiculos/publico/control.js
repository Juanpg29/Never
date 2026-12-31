import { crearProyector } from './proyector.js';
import { fotosDe } from './programa.js';
import { leerVerso, separarPasaje } from './biblia.js';
import { LIBROS, esContinuacion, interpretar, leerCita } from './citas.js';
import { abrirPantalla, abrirSala, crear, encoger } from './comun.js';
import { conectar } from './conexion.js';
import { completar, completarDirecto, letrasPorParte } from './estilo.js';
import { LARGOS } from './largos.js';
import { nuevaClave, salaDe } from './sala.js';

const $ = id => document.getElementById(id);
const recordar = (campo, valores) => {
  const v = localStorage.getItem(campo);
  $(campo).value = valores.includes(v) ? v : valores[0];
  $(campo).addEventListener('change', () => localStorage.setItem(campo, $(campo).value));
};

// ---- Sala ----
const { clave, sala, pedir } = await abrirSala();
async function cambiar(dato) {
  const r = await pedir('datos', { method: 'POST', body: JSON.stringify(dato) });
  if (r.hecho) recibirDatos(r.datos);
  return r;
}

// ---- Lo que se muestra ----
let datos = { versos: {}, lista: [], estilo: completar(), directo: completarDirecto() };
let biblia = null, ultimo = null, recientes = [], sugeridas = [], puesto = -1;
let ventana = null, fuera = false; // la del proyector, abierta desde aquí
const abierta = () => ventana && !ventana.closed;
recordar('modo', ['auto', 'confirmar']);
recordar('singuardar', ['app', 'web']);

const proyector = crearProyector(
  id => leerVerso(datos.versos, id), () => biblia,
  () => ({ web: $('singuardar').value === 'web', antiguo: datos.estilo.ortografia === 'antigua', letras: letrasPorParte(datos.estilo) }),
  estado => { ultimo = estado; vivo.enviar({ clave, estado }); pintar(estado); });
const vivo = conectar(sala, 'control', {
  alRecibir(m) {
    if (m.datos) recibirDatos(m.datos);
    if (m.estado) { ultimo = m.estado; proyector.adoptar(m.estado); pintar(m.estado); }
    if (m.pantallas !== undefined) $('cuenta').textContent = m.pantallas === 0 ? 'Sin pantallas abiertas' : m.pantallas === 1 ? '1 pantalla abierta' : m.pantallas + ' pantallas abiertas';
  },
  alCambiar: conectado => { if (!conectado) $('cuenta').textContent = 'Reconectando…'; },
});

function avisar(texto) { $('aviso').textContent = texto || ''; $('aviso').hidden = !texto; }

function sugerir(citas) {
  sugeridas = [...new Set([...citas, ...(citas.length ? sugeridas : [])])].slice(0, 3);
  $('sugerencias').hidden = !sugeridas.length;
  $('opciones').replaceChildren(
    ...sugeridas.map(c => crear('button', { textContent: c, onclick: () => decir(c) })),
    crear('button', { textContent: 'No', onclick: () => sugerir([]) }));
}

function decir(texto, voz = false) {
  const r = proyector.decir(texto, { voz, confirmar: $('modo').value === 'confirmar' });
  if (r.hecho) {
    sugerir([]);
    avisar(r.estado.externo && !abierta() ? `${r.estado.referencia} está solo en la web. Pulse «Abrir pantalla» para verlo en RV1960.` : '');
  } else if (r.sugerencias) { avisar(r.aviso); sugerir(r.sugerencias); }
  else if (r.aviso) avisar(r.aviso);
  else if (!voz) avisar('No entendí la cita. Ejemplo: Juan 3:16'); // hablando, una frase sin cita es lo normal
  return r;
}

$('abrir').onclick = async () => {
  ventana = await abrirPantalla(sala);
  if (!ventana) return avisar('Chrome bloqueó la ventana. Permita las ventanas emergentes de esta página.');
  avisar(''); fuera = false; llevar(proyector.estado());
};
// Cambia la ventana del proyector entre la pantalla propia y Bible Gateway.
function llevar(e) {
  if (!abierta()) return;
  if (e.externo) { ventana.location.href = e.externo; fuera = true; }
  else if (fuera) { ventana.location.href = location.origin + '/pantalla#' + sala; fuera = false; }
}

function pintar(e) {
  llevar(e);
  $('vista').classList.toggle('vacia', !e.visible);
  $('texto').textContent = e.lamina ? [e.lamina.titulo, e.lamina.texto].filter(Boolean).join('. ') || e.referencia : e.externo ? 'Abierto en Bible Gateway' : e.visible ? e.versos.map(v => (e.versos.length > 1 ? (v.num ?? v.n) + ' ' : '') + v.texto).join(' ') : 'Nada en pantalla';
  $('referencia').textContent = e.lamina ? 'Desde «Presentar»' : e.visible ? `${e.referencia} · ${e.version}` + (e.paginas > 1 ? ` (parte ${e.pagina} de ${e.paginas})` : '') : '';
  if (!e.visible || !e.cita || recientes[0] === e.cita) return;
  recientes = [e.cita, ...recientes.filter(x => x !== e.cita)].slice(0, 8);
  $('recientes').hidden = false;
  $('cajarecientes').replaceChildren(...recientes.map(x => crear('button', { textContent: x, onclick: () => decir(x) })));
}

$('escribir').onsubmit = e => {
  e.preventDefault();
  if (decir($('cita').value).hecho) $('cita').value = '';
};
for (const b of document.querySelectorAll('[data-orden]')) b.onclick = () => decir(b.dataset.orden);
addEventListener('keydown', e => {
  if (e.target.closest('input, textarea, select') || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Enter' && sugeridas.length && !e.target.closest('button, a, summary')) { e.preventDefault(); decir(sugeridas[0]); return; }
  const orden = { ArrowRight: 'siguiente', PageDown: 'siguiente', ArrowLeft: 'anterior', PageUp: 'anterior', Escape: 'limpiar' }[e.key];
  if (orden) { e.preventDefault(); decir(orden); }
});

// Un control de presentaciones, con la ventana del proyector delante.
addEventListener('message', e => { const k = e.origin === location.origin && e.data?.tecla; if (k) decir(/Right|Down/.test(k) ? 'siguiente' : 'anterior'); });

// ---- Micrófono ----
const Reconocedor = window.SpeechRecognition || window.webkitSpeechRecognition;
let escuchando = false, rec = null, bloqueo = null;
let previa = { texto: '', hora: 0 }; // "Juan tres" ... pausa ... "dieciséis"
if (!Reconocedor) {
  $('micro').disabled = true;
  $('oido').textContent = 'Este navegador no reconoce la voz. Abra esta página en Google Chrome o escriba las citas.';
}

function oir(texto, final) {
  const junto = Date.now() - previa.hora < 7000 && esContinuacion(texto) ? `${previa.texto} ${texto}` : texto;
  decir(junto, true);
  if (!final) return;
  const p = interpretar(junto, { voz: true });
  previa = p?.soloCapitulo ? { texto: junto, hora: Date.now() } : { texto: '', hora: 0 };
}

function escuchar() {
  rec = new Reconocedor();
  rec.lang = 'es-US'; rec.continuous = true; rec.interimResults = true;
  let espera = null, enviado = '', atendido = -1;
  const mandar = (i, texto, final) => {
    clearTimeout(espera);
    if (i <= atendido) return;
    if (texto !== enviado || final) {
      // Al cerrarse la frase solo se repite si cambió; si no, basta con recordarla.
      if (texto !== enviado) oir(texto, final);
      else if (interpretar(texto, { voz: true })?.soloCapitulo) previa = { texto, hora: Date.now() };
      enviado = texto;
    }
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
  // Enseguida, para no perder palabras; más despacio si se está cortando al empezar.
  const empezo = Date.now(), mio = rec;
  rec.onend = () => { if (escuchando && rec === mio) setTimeout(() => { if (escuchando && rec === mio) escuchar(); }, Date.now() - empezo > 3000 ? 30 : 1000); };
  try { rec.start(); } catch { mio.onend(); }
}
const despierta = () => { if (escuchando) navigator.wakeLock?.request('screen').then(b => { bloqueo = b; }, () => {}); };
document.addEventListener('visibilitychange', () => { if (!document.hidden) despierta(); });
function apagar() {
  escuchando = false; rec?.abort(); bloqueo?.release().catch(() => {}); bloqueo = null;
  $('micro').textContent = 'Encender micrófono'; $('micro').setAttribute('aria-pressed', 'false');
}
$('micro').onclick = () => {
  if (escuchando) return apagar();
  escuchando = true; avisar(''); despierta();
  $('micro').textContent = 'Escuchando. Toque para apagar'; $('micro').setAttribute('aria-pressed', 'true');
  escuchar();
};

// ---- En vivo ----
const NOTAS = {
  entrada: 'Se ve el video del logo. Los versículos no salen en OBS hasta que cambie.',
  banner: 'Se ve el banner abajo. Al mostrar un versículo se aparta y luego vuelve.',
  camara: 'Se ve la cámara, y los versículos cuando los muestre.',
};
function pintarDirecto() {
  const d = datos.directo;
  for (const b of document.querySelectorAll('[data-escena]')) b.setAttribute('aria-pressed', String(b.dataset.escena === d.escena));
  $('notaescena').textContent = NOTAS[d.escena];
  // No se pisa lo que alguien está escribiendo.
  if ($('directo').contains(document.activeElement)) return;
  $('d-nombre').value = d.nombre; $('d-lineas').value = d.lineas.join('\n'); $('d-entrada').value = d.entrada;
}
for (const b of document.querySelectorAll('[data-escena]')) b.onclick = async () => {
  const r = await cambiar({ directo: { ...datos.directo, escena: b.dataset.escena } });
  avisar(r.hecho ? '' : r.aviso);
};
$('directo').onsubmit = async e => {
  e.preventDefault();
  const r = await cambiar({ directo: { escena: datos.directo.escena, nombre: $('d-nombre').value, lineas: $('d-lineas').value.split('\n'), entrada: $('d-entrada').value } });
  $('estadodirecto').textContent = r.hecho ? 'Guardado. Ya se ve en OBS.' : r.aviso;
};

// ---- Lista del culto ----
function mostrarDeLista(i) {
  if (!datos.lista[i]) return;
  if (decir(datos.lista[i]).hecho) { puesto = i; pintarLista(); }
}
function pintarLista() {
  const { lista } = datos;
  if (puesto >= lista.length) puesto = -1;
  $('listavacia').hidden = lista.length > 0;
  $('siguientelista').hidden = !lista.length;
  $('siguientelista').disabled = puesto >= lista.length - 1;
  const mover = (i, d) => { const n = [...lista]; [n[i], n[i + d]] = [n[i + d], n[i]]; if (puesto === i) puesto = i + d; else if (puesto === i + d) puesto = i; return guardarLista(n); };
  $('lista').replaceChildren(...lista.map((c, i) => {
    const li = crear('li', {},
      crear('button', { textContent: c, onclick: () => mostrarDeLista(i) }),
      crear('button', { textContent: '↑', ariaLabel: `Subir ${c}`, disabled: i === 0, onclick: () => mover(i, -1) }),
      crear('button', { textContent: '↓', ariaLabel: `Bajar ${c}`, disabled: i === lista.length - 1, onclick: () => mover(i, 1) }),
      crear('button', { textContent: 'Quitar', ariaLabel: `Quitar ${c} de la lista`, onclick: () => { if (puesto >= i) puesto--; guardarLista(lista.filter((_, k) => k !== i)); } }));
    if (i === puesto) li.setAttribute('aria-current', 'true');
    return li;
  }));
}
async function guardarLista(lista) {
  const r = await cambiar({ lista });
  if (!r.hecho) avisar(r.aviso);
  return r;
}
$('siguientelista').onclick = () => mostrarDeLista(puesto + 1);
$('anadir').onsubmit = async e => {
  e.preventDefault();
  const c = leerCita($('paralista').value);
  if (!c || c.error) return avisar(c?.error || 'No entendí la cita. Ejemplo: Juan 3:16');
  const largos = LARGOS[c.libro.id];
  if (c.desde > largos[c.cap - 1]) return avisar(`${c.libro.nombre} ${c.cap} termina en el versículo ${largos[c.cap - 1]}.`);
  const fin = Math.min(c.hasta, largos[c.capFin - 1]);
  const cita = `${c.libro.nombre} ${c.cap}` + (c.soloCapitulo ? '' : `:${c.desde}` + (c.capFin > c.cap ? `-${c.capFin}:${fin}` : fin > c.desde ? `-${fin}` : ''));
  if ((await guardarLista([...datos.lista, cita])).hecho) { $('paralista').value = ''; avisar(''); }
};

// ---- Versículos guardados en RV1960 ----
// Agrupa los seguidos: Romanos 8:28-29.
function grupos() {
  const orden = Object.fromEntries(LIBROS.map((l, i) => [l.id, i]));
  const todos = Object.keys(datos.versos).map(id => { const [l, c, n] = id.split('.'); return { id, l, c: Number(c), n: Number(n) }; })
    .filter(v => v.l in orden).sort((a, b) => orden[a.l] - orden[b.l] || a.c - b.c || a.n - b.n);
  const r = [];
  for (const v of todos) {
    const g = r.at(-1), u = g?.at(-1);
    if (u && u.l === v.l && u.c === v.c && u.n + 1 === v.n) g.push(v); else r.push([v]);
  }
  return r.map(g => ({ ids: g.map(v => v.id), numeros: g.map(v => v.n), cita: `${LIBROS[orden[g[0].l]].nombre} ${g[0].c}:${g[0].n}${g.length > 1 ? `-${g.at(-1).n}` : ''}` }));
}
let editando = null;
function pintarGuardados() {
  $('total').textContent = `(${Object.keys(datos.versos).length} de 500)`;
  $('guardados').replaceChildren(...grupos().map(g => {
    const texto = g.ids.map(id => datos.versos[id]).join(' ');
    return crear('li', {},
      crear('span', {}, g.cita, crear('small', { textContent: texto.length > 90 ? texto.slice(0, 90) + '…' : texto })),
      crear('button', { textContent: 'Editar', ariaLabel: `Editar ${g.cita}`, onclick: () => {
        editando = g.ids;
        $('nueva').value = g.cita;
        $('pasaje').value = g.ids.length > 1 ? g.ids.map((id, i) => `${g.numeros[i]} ${datos.versos[id]}`).join('\n') : datos.versos[g.ids[0]];
        $('guardado').textContent = `Editando ${g.cita}.`;
        $('pasaje').focus();
      } }),
      crear('button', { textContent: 'Borrar', ariaLabel: `Borrar ${g.cita}`, onclick: async () => {
        if (!confirm(`¿Borrar ${g.cita} de los guardados en RV1960?`)) return;
        const r = await cambiar({ borrar: g.ids });
        $('guardado').textContent = r.hecho ? `Borrado ${g.cita}.` : r.aviso;
      } }));
  }));
}
$('nueva').oninput = () => {
  const c = leerCita($('nueva').value);
  if (c && !c.error) $('buscar1960').href = `https://www.biblegateway.com/passage/?search=${encodeURIComponent($('nueva').value)}&version=RVR1960`;
};
$('guardar').onsubmit = async e => {
  e.preventDefault();
  const contar = t => { $('guardado').textContent = t; };
  const cita = $('nueva').value, c = leerCita(cita);
  if (!c || c.error || c.soloCapitulo) return contar(c?.error || 'Escriba la cita con versículo. Ejemplo: Romanos 8:28-29');
  const ultimoVerso = LARGOS[c.libro.id][c.cap - 1];
  if (c.capFin !== c.cap) return contar('Guarde cada capítulo por separado.');
  if (c.desde > ultimoVerso) return contar(`${c.libro.nombre} ${c.cap} termina en el versículo ${ultimoVerso}.`);
  const partes = separarPasaje($('pasaje').value, c.desde, Math.min(c.hasta, ultimoVerso));
  if (!partes) return contar(c.hasta > c.desde ? 'Pegue el pasaje con el número delante de cada versículo.' : 'Pegue el texto del versículo.');
  const guardar = Object.fromEntries(partes.map((p, i) => [`${c.libro.id}.${c.cap}.${c.desde + i}`, p]));
  // Al editar, los versículos que ya no están en la cita se quitan.
  const borrar = (editando || []).filter(id => !(id in guardar));
  const r = await cambiar({ guardar, borrar });
  if (!r.hecho) return contar(r.aviso);
  editando = null;
  contar(`Guardado ${cita}.`);
  $('nueva').value = ''; $('pasaje').value = '';
};
$('guardar').addEventListener('input', () => { if (!$('nueva').value && !$('pasaje').value) editando = null; });

// ---- Apariencia ----
const campos = [...$('estilo').querySelectorAll('select')];
let sinGuardar = 0, turno = Promise.resolve();
function pintarEstilo() {
  // Con cambios en camino, la respuesta de uno no deshace el siguiente.
  if (!sinGuardar) for (const s of campos) s.value = datos.estilo[s.name];
  for (const b of document.querySelectorAll('[data-quitar]')) b.hidden = !datos.estilo[b.dataset.quitar];
}
const contarEstilo = r => { $('estadoestilo').textContent = r.hecho ? 'Guardado. Ya se ve en las pantallas.' : r.aviso; };
for (const s of campos) s.onchange = async () => {
  sinGuardar++;
  turno = turno.then(() => cambiar({ estilo: Object.fromEntries(campos.map(c => [c.name, c.value])) }));
  const r = await turno;
  sinGuardar--; pintarEstilo();
  contarEstilo(r);
  // El tamaño y la ortografía cambian el texto que ya está en pantalla.
  if (r.hecho && ['letra', 'ortografia'].includes(s.name) && ultimo?.visible && ultimo.cita) decir(ultimo.cita);
};
for (const i of document.querySelectorAll('[data-imagen]')) i.onchange = async () => {
  if (!i.files[0]) return;
  $('estadoestilo').textContent = 'Subiendo…';
  let r;
  try {
    const cuerpo = await (i.dataset.imagen === 'fondo' ? encoger(i.files[0], 1920, 1080, 'image/jpeg') : encoger(i.files[0], 600, 600, 'image/png'));
    r = await pedir('imagen/' + i.dataset.imagen, { method: 'PUT', body: cuerpo, headers: { 'content-type': cuerpo.type } });
  } catch { r = { aviso: 'No se pudo leer esa imagen. Pruebe con un JPG o PNG.' }; }
  if (r.hecho) recibirDatos(r.datos);
  contarEstilo(r); i.value = '';
};
for (const b of document.querySelectorAll('[data-quitar]')) b.onclick = async () => {
  const r = await pedir('imagen/' + b.dataset.quitar, { method: 'DELETE' });
  if (r.hecho) recibirDatos(r.datos);
  contarEstilo(r);
};

// ---- Enlaces ----
$('e-obs').value = `${location.origin}/obs#${sala}`;
$('e-pantalla').value = `${location.origin}/pantalla#${sala}`;
$('e-control').value = `${location.origin}/#${clave}`;
for (const b of document.querySelectorAll('[data-copiar]')) b.onclick = async () => {
  const campo = $(b.dataset.copiar);
  try { await navigator.clipboard.writeText(campo.value); b.textContent = 'Copiado'; setTimeout(() => { b.textContent = 'Copiar'; }, 2000); }
  catch { campo.type = 'text'; campo.select(); } // queda seleccionado para copiarlo a mano
};
$('cambiar').onclick = async () => {
  if (!confirm('Se crearán enlaces nuevos y los actuales dejarán de funcionar. Tendrá que volver a poner el enlace en OBS, los televisores y los demás equipos. ¿Continuar?')) return;
  $('cambiar').disabled = true;
  const otra = nuevaClave(), salaNueva = await salaDe(otra);
  const falla = t => { $('cambiar').disabled = false; avisar(`No se cambiaron los enlaces. ${t}`); };
  const d = await pedir('datos');
  if (!d.versos) return falla(d.aviso);
  const p = await pedir('programa');
  if (!p.cosas) return falla(p.aviso);
  const r = await pedir('datos', { method: 'POST', body: JSON.stringify({ guardar: d.versos, lista: d.lista, estilo: d.estilo, directo: d.directo }) }, otra, salaNueva);
  if (!r.hecho) return falla(r.aviso);
  const cosas = Object.values(p.cosas);
  for (let i = 0; i < cosas.length; i += 100) {
    const s = await pedir('programa', { method: 'POST', body: JSON.stringify({ poner: cosas.slice(i, i + 100) }) }, otra, salaNueva);
    if (!s.hecho) return falla(s.aviso);
  }
  const o = await pedir('programa', { method: 'POST', body: JSON.stringify({ orden: p.orden }) }, otra, salaNueva);
  if (!o.hecho) return falla(o.aviso);
  for (const cual of [...['fondo', 'logo'].filter(c => d.estilo[c]), ...cosas.flatMap(c => fotosDe(c).map(f => 'foto-' + f))]) {
    try {
      const x = await fetch(`/api/${sala}/imagen/${cual}?v=${d.estilo[cual] || 1}`);
      if (x.status === 404 && cual.startsWith('foto-')) continue;
      if (!x.ok) return falla('No se pudieron copiar las imágenes.');
      const i = await x.blob();
      const s = await pedir('imagen/' + cual, { method: 'PUT', body: i, headers: { 'content-type': i.type } }, otra, salaNueva);
      if (!s.hecho) return falla(s.aviso);
    } catch { return falla('No se pudieron copiar las imágenes.'); }
  }
  // Solo cuando la copia está completa se borra la sala anterior.
  localStorage.setItem('clave', otra);
  await pedir('datos', { method: 'DELETE' });
  ventana?.close();
  location.reload();
};

// ---- Arranque ----
function recibirDatos(d) {
  datos = { versos: d.versos, lista: d.lista, estilo: completar(d.estilo), directo: completarDirecto(d.directo) };
  pintarDirecto(); pintarLista(); pintarGuardados(); pintarEstilo();
}
async function cargar(tarea) { while (!await tarea().catch(() => false)) await new Promise(f => setTimeout(f, 3000)); if (ultimo) proyector.adoptar(ultimo); }
cargar(async () => { const d = await pedir('datos'); if (!d.versos) return false; recibirDatos(d); return true; });
cargar(async () => { const r = await fetch('/rv1909.json?v=2'); if (!r.ok) return false; biblia = await r.json(); return true; });
