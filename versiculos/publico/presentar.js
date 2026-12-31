import { abrirPantalla, abrirSala, cargar, crear, encoger } from './comun.js';
import { leerVerso } from './biblia.js';
import { conectar } from './conexion.js';
import { OPCIONES, completar, letrasPorParte, rutaImagen } from './estilo.js';
import { FONDOS, TIPOS, TROZO, TROZOS_MAXIMO, VIDEOS, finDeCuenta, laminas, nuevoId, partirCanto } from './programa.js';
import { crearProyector } from './proyector.js';
import qrcode from './qr.js';

const $ = id => document.getElementById(id);
const { clave, sala, pedir } = await abrirSala();
let datos = { versos: {}, estilo: completar() }, programa = { cosas: {}, orden: [] }, biblia = null;
let capas = {}, lista = []; // fondo, mensaje y anuncios del pasillo; las pantallas conectadas
let dibujado = '', estado = { visible: false }, elegida = null, antesDeRapido = null;
const avisar = t => { $('aviso').textContent = t || ''; $('aviso').hidden = !t; };

// ---- Lo que se muestra ----
const ajustes = () => ({ web: false, antiguo: datos.estilo.ortografia === 'antigua', letras: letrasPorParte(datos.estilo) });
const nuevoProyector = alCambiar => crearProyector(id => leerVerso(datos.versos, id), () => biblia, ajustes, alCambiar);
const rapido = nuevoProyector(e => mostrar(e)); // el versículo escrito a mano, fuera del programa
const vivo = conectar(sala, 'control', {
  alRecibir(m) {
    if (m.datos) { datos = { versos: m.datos.versos, estilo: completar(m.datos.estilo) }; olvidar(); vista(); pintar(); }
    if (m.programa) { recibir(m.programa); pintar(); }
    if (m.estado) { estado = m.estado; anotar(); rapido.adoptar(estado); vista(); pintar(); }
    if (m.capas) { capas = m.capas; vista(); pintarCapas(); }
    if (m.lista) { lista = m.lista; const n = lista.filter(x => x.papel !== 'obs').length; $('luz').classList.toggle('si', n > 0); $('cuenta').textContent = n === 0 ? 'Sin pantallas' : n === 1 ? '1 pantalla' : n + ' pantallas'; pintarPantallas(); }
  },
  alCambiar: c => { if (!c) { $('cuenta').textContent = 'Reconectando…'; $('luz').classList.remove('si'); } },
});
const vista = () => $('monitor').contentWindow?.postMessage({ estilo: datos.estilo, estado, capas, desfase: vivo.ahora() - Date.now() }, location.origin);
addEventListener('message', e => {
  if (e.origin !== location.origin) return;
  if (e.data === 'vista') vista(); else if (e.data?.tecla) tecla(e.data.tecla);
});
$('monitor').src = '/pantalla?vista#' + sala;
new ResizeObserver(([e]) => { $('monitor').style.transform = `scale(${e.contentRect.width / 1280})`; }).observe($('marco'));

