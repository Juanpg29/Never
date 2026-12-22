// Sustituto del servidor para la demostración web: misma API, todo en la memoria de la página.
const FUENTES = /*FUENTES*/null;
const ahoraPR = () => new Date().toLocaleString('sv-SE', { timeZone: 'America/Puerto_Rico' }).replace(' ', 'T').slice(0, 16);
const HOY = ahoraPR().slice(0, 10);
const sumaMin = (l, m) => new Date(Date.parse(`${l}:00Z`) + m * 60000).toISOString().slice(0, 16);
const dia = (n) => sumaMin(`${HOY}T00:00`, n * 1440).slice(0, 10);
let serie = 0; const id = () => (++serie).toString(16).padStart(24, '0');
const PSI = { id: id(), nombre: 'Dra. Demo', correo: 'psicologo@demo.pr', rol: 'psicologo', admin: true, activo: 1 };
const REC = { id: id(), nombre: 'Recepción Demo', correo: 'recepcion@demo.pr', rol: 'recepcion', admin: false, activo: 1 };
let usuario = PSI; const usuarios = [PSI, REC]; const pacientes = []; const citas = []; const auditoria = [];
const alta = (d) => { const p = { id: id(), telefono: '', correo: '', nacimiento: '', encargado: '', emergencia: '', motivo: '', antecedentes: '', medicamentos: '', fe: '', consiente: false, ia: false, archivado: false, creado: new Date().toISOString(), notas: [], diagnosticos: [], ...d }; pacientes.push(p); return p; };
const nota = (p, fecha, contenido) => p.notas.push({ id: id(), fecha, contenido, autor: PSI.nombre, creado: new Date().toISOString(), editado: null, versiones: [] });
CASOS.forEach(([nombre, t, d], i) => {
  const p = alta({ nombre, telefono: `787-555-01${10 + i}`, nacimiento: '1988-04-12', consiente: true }); nota(p, dia(-30), t);
  p.diagnosticos.push({ id: id(), estado: 'confirmado', sugerido: true, codigo: d[0], nombre: d[1], comentario: '', creado: `${dia(-10)}T10:00` });
});
{ const p = alta({ nombre: SOFIA.nombre, telefono: '787-555-0130', consiente: true, motivo: SOFIA.extra.motivo, fe: SOFIA.extra.fe, nacimiento: SOFIA.extra.nac }); SOFIA.notas.forEach(([d, t]) => nota(p, dia(d), t)); }
const lunesD = -((new Date(`${HOY}T00:00Z`).getUTCDay() + 6) % 7);
for (const [n, d, hr, estado = 'programada', modalidad = 'presencial'] of CITAS) citas.push({ id: id(), paciente: pacientes.find((p) => p.nombre.startsWith(n)).id, inicio: `${dia(lunesD + d)}T${hr}:00`, fin: `${dia(lunesD + d)}T${hr}:50`, estado, modalidad });
for (const p of pacientes) p.ia = CON_ALBA.some((n) => p.nombre.startsWith(n));
const docsM = new Map();
const docs = {
  uno: (i) => structuredClone(docsM.get(i)), poner: (d) => { docsM.set(d.id, structuredClone(d)); }, quitar: (i) => docsM.delete(i),
  lista: (clase, { paciente, psicologo } = {}) => structuredClone([...docsM.values()].filter((d) => d.clase === clase && (!paciente || d.paciente === paciente) && (!psicologo || d.psicologo === psicologo))),
};
sembrar({ docs, nuevoId: id, de: (n) => pacientes.find((p) => p.nombre.startsWith(n)).id, dia, psi: PSI.id, autor: PSI.nombre, cita: (p, d, hr, estado) => citas.push({ id: id(), paciente: p, inicio: `${dia(lunesD + d)}T${hr}:00`, fin: `${dia(lunesD + d)}T${hr}:50`, estado, modalidad: 'presencial' }) });
docs.poner({ id: id(), clase: 'ajustes', activa: true, tope: 50 });
const propuestas = FUENTES.propuestas.map((p) => ({ ...p, id: id(), estado: 'pendiente', busqueda: null }));

