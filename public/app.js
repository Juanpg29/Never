import { ICONOS } from './iconos.js';
import { crearCuentas } from './cuentas.js';
import { crearAlba } from './alba.js';
import { crearHola } from './hola.js';
import { crearVoz } from './voz.js';

// ---------- utilidades ----------
const $ = (s, r = document) => r.querySelector(s);
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
class Html { constructor(t) { this.t = t; } toString() { return this.t; } }
const plano = (v) => (v instanceof Html ? v.t : Array.isArray(v) ? v.map(plano).join('') : v === null || v === undefined || v === false ? '' : String(v).replace(/[&<>"']/g, (c) => ESC[c]));
// Todo valor insertado se escapa, salvo otro fragmento h``.
const h = (p, ...v) => new Html(p.reduce((a, x, i) => a + x + (i < v.length ? plano(v[i]) : ''), ''));
const pon = (el, x) => { el.innerHTML = plano(x); };

const ico = (n) => h`<svg class="i" viewBox="0 0 256 256" aria-hidden="true"><path d="${ICONOS[n]}"/></svg>`;
const movil = matchMedia('(max-width:760px)');

let yo = null; let marca = {}; let desfase = 0; let actividad = Date.now();
const ESTADOS = { programada: 'Programada', confirmada: 'Confirmada', asistio: 'Asistió', no_asistio: 'No asistió', cancelada: 'Cancelada' };

function avisar(t) { const a = $('#aviso'); a.textContent = t; a.classList.add('ver'); clearTimeout(avisar.t); avisar.t = setTimeout(() => a.classList.remove('ver'), 3500); }
async function pedir(metodo, ruta, cuerpo) {
  let r;
  try { r = await fetch(`/api/${ruta}`, { method: metodo, ...(metodo === 'GET' ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo ?? {}) }) }); } catch { throw new Error('Sin conexión con el servidor. Lo que escribió sigue en pantalla.'); }
  const d = await r.json().catch(() => ({ error: 'Respuesta no válida.' }));
  // Si la sesión venció a mitad de una nota, se pide la clave y se reintenta sin perder el texto.
  if (r.status === 401 && yo && ruta !== 'entrar') { await bloquear(); return pedir(metodo, ruta, cuerpo); }
  if (!r.ok) throw new Error(d.error);
  return d;
}

/** Respuesta por líneas: cada evento llega en cuanto Alba lo produce. */
async function flujo(ruta, cuerpo, alEvento, senal) {
  let r; try { r = await fetch(`/api/${ruta}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo), signal: senal }); } catch { throw new Error('Sin conexión con el servidor. Lo que escribió sigue en pantalla.'); }
  if (r.status === 401) { await bloquear(); return flujo(ruta, cuerpo, alEvento, senal); }
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? 'Respuesta no válida.');
  const l = r.body.pipeThrough(new TextDecoderStream()).getReader(); let resto = ''; let fin = false;
  for (;;) {
    const { done, value } = await l.read(); resto += value ?? ''; const p = resto.split('\n'); resto = p.pop(); actividad = Date.now();
    for (const x of p) if (x) { const e = JSON.parse(x); if (e.t === 'error') throw new Error(e.d); if (e.t === 'fin') fin = true; alEvento(e); }
    if (done) break;
  }
  if (!fin) throw new Error('Se cortó la conexión con Alba.');
}

// ---------- fechas (hora de Puerto Rico, como cadenas locales) ----------
const u = (s) => new Date(`${s.length === 10 ? `${s}T00:00` : s.slice(0, 16)}:00Z`);
const ahora = () => new Date(Date.now() + desfase).toISOString().slice(0, 16);
const hoy = () => ahora().slice(0, 10);
const mas = (f, n) => new Date(+u(f) + n * 864e5).toISOString().slice(0, 10);
const fmt = (s, o) => u(s).toLocaleString('es-PR', { timeZone: 'UTC', ...o });
const may = (s) => s[0].toUpperCase() + s.slice(1);
const fechaL = (s) => fmt(s, { day: 'numeric', month: 'long', year: 'numeric' });
const hora = (s) => fmt(s, { hour: 'numeric', minute: '2-digit' });
const lunesDe = (f) => mas(f, -((u(f).getUTCDay() + 6) % 7));
const local = (iso) => new Date(iso).toLocaleString('es-PR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Puerto_Rico' });

// ---------- panel lateral ----------
function cerrar() {
  const d = $('#dialogo'); if (!d.open || d.classList.contains('sale')) return;
  d.classList.add('sale'); cerrar.t = setTimeout(() => { d.close(); d.classList.remove('sale'); pon(d, ''); }, 200);
}
function abrir(titulo, contenido, alEnviar, boton = 'Guardar') {
  const d = $('#dialogo'); clearTimeout(cerrar.t); d.classList.remove('sale');
  pon(d, h`<form class="hoja" novalidate aria-labelledby="hoja-t"><header><h2 id="hoja-t">${titulo}</h2><button type="button" class="k" data-a="cerrar" aria-label="Cerrar">${ico('cerrar')}</button></header><div>${contenido}</div>
    <footer>${alEnviar ? h`<button class="b p">${boton}</button><button type="button" class="b" data-a="cerrar">Cancelar</button>` : h`<button type="button" class="b" data-a="cerrar">Cerrar</button>`}<p class="error" role="alert"></p></footer></form>`);
  d.oncancel = (e) => { e.preventDefault(); cerrar(); };
  if (!d.open) d.showModal();
  formulario($('form', d), alEnviar);
}
function formulario(f, alEnviar) {
  f.onsubmit = async (e) => {
    e.preventDefault();
    const b = $('button:not([type=button])', f); if (!b || b.disabled) return;
    b.disabled = true; $('.error', f).textContent = '';
    try {
      const datos = Object.fromEntries(new FormData(f));
      for (const c of f.querySelectorAll('input[type=checkbox]')) datos[c.name] = c.checked;
      await alEnviar(datos);
    } catch (x) { $('.error', f).textContent = x.message; } finally { b.disabled = false; }
  };
}
const campo = (et, nombre, valor = '', extra = '') => h`<label class="campo">${et}<input name="${nombre}" value="${valor}" ${new Html(extra)}></label>`;
const area = (et, nombre, valor = '', extra = '') => h`<label class="campo">${et}<textarea name="${nombre}" ${new Html(extra)}>${valor}</textarea></label>`;
const lista_ = (et, nombre, l, sel) => h`<label class="campo">${et}<span class="sel"><select name="${nombre}">${l.map(([v, t]) => h`<option value="${v}" ${v === sel ? 'selected' : ''}>${t}</option>`)}</select>${ico('abajo')}</span></label>`;
const segmento = (et, nombre, l, sel) => h`<fieldset class="campo" style="border:0;margin:0;padding:0"><legend style="padding:0 0 6px">${et}</legend><span class="seg" style="justify-self:start">${l.map(([v, t]) => h`<label><input type="radio" name="${nombre}" value="${v}" ${v === sel ? 'checked' : ''}>${t}</label>`)}</span></fieldset>`;
const casilla = (nombre, marcada, t) => h`<label class="marca-c"><input type="checkbox" name="${nombre}" ${marcada ? 'checked' : ''}><span>${t}</span></label>`;
const MOD = [['presencial', 'Presencial'], ['virtual', 'Virtual']];

let candado = null;
function bloquear() {
  return candado ??= new Promise((listo) => {
    const d = $('#candado'); hola.cesar();
    pon(d, h`<form><img src="/logo.png" alt="${marca.nombre}"><h1>Sesión en pausa</h1><p class="g">Escriba su contraseña para continuar donde estaba.</p>${campo('Correo', 'correo', yo.correo, 'type="email" autocomplete="username" readonly')}${campo('Contraseña', 'clave', '', 'type="password" autocomplete="current-password" required autofocus')}<p class="error" role="alert"></p><button class="b p">Continuar</button><button type="button" class="t" data-a="recargar">Entrar con otra cuenta</button></form>`);
    d.oncancel = (e) => e.preventDefault();
    if (!d.open) d.showModal();
    formulario($('form', d), async (x) => {
      const r = await fetch('/api/entrar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(x) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error);
      actividad = Date.now(); d.close(); pon(d, ''); candado = null; listo(); hola.revisar();
    });
  });
}
for (const e of ['keydown', 'pointerdown', 'scroll']) addEventListener(e, () => { actividad = Date.now(); }, { passive: true, capture: true });
// Escribir cuenta como actividad; 20 minutos sin tocar nada tapa la pantalla.
let ultimoLatido = Date.now();
setInterval(async () => {
  if (!yo || candado) return;
  if (Date.now() - actividad > 20 * 60_000) { fetch('/api/salir', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).catch(() => {}); bloquear(); return; }
  if (actividad > ultimoLatido && Date.now() - ultimoLatido > 4 * 60_000) { ultimoLatido = Date.now(); fetch('/api/estado').catch(() => {}); }
}, 15_000);

// ---------- marco ----------
const VISTAS = { agenda: verAgenda, pacientes: verPacientes, paciente: verPaciente, alba: (id, c) => alba.verAlba(id, c), cuentas: () => cuentas.verCuentas(), aprendizaje: verAprendizaje, ajustes: verAjustes };
const NOMBRES = { agenda: 'Agenda', pacientes: 'Pacientes', alba: 'Alba', cuentas: 'Cuentas', aprendizaje: 'Aprendizaje', ajustes: 'Ajustes' };
// Notas sin guardar por paciente: se conservan al cambiar de pantalla.
let borradores = {};
const hayBorrador = () => Object.values(borradores).some((b) => b.texto.trim());
const textoSalir = () => 'Salir';
function armarMarco() {
  const menu = Object.entries(NOMBRES).filter(([k]) => k !== 'aprendizaje' || yo.rol === 'psicologo');
  pon($('#app'), h`<div class="carga"></div><div class="marco"><aside class="barra"><a class="logo" href="#agenda"><img src="/logo.png" alt="${marca.nombre}"></a>
    <button class="ir" data-a="paleta" aria-label="Buscar">${ico('buscar')}<span>Buscar</span><kbd>${/Mac|iP/.test(navigator.platform) ? '⌘K' : 'Ctrl K'}</kbd></button>
    <nav class="menu" aria-label="Principal">${menu.map(([k, t]) => h`<a href="#${k}" data-v="${k}">${ico(k)}<span>${t}</span></a>`)}</nav>
    ${hola.boton()}<div class="cuenta"><div><b>${yo.nombre}</b><span class="g">${yo.rol === 'psicologo' ? 'Psicología' : 'Recepción'}</span></div><button class="k" data-a="salir" aria-label="${textoSalir()}" title="${textoSalir()}">${ico('salir')}</button></div></aside>
    <div class="cuerpo"><main id="main" tabindex="-1"></main></div></div>`);
}
let turno = 0; let rutaVista = null;
async function navegar() {
  if (!yo) return;
  if (!$('#main')) { armarMarco(); rutaVista = null; }
  const ruta = location.hash.slice(1) || 'agenda'; const [v, id] = ruta.split('-'); if ($('#main')) $('#main').dataset.v = v;
  const nombre = VISTAS[v] ? v : 'agenda'; const cambia = ruta !== rutaVista;
  const t = ++turno; $('.carga').classList.add('on');
  let x; try { x = await VISTAS[nombre](id, cambia); } catch (e) { x = h`<div class="vacio"><h1>No se pudo abrir</h1><p class="error">${e.message}</p><button class="b" data-a="reintentar">Reintentar</button></div>`; }
  if (t !== turno || !yo) return;
  const pintar = () => {
    $('.carga').classList.remove('on');
    for (const a of document.querySelectorAll('.menu a')) a.toggleAttribute('aria-current', a.dataset.v === (nombre === 'paciente' ? 'pacientes' : nombre));
    for (const a of document.querySelectorAll('.menu a[aria-current]')) a.setAttribute('aria-current', 'page');
    const c = $('.cuerpo'); const y = c.scrollTop;
    pon($('#main'), x); c.scrollTop = cambia ? 0 : y; rutaVista = ruta;
    document.title = `${nombre === 'paciente' ? actual?.nombre ?? 'Paciente' : NOMBRES[nombre]} · ${marca.nombre}`;
    if (nombre === 'alba') alba.prepararVoz(); hola.revisar();
    if (nombre === 'agenda' && cambia) $('.dia-foco')?.scrollIntoView({ block: 'center' });
  };
  // Al cambiar de pantalla hay un fundido breve; al refrescar la misma, no se mueve nada.
  if (cambia && rutaVista && document.startViewTransition && !document.hidden) { const vt = document.startViewTransition(pintar); vt.ready.catch(() => {}); vt.finished.catch(() => {}); await vt.updateCallbackDone; } else pintar();
}
addEventListener('hashchange', () => { if ($('#dialogo').open) cerrar(); navegar(); });
movil.addEventListener('change', () => navegar());
addEventListener('beforeunload', (e) => { if (hayBorrador()) e.preventDefault(); });

// ---------- búsqueda rápida ----------
let hallados = []; let sel = 0;
async function abrirPaleta() {
  const d = $('#paleta'); if (d.open || candado || $('#dialogo').open) return;
  pon(d, h`<label class="solo" for="paleta-q">Buscar paciente o acción</label><input id="paleta-q" type="search" placeholder="Paciente o acción" autocomplete="off" role="combobox" aria-expanded="true" aria-controls="paleta-l"><ul id="paleta-l" role="listbox"></ul>`);
  d.showModal(); d.onclick = (e) => { if (e.target === d) d.close(); };
  const acciones = [['mas', 'Nueva cita', () => dialogoCita()], ['persona', 'Añadir paciente', () => dialogoPaciente()], ['cuentas', 'Nueva factura', () => cuentas.acciones['factura-nueva']({})], ...[...document.querySelectorAll('.menu a')].map((a) => [a.dataset.v, `Ir a ${NOMBRES[a.dataset.v]}`, () => { location.hash = a.dataset.v; }])].map(([i, t, f]) => ({ i, t, f }));
  let gente = []; const q = $('#paleta-q');
  const pintar = () => {
    const s = llano(q.value.trim()); const num = s.replace(/\D/g, '');
    const p = gente.filter((x) => (s ? llano(x.nombre).includes(s) || (num && x.telefono.replace(/\D/g, '').includes(num)) : x.proxima)).sort((a, z) => (s ? 0 : a.proxima.localeCompare(z.proxima))).slice(0, s ? 8 : 4);
    hallados = [...p.map((x) => ({ i: 'pacientes', t: x.nombre, n: x.proxima && cuando(x.proxima), f: () => { location.hash = `paciente-${x.id}`; } })), ...acciones.filter((a) => llano(a.t).includes(s))];
    sel = Math.min(sel, Math.max(0, hallados.length - 1));
    pon($('#paleta-l'), hallados.length ? hallados.map((x, n) => h`<li><button role="option" aria-selected="${n === sel}" tabindex="-1" data-a="elegir" data-n="${n}">${ico(x.i)}${x.t}${x.n && h`<span class="g c">${x.n}</span>`}</button></li>`) : h`<li class="g" style="padding:14px">Sin resultados</li>`);
    $('#paleta-l [aria-selected=true]')?.scrollIntoView({ block: 'nearest' });
  };
  q.oninput = () => { sel = 0; pintar(); };
  q.onkeydown = (e) => { if (['ArrowDown', 'ArrowUp'].includes(e.key) && hallados.length) { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + hallados.length) % hallados.length; pintar(); } if (e.key === 'Enter') { e.preventDefault(); elegir(sel); } };
  sel = 0; pintar(); gente = (await pedir('GET', 'pacientes')).filter((p) => !p.archivado); if (d.open) pintar();
}
function elegir(n) { const x = hallados[n]; if (!x) return; $('#paleta').close(); x.f(); }
addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && yo) { e.preventDefault(); abrirPaleta(); } });

// ---------- agenda ----------
let lunes = null; let citas = []; let completa = false; let diaSel = null;
const corta = (s) => { const [a, b] = hora(s).split(/\s(.+)/); return [a, b]; };
const cuando = (s) => { const d = s.slice(0, 10); return `${d === hoy() ? 'Hoy' : d === mas(hoy(), 1) ? 'Mañana' : may(fmt(s, { weekday: 'short', day: 'numeric', month: 'short' }).replace(/[.,]/g, ''))}, ${hora(s)}`; };
const falta = (s) => { const m = Math.round((+u(s) - +u(ahora())) / 60000); return m < 60 ? `en ${m} min` : `en ${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`; };
async function verAgenda() {
  lunes ??= lunesDe(hoy()); const esta = lunes === lunesDe(hoy());
  let deHoy;
  [citas, deHoy] = await Promise.all([pedir('GET', `citas?desde=${lunes}&hasta=${mas(lunes, 7)}`), esta ? null : pedir('GET', `citas?desde=${hoy()}&hasta=${mas(hoy(), 1)}`)]);
  deHoy ??= citas.filter((c) => c.inicio.startsWith(hoy()));
  const visibles = [...citas, ...deHoy.filter((c) => !citas.some((x) => x.id === c.id))];
  const mes = (f) => may(fmt(f, { month: 'long' })); const fin = mas(lunes, 6);
  const titulo = h`<h1>${mes(lunes) === mes(fin) ? mes(lunes) : `${mes(lunes)} – ${mes(fin).toLowerCase()}`} <span>${fin.slice(0, 4)}</span></h1>`;
  const mover = h`<button class="k" data-a="semana" data-n="-7" aria-label="Semana anterior">${ico('izq')}</button><button class="b" data-a="semana" data-n="0">Hoy</button><button class="k" data-a="semana" data-n="7" aria-label="Semana siguiente">${ico('der')}</button>`;
  const nueva = h`<button class="b p" data-a="nueva-cita" aria-label="Nueva cita">${ico('mas')}<span class="l">Nueva cita</span></button>`;
  const r = movil.matches ? agendaMovil(titulo, mover, nueva) : agendaSemana(titulo, mover, nueva, deHoy);
  citas = visibles; return r;
}
function agendaMovil(titulo, mover, nueva) {
  if (!diaSel || diaSel < lunes || diaSel > mas(lunes, 6)) diaSel = lunes === lunesDe(hoy()) ? hoy() : lunes;
  const del = (d) => citas.filter((c) => c.inicio.startsWith(d)); const l = del(diaSel);
  return h`<div class="titulo">${titulo}<div class="fin">${mover}${nueva}</div></div>
  <div class="dias-m">${Array.from({ length: 7 }, (_, i) => mas(lunes, i)).map((d) => h`<button data-a="dia" data-d="${d}" aria-pressed="${d === diaSel}" aria-label="${fmt(d, { weekday: 'long', day: 'numeric' })}, ${del(d).length} citas" class="${d === hoy() ? 'hoy' : ''}">${fmt(d, { weekday: 'narrow' })}<b>${+d.slice(8)}</b><i>${del(d).filter((c) => c.estado !== 'cancelada').slice(0, 4).map(() => h`<u></u>`)}</i></button>`)}</div>
  <div class="agenda-m">${l.map((c) => h`<button data-a="cita" data-id="${c.id}" class="${c.estado}"><time>${corta(c.inicio)[0]}<small>${corta(c.inicio)[1]}</small></time><span><b>${c.nombre}</b><span class="g c">${ESTADOS[c.estado]}, ${c.modalidad}</span></span>${ico(c.estado)}</button>`)}
  ${!l.length && h`<p class="g" style="padding:26px 0 14px">${may(fmt(diaSel, { weekday: 'long', day: 'numeric' }))}, sin citas.</p>`}<p style="padding:14px 0"><span role="button" tabindex="0" class="t" data-a="nueva-cita" data-dia="${diaSel}">Agendar este día</span></p></div>`;
}
function agendaSemana(titulo, mover, nueva, deHoy) {
  const { dias: laborables = 5, desde = 8, hasta = 18 } = marca.horario || {};
  // Siempre se amplía si hay citas fuera del horario, para que ninguna quede oculta.
  const finde = completa ? 7 : Math.max(laborables, ...citas.map((c) => Math.floor((+u(c.inicio) - +u(lunes)) / 864e5) + 1));
  const dias = Array.from({ length: finde }, (_, i) => mas(lunes, i));
  const minutos = (s) => +s.slice(11, 13) * 60 + +s.slice(14, 16);
  const de = Math.min(desde, ...citas.map((c) => Math.floor(minutos(c.inicio) / 60)));
  const a = Math.max(hasta, ...citas.map((c) => (c.fin.slice(0, 10) > c.inicio.slice(0, 10) ? 24 : Math.ceil(minutos(c.fin) / 60))));
  const n = a - de; const pos = (m) => `calc(${(m - de * 60) / 60}*var(--alto))`;
  // Citas de distintos psicólogos a la misma hora (vista de recepción) van lado a lado.
  const columna = (l) => l.map((c) => { const j = l.filter((x) => x.inicio < c.fin && x.fin > c.inicio); const w = 100 / j.length; const dur = (+u(c.fin) - +u(c.inicio)) / 60000;
    return h`<button class="ev ${c.estado}" data-a="cita" data-id="${c.id}" title="${c.nombre}, ${ESTADOS[c.estado]}" style="top:${pos(minutos(c.inicio))};height:calc(${Math.max(25, dur) / 60}*var(--alto) - 1px);left:calc(${j.indexOf(c) * w}% + 4px);width:calc(${w}% - 8px)"><b>${c.nombre}</b><span>${hora(c.inicio)}${c.modalidad === 'virtual' ? ', virtual' : ''}</span>${ico(c.estado)}<span class="solo">${ESTADOS[c.estado]}</span></button>`; });
  const m = minutos(ahora()); const enVista = m >= de * 60 && m < a * 60;
  const prox = deHoy.find((c) => c.inicio >= ahora() && ['programada', 'confirmada'].includes(c.estado));
  const porConfirmar = citas.filter((c) => c.estado === 'programada' && c.inicio >= ahora());
  return h`<div class="titulo">${titulo}<div style="display:flex;align-items:center">${mover}</div><div class="fin"><div class="seg"><button data-a="dias" data-n="0" aria-pressed="${!completa}">Laborables</button><button data-a="dias" data-n="1" aria-pressed="${completa}">7 días</button></div>${nueva}</div></div>
  <div class="ag"><div class="cal" style="--d:${finde};--n:${n}"><div class="cab-d" style="padding:0"></div>${dias.map((d) => h`<div class="cab-d ${d === hoy() ? 'hoy' : ''}"><b>${+d.slice(8)}</b>${fmt(d, { weekday: 'long' })}</div>`)}
    <div class="horas">${Array.from({ length: n }, (_, i) => h`<span style="top:calc(${i}*var(--alto))">${(de + i) % 12 || 12} ${de + i < 12 ? 'am' : 'pm'}</span>`)}</div>${dias.map((d) => h`<div class="col" data-a="hueco" data-dia="${d}" data-de="${de}">${columna(citas.filter((c) => c.inicio.startsWith(d)))}${d === hoy() && enVista && h`<div class="ya dia-foco" style="top:${pos(m)}"></div>`}</div>`)}</div>
  <aside class="dia" aria-label="Hoy">${prox ? h`<section class="sig"><h2>Próxima cita</h2><time>${corta(prox.inicio)[0]}<small>${corta(prox.inicio)[1]}</small></time><a class="nom" href="#paciente-${prox.paciente}">${prox.nombre}</a><p class="g">${may(falta(prox.inicio))}, ${prox.modalidad}</p></section>` : h`<section><h2>Hoy</h2><p class="g">${deHoy.length ? 'No quedan citas por atender.' : 'No hay citas.'}</p></section>`}
    ${deHoy.length > 0 && h`<section><h2>${may(fmt(hoy(), { weekday: 'long', day: 'numeric' }))}</h2><ul class="linea">${deHoy.map((c) => h`<li><button data-a="cita" data-id="${c.id}" class="${c.estado}"><time>${corta(c.inicio)[0]}</time><b>${c.nombre}</b>${ico(c.estado)}</button></li>`)}</ul></section>`}
    ${porConfirmar.length > 0 && h`<section><h2>Por confirmar esta semana</h2><ul class="linea">${porConfirmar.slice(0, 6).map((c) => h`<li><div class="r"><time>${may(fmt(c.inicio, { weekday: 'short' }).replace('.', ''))} ${+c.inicio.slice(8, 10)}</time><b>${c.nombre}</b>${enlaceWa(c) && h`<a class="k" style="width:28px;height:28px" href="${enlaceWa(c)}" target="_blank" rel="noopener noreferrer" aria-label="Recordar por WhatsApp a ${c.nombre}" title="Recordar por WhatsApp">${ico('whatsapp')}</a>`}</div></li>`)}</ul></section>`}</aside></div>`;
}
function enlaceWa(c) {
  const tel = c.telefono.replace(/\D/g, ''); const wa = tel.length === 10 ? `1${tel}` : tel; if (wa.length < 10) return '';
  // El recordatorio no menciona psicología: otra persona puede ver el teléfono.
  const msj = `Hola, le recordamos su cita el ${fmt(c.inicio, { weekday: 'long', day: 'numeric', month: 'long' })} a las ${hora(c.inicio)} Responda para confirmar${marca.telefono ? ` o llame al ${marca.telefono}` : ''}. Gracias.`;
  return `https://wa.me/${wa}?text=${encodeURIComponent(msj)}`;
}
async function dialogoCita({ inicio, paciente } = {}) {
  const l = (await pedir('GET', 'pacientes')).filter((p) => !p.archivado);
  if (!l.length) return abrir('Nueva cita', h`<p>Primero añada un paciente.</p>`);
  abrir('Nueva cita', h`${lista_('Paciente', 'paciente', l.map((p) => [p.id, p.nombre]), paciente)}
    <div class="par">${campo('Fecha', 'dia', (inicio || ahora()).slice(0, 10), 'type="date" required')}${campo('Hora', 'hora', inicio?.slice(11) || '09:00', 'type="time" required')}</div>
    ${lista_('Duración', 'duracion', [30, 45, 50, 60, 90, 120].map((x) => [x, `${x} minutos`]), 50)}${segmento('Modalidad', 'modalidad', MOD, 'presencial')}
    <div class="par">${campo('Número de citas', 'repetir', 1, 'type="number" min="1" max="26" inputmode="numeric"')}${lista_('Se repite', 'cada', [[7, 'Cada semana'], [14, 'Cada dos semanas']])}</div>`,
  async ({ dia, hora: hr, ...d }) => { const r = await pedir('POST', 'citas', { ...d, inicio: `${dia}T${hr}` }); diaSel = dia; cerrar(); avisar(r.creadas > 1 ? `${r.creadas} citas creadas` : 'Cita creada'); navegar(); }, 'Agendar');
}
function dialogoCitaExistente(c) {
  abrir(c.nombre, h`<p class="cuando">${may(fmt(c.inicio, { weekday: 'long', day: 'numeric', month: 'long' }))}<br><span class="g">${hora(c.inicio)} a ${hora(c.fin)}</span></p>
    <p class="atajos"><a href="#paciente-${c.paciente}" data-a="cerrar">${ico('pacientes')}Expediente</a>${enlaceWa(c) && h`<a href="${enlaceWa(c)}" target="_blank" rel="noopener noreferrer">${ico('whatsapp')}Recordar por WhatsApp</a>`}</p>
    <div class="estados" role="radiogroup" aria-label="Estado">${Object.entries(ESTADOS).map(([k, t]) => h`<label class="${k}"><input type="radio" name="estado" value="${k}" ${k === c.estado ? 'checked' : ''}>${ico(k)}${t}<span class="v">${ico('si')}</span></label>`)}</div>
    <div class="par">${campo('Fecha', 'dia', c.inicio.slice(0, 10), 'type="date" required')}${campo('Hora', 'hora', c.inicio.slice(11), 'type="time" required')}</div>${segmento('Modalidad', 'modalidad', MOD, c.modalidad)}`,
  async ({ dia, hora: hr, ...d }) => { await pedir('PUT', `citas/${c.id}`, { ...d, inicio: `${dia}T${hr}` }); cerrar(); avisar('Cita actualizada'); navegar(); });
}

// ---------- pacientes ----------
let lista = []; let verArch = false; let filtro = '';
const llano = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
async function verPacientes(_, cambia) {
  if (cambia) filtro = '';
  lista = await pedir('GET', 'pacientes');
  if (!lista.length) return h`<div class="vacio"><h1>Abra el primer expediente</h1><p class="g">Con un paciente registrado podrá agendar y escribir notas.</p><button class="b p" data-a="nuevo-paciente">${ico('mas')}Añadir paciente</button></div>`;
  return h`<div class="titulo"><h1>Pacientes</h1><span class="g">${lista.filter((p) => !p.archivado).length}</span><div class="fin">${lista.some((p) => p.archivado) && h`<div class="seg"><button data-a="arch" data-n="0" aria-pressed="${!verArch}">Activos</button><button data-a="arch" data-n="1" aria-pressed="${verArch}">Todos</button></div>`}<button class="b p" data-a="nuevo-paciente" aria-label="Añadir paciente">${ico('mas')}<span class="l">Añadir paciente</span></button></div></div>
  <label class="busca">${ico('buscar')}<span class="solo">Buscar</span><input id="buscar" type="search" value="${filtro}" placeholder="Nombre o teléfono" autocomplete="off"></label><div id="tabla">${directorio()}</div>`;
}
function directorio() {
  const q = llano(filtro.trim()); const num = q.replace(/\D/g, '');
  const f = lista.filter((p) => (verArch || !p.archivado) && (llano(p.nombre).includes(q) || (num && p.telefono.replace(/\D/g, '').includes(num))));
  if (!f.length) return h`<p class="g" style="padding:28px var(--orilla)">Ningún paciente coincide.</p>`;
  const letras = Map.groupBy ? Map.groupBy(f, (p) => llano(p.nombre)[0].toUpperCase()) : f.reduce((m, p) => { const k = llano(p.nombre)[0].toUpperCase(); return m.set(k, [...(m.get(k) || []), p]); }, new Map());
  return [...letras].map(([l, ps]) => h`<section class="letra"><h2>${l}</h2><ul>${ps.map((p) => h`<li><a class="pac" href="#paciente-${p.id}"><b>${p.nombre}</b><span class="g o">${p.archivado ? 'Archivado' : p.telefono}</span><span class="${p.proxima ? '' : 'g'}">${p.proxima ? cuando(p.proxima) : 'Sin cita'}</span>${ico('der')}</a></li>`)}</ul></section>`);
}
async function dialogoPaciente(p) {
  const clin = yo.rol === 'psicologo';
  const psi = !clin && !p ? await pedir('GET', 'psicologos') : [];
  abrir(p ? 'Datos del paciente' : 'Nuevo paciente', h`${campo('Nombre completo', 'nombre', p?.nombre, 'required maxlength="120"')}
    ${psi.length > 0 && lista_('Psicólogo', 'psicologo', psi.map((x) => [x.id, x.nombre]))}
    <div class="par">${campo('Teléfono', 'telefono', p?.telefono, 'type="tel"')}${campo('Nacimiento', 'nacimiento', p?.nacimiento, `type="date" max="${hoy()}"`)}</div>
    ${campo('Correo', 'correo', p?.correo, 'type="email"')}${campo('Encargado, si es menor de edad', 'encargado', p?.encargado)}${campo('Contacto de emergencia', 'emergencia', p?.emergencia)}
    ${clin && h`${area('Motivo de consulta', 'motivo', p?.motivo)}${area('Antecedentes', 'antecedentes', p?.antecedentes)}${area('Medicamentos', 'medicamentos', p?.medicamentos)}${area('Fe y comunidad', 'fe', p?.fe)}
    ${casilla('consiente', p?.consiente, 'El paciente (o su encargado, si es menor) autoriza que el sistema analice sus notas para sugerir diagnósticos y aprender de su caso. El consultorio le informa si Alba funciona en su propio equipo o con un servicio externo. Puede retirarlo cuando quiera.')}
    ${casilla('ia', p?.ia, 'Autoriza además que Alba, una asistente con inteligencia artificial, lea su expediente para ayudar a su psicólogo. No se usa para entrenar modelos. El consultorio le informa si Alba funciona en su propio equipo o con un servicio externo. Puede retirarlo cuando quiera.')}`}
    ${p && casilla('archivado', p.archivado, 'Archivar expediente. Se conserva, pero sale de la lista.')}`,
  async (d) => { const r = await pedir(p ? 'PUT' : 'POST', p ? `pacientes/${p.id}` : 'pacientes', d); cerrar(); avisar('Expediente guardado'); if (p) navegar(); else location.hash = `paciente-${r.id}`; });
}

// ---------- expediente ----------
let actual = null; let analisis = null; let pestana = 'notas'; let abierta = 0;
async function verPaciente(id, cambia) {
  if (!/^[a-f0-9]{24}$/.test(id || '')) throw new Error('Paciente no encontrado.');
  if (cambia) { pestana = 'notas'; abierta = 0; }
  const clin = yo.rol === 'psicologo';
  const [p, an, seg, fac] = await Promise.all([pedir('GET', `pacientes/${id}`), clin ? pedir('GET', `pacientes/${id}/analisis`) : null, clin ? pedir('GET', `pacientes/${id}/seguimiento`) : null, pedir('GET', `cobros?paciente=${id}`)]);
  actual = p; analisis = an;
  const edad = p.nacimiento && Math.floor((+u(hoy()) - +u(p.nacimiento)) / 31557600000);
  const prox = p.citas.filter((c) => c.inicio >= ahora() && ['programada', 'confirmada'].includes(c.estado)).at(-1);
  const cab = h`<header class="ficha-c"><a class="volver" href="#pacientes">${ico('volver')}Pacientes</a><div class="nom"><h1>${p.nombre}</h1><div class="fin">${clin && p.ia && h`<button class="b" data-a="alba-sobre" data-id="${id}">${ico('alba')}Consultar a Alba</button><button class="b" data-a="practicar" data-id="${id}">${ico('practica')}Practicar</button>`}<button class="b" data-a="editar-paciente">${ico('editar')}Editar datos</button><button class="b ${clin ? '' : 'p'}" data-a="cita-de">${ico('agenda')}Agendar</button></div></div>
    <p class="meta">${p.archivado && h`<span>Archivado</span>`}${p.nacimiento && h`<span>${edad} años</span>`}${p.telefono && h`<span>${p.telefono}</span>`}<span>${prox ? `Próxima cita: ${cuando(prox.inicio).replace(/^(Hoy|Mañana)/, (x) => x.toLowerCase())}` : 'Sin próxima cita'}</span></p></header>`;
  const dato = (t, v) => v && h`<div><dt>${t}</dt><dd>${v}</dd></div>`;
  const ficha = h`<dl class="datos">${dato('Motivo de consulta', p.motivo)}${dato('Antecedentes', p.antecedentes)}${dato('Medicamentos', p.medicamentos)}${dato('Fe y comunidad', p.fe)}${dato('Teléfono', p.telefono)}${dato('Correo', p.correo)}${dato('Encargado', p.encargado)}${dato('Contacto de emergencia', p.emergencia)}</dl>
    <section><h2 style="margin-bottom:10px">Citas</h2>${p.citas.length ? h`<ul class="linea">${p.citas.slice(0, 20).map((c) => h`<li><div class="r ${c.estado}" style="grid-template-columns:1fr auto auto"><span>${may(fmt(c.inicio, { day: 'numeric', month: 'short', year: 'numeric' }))}, ${hora(c.inicio)}</span><span class="g c">${ESTADOS[c.estado]}</span>${ico(c.estado)}</div></li>`)}</ul>` : h`<p class="g">Ninguna todavía.</p>`}</section>`;
  const debe = fac.reduce((t, c) => t + c.saldo, 0);
  const cuenta = h`<section><header style="display:flex;justify-content:space-between"><h2>Cuenta</h2><button class="t" data-a="factura-nueva" data-paciente="${id}">Nueva factura</button></header><p class="${debe ? '' : 'g'}">${debe ? h`Debe <b>${cuentas.usd(debe)}</b>` : fac.length ? 'Al día.' : 'Sin facturas.'}</p></section>`;
  if (!clin) return h`${cab}<div class="una">${ficha}${cuenta}</div>`;
  const b = borradores[id]; const pest = (k, t, extra = '') => h`<button role="tab" data-a="pestana" data-p="${k}" aria-selected="${k === pestana || (k === 'apoyo' && pestana === 'notas' && !movil.matches)}" class="${extra}">${t}</button>`;
  const cita_ = (c, neg) => h`<button class="t" data-a="citar" data-fecha="${c.fecha}" data-texto="${c.texto}">${c.texto}</button>${neg}`;
  return h`${cab}
  ${an.riesgos.filter((r) => r.activo).map((r) => h`<section class="alerta" role="alert">${ico('riesgo')}<div><h2>${r.nombre}</h2>${r.citas.map((c) => h`<div>${cita_(c)}</div>`)}<p>${r.nombre === 'Riesgo de suicidio' ? 'Evalúe hoy el riesgo y el plan de seguridad. Línea PAS 1-800-981-0023, o 988.' : 'Evalúe la seguridad del paciente y sus deberes legales de notificación.'}</p></div></section>`)}
  ${an.riesgos.filter((r) => !r.activo).map((r) => h`<p class="negado"><b>${r.nombre}, mencionado como negado.</b> Confirme la lectura: ${r.citas.map((c) => c.texto).join(' ')}</p>`)}
  <div class="mesa" data-ver="${pestana}"><section class="notas" aria-label="Notas de sesión">
    <form id="nota" class="escribe"><label class="solo" for="nota-texto">Nueva nota de sesión</label><textarea name="contenido" id="nota-texto" placeholder="Escriba la nota de hoy">${b?.texto}</textarea><p class="error" role="alert"></p><div class="pie"><input name="fecha" type="date" aria-label="Fecha de la sesión" value="${b?.fecha || hoy()}" max="${hoy()}" required><button class="b p">Guardar nota</button></div></form>
    ${p.notas.map((n) => h`<article class="nota" data-fecha="${n.fecha}"><time datetime="${n.fecha}">${fmt(n.fecha, { day: 'numeric', month: 'short' }).replace('.', '')}<small>${n.fecha.slice(0, 4)}</small></time><div><p>${n.contenido}</p><div class="pie"><span>${n.autor}</span><button class="t" data-a="editar-nota" data-id="${n.id}">Editar</button>${n.editado && h`<button class="t" data-a="versiones" data-id="${n.id}">Versiones</button>`}</div></div></article>`)}
    ${!p.notas.length && h`<p class="g" style="padding:22px 0">Aún no hay notas anteriores.</p>`}</section>
  <aside class="lado"><div class="pest" role="tablist">${pest('notas', 'Notas', 'solo-m')}${pest('apoyo', 'Diagnóstico')}${pest('progreso', 'Progreso')}${pest('ficha', 'Datos')}</div>
    <div class="panel" data-panel="apoyo" ${['ficha', 'progreso'].includes(pestana) ? 'hidden' : ''}>${panelApoyo(p, an)}</div><div class="panel" data-panel="progreso" ${pestana === 'progreso' ? '' : 'hidden'}>${cuentas.panelProgreso(seg)}</div><div class="panel" data-panel="ficha" ${pestana === 'ficha' ? '' : 'hidden'}>${ficha}${cuenta}</div></aside></div>`;
}
const enlaceFuente = (f) => h`<li><a href="${f.url}" target="_blank" rel="noopener noreferrer">${f.titulo}</a> <span class="g c">${f.fuente}</span></li>`;
function panelApoyo(p, a) {
  const dx = (e) => p.diagnosticos.filter((d) => d.estado === e);
  return h`<section><header><h2>Confirmado</h2><button class="t" data-a="dx-manual">Añadir</button></header>${dx('confirmado').map((d) => h`<div class="dx"><b>${d.nombre}</b><span class="g">${d.codigo}</span><span class="g c">${fechaL(d.creado)}</span><button class="t" data-a="retirar" data-id="${d.id}">Retirar</button>${d.comentario && h`<p class="c">${d.comentario}</p>`}</div>`)}${!dx('confirmado').length && h`<p class="g">Sin diagnóstico confirmado.</p>`}</section>
  <section><header style="margin-bottom:10px"><h2>Sugerencias</h2></header>
  ${!a.consiente ? h`<p class="g">Apagadas, igual que las alertas de riesgo: el paciente no ha autorizado el análisis de sus notas. Se activa en «Editar datos».</p>` : h`${a.sugerencias.map((s, i) => h`<details class="sug" name="sug" data-i="${i}" ${i === abierta ? 'open' : ''}><summary><span class="niv ${s.coincidencia}" role="img" aria-label="Coincidencia ${s.coincidencia}" title="Coincidencia ${s.coincidencia}"><i></i><i></i><i></i></span><span><b>${s.nombre}</b> <span class="g c">${s.codigo}</span></span>${ico('abajo')}</summary><div class="cont">
      ${s.senales.length > 0 && h`<ul class="ind">${s.senales.map((x) => h`<li><button data-a="citar" data-fecha="${x.fecha}" data-texto="${x.texto}" title="Ver en la nota"><b>${x.nombre}</b>${x.origen && h` <i class="g c" style="font-style:normal">${x.origen}</i>`}<span>${x.texto}</span></button></li>`)}</ul>`}
      ${s.aprendido && h`<p class="sub"><b>Similar a ${s.casos} casos confirmados aquí</b> por: ${s.palabras.join(', ')}.</p>`}
      ${s.explorar.length > 0 && h`<p class="sub"><b>Falta explorar</b> ${s.explorar.map((x) => x.toLowerCase()).join('; ')}.</p>`}
      ${s.fuentes.length > 0 && h`<ul class="enl c">${s.fuentes.map(enlaceFuente)}</ul>`}
      <div class="acc"><button class="b p" data-a="confirmar" data-i="${i}">Confirmar</button><button class="b" data-a="descartar" data-i="${i}">Descartar</button></div></div></details>`)}
    ${!a.sugerencias.length && h`<p class="g">${a.notas ? 'Las notas no tienen señales suficientes para sugerir algo.' : 'Aparecen al guardar la primera nota.'}</p>`}
    <p class="sub" style="margin-top:16px">Orientación automática por palabras, no un diagnóstico. Puede equivocarse u omitir señales, también las de riesgo.</p>`}</section>
  ${dx('descartado').length > 0 && h`<section><h2 style="margin-bottom:8px">Descartado</h2>${dx('descartado').map((d) => h`<div class="dx"><span>${d.nombre}</span><button class="t" data-a="retirar" data-id="${d.id}">Reconsiderar</button></div>`)}</section>`}`;
}
/** Lleva a la nota y marca la frase en que se basa una señal. */
function citarEnNota({ fecha, texto }) {
  if (movil.matches) verPestana('notas');
  for (const m of document.querySelectorAll('.nota mark')) m.replaceWith(m.textContent);
  const re = new RegExp(texto.replace(/^…|…$/g, '').trim().split(/\s+/).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+'));
  for (const el of document.querySelectorAll('.nota')) {
    if (el.dataset.fecha !== fecha) continue;
    const p = $('p', el); const t = p.textContent.normalize('NFC'); const m = re.exec(t); if (!m) continue;
    pon(p, h`${t.slice(0, m.index)}<mark>${m[0]}</mark>${t.slice(m.index + m[0].length)}`);
    $('mark', p).scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); return;
  }
}
function verPestana(k) {
  pestana = k; const m = $('.mesa'); m.dataset.ver = k;
  for (const b of m.querySelectorAll('[role=tab]')) b.setAttribute('aria-selected', b.dataset.p === k);
  for (const x of m.querySelectorAll('[data-panel]')) x.hidden = x.dataset.panel !== (k === 'notas' ? 'apoyo' : k);
}
async function dialogoDx(s) {
  const cat = s ? [] : await pedir('GET', 'catalogo');
  abrir(s ? 'Confirmar diagnóstico' : 'Añadir diagnóstico', h`${campo('Diagnóstico', 'nombre', s?.nombre, 'required list="catalogo" autocomplete="off"')}<datalist id="catalogo">${cat.map((c) => h`<option value="${c.nombre}">${c.codigo}</option>`)}</datalist>${campo('Código CIE-10', 'codigo', s?.codigo, 'required maxlength="12" autocomplete="off"')}${s && h`<p class="g c">Ajuste el código según episodio, gravedad o especificador.</p>`}${area('Fundamento clínico (opcional)', 'comentario')}`,
  async (d) => { await pedir('POST', `pacientes/${actual.id}/diagnosticos`, { ...d, estado: 'confirmado', sugerido: !!s }); cerrar(); avisar('Diagnóstico confirmado'); navegar(); }, 'Confirmar');
  if (!s) $('#dialogo [name=nombre]').oninput = (e) => { const c = cat.find((x) => x.nombre === e.target.value); if (c) $('#dialogo [name=codigo]').value = c.codigo; };
}

// ---------- aprendizaje ----------
let vistaA = 'revisar'; let grupoA = null;
async function verAprendizaje() {
  const [a, c] = await Promise.all([pedir('GET', 'aprendizaje'), pedir('GET', 'cerebro')]); const e = a.evaluacion; const ul = c.ultima;
  const nombre = (k) => a.diagnosticos.find((d) => d.codigo === k)?.nombre || k; const pend = c.propuestas.filter((p) => p.estado === 'pendiente');
  const ok = (x) => Math.round(x * e.evaluados); const pes = (k, t) => h`<button role="tab" data-a="vista-a" data-p="${k}" aria-selected="${k === vistaA}">${t}</button>`;
  return h`<header class="lema"><h1>${e.evaluados ? h`En <b>${ok(e.conAprendizaje)} de ${e.evaluados} casos</b> confirmados, el diagnóstico correcto estuvo entre las tres primeras sugerencias.` : a.casos ? h`<b>${a.casos} ${a.casos === 1 ? 'caso confirmado' : 'casos confirmados'}.</b> Con ${e.faltan} más se podrá medir cuánto acierta.` : h`El sistema aprende con <b>cada diagnóstico que usted confirma</b> o descarta.`}</h1>
    ${e.evaluados > 0 && h`<p>Cada caso se le ocultó al sistema antes de preguntarle. Solo con la guía inicial habrían sido ${ok(e.soloGuia)}. Con pocos casos, esta cifra varía mucho.</p>`}</header>
  <div class="tira"><div class="pest" role="tablist">${pes('revisar', `Por revisar${pend.length ? ` (${pend.length})` : ''}`)}${pes('casos', 'Casos')}${pes('biblio', 'Biblioteca')}</div><div class="fin"><span>${c.leyendo ? 'Leyendo fuentes oficiales' : ul ? `Leído el ${local(ul.momento)}` : 'Sin lecturas todavía'}</span><button class="b" data-a="leer" ${c.leyendo ? 'disabled' : ''}>${ico('leer')}Leer ahora</button></div></div>
  ${ul?.errores > 0 && h`<p class="error" style="padding:14px var(--orilla) 0">${ul.errores} consultas fallaron (${ul.error}). Se intentará de nuevo.</p>`}
  ${vistaA === 'revisar' ? revisar(c, pend, nombre) : vistaA === 'casos' ? verCasos(a) : verBiblio(c, nombre)}`;
}
const agrupar = (l) => [...new Set(l.map((p) => p.codigo))].map((k) => [k, l.filter((p) => p.codigo === k)]);
function revisar(c, pend, nombre) {
  const apr = c.propuestas.filter((p) => p.estado === 'aprobada'); const g = agrupar(pend);
  if (!g.some(([k]) => k === grupoA) && grupoA !== 'aprobadas') grupoA = g[0]?.[0] ?? (apr.length ? 'aprobadas' : null);
  if (grupoA === 'aprobadas' && !apr.length) grupoA = g[0]?.[0] ?? null;
  if (!grupoA) return h`<div class="rev"><p class="g">Nada por revisar. Cada día se leen MedlinePlus y PubMed; las señales nuevas aparecerán aquí.</p></div>`;
  const apro = grupoA === 'aprobadas';
  return h`<div class="cola"><nav aria-label="Diagnósticos">${g.map(([k, l]) => h`<button data-a="grupo" data-k="${k}" aria-pressed="${k === grupoA}">${nombre(k)}<span class="g">${l.length}</span></button>`)}${apr.length > 0 && h`<button data-a="grupo" data-k="aprobadas" aria-pressed="${apro}">Aprobadas<span class="g">${apr.length}</span></button>`}</nav>
  <section class="rev"><h2>${apro ? 'Señales aprobadas' : nombre(grupoA)}</h2><p class="g">${apro ? 'Suman a las sugerencias de todo el consultorio, pero nunca bastan por sí solas.' : 'Señales halladas en MedlinePlus. No influyen hasta que un psicólogo las aprueba para todo el consultorio.'}</p>
  <ul>${apro ? apr.map((p) => h`<li><span>${p.busqueda || p.frase} <span class="g c">${nombre(p.codigo)}</span></span><button class="t" data-a="senal" data-id="${p.id}">Quitar</button></li>`) : g.find(([k]) => k === grupoA)[1].map((p) => h`<li><span>${p.frase}</span><a class="k" href="${p.url}" target="_blank" rel="noopener noreferrer" aria-label="Ver la fuente" title="Ver la fuente">${ico('fuera')}</a><button class="k" data-a="senal" data-id="${p.id}" aria-label="Rechazar: ${p.frase}" title="Rechazar">${ico('cerrar')}</button><button class="b" data-a="senal" data-id="${p.id}" data-si="1" data-frase="${p.frase}">Aprobar</button></li>`)}</ul></section></div>`;
}
function verCasos(a) {
  const con = a.diagnosticos.filter((d) => d.casos); const sin = a.diagnosticos.filter((d) => !d.casos);
  return h`<div class="casos">${con.map((d) => h`<div class="caso"><div><b>${d.nombre}</b> <span class="g c">${d.codigo}</span></div><div class="cuad" role="img" aria-label="${d.casos} casos">${Array.from({ length: Math.min(24, Math.max(d.casos, a.minimo)) }, (_, i) => h`<i class="${i < d.casos ? '' : 'f'}"></i>`)}${d.casos > 24 && h`<span class="g c">+${d.casos - 24}</span>`}</div><span class="${d.activo ? '' : 'g'} c">${d.activo ? 'Ya influye' : d.casos < a.minimo ? `Faltan ${a.minimo - d.casos}` : 'En espera'}</span></div>`)}
    ${sin.length > 0 && h`<section class="sin"><h2>Sin casos confirmados</h2><p class="g">Usan solo la guía inicial. Lo aprendido empieza a influir con ${a.minimo} pacientes.</p><ul>${sin.map((d) => h`<li>${d.nombre}</li>`)}</ul></section>`}</div>`;
}
const verBiblio = (c, nombre) => h`<div class="biblio">${c.biblioteca.length ? agrupar(c.biblioteca).sort(([x], [y]) => nombre(x).localeCompare(nombre(y), 'es')).map(([k, l]) => h`<section><h3>${nombre(k)}</h3><ul class="enl">${l.map(enlaceFuente)}</ul></section>`) : h`<p class="g" style="padding:20px 0">Vacía hasta la primera lectura.</p>`}</div>`;

// ---------- ajustes ----------
async function verAjustes() {
  const [us, aud, deAlba] = yo.admin ? await Promise.all([pedir('GET', 'usuarios'), pedir('GET', 'auditoria'), alba.ajustes()]) : [];
  const dias = yo.admin ? [...aud.reduce((m, x) => { const k = new Date(x.momento).toLocaleDateString('es-PR', { timeZone: 'America/Puerto_Rico', weekday: 'long', day: 'numeric', month: 'long' }); return m.set(k, [...(m.get(k) || []), x]); }, new Map())] : [];
  return h`<div class="titulo"><h1>Ajustes</h1></div><div class="aj">
  <section><div><h2>Su cuenta</h2></div><div class="per"><div><b>${yo.nombre}</b><div class="g">${yo.correo}</div></div><span></span><div class="acc"><button class="t" data-a="clave">Cambiar contraseña</button><button class="t" data-a="salir">${textoSalir()}</button></div></div></section>
  ${yo.admin && h`${deAlba}<section><div><h2>Equipo</h2><p class="g c">Cada psicólogo ve solo a sus pacientes. Recepción ve contactos y agenda, nunca notas ni diagnósticos.</p></div><div>${us.map((x) => h`<div class="per"><div><b>${x.nombre}</b><div class="g">${x.correo}</div></div><span class="c">${x.rol === 'psicologo' ? 'Psicología' : 'Recepción'}${x.admin ? ', admin.' : ''}${!x.activo ? ', inactivo' : ''}</span><div class="acc">${x.id !== yo.id && h`<button class="t" data-a="clave-usuario" data-id="${x.id}">Contraseña</button><button class="t" data-a="alternar-usuario" data-id="${x.id}" data-activo="${x.activo}">${x.activo ? 'Desactivar' : 'Activar'}</button>`}</div></div>`)}<button class="b" data-a="nuevo-usuario">${ico('persona')}Añadir usuario</button></div></section>
  <section><div><h2>Registro de accesos</h2><p class="g c">Últimos 200 movimientos. Nadie puede modificarlo.</p></div><div class="reg" tabindex="0" aria-label="Registro de accesos">${dias.map(([d, l]) => h`<h3>${may(d)}</h3><ul>${l.map((x) => h`<li><span class="g">${new Date(x.momento).toLocaleTimeString('es-PR', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Puerto_Rico' })}</span><span class="g">${x.nombre || '—'}</span><span>${may(x.accion)}</span></li>`)}</ul>`)}</div></section>`}</div>`;
}
const claveNueva = (n) => campo('Contraseña (mínimo 12 caracteres)', n, '', 'type="password" autocomplete="new-password" minlength="12" required');

// ---------- Alba y cuentas ----------
let practica = null; // paciente elegido al venir de su expediente
const comun = { h, pon, $, ico, pedir, flujo, abrir, cerrar, avisar, campo, area, lista_, segmento, casilla, navegar, fmt, hora, may, mas, hoy, ahora, cuando, enlaceWa, movil, yo: () => yo, marca: () => marca, paciente: () => actual, recordado: () => practica, ruta: (r) => { rutaVista = r; } };
const cuentas = crearCuentas(comun);
const voz = crearVoz({ pedir });
const alba = crearAlba({ ...comun, cuentas, voz });
const hola = crearHola({ ...comun, voz, bloqueada: () => !!candado, activo: () => { actividad = Date.now(); }, preguntar: alba.preguntar, ocupada: alba.ocupada });

// ---------- acciones ----------
const ACCIONES = {
  ...cuentas.acciones, ...alba.acciones, ...hola.acciones, practicar: (d) => { practica = d.id; location.hash = 'alba-simulador'; },
  cerrar, reintentar: () => navegar(), recargar: () => { borradores = {}; location.reload(); },
  paleta: abrirPaleta, elegir: (d) => elegir(+d.n),
  salir: () => {
    const fin = async () => { await pedir('POST', 'salir'); borradores = {}; location.hash = ''; location.reload(); };
    if (!hayBorrador()) return fin();
    abrir('Hay una nota sin guardar', h`<p>Si sale ahora, se perderá lo que escribió.</p>`, fin, 'Salir sin guardar');
  },
  semana: (d) => { lunes = +d.n ? mas(lunes, +d.n) : lunesDe(hoy()); diaSel = +d.n ? null : hoy(); navegar(); },
  dias: (d) => { completa = d.n === '1'; navegar(); }, dia: (d) => { diaSel = d.d; navegar(); },
  'nueva-cita': (d) => dialogoCita(d.dia ? { inicio: `${d.dia}T09:00` } : {}),
  hueco: (d, e, el) => { const paso = el.offsetHeight / getComputedStyle(el.closest('.cal')).getPropertyValue('--n') / 2; const m = Math.floor((e.clientY - el.getBoundingClientRect().top) / paso) * 30 + d.de * 60; dialogoCita({ inicio: `${d.dia}T${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` }); },
  cita: (d) => dialogoCitaExistente(citas.find((c) => c.id === d.id)),
  'cita-de': () => dialogoCita({ paciente: actual.id }),
  arch: (d) => { verArch = d.n === '1'; navegar(); },
  'nuevo-paciente': () => dialogoPaciente(), 'editar-paciente': () => dialogoPaciente(actual),
  pestana: (d) => verPestana(d.p), citar: (d) => citarEnNota(d),
  'editar-nota': (d) => { const n = actual.notas.find((x) => x.id === d.id); abrir('Editar nota', h`${campo('Fecha', 'fecha', n.fecha, `type="date" max="${hoy()}" required`)}${area('Nota', 'contenido', n.contenido, 'rows="12"')}<p class="g c">La versión anterior queda guardada en el expediente.</p>`, async (x) => { await pedir('PUT', `notas/${n.id}`, x); cerrar(); avisar('Nota actualizada'); navegar(); }); },
  versiones: async (d) => { const v = await pedir('GET', `notas/${d.id}/versiones`); abrir('Versiones anteriores', v.map((x) => h`<article><h3>Reemplazada el ${local(x.reemplazada)}</h3><p style="white-space:pre-wrap;margin-top:6px">${x.contenido}</p></article>`)); },
  'dx-manual': () => dialogoDx(), confirmar: (d) => dialogoDx(analisis.sugerencias[d.i]),
  descartar: async (d) => { const s = analisis.sugerencias[d.i]; await pedir('POST', `pacientes/${actual.id}/diagnosticos`, { codigo: s.codigo, nombre: s.nombre, estado: 'descartado', sugerido: true }); abierta = 0; avisar('Descartado. El sistema lo tendrá en cuenta.'); navegar(); },
  retirar: async (d) => { await pedir('POST', `diagnosticos/${d.id}/retirar`); avisar('Diagnóstico retirado'); navegar(); },
  'vista-a': (d) => { vistaA = d.p; navegar(); }, grupo: (d) => { grupoA = d.k; navegar(); },
  leer: async () => {
    await pedir('POST', 'cerebro/leer'); avisar('Leyendo fuentes. Tarda cerca de un minuto.'); await navegar();
    const v = setInterval(async () => { if (!location.hash.startsWith('#aprendizaje') || candado) return clearInterval(v); try { if (!(await pedir('GET', 'cerebro')).leyendo) { clearInterval(v); navegar(); } } catch { clearInterval(v); } }, 4000);
  },
  senal: async (d) => {
    const fin = async (x) => { await pedir('POST', `propuestas/${d.id}`, x); if ($('#dialogo').open) cerrar(); navegar(); };
    if (!d.si) return fin({ aprobar: false });
    abrir('Aprobar señal', h`<p>«${d.frase}»</p>${campo('Cómo aparece en sus notas', 'busqueda', d.frase, 'required maxlength="110"')}<p class="g c">El sistema buscará oraciones que tengan todas esas palabras.</p>`, (x) => fin({ aprobar: true, busqueda: x.busqueda }), 'Aprobar');
  },
  clave: () => abrir('Cambiar contraseña', h`${campo('Contraseña actual', 'actual', '', 'type="password" autocomplete="current-password" required')}${claveNueva('nueva')}`, async (d) => { await pedir('POST', 'contrasena', d); cerrar(); avisar('Contraseña cambiada'); }),
  'nuevo-usuario': () => abrir('Añadir usuario', h`${campo('Nombre', 'nombre', '', 'required')}${campo('Correo', 'correo', '', 'type="email" required')}${segmento('Rol', 'rol', [['psicologo', 'Psicología'], ['recepcion', 'Recepción']], 'psicologo')}${claveNueva('clave')}${casilla('admin', false, 'Puede administrar usuarios y ver el registro de accesos')}`, async (d) => { await pedir('POST', 'usuarios', d); cerrar(); avisar('Usuario creado'); navegar(); }),
  'alternar-usuario': async (d) => { await pedir('PUT', `usuarios/${d.id}`, { activo: d.activo !== '1' }); navegar(); },
  'clave-usuario': (d) => abrir('Nueva contraseña', claveNueva('clave'), async (x) => { await pedir('PUT', `usuarios/${d.id}`, x); cerrar(); avisar('Contraseña cambiada'); }),
};
document.addEventListener('click', async (e) => {
  const s = e.target.closest('.sug>summary'); if (s) abierta = s.parentElement.open ? -1 : +s.parentElement.dataset.i;
  const el = e.target.closest('[data-a]'); if (!el) return;
  try { await ACCIONES[el.dataset.a](el.dataset, e, el); } catch (x) { avisar(x.message); }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('span[data-a]')) e.target.click(); });
document.addEventListener('input', (e) => {
  if (e.target.id === 'buscar') { filtro = e.target.value; pon($('#tabla'), directorio()); }
  if (e.target.id === 'alba-t') alba.escribe(e.target.value);
  const f = e.target.closest('#nota'); if (f) borradores[actual.id] = { texto: f.contenido.value, fecha: f.fecha.value };
});
document.addEventListener('keydown', (e) => { if (e.target.id === 'alba-t' && e.key === 'Enter' && !e.shiftKey && !e.isComposing && !movil.matches) { e.preventDefault(); e.target.form.requestSubmit(); } });
document.addEventListener('submit', async (e) => {
  if (e.target.id === 'alba-f') { e.preventDefault(); return alba.envia(e.target.texto.value).catch((x) => { $('.error', e.target).textContent = x.message; }); }
  if (e.target.id === 'sim-f') { e.preventDefault(); return alba.simula(Object.fromEntries(new FormData(e.target))).catch((x) => { $('.error', e.target).textContent = x.message; }); }
  if (e.target.id !== 'nota') return;
  e.preventDefault(); const f = e.target; const b = $('button', f); if (b.disabled) return; b.disabled = true;
  try { await pedir('POST', `pacientes/${actual.id}/notas`, { fecha: f.fecha.value, contenido: f.contenido.value }); delete borradores[actual.id]; avisar('Nota guardada'); await navegar(); } catch (x) { $('.error', f).textContent = x.message; } finally { b.disabled = false; }
});
setInterval(() => { if (yo && !candado && !document.querySelector('dialog[open]') && rutaVista === 'agenda' && !document.hidden && Date.now() - actividad < 19 * 60_000) navegar(); }, 5 * 60_000); // mueve la línea de "ahora"

// ---------- inicio ----------
async function iniciar() {
  const e = await pedir('GET', 'estado');
  marca = e.marca; document.title = marca.nombre; desfase = +u(e.ahora) + 30_000 - Date.now(); yo = e.usuario;
  pon($('#app'), '');
  if (yo) return navegar();
  pon($('#app'), h`<div class="acceso"><form><img src="/logo.png" alt="${marca.nombre}">${e.instalar && h`<div><h1>Primera configuración</h1><p class="g" style="margin-top:8px">El código aparece en la ventana donde inició el programa.</p></div>${campo('Código de instalación', 'codigo', '', 'required autocomplete="off"')}${campo('Su nombre', 'nombre', '', 'required')}`}
    ${campo('Correo', 'correo', '', 'type="email" autocomplete="username" required')}${e.instalar ? claveNueva('clave') : campo('Contraseña', 'clave', '', 'type="password" autocomplete="current-password" required')}<p class="error" role="alert"></p><button class="b p">${e.instalar ? 'Crear cuenta' : 'Entrar'}</button></form><div class="lamina" aria-hidden="true"><img src="/manos.svg" alt=""></div></div>`);
  formulario($('.acceso form'), async (d) => { await pedir('POST', e.instalar ? 'instalar' : 'entrar', d); await iniciar(); });
}
iniciar().catch((e) => pon($('#app'), h`<div class="vacio"><p class="error">${e.message}</p></div>`));
