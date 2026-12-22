// Seguimiento clínico, cuentas, huecos de agenda y panel.
// Sin dependencias de Node: el servidor y la demostración web usan estas mismas rutas.
import { falla, texto, fecha, dinero, sumarMin, sumarDias, uno_ } from './validar.js';

// Todas comparten forma: título, detalle, fecha, estado y comentario. Cada cambio queda en el historial.
export const SEGUIMIENTO = {
  objetivo: { nombre: 'Objetivo', fecha: 'Plazo', estados: ['activo', 'logrado', 'pausado', 'descartado'] },
  tarea: { nombre: 'Tarea', fecha: 'Para el', estados: ['pendiente', 'cumplida', 'parcial', 'no_cumplida'] },
  evaluacion: { nombre: 'Evaluación', fecha: 'Fecha', estados: ['registrada', 'anulada'] },
  intervencion: { nombre: 'Intervención', fecha: 'Desde', estados: ['en_curso', 'favorable', 'parcial', 'sin_cambio', 'desfavorable'] },
};
export const METODOS = ['efectivo', 'tarjeta', 'ath', 'cheque', 'plan', 'transferencia'];
export const CATEGORIAS = ['alquiler', 'servicios', 'nomina', 'materiales', 'seguros', 'impuestos', 'educacion', 'otros'];

export const pagado = (c) => c.pagos.filter((p) => !p.anulado).reduce((s, p) => s + p.monto, 0);
export const saldo = (c) => (c.anulado ? 0 : c.monto - pagado(c));

const enLetras = (f) => new Date(`${f}T00:00Z`).toLocaleDateString('es-PR', { day: 'numeric', month: 'long', timeZone: 'UTC' });