const mal = (m, c = 400) => falla(c, m);
const log = (accion) => auditoria.unshift({ momento: new Date().toISOString(), nombre: usuario.nombre, accion });
const buscaP = (i) => pacientes.find((p) => p.id === i) ?? mal('Paciente no encontrado.', 404);
const casosM = () => pacientes.filter((p) => p.consiente).map((p) => {
  const conf = p.diagnosticos.filter((d) => d.estado === 'confirmado'); const lim = conf.map((d) => d.creado.slice(0, 10)).sort().at(-1) ?? '';
  return { texto: conf.length ? p.notas.filter((n) => n.fecha <= lim).map((n) => n.contenido).join('\n') : '', diagnosticos: conf, descartados: p.diagnosticos.filter((d) => d.estado === 'descartado') };
});
const extraM = () => { const m = new Map(); for (const p of propuestas) if (p.estado === 'aprobada') m.set(p.codigo, [...(m.get(p.codigo) || []), { nombre: p.frase, fuente: p.fuente, clave: raicesFrase(p.busqueda || p.frase) }]); return m; };
const ordenN = (p) => [...p.notas].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado.localeCompare(a.creado));
const choque = (a, z, ig) => { const c = citas.find((x) => x.estado !== 'cancelada' && x.id !== ig && x.inicio < z && x.fin > a); if (c) mal(`Choca con otra cita: ${c.inicio.slice(0, 10)} a las ${c.inicio.slice(11)}.`, 409); };
const CAMPOS = ['nombre', 'telefono', 'correo', 'nacimiento', 'encargado', 'emergencia']; const CLIN = ['motivo', 'antecedentes', 'medicamentos', 'fe'];
const datosP = (b) => { if (!b.nombre?.trim()) mal('Nombre es obligatorio.'); const o = {}; for (const k of [...CAMPOS, ...(usuario === PSI ? CLIN : [])]) o[k] = (b[k] ?? '').trim(); if (usuario === PSI) { o.consiente = !!b.consiente; o.ia = !!b.ia; } return o; };
const datosN = (b) => { if (!b.contenido?.trim()) mal('La nota es obligatoria.'); if (!b.fecha || b.fecha > HOY) mal('La fecha de la nota no es válida.'); return b; };
const momentoV = (t) => (/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(t) ? t : mal('Fecha y hora no válidas.'));

