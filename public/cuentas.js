// Cuentas (facturas, gastos, informe) y progreso clínico del expediente.
export function crearCuentas(d) {
  const { h, $, ico, pedir, abrir, cerrar, avisar, campo, area, lista_, casilla, navegar, fmt, may, mas, hoy, yo, marca } = d;
  const usd = (c) => (c / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
  const f = (s) => fmt(s, { day: 'numeric', month: 'short', year: 'numeric' }).replaceAll('.', '');
  const METODO = { ath: 'ATH Móvil', efectivo: 'Efectivo', tarjeta: 'Tarjeta', cheque: 'Cheque', plan: 'Plan médico', transferencia: 'Transferencia' };
  const CAT = { alquiler: 'Alquiler', servicios: 'Agua, luz e internet', nomina: 'Nómina', materiales: 'Materiales', seguros: 'Seguros', impuestos: 'Impuestos', educacion: 'Educación continua', otros: 'Otros' };
  const pares = (o) => Object.entries(o);
  let ver = 'facturas'; let periodo = 'mes'; let pend = true; let facturas = []; let gastos = [];
  const PERIODOS = { mes: 'Este mes', previo: 'Mes pasado', ano: 'Este año' };
  const rango = () => { const m = `${hoy().slice(0, 7)}-01`; if (periodo === 'previo') { const z = mas(m, -1); return [`${z.slice(0, 7)}-01`, z]; } return [periodo === 'ano' ? `${hoy().slice(0, 4)}-01-01` : m, hoy()]; };
  const barra = (l, nombres) => { const max = Math.max(...l.map((x) => x.monto), 1); return h`<ul class="barras">${l.map((x) => h`<li><span>${nombres[x.nombre] ?? x.nombre}</span><span>${usd(x.monto)}</span><i style="width:${(100 * x.monto) / max}%"></i></li>`)}</ul>`; };

  async function verCuentas() {
    const [a, z] = rango(); let i;
    [i, facturas, gastos] = await Promise.all([pedir('GET', `informe?desde=${a}&hasta=${z}`), pedir('GET', 'cobros'), pedir('GET', 'gastos')]);
    const l = facturas.filter((x) => (pend ? x.saldo > 0 : true)); const g = gastos.filter((x) => x.fecha >= a && x.fecha <= z && !x.anulado);
    const t = (k, n) => h`<button role="tab" data-a="cuentas-ver" data-p="${k}" aria-selected="${k === ver}">${n}</button>`;
    return h`<div class="titulo"><h1>Cuentas</h1><div class="fin"><div class="seg">${pares(PERIODOS).map(([k, n]) => h`<button data-a="periodo" data-p="${k}" aria-pressed="${k === periodo}">${n}</button>`)}</div></div></div>
    <dl class="cifras"><div><dt>Cobrado</dt><dd>${usd(i.cobrado)}</dd></div><div><dt>Gastos</dt><dd>${usd(i.gastado)}</dd></div><div><dt>Neto</dt><dd>${usd(i.neto)}</dd></div><div><dt>Pendiente en total</dt><dd>${usd(i.pendiente)}</dd>${i.vencido > 0 && h`<small class="vence">${usd(i.vencido)} vencido</small>`}</div></dl>
    <div class="tira"><div class="pest" role="tablist">${t('facturas', 'Facturas')}${t('gastos', 'Gastos')}${t('informe', 'Informe')}</div><div class="fin">${ver === 'facturas' && h`<button class="t" data-a="solo-pend">${pend ? 'Ver todas' : 'Solo pendientes'}</button><button class="b p" data-a="factura-nueva">${ico('mas')}Nueva factura</button>`}${ver === 'gastos' && h`<button class="b p" data-a="gasto-nuevo">${ico('mas')}Registrar gasto</button>`}</div></div>
    <div class="cuentas">${ver === 'facturas' ? (l.length ? h`<ul>${l.map(fila)}</ul>` : h`<p class="g vacio-l">${facturas.length ? 'No hay facturas pendientes.' : 'Todavía no hay facturas.'}</p>`)
      : ver === 'gastos' ? (g.length ? h`<ul>${g.map((x) => h`<li class="fac"><b>${x.descripcion}</b><span class="g">${CAT[x.categoria]}${x.psicologo ? '' : ', del consultorio'}</span><span class="g">${f(x.fecha)}</span><span class="m">${usd(x.monto)}</span><button class="t" data-a="gasto-anular" data-id="${x.id}">Anular</button></li>`)}</ul>` : h`<p class="g vacio-l">Sin gastos en este periodo.</p>`)
        : h`<div class="inf"><section><h2>Cobrado por método</h2>${i.porMetodo.length ? barra(i.porMetodo, METODO) : h`<p class="g">Sin cobros en este periodo.</p>`}</section><section><h2>Gastos por categoría</h2>${i.porCategoria.length ? barra(i.porCategoria, CAT) : h`<p class="g">Sin gastos en este periodo.</p>`}</section><section><h2>Citas</h2><p>Atendidas: ${i.citas.asistio}. Ausencias: ${i.citas.no_asistio}. Canceladas: ${i.citas.cancelada}.${i.citas.asistencia !== null ? ` Asistencia: ${Math.round(i.citas.asistencia * 100)} %.` : ''}</p><p class="g" style="margin-top:6px">Facturado en el periodo: ${usd(i.facturado)}.</p></section></div>`}</div>`;
  }
  const fila = (x) => h`<li><button class="fac" data-a="factura" data-id="${x.id}"><b>${x.nombre}</b><span class="g">Núm. ${x.numero}, ${x.concepto}</span><span class="${x.vencido ? 'vence' : 'g'}">${x.anulado ? 'Anulada' : x.saldo ? (x.vencido ? `Venció el ${f(x.vence)}` : `Vence el ${f(x.vence)}`) : 'Pagada'}</span><span class="m">${usd(x.saldo || x.monto)}</span>${ico('der')}</button></li>`;

  async function nuevaFactura(paciente) {
    const l = (await pedir('GET', 'pacientes')).filter((p) => !p.archivado); if (!l.length) return abrir('Nueva factura', h`<p>Primero añada un paciente.</p>`);
    abrir('Nueva factura', h`${lista_('Paciente', 'paciente', l.map((p) => [p.id, p.nombre]), paciente)}${campo('Importe en dólares', 'monto', '', 'inputmode="decimal" required placeholder="0.00"')}${campo('Concepto', 'concepto', 'Servicios profesionales', 'required maxlength="200"')}<p class="g c">El concepto aparece en la factura. No escriba información clínica.</p><div class="par">${campo('Fecha', 'fecha', hoy(), 'type="date" required')}${campo('Vence', 'vence', mas(hoy(), 30), 'type="date" required')}</div>`,
      async (x) => { const r = await pedir('POST', 'cobros', x); cerrar(); avisar(`Factura núm. ${r.numero} creada`); navegar(); }, 'Crear factura');
  }
  function verFactura(x) {
    const vivos = x.pagos.filter((p) => !p.anulado); const pagar = !x.anulado && x.saldo > 0;
    abrir(`Factura núm. ${x.numero}`, h`<div class="papel"><p class="solo-papel"><b>${marca().nombre}</b><br>${marca().telefono}</p><p class="cuando">${x.nombre}<br><span class="g">${x.concepto}</span></p>
      <dl class="filas"><div><dt>Fecha</dt><dd>${f(x.fecha)}</dd></div><div><dt>Vence</dt><dd>${f(x.vence)}</dd></div><div><dt>Importe</dt><dd>${usd(x.monto)}</dd></div>${vivos.map((p) => h`<div><dt>Pago, ${f(p.fecha)}, ${METODO[p.metodo]}</dt><dd>− ${usd(p.monto)} <button type="button" class="t no-papel" data-a="factura-anular" data-id="${x.id}" data-pago="${p.id}">Anular</button></dd></div>`)}<div class="tot"><dt>${x.anulado ? 'Anulada' : 'Balance'}</dt><dd>${usd(x.saldo)}</dd></div></dl>${x.motivo && h`<p class="g">Motivo: ${x.motivo}</p>`}</div>
      <p class="atajos no-papel"><button type="button" class="t" data-a="imprimir">Imprimir o guardar PDF</button>${!x.anulado && !vivos.length && h`<button type="button" class="t" data-a="factura-anular" data-id="${x.id}">Anular factura</button>`}</p>
      ${pagar && h`<div class="no-papel" style="display:grid;gap:18px"><h3>Registrar un pago recibido</h3><div class="par">${campo('Importe', 'monto', (x.saldo / 100).toFixed(2), 'inputmode="decimal" required')}${campo('Fecha', 'fecha', hoy(), `type="date" max="${hoy()}" required`)}</div>${lista_('Método', 'metodo', pares(METODO), 'ath')}<p class="g c">Solo queda anotado: la aplicación no cobra tarjetas ni ATH Móvil.</p></div>`}`,
    pagar ? async (b) => { await pedir('POST', `cobros/${x.id}/pagos`, b); cerrar(); avisar('Pago registrado'); navegar(); } : null, 'Registrar pago');
  }

  // ---------- progreso clínico ----------
  const CLASE = { objetivo: ['Objetivos', 'Objetivo', 'Plazo', 'Cómo se sabrá que se logró'], tarea: ['Tareas entre sesiones', 'Tarea', 'Para el', 'Instrucciones'], evaluacion: ['Evaluaciones', 'Instrumento o evaluación', 'Fecha', 'Puntuación e interpretación'], intervencion: ['Intervenciones', 'Intervención', 'Desde', 'En qué consistió'] };
  const ESTADO = { activo: 'Activo', logrado: 'Logrado', pausado: 'En pausa', descartado: 'Descartado', pendiente: 'Pendiente', cumplida: 'Cumplida', parcial: 'Parcial', no_cumplida: 'No cumplida', registrada: 'Registrada', anulada: 'Anulada', en_curso: 'En curso', favorable: 'Resultado favorable', sin_cambio: 'Sin cambio', desfavorable: 'Resultado desfavorable' };
  const DE = { objetivo: ['activo', 'logrado', 'pausado', 'descartado'], tarea: ['pendiente', 'cumplida', 'parcial', 'no_cumplida'], evaluacion: ['registrada', 'anulada'], intervencion: ['en_curso', 'favorable', 'parcial', 'sin_cambio', 'desfavorable'] };
  let fichas = [];
  const avance = (n) => h`<span class="av" role="img" aria-label="${n} por ciento"><i style="width:${n}%"></i></span>`;
  function panelProgreso(l) {
    fichas = l; const viva = (x) => !['descartado', 'anulada'].includes(x.estado);
    return pares(CLASE).map(([k, [t]]) => { const m = l.filter((x) => x.clase === k && viva(x)); return h`<section><header><h2>${t}</h2><button class="t" data-a="ficha-nueva" data-k="${k}">Añadir</button></header>${m.map((x) => h`<button class="fi" data-a="ficha" data-id="${x.id}"><b>${x.titulo}</b><span class="g c">${ESTADO[x.estado]}${x.fecha ? `, ${CLASE[k][2].toLowerCase()} ${f(x.fecha)}` : ''}</span>${k === 'objetivo' && h`<span class="av-f">${avance(x.avance)}<span class="c">${x.avance} %</span></span>`}</button>`)}${!m.length && h`<p class="g c" style="margin-top:4px">${k === 'objetivo' ? 'Escriba el primero para poder medir el progreso.' : 'Nada registrado.'}</p>`}</section>`; });
  }
  function dialogoFicha(k, x, paciente, previo = {}) {
    const [, t, fe, det] = CLASE[k];
    abrir(x ? x.titulo : `Añadir ${t.toLowerCase()}`, h`${campo(t, 'titulo', x?.titulo ?? previo.titulo, 'required maxlength="300"')}${area(det, 'detalle', x?.detalle)}${campo(fe, 'fecha', x?.fecha ?? (k === 'evaluacion' || k === 'intervencion' ? hoy() : ''), 'type="date"')}
      ${x && h`${lista_('Estado', 'estado', DE[k].map((e) => [e, ESTADO[e]]), x.estado)}${k === 'objetivo' && h`<label class="campo"><span>Avance: <output>${x.avance}</output> %</span><input type="range" name="avance" min="0" max="100" step="5" value="${x.avance}"></label>`}${area('Qué cambió', 'comentario')}`}
      ${x?.historial.length > 1 && h`<section><h3 style="margin-bottom:8px">Historial</h3><ul class="hist">${[...x.historial].reverse().map((y) => h`<li><span class="g">${f(y.fecha)}</span><span>${ESTADO[y.estado]}${y.avance !== undefined ? `, ${y.avance} %` : ''}${y.comentario && h`<br><span class="g">${y.comentario}</span>`}</span></li>`)}</ul></section>`}`,
    async (b) => { if (b.avance !== undefined) b.avance = Number(b.avance); await pedir(x ? 'PUT' : 'POST', x ? `seguimiento/${x.id}` : `pacientes/${paciente}/seguimiento`, { ...b, clase: k }); cerrar(); avisar('Progreso guardado'); navegar(); });
    const r = $('#dialogo input[type=range]'); if (r) r.oninput = () => { r.closest('label').querySelector('output').textContent = r.value; };
  }

  return {
    usd, avance, panelProgreso, verCuentas,
    acciones: {
      'cuentas-ver': (x) => { ver = x.p; navegar(); }, periodo: (x) => { periodo = x.p; navegar(); }, 'solo-pend': () => { pend = !pend; navegar(); },
      'factura-nueva': (x) => nuevaFactura(x.paciente), factura: (x) => verFactura(facturas.find((y) => y.id === x.id)), imprimir: () => print(),
      'factura-anular': (x) => abrir(x.pago ? 'Anular pago' : 'Anular factura', h`${campo('Motivo', 'motivo', '', 'required maxlength="300"')}<p class="g c">Queda en el historial como ${x.pago ? 'anulado' : 'anulada'}; no se borra.</p>`, async (b) => { await pedir('POST', `cobros/${x.id}/anular`, { ...b, ...(x.pago ? { pago: x.pago } : {}) }); cerrar(); avisar(x.pago ? 'Pago anulado' : 'Factura anulada'); navegar(); }, 'Anular'),
      'gasto-nuevo': () => abrir('Registrar gasto', h`${campo('Descripción', 'descripcion', '', 'required maxlength="200"')}<div class="par">${campo('Importe en dólares', 'monto', '', 'inputmode="decimal" required placeholder="0.00"')}${campo('Fecha', 'fecha', hoy(), 'type="date" required')}</div>${lista_('Categoría', 'categoria', pares(CAT), 'materiales')}${yo().rol === 'psicologo' && casilla('comun', false, 'Es un gasto de todo el consultorio')}`, async (b) => { await pedir('POST', 'gastos', b); cerrar(); avisar('Gasto registrado'); navegar(); }, 'Registrar'),
      'gasto-anular': async (x) => { await pedir('POST', `gastos/${x.id}/anular`); avisar('Gasto anulado'); navegar(); },
      'ficha-nueva': (x) => dialogoFicha(x.k, null, d.paciente().id), ficha: (x) => { const y = fichas.find((z) => z.id === x.id); dialogoFicha(y.clase, y); },
    }, dialogoFicha, METODO, CAT,
  };
}
