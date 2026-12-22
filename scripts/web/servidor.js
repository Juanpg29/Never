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
const alta = (d) => { const p = { id: id(), telefono: '', correo: '', nacimiento: '', encargado: '', emergencia: '', motivo: '', antecedentes: '', medicamentos: '', fe: '', consiente: false, archivado: false, creado: new Date().toISOString(), notas: [], diagnosticos: [], ...d }; pacientes.push(p); return p; };
const nota = (p, fecha, contenido) => p.notas.push({ id: id(), fecha, contenido, autor: PSI.nombre, creado: new Date().toISOString(), editado: null, versiones: [] });
CASOS.forEach(([nombre, t, d], i) => {
  const p = alta({ nombre, telefono: `787-555-01${10 + i}`, nacimiento: '1988-04-12', consiente: true }); nota(p, dia(-30), t);
  p.diagnosticos.push({ id: id(), estado: 'confirmado', sugerido: true, codigo: d[0], nombre: d[1], comentario: '', creado: `${dia(-10)}T10:00` });
});
{ const p = alta({ nombre: SOFIA.nombre, telefono: '787-555-0130', consiente: true, motivo: SOFIA.extra.motivo, fe: SOFIA.extra.fe, nacimiento: SOFIA.extra.nac }); SOFIA.notas.forEach(([d, t]) => nota(p, dia(d), t)); }
const lunesD = -((new Date(`${HOY}T00:00Z`).getUTCDay() + 6) % 7);
for (const [n, d, hr, estado = 'programada', modalidad = 'presencial'] of CITAS) citas.push({ id: id(), paciente: pacientes.find((p) => p.nombre.startsWith(n)).id, inicio: `${dia(lunesD + d)}T${hr}:00`, fin: `${dia(lunesD + d)}T${hr}:50`, estado, modalidad });
const propuestas = FUENTES.propuestas.map((p) => ({ ...p, id: id(), estado: 'pendiente', busqueda: null }));

const mal = (m, c = 400) => { throw Object.assign(new Error(m), { c }); };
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
const datosP = (b) => { if (!b.nombre?.trim()) mal('Nombre es obligatorio.'); const o = {}; for (const k of [...CAMPOS, ...(usuario === PSI ? CLIN : [])]) o[k] = (b[k] ?? '').trim(); if (usuario === PSI) o.consiente = !!b.consiente; return o; };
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
    case 'GET pacientes/:id': { const p = buscaP(i); log('ver paciente'); const o = { ...p, notas: ordenN(p), diagnosticos: [...p.diagnosticos].reverse(), citas: citas.filter((c) => c.paciente === i).sort((a, z) => z.inicio.localeCompare(a.inicio)) }; if (usuario === REC) for (const x of [...CLIN, 'notas', 'diagnosticos', 'consiente']) delete o[x]; return o; }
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
    default: return mal('En esta demostración no se administran cuentas ni contraseñas.');
  }
}
/** Reemplaza a pedir() de la aplicación. */
const servidorDemo = async (metodo, ruta, cuerpo) => { const [r, q] = ruta.split('?'); return structuredClone(atender(metodo, r, cuerpo ?? {}, new URLSearchParams(q))); };
