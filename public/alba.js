// Alba: conversación, panel, simulador y memoria.
export function crearAlba(d) {
  const { h, pon, $, ico, pedir, flujo, abrir, cerrar, avisar, campo, area, lista_, segmento, casilla, navegar, fmt, hora, may, mas, hoy, ahora, cuando, yo, marca, enlaceWa, voz, cuentas } = d;
  const { usd, avance } = cuentas; const ID = /^[a-f0-9]{24}$/;
  let est = null; let charla = null; let charlas = []; let viva = null; let borrador = ''; let memorias = []; let oyendo = false;
  const psi = () => yo().rol === 'psicologo';
  const hhmm = (iso) => new Date(iso).toLocaleTimeString('es-PR', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Puerto_Rico' });
  const diaC = (iso) => may(new Date(iso).toLocaleDateString('es-PR', { day: 'numeric', month: 'short', timeZone: 'America/Puerto_Rico' }).replace('.', ''));

  // ---------- texto de Alba: párrafos, listas, negrita y citas comprobadas ----------
  function linea(t, fuentes) {
    const p = []; let i = 0;
    for (const m of t.matchAll(/\*\*([^*]+)\*\*|\[(\d{1,2}(?:\s*,\s*\d{1,2})*)\](?!\()/g)) {
      p.push(t.slice(i, m.index)); i = m.index + m[0].length;
      if (m[1]) p.push(h`<b>${m[1]}</b>`); else for (const k of m[2].split(/\s*,\s*/)) { const f = fuentes.find((x) => x.n === +k); p.push(f ? h`<a class="cita" href="${f.url}" target="_blank" rel="noopener noreferrer" title="${f.titulo}">${k}</a>` : h`<span class="cita mal" title="Alba no obtuvo esta cita de una búsqueda">sin verificar</span>`); }
    }
    p.push(t.slice(i)); return p;
  }
  function prosa(t, fuentes = []) {
    const s = []; let l = null; const cierra = () => { if (l) { s.push(l.n ? h`<ol>${l.x.map((y) => h`<li>${y}</li>`)}</ol>` : h`<ul>${l.x.map((y) => h`<li>${y}</li>`)}</ul>`); l = null; } };
    for (const r of t.split('\n')) {
      const v = /^\s*(?:[-*•]|(\d+)[.)])\s+(.*)/.exec(r); if (v) { if (!l || l.n !== !!v[1]) { cierra(); l = { n: !!v[1], x: [] }; } l.x.push(linea(v[2], fuentes)); continue; }
      if (!r.trim()) { continue; } cierra(); const tit = /^#{1,4}\s+(.*)/.exec(r); s.push(tit ? h`<h3>${linea(tit[1], fuentes)}</h3>` : h`<p>${linea(r, fuentes)}</p>`);
    }
    cierra(); return s;
  }

  // ---------- marco ----------
  const TABS = () => [['', 'Conversar'], ['panel', 'Panel'], ...(psi() ? [['simulador', 'Simulador'], ['memoria', 'Memoria']] : [])];
  const cielo = (tab, extra) => h`<header class="cielo"><div class="sol" aria-hidden="true"><i></i></div><h1>Alba</h1><nav aria-label="Alba">${TABS().map(([k, t]) => h`<a href="#alba${k && `-${k}`}" ${k === tab ? h`aria-current="page"` : ''}>${t}</a>`)}</nav>${extra}</header>`;
  function apagada() {
    if (est.lista) return '';
    if (est.demo && !est.conectada) return h`<div class="apagada"><h2>Conectando con Claude</h2><p>En esta demostración Alba responde con su cuenta de Claude. Si este aviso no desaparece, abra la página desde claude.ai con su sesión iniciada.</p></div>`;
    return h`<div class="apagada"><h2>${est.conectada ? 'Alba está apagada' : 'Alba no está conectada'}</h2><p>${est.local ? (est.conectada ? 'Un administrador la enciende en Ajustes. Es gratis y funciona dentro del equipo del consultorio.' : 'Un administrador la instala en Ajustes, una sola vez. Es gratis.') : est.conectada ? 'Un administrador la enciende en Ajustes, después de confirmar el acuerdo HIPAA con el proveedor.' : 'Falta la clave del servicio de inteligencia artificial en el servidor. El panel, las cuentas y el progreso clínico funcionan sin ella.'}</p>${yo().admin && h`<a class="b" href="#ajustes">Ir a Ajustes</a>`}</div>`;
  }
  async function verAlba(id, cambia) {
    if (cambia) { callar(); viva?.ctl.abort(); viva = null; }
    est = await pedir('GET', 'alba/estado');
    if (id === 'panel') return verPanel(); if (id === 'simulador' && psi()) return verSimulador(); if (id === 'memoria' && psi()) return verMemoria();
    charlas = await pedir('GET', 'alba/charlas'); charla = ID.test(id || '') ? await pedir('GET', `alba/charlas/${id}`) : null;
    if (charla?.tipo === 'simulacion') return verSesion();
    return h`${cielo('', charla && h`<a class="b claro" href="#alba">Nueva conversación</a>`)}${apagada()}<div class="consulta"><section class="hilo" aria-label="Conversación">${charla ? charla.vista.map(turno) : est.lista && inicio()}<div id="vivo"></div>${est.lista && redactar()}</section>${registro()}</div>`;
  }
  const IDEAS = () => (psi()
    ? [['Prepare mi día', 'Prepare mi día: citas, lo que debo repasar de cada paciente y lo pendiente.'], ['Quién necesita seguimiento', '¿Qué pacientes necesitan seguimiento y por qué?'], ['Horas libres esta semana', '¿Qué horas libres tengo en los próximos 7 días?'], ['Cómo va el mes', 'Compare los ingresos y gastos de este mes con el anterior.']]
    : [['Organice el día', 'Organice el día: citas, confirmaciones pendientes y llamadas.'], ['Cuentas vencidas', '¿Qué facturas están vencidas?'], ['Horas libres esta semana', '¿Qué horas libres hay en los próximos 7 días?'], ['Informe del mes', 'Prepare el informe administrativo de este mes.']]);
  const inicio = () => h`<div class="saludo"><h2>${+ahora().slice(11, 13) < 12 ? 'Buenos días' : +ahora().slice(11, 13) < 19 ? 'Buenas tardes' : 'Buenas noches'}. ¿En qué trabajamos?</h2><ul>${IDEAS().map(([t, q]) => h`<li><button data-a="idea" data-q="${q}">${t}${ico('der')}</button></li>`)}</ul></div>`;
  function redactar(sim) {
    return h`<form id="alba-f" class="redacta">${charla?.nombre && !sim && h`<p class="g c">Sobre ${charla.nombre}</p>`}<label class="solo" for="alba-t">${sim ? 'Lo que usted dice' : 'Mensaje para Alba'}</label><textarea id="alba-t" name="texto" rows="1" maxlength="8000" placeholder="${sim ? 'Diga o escriba su intervención' : psi() ? 'Pregunte por un caso, la agenda o las cuentas' : 'Pregunte por la agenda o las cuentas'}">${borrador}</textarea><div class="pie"><button type="button" class="k" id="micro" data-a="dictar" hidden aria-label="Dictar" title="Dictar">${ico('micro')}</button><p class="error" role="alert"></p><button class="b p" id="enviar">${ico('enviar')}<span>${sim ? 'Decir' : 'Consultar'}</span></button></div></form>`;
  }
  const registro = () => h`<aside class="registro"><h2>${charla?.fuentes.length ? 'Fuentes consultadas' : 'Conversaciones'}</h2>${charla?.fuentes.length > 0 && h`<ol class="fuentes">${charla.fuentes.map(fuente)}</ol><h2>Conversaciones</h2>`}${charlas.filter((c) => c.tipo === 'charla' && c.titulo).slice(0, 30).map((c) => h`<div class="reg-c ${c.id === charla?.id ? 'es' : ''}"><a href="#alba-${c.id}">${c.titulo}<span class="g c">${diaC(c.usada)}</span></a><button class="k" data-a="charla-borrar" data-id="${c.id}" aria-label="Borrar: ${c.titulo}" title="Borrar">${ico('borrar')}</button></div>`)}${!charlas.some((c) => c.tipo === 'charla' && c.titulo) && h`<p class="g c">Aquí quedarán guardadas, solo para usted.</p>`}</aside>`;
  const fuente = (f) => h`<li value="${f.n}"><a href="${f.url}" target="_blank" rel="noopener noreferrer">${f.titulo}</a><span class="g c">${[f.tipo, f.revista, f.anio].filter(Boolean).join(', ')}</span>${psi() && h`<button class="t" data-a="fuente-guardar" data-n="${f.n}">Guardar en memoria</button>`}</li>`;

  const PASO = { buscar_pacientes: 'pacientes', ver_agenda: 'agenda', buscar_huecos: 'horas libres', ver_cuentas: 'cuentas', ver_informe: 'informe', ver_panel: 'panel', leer_expediente: 'expediente', buscar_evidencia: 'publicaciones' };
  const valor = ([k, v, t]) => h`<div><dt>${k}</dt><dd>${t === 'momento' ? cuando(v) : t === 'fecha' ? may(fmt(v, { day: 'numeric', month: 'long', year: 'numeric' })) : v}</dd></div>`;
  const accion = (a) => h`<section class="accion ${a.estado}" data-accion="${a.id}"><h3>${a.titulo}</h3><dl class="filas">${a.filas.map(valor)}</dl>${a.texto && h`<p class="cita-t">${a.texto}</p>`}${a.whatsapp && h`<p class="cita-t">${decodeURIComponent(enlaceWa(a.whatsapp).split('text=')[1] || '')}</p>`}
    ${a.estado === 'pendiente' ? h`<div class="acc"><button class="b p" data-a="decidir" data-id="${a.id}" data-si="1">${a.whatsapp ? 'Abrir en WhatsApp' : 'Confirmar'}</button><button class="b" data-a="decidir" data-id="${a.id}">Descartar</button></div>` : h`<p class="hecho">${a.estado === 'confirmada' ? h`${ico('si')}${a.whatsapp ? 'Abierto en WhatsApp. Envíelo desde allí.' : 'Hecho'}` : a.estado === 'fallida' ? h`${ico('riesgo')}No se pudo: ${a.error}` : 'Descartada'}</p>`}</section>`;
  const pregunta = (t, m) => h`<div class="usted"><time>${m ? hhmm(m) : 'Ahora'}</time><p>${t}</p></div>`;
  const turno = (v) => (v.de === 'u' ? pregunta(v.texto, v.momento) : h`<article class="dice"><span class="quien">${ico('alba')}</span><div>${v.pasos?.length > 0 && h`<p class="consulto">Consultó: ${v.pasos.map((p) => PASO[p]).filter(Boolean).join(', ')}</p>`}<div class="prosa">${prosa(v.texto, charla?.fuentes)}</div>${v.corte && h`<p class="error">La respuesta quedó cortada por su largo.</p>`}${v.acciones.map(accion)}<div class="pie"><button class="t" data-a="oir" data-id="${v.id}" hidden>Escuchar</button><button class="t" data-a="copiar" data-id="${v.id}">Copiar</button>${psi() && h`<button class="t" data-a="corregir" data-id="${v.id}">Corregir</button>`}</div></div></article>`);

  // ---------- enviar ----------
  async function enviar(texto, deVoz = false) {
    if (viva || !texto.trim()) return; const sim = charla?.tipo === 'simulacion'; let c = charla;
    const f = $('#alba-f'); $('.error', f).textContent = '';
    if (!c) { c = await pedir('POST', 'alba/charlas', {}); charla = c; }
    borrador = ''; $('#alba-t').value = ''; crecer(); $('.saludo')?.remove(); if (oyendo) voz.parar();
    const v = $('#vivo'); let t = ''; const pasos = []; const ctl = new AbortController(); const mia = { ctl, id: c.id }; viva = mia;
    pon(v, sim ? h`${dicho({ de: 'u', texto })}<div class="dicho paciente-s pensando"><p></p></div>` : h`${pregunta(texto)}<article class="dice pensando" aria-live="polite"><span class="quien">${ico('alba')}</span><div><p class="consulto">Pensando</p><div class="prosa"></div><div class="nuevas"></div></div></article>`);
    document.body.classList.add('alba-piensa'); boton(true); v.scrollIntoView({ block: 'start', behavior: 'smooth' });
    try {
      let fin = null;
      await flujo(`alba/charlas/${c.id}/mensaje`, { texto, ...(deVoz ? { voz: true } : {}) }, (e) => {
        if (viva !== mia) return;
        if (e.t === 'texto') { t += e.d; pon($(sim ? '.paciente-s p' : '.prosa', v.lastElementChild ?? v), sim ? t : prosa(t, charla.fuentes)); if (!sim) $('.consulto', v).textContent = pasos.join(', ') || ''; }
        if (e.t === 'paso') { if (pasos.at(-1) !== e.d) pasos.push(e.d); $('.consulto', v).textContent = e.d; }
        if (e.t === 'accion') $('.nuevas', v).insertAdjacentHTML('beforeend', String(accion(e.d)));
        if (e.t === 'fin') fin = e.d.charla;
      }, ctl.signal);
      if (viva !== mia) return; charla = fin; viva = null; 
      if (location.hash !== `#alba-${c.id}`) { history.replaceState(null, '', `#alba-${c.id}`); d.ruta(`alba-${c.id}`); }
      await navegar(); [...document.querySelectorAll('.usted, .dicho:nth-last-of-type(2)')].at(-1)?.scrollIntoView({ block: 'start' }); if (!d.movil.matches) $('#alba-t')?.focus({ preventScroll: true });
    } catch (e) {
      if (viva !== mia) return; viva = null; pon(v, ''); borrador = texto; const a = $('#alba-t'); if (a) { a.value = texto; crecer(); $('.error', $('#alba-f')).textContent = ctl.signal.aborted ? 'Detenido. Su mensaje sigue aquí.' : e.message; }
    } finally { if (!viva) { document.body.classList.remove('alba-piensa'); boton(false); } }
  }
  const boton = (piensa) => { const b = $('#enviar'); if (b) { b.type = piensa ? 'button' : 'submit'; b.dataset.a = piensa ? 'alba-parar' : ''; if (!piensa) delete b.dataset.a; pon(b, piensa ? h`${ico('parar')}<span>Detener</span>` : h`${ico('enviar')}<span>${charla?.tipo === 'simulacion' ? 'Decir' : 'Consultar'}</span>`); } };
  const crecer = () => { const a = $('#alba-t'); if (a && !CSS.supports('field-sizing', 'content')) { a.style.height = 'auto'; a.style.height = `${a.scrollHeight}px`; } };

  // ---------- panel ----------
  async function verPanel() {
    const p = await pedir('GET', 'panel'); const a = p.asistencia.mes; const dif = p.cuentas.cobrado - p.cuentas.cobradoAntes; const max = Math.max(4, ...p.semanas.map((s) => s.atendidas + s.perdidas));
    const s = (x) => fmt(x.semana, { day: 'numeric', month: 'short' }).replace('.', '');
    return h`${cielo('panel')}<div class="panel-a">
    ${p.recomendaciones.length > 0 && h`<section class="ancho"><h2>Para hoy</h2><ul class="recs">${p.recomendaciones.map((r) => h`<li><a href="#${r.ruta}">${r.texto}</a><span class="g c">${r.tipo === 'clinica' ? 'Clínica' : 'Administrativa'}</span></li>`)}</ul></section>`}
    <section class="ancho"><dl class="cifras"><div><dt>Citas de hoy</dt><dd>${p.hoy.filter((c) => c.estado !== 'cancelada').length}</dd></div><div><dt>Asistencia del mes</dt><dd>${a.asistencia === null ? '—' : `${Math.round(a.asistencia * 100)} %`}</dd><small class="g">${a.asistio} atendidas</small></div><div><dt>Cobrado este mes</dt><dd>${usd(p.cuentas.cobrado)}</dd><small class="g">${usd(p.cuentas.cobradoAntes)} el mes pasado</small></div><div><dt>Por cobrar</dt><dd>${usd(p.cuentas.pendiente)}</dd><small class="${p.cuentas.vencido ? 'vence' : 'g'}">${p.cuentas.vencido ? `${usd(p.cuentas.vencido)} vencido` : `${p.cuentas.facturas} facturas`}</small></div></dl></section>
    <section><h2>Necesitan seguimiento</h2>${p.seguir.length ? h`<ul class="seguir">${p.seguir.map((x) => h`<li class="r-${x.razones[0].tipo}"><a href="#paciente-${x.id}"><b>${x.nombre}</b>${x.razones.slice(0, 3).map((r) => h`<span>${r.texto}</span>`)}</a></li>`)}</ul>` : h`<p class="g">Nadie por ahora.</p>`}</section>
    <div class="col-p">${psi() && h`<section><h2>Objetivos en marcha</h2>${p.objetivos.length ? h`<ul class="metas">${p.objetivos.map((o) => h`<li><a href="#paciente-${o.paciente}"><b>${o.titulo}</b><span class="g c">${o.nombre}</span></a>${avance(o.avance)}<span class="c">${o.avance} %${o.cambio ? ` (${o.cambio > 0 ? '+' : '−'}${Math.abs(o.cambio)})` : ''}</span></li>`)}</ul>${p.logrados > 0 && h`<p class="g c" style="margin-top:10px">${p.logrados} ${p.logrados === 1 ? 'objetivo logrado' : 'objetivos logrados'} hasta ahora.</p>`}` : h`<p class="g">Se escriben en el expediente, en «Progreso».</p>`}</section>`}
    <section><h2>Citas por semana</h2><p class="leyenda c"><span><i></i>Atendidas</span><span><i class="p"></i>Canceladas o ausencias</span></p><div class="graf" role="img" aria-label="Citas por semana, últimas 12. La tabla está debajo.">${p.semanas.map((x) => h`<div tabindex="0"><span class="glo">Semana del ${s(x)}. Atendidas: ${x.atendidas}. Perdidas: ${x.perdidas}.</span>${x.perdidas > 0 && h`<i class="p" style="height:${(100 * x.perdidas) / max}%"></i>`}${x.atendidas > 0 && h`<i style="height:${(100 * x.atendidas) / max}%"></i>`}</div>`)}</div><p class="eje c g"><span>${s(p.semanas[0])}</span><span>Esta semana</span></p>
      <details class="tabla"><summary class="t">Ver como tabla</summary><table><thead><tr><th>Semana del</th><th>Atendidas</th><th>Perdidas</th></tr></thead><tbody>${p.semanas.map((x) => h`<tr><td>${s(x)}</td><td>${x.atendidas}</td><td>${x.perdidas}</td></tr>`)}</tbody></table></details></section></div>
    <p class="g c ancho">Calculado con los datos de la aplicación, sin inteligencia artificial.</p></div>`;
  }

  // ---------- simulador ----------
  const dicho = (v) => h`<div class="dicho ${v.de === 'u' ? '' : 'paciente-s'}"><span class="g c">${v.de === 'u' ? 'Usted' : 'Paciente simulado'}</span><p>${v.texto}</p></div>`;
  async function verSimulador() {
    const [ps, cs] = await Promise.all([pedir('GET', 'pacientes'), pedir('GET', 'alba/charlas')]); charlas = cs; const l = ps.filter((p) => !p.archivado && p.ia); const s = cs.filter((c) => c.tipo === 'simulacion'); const pre = d.recordado();
    return h`${cielo('simulador')}${apagada()}<div class="consulta"><section class="hilo"><div class="lema-s"><h2>Ensaye una sesión antes de tenerla</h2><p>Alba representa a un paciente hipotético a partir del expediente. Al final revisa sus intervenciones. No predice cómo responderá la persona real.</p></div>
      ${est.lista && (l.length ? h`<form id="sim-f" class="sim">${lista_('Paciente', 'paciente', l.map((p) => [p.id, p.nombre]), pre)}${area('Qué quiere practicar', 'foco', '', 'required maxlength="600" placeholder="Por ejemplo: explorar por qué dejó el coro sin que se sienta juzgada"')}
      <fieldset class="actitud"><legend>Actitud del paciente</legend>${Object.entries(est.actitudes).map(([k, t], i) => { const [a, b] = t.split(': '); return h`<label><input type="radio" name="actitud" value="${k}" ${i ? '' : 'checked'}><b>${a}</b><span class="g">${may(b)}</span></label>`; })}</fieldset><p class="error" role="alert"></p><button class="b p">Empezar</button></form>` : h`<p class="g">Ningún paciente ha autorizado que Alba lea su expediente. Se activa en «Editar datos», con su consentimiento.</p>`)}</section>
      <aside class="registro"><h2>Simulaciones</h2>${s.map((c) => h`<div class="reg-c"><a href="#alba-${c.id}">${c.titulo}<span class="g c">${c.nombre}, ${diaC(c.usada)}${c.analizada ? ', analizada' : ''}</span></a><button class="k" data-a="charla-borrar" data-id="${c.id}" aria-label="Borrar: ${c.titulo}" title="Borrar">${ico('borrar')}</button></div>`)}${!s.length && h`<p class="g c">Aún no ha practicado.</p>`}</aside></div>`;
  }
  function verSesion() {
    const a = charla.analisis;
    return h`${cielo('simulador', !a && h`<button class="b claro" data-a="analizar" ${charla.vista.length < 4 ? 'disabled' : ''}>Terminar y analizar</button>`)}<p class="aviso-s">${a ? 'Análisis de una sesión simulada' : 'Simulación'}: nada de esto ocurrió con ${charla.nombre}.</p>
    <div class="consulta ${a ? '' : 'sola'}"><section class="hilo"><p class="g foco">${charla.foco}</p>${a ? informeSim(a) : ''}${a ? h`<details class="guion"><summary class="t">Leer la sesión</summary>${charla.vista.map(dicho)}</details>` : h`${charla.vista.map(dicho)}<div id="vivo"></div>${redactar(true)}${charla.vista.length < 4 && h`<p class="g c">Después de dos intercambios podrá pedir el análisis.</p>`}`}</section>
    ${a && h`<aside class="registro"><h2>Referencias</h2>${charla.fuentes.length ? h`<ol class="fuentes">${charla.fuentes.map(fuente)}</ol>` : h`<p class="g c">${a.falloFuentes ? `No se pudo consultar la literatura: ${a.falloFuentes}` : 'La búsqueda no encontró publicaciones pertinentes.'}</p>`}</aside>`}</div>`;
  }
  function informeSim(a) {
    const N = { adecuada: 'Adecuada', parcial: 'Parcial', por_revisar: 'Por revisar' }; const l = (t, x) => x.length > 0 && h`<section><h2>${t}</h2><ul>${x.map((y) => h`<li>${y}</li>`)}</ul></section>`;
    return h`<div class="analisis"><p class="res">${a.resumen}</p>
      <div class="tres"><section class="doc"><h2>Documentado</h2><p class="g c">Está en el expediente</p><ul>${a.documentado.map((x) => h`<li>${x.frase}${x.fecha && h` <span class="g c">${fmt(x.fecha, { day: 'numeric', month: 'short', year: 'numeric' }).replaceAll('.', '')}</span>`}</li>`)}${!a.documentado.length && h`<li class="g">Nada citado.</li>`}</ul></section><section class="hip"><h2>Hipótesis</h2><p class="g c">Interpretación por evaluar</p><ul>${a.hipotesis.map((x) => h`<li>${x}</li>`)}</ul></section><section class="sim-c"><h2>Simulado</h2><p class="g c">Solo ocurrió en el ejercicio</p><ul>${a.simulado.map((x) => h`<li>${x}</li>`)}</ul></section></div>
      ${l('Fortalezas de su intervención', a.fortalezas)}${l('Posibles dificultades', a.dificultades)}${l('Preguntas que podrían ayudar', a.preguntas)}
      <section><h2>Estrategias alternativas</h2>${a.estrategias.map((x) => h`<div class="estr"><h3>${x.nombre}</h3><p>${x.fundamento} ${x.fuentes.map((k) => linea(`[${k}]`, charla.fuentes))}</p>${!x.fuentes.length && h`<p class="g c">Sin publicación que la respalde en esta búsqueda.</p>`}</div>`)}</section>
      ${l('Riesgos y limitaciones', a.riesgos)}
      <section><h2>Objetivos para la próxima sesión</h2><ul class="metas-s">${a.objetivos.map((x) => h`<li><span>${x}</span><button class="t" data-a="meta-guardar" data-t="${x}">Añadir al expediente</button></li>`)}</ul></section>
      <section><h2>Pertinencia clínica: ${N[a.pertinencia.nivel]?.toLowerCase()}</h2><p>${a.pertinencia.explicacion}</p></section>
      <p class="g c">Orientación para su juicio profesional. No garantiza ni predice la eficacia de una intervención.</p></div>`;
  }
  async function analizar(el) {
    if (viva) return; viva = { ctl: new AbortController() }; el.disabled = true; document.body.classList.add('alba-piensa'); el.textContent = 'Analizando';
    try { await flujo(`alba/charlas/${charla.id}/analizar`, {}, (e) => { if (e.t === 'paso') el.textContent = e.d; }, viva.ctl.signal); } finally { viva = null; document.body.classList.remove('alba-piensa'); await navegar(); }
  }

  // ---------- memoria ----------
  const TIPO = { preferencia: 'Preferencia', correccion: 'Corrección', resultado: 'Resultado', investigacion: 'Investigación' };
  async function verMemoria() {
    memorias = await pedir('GET', 'alba/memoria');
    return h`${cielo('memoria', h`<button class="b claro" data-a="memoria-nueva">Añadir</button>`)}<div class="mem"><p class="g">Alba solo recuerda lo que usted aprueba, y solo para usted. Lo de un paciente se usa únicamente al leer su expediente. Nada de esto entrena modelos externos.</p>
      ${memorias.length ? h`<ul>${memorias.map((m) => h`<li class="${m.activa ? '' : 'off'}"><span class="g c">${TIPO[m.tipo]}${m.nombre ? `, ${m.nombre}` : ''}</span><p>${m.texto}${m.url && h` <a href="${m.url}" target="_blank" rel="noopener noreferrer">Ver fuente</a>`}</p><div class="acc"><button class="t" data-a="memoria-editar" data-id="${m.id}">Editar</button><button class="t" data-a="memoria-activa" data-id="${m.id}">${m.activa ? 'Pausar' : 'Reanudar'}</button><button class="t" data-a="memoria-borrar" data-id="${m.id}">Borrar</button></div></li>`)}</ul>` : h`<p style="padding:26px 0">Vacía. Use «Corregir» en una respuesta de Alba, o añada una preferencia.</p>`}</div>`;
  }
  const dialogoMemoria = (titulo, { tipo = 'preferencia', texto = '', paciente } = {}) => abrir(titulo, h`${segmento('Tipo', 'tipo', Object.entries(TIPO).slice(0, 3), tipo)}${area('Qué debe recordar', 'texto', texto, 'required maxlength="1000" rows="4"')}${paciente && casilla('caso', true, `Solo para el caso de ${paciente.nombre}`)}${!paciente && h`<p class="g c">Se usará en todas sus conversaciones: no incluya datos de pacientes.</p>`}`,
    async ({ caso, ...x }) => { await pedir('POST', 'alba/memoria', { ...x, ...(caso ? { paciente: paciente.id } : {}) }); cerrar(); avisar('Alba lo recordará'); if (location.hash === '#alba-memoria') navegar(); });

  // ---------- voz ----------
  function callar() { voz.callar(); if (oyendo) voz.parar(); }
  async function prepararVoz() {
    const v = await voz.disponible(); const m = $('#micro'); if (m && v.oye) m.hidden = false; if (v.habla) for (const b of document.querySelectorAll('[data-a=oir]')) b.hidden = false;
  }
  function dictar(el) {
    if (oyendo) return voz.parar(); const a = $('#alba-t'); const base = a.value && `${a.value.trim()} `;
    voz.empezar({ texto: (t) => { a.value = base + t; borrador = a.value; crecer(); }, estado: (on) => { oyendo = on; el.setAttribute('aria-pressed', on); el.classList.toggle('oye', on); }, error: (t) => avisar(t) });
  }

  /** Petición hecha de viva voz desde cualquier pantalla. Devuelve la respuesta. */
  async function preguntar(t) {
    const enCaso = location.hash.startsWith('#paciente-') ? d.paciente() : null; const sigue = /^#alba(-[a-f0-9]{24})?$/.test(location.hash) && charla?.tipo === 'charla';
    est = await pedir('GET', 'alba/estado'); let ir = 'alba';
    if (sigue) ir = `alba-${charla.id}`; else if (est.lista && enCaso?.ia && !enCaso.archivado) ir = `alba-${(await pedir('POST', 'alba/charlas', { paciente: enCaso.id })).id}`;
    if (location.hash !== `#${ir}`) history.pushState(null, '', `#${ir}`);
    await navegar(); if (!$('#alba-f')) { avisar('Alba no está encendida'); return null; }
    await enviar(t, true); return charla?.vista.at(-1)?.de === 'u' || borrador ? null : limpio(charla.vista.at(-1).texto);
  }
  const limpio = (t) => t.replace(/[*#]|\[\d+(?:\s*,\s*\d+)*\]/g, '');

  // ---------- ajustes ----------
  async function ajustes() {
    const e = await pedir('GET', 'alba/estado');
    if (e.demo) return h`<section><div><h2>Alba</h2></div><p class="g">Aquí responde con su cuenta de Claude. En la aplicación instalada, un administrador la activa, confirma el acuerdo HIPAA y pone un límite de gasto.</p></section>`;
    if (e.local) {
      const d = e.descarga; if (d && !d.error) setTimeout(() => { if (location.hash === '#ajustes' && !document.querySelector('dialog[open]')) navegar(); }, 4000);
      return h`<section><div><h2>Alba</h2><p class="g c">Gratis. Funciona dentro de la computadora del consultorio.</p></div><div><p><b>${d && !d.error ? `Descargando: ${d.avance} %` : !e.conectada ? 'Sin instalar' : e.activa ? 'Encendida' : 'Apagada'}</b></p><p class="g" style="margin:4px 0 14px">${d?.error || (d ? 'Puede seguir trabajando. No apague la computadora.' : e.conectada ? 'No tiene costo por uso y lo que lee no sale de este equipo. Al buscar publicaciones, a PubMed solo va el tema.' : `Descarga única de ${e.gigas} GB. La computadora necesita 8 GB de memoria o más.`)}</p>${e.conectada ? h`<button class="b" data-a="alba-ajustes">Configurar</button>` : (!d || d.error) && h`<button class="b p" data-a="alba-instalar">Instalar Alba</button>`}</div></section>`;
    }
    return h`<section><div><h2>Alba</h2><p class="g c">Usa un servicio externo de inteligencia artificial.</p></div><div><p><b>${!e.conectada ? 'Sin conectar' : e.activa ? 'Encendida' : 'Apagada'}</b></p><p class="g" style="margin:4px 0 14px">${e.conectada ? `Este mes: $${e.gasto.toFixed(2)} de $${e.tope}.` : 'El servidor necesita la clave del proveedor (ANTHROPIC_API_KEY). Los pasos están en el archivo README.'}</p><button class="b" data-a="alba-ajustes">Configurar</button></div></section>`;
  }

  return {
    verAlba, ajustes, prepararVoz, dialogoMemoria, preguntar, ocupada: () => !!viva,
    escribe: (t) => { borrador = t; crecer(); }, envia: (t) => enviar(t),
    async simula(b) { const r = await pedir('POST', 'alba/simulaciones', b); location.hash = `alba-${r.id}`; },
    acciones: {
      idea: (x) => enviar(x.q), 'alba-parar': (x, e) => { e.preventDefault(); viva?.ctl.abort(); }, dictar: (x, e, el) => dictar(el), analizar: (x, e, el) => analizar(el),
      'alba-sobre': async (x) => { const c = await pedir('POST', 'alba/charlas', { paciente: x.id }); location.hash = `alba-${c.id}`; },
      decidir: async (x, e, el) => {
        const s = el.closest('.accion'); const todas = charla?.vista.flatMap((v) => v.acciones) ?? []; const wa = todas.find((a) => a.id === x.id)?.whatsapp;
        if (x.si && wa) open(enlaceWa(wa), '_blank', 'noopener,noreferrer'); // antes de esperar: si no, el navegador bloquea la ventana
        for (const b of s.querySelectorAll('button')) b.disabled = true;
        try { const r = await pedir('POST', `alba/acciones/${x.id}`, { confirmar: !!x.si }); const a = todas.find((y) => y.id === x.id); if (a) Object.assign(a, r); s.outerHTML = String(accion(r)); } catch (z) { for (const b of s.querySelectorAll('button')) b.disabled = false; throw z; }
      },
      copiar: async (x) => { await navigator.clipboard.writeText(charla.vista.find((v) => v.id === x.id).texto); avisar('Copiado'); },
      oir: (x, e, el) => { if (el.dataset.on) return voz.callar(); voz.hablar(limpio(charla.vista.find((v) => v.id === x.id).texto), (on) => { el.textContent = on ? 'Callar' : 'Escuchar'; if (on) el.dataset.on = 1; else delete el.dataset.on; }); },
      corregir: () => dialogoMemoria('Corregir a Alba', { tipo: 'correccion', paciente: charla.paciente ? { id: charla.paciente, nombre: charla.nombre } : null }),
      'charla-borrar': (x) => abrir('Borrar conversación', h`<p>Se borra para siempre. Lo que haya confirmado (citas, notas, facturas) no cambia.</p>`, async () => { await pedir('POST', `alba/charlas/${x.id}/borrar`); cerrar(); if (charla?.id === x.id) location.hash = 'alba'; else navegar(); }, 'Borrar'),
      'fuente-guardar': async (x) => { const f = charla.fuentes.find((y) => y.n === +x.n); await pedir('POST', 'alba/memoria', { tipo: 'investigacion', texto: `${f.titulo} (${[f.tipo, f.revista, f.anio].filter(Boolean).join(', ')})`, url: f.url }); avisar('Guardada en la memoria de Alba'); },
      'meta-guardar': (x) => cuentas.dialogoFicha('objetivo', null, charla.paciente, { titulo: x.t }),
      'memoria-nueva': () => dialogoMemoria('Nueva memoria'), 'memoria-activa': async (x) => { const m = memorias.find((y) => y.id === x.id); await pedir('PUT', `alba/memoria/${x.id}`, { activa: !m.activa }); navegar(); }, 'memoria-borrar': async (x) => { await pedir('POST', `alba/memoria/${x.id}/borrar`); avisar('Memoria borrada'); navegar(); },
      'memoria-editar': (x) => abrir('Editar memoria', area('Qué debe recordar', 'texto', memorias.find((y) => y.id === x.id).texto, 'required maxlength="1000" rows="4"'), async (b) => { await pedir('PUT', `alba/memoria/${x.id}`, b); cerrar(); navegar(); }),
      'alba-instalar': async () => { await pedir('POST', 'alba/modelo', {}); navegar(); },
      'alba-ajustes': async () => { const e = await pedir('GET', 'alba/estado'); if (e.local) return abrir('Configurar Alba', h`${casilla('activa', e.activa, 'Encender Alba para todo el equipo')}<p class="g c">Para leer un expediente también hace falta el permiso de cada paciente. Es un modelo pequeño: revise siempre lo que dice.</p>`, async (b) => { await pedir('PUT', 'alba/estado', b); cerrar(); avisar('Alba actualizada'); navegar(); }); abrir('Configurar Alba', h`${casilla('activa', e.activa, 'Encender Alba para todo el equipo')}${casilla('contrato', e.activa, 'Confirmo que el consultorio firmó con el proveedor de inteligencia artificial un acuerdo de asociado de negocio (BAA) y que la clave es de esa organización con HIPAA activado')}${campo('Límite de gasto al mes, en dólares', 'tope', e.tope, 'type="number" min="1" max="5000" required')}<p class="g c">Al llegar al límite, Alba deja de responder hasta el próximo mes. Para leer un expediente también hace falta el permiso de cada paciente.</p>`, async (b) => { await pedir('PUT', 'alba/estado', { ...b, tope: Number(b.tope) }); cerrar(); avisar('Alba actualizada'); navegar(); }); },
    },
  };
}