function atender(m, ruta, b, q) {
  const [r, i, sub] = ruta.split('/'); const k = `${m} ${r}${i ? '/:id' : ''}${sub ? `/${sub}` : ''}`;
  switch (k) {
    case 'GET estado': return { marca: MARCA, instalar: false, usuario, ahora: ahoraPR() };
    case 'POST salir': usuario = usuario === PSI ? REC : PSI; return {};
    case 'GET psicologos': return [PSI];
    case 'GET pacientes': return pacientes.map((p) => ({ ...p, proxima: citas.filter((c) => c.paciente === p.id && c.inicio >= ahoraPR() && ['programada', 'confirmada'].includes(c.estado)).map((c) => c.inicio).sort()[0] })).sort((a, z) => a.nombre.localeCompare(z.nombre, 'es'));
    case 'POST pacientes': { const p = alta(datosP(b)); log('crear paciente'); return { id: p.id }; }
    case 'GET pacientes/:id': { const p = buscaP(i); log('ver paciente'); const o = { ...p, notas: ordenN(p), diagnosticos: [...p.diagnosticos].reverse(), citas: citas.filter((c) => c.paciente === i).sort((a, z) => z.inicio.localeCompare(a.inicio)) }; if (usuario === REC) for (const x of [...CLIN, 'notas', 'diagnosticos', 'consiente', 'ia']) delete o[x]; return o; }
    case 'PUT pacientes/:id': Object.assign(buscaP(i), datosP(b), { archivado: !!b.archivado }); log('editar paciente'); return {};
    case 'POST pacientes/:id/notas': datosN(b); nota(buscaP(i), b.fecha, b.contenido.trim()); log('crear nota'); return {};
    case 'PUT notas/:id': { datosN(b); const n = pacientes.flatMap((p) => p.notas).find((x) => x.id === i); const t = new Date().toISOString(); n.versiones.unshift({ fecha: n.fecha, contenido: n.contenido, reemplazada: t }); Object.assign(n, { fecha: b.fecha, contenido: b.contenido.trim(), editado: t }); log('editar nota'); return {}; }
    case 'GET notas/:id/versiones': return pacientes.flatMap((p) => p.notas).find((x) => x.id === i).versiones;
    case 'GET pacientes/:id/analisis': {
      const p = buscaP(i); if (!p.consiente) return { consiente: false, riesgos: [], sugerencias: [] };
      const notas = ordenN(p).reverse().map((n) => ({ fecha: n.fecha, texto: n.contenido }));
      const s = sugerir(notas, entrenar(casosM()), { excluir: p.diagnosticos.filter((d) => d.estado !== 'retirado').map((d) => d.codigo), extra: extraM() });
      return { consiente: true, notas: notas.length, riesgos: analizarRiesgos(notas), sugerencias: s.map((x) => ({ ...x, fuentes: FUENTES.biblioteca.filter((f) => f.codigo === x.codigo).slice(0, 4) })) };
    }
    case 'POST pacientes/:id/diagnosticos': { if (!b.codigo?.trim() || !b.nombre?.trim()) mal('Escriba el diagnóstico y su código.'); const p = buscaP(i); const codigo = b.codigo.trim().toUpperCase(); for (const d of p.diagnosticos) if (d.codigo === codigo) d.estado = 'retirado'; p.diagnosticos.push({ id: id(), estado: b.estado, sugerido: !!b.sugerido, codigo, nombre: b.nombre.trim(), comentario: b.comentario || '', creado: ahoraPR() }); log(`diagnóstico ${b.estado}`); return {}; }
    case 'POST diagnosticos/:id/retirar': pacientes.flatMap((p) => p.diagnosticos).find((d) => d.id === i).estado = 'retirado'; log('retirar diagnóstico'); return {};
    case 'GET aprendizaje': { const c = casosM(); const mo = entrenar(c); const act = new Set(mo.perfiles.map((p) => p.codigo)); const cu = new Map(GUIA.map((g) => [g.codigo, { codigo: g.codigo, nombre: g.nombre, casos: 0 }])); for (const x of c) for (const d of x.diagnosticos) { if (!cu.has(d.codigo)) cu.set(d.codigo, { codigo: d.codigo, nombre: d.nombre, casos: 0 }); cu.get(d.codigo).casos++; } return { casos: mo.total, minimo: MIN_CASOS, evaluacion: evaluar(c, 80, extraM()), diagnosticos: [...cu.values()].map((d) => ({ ...d, activo: act.has(d.codigo) })).sort((a, z) => z.casos - a.casos) }; }
    case 'GET cerebro': return { leyendo: false, ultima: FUENTES.ultima, documentos: new Set(FUENTES.biblioteca.map((x) => x.url)).size, aprobadas: propuestas.filter((p) => p.estado === 'aprobada').length, propuestas: propuestas.filter((p) => p.estado !== 'rechazada'), biblioteca: FUENTES.biblioteca };
    case 'POST cerebro/:id': return mal('Esta demostración usa la lectura guardada del 22 de diciembre. La aplicación instalada lee cada día.');
    case 'POST propuestas/:id': { if (b.aprobar && b.busqueda && !raicesFrase(b.busqueda)) mal('Use entre una y seis palabras descriptivas; una sola debe tener al menos 6 letras.'); Object.assign(propuestas.find((p) => p.id === i), { estado: b.aprobar ? 'aprobada' : 'rechazada', busqueda: b.busqueda || null }); log(b.aprobar ? 'aprobar señal' : 'rechazar señal'); return {}; }
    case 'GET catalogo': return GUIA.map(({ codigo, nombre }) => ({ codigo, nombre }));
    case 'GET citas': return citas.filter((c) => c.inicio >= q.get('desde') && c.inicio < q.get('hasta')).sort((a, z) => a.inicio.localeCompare(z.inicio)).map((c) => ({ ...c, nombre: buscaP(c.paciente).nombre, telefono: buscaP(c.paciente).telefono }));
    case 'POST citas': { buscaP(b.paciente); momentoV(b.inicio); const veces = Number(b.repetir); if (!Number.isInteger(veces) || veces < 1 || veces > 26) mal('Repeticiones no válidas.'); const nuevas = []; for (let j = 0; j < veces; j++) { const a = sumaMin(b.inicio, j * b.cada * 1440); const z = sumaMin(a, +b.duracion); choque(a, z); nuevas.push({ id: id(), paciente: b.paciente, inicio: a, fin: z, estado: 'programada', modalidad: b.modalidad }); } citas.push(...nuevas); log('crear cita'); return { creadas: veces }; }
    case 'PUT citas/:id': { const c = citas.find((x) => x.id === i); const a = momentoV(b.inicio); const z = sumaMin(a, (Date.parse(`${c.fin}Z`) - Date.parse(`${c.inicio}Z`)) / 60000); if (b.estado !== 'cancelada') choque(a, z, i); Object.assign(c, { inicio: a, fin: z, estado: b.estado, modalidad: b.modalidad }); log(`cita: ${b.estado}`); return {}; }
    case 'GET usuarios': return usuarios;
    case 'GET auditoria': return auditoria.slice(0, 200);
    default: { const x = ruta2(m, ruta, q); if (x) return x.fn({ u: usuario, b, url: x.url, id: x.id }); return mal('En esta demostración no se administran cuentas ni contraseñas.'); }
  }
}

