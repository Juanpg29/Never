// Lo que Alba puede hacer. Las de lectura corren con los permisos de quien pregunta.
// Las «proponer» solo guardan una acción pendiente; la ejecuta la persona al confirmarla.
import { falla, sumarDias } from '../validar.js';
import { SEGUIMIENTO, METODOS, CATEGORIAS } from '../modulos.js';

const s = (description, extra = {}) => ({ type: 'string', description, ...extra });
const n = (description) => ({ type: 'number', description });
const e = (description, enumera) => ({ type: 'string', description, enum: enumera });
const h = (name, description, properties = {}, required = [], extra = {}) => ({ name, description, input_schema: { type: 'object', properties, required, additionalProperties: false }, ...extra });
const PAC = s('Identificador del paciente, obtenido con buscar_pacientes'); const DIA = 'Fecha AAAA-MM-DD';

const LISTA = [
  h('buscar_pacientes', 'Busca pacientes por nombre o parte del nombre. Devuelve identificador, nombre, próxima cita y si autorizó el uso de Alba con su expediente. Texto vacío: todos los activos.', { texto: s('Nombre o parte') }, ['texto']),
  h('ver_agenda', 'Citas entre dos fechas, ambas incluidas (máximo 62 días), con identificador, hora, paciente, estado y modalidad.', { desde: s(DIA), hasta: s(DIA) }, ['desde', 'hasta']),
  h('buscar_huecos', 'Horas libres dentro del horario del consultorio, entre dos fechas incluidas.', { desde: s(DIA), hasta: s(DIA), duracion: n('Minutos; por defecto 50'), psicologo: s('Identificador del psicólogo; solo si hay varios') }, ['desde', 'hasta']),
  h('ver_cuentas', 'Facturas con su balance, pagos y vencimiento. Puede limitarse a un paciente o a las pendientes.', { paciente: PAC, solo_pendientes: { type: 'boolean' } }),
  h('ver_informe', 'Informe administrativo de un periodo: facturado, cobrado, gastos por categoría, neto, pendiente y asistencia. Para comparar periodos, llámela dos veces.', { desde: s(DIA), hasta: s(DIA) }, ['desde', 'hasta']),
  h('ver_panel', 'Resumen de la consulta: citas de hoy, pacientes que necesitan seguimiento y por qué, avance de objetivos, cuentas pendientes y tendencia de 12 semanas.'),
  h('leer_expediente', 'Lee el expediente clínico de un paciente que lo autorizó: motivo, antecedentes, notas de sesión, diagnósticos confirmados, objetivos, tareas, evaluaciones, intervenciones con su resultado, asistencia, alertas de riesgo y memorias sobre el caso.', { paciente: PAC, desde: s('Solo notas desde esta fecha AAAA-MM-DD; omitir para las más recientes') }, ['paciente'], { clinica: true }),
  h('buscar_evidencia', 'Busca publicaciones científicas por tema: guías, metaanálisis, revisiones y ensayos. Devuelve título, revista, año, tipo de estudio y resumen, con un número para citarlas. La consulta sale a internet: nunca incluya nombres ni detalles de un paciente.', { consulta: s('Tema clínico en inglés, de 3 a 7 palabras; por ejemplo: behavioral activation depression older adults') }, ['consulta'], { clinica: true }),

  h('proponer_cita', 'Prepara una cita nueva para que la persona la confirme.', { paciente: PAC, inicio: s('Fecha y hora AAAA-MM-DDTHH:MM'), duracion: n('Minutos; por defecto 50'), modalidad: e('Modalidad', ['presencial', 'virtual']), repetir: n('Número de citas; por defecto 1'), cada: n('Días entre citas: 7 o 14') }, ['paciente', 'inicio'], { propone: true }),
  h('proponer_cambio_cita', 'Prepara la reprogramación, cancelación, confirmación o registro de asistencia de una cita existente.', { cita: s('Identificador de la cita, obtenido con ver_agenda'), inicio: s('Nueva fecha y hora AAAA-MM-DDTHH:MM, si cambia'), estado: e('Nuevo estado, si cambia', ['programada', 'confirmada', 'asistio', 'no_asistio', 'cancelada']) }, ['cita'], { propone: true }),
  h('proponer_recordatorio', 'Prepara el recordatorio de una cita por WhatsApp. El mensaje es fijo y no menciona psicología. La persona lo revisa y lo envía desde su propio WhatsApp.', { cita: s('Identificador de la cita') }, ['cita'], { propone: true }),
  h('proponer_factura', 'Prepara una factura. El concepto debe ser administrativo, sin información clínica.', { paciente: PAC, monto: n('Dólares'), concepto: s('Por ejemplo: Sesión del 4 de mayo'), fecha: s(DIA), vence: s(DIA) }, ['paciente', 'monto'], { propone: true }),
  h('proponer_pago', 'Prepara el registro de un pago recibido para una factura existente. No cobra dinero.', { factura: s('Identificador de la factura, obtenido con ver_cuentas'), monto: n('Dólares'), metodo: e('Método', METODOS), fecha: s(DIA) }, ['factura', 'monto', 'metodo'], { propone: true }),
  h('proponer_gasto', 'Prepara el registro de un gasto del consultorio.', { descripcion: s('Qué se pagó'), monto: n('Dólares'), categoria: e('Categoría', CATEGORIAS), fecha: s(DIA) }, ['descripcion', 'monto', 'categoria'], { propone: true }),
  h('proponer_nota', 'Prepara el borrador de una nota de sesión con lo que el psicólogo dictó. Solo lo que dijo: sin añadir observaciones.', { paciente: PAC, fecha: s(DIA), contenido: s('Texto de la nota') }, ['paciente', 'fecha', 'contenido'], { propone: true, clinica: true }),
  h('proponer_seguimiento', 'Prepara un objetivo terapéutico, una tarea entre sesiones, una evaluación aplicada o una intervención con su resultado.', { paciente: PAC, clase: e('Tipo', Object.keys(SEGUIMIENTO)), titulo: s('Objetivo observable, tarea, instrumento o intervención'), detalle: s('Criterio de logro, instrucciones, puntuación o descripción'), fecha: s(`${DIA}: plazo, entrega o aplicación`) }, ['paciente', 'clase', 'titulo'], { propone: true, clinica: true }),
  h('proponer_avance', 'Prepara la actualización de un objetivo, tarea, evaluación o intervención ya registrada.', { paciente: PAC, registro: s('Identificador del registro, obtenido con leer_expediente'), avance: n('De 0 a 100, solo objetivos'), estado: e('Nuevo estado', [...new Set(Object.values(SEGUIMIENTO).flatMap((x) => x.estados))]), comentario: s('Qué cambió') }, ['paciente', 'registro'], { propone: true, clinica: true }),
  h('proponer_memoria', 'Prepara una memoria para futuras conversaciones: una preferencia profesional, una corrección o lo aprendido sobre un caso. Si trata de un paciente, indique cuál; si no, no debe contener datos de pacientes.', { tipo: e('Tipo', ['preferencia', 'correccion', 'resultado']), texto: s('Una o dos oraciones, útil fuera de esta conversación'), paciente: PAC }, ['tipo', 'texto'], { propone: true, clinica: true }),
];
export const herramientasDe = (rol) => LISTA.filter((x) => rol === 'psicologo' || !x.clinica);
export const esPropuesta = (nombre) => !!LISTA.find((x) => x.name === nombre)?.propone;

