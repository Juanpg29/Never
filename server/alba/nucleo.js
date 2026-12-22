// Alba: conversación, acciones pendientes, memoria supervisada y simulador.
// Sin dependencias de Node: `ctx` da los datos y `ia` da el modelo (servidor o demostración).
import { falla, texto, uno_, sumarDias } from '../validar.js';
import { PSICOLOGO, RECEPCION, SIMULADOR, ANALISTA, ESQUEMA_CONSULTAS, ESQUEMA_ANALISIS } from './textos.js';
import { herramientasDe, esPropuesta, revisar, leer, preparar, expediente, id_ } from './herramientas.js';

const PASOS = { buscar_pacientes: 'Buscando pacientes', ver_agenda: 'Revisando la agenda', buscar_huecos: 'Buscando horas libres', ver_cuentas: 'Revisando las cuentas', ver_informe: 'Preparando el informe', ver_panel: 'Revisando el estado de la consulta', leer_expediente: 'Leyendo el expediente', buscar_evidencia: 'Buscando publicaciones' };
const DE_VOZ = 'El mensaje siguiente se dictó y puede tener palabras mal reconocidas. Interprete lo más probable. Si un nombre, una fecha o un importe es dudoso, diga cómo lo entendió o pregunte antes de preparar una acción.';
const TIPOS = ['preferencia', 'correccion', 'resultado', 'investigacion'];
export const ACTITUDES = { colaborador: 'Colaborador: responde y se interesa', ambivalente: 'Ambivalente: duda del cambio', reservado: 'Reservado: contesta poco', resistente: 'A la defensiva: cuestiona la terapia' };
const MAX_TURNOS = 60;