function mostrar(e) {
  estado = e; anotar();
  // Con lo que sigue: el escenario lo enseña, y las pantallas van bajando su foto o su video.
  const s = !sigueRapido(1) && destino(1), n = s && estadosDe(programa.cosas[s.id])[s.i]?.lamina;
  estado = { ...e, sigue: loQueSigue().slice(0, 700), precarga: n?.foto || e.precarga, ...n?.partes && { precargaVideo: { partes: n.partes, mime: n.mime } } };
  vivo.enviar({ clave, estado }); vista(); avisar(''); pintar();
}
/** Todo lo que se puede mostrar de una cosa, ya en la forma en que va a las pantallas. */
const hechos = new Map(); // las láminas ya partidas, mientras no cambie nada
const olvidar = () => { hechos.clear(); dibujado = ''; };
const recibir = p => { programa = p; olvidar(); };
const estadosDe = c => { let l = hechos.get(c.id); if (!l) hechos.set(c.id, l = partir(c)); return l; };
function partir(c) {
  if (c.tipo !== 'versiculo') return laminas(c).map((lamina, i, l) => ({ visible: true, referencia: c.titulo || TIPOS[c.tipo], lamina, cosa: c.id, indice: i, precarga: l[i + 1]?.foto }));
  const p = nuevoProyector(() => {}), r = p.decir(c.texto), l = [];
  for (let e = r.estado; e; e = e.pagina < e.paginas ? p.decir('siguiente').estado : null) l.push({ ...e, cosa: c.id, indice: l.length });
  // Al pasar de página se conserva la cita entera, para que otro control la siga.
  return l;
}
function ir(id, i) {
  const c = programa.cosas[id]; let e = c && estadosDe(c)[i]; if (!e) return;
  if (c.tipo === 'cuenta') e = { ...e, lamina: { ...e.lamina, fin: finDeCuenta(c, vivo.ahora()) } };
  if (c.tipo === 'video') e = { ...e, lamina: { ...e.lamina, desde: vivo.ahora() } };
  elegida = id; mostrar(e);
}
/** A dónde lleva «Siguiente» (1) o «Anterior» (-1): {id, i}, o null. */
function destino(d) {
  const enVivo = estado.cosa && programa.cosas[estado.cosa] ? estado.cosa : null, id = enVivo || elegida, { orden, cosas } = programa;
  const cuantas = x => cosas[x] ? estadosDe(cosas[x]).length : 0;
  if (!id) return d > 0 && orden.length ? { id: orden[0], i: 0 } : null;
  // Con la pantalla limpia, «Siguiente» empieza lo que está elegido.
  if (!enVivo) return d > 0 && cuantas(id) ? { id, i: 0 } : null;
  if (elegida && elegida !== id && d > 0) return cuantas(elegida) ? { id: elegida, i: 0 } : null;
  const i = estado.indice + d; if (i >= 0 && i < cuantas(id)) return { id, i };
  for (let k = orden.indexOf(id) + d; orden.includes(id) && k >= 0 && k < orden.length; k += d) { const n = cuantas(orden[k]); if (n) return { id: orden[k], i: d > 0 ? 0 : n - 1 }; }
  return null;
}
const esRapido = () => estado.visible && !estado.cosa && !!estado.cita;
// Un versículo de fuera del programa sigue con el próximo, salvo que ya se haya elegido otra cosa.
function anotar() { if (esRapido()) antesDeRapido = elegida; }
const sigueRapido = d => esRapido() && !(d > 0 && elegida && elegida !== antesDeRapido);
function pasar(d) {
  if (sigueRapido(d)) { const r = rapido.decir(d > 0 ? 'siguiente' : 'anterior'); return avisar(r.aviso); }
  const x = destino(d); if (x) ir(x.id, x.i);
}
for (const b of document.querySelectorAll('[data-ir]')) b.onclick = () => pasar(+b.dataset.ir);
// ---- Capas ----
function cambiarCapas(p) { capas = { ...capas, ...p }; vivo.enviar({ clave, capas }); vista(); pintarCapas(); }
const QUITAR = { lamina: () => mostrar({ visible: false }), fondo: () => cambiarCapas({ fondo: null }), mensaje: () => cambiarCapas({ mensaje: '' }), todo: () => { mostrar({ visible: false }); cambiarCapas({ fondo: null, mensaje: '' }); } };
for (const b of document.querySelectorAll('[data-capa]')) b.onclick = QUITAR[b.dataset.capa];
$('f-aviso').onsubmit = e => { e.preventDefault(); const t = $('mensaje').value.trim(); cambiarCapas({ mensaje: t && t === capas.mensaje ? '' : t }); if (!capas.mensaje) $('mensaje').value = ''; };
$('mensaje').oninput = () => pintarCapas();
const igual = (a, b) => JSON.stringify(a || null) === JSON.stringify(b || null);
let fondosDibujados = '';
function pintarCapas() {
  const hay = { lamina: estado.visible, fondo: !!capas.fondo, mensaje: !!capas.mensaje }; hay.todo = Object.values(hay).some(Boolean);
  for (const b of document.querySelectorAll('[data-capa]')) { b.disabled = !hay[b.dataset.capa]; b.classList.toggle('puesta', hay[b.dataset.capa] && b.dataset.capa !== 'todo'); }
  $('m-ir').textContent = capas.mensaje && [capas.mensaje, ''].includes($('mensaje').value.trim()) ? 'Quitar' : 'Mostrar';
  // Fondos
  const mios = Object.values(programa.cosas).filter(c => c.tipo === 'fondo'), h = JSON.stringify(mios);
  if (h !== fondosDibujados) {
    fondosDibujados = h;
    const carta = (nombre, f, dentro, c) => { const b = crear('button', { className: 'fondo', ariaLabel: `Fondo ${nombre}`, onclick: () => cambiarCapas({ fondo: igual(capas.fondo, f) ? null : f }) }, dentro, crear('span', { textContent: nombre })); b.fondo = f;
      return !c ? b : crear('div', { className: 'mio' }, b, crear('button', { className: 'borrar', textContent: '✕', title: 'Borrar este fondo', ariaLabel: `Borrar el fondo ${nombre}`, onclick: () => { if (!confirm(`¿Borrar el fondo «${nombre}» para siempre?`)) return; if (igual(capas.fondo, f)) cambiarCapas({ fondo: null }); cambiar({ quitar: [c.id] }); } })); };
    $('fondos').replaceChildren(
      ...Object.entries(FONDOS).map(([k, n]) => carta(n, { clase: k }, crear('div', { className: 'muestra quieto' }, crear('div', { className: `f f-${k}` })))),
      ...mios.map(c => { const m = crear('div', { className: 'muestra' }); if (!c.video) m.style.backgroundImage = `url("${rutaImagen(sala, 'foto-' + c.fotos[0], 1)}")`; else m.textContent = '▶'; return carta(c.titulo, c.video ? { partes: c.fotos, mime: c.video } : { foto: c.fotos[0] }, m, c); }));
  }
  for (const b of $('fondos').querySelectorAll('.fondo')) b.setAttribute('aria-pressed', String(igual(capas.fondo, b.fondo)));
  // Pasillo
  const a = capas.anuncios, n = a?.laminas.length || 0, hayDonde = lista.some(x => x.papel === 'anuncios');
  $('p-quitar').hidden = $('p-cada').hidden = !n; if (n) $('cada').value = a.cada;
  $('p-nota').textContent = !n ? 'Anuncios que rotan solos en otras pantallas, aparte del culto. Toque «Al pasillo» en un anuncio, fotos o versículo.' : `${n === 1 ? '1 lámina' : n + ' láminas'} rotando.` + (hayDonde ? '' : ' Aún no hay pantallas de pasillo: elija una abajo.');
  for (const b of document.querySelectorAll('.al-pasillo')) { const va = !!a?.cosas.includes(b.dataset.id); b.textContent = va ? 'En el pasillo' : 'Al pasillo'; b.setAttribute('aria-pressed', String(va)); }
}
/** Lo que rota en el pasillo, sacado de las cosas elegidas. */
function armarPasillo(ids, cada = capas.anuncios?.cada || 8, desde = vivo.ahora()) {
  const cosas = ids.filter(id => programa.cosas[id]), l = cosas.flatMap(id => estadosDe(programa.cosas[id])).slice(0, 60).map(({ visible, referencia, version, versos, lamina }) => ({ visible, referencia, version, versos, lamina }));
  return l.length ? { cosas, laminas: l, cada, desde } : null;
}
const alPasillo = id => { const van = capas.anuncios?.cosas || []; cambiarCapas({ anuncios: armarPasillo(van.includes(id) ? van.filter(x => x !== id) : [...van, id]) }); };
$('p-quitar').onclick = () => cambiarCapas({ anuncios: null });
$('cada').onchange = () => cambiarCapas({ anuncios: { ...capas.anuncios, cada: +$('cada').value, desde: vivo.ahora() } });
// Pantallas
const PAPELES = { publico: 'Público', escenario: 'Escenario', anuncios: 'Pasillo' };
function pintarPantallas() {
  if ($('lista-pantallas').contains(document.activeElement) && document.activeElement.matches('input')) return; // no se pisa lo que alguien escribe
  $('identificar').hidden = !lista.some(x => x.id);
  $('lista-pantallas').replaceChildren(...lista.map(x => {
    if (!x.id) return crear('li', {}, crear('span', { textContent: x.nombre }), crear('span', { className: 'nota', textContent: 'Transmisión' }));
    const n = crear('input', { value: x.nombre, maxLength: 30, ariaLabel: `Nombre de ${x.nombre}`, onchange: () => { vivo.pedir({ clave, pantalla: { id: x.id, nombre: n.value } }); n.blur(); }, onkeydown: e => { if (e.key === 'Enter') n.blur(); }, onblur: () => setTimeout(pintarPantallas) });
    const s = crear('select', { ariaLabel: `Qué muestra ${x.nombre}`, onchange: () => { if (!vivo.pedir({ clave, pantalla: { id: x.id, papel: s.value } })) { avisar('No hay conexión. Inténtelo de nuevo.'); pintarPantallas(); } } }, ...Object.entries(PAPELES).map(([value, textContent]) => crear('option', { value, textContent })));
    s.value = x.papel; return crear('li', {}, n, s);
  }), ...lista.length ? [] : [crear('li', { className: 'nota', textContent: 'Ninguna conectada. Toque el botón de arriba a la derecha.' })]);
  pintarCapas();
}
$('identificar').onclick = () => { if (!vivo.pedir({ clave, identificar: true })) avisar('No hay conexión. Inténtelo de nuevo.'); };
// Subir fondos y videos
async function subir(cuerpo, tipo) {
  const f = nuevoId(), r = await pedir('imagen/foto-' + f, { method: 'PUT', body: cuerpo, headers: { 'content-type': tipo } });
  if (!r.hecho) throw new Error(r.aviso); return f;
}
/** Comprueba que el navegador lo puede reproducir y lo sube en trozos: {fotos, video}. */
async function subirVideo(a, contar) {
  if (a.size > TROZO * TROZOS_MAXIMO) throw new Error('Ese video pesa más de 80 MB. Use uno más corto o de menos calidad.');
  const v = crear('video', { muted: true, preload: 'auto', src: URL.createObjectURL(a) });
  const sirve = await new Promise(f => { v.onloadeddata = () => f(v.videoWidth > 0); v.onerror = () => f(false); setTimeout(f, 15000, false); v.load(); }), dir = v.src; v.onerror = null; v.removeAttribute('src'); v.load(); URL.revokeObjectURL(dir);
  if (!sirve) throw new Error('Este navegador no puede reproducir ese video. Pruebe con un MP4 (H.264).');
  const n = Math.ceil(a.size / TROZO), fotos = [];
  for (let i = 0; i < n; i++) { contar(`Subiendo video: ${Math.round(i / n * 100)} %`); fotos.push(await subir(a.slice(i * TROZO, (i + 1) * TROZO), 'application/octet-stream')); }
  return { fotos, video: VIDEOS.includes(a.type) ? a.type : 'video/mp4' };
}
$('subir-fondo').onchange = async () => {
  const a = $('subir-fondo').files[0]; if (!a) return; $('subir-fondo').disabled = true;
  try {
    avisar('Subiendo el fondo…');
    const que = a.type.startsWith('video/') ? await subirVideo(a, avisar) : { fotos: [await subir(await encoger(a, 1920, 1080, 'image/jpeg').catch(() => { throw new Error('No se pudo leer esa imagen. Pruebe con un JPG o PNG.'); }), 'image/jpeg')] };
    const r = await cambiar({ poner: [{ id: nuevoId(), tipo: 'fondo', titulo: a.name.replace(/\.[^.]+$/, '').slice(0, 40) || 'Fondo', ...que }] }); if (r.hecho) avisar('');
  } catch (e) { avisar(e.message); } finally { $('subir-fondo').disabled = false; $('subir-fondo').value = ''; }
};
$('limpiar').onclick = () => mostrar({ visible: false });
$('logo').onclick = () => mostrar({ visible: true, referencia: 'Logo', lamina: { tipo: 'logo' } });
$('rapido').onsubmit = e => {
  e.preventDefault(); const r = rapido.decir($('cita').value);
  if (r.hecho) { $('cita').value = ''; $('cita').blur(); pintar(); } else avisar(r.aviso || 'No entendí la cita. Ejemplo: Juan 3:16');
};
// También las teclas de un control de presentaciones (PageDown y PageUp).
function tecla(k) {
  if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(k)) pasar(1); else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(k)) pasar(-1);
  else if (['Escape', '.', 'b'].includes(k)) $('limpiar').click(); else return false;
  return true;
}
addEventListener('keydown', e => {
  if (e.target.closest('input, textarea, select, dialog') || e.ctrlKey || e.metaKey || e.altKey || e.key === ' ' && e.target.closest('button, a, summary')) return;
  if (tecla(e.key)) e.preventDefault();
});