/** El modelo puede entregar argumentos incompletos: se comprueban antes de ejecutar nada. */
export function revisar(def, x) {
  const { properties: p, required } = def.input_schema;
  if (!x || typeof x !== 'object' || Array.isArray(x)) falla(400, 'Argumentos no válidos.');
  for (const k of required) if (x[k] === undefined || x[k] === null) falla(400, `Falta «${k}».`);
  const r = {};
  for (const [k, v] of Object.entries(x)) {
    if (!Object.hasOwn(p, k)) falla(400, `«${k}» no existe en esta herramienta.`);
    if (v === null || (v === '' && !required.includes(k))) continue;
    if (typeof v !== p[k].type) falla(400, `«${k}» debe ser ${p[k].type}.`);
    if (p[k].enum && !p[k].enum.includes(v)) falla(400, `«${k}» debe ser uno de: ${p[k].enum.join(', ')}.`);
    r[k] = v;
  }
  return r;
}
const ID = /^[a-f0-9]{24}$/;
export const id_ = (v, que) => (ID.test(v) ? v : falla(400, `El identificador de ${que} no es válido. Búsquelo primero.`));
const usd = (c) => Number((c / 100).toFixed(2));

/** Lecturas. `api` son las mismas rutas que usa la pantalla, con el usuario que pregunta. */
export async function leer(nombre, x, { api, ctx, u, conv }) {
  const cuenta = (c) => ({ factura: c.id, numero: c.numero, paciente: c.nombre, concepto: c.concepto, fecha: c.fecha, vence: c.vence, monto: usd(c.monto), pagado: usd(c.pagado), balance: usd(c.saldo), vencida: c.vencido, anulada: c.anulado });
  switch (nombre) {
    case 'buscar_pacientes': {
      const llano = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); const q = llano(x.texto.trim()).split(/\s+/).filter(Boolean);
      const f = (await api('GET', 'pacientes')).filter((p) => !p.archivado && q.every((t) => llano(p.nombre).includes(t)));
      return { total: f.length, pacientes: f.slice(0, 40).map((p) => ({ paciente: p.id, nombre: p.nombre, proxima_cita: p.proxima || null, ...(u.rol === 'psicologo' ? { autoriza_alba: !!ctx.paciente(u, p.id).ia } : {}) })) };
    }
    case 'ver_agenda': {
      if (sumarDias(x.desde, 62) < x.hasta) falla(400, 'Máximo 62 días por consulta.');
      const psi = new Map(ctx.psicologos().map((p) => [p.id, p.nombre]));
      return (await api('GET', `citas?desde=${encodeURIComponent(x.desde)}&hasta=${sumarDias(x.hasta, 1)}`)).map((c) => ({ cita: c.id, inicio: c.inicio, fin: c.fin, paciente: c.nombre, estado: c.estado, modalidad: c.modalidad, ...(psi.size > 1 ? { psicologo: psi.get(c.psicologo) } : {}) }));
    }
    case 'buscar_huecos': { const q = new URLSearchParams({ desde: x.desde, hasta: x.hasta, duracion: x.duracion ?? 50 }); if (x.psicologo) q.set('psicologo', x.psicologo); return { libres: await api('GET', `huecos?${q}`), psicologos: ctx.psicologos().map((p) => ({ psicologo: p.id, nombre: p.nombre })) }; }
    case 'ver_cuentas': { const c = (await api('GET', `cobros${x.paciente ? `?paciente=${id_(x.paciente, 'paciente')}` : ''}`)).filter((c) => !x.solo_pendientes || c.saldo > 0); return { total_pendiente: usd(c.reduce((t, i) => t + i.saldo, 0)), facturas: c.slice(0, 60).map(cuenta) }; }
    case 'ver_informe': { const i = await api('GET', `informe?${new URLSearchParams(x)}`); const l = (a) => a.map((k) => ({ ...k, monto: usd(k.monto) })); return { ...i, ...Object.fromEntries(['facturado', 'cobrado', 'gastado', 'neto', 'pendiente', 'vencido'].map((k) => [k, usd(i[k])])), porMetodo: l(i.porMetodo), porCategoria: l(i.porCategoria) }; }
    case 'ver_panel': {
      const p = await api('GET', 'panel');
      return { hoy: p.hoy.map((c) => ({ cita: c.id, inicio: c.inicio, paciente: c.nombre, estado: c.estado })), necesitan_seguimiento: p.seguir.map((k) => ({ paciente: k.id, nombre: k.nombre, razones: k.razones.map((r) => r.texto) })), objetivos: p.objetivos.map(({ nombre: a, titulo, avance, plazo, cambio }) => ({ nombre: a, titulo, avance, plazo, cambio })), semanas: p.semanas, cuentas: { ...p.cuentas, ...Object.fromEntries(['pendiente', 'vencido', 'cobrado', 'cobradoAntes', 'neto'].map((k) => [k, usd(p.cuentas[k])])) }, recomendaciones: p.recomendaciones.map((r) => r.texto) };
    }
    case 'leer_expediente': return expediente(ctx, u, id_(x.paciente, 'paciente'), { desde: x.desde, conv });
    case 'buscar_evidencia': {
      const r = await ctx.evidencia(limpiaConsulta(x.consulta, ctx, u));
      return { publicaciones: r.map((f) => { let k = conv.fuentes.find((y) => y.url === f.url); if (!k) { k = { n: conv.fuentes.length + 1, titulo: f.titulo, url: f.url, revista: f.revista, anio: f.anio, tipo: f.tipo }; conv.fuentes.push(k); } return { cita: `[${k.n}]`, ...k, resumen: f.resumen }; }) };
    }
    default: return falla(404, 'Esa herramienta no existe.');
  }
}
/** Ningún nombre, fecha ni teléfono de paciente sale en una búsqueda. */
export function limpiaConsulta(t, ctx, u) {
  const llano = (z) => z.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); const q = llano(t); const palabras = new Set(q.split(/[^a-zñ]+/));
  if (t.length > 160 || /\d{3,}/.test(t)) falla(400, 'Busque solo por tema clínico, sin fechas ni números.');
  for (const p of ctx.pacientes(u)) { const partes = llano(p.nombre).split(/[^a-zñ]+/).filter((z) => z.length > 3); if (partes.length > 1 && partes.filter((z) => palabras.has(z)).length > 1) falla(400, 'La búsqueda no puede contener el nombre de un paciente.'); }
  return t.trim();
}