export function rutasAlba(ctx, ia) {
  const { docs, registrar, nuevoId } = ctx; ctx.breve = !!ia.local; // el modelo local lee menos de una vez
  const ocupadas = new Set();
  const esPsicologo = (u) => u.rol === 'psicologo' || falla(403, 'Solo el psicólogo tratante puede usar esto.');
  const mio = (u, clase, id) => { const d = docs.uno(id); return d?.clase === clase && d.usuario === u.id ? d : falla(404, 'No encontrado.'); };
  const lista = (u, clase, f = {}) => docs.lista(clase, { psicologo: u.id, ...f });
  const ahoraISO = () => new Date().toISOString();

  // ---------- activación y costos ----------
  const ajustes = () => docs.lista('ajustes')[0] ?? { id: nuevoId(), clase: 'ajustes', creado: ahoraISO(), activa: false, tope: 50 };
  // Un registro por persona y mes.
  const mesDe = () => ctx.ahora().slice(0, 7);
  const gastoMes = () => docs.lista('uso').filter((x) => x.mes === mesDe()).reduce((s, x) => s + x.costo, 0);
  const estado = (u) => { const a = ajustes(); return { conectada: ia.conectada, activa: a.activa, lista: ia.conectada && a.activa, tope: a.tope, local: !!ia.local, ...(ia.local ? { gigas: ia.gigas, descarga: ia.descarga } : {}), ...(u.admin ? { gasto: gastoMes(), modelo: ia.modelo } : {}), demo: !!ctx.demo, actitudes: ACTITUDES }; };
  function disponible(u) {
    const e = estado(u);
    if (!e.conectada) falla(503, ia.local ? 'Alba no está instalada. Un administrador la instala en Ajustes.' : 'Alba no está conectada: falta la clave del servicio de inteligencia artificial en el servidor.');
    if (!e.activa) falla(503, 'Alba está apagada. Un administrador la activa en Ajustes.');
    if (!ia.local && gastoMes() >= e.tope) falla(402, `Alba alcanzó el límite de gasto de este mes ($${e.tope}). Un administrador puede cambiarlo en Ajustes.`);
  }
  function anotarUso(u, usos) {
    if (!usos.length) return; const x = lista(u, 'uso').find((k) => k.mes === mesDe()) ?? { id: nuevoId(), clase: 'uso', psicologo: u.id, mes: mesDe(), consultas: 0, entrada: 0, salida: 0, cacheLee: 0, cacheEscribe: 0, costo: 0 };
    for (const k of usos) { x.consultas++; for (const c of ['entrada', 'salida', 'cacheLee', 'cacheEscribe', 'costo']) x[c] += k[c] ?? 0; } docs.poner(x);
  }

  if (ia.local) { ia.alInstalar = () => ia.calentar(PSICOLOGO, herramientasDe('psicologo')); if (ia.conectada && ajustes().activa) ia.alInstalar(); }

  // ---------- conversación ----------
  const verAccion = (a) => ({ id: a.id, titulo: a.titulo, filas: a.filas, texto: a.texto, estado: a.estado, error: a.error, whatsapp: a.estado === 'pendiente' || a.estado === 'confirmada' ? a.whatsapp : undefined, paciente: a.paciente });
  const verCharla = (c) => ({ id: c.id, titulo: c.titulo, tipo: c.tipo, paciente: c.paciente, nombre: c.paciente ? ctx.nombre(c.paciente) : null, foco: c.foco, actitud: c.actitud, analisis: c.analisis, fuentes: c.fuentes, creado: c.creado, vista: c.vista.map((v) => ({ ...v, acciones: (v.acciones || []).map((i) => docs.uno(i)).filter(Boolean).map(verAccion) })) });
  const memorias = (u) => lista(u, 'memoria').filter((m) => !m.paciente && m.activa);
  // Si alguien retira el permiso, lo ya leído no se vuelve a enviar.
  const consentida = (u, c) => { for (const p of c.leidos) if (!ctx.paciente(u, p).ia) falla(403, `${ctx.nombre(p)} ya no autoriza que Alba use su expediente. Empiece una conversación nueva.`); };

  function contexto(u, c) {
    const l = [`Fecha y hora: ${ctx.ahora()} (${new Date(`${ctx.ahora()}:00Z`).toLocaleDateString('es-PR', { weekday: 'long', timeZone: 'UTC' })}).`];
    if (ia.local) { const dias = (...n) => n.map((d) => { const f = sumarDias(ctx.ahora().slice(0, 10), d); return `${new Date(`${f}T00:00:00Z`).toLocaleDateString('es-PR', { weekday: 'long', timeZone: 'UTC' })} ${f}`; }).join('; '); l.push(`Hoy: ${dias(0)}. Mañana: ${dias(1)}. Próximos días: ${dias(2, 3, 4, 5, 6, 7, 8, 9, 10)}. Días que ya pasaron: ayer ${dias(-1, -2, -3, -4, -5, -6, -7)}.`); }
    if (!c.vista.length) {
      l.push(`Habla ${u.nombre}, ${u.rol === 'psicologo' ? 'psicología' : 'recepción'}. Consultorio: ${ctx.marca.nombre}.`);
      if (c.paciente) l.push(`Abrió esta conversación desde la ficha de ${ctx.nombre(c.paciente)} (paciente ${c.paciente}).`);
    }
    const m = memorias(u).map((x) => `- (${x.tipo}) ${x.texto}`).join('\n');
    if (m !== c.memoria) { l.push(m ? `Memorias aprobadas por esta persona:\n${m}` : 'Ya no hay memorias guardadas.'); c.memoria = m; }
    const dec = lista(u, 'accion').filter((a) => a.charla === c.id && a.estado !== 'pendiente' && !a.avisada);
    if (dec.length) l.push(`Decisiones sobre lo que preparaste:\n${dec.map((a) => `- ${a.titulo}, ${a.filas.map((f) => `${f[0]}: ${f[1]}`).join('; ')}: ${a.estado === 'confirmada' ? (a.whatsapp ? 'la persona abrió el mensaje en WhatsApp; no consta si lo envió' : 'confirmada y hecha') : a.estado === 'fallida' ? `no se pudo: ${a.error}` : 'rechazada'}`).join('\n')}`);
    return [l.join('\n\n'), dec];
  }

  async function mensaje({ u, b, id, emitir, senal }) {
    disponible(u); const t = texto(b.texto, 'El mensaje', { obligatorio: true, max: 8000 });
    const c = mio(u, 'charla', id); if (c.analisis) falla(409, 'Esta simulación ya terminó.');
    if (c.vista.length >= MAX_TURNOS * 2) falla(409, 'Esta conversación ya es muy larga. Empiece una nueva.');
    consentida(u, c); if (ocupadas.has(id)) falla(409, 'Alba todavía está respondiendo.');
    ocupadas.add(id);
    try {
      const sim = c.tipo === 'simulacion'; const acciones = []; const pasos = []; const vistas = c.fuentes.length;
      const [ctxt, avisadas] = sim ? [c.vista.length ? '' : c.base, []] : contexto(u, c);
      const defs = sim ? [] : herramientasDe(u.rol);
      const r = await ia.turno({
        sistema: sim ? SIMULADOR : u.rol === 'psicologo' ? PSICOLOGO : RECEPCION, herramientas: defs, historia: c.historia, texto: t, contexto: [ctxt, b.voz === true && !sim ? DE_VOZ : ''].filter(Boolean).join('\n\n'), esfuerzo: sim ? 'low' : 'medium', senal,
        alTexto: (d) => emitir({ t: 'texto', d }),
        ejecutar: async (nombre, entrada) => {
          const def = defs.find((x) => x.name === nombre) ?? falla(404, 'Esa herramienta no existe.'); const x = revisar(def, entrada);
          if (!esPropuesta(nombre)) { emitir({ t: 'paso', d: PASOS[nombre] }); pasos.push(nombre); return leer(nombre, x, { api: (m, r_, b_) => ctx.llamar(u, m, r_, b_), ctx, u, conv: c }); }
          emitir({ t: 'paso', d: 'Preparando una acción' });
          const p = preparar(nombre, x, { ctx, u }); ctx.ensayar(u, p.pasos); // se comprueba entera, sin guardar nada
          const a = { id: nuevoId(), clase: 'accion', creado: ahoraISO(), psicologo: u.id, usuario: u.id, charla: id, paciente: null, herramienta: nombre, estado: 'pendiente', ...p };
          docs.poner(a); acciones.push(a.id); registrar(u.id, `Alba propuso: ${p.titulo.toLowerCase()}`, a.id); emitir({ t: 'accion', d: verAccion(a) });
          return { preparada: true, nota: 'Pendiente. La persona debe confirmarla en pantalla.' };
        },
      });
      anotarUso(u, r.usos);
      for (const a of avisadas) docs.poner({ ...docs.uno(a.id), avisada: true });
      const momento = ahoraISO(); const nuevas = c.fuentes.slice(vistas);
      // Se relee: mientras respondía pudo cambiar el título o borrarse la conversación.
      const actual = docs.uno(id); if (!actual) falla(404, 'La conversación fue borrada.');
      const fin = { ...c, titulo: actual.titulo || t.replace(/\s+/g, ' ').slice(0, 70), historia: r.historia, usada: momento, vista: [...c.vista, { de: 'u', texto: t, momento }, { id: nuevoId(), de: 'a', texto: r.texto, momento, acciones, pasos: [...new Set(pasos)], corte: r.corte }] };
      docs.poner(fin); registrar(u.id, sim ? 'practicar en el simulador' : 'conversar con Alba', id);
      emitir({ t: 'fin', d: { charla: verCharla(fin), fuentes: nuevas } });
    } catch (e) { if (e.usos) anotarUso(u, e.usos); throw e; } finally { ocupadas.delete(id); }
  }

  // ---------- simulador ----------
  function hechos(u, id) {
    const x = expediente(ctx, u, id); const nombre = x.nombre; delete x.nombre; delete x.seguimiento; delete x.diagnosticos_descartados;
    x.objetivos = docs.lista('objetivo', { paciente: id }).filter((o) => o.estado === 'activo').map((o) => o.titulo);
    // El ejercicio no necesita el nombre: se quita también de dentro de las notas.
    const partes = nombre.split(/\s+/).filter((p) => p.length > 3).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); const re = partes.length ? new RegExp(`(?<![\\p{L}])(?:${partes.join('|')})(?![\\p{L}])`, 'giu') : null;
    return JSON.stringify(x, (k, v) => (typeof v === 'string' && re ? v.replace(re, '[paciente]') : v), 1);
  }
  function simular({ u, b }) {
    esPsicologo(u); disponible(u); const p = ctx.paciente(u, texto(b.paciente, 'Paciente', { obligatorio: true }));
    const foco = texto(b.foco, 'El tema', { obligatorio: true, max: 600 }); const actitud = uno_(b.actitud, Object.keys(ACTITUDES), 'Actitud'); const h = hechos(u, p.id);
    const c = { ...vacia(u, 'simulacion', p.id), leidos: [p.id], titulo: foco.slice(0, 70), foco, actitud, base: `<expediente>\n${h}\n</expediente>\nTema a practicar: ${foco}\nActitud: ${ACTITUDES[actitud]}\nLa sesión empieza ahora con lo que diga el psicólogo.` };
    docs.poner(c); registrar(u.id, 'iniciar simulación', c.id); return verCharla(c);
  }
  async function analizar({ u, id, emitir, senal }) {
    esPsicologo(u); disponible(u); const c = mio(u, 'charla', id); if (c.tipo !== 'simulacion') falla(400, 'No es una simulación.'); if (c.analisis) falla(409, 'Ya está analizada.');
    consentida(u, c); if (c.vista.length < 4) falla(400, 'Practique al menos dos intercambios antes de analizar.'); if (ocupadas.has(id)) falla(409, 'Alba todavía está respondiendo.');
    ocupadas.add(id); const usos = [];
    try {
      const sesion = c.vista.map((v) => `${v.de === 'u' ? 'Psicólogo' : 'Paciente simulado'}: ${v.texto}`).join('\n'); const h = hechos(u, c.paciente);
      const base = `<expediente>\n${h}\n</expediente>\n<simulacion>\nTema: ${c.foco}\n${sesion}\n</simulacion>`;
      emitir({ t: 'paso', d: 'Buscando publicaciones sobre lo que practicó' });
      const q = await ia.json({ sistema: ANALISTA, texto: `${base}\n\nPropón las búsquedas de literatura que respaldarían el análisis.`, esquema: ESQUEMA_CONSULTAS, esfuerzo: 'low', senal }); usos.push(...q.usos);
      const fuentes = []; let falloFuentes = '';
      for (const consulta of q.dato.consultas.slice(0, 3)) try { await leer('buscar_evidencia', { consulta: String(consulta).slice(0, 160) }, { ctx, u, conv: { fuentes } }).then((r) => r.publicaciones.forEach((p) => { fuentes[p.n - 1].resumen = p.resumen; })); } catch (e) { falloFuentes = e.message; }
      emitir({ t: 'paso', d: 'Analizando sus intervenciones' });
      const r = await ia.json({ sistema: ANALISTA, texto: `${base}\n<publicaciones>\n${fuentes.map((f) => `[${f.n}] ${f.titulo}. ${f.revista}, ${f.anio}. ${f.tipo}. ${ia.local ? f.resumen.slice(0, 500) : f.resumen}`).join('\n\n') || 'Ninguna disponible.'}\n</publicaciones>\n\nEscribe el análisis.`, esquema: ESQUEMA_ANALISIS, esfuerzo: 'high', senal }); usos.push(...r.usos);
      const a = verificar(r.dato, h, fuentes); a.falloFuentes = fuentes.length ? '' : falloFuentes; a.momento = ahoraISO();
      docs.poner({ ...c, analisis: a, fuentes: fuentes.map(({ resumen, ...f }) => f), usada: a.momento }); registrar(u.id, 'analizar simulación', id);
      emitir({ t: 'fin', d: { charla: verCharla(docs.uno(id)) } });
    } catch (e) { if (e.usos) usos.push(...e.usos); throw e; } finally { anotarUso(u, usos); ocupadas.delete(id); }
  }
  /** Comprueba lo que el modelo afirma: cada «documentado» debe estar tal cual en el expediente y cada cita, en la lista. */
  function verificar(d, h, fuentes) {
    const plano = (t) => t.normalize('NFC').toLowerCase().replace(/\\n|\\"/g, ' ').replace(/[\s"“”«».,;:…]+/g, ' ').trim(); const H = plano(h);
    const doc = d.documentado.map((x) => ({ ...x, fecha: /^\d{4}-\d\d-\d\d$/.test(x.fecha) ? x.fecha : '', hallado: plano(x.frase).length > 5 && H.includes(plano(x.frase)) }));
    return { ...d, documentado: doc.filter((x) => x.hallado).map(({ hallado, ...x }) => x), hipotesis: [...d.hipotesis, ...doc.filter((x) => !x.hallado).map((x) => `${x.frase} (no se halló textualmente en el expediente)`)], estrategias: d.estrategias.map((x) => ({ ...x, fuentes: [...new Set(x.fuentes)].filter((k) => fuentes[k - 1]) })) };
  }

  const vacia = (u, tipo, paciente) => ({ id: nuevoId(), clase: 'charla', tipo, creado: ahoraISO(), usada: ahoraISO(), psicologo: u.id, usuario: u.id, paciente, titulo: '', historia: [], vista: [], fuentes: [], leidos: [], memoria: '' });

  return [
    ['GET', '/api/alba/estado', ({ u }) => estado(u)],
    ['PUT', '/api/alba/estado', ({ u, b }) => {
      if (!u.admin) falla(403, 'Solo para administradores.'); if (typeof b.activa !== 'boolean') falla(400, 'Falta la decisión.');
      if (b.activa && !ia.local && b.contrato !== true) falla(400, 'Confirme que existe el acuerdo HIPAA con el proveedor.');
      const tope = ia.local ? ajustes().tope : Number(b.tope); if (!(tope >= 1 && tope <= 5000)) falla(400, 'El límite mensual debe estar entre $1 y $5,000.');
      docs.poner({ ...ajustes(), activa: b.activa, tope }); registrar(u.id, b.activa ? (ia.local ? 'activar Alba: modelo dentro del equipo' : 'activar Alba: declara acuerdo HIPAA firmado') : 'apagar Alba'); return {};
    }],
    ['POST', '/api/alba/modelo', ({ u }) => { if (!u.admin) falla(403, 'Solo para administradores.'); if (!ia.local) falla(400, 'Este servidor usa un servicio externo.'); ia.preparar(); registrar(u.id, 'instalar el modelo de Alba'); return estado(u); }],
    ['GET', '/api/alba/charlas', ({ u }) => lista(u, 'charla').sort((a, z) => z.usada.localeCompare(a.usada)).slice(0, 100).map((c) => ({ id: c.id, titulo: c.titulo, tipo: c.tipo, usada: c.usada, analizada: !!c.analisis, nombre: c.paciente ? ctx.nombre(c.paciente) : null }))],
    ['POST', '/api/alba/charlas', ({ u, b }) => {
      disponible(u); const p = b.paciente ? ctx.paciente(u, id_(b.paciente, 'paciente')).id : null;
      for (const c of lista(u, 'charla')) if (!c.vista.length && c.tipo === 'charla') docs.quitar(c.id);
      const c = vacia(u, 'charla', p); docs.poner(c); return verCharla(c);
    }],
    ['GET', '/api/alba/charlas/:id', ({ u, id }) => { const c = mio(u, 'charla', id); if (c.paciente) ctx.paciente(u, c.paciente); registrar(u.id, 'ver conversación con Alba', id); return verCharla(c); }],
    ['POST', '/api/alba/charlas/:id/borrar', ({ u, id }) => {
      mio(u, 'charla', id); if (ocupadas.has(id)) falla(409, 'Alba todavía está respondiendo.');
      for (const a of lista(u, 'accion')) if (a.charla === id) docs.quitar(a.id); docs.quitar(id); registrar(u.id, 'borrar conversación con Alba', id); return {};
    }],
    ['POST', '/api/alba/charlas/:id/mensaje', mensaje, 'flujo'],
    ['POST', '/api/alba/simulaciones', simular],
    ['POST', '/api/alba/charlas/:id/analizar', analizar, 'flujo'],
    ['POST', '/api/alba/acciones/:id', ({ u, b, id }) => {
      const a = mio(u, 'accion', id); if (a.estado !== 'pendiente') falla(409, 'Esa acción ya se decidió.'); if (typeof b.confirmar !== 'boolean') falla(400, 'Falta la decisión.');
      if (!b.confirmar) { docs.poner({ ...a, estado: 'rechazada', decidida: ahoraISO() }); registrar(u.id, `rechazar propuesta de Alba: ${a.titulo.toLowerCase()}`, id); return verAccion(docs.uno(id)); }
      // Se ejecuta con las mismas rutas, permisos y validaciones que si la persona lo hiciera a mano.
      try { for (const p of a.pasos) ctx.llamar(u, ...p); docs.poner({ ...a, estado: 'confirmada', decidida: ahoraISO() }); registrar(u.id, `confirmar propuesta de Alba: ${a.titulo.toLowerCase()}`, id); } catch (e) { if (!e.codigo) throw e; docs.poner({ ...a, estado: 'fallida', error: e.message, decidida: ahoraISO() }); }
      return verAccion(docs.uno(id));
    }],
    ['GET', '/api/alba/memoria', ({ u }) => { esPsicologo(u); return lista(u, 'memoria').sort((a, z) => z.creado.localeCompare(a.creado)).map((m) => ({ ...m, nombre: m.paciente ? ctx.nombre(m.paciente) : null })); }],
    ['POST', '/api/alba/memoria', ({ u, b }) => {
      esPsicologo(u); const p = b.paciente ? ctx.paciente(u, id_(b.paciente, 'paciente')).id : null;
      const url = texto(b.url, 'El enlace', { max: 300 }); if (url && !/^https:\/\//.test(url)) falla(400, 'El enlace no es válido.');
      const m = { id: nuevoId(), clase: 'memoria', creado: ahoraISO(), psicologo: u.id, usuario: u.id, paciente: p, tipo: uno_(b.tipo, TIPOS, 'Tipo'), texto: texto(b.texto, 'La memoria', { obligatorio: true, max: 1000 }), url, activa: true };
      docs.poner(m); registrar(u.id, 'guardar memoria de Alba', m.id); return { id: m.id };
    }],
    ['PUT', '/api/alba/memoria/:id', ({ u, b, id }) => { esPsicologo(u); const m = mio(u, 'memoria', id); docs.poner({ ...m, texto: b.texto === undefined ? m.texto : texto(b.texto, 'La memoria', { obligatorio: true, max: 1000 }), activa: typeof b.activa === 'boolean' ? b.activa : m.activa }); registrar(u.id, 'cambiar memoria de Alba', id); return {}; }],
    ['POST', '/api/alba/memoria/:id/borrar', ({ u, id }) => { esPsicologo(u); mio(u, 'memoria', id); docs.quitar(id); registrar(u.id, 'borrar memoria de Alba', id); return {}; }],
  ];
}
