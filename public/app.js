// ---------- utilidades ----------
const $ = (s, r = document) => r.querySelector(s);
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
class Html { constructor(t) { this.t = t; } toString() { return this.t; } }
const plano = (v) => (v instanceof Html ? v.t : Array.isArray(v) ? v.map(plano).join('') : v === null || v === undefined || v === false ? '' : String(v).replace(/[&<>"']/g, (c) => ESC[c]));
// Todo valor insertado se escapa, salvo otro fragmento h``.
const h = (p, ...v) => new Html(p.reduce((a, x, i) => a + x + (i < v.length ? plano(v[i]) : ''), ''));
const pon = (el, x) => { el.innerHTML = plano(x); };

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

// ---------- fechas (hora de Puerto Rico, como cadenas locales) ----------
const u = (s) => new Date(`${s.length === 10 ? `${s}T00:00` : s.slice(0, 16)}:00Z`);
const ahora = () => new Date(Date.now() + desfase).toISOString().slice(0, 16);
const hoy = () => ahora().slice(0, 10);
const mas = (f, n) => new Date(+u(f) + n * 864e5).toISOString().slice(0, 10);
const fmt = (s, o) => u(s).toLocaleString('es-PR', { timeZone: 'UTC', ...o });
const fechaL = (s) => fmt(s, { day: 'numeric', month: 'long', year: 'numeric' });
const hora = (s) => fmt(s, { hour: 'numeric', minute: '2-digit' });
const lunesDe = (f) => mas(f, -((u(f).getUTCDay() + 6) % 7));
const local = (iso) => new Date(iso).toLocaleString('es-PR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Puerto_Rico' });

// ---------- diálogos ----------
const cerrar = () => { $('#dialogo').close(); pon($('#dialogo'), ''); };
function abrir(titulo, contenido, alEnviar, boton = 'Guardar') {
  const d = $('#dialogo');
  pon(d, h`<form class="pila" novalidate><h2>${titulo}</h2>${contenido}<p class="error" role="alert"></p><div class="fila">${alEnviar && h`<button class="b">${boton}</button>`}<button type="button" class="b sec" data-a="cerrar">${alEnviar ? 'Cancelar' : 'Cerrar'}</button></div></form>`);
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
const campo = (et, nombre, valor = '', extra = '') => h`<label>${et}<input name="${nombre}" value="${valor}" ${new Html(extra)}></label>`;
const area = (et, nombre, valor = '', extra = '') => h`<label>${et}<textarea name="${nombre}" ${new Html(extra)}>${valor}</textarea></label>`;
const opciones = (l, sel) => l.map(([v, t]) => h`<option value="${v}" ${v === sel ? 'selected' : ''}>${t}</option>`);

let candado = null;
function bloquear() {
  return candado ??= new Promise((listo) => {
    const d = $('#candado');
    pon(d, h`<form class="pila"><img src="/logo.png" alt="${marca.nombre}"><h2>Sesión en pausa</h2><p class="suave">Por seguridad, escriba su contraseña para continuar donde estaba.</p>${campo('Correo', 'correo', yo.correo, 'type="email" autocomplete="username" readonly')}${campo('Contraseña', 'clave', '', 'type="password" autocomplete="current-password" required')}<p class="error" role="alert"></p><div class="fila"><button class="b">Continuar</button><button type="button" class="b sec" data-a="recargar">Entrar con otra cuenta</button></div></form>`);
    d.oncancel = (e) => e.preventDefault();
    if (!d.open) d.showModal();
    formulario($('form', d), async (x) => {
      const r = await fetch('/api/entrar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(x) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error);
      actividad = Date.now(); d.close(); pon(d, ''); candado = null; listo();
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
const VISTAS = { agenda: verAgenda, pacientes: verPacientes, paciente: verPaciente, aprendizaje: verAprendizaje, ajustes: verAjustes };
let borrador = null; // { id, texto, fecha } nota sin guardar
let turno = 0;
async function navegar() {
  if (!yo) return;
  const [v = 'agenda', id] = location.hash.slice(2).split('/');
  const nombre = VISTAS[v] ? v : 'agenda';
  const menu = [['agenda', 'Agenda'], ['pacientes', 'Pacientes'], ...(yo.rol === 'psicologo' ? [['aprendizaje', 'Aprendizaje']] : []), ['ajustes', 'Ajustes']];
  pon($('#app'), h`<header><a href="#/agenda"><img src="/logo.png" alt="${marca.nombre}"></a><nav aria-label="Principal">${menu.map(([k, t]) => h`<a href="#/${k}" ${new Html(k === nombre || (k === 'pacientes' && nombre === 'paciente') ? 'aria-current="page"' : '')}>${t}</a>`)}</nav><div class="quien"><span>${yo.nombre}</span><button class="b sec min" data-a="salir">Salir</button></div></header><main><p class="cargando">Cargando…</p></main>`);
  const t = ++turno; const m = $('main');
  try { const x = await VISTAS[nombre](id, m); if (t === turno && x) pon(m, x); } catch (e) { if (t === turno) pon(m, h`<p class="error">${e.message}</p>`); }
}
addEventListener('hashchange', () => {
  if (borrador?.texto && !location.hash.includes(borrador.id)) {
    if (!confirm('Hay una nota sin guardar. ¿Salir y perderla?')) { location.hash = `#/paciente/${borrador.id}`; return; }
    borrador = null;
  }
  navegar();
});
addEventListener('beforeunload', (e) => { if (borrador?.texto) e.preventDefault(); });

// ---------- agenda ----------
let lunes = null; let citas = []; let completa = false;
async function verAgenda() {
  lunes ??= lunesDe(hoy());
  citas = await pedir('GET', `citas?desde=${lunes}&hasta=${mas(lunes, 7)}`);
  const { dias: laborables = 5, desde = 8, hasta = 18 } = marca.horario || {};
  // Siempre se amplía si hay citas fuera del horario, para que ninguna quede oculta.
  const finde = completa ? 7 : Math.max(laborables, ...citas.map((c) => Math.floor((+u(c.inicio) - +u(lunes)) / 864e5) + 1));
  const dias = Array.from({ length: finde }, (_, i) => mas(lunes, i));
  const minutos = (s) => +s.slice(11, 13) * 60 + +s.slice(14, 16);
  const de = Math.min(desde, ...citas.map((c) => Math.floor(minutos(c.inicio) / 60)));
  const a = Math.max(hasta, ...citas.map((c) => (c.fin.slice(0, 10) > c.inicio.slice(0, 10) ? 24 : Math.ceil(minutos(c.fin) / 60))));
  const n = a - de; const angosto = innerWidth < 760;
  const boton = (c, estilo = '') => h`<button class="cita ${c.estado}" style="${estilo}" data-a="cita" data-id="${c.id}" title="${c.nombre}, ${ESTADOS[c.estado]}"><b>${c.nombre}</b>${hora(c.inicio)}${c.modalidad === 'virtual' ? ' · virtual' : ''}${angosto ? ` · ${ESTADOS[c.estado]}` : ''}</button>`;
  // Citas de distintos psicólogos a la misma hora (vista de recepción) van lado a lado.
  const columnas = (l) => l.map((c) => { const j = l.filter((x) => x.inicio < c.fin && x.fin > c.inicio); const k = j.indexOf(c); const w = 100 / j.length; const dur = (+u(c.fin) - +u(c.inicio)) / 60000; return boton(c, `top:${(minutos(c.inicio) - de * 60) * 64 / 60 + 1}px;height:${Math.max(24, dur * 64 / 60 - 2)}px;left:calc(${k * w}% + 3px);right:auto;width:calc(${w}% - 6px)`); });
  const delDia = (d) => citas.filter((c) => c.inicio.startsWith(d));
  const activas = citas.filter((c) => c.estado !== 'cancelada').length;
  return h`<div class="cab"><h1>${lunes.slice(0, 7) === dias.at(-1).slice(0, 7) ? +lunes.slice(8) : fmt(lunes, { day: 'numeric', month: 'long' })} al ${fmt(dias.at(-1), { day: 'numeric', month: 'long' })}</h1><span class="suave">${activas} ${activas === 1 ? 'cita' : 'citas'}</span>
    <div class="fila der"><button class="b sec min" data-a="semana" data-n="-7">Anterior</button><button class="b sec min" data-a="semana" data-n="0">Hoy</button><button class="b sec min" data-a="semana" data-n="7">Siguiente</button>${(completa || finde < 7) && h`<button class="b sec min" data-a="completa">${completa ? 'Ver días laborables' : 'Ver 7 días'}</button>`}<button class="b" data-a="nueva-cita">Nueva cita</button></div></div>
  ${angosto ? dias.map((d) => h`<section><h2>${fmt(d, { weekday: 'long', day: 'numeric' })}</h2><div class="lista-dia" style="margin-top:8px">${delDia(d).length ? delDia(d).map((c) => boton(c)) : h`<p class="suave">Sin citas</p>`}</div></section>`)
    : h`<div class="semana" style="--dias:${finde};--n:${n}"><div class="esq"></div>${dias.map((d) => h`<div class="dia-t ${d === hoy() ? 'hoy' : ''}">${fmt(d, { weekday: 'long' })}<b>${+d.slice(8)}</b></div>`)}
      <div class="horas">${Array.from({ length: n }, (_, i) => h`<span style="top:${i * 64}px">${(de + i) % 12 || 12} ${de + i < 12 ? 'am' : 'pm'}</span>`)}</div>${dias.map((d) => h`<div class="col" data-a="hueco" data-dia="${d}" data-de="${de}">${columnas(delDia(d))}</div>`)}</div><p class="suave peq" style="margin-top:10px">Toque un espacio vacío para agendar.</p>`}`;
}
async function dialogoCita({ inicio, paciente } = {}) {
  const lista = (await pedir('GET', 'pacientes')).filter((p) => !p.archivado);
  if (!lista.length) return abrir('Nueva cita', h`<p>Primero añada un paciente.</p>`);
  abrir('Nueva cita', h`<label>Paciente<select name="paciente">${opciones(lista.map((p) => [p.id, p.nombre]), paciente)}</select></label>
    <div class="dos">${campo('Fecha', 'dia', (inicio || ahora()).slice(0, 10), 'type="date" required')}${campo('Hora', 'hora', inicio?.slice(11) || '09:00', 'type="time" required')}</div>
    <div class="dos"><label>Duración<select name="duracion">${opciones([30, 45, 50, 60, 90, 120].map((x) => [x, `${x} minutos`]), 50)}</select></label><label>Modalidad<select name="modalidad">${opciones([['presencial', 'Presencial'], ['virtual', 'Virtual']])}</select></label></div>
    <div class="dos">${campo('Número de citas', 'repetir', 1, 'type="number" min="1" max="26"')}<label>Se repite<select name="cada">${opciones([[7, 'Cada semana'], [14, 'Cada dos semanas']])}</select></label></div>`,
  async ({ dia, hora: hr, ...d }) => { const r = await pedir('POST', 'citas', { ...d, inicio: `${dia}T${hr}` }); cerrar(); avisar(r.creadas > 1 ? `${r.creadas} citas creadas` : 'Cita creada'); navegar(); }, 'Agendar');
}
function dialogoCitaExistente(c) {
  const tel = c.telefono.replace(/\D/g, ''); const wa = tel.length === 10 ? `1${tel}` : tel;
  // El recordatorio no menciona psicología: otra persona puede ver el teléfono.
  const msj = `Hola, le recordamos su cita el ${fmt(c.inicio, { weekday: 'long', day: 'numeric', month: 'long' })} a las ${hora(c.inicio)} Responda para confirmar${marca.telefono ? ` o llame al ${marca.telefono}` : ''}. Gracias.`;
  abrir(c.nombre, h`<p>${fmt(c.inicio, { weekday: 'long', day: 'numeric', month: 'long' })}, ${hora(c.inicio)} a ${hora(c.fin)}</p>
    <label>Estado<select name="estado">${opciones(Object.entries(ESTADOS), c.estado)}</select></label>
    <div class="dos">${campo('Fecha', 'dia', c.inicio.slice(0, 10), 'type="date" required')}${campo('Hora', 'hora', c.inicio.slice(11), 'type="time" required')}<label>Modalidad<select name="modalidad">${opciones([['presencial', 'Presencial'], ['virtual', 'Virtual']], c.modalidad)}</select></label></div>
    <p class="fila"><a href="#/paciente/${c.paciente}" data-a="cerrar">Abrir expediente</a>${wa.length >= 10 && h`<a href="https://wa.me/${wa}?text=${encodeURIComponent(msj)}" target="_blank" rel="noopener noreferrer">Recordar por WhatsApp</a>`}</p>`,
  async ({ dia, hora: hr, ...d }) => { await pedir('PUT', `citas/${c.id}`, { ...d, inicio: `${dia}T${hr}` }); cerrar(); avisar('Cita actualizada'); navegar(); });
}

// ---------- pacientes ----------
let lista = [];
async function verPacientes() {
  lista = await pedir('GET', 'pacientes');
  if (!lista.length) return h`<div class="cab"><h1>Pacientes</h1></div><p style="margin-bottom:16px">Todavía no hay pacientes. Añada el primero para abrir su expediente y agendar.</p><button class="b" data-a="nuevo-paciente">Añadir paciente</button>`;
  return h`<div class="cab"><h1>Pacientes</h1><button class="b der" data-a="nuevo-paciente">Añadir paciente</button></div>
  <div class="fila" style="margin-bottom:14px"><label style="flex:1 1 260px;max-width:420px">Buscar<input id="buscar" type="search" placeholder="Nombre o teléfono" autocomplete="off"></label><label class="check" style="align-self:end;padding-bottom:10px"><input type="checkbox" id="archivados">Mostrar archivados</label></div><div class="tabla" id="tabla">${tablaPacientes('', false)}</div>`;
}
const llano = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function tablaPacientes(q, arch) {
  const f = lista.filter((p) => (arch || !p.archivado) && (llano(p.nombre).includes(llano(q)) || (q.replace(/\D/g, '') && p.telefono.replace(/\D/g, '').includes(q.replace(/\D/g, '')))));
  if (!f.length) return h`<p class="suave">Ningún paciente coincide.</p>`;
  return h`<table class="pacientes"><thead><tr><th>Nombre</th><th class="oculta">Teléfono</th><th>Próxima cita</th></tr></thead><tbody>${f.map((p) => h`<tr><td><a href="#/paciente/${p.id}">${p.nombre}</a>${p.archivado && h` <span class="suave peq">(archivado)</span>`}</td><td class="oculta">${p.telefono || '—'}</td><td>${p.proxima ? `${fmt(p.proxima, { day: 'numeric', month: 'short' })}, ${hora(p.proxima)}` : h`<span class="suave">Sin cita</span>`}</td></tr>`)}</tbody></table>`;
}
async function dialogoPaciente(p) {
  const clin = yo.rol === 'psicologo';
  const psi = !clin && !p ? await pedir('GET', 'psicologos') : [];
  abrir(p ? 'Editar expediente' : 'Nuevo paciente', h`${campo('Nombre completo', 'nombre', p?.nombre, 'required maxlength="120"')}
    ${psi.length > 0 && h`<label>Psicólogo<select name="psicologo">${opciones(psi.map((x) => [x.id, x.nombre]))}</select></label>`}
    <div class="dos">${campo('Teléfono', 'telefono', p?.telefono, 'type="tel"')}${campo('Correo', 'correo', p?.correo, 'type="email"')}${campo('Fecha de nacimiento', 'nacimiento', p?.nacimiento, `type="date" max="${hoy()}"`)}${campo('Encargado (si es menor de edad)', 'encargado', p?.encargado)}${campo('Contacto de emergencia', 'emergencia', p?.emergencia)}</div>
    ${clin && h`${area('Motivo de consulta', 'motivo', p?.motivo)}${area('Antecedentes', 'antecedentes', p?.antecedentes)}${area('Medicamentos', 'medicamentos', p?.medicamentos)}${area('Fe y comunidad (opcional)', 'fe', p?.fe)}
    <label class="check"><input type="checkbox" name="consiente" ${p?.consiente ? 'checked' : ''}><span>El paciente (o su encargado, si es menor) autoriza que el sistema analice sus notas para sugerir diagnósticos y aprender de su caso. Puede retirarlo cuando quiera.</span></label>`}
    ${p && h`<label class="check"><input type="checkbox" name="archivado" ${p.archivado ? 'checked' : ''}><span>Archivar expediente (se conserva, pero sale de la lista)</span></label>`}`,
  async (d) => { const r = await pedir(p ? 'PUT' : 'POST', p ? `pacientes/${p.id}` : 'pacientes', d); cerrar(); avisar('Expediente guardado'); if (p) navegar(); else location.hash = `#/paciente/${r.id}`; });
}

// ---------- expediente ----------
let actual = null; let analisis = null;
async function verPaciente(id) {
  if (!/^[a-f0-9]{24}$/.test(id || '')) throw new Error('Paciente no encontrado.');
  const p = actual = await pedir('GET', `pacientes/${id}`);
  const clin = yo.rol === 'psicologo';
  analisis = clin ? await pedir('GET', `pacientes/${id}/analisis`) : null;
  const edad = p.nacimiento && Math.floor((+u(hoy()) - +u(p.nacimiento)) / 31557600000);
  const dato = (t, v) => v && h`<dt>${t}</dt><dd>${v}</dd>`;
  const datos = h`<section class="bloque"><h2>Datos</h2><dl>${dato('Teléfono', p.telefono)}${dato('Correo', p.correo)}${dato('Encargado', p.encargado)}${dato('Emergencia', p.emergencia)}${dato('Motivo', p.motivo)}${dato('Antecedentes', p.antecedentes)}${dato('Medicamentos', p.medicamentos)}${dato('Fe y comunidad', p.fe)}</dl></section>
    <section class="bloque"><h2>Citas</h2>${p.citas.length ? h`<div class="tabla"><table><tbody>${p.citas.slice(0, 12).map((c) => h`<tr><td>${fechaL(c.inicio)}, ${hora(c.inicio)}</td><td>${ESTADOS[c.estado]}</td></tr>`)}</tbody></table></div>` : h`<p class="suave">Sin citas todavía.</p>`}</section>`;
  const cab = h`<div class="cab"><h1>${p.nombre}</h1>${p.nacimiento && h`<span class="suave">${edad} años</span>`}<div class="fila der"><button class="b sec" data-a="editar-paciente">Editar datos</button><button class="b ${clin ? 'sec' : ''}" data-a="cita-de">Agendar cita</button></div></div>`;
  if (!clin) return h`${cab}<div style="max-width:760px">${datos}</div>`;
  const b = borrador?.id === id ? borrador : null;
  const dx = (e) => p.diagnosticos.filter((d) => d.estado === e);
  return h`${cab}<div class="exp"><div>
    <section class="bloque"><form id="nota" class="pila"><div class="fila"><h2>Nueva nota de sesión</h2><label class="der"><input name="fecha" type="date" aria-label="Fecha de la sesión" value="${b?.fecha || hoy()}" max="${hoy()}" required></label></div><textarea name="contenido" id="nota-texto" aria-label="Nota de sesión" rows="7" placeholder="Escriba lo observado y lo que refiere el paciente…">${b?.texto}</textarea><p class="error" role="alert"></p><div><button class="b">Guardar y analizar</button></div></form></section>
    <section class="bloque"><h2>Notas anteriores</h2>${p.notas.length ? p.notas.map((n) => h`<article class="nota"><div class="fila"><h3>${fechaL(n.fecha)}</h3><span class="suave peq">${n.autor}</span><button class="enlace der" data-a="editar-nota" data-id="${n.id}">Editar</button>${n.editado && h`<button class="enlace" data-a="versiones" data-id="${n.id}">Ver versiones</button>`}</div><p>${n.contenido}</p></article>`) : h`<p class="suave">Aún no hay notas.</p>`}</section>
    ${datos}</div>
    <aside class="pila"><section class="bloque" style="padding-bottom:6px"><div class="fila"><h2>Diagnósticos confirmados</h2><button class="enlace der" data-a="dx-manual">Añadir</button></div>${dx('confirmado').length ? dx('confirmado').map((d) => h`<div><strong>${d.nombre}</strong> <span class="suave">${d.codigo}</span><div class="fila peq suave"><span>${fechaL(d.creado)}</span><button class="enlace" data-a="retirar" data-id="${d.id}">Retirar</button></div>${d.comentario && h`<p class="peq">${d.comentario}</p>`}</div>`) : h`<p class="suave">Ninguno todavía.</p>`}
      ${dx('descartado').length > 0 && h`<details><summary>Descartados (${dx('descartado').length})</summary>${dx('descartado').map((d) => h`<div class="fila peq"><span>${d.nombre}</span><button class="enlace" data-a="retirar" data-id="${d.id}">Volver a considerar</button></div>`)}</details>`}</section>
    ${panelApoyo(analisis)}</aside></div>`;
}
const enlaceFuente = (f) => h`<li><a href="${f.url}" target="_blank" rel="noopener noreferrer">${f.titulo}</a> <span class="suave peq">${f.fuente}</span></li>`;
function panelApoyo(a) {
  if (!a.consiente) return h`<section class="apoyo"><h2>Apoyo diagnóstico</h2><p>Está apagado, incluidas las alertas de riesgo, porque el paciente no ha autorizado el análisis de sus notas. Si lo autoriza, márquelo en «Editar datos».</p></section>`;
  return h`<section class="apoyo" aria-label="Apoyo diagnóstico"><div><h2>Apoyo diagnóstico</h2><p class="suave peq">Es un consejo, no un diagnóstico. Solo lee palabras de sus notas y puede equivocarse u omitir algo, también en las alertas de riesgo.</p></div>
    ${a.riesgos.map((r) => h`<div class="riesgo ${r.activo ? '' : 'neg'}"><h3>${r.activo ? r.nombre : `${r.nombre}: mencionado como negado`}</h3>${r.citas.map((c) => h`<q>${c.texto}</q>`)}<p class="peq">${r.activo ? (r.nombre === 'Riesgo de suicidio' ? 'Evalúe hoy el riesgo y el plan de seguridad. Línea PAS: 1-800-981-0023. Línea 988.' : 'Evalúe la seguridad del paciente y sus deberes legales de notificación.') : 'Confirme que la lectura es correcta.'}</p></div>`)}
    ${a.sugerencias.length ? a.sugerencias.map((s, i) => h`<article class="sug"><div class="fila" style="flex-wrap:nowrap;align-items:start"><h3>${s.nombre} <span class="suave peq">${s.codigo}</span></h3><span class="nivel ${s.coincidencia} der">Coincidencia ${s.coincidencia}</span></div>
      ${s.senales.length > 0 && h`<ul>${s.senales.map((x) => h`<li><strong>${x.nombre}</strong>${x.origen && h` <span class="suave peq">según ${x.origen}</span>`}<q>${x.texto}</q></li>`)}</ul>`}
      ${s.aprendido && h`<p class="apr">Se parece a ${s.casos} casos confirmados en este consultorio. Palabras en común: ${s.palabras.join(', ')}.</p>`}
      ${s.explorar.length > 0 && h`<details><summary>Qué falta explorar (${s.explorar.length})</summary><ul>${s.explorar.map((x) => h`<li>${x}</li>`)}</ul></details>`}
      ${s.fuentes.length > 0 && h`<details><summary>Leer en fuentes oficiales</summary><ul>${s.fuentes.map(enlaceFuente)}</ul></details>`}
      <div class="fila"><button class="b min" data-a="confirmar" data-i="${i}">Confirmar</button><button class="b sec min" data-a="descartar" data-i="${i}">Descartar</button></div></article>`)
    : h`<p>${a.notas ? 'Las notas no tienen señales suficientes para sugerir algo.' : 'Las sugerencias aparecen al guardar la primera nota.'}</p>`}</section>`;
}
async function dialogoDx(s) {
  const cat = s ? [] : await pedir('GET', 'catalogo');
  abrir(s ? 'Confirmar diagnóstico' : 'Añadir diagnóstico', h`${s && h`<p class="suave">Ajuste el código si corresponde a un episodio, gravedad o especificador distinto.</p>`}
    ${campo('Diagnóstico', 'nombre', s?.nombre, 'required list="catalogo" autocomplete="off"')}<datalist id="catalogo">${cat.map((c) => h`<option value="${c.nombre}">${c.codigo}</option>`)}</datalist>${campo('Código CIE-10', 'codigo', s?.codigo, 'required maxlength="12" autocomplete="off"')}${area('Fundamento clínico (opcional)', 'comentario')}`,
  async (d) => { await pedir('POST', `pacientes/${actual.id}/diagnosticos`, { ...d, estado: 'confirmado', sugerido: !!s }); cerrar(); avisar('Diagnóstico guardado'); navegar(); }, 'Confirmar');
  if (!s) $('#dialogo [name=nombre]').oninput = (e) => { const c = cat.find((x) => x.nombre === e.target.value); if (c) $('#dialogo [name=codigo]').value = c.codigo; };
}

// ---------- aprendizaje ----------
async function verAprendizaje() {
  const [a, c] = await Promise.all([pedir('GET', 'aprendizaje'), pedir('GET', 'cerebro')]); const e = a.evaluacion; const pct = (x) => `${Math.round(x * 100)}%`;
  const max = Math.max(a.minimo, ...a.diagnosticos.map((d) => d.casos)); const activos = a.diagnosticos.filter((d) => d.activo).length;
  return h`<h1>Lo que el sistema ha aprendido</h1><p style="max-width:70ch;margin-top:10px">Cada diagnóstico que usted confirma o descarta mejora las sugerencias siguientes. Un diagnóstico empieza a usar lo aprendido con ${a.minimo} pacientes confirmados. Todo ocurre en este servidor.</p>
  <div class="cifras"><div><div class="grande">${a.casos}</div>casos confirmados con notas</div><div><div class="grande">${activos}</div>diagnósticos con aprendizaje activo</div>${e.evaluados > 0 && h`<div><div class="grande">${pct(e.conAprendizaje)}</div>acierto entre las 3 primeras sugerencias</div>`}</div>
  <p class="suave" style="max-width:70ch;margin-bottom:24px">${e.evaluados ? `Medido con ${e.evaluados} casos, ocultando cada uno al sistema antes de preguntarle. Con la guía inicial sola sería ${pct(e.soloGuia)}. Con pocos casos esta cifra varía mucho.` : `Faltan ${e.faltan} casos confirmados para poder medir su acierto.`}</p>
  ${verCerebro(c, a.diagnosticos)}
  <h2 style="margin-bottom:10px">Casos por diagnóstico</h2>
  <div class="tabla"><table><thead><tr><th>Diagnóstico</th><th>Casos</th><th class="oculta"></th><th>Aprendizaje</th></tr></thead><tbody>${a.diagnosticos.map((d) => h`<tr><td>${d.nombre} <span class="suave peq">${d.codigo}</span></td><td>${d.casos}</td><td class="oculta" style="width:26%"><div class="barra"><i style="width:${d.casos / max * 100}%"></i></div></td><td>${d.activo ? 'Activo' : h`<span class="suave">Solo guía inicial</span>`}</td></tr>`)}</tbody></table></div>`;
}

function verCerebro(c, dx) {
  const nombre = (k) => dx.find((d) => d.codigo === k)?.nombre || k; const u = c.ultima;
  const pend = c.propuestas.filter((p) => p.estado === 'pendiente'); const apr = c.propuestas.filter((p) => p.estado === 'aprobada');
  const grupos = (l) => [...new Set(l.map((p) => p.codigo))].map((k) => [k, l.filter((p) => p.codigo === k)]);
  return h`<section class="apoyo" style="margin-bottom:34px"><div class="fila"><h2>Lectura de fuentes oficiales</h2><button class="b sec min der" data-a="leer" ${c.leyendo ? 'disabled' : ''}>${c.leyendo ? 'Leyendo…' : 'Leer ahora'}</button></div>
    <p style="max-width:75ch">Cada día el sistema lee MedlinePlus en español y busca revisiones recientes en PubMed, de los Institutos Nacionales de la Salud de EE. UU. Solo envía nombres de diagnósticos, nunca datos de pacientes.</p>
    <p class="suave peq">${u ? `Última lectura: ${local(u.momento)}. ${u.nuevos} documentos nuevos o cambiados, ${u.propuestas} señales nuevas.` : 'Todavía no ha leído.'} En total: ${c.documentos} documentos y ${c.aprobadas} señales aprobadas.</p>
    ${u?.errores > 0 && h`<p class="error">${u.errores} consultas fallaron (${u.error}). Se intentará de nuevo.</p>`}
    ${pend.length > 0 && h`<div><h3>${pend.length === 1 ? 'Una señal espera' : `${pend.length} señales esperan`} su revisión</h3><p class="suave peq">No influyen en las sugerencias hasta que un psicólogo las apruebe. Aprobar vale para todo el consultorio.</p></div>${grupos(pend).map(([k, l], i) => h`<details class="sug" ${i ? '' : 'open'}><summary>${nombre(k)} (${l.length})</summary>${l.map((p) => h`<div class="fila"><span style="flex:1 1 220px">${p.frase} <a class="peq" href="${p.url}" target="_blank" rel="noopener noreferrer">${p.fuente}</a></span><button class="b min" data-a="senal" data-id="${p.id}" data-si="1" data-frase="${p.frase}">Aprobar</button><button class="b sec min" data-a="senal" data-id="${p.id}">Rechazar</button></div>`)}</details>`)}`}
    ${apr.length > 0 && h`<details><summary>Señales aprobadas (${apr.length})</summary>${apr.map((p) => h`<div class="fila peq"><span>${p.busqueda || p.frase} <span class="suave">${nombre(p.codigo)}</span></span><button class="enlace" data-a="senal" data-id="${p.id}">Quitar</button></div>`)}</details>`}
    ${c.biblioteca.length > 0 && h`<details><summary>Biblioteca (${c.documentos})</summary>${grupos(c.biblioteca).map(([k, l]) => h`<h3 style="margin-top:12px">${nombre(k)}</h3><ul>${l.map(enlaceFuente)}</ul>`)}</details>`}</section>`;
}

// ---------- ajustes ----------
async function verAjustes() {
  const [us, aud] = yo.admin ? await Promise.all([pedir('GET', 'usuarios'), pedir('GET', 'auditoria')]) : [];
  return h`<div class="cab"><h1>Ajustes</h1><button class="b sec der" data-a="clave">Cambiar mi contraseña</button></div>
  ${yo.admin && h`<section class="bloque"><div class="fila"><h2>Equipo</h2><button class="b min der" data-a="nuevo-usuario">Añadir usuario</button></div><p class="suave">Cada psicólogo ve solo a sus pacientes. Recepción ve contactos y agenda, nunca notas ni diagnósticos.</p><div class="tabla"><table><thead><tr><th>Nombre</th><th>Rol</th><th></th></tr></thead><tbody>${us.map((x) => h`<tr><td>${x.nombre}<div class="suave peq">${x.correo}</div></td><td>${x.rol === 'psicologo' ? 'Psicólogo' : 'Recepción'}${x.admin ? ', administra' : ''}${!x.activo ? ' (inactivo)' : ''}</td><td>${x.id !== yo.id && h`<button class="enlace" data-a="alternar-usuario" data-id="${x.id}" data-activo="${x.activo}">${x.activo ? 'Desactivar' : 'Activar'}</button> &nbsp; <button class="enlace" data-a="clave-usuario" data-id="${x.id}">Nueva contraseña</button>`}</td></tr>`)}</tbody></table></div></section>
  <section class="bloque"><h2>Registro de accesos</h2><p class="suave">Últimos 200 movimientos. No se puede modificar.</p><div class="tabla" style="max-height:420px;overflow:auto"><table><thead><tr><th>Cuándo</th><th>Quién</th><th>Acción</th></tr></thead><tbody>${aud.map((x) => h`<tr><td>${local(x.momento)}</td><td>${x.nombre || '—'}</td><td>${x.accion}</td></tr>`)}</tbody></table></div></section>`}`;
}
const claveNueva = (n) => campo('Contraseña (mínimo 12 caracteres)', n, '', 'type="password" autocomplete="new-password" minlength="12" required');

// ---------- acciones ----------
const ACCIONES = {
  cerrar, recargar: () => { borrador = null; location.reload(); },
  salir: async () => { if (borrador?.texto && !confirm('Hay una nota sin guardar. ¿Salir y perderla?')) return; borrador = null; await pedir('POST', 'salir'); location.hash = ''; location.reload(); },
  semana: (d) => { lunes = +d.n ? mas(lunes, +d.n) : lunesDe(hoy()); navegar(); },
  completa: () => { completa = !completa; navegar(); },
  'nueva-cita': () => dialogoCita(),
  hueco: (d, e, el) => { const m = Math.floor((e.clientY - el.getBoundingClientRect().top) / 32) * 30 + d.de * 60; dialogoCita({ inicio: `${d.dia}T${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` }); },
  cita: (d) => dialogoCitaExistente(citas.find((c) => c.id === d.id)),
  'cita-de': () => dialogoCita({ paciente: actual.id }),
  'nuevo-paciente': () => dialogoPaciente(), 'editar-paciente': () => dialogoPaciente(actual),
  'editar-nota': (d) => { const n = actual.notas.find((x) => x.id === d.id); abrir('Editar nota', h`<p class="suave">La versión anterior queda guardada en el expediente.</p>${campo('Fecha', 'fecha', n.fecha, 'type="date" required')}${area('Nota', 'contenido', n.contenido, 'rows="12"')}`, async (x) => { await pedir('PUT', `notas/${n.id}`, x); cerrar(); avisar('Nota actualizada'); navegar(); }); },
  versiones: async (d) => { const v = await pedir('GET', `notas/${d.id}/versiones`); abrir('Versiones anteriores', h`${v.map((x) => h`<article class="nota"><h3>Reemplazada el ${local(x.reemplazada)}</h3><p>${x.contenido}</p></article>`)}`); },
  'dx-manual': () => dialogoDx(), confirmar: (d) => dialogoDx(analisis.sugerencias[d.i]),
  descartar: async (d) => { const s = analisis.sugerencias[d.i]; await pedir('POST', `pacientes/${actual.id}/diagnosticos`, { codigo: s.codigo, nombre: s.nombre, estado: 'descartado', sugerido: true }); avisar('Descartado. El sistema lo tendrá en cuenta.'); navegar(); },
  retirar: async (d) => { await pedir('POST', `diagnosticos/${d.id}/retirar`); avisar('Listo'); navegar(); },
  leer: async () => {
    await pedir('POST', 'cerebro/leer'); avisar('Leyendo fuentes. Tarda cerca de un minuto.'); await navegar();
    const v = setInterval(async () => { if (!location.hash.startsWith('#/aprendizaje') || candado) return clearInterval(v); try { if (!(await pedir('GET', 'cerebro')).leyendo) { clearInterval(v); navegar(); } } catch { clearInterval(v); } }, 4000);
  },
  senal: async (d) => {
    const fin = async (x) => { await pedir('POST', `propuestas/${d.id}`, x); if ($('#dialogo').open) cerrar(); const y = scrollY; await navegar(); scrollTo(0, y); };
    if (!d.si) return fin({ aprobar: false });
    abrir('Aprobar señal', h`<p class="suave">La fuente dice: «${d.frase}». Escríbalo como suele aparecer en sus notas: el sistema buscará oraciones que tengan todas esas palabras.</p>${campo('Palabras que buscará en las notas', 'busqueda', d.frase, 'required maxlength="110"')}`, (x) => fin({ aprobar: true, busqueda: x.busqueda }), 'Aprobar');
  },
  clave: () => abrir('Cambiar mi contraseña', h`${campo('Contraseña actual', 'actual', '', 'type="password" autocomplete="current-password" required')}${claveNueva('nueva')}`, async (d) => { await pedir('POST', 'contrasena', d); cerrar(); avisar('Contraseña cambiada'); }),
  'nuevo-usuario': () => abrir('Añadir usuario', h`${campo('Nombre', 'nombre', '', 'required')}${campo('Correo', 'correo', '', 'type="email" required')}<label>Rol<select name="rol">${opciones([['psicologo', 'Psicólogo'], ['recepcion', 'Recepción']])}</select></label>${claveNueva('clave')}<label class="check"><input type="checkbox" name="admin"><span>Puede administrar usuarios y ver el registro de accesos</span></label>`, async (d) => { await pedir('POST', 'usuarios', d); cerrar(); avisar('Usuario creado'); navegar(); }),
  'alternar-usuario': async (d) => { await pedir('PUT', `usuarios/${d.id}`, { activo: d.activo !== '1' }); navegar(); },
  'clave-usuario': (d) => abrir('Nueva contraseña', claveNueva('clave'), async (x) => { await pedir('PUT', `usuarios/${d.id}`, x); cerrar(); avisar('Contraseña cambiada'); }),
};
document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  try { await ACCIONES[el.dataset.a](el.dataset, e, el); } catch (x) { avisar(x.message); }
});
document.addEventListener('input', (e) => {
  if (['buscar', 'archivados'].includes(e.target.id)) pon($('#tabla'), tablaPacientes($('#buscar').value, $('#archivados').checked));
  const f = e.target.closest('#nota'); if (f) borrador = { id: actual.id, texto: f.contenido.value, fecha: f.fecha.value };
});
document.addEventListener('submit', async (e) => {
  if (e.target.id !== 'nota') return;
  e.preventDefault(); const f = e.target; const b = $('button', f); if (b.disabled) return; b.disabled = true;
  try { await pedir('POST', `pacientes/${actual.id}/notas`, { fecha: f.fecha.value, contenido: f.contenido.value }); borrador = null; avisar('Nota guardada'); await navegar(); } catch (x) { $('.error', f).textContent = x.message; } finally { b.disabled = false; }
});

// ---------- inicio ----------
async function iniciar() {
  const e = await pedir('GET', 'estado');
  marca = e.marca; document.title = marca.nombre; desfase = +u(e.ahora) + 30_000 - Date.now(); yo = e.usuario;
  if (yo) return navegar();
  pon($('#app'), h`<div class="entrada"><form><img src="/logo.png" alt="${marca.nombre}">${e.instalar && h`<div><h2>Primera configuración</h2><p class="suave">Cree la cuenta principal. El código aparece en la ventana donde inició el programa.</p></div>${campo('Código de instalación', 'codigo', '', 'required autocomplete="off"')}${campo('Su nombre', 'nombre', '', 'required')}`}
    ${campo('Correo', 'correo', '', 'type="email" autocomplete="username" required')}${e.instalar ? claveNueva('clave') : campo('Contraseña', 'clave', '', 'type="password" autocomplete="current-password" required')}<p class="error" role="alert"></p><button class="b">${e.instalar ? 'Crear cuenta' : 'Entrar'}</button></form></div>`);
  formulario($('.entrada form'), async (d) => { await pedir('POST', e.instalar ? 'instalar' : 'entrar', d); await iniciar(); });
}
iniciar().catch((e) => pon($('#app'), h`<p class="cargando error">${e.message}</p>`));