export function rutasModulos(ctx) {
  const { docs, registrar, ahora, transaccion } = ctx;
  const hoy = () => ahora().slice(0, 10);
  const nuevo = (clase, d) => { const x = { id: ctx.nuevoId(), clase, creado: new Date().toISOString(), ...d }; docs.poner(x); return x; };
  const esPsicologo = (u) => u.rol === 'psicologo' || falla(403, 'Solo el psicólogo tratante puede ver información clínica.');
  // Mismo criterio que los expedientes: cada psicólogo lo suyo; recepción, todas las cuentas.
  const alcance = (u) => (u.rol === 'psicologo' ? { psicologo: u.id } : {});
  const documento = (u, clase, id) => { const d = docs.uno(id); return d && [clase].flat().includes(d.clase) && (u.rol !== 'psicologo' || d.psicologo === u.id || d.psicologo === null) ? d : falla(404, 'Registro no encontrado.'); };
  const fechaO = (v, n) => (v ? fecha(v, n) : '');
  const rango = (url) => { const a = fecha(url.searchParams.get('desde'), 'Desde'); const z = fecha(url.searchParams.get('hasta'), 'Hasta'); if (z < a || sumarDias(a, 800) < z) falla(400, 'Rango de fechas no válido.'); return [a, z]; };

  // ---------- seguimiento clínico ----------
  function datosFicha(clase, b, previo = {}) {
    const def = SEGUIMIENTO[clase]; const d = { ...previo, ...b };
    return {
      titulo: texto(d.titulo, 'El título', { obligatorio: true, max: 300 }), detalle: texto(d.detalle, 'El detalle', { max: 6000 }),
      fecha: fechaO(d.fecha, def.fecha), estado: uno_(d.estado || def.estados[0], def.estados, 'Estado'), comentario: texto(b.comentario, 'El comentario', { max: 3000 }),
      ...(clase === 'objetivo' ? { avance: d.estado === 'logrado' ? 100 : Number.isInteger(Number(d.avance ?? 0)) && d.avance >= 0 && d.avance <= 100 ? Number(d.avance) : d.avance === undefined ? 0 : falla(400, 'El avance va de 0 a 100.') } : {}),
    };
  }
  const paso = (d, u) => ({ momento: new Date().toISOString(), fecha: hoy(), estado: d.estado, avance: d.avance, comentario: d.comentario, titulo: d.titulo, detalle: d.detalle, autor: u.nombre });

  // ---------- cuentas ----------
  const verCobro = (c) => ({ ...c, nombre: ctx.nombre(c.paciente), pagado: pagado(c), saldo: saldo(c), vencido: saldo(c) > 0 && !!c.vence && c.vence < hoy() });
  const cobros = (u, f = {}) => docs.lista('cobro', { ...alcance(u), ...f }).map(verCobro).sort((a, b) => b.numero - a.numero);
  const gastos = (u) => docs.lista('gasto').filter((g) => u.rol !== 'psicologo' || g.psicologo === u.id || g.psicologo === null).sort((a, b) => b.fecha.localeCompare(a.fecha));

  function informe(u, a, z) {
    const cs = cobros(u); const en = (f) => f >= a && f <= z; const vivos = cs.filter((c) => !c.anulado);
    const pagos = vivos.flatMap((c) => c.pagos.filter((p) => !p.anulado && en(p.fecha)));
    const gs = gastos(u).filter((g) => !g.anulado && en(g.fecha)); const suma = (l) => l.reduce((s, x) => s + x.monto, 0);
    const agrupa = (l, k) => Object.entries(l.reduce((m, x) => ({ ...m, [x[k]]: (m[x[k]] || 0) + x.monto }), {})).map(([nombre, monto]) => ({ nombre, monto })).sort((x, y) => y.monto - x.monto);
    const citas = ctx.citas(u, a, sumarDias(z, 1)); const n = (e) => citas.filter((c) => c.estado === e).length;
    const cerradas = n('asistio') + n('no_asistio') + n('cancelada');
    return {
      desde: a, hasta: z, facturado: suma(vivos.filter((c) => en(c.fecha))), cobrado: suma(pagos), gastado: suma(gs), neto: suma(pagos) - suma(gs),
      pendiente: vivos.reduce((s, c) => s + c.saldo, 0), vencido: vivos.filter((c) => c.vencido).reduce((s, c) => s + c.saldo, 0),
      porMetodo: agrupa(pagos, 'metodo'), porCategoria: agrupa(gs, 'categoria'),
      citas: { total: citas.length, asistio: n('asistio'), no_asistio: n('no_asistio'), cancelada: n('cancelada'), pendientes: n('programada') + n('confirmada'), asistencia: cerradas ? n('asistio') / cerradas : null },
    };
  }

  function huecos(u, a, z, dur, psicologo) {
    const { dias = 5, desde = 8, hasta = 18 } = ctx.marca.horario || {};
    const psi = u.rol === 'psicologo' ? u.id : psicologo || (ctx.psicologos().length === 1 ? ctx.psicologos()[0].id : falla(400, 'Indique el psicólogo.'));
    const ocupadas = ctx.citas(u, a, sumarDias(z, 1)).filter((c) => c.psicologo === psi && c.estado !== 'cancelada');
    const l = []; const dosDig = (n) => String(n).padStart(2, '0');
    for (let d = a; d <= z && l.length < 60; d = sumarDias(d, 1)) {
      if ((new Date(`${d}T00:00Z`).getUTCDay() + 6) % 7 >= dias) continue;
      for (let m = desde * 60; m + dur <= hasta * 60; m += 30) {
        const i = `${d}T${dosDig(Math.floor(m / 60))}:${dosDig(m % 60)}`; const f = sumarMin(i, dur);
        if (i > ahora() && !ocupadas.some((c) => c.inicio < f && c.fin > i)) l.push(i);
      }
    }
    return l.slice(0, 60);
  }

  // ---------- panel ----------
  function panel(u) {
    const h = hoy(); const clin = u.rol === 'psicologo'; const mes = `${h.slice(0, 7)}-01`; const previo = `${sumarDias(mes, -1).slice(0, 7)}-01`;
    const pac = ctx.pacientes(u).filter((p) => !p.archivado); const lunes = sumarDias(h, -((new Date(`${h}T00:00Z`).getUTCDay() + 6) % 7));
    const inicio = sumarDias(lunes, -77); const todas = ctx.citas(u, inicio, sumarDias(h, 180));
    const semanas = Array.from({ length: 12 }, (_, i) => { const a = sumarDias(inicio, i * 7); const l = todas.filter((c) => c.inicio.slice(0, 10) >= a && c.inicio.slice(0, 10) < sumarDias(a, 7)); return { semana: a, atendidas: l.filter((c) => c.estado === 'asistio').length, perdidas: l.filter((c) => ['cancelada', 'no_asistio'].includes(c.estado)).length }; });
    const cs = cobros(u).filter((c) => c.saldo > 0); const fichas = clin ? Object.keys(SEGUIMIENTO).flatMap((k) => docs.lista(k, alcance(u))) : [];
    const objetivos = fichas.filter((f) => f.clase === 'objetivo' && pac.some((p) => p.id === f.paciente))
      .map((o) => { const hist = o.historial.filter((x) => x.avance !== undefined); return { id: o.id, paciente: o.paciente, nombre: ctx.nombre(o.paciente), titulo: o.titulo, estado: o.estado, avance: o.avance, plazo: o.fecha, cambio: o.avance - (hist.at(-2)?.avance ?? o.avance), serie: hist.map((x) => x.avance) }; });
    const seguir = pac.map((p) => {
      const citas = todas.filter((c) => c.paciente === p.id); const razones = []; const pon = (peso, tipo, t) => razones.push({ peso, tipo, texto: t });
      const prox = citas.find((c) => c.inicio >= ahora() && ['programada', 'confirmada'].includes(c.estado));
      const ult = citas.filter((c) => c.estado === 'asistio').at(-1)?.inicio.slice(0, 10);
      const perd = citas.filter((c) => ['cancelada', 'no_asistio'].includes(c.estado) && c.inicio >= sumarDias(h, -60) && c.inicio < ahora()).length;
      if (clin) {
        for (const r of ctx.riesgos(p.id)) if (r.activo) pon(100, 'riesgo', `${r.nombre}: revise la nota del ${enLetras(r.citas[0].fecha)}`);
        const f = fichas.filter((x) => x.paciente === p.id);
        const tv = f.filter((x) => x.clase === 'tarea' && x.estado === 'pendiente' && x.fecha && x.fecha < h).length; if (tv) pon(12, 'tarea', tv === 1 ? 'Una tarea sin revisar' : `${tv} tareas sin revisar`);
        for (const o of f) if (o.clase === 'objetivo' && o.estado === 'activo' && o.fecha && o.fecha < h) pon(18, 'objetivo', `Objetivo con plazo vencido: ${o.titulo}`);
        if (p.notas && !f.some((x) => x.clase === 'objetivo' && x.estado !== 'descartado')) pon(4, 'objetivo', 'Sin objetivos terapéuticos escritos');
      }
      if (perd >= 2) pon(25, 'asistencia', `${perd} ausencias o cancelaciones en 60 días`);
      if (!prox) pon(ult && ult < sumarDias(h, -21) ? 22 : 8, 'cita', ult ? `Sin próxima cita; última el ${enLetras(ult)}` : 'Sin próxima cita');
      const v = cs.filter((c) => c.paciente === p.id && c.vencido); if (v.length) pon(10, 'cuenta', 'Tiene una factura vencida');
      return { id: p.id, nombre: p.nombre, peso: razones.reduce((s, r) => s + r.peso, 0), razones: razones.sort((a, b) => b.peso - a.peso) };
    }).filter((p) => p.peso >= 8).sort((a, b) => b.peso - a.peso);
    const act = informe(u, mes, h); const ant = informe(u, previo, sumarDias(mes, -1));
    const rec = []; const di = (tipo, t, ruta) => rec.push({ tipo, texto: t, ruta });
    const riesgo = seguir.filter((s) => s.razones[0].tipo === 'riesgo'); if (riesgo.length) di('clinica', `Evalúe hoy a ${riesgo.map((r) => r.nombre).join(', ')}: hay alertas de riesgo en sus notas.`, `paciente-${riesgo[0].id}`);
    const sinObj = seguir.filter((s) => s.razones.some((r) => /Sin objetivos/.test(r.texto))).length; if (sinObj) di('clinica', `${sinObj} ${sinObj === 1 ? 'paciente no tiene' : 'pacientes no tienen'} objetivos escritos. Sin ellos no se puede medir el progreso.`, 'pacientes');
    const venc = cs.filter((c) => c.vencido); if (venc.length) di('administrativa', `${venc.length} ${venc.length === 1 ? 'factura vencida' : 'facturas vencidas'}. Conviene llamar esta semana.`, 'cuentas');
    const conf = todas.filter((c) => c.estado === 'programada' && c.inicio >= ahora() && c.inicio < `${sumarDias(h, 3)}T00:00`).length; if (conf) di('administrativa', `${conf} ${conf === 1 ? 'cita' : 'citas'} de los próximos días sin confirmar.`, 'agenda');
    const tot = semanas.slice(-4).reduce((s, x) => [s[0] + x.perdidas, s[1] + x.perdidas + x.atendidas], [0, 0]); if (tot[1] >= 5 && tot[0] / tot[1] > 0.25) di('administrativa', `Se perdió el ${Math.round((100 * tot[0]) / tot[1])} % de las citas del último mes. Los recordatorios un día antes ayudan.`, 'agenda');
    return { hoy: todas.filter((c) => c.inicio.startsWith(h)), semanas, seguir: seguir.slice(0, 12), objetivos: objetivos.filter((o) => o.estado === 'activo'), logrados: objetivos.filter((o) => o.estado === 'logrado').length, cuentas: { pendiente: act.pendiente, vencido: act.vencido, facturas: cs.length, cobrado: act.cobrado, cobradoAntes: ant.cobrado, neto: act.neto }, asistencia: { mes: act.citas, antes: ant.citas }, activos: pac.length, recomendaciones: rec };
  }

  return [
    ['GET', '/api/pacientes/:id/seguimiento', ({ u, id }) => { esPsicologo(u); ctx.paciente(u, id); return Object.keys(SEGUIMIENTO).flatMap((k) => docs.lista(k, { paciente: id })).sort((a, b) => b.creado.localeCompare(a.creado)); }],
    ['POST', '/api/pacientes/:id/seguimiento', ({ u, b, id }) => {
      esPsicologo(u); const p = ctx.paciente(u, id); const clase = uno_(b.clase, Object.keys(SEGUIMIENTO), 'Tipo');
      const d = datosFicha(clase, b); if (clase === 'evaluacion') d.fecha ||= hoy(); const x = nuevo(clase, { paciente: id, psicologo: p.psicologo, ...d, historial: [paso(d, u)] });
      registrar(u.id, `crear ${clase}`, x.id); return { id: x.id };
    }],
    ['PUT', '/api/seguimiento/:id', ({ u, b, id }) => {
      esPsicologo(u); const x = documento(u, Object.keys(SEGUIMIENTO), id); const d = datosFicha(x.clase, b, x);
      docs.poner({ ...x, ...d, historial: [...x.historial, paso(d, u)] }); registrar(u.id, `actualizar ${x.clase}`, id); return {};
    }],

    ['GET', '/api/cobros', ({ u, url }) => { const p = url.searchParams.get('paciente'); if (p) ctx.paciente(u, p); return cobros(u, p ? { paciente: p } : {}); }],
    ['POST', '/api/cobros', ({ u, b }) => {
      const p = ctx.paciente(u, texto(b.paciente, 'Paciente', { obligatorio: true }));
      const d = { fecha: b.fecha ? fecha(b.fecha, 'Fecha') : hoy(), concepto: texto(b.concepto || 'Servicios profesionales', 'Concepto', { max: 200 }), monto: dinero(b.monto) };
      d.vence = b.vence ? fecha(b.vence, 'Vencimiento') : sumarDias(d.fecha, 30); if (d.vence < d.fecha) falla(400, 'El vencimiento es anterior a la factura.');
      return transaccion(() => { const numero = 1 + docs.lista('cobro').reduce((m, c) => Math.max(m, c.numero), 0); const x = nuevo('cobro', { numero, paciente: p.id, psicologo: p.psicologo, ...d, anulado: false, pagos: [] }); registrar(u.id, 'crear factura', x.id); return { id: x.id, numero }; });
    }],
    ['POST', '/api/cobros/:id/pagos', ({ u, b, id }) => {
      const c = documento(u, 'cobro', id); const monto = dinero(b.monto); if (monto > saldo(c)) falla(409, `El pago es mayor que el balance pendiente ($${(saldo(c) / 100).toFixed(2)}).`);
      const f = b.fecha ? fecha(b.fecha, 'Fecha') : hoy(); if (f > hoy()) falla(400, 'La fecha del pago está en el futuro.');
      c.pagos.push({ id: ctx.nuevoId(), monto, fecha: f, metodo: uno_(b.metodo, METODOS, 'Método'), anulado: false }); docs.poner(c); registrar(u.id, 'registrar pago', id); return { saldo: saldo(c) };
    }],
    ['POST', '/api/cobros/:id/anular', ({ u, b, id }) => {
      const c = documento(u, 'cobro', id); const motivo = texto(b.motivo, 'El motivo', { obligatorio: true, max: 300 });
      if (b.pago) { const p = c.pagos.find((x) => x.id === b.pago && !x.anulado) ?? falla(404, 'Pago no encontrado.'); p.anulado = true; p.motivo = motivo; } else { if (pagado(c)) falla(409, 'Anule primero los pagos de esta factura.'); c.anulado = true; c.motivo = motivo; }
      docs.poner(c); registrar(u.id, b.pago ? 'anular pago' : 'anular factura', id); return {};
    }],
    ['GET', '/api/gastos', ({ u }) => gastos(u)],
    ['POST', '/api/gastos', ({ u, b }) => {
      const psi = b.comun === true ? null : u.rol === 'psicologo' ? u.id : null;
      const x = nuevo('gasto', { paciente: null, psicologo: psi, fecha: b.fecha ? fecha(b.fecha, 'Fecha') : hoy(), categoria: uno_(b.categoria, CATEGORIAS, 'Categoría'), descripcion: texto(b.descripcion, 'La descripción', { obligatorio: true, max: 200 }), monto: dinero(b.monto), anulado: false });
      registrar(u.id, 'registrar gasto', x.id); return { id: x.id };
    }],
    ['POST', '/api/gastos/:id/anular', ({ u, id }) => { const g = documento(u, 'gasto', id); docs.poner({ ...g, anulado: true }); registrar(u.id, 'anular gasto', id); return {}; }],
    ['GET', '/api/informe', ({ u, url }) => { const [a, z] = rango(url); registrar(u.id, 'ver informe'); return informe(u, a, z); }],
    ['GET', '/api/huecos', ({ u, url }) => { const [a, z] = rango(url); const dur = Number(url.searchParams.get('duracion') || 50); if (!Number.isInteger(dur) || dur < 10 || dur > 240) falla(400, 'Duración no válida.'); return huecos(u, a, z, dur, url.searchParams.get('psicologo')); }],
    ['GET', '/api/panel', ({ u }) => { registrar(u.id, 'ver panel'); return panel(u); }],
    // El envío lo hace la persona en su WhatsApp; aquí solo queda constancia de que lo abrió.
    ['POST', '/api/citas/:id/recordatorio', ({ u, id }) => { const c = ctx.cita(u, id); registrar(u.id, 'recordatorio abierto en WhatsApp', id); return { cita: c }; }],
  ];
}