export function expediente(ctx, u, id, { desde, conv } = {}) {
  if (u.rol !== 'psicologo') falla(403, 'Solo el psicólogo tratante puede ver información clínica.');
  const p = ctx.paciente(u, id); if (!p.ia) falla(403, 'Este paciente no ha autorizado que Alba lea su expediente. Se activa en «Editar datos», con su consentimiento.');
  const x = ctx.expediente(id); ctx.registrar(u.id, 'Alba leyó el expediente', id); if (conv && !conv.leidos.includes(id)) conv.leidos.push(id);
  let espacio = ctx.breve ? 14_000 : 60_000; const notas = [];
  for (const k of x.notas.filter((k) => !desde || k.fecha >= desde)) { if ((espacio -= k.texto.length) < 0) break; notas.push(k); }
  const f = Object.keys(SEGUIMIENTO).flatMap((k) => ctx.docs.lista(k, { paciente: id })); const cuenta = (z) => x.citas.filter((c) => c.estado === z).length;
  return {
    nombre: x.nombre, edad: x.edad, menor_de_edad: x.edad !== null && x.edad < 18, motivo: x.motivo, antecedentes: x.antecedentes, medicamentos: x.medicamentos, fe_y_comunidad: x.fe,
    diagnosticos_confirmados: x.diagnosticos.filter((d) => d.estado === 'confirmado').map((d) => `${d.nombre} (${d.codigo}), ${d.creado.slice(0, 10)}`), diagnosticos_descartados: x.diagnosticos.filter((d) => d.estado === 'descartado').map((d) => d.nombre),
    alertas_de_riesgo: ctx.riesgos(id).map((r) => ({ tipo: r.nombre, activa: r.activo, citas: r.citas })),
    asistencia: { asistio: cuenta('asistio'), no_asistio: cuenta('no_asistio'), canceladas: cuenta('cancelada'), ultima: x.citas.filter((c) => c.estado === 'asistio').at(-1)?.inicio.slice(0, 10) ?? null },
    seguimiento: f.map((d) => ({ registro: d.id, tipo: d.clase, titulo: d.titulo, detalle: d.detalle, [SEGUIMIENTO[d.clase].fecha.toLowerCase()]: d.fecha, estado: d.estado, avance: d.avance, historial: d.historial.slice(-6).map((z) => ({ fecha: z.fecha, estado: z.estado, avance: z.avance, comentario: z.comentario })) })),
    memorias_del_caso: ctx.docs.lista('memoria', { paciente: id }).map((m) => ({ tipo: m.tipo, texto: m.texto })),
    notas: notas.map((k) => ({ fecha: k.fecha, texto: k.texto })), notas_omitidas: x.notas.length - notas.length,
  };
}

