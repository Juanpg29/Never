import { abrirPantalla, abrirSala, cargar, crear, encoger } from './comun.js';
import { leerVerso } from './biblia.js';
import { conectar } from './conexion.js';
import { completar, letrasPorParte, rutaImagen } from './estilo.js';
import { TIPOS, finDeCuenta, laminas, nuevoId, partirCanto } from './programa.js';
import { crearProyector } from './proyector.js';
import qrcode from './qr.js';

const $ = id => document.getElementById(id);
const { clave, sala, pedir } = await abrirSala();
let datos = { versos: {}, estilo: completar() }, programa = { cosas: {}, orden: [] }, biblia = null;
let estado = { visible: false }, elegida = null, antesDeRapido = null;
const avisar = t => { $('aviso').textContent = t || ''; $('aviso').hidden = !t; };

// ---- Lo que se muestra ----
const ajustes = () => ({ web: false, antiguo: datos.estilo.ortografia === 'antigua', letras: letrasPorParte(datos.estilo) });
const nuevoProyector = alCambiar => crearProyector(id => leerVerso(datos.versos, id), () => biblia, ajustes, alCambiar);
const rapido = nuevoProyector(e => mostrar(e)); // el versículo escrito a mano, fuera del programa
const vivo = conectar(sala, 'control', {
  alRecibir(m) {
    if (m.datos) { datos = { versos: m.datos.versos, estilo: completar(m.datos.estilo) }; vista(); pintar(); }
    if (m.programa) { programa = m.programa; pintar(); }
    if (m.estado) { estado = m.estado; anotar(); rapido.adoptar(estado); vista(); pintar(); }
    if (m.pantallas !== undefined) $('cuenta').textContent = m.pantallas === 0 ? 'Sin pantallas abiertas' : m.pantallas === 1 ? '1 pantalla abierta' : m.pantallas + ' pantallas abiertas';
  },
  alCambiar: c => { if (!c) $('cuenta').textContent = 'Reconectando…'; },
});
const vista = () => $('monitor').contentWindow?.postMessage({ estilo: datos.estilo, estado, desfase: vivo.ahora() - Date.now() }, location.origin);
addEventListener('message', e => {
  if (e.origin !== location.origin) return;
  if (e.data === 'vista') vista(); else if (e.data?.tecla) tecla(e.data.tecla);
});
$('monitor').src = '/pantalla?vista#' + sala;
new ResizeObserver(([e]) => { $('monitor').style.transform = `scale(${e.contentRect.width / 1280})`; }).observe($('marco'));