// ---- Pintar ----
const nombreDe = c => c.titulo || (c.tipo === 'cuenta' ? c.texto || TIPOS.cuenta : TIPOS[c.tipo]);
const textoDe = e => !e.lamina ? e.versos.map(v => v.texto).join(' ') : e.lamina.tipo === 'anuncio' ? [e.lamina.titulo, e.lamina.texto].filter(Boolean).join('\n') : ['foto', 'video'].includes(e.lamina.tipo) ? '' : e.lamina.texto;
const primera = t => t.split('\n')[0];
const COLOR = { canto: '#2f7de1', versiculo: '#c79a2e', video: '#2aa3b5', anuncio: '#2f9e5f', fotos: '#9a5bd6', cuenta: '#d64545' };
/** Cada parte del canto con su color, para encontrarla de un vistazo. */
const colorDe = n => /^pre/i.test(n) ? '#7a45c0' : /^(coro|estribillo)/i.test(n) ? '#b3245f' : /^(estrofa|verso)/i.test(n) ? '#1f62bd' : /^puente/i.test(n) ? '#a34d0b' : n ? '#2b7549' : '';
function mini(c, e) {
  const t = textoDe(e), m = crear('div', { className: 'mini' });
  if (e.lamina?.foto) { m.classList.add('foto'); m.style.backgroundImage = `url("${rutaImagen(sala, 'foto-' + e.lamina.foto, 1)}")`; return m; }
  if (c.tipo === 'anuncio' && c.titulo) m.append(crear('b', { textContent: c.titulo }));
  if (e.lamina?.tipo === 'video') { m.classList.add('foto'); m.append(crear('span', { textContent: '▶ ' + nombreDe(c) })); return m; }
  const s = crear('span', { textContent: c.tipo === 'anuncio' ? c.texto : c.tipo === 'cuenta' ? `${t}\n${c.hora ? 'hasta las ' + c.hora : c.minutos + ':00'}` : t });
  // Aproxima la letra de la pantalla, que se ajusta allá al texto.
  if (!e.lamina) { m.classList.add('verso'); s.style.setProperty('--letra', Math.min(10, 4.4 * Math.sqrt(340 / Math.max(40, t.length))) + 'cqw'); }
  else if (c.tipo === 'canto') { const f = t.split('\n'); s.style.setProperty('--letra', Math.min(5.9, 5.9 * 34 / Math.max(...f.map(x => x.length)) * (f.length > 3 ? 1 : 1.5)) + 'cqw'); }
  else if (c.tipo === 'anuncio') s.style.setProperty('--letra', '4.5cqw');
  m.append(s); return m;
}
const pasillo = c => { const b = crear('button', { className: 'al-pasillo', title: 'Que rote en las pantallas de pasillo', onclick: () => alPasillo(c.id) }); b.dataset.id = c.id; return b; };
function dibujarLaminas() {
  const { cosas, orden } = programa, cuales = elegida && !orden.includes(elegida) ? [elegida] : orden;
  const huella = cuales.join() + '|' + !!biblia;
  if (dibujado !== huella) {
    dibujado = huella;
    $('laminas').replaceChildren(...cuales.map(id => {
      const c = cosas[id], lista = estadosDe(c);
      const s = crear('section', { className: 'cosa', ariaLabel: nombreDe(c) },
        crear('div', { className: 'titulo' }, crear('h2', { textContent: nombreDe(c) }), ...['anuncio', 'fotos', 'versiculo', 'canto'].includes(c.tipo) ? [pasillo(c)] : [], crear('button', { className: 'editar', textContent: 'Editar', ariaLabel: `Editar ${nombreDe(c)}`, onclick: () => abrirFicha(cosas[id]) })),
        crear('div', { className: 'rejas' }, ...lista.map((e, i) => {
          const parte = e.lamina ? e.lamina.nombre || '' : e.referencia.replace(/^.* /, '');
          const pie = crear('div', { className: 'pie' }, crear('span', { textContent: i + 1 }), crear('span', { textContent: parte })), color = c.tipo === 'canto' && colorDe(parte);
          if (color) pie.style.setProperty('--grupo', color);
          const b = crear('button', { className: 'lamina', onclick: () => ir(id, i), ariaLabel: `Lámina ${i + 1}: ${primera(textoDe(e) || nombreDe(c))}` }, mini(c, e), pie);
          b.dataset.i = i; return b;
        })));
      if (!lista.length) s.append(crear('p', { className: 'nota', textContent: c.tipo === 'versiculo' && !biblia ? 'Cargando la Biblia…' : 'Aún no tiene láminas. Toque «Editar».' }));
      s.dataset.id = id; s.style.setProperty('--color', COLOR[c.tipo]); return s;
    }));
  }
  for (const s of $('laminas').children) {
    s.classList.toggle('elegida', s.dataset.id === elegida);
    for (const b of s.querySelectorAll('.lamina')) b.setAttribute('aria-pressed', String(estado.visible && estado.cosa === s.dataset.id && estado.indice === +b.dataset.i));
  }
  $('nada').hidden = cuales.length > 0; $('nada').textContent = 'El programa está vacío. Toque «Añadir» para poner el primer canto.';
}
/** Mueve solo el centro, nunca la página. */
function llevarA(e, arriba) {
  if (!e) return; const c = $('centro'), r = e.getBoundingClientRect(), m = c.getBoundingClientRect(), tapa = 46;
  if (arriba) c.scrollTop += r.top - m.top; else if (r.top < m.top + tapa) c.scrollTop += r.top - m.top - tapa - 8; else if (r.bottom > m.bottom) c.scrollTop += r.bottom - m.bottom + 12;
}
function elegir(id) {
  elegida = id; abrirLado('');
  pintar(); llevarA(document.querySelector('.cosa.elegida'), true);
}
/** Lo próximo, para la pantalla de escenario. */
function loQueSigue() {
  if (sigueRapido(1)) return '';
  const s = destino(1), x = s && programa.cosas[s.id], e = x && estadosDe(x)[s.i];
  return !e ? '' : e.lamina?.foto ? `Foto: ${nombreDe(x)}` : e.lamina?.partes ? `Video: ${nombreDe(x)}` : (e.lamina ? '' : e.referencia + '\n') + textoDe(e);
}
let arrastrada = null, activa = '';
function fila(x, ...botones) {
  const enVivo = estado.visible && estado.cosa === x.id;
  const li = crear('li', { className: enVivo ? 'enpantalla' : '' }, crear('button', { onclick: () => elegir(x.id) }, nombreDe(x), crear('small', { textContent: enVivo ? 'En pantalla' : TIPOS[x.tipo] })), ...botones);
  li.style.setProperty('--color', COLOR[x.tipo]); if (x.id === elegida) li.setAttribute('aria-current', 'true');
  return li;
}
function pintar() {
  pintarTodo(); pintarCapas();
}
function pintarTodo() {
  const { cosas, orden } = programa;
  if (elegida && !cosas[elegida]) elegida = null;
  document.documentElement.dataset.imagen = datos.estilo.fondo ? 'si' : 'no'; for (const k of Object.keys(OPCIONES)) document.documentElement.dataset[k.toLowerCase()] = datos.estilo[k];
  if (datos.estilo.fondo) document.documentElement.style.setProperty('--imagen', `url("${rutaImagen(sala, 'fondo', datos.estilo.fondo)}")`);
  dibujarLaminas();
  const ahora = estado.visible && estado.cosa ? estado.cosa + estado.indice : '';
  if (ahora !== activa) { activa = ahora; llevarA(document.querySelector('.lamina[aria-pressed=true]')); }
  $('vacio').hidden = orden.length > 0;
  if (!arrastrada) $('orden').replaceChildren(...orden.map((id, i) => {
    const x = cosas[id], mover = d => { const n = [...orden]; [n[i], n[i + d]] = [n[i + d], n[i]]; cambiar({ orden: n }); };
    const li = fila(x,
      crear('button', { textContent: '↑', ariaLabel: `Subir ${nombreDe(x)}`, disabled: i === 0, onclick: () => mover(-1) }),
      crear('button', { textContent: '↓', ariaLabel: `Bajar ${nombreDe(x)}`, disabled: i === orden.length - 1, onclick: () => mover(1) }),
      crear('button', { textContent: '✕', title: 'Quitar del programa', ariaLabel: `Quitar ${nombreDe(x)} del programa`, onclick: () => cambiar({ orden: orden.filter(y => y !== id) }) }));
    const mitad = e => { const r = li.getBoundingClientRect(); return e.clientY > r.top + r.height / 2; }, limpia = () => li.classList.remove('encima', 'debajo');
    li.draggable = true;
    li.ondragstart = e => { arrastrada = id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', nombreDe(x)); };
    li.ondragover = e => { if (!arrastrada) return; e.preventDefault(); limpia(); li.classList.add(mitad(e) ? 'debajo' : 'encima'); };
    li.ondragleave = limpia; li.ondragend = () => { arrastrada = null; pintar(); };
    li.ondrop = e => { e.preventDefault(); const a = arrastrada, d = mitad(e); arrastrada = null; limpia(); if (!a || a === id) return; const n = programa.orden.filter(y => y !== a); n.splice(n.indexOf(id) + (d ? 1 : 0), 0, a); cambiar({ orden: n }); };
    return li;
  }));
  const fuera = Object.values(cosas).filter(x => !orden.includes(x.id) && x.tipo !== 'fondo').sort((a, b) => nombreDe(a).localeCompare(nombreDe(b), 'es')), liso = t => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(), q = liso($('buscar').value);
  const hallados = fuera.filter(x => liso(nombreDe(x) + ' ' + x.texto).includes(q));
  $('total').textContent = fuera.length ? `(${fuera.length})` : ''; $('buscar').hidden = !fuera.length;
  $('sin-guardados').textContent = !fuera.length ? 'Lo que quite del programa queda aquí para otro culto.' : hallados.length ? '' : 'No hay nada con ese nombre.'; $('sin-guardados').hidden = hallados.length > 0;
  $('guardados').replaceChildren(...hallados.map(x => fila(x,
    crear('button', { textContent: '+', title: 'Añadir al programa', ariaLabel: `Añadir ${nombreDe(x)} al programa`, onclick: () => cambiar({ orden: [...programa.orden, x.id] }) }),
    crear('button', { textContent: '✕', title: 'Borrar para siempre', ariaLabel: `Borrar ${nombreDe(x)}`, onclick: () => { if (confirm(`¿Borrar «${nombreDe(x)}» para siempre?`)) cambiar({ quitar: [x.id] }); } }))));
  if (sigueRapido(1)) $('sigue').textContent = `En pantalla: ${estado.referencia}`;
  else {
    const s = destino(1), x = s && cosas[s.id], e = x && estadosDe(x)[s.i];
    $('sigue').textContent = !e ? '' : `Sigue: ${s.id !== estado.cosa ? nombreDe(x) + ' · ' : ''}${e.lamina?.foto ? `foto ${s.i + 1}` : e.lamina?.partes ? 'video' : primera(textoDe(e))}`;
    document.querySelector('[data-ir="1"]').disabled = !s; document.querySelector('[data-ir="-1"]').disabled = !destino(-1); return;
  }
  for (const b of document.querySelectorAll('[data-ir]')) b.disabled = false;
}
$('buscar').oninput = pintar;
async function cambiar(d) {
  const r = await pedir('programa', { method: 'POST', body: JSON.stringify(d) });
  if (r.hecho) {
    recibir(r.programa);
    // Corregir o borrar algo que está rotando en el pasillo también se ve allá.
    const a = capas.anuncios; if (a && biblia) { const n = armarPasillo(a.cosas, a.cada, a.desde); if (!igual(n, a.hora ? { ...n, hora: a.hora } : a)) cambiarCapas({ anuncios: n }); }
    pintar();
  } else avisar(r.aviso);
  return r;
}

// ---- Añadir y editar ----
let ficha = null; // { id, tipo, fotos, nueva }
const contar = t => { $('f-estado').textContent = t || ''; };
function tipo(t) {
  ficha.tipo = t; contar('');
  for (const b of $('tipos').children) b.setAttribute('aria-pressed', String(b.dataset.tipo === t));
  for (const e of $('f').querySelectorAll('[data-para]')) e.hidden = !e.dataset.para.split(' ').includes(t);
}
function pintarFotos() {
  $('f-puestas').replaceChildren(...ficha.fotos.map(f => { const b = crear('button', { type: 'button', ariaLabel: 'Quitar foto', onclick: () => { ficha.fotos = ficha.fotos.filter(x => x !== f); pintarFotos(); } }, crear('span', { textContent: 'Quitar' })); b.style.backgroundImage = `url("${rutaImagen(sala, 'foto-' + f, 1)}")`; return b; }));
}
const contarLetra = () => { const n = partirCanto($('f-letra').value).length; $('f-cuantas').textContent = n ? n === 1 ? '1 lámina.' : n + ' láminas.' : ''; };
$('f-letra').oninput = contarLetra;
function abrirFicha(c) {
  ficha = { id: c?.id || nuevoId(), nueva: !c, fotos: [...c?.fotos || []] };
  $('f').reset(); $('ficha-t').textContent = c ? 'Editar' : 'Añadir al programa'; $('tipos').hidden = !!c;
  if (c) { $('f-titulo').value = c.titulo; $('f-cita').value = $('f-letra').value = $('f-texto').value = $('f-mensaje').value = c.texto; $('f-minutos').value = c.minutos; $('f-hora').value = c.hora; }
  tipo(c?.tipo || 'canto'); pintarFotos(); contarLetra(); $('ficha').showModal();
}
$('anadir').onclick = () => abrirFicha();
function abrirLado(cual) {
  for (const [b, p] of [['ver-programa', 'programa'], ['ver-mas', 'herramientas']]) $(b).setAttribute('aria-expanded', String($(p).classList.toggle('abierto', p === cual && !$(p).classList.contains('abierto'))));
}
$('ver-programa').onclick = () => abrirLado('programa'); $('ver-mas').onclick = () => abrirLado('herramientas');
// En el celular los fondos van con las demás herramientas.
const chico = matchMedia('(max-width: 759px)'), acomodar = () => (chico.matches ? $('herramientas') : $('medio')).append($('medios')); chico.onchange = acomodar; acomodar();
const agrandar = () => { document.documentElement.style.setProperty('--tamano', $('tamano').value + 'px'); localStorage.setItem('tamano', $('tamano').value); };
$('tamano').value = localStorage.getItem('tamano') || 220; $('tamano').oninput = agrandar; agrandar();
for (const b of $('tipos').children) b.onclick = () => tipo(b.dataset.tipo);
$('f-cerrar').onclick = () => $('ficha').close();
$('f').onsubmit = async e => {
  e.preventDefault(); const { id, tipo: t } = ficha, v = i => $(i).value.trim();
  const c = { id, tipo: t, titulo: v('f-titulo'), texto: '', fotos: [], minutos: +v('f-minutos') || 5, hora: v('f-hora') };
  if (t === 'canto') { c.texto = v('f-letra'); if (!partirCanto(c.texto).length) return contar('Escriba la letra.'); c.titulo ||= primera(partirCanto(c.texto)[0].texto); }
  if (t === 'anuncio') { c.texto = v('f-texto'); if (!c.titulo && !c.texto) return contar('Escriba el anuncio.'); }
  if (t === 'cuenta') { c.titulo = ''; c.texto = v('f-mensaje'); }
  if (t === 'versiculo' && !biblia) {
    contar('Cargando la Biblia…'); $('f-guardar').disabled = true;
    for (let i = 0; i < 150 && !biblia; i++) await new Promise(f => setTimeout(f, 200));
    $('f-guardar').disabled = false; if (!$('ficha').open || ficha.id !== id) return;
  }
  if (t === 'versiculo') { const r = nuevoProyector(() => {}).decir(v('f-cita')); if (!r.hecho || !r.estado.visible) return contar(r.aviso || 'No entendí la cita. Ejemplo: Juan 3:16'); c.titulo = c.texto = r.estado.cita; }
  const archivos = t === 'fotos' ? [...$('f-fotos').files] : [];
  if (t === 'fotos' && !archivos.length && !ficha.fotos.length) return contar('Elija al menos una foto.');
  if (archivos.length + ficha.fotos.length > 60) return contar('Hasta 60 fotos en cada grupo.');
  const pelicula = t === 'video' && $('f-video').files[0], era = programa.cosas[id];
  if (t === 'video' && !pelicula && !era) return contar('Elija el video.');
  $('f-guardar').disabled = true;
  try {
    if (t === 'video') {
      try { Object.assign(c, pelicula ? await subirVideo(pelicula, contar) : { fotos: era.fotos, video: era.video }); } catch (x) { return contar(x.message); }
      c.titulo ||= pelicula ? pelicula.name.replace(/\.[^.]+$/, '').slice(0, 60) : 'Video';
    }
    for (const [i, a] of archivos.entries()) {
      contar(`Subiendo ${i + 1} de ${archivos.length}…`); let cuerpo;
      try { cuerpo = await encoger(a, 1920, 1080, 'image/jpeg'); } catch { return contar(`No se pudo leer «${a.name}». Pruebe con un JPG o PNG.`); }
      const f = nuevoId(), r = await pedir('imagen/foto-' + f, { method: 'PUT', body: cuerpo, headers: { 'content-type': 'image/jpeg' } });
      if (!r.hecho) return contar(r.aviso);
      ficha.fotos.push(f); // si algo falla, las que ya subieron no se repiten
      const quedan = new DataTransfer(); archivos.slice(i + 1).forEach(x => quedan.items.add(x)); $('f-fotos').files = quedan.files; pintarFotos();
    }
    if (t === 'fotos') { c.fotos = ficha.fotos; c.titulo ||= 'Fotos'; }
    const r = await cambiar({ poner: [c], ...ficha.nueva && { orden: [...programa.orden, id] } });
    if (!r.hecho) return contar(r.aviso);
    // Corregir lo que está en pantalla se ve enseguida; la cuenta regresiva no vuelve a empezar.
    if (estado.visible && estado.cosa === id && !['cuenta', 'video'].includes(t)) { const n = estadosDe(c)[estado.indice]; if (n) mostrar(n); }
    $('ficha').close(); elegir(id);
  } finally { $('f-guardar').disabled = false; }
};

// ---- Pantallas ----
$('e-pantalla').value = `${location.origin}/pantalla#${sala}`;
$('e-escenario').value = `${location.origin}/escenario#${sala}`;
$('conectar').onclick = () => { $('p-estado').textContent = ''; $('qr').hidden = true; $('ver-qr').hidden = false; $('pantallas').showModal(); };
$('p-cerrar').onclick = () => $('pantallas').close();
let ventanas = []; // las abiertas desde aquí: cada una va a un monitor distinto
const abrir = ruta => async () => {
  ventanas = ventanas.filter(v => !v.closed);
  // Se reusa el puesto libre, para que cada ventana conserve su nombre y su papel de un culto a otro.
  const k = 'ventanas:' + ruta, ids = (localStorage.getItem(k) || '').split(',').filter(Boolean); let id = ids.find(i => !lista.some(x => x.id === i) && !ventanas.some(v => v.puesto === i));
  if (!id) localStorage.setItem(k, [...ids, id = nuevoId()].join());
  const v = await abrirPantalla(sala, { ruta, busca: '?p=' + id, nombre: ruta + id, cual: ventanas.length });
  if (v) { ventanas.push({ get closed() { return v.closed; }, puesto: id }); $('p-estado').textContent = `Abierta. Ya son ${ventanas.length === 1 ? '1 ventana' : ventanas.length + ' ventanas'} desde esta computadora.`; } else { $('pantallas').close(); avisar('El navegador bloqueó la ventana. Permita las ventanas emergentes de esta página y vuelva a intentarlo.'); }
};
$('abrir').onclick = abrir('pantalla'); $('abrir-escenario').onclick = abrir('escenario');
$('ver-qr').onclick = () => {
  const q = qrcode(0, 'M'); q.addData(`${location.origin}/presentar#${clave}`); q.make();
  const n = q.getModuleCount(), l = crear('canvas', { width: n + 8, height: n + 8 }), c = l.getContext('2d');
  c.fillStyle = '#fff'; c.fillRect(0, 0, n + 8, n + 8); c.fillStyle = '#000';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) c.fillRect(x + 4, y + 4, 1, 1);
  $('qr').replaceChildren(l); $('qr').hidden = false; $('ver-qr').hidden = true;
};
for (const b of document.querySelectorAll('[data-copiar]')) b.onclick = async () => {
  try { await navigator.clipboard.writeText($(b.dataset.copiar).value); b.textContent = 'Copiado'; setTimeout(() => { b.textContent = 'Copiar'; }, 2000); } catch { $(b.dataset.copiar).select(); }
};

// ---- Arranque ----
const despierta = () => navigator.wakeLock?.request('screen').catch(() => {});
document.addEventListener('visibilitychange', () => { if (!document.hidden) despierta(); }); despierta();
pintar();
cargar(async () => { const d = await pedir('datos'); if (!d.versos) return false; datos = { versos: d.versos, estilo: completar(d.estilo) }; olvidar(); vista(); pintar(); return true; });
cargar(async () => { const p = await pedir('programa'); if (!p.cosas) return false; recibir(p); elegida ||= estado.cosa || p.orden[0] || null; anotar(); pintar(); return true; });
cargar(async () => { const r = await fetch('/rv1909.json?v=2'); if (!r.ok) return false; biblia = await r.json(); olvidar(); rapido.adoptar(estado); pintar(); return true; });