const E_CITA = { programada: 'Programada', confirmada: 'Confirmada', asistio: 'Asistió', no_asistio: 'No asistió', cancelada: 'Cancelada' };
const dolares = (v) => `$${Number(v).toFixed(2)}`;
/** Convierte una propuesta en la petición exacta y en lo que verá la persona. El resumen sale de los datos, no del modelo. */
export function preparar(nombre, x, { ctx, u }) {
  const pac = (v) => { const id = id_(v, 'paciente'); ctx.paciente(u, id); return [id, ctx.nombre(id)]; };
  const cita = () => ctx.cita(u, id_(x.cita, 'cita'));
  const fila = (k, v) => (v === undefined || v === '' || v === null ? [] : [[k, String(v)]]); const hoy = ctx.ahora().slice(0, 10);
  switch (nombre) {
    case 'proponer_cita': { const [id, nom] = pac(x.paciente); const b = { paciente: id, inicio: x.inicio, duracion: x.duracion ?? 50, modalidad: x.modalidad ?? 'presencial', repetir: x.repetir ?? 1, cada: x.cada ?? 7 }; return { paciente: id, titulo: b.repetir > 1 ? `Agendar ${b.repetir} citas` : 'Agendar cita', filas: [['Paciente', nom], ['Cuándo', b.inicio, 'momento'], ['Duración', `${b.duracion} minutos, ${b.modalidad}`], ...(b.repetir > 1 ? [['Se repite', `Cada ${b.cada} días`]] : [])], pasos: [['POST', 'citas', b]] }; }
    case 'proponer_cambio_cita': {
      const c = cita(); if (!x.inicio && !x.estado) falla(400, 'Indique la nueva hora o el nuevo estado.'); if (x.inicio === c.inicio && (!x.estado || x.estado === c.estado)) falla(400, `La cita ya está a esa hora (${c.inicio}). Indique la hora nueva que pidió la persona.`);
      const estado = x.estado ?? (x.inicio && c.estado === 'cancelada' ? 'programada' : c.estado);
      return { paciente: c.paciente, titulo: x.estado === 'cancelada' ? 'Cancelar cita' : x.inicio ? 'Reprogramar cita' : 'Actualizar cita', filas: [['Paciente', c.nombre], ['Cita', c.inicio, 'momento'], ...(x.inicio ? [['Nueva hora', x.inicio, 'momento']] : []), ...(estado !== c.estado ? [['Estado', `${E_CITA[c.estado]} → ${E_CITA[estado]}`]] : [])], pasos: [['PUT', `citas/${c.id}`, { inicio: x.inicio ?? c.inicio, estado }]] };
    }
    case 'proponer_recordatorio': { const c = cita(); if (c.inicio < ctx.ahora() || c.estado === 'cancelada') falla(400, 'Esa cita ya pasó o está cancelada.'); if (!c.telefono) falla(400, 'El paciente no tiene teléfono en su ficha.'); return { paciente: c.paciente, titulo: 'Recordar por WhatsApp', filas: [['Paciente', c.nombre], ['Cita', c.inicio, 'momento'], ['Teléfono', c.telefono]], whatsapp: c, pasos: [['POST', `citas/${c.id}/recordatorio`, {}]] }; }
    case 'proponer_factura': { const [id, nom] = pac(x.paciente); const b = { paciente: id, monto: String(x.monto), concepto: x.concepto ?? 'Servicios profesionales', fecha: x.fecha ?? hoy, vence: x.vence ?? '' }; return { paciente: id, titulo: 'Crear factura', filas: [['Paciente', nom], ['Importe', dolares(x.monto)], ['Concepto', b.concepto], ['Fecha', b.fecha, 'fecha'], ...(b.vence ? [['Vence', b.vence, 'fecha']] : [['Vence', 'A los 30 días']])], pasos: [['POST', 'cobros', b]] }; }
    case 'proponer_pago': { const c = ctx.docs.uno(id_(x.factura, 'factura')); if (c?.clase !== 'cobro') falla(404, 'Factura no encontrada.'); ctx.paciente(u, c.paciente); const b = { monto: String(x.monto), metodo: x.metodo, fecha: x.fecha ?? hoy }; return { paciente: c.paciente, titulo: 'Registrar pago recibido', filas: [['Paciente', ctx.nombre(c.paciente)], ['Factura', `Núm. ${c.numero}`], ['Importe', dolares(x.monto)], ['Método', x.metodo], ['Fecha', b.fecha, 'fecha']], pasos: [['POST', `cobros/${c.id}/pagos`, b]] }; }
    case 'proponer_gasto': return { titulo: 'Registrar gasto', filas: [['Descripción', x.descripcion], ['Importe', dolares(x.monto)], ['Categoría', x.categoria], ['Fecha', x.fecha ?? hoy, 'fecha']], pasos: [['POST', 'gastos', { ...x, monto: String(x.monto), fecha: x.fecha ?? hoy }]] };
    case 'proponer_nota': { const [id, nom] = pac(x.paciente); return { paciente: id, titulo: 'Guardar nota de sesión', filas: [['Paciente', nom], ['Fecha', x.fecha, 'fecha']], texto: x.contenido, pasos: [['POST', `pacientes/${id}/notas`, { fecha: x.fecha, contenido: x.contenido }]] }; }
    case 'proponer_seguimiento': { const [id, nom] = pac(x.paciente); const d = SEGUIMIENTO[x.clase]; return { paciente: id, titulo: `Añadir ${d.nombre.toLowerCase()}`, filas: [['Paciente', nom], [d.nombre, x.titulo], ...fila('Detalle', x.detalle), ...(x.fecha ? [[d.fecha, x.fecha, 'fecha']] : [])], pasos: [['POST', `pacientes/${id}/seguimiento`, { clase: x.clase, titulo: x.titulo, detalle: x.detalle ?? '', fecha: x.fecha ?? '' }]] }; }
    case 'proponer_avance': { const [id, nom] = pac(x.paciente); const d = ctx.docs.uno(id_(x.registro, 'registro')); if (!d || d.paciente !== id || !SEGUIMIENTO[d.clase]) falla(404, 'Registro no encontrado.'); const { avance, estado, comentario } = x; const b = Object.fromEntries(Object.entries({ avance, estado, comentario }).filter(([, v]) => v !== undefined)); if (!Object.keys(b).length) falla(400, 'Indique qué cambia.'); return { paciente: id, titulo: `Actualizar ${SEGUIMIENTO[d.clase].nombre.toLowerCase()}`, filas: [['Paciente', nom], [SEGUIMIENTO[d.clase].nombre, d.titulo], ...(avance !== undefined ? [['Avance', `${d.avance ?? 0} % → ${avance} %`]] : []), ...(estado && estado !== d.estado ? [['Estado', `${d.estado} → ${estado}`.replaceAll('_', ' ')]] : []), ...fila('Comentario', comentario)], pasos: [['PUT', `seguimiento/${d.id}`, b]] }; }
    case 'proponer_memoria': { const p = x.paciente ? pac(x.paciente) : null; return { paciente: p?.[0], titulo: 'Recordar en adelante', filas: [...(p ? [['Paciente', p[1]]] : []), ['Tipo', x.tipo === 'correccion' ? 'corrección' : x.tipo]], texto: x.texto, pasos: [['POST', 'alba/memoria', { tipo: x.tipo, texto: x.texto, paciente: p?.[0] ?? '' }]] }; }
    default: return falla(404, 'Esa herramienta no existe.');
  }
}