function mostrar(e) { estado = e; anotar(); vivo.enviar({ clave, estado: e }); vista(); avisar(''); pintar(); }
/** Todo lo que se puede mostrar de una cosa, ya en la forma en que va a las pantallas. */
function estadosDe(c) {
  if (c.tipo !== 'versiculo') return laminas(c).map((lamina, i, l) => ({ visible: true, referencia: c.titulo || TIPOS[c.tipo], lamina, cosa: c.id, indice: i, precarga: l[i + 1]?.foto }));
  const p = nuevoProyector(() => {}), r = p.decir(c.texto), l = [];
  for (let e = r.estado; e; e = e.pagina < e.paginas ? p.decir('siguiente').estado : null) l.push({ ...e, cosa: c.id, indice: l.length });
  // Al pasar de página se conserva la cita entera, para que otro control la siga.
  return l;
}
function ir(id, i) {
  const c = programa.cosas[id], e = c && estadosDe(c)[i]; if (!e) return;
  if (c.tipo === 'cuenta') e.lamina.fin = finDeCuenta(c, vivo.ahora());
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
const textoDe = e => !e.lamina ? e.versos.map(v => v.texto).join(' ') : e.lamina.tipo === 'anuncio' ? [e.lamina.titulo, e.lamina.texto].filter(Boolean).join('\n') : e.lamina.tipo === 'foto' ? '' : e.lamina.texto;
const primera = t => t.split('\n')[0];
function pintar() {
  const { cosas, orden } = programa;
  if (elegida && !cosas[elegida]) elegida = null;
  const c = cosas[elegida], lista = c ? estadosDe(c) : [];
  $('nombre').textContent = c ? nombreDe(c) : 'Láminas'; $('editar').hidden = !c;
  $('nada').hidden = lista.length > 0;
  $('nada').textContent = c ? (c.tipo === 'versiculo' && !biblia ? 'Cargando la Biblia…' : 'Esto aún no tiene láminas. Toque «Editar».') : orden.length ? 'Elija algo del programa y toque una lámina para mostrarla.' : 'Añada algo al programa y toque una lámina para mostrarla.';
  $('laminas').replaceChildren(...lista.map((e, i) => {
    const parte = e.lamina ? e.lamina.nombre : e.referencia.replace(/^.* /, ''), t = textoDe(e);
    const b = crear('button', { className: parte ? 'conparte' : '', onclick: () => ir(c.id, i), ariaLabel: `Lámina ${i + 1}: ${primera(t || nombreDe(c))}` }, crear('small', { textContent: parte || '' }), c.tipo === 'cuenta' ? `${t}\n${c.hora ? 'hasta las ' + c.hora : c.minutos + ' min'}` : t.length > 150 ? t.slice(0, 150) + '…' : t);
    b.setAttribute('aria-pressed', String(estado.visible && estado.cosa === c.id && estado.indice === i));
    if (e.lamina?.foto) b.style.backgroundImage = `url("${rutaImagen(sala, 'foto-' + e.lamina.foto, 1)}")`;
    return b;
  }));
  $('vacio').hidden = orden.length > 0;
  $('orden').replaceChildren(...orden.map((id, i) => {
    const x = cosas[id], mover = d => { const n = [...orden]; [n[i], n[i + d]] = [n[i + d], n[i]]; cambiar({ orden: n }); }, enVivo = estado.visible && estado.cosa === id;
    const li = crear('li', { className: enVivo ? 'enpantalla' : '' },
      crear('button', { onclick: () => { elegida = id; pintar(); if (innerWidth < 960) $('elegida').scrollIntoView({ behavior: 'smooth' }); } }, nombreDe(x), crear('small', { textContent: enVivo ? 'En pantalla' : TIPOS[x.tipo] })),
      crear('button', { textContent: '↑', ariaLabel: `Subir ${nombreDe(x)}`, disabled: i === 0, onclick: () => mover(-1) }),
      crear('button', { textContent: '↓', ariaLabel: `Bajar ${nombreDe(x)}`, disabled: i === orden.length - 1, onclick: () => mover(1) }),
      crear('button', { textContent: 'Quitar', ariaLabel: `Quitar ${nombreDe(x)} del programa`, onclick: () => cambiar({ orden: orden.filter(y => y !== id) }) }));
    if (id === elegida) li.setAttribute('aria-current', 'true');
    return li;
  }));
  const fuera = Object.values(cosas).filter(x => !orden.includes(x.id)).sort((a, b) => nombreDe(a).localeCompare(nombreDe(b), 'es')), liso = t => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(), q = liso($('buscar').value);
  $('d-guardados').hidden = !fuera.length; $('total').textContent = `(${fuera.length})`;
  $('guardados').replaceChildren(...fuera.filter(x => liso(nombreDe(x) + ' ' + x.texto).includes(q)).map(x => crear('li', {},
    crear('button', { onclick: () => { elegida = x.id; pintar(); } }, nombreDe(x), crear('small', { textContent: TIPOS[x.tipo] })),
    crear('button', { textContent: 'Añadir', ariaLabel: `Añadir ${nombreDe(x)} al programa`, onclick: () => cambiar({ orden: [...programa.orden, x.id] }) }),
    crear('button', { textContent: 'Borrar', ariaLabel: `Borrar ${nombreDe(x)}`, onclick: () => { if (confirm(`¿Borrar «${nombreDe(x)}» para siempre?`)) cambiar({ quitar: [x.id] }); } }))));
  if (sigueRapido(1)) $('sigue').textContent = `En pantalla: ${estado.referencia}`;
  else {
    const s = destino(1), x = s && cosas[s.id], e = x && estadosDe(x)[s.i];
    $('sigue').textContent = !e ? '' : `Sigue: ${s.id !== estado.cosa ? nombreDe(x) + ' · ' : ''}${e.lamina?.foto ? `foto ${s.i + 1}` : primera(textoDe(e))}`;
    document.querySelector('[data-ir="1"]').disabled = !s; document.querySelector('[data-ir="-1"]').disabled = !destino(-1); return;
  }
  for (const b of document.querySelectorAll('[data-ir]')) b.disabled = false;
}
$('buscar').oninput = pintar;
async function cambiar(d) {
  const r = await pedir('programa', { method: 'POST', body: JSON.stringify(d) });
  if (r.hecho) { programa = r.programa; pintar(); } else avisar(r.aviso);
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
$('editar').onclick = () => abrirFicha(programa.cosas[elegida]);
for (const b of $('tipos').children) b.onclick = () => tipo(b.dataset.tipo);
$('f-cerrar').onclick = () => $('ficha').close();
$('f').onsubmit = async e => {
  e.preventDefault(); const { id, tipo: t } = ficha, v = i => $(i).value.trim();
  const c = { id, tipo: t, titulo: v('f-titulo'), texto: '', fotos: [], minutos: +v('f-minutos') || 5, hora: v('f-hora') };
  if (t === 'canto') { c.texto = v('f-letra'); if (!partirCanto(c.texto).length) return contar('Escriba la letra.'); c.titulo ||= primera(partirCanto(c.texto)[0].texto); }
  if (t === 'anuncio') { c.texto = v('f-texto'); if (!c.titulo && !c.texto) return contar('Escriba el anuncio.'); }
  if (t === 'cuenta') { c.titulo = ''; c.texto = v('f-mensaje'); }
  if (t === 'versiculo') { const r = nuevoProyector(() => {}).decir(v('f-cita')); if (!r.hecho || !r.estado.visible) return contar(r.aviso || 'No entendí la cita. Ejemplo: Juan 3:16'); c.titulo = c.texto = r.estado.cita; }
  const archivos = t === 'fotos' ? [...$('f-fotos').files] : [];
  if (t === 'fotos' && !archivos.length && !ficha.fotos.length) return contar('Elija al menos una foto.');
  if (archivos.length + ficha.fotos.length > 60) return contar('Hasta 60 fotos en cada grupo.');
  $('f-guardar').disabled = true;
  try {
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
    if (estado.visible && estado.cosa === id && t !== 'cuenta') { const n = estadosDe(c)[estado.indice]; if (n) mostrar(n); }
    elegida = id; pintar(); $('ficha').close();
  } finally { $('f-guardar').disabled = false; }
};

// ---- Pantallas ----
$('e-pantalla').value = `${location.origin}/pantalla#${sala}`;
$('conectar').onclick = () => { $('qr').hidden = true; $('ver-qr').hidden = false; $('pantallas').showModal(); };
$('p-cerrar').onclick = () => $('pantallas').close();
$('abrir').onclick = async () => { if (await abrirPantalla(sala)) $('pantallas').close(); else { $('pantallas').close(); avisar('El navegador bloqueó la ventana. Permita las ventanas emergentes de esta página y vuelva a tocar «Abrir la pantalla».'); } };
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
cargar(async () => { const d = await pedir('datos'); if (!d.versos) return false; datos = { versos: d.versos, estilo: completar(d.estilo) }; vista(); pintar(); return true; });
cargar(async () => { const p = await pedir('programa'); if (!p.cosas) return false; programa = p; elegida ||= estado.cosa || p.orden[0] || null; anotar(); pintar(); return true; });
cargar(async () => { const r = await fetch('/rv1909.json?v=2'); if (!r.ok) return false; biblia = await r.json(); rapido.adoptar(estado); pintar(); return true; });