// ---------- Alba y los módulos: el mismo código del servidor, con estos datos ----------
const NAV = { sample: null, dictation: null, tts: null };
const esquemaTexto = (e) => `Responda solo con un objeto JSON válido según este esquema:\n${JSON.stringify(e)}`;
function errorIA(e) {
  if (e instanceof Fallo) return e; if (e?.name === 'AbortError' || e?.code === 'aborted') return new Fallo(499, 'Detenido.');
  return new Fallo(502, { not_granted: 'No se dio permiso para usar Claude en esta página.', rate_limited: 'Llegó al límite de uso de su cuenta. Intente más tarde.' }[e?.code] ?? 'Claude no pudo responder ahora. Intente de nuevo.');
}
const iaDemo = {
  conectada: false, modelo: 'demostración',
  async turno({ sistema, herramientas, historia, texto, contexto, senal, alTexto, ejecutar }) {
    // Aquí no hay memoria entre consultas: se reenvía lo dicho y lo que devolvieron las herramientas.
    const previos = historia.mensajes ?? []; const leido = []; let visto = '';
    const m = [...previos, { role: 'user', content: `${contexto ? `<contexto>\n${contexto}\n</contexto>\n\n` : ''}${texto}` }]; const envio = m.map((x) => ({ ...x })); envio[0].content = `<instrucciones>\n${sistema}\n</instrucciones>\n\n${envio[0].content}`;
    try {
      const r = await NAV.sample(envio, {
        signal: senal, cache: false, modelTier: 'default', onText: ({ text }) => { if (text.startsWith(visto)) alTexto(text.slice(visto.length)); else alTexto(`\n\n${text}`); visto = text; },
        ...(herramientas.length ? { tools: herramientas.map((t) => ({ name: t.name, description: t.description, inputSchema: t.input_schema, async execute(x) { const y = JSON.stringify(await ejecutar(t.name, x ?? {})); if (!/^proponer/.test(t.name)) leido.push(`${t.name}: ${y.slice(0, 5000)}`); return y.slice(0, 30000); } })) } : {}),
      });
      if (!r.text.trim()) falla(502, 'Alba no devolvió texto. Intente de nuevo.');
      return { historia: { mensajes: [...m, { role: 'assistant', content: r.text }, ...(leido.length ? [{ role: 'user', content: `<datos_leidos>\n${leido.join('\n').slice(0, 20000)}\n</datos_leidos>` }, { role: 'assistant', content: 'Tengo presentes esos datos.' }] : [])] }, texto: r.text, usos: [], corte: r.truncated };
    } catch (e) { throw errorIA(e); }
  },
  async json({ sistema, texto, esquema, senal }) {
    try {
      const d = await NAV.sample.json(`<instrucciones>\n${sistema}\n</instrucciones>\n\n${texto}\n\n${esquemaTexto(esquema)}`, { signal: senal, cache: false, modelTier: 'default' });
      for (const [k, v] of Object.entries(esquema.properties)) if (v.type === 'array' ? !Array.isArray(d?.[k]) : typeof d?.[k] !== v.type) falla(502, 'El análisis llegó incompleto. Intente de nuevo.');
      return { dato: d, usos: [] };
    } catch (e) { throw errorIA(e); }
  },
};
const verCitaM = (c) => ({ ...c, psicologo: PSI.id, nombre: buscaP(c.paciente).nombre, telefono: buscaP(c.paciente).telefono });
/** Deshace todo si algo falla, igual que la base de datos. */
function transaccionM(fn) {
  const c = structuredClone(citas); const p = structuredClone(pacientes); const d = new Map(docsM); const a = auditoria.length; const s = serie;
  try { return fn(); } catch (e) { citas.splice(0, Infinity, ...c); pacientes.splice(0, Infinity, ...p); docsM.clear(); for (const [k, v] of d) docsM.set(k, v); auditoria.splice(0, auditoria.length - a); serie = s; throw e; }
}
const ctxM = {
  docs, nuevoId: id, marca: MARCA, ahora: ahoraPR, demo: true, transaccion: transaccionM, registrar: (u, accion) => log(accion), psicologos: () => [PSI],
  paciente: (u, i) => { const p = buscaP(i); return { id: p.id, psicologo: PSI.id, ia: p.ia }; }, nombre: (i) => buscaP(i).nombre,
  pacientes: () => pacientes.map((p) => ({ id: p.id, nombre: p.nombre, archivado: p.archivado, notas: p.notas.length })),
  citas: (u, a, z) => citas.filter((c) => c.inicio >= a && c.inicio < z).sort((x, y) => x.inicio.localeCompare(y.inicio)).map(verCitaM),
  cita: (u, i) => verCitaM(citas.find((c) => c.id === i) ?? falla(404, 'Cita no encontrada.')),
  riesgos: (i) => { const p = buscaP(i); return p.consiente ? analizarRiesgos(ordenN(p).reverse().map((n) => ({ fecha: n.fecha, texto: n.contenido }))) : []; },
  expediente: (i) => { const p = buscaP(i); return { nombre: p.nombre, edad: p.nacimiento ? Math.floor((Date.now() - Date.parse(p.nacimiento)) / 31557600000) : null, motivo: p.motivo, antecedentes: p.antecedentes, medicamentos: p.medicamentos, fe: p.fe, notas: ordenN(p).map((n) => ({ fecha: n.fecha, texto: n.contenido })), diagnosticos: p.diagnosticos.filter((d) => d.estado !== 'retirado'), citas: citas.filter((c) => c.paciente === i).sort((a, z) => a.inicio.localeCompare(z.inicio)) }; },
  // La página no puede salir a PubMed: busca en publicaciones guardadas de búsquedas reales.
  async evidencia(t) { const w = t.toLowerCase().split(/[^a-z]+/).filter((x) => x.length > 3); return FUENTES.evidencia.map((f) => { const ti = f.titulo.toLowerCase(); const r = f.resumen.toLowerCase(); return { f, n: w.reduce((s, x) => s + (ti.includes(x) ? 2 : r.includes(x) ? 1 : 0), 0) }; }).filter((x) => x.n >= w.length).sort((x, y) => y.n - x.n).slice(0, 5).map((x) => x.f); },
  llamar: (u, m, ruta, b = {}) => { const [r, q] = ruta.split('?'); return structuredClone(atender(m, r, b, new URLSearchParams(q))); },
  ensayar(u, pasos) { const alto = {}; try { transaccionM(() => { for (const p of pasos) ctxM.llamar(u, ...p); throw alto; }); } catch (e) { if (e !== alto) throw e; } },
};
const rutasM = [...rutasModulos(ctxM), ...rutasAlba(ctxM, iaDemo)].map(([m, patron, fn, extra]) => ({ m, fn, flujo: extra === 'flujo', re: new RegExp(`^${patron.replace(':id', '(?<id>[a-f0-9]{24})')}$`) }));
function ruta2(m, ruta, q) { for (const r of rutasM) { const x = r.m === m && r.re.exec(`/api/${ruta}`); if (x) return { ...r, id: x.groups?.id, url: new URL(`http://demo/?${q ?? ''}`) }; } return null; }
const flujo = async (ruta, cuerpo, alEvento, senal) => { const r = ruta2('POST', ruta); await r.fn({ u: usuario, b: structuredClone(cuerpo), id: r.id, emitir: (x) => alEvento(structuredClone(x)), senal }); };
// Lo que ofrece el navegador llega cuando llega; la página funciona sin ello.
for (const k of Object.keys(NAV)) window.claude?.use(k).then((x) => { NAV[k] = x; if (x && k === 'dictation') window.dispatchEvent(new Event('voz-lista')); if (k === 'sample' && x) { iaDemo.conectada = true; if (location.hash.startsWith('#alba')) window.dispatchEvent(new Event('hashchange')); } }).catch(() => {});
function crearVoz() {
  // Aquí el dictado es el de Claude. En la aplicación instalada, el reconocimiento ocurre dentro del equipo.
  let fijo = ''; let parcial = ''; let en = null; let quien = null; let despierta = false; let sordo = false; let salta = false; let puesto = false; let ultimo = '';
  const nuevo = () => { salta = !!parcial; fijo = parcial = ''; despierta = false; };
  function oir() {
    const t = `${fijo}${parcial}`; if (en) return en.texto(t); if (!quien || sordo) return;
    const x = trasLlamada(t); if (x === null) { if (fijo.length > 400) fijo = fijo.slice(-100); return; }
    if (!despierta) { despierta = true; quien.despierta(); } if (despierta) quien.texto(x);
  }
  const poner = () => {
    if (puesto) return; puesto = true; const d = NAV.dictation;
    d.onPartial(({ text }) => { if (salta) return; parcial = text; oir(); }); d.onFinal(({ text }) => { parcial = ''; if (salta) { salta = false; return; } fijo += `${text.trim()} `; oir(); });
    d.onState(({ state, reason }) => { ultimo = state; if (state === 'listening') { en?.estado(true); quien?.listo(); } if (state === 'idle') { en?.estado(false); en = null; const q = quien; quien = null; q?.fin(reason === 'stopped' || reason === 'viewer_stopped' ? 'Micrófono apagado' : 'La escucha se detuvo. Vuelva a encenderla cuando quiera.', true); } });
  };
  const abrir = (mal) => { nuevo(); salta = false; const p = NAV.dictation.start({ language: 'es' }); poner(); p.catch((e) => mal(e?.code === 'not_granted' ? 'Sin permiso para usar el micrófono.' : 'El dictado no está disponible ahora.')); };
  const parar = () => NAV.dictation?.stop().catch(() => {});
  return {
    manual: true, aviso: 'En esta demostración, su voz la convierte en texto el servicio de dictado de Claude. En la aplicación instalada, el audio no sale del equipo.', tono() {},
    despertable: async () => !!NAV.dictation,
    async vigilar(x) { quien = x; if (ultimo === 'listening') return x.listo(); abrir((m) => { if (quien === x) { quien = null; x.fin(m, true); } }); },
    dormir: nuevo, cesar() { quien = null; nuevo(); if (!en) parar(); }, pausar(si) { sordo = si; if (!si) nuevo(); },
    disponible: async () => ({ oye: !!NAV.dictation, habla: !!NAV.tts }),
    empezar(x) { en = x; if (quien) { nuevo(); return x.estado(true); } abrir((m) => { en = null; x.estado(false); x.error(m); }); },
    parar() { if (quien && en) { const x = en; en = null; nuevo(); return x.estado(false); } parar(); },
    async hablar(t, estado) { estado(true); try { await NAV.tts.speak(t.match(/[\s\S]{1,1900}(?:\s|$)/g).map((x) => ({ text: x }))); } catch { /* detenida */ } estado(false); },
    callar: () => NAV.tts?.stop(),
  };
}
/** Reemplaza a pedir() de la aplicación. */
const servidorDemo = async (metodo, ruta, cuerpo) => { const [r, q] = ruta.split('?'); return structuredClone(atender(metodo, r, cuerpo ?? {}, new URLSearchParams(q))); };
