import { createServer } from 'node:http';
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { pipeline } from 'node:stream';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashContrasena, verificarContrasena, nuevoToken, huella, nuevoId } from './cifrado.js';
import { entrenar, sugerir, analizarRiesgos, evaluar, MIN_CASOS } from './aprende/motor.js';
import { crearCerebro } from './aprende/cerebro.js';
import { raicesFrase } from './aprende/texto.js';
import { GUIA } from './aprende/guia.js';
import { Fallo, falla, texto, fecha, momento, sumarMin as sumar } from './validar.js';
import { rutasModulos } from './modulos.js';
import { rutasAlba } from './alba/nucleo.js';
import { crearEvidencia } from './alba/evidencia.js';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const MARCA = JSON.parse(readFileSync(join(RAIZ, 'marca.json'), 'utf8'));
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const ESTATICOS = { '/': 'index.html', '/app.js': 'app.js', '/estilos.css': 'estilos.css', '/logo.png': 'logo.png', '/icono.png': 'icono.png', '/iconos.js': 'iconos.js', '/alba.js': 'alba.js', '/cuentas.js': 'cuentas.js', '/voz.js': 'voz.js', '/hola.js': 'hola.js', '/oido.js': 'oido.js', '/manos.svg': 'manos.svg', '/mona-sans.woff2': 'mona-sans.woff2' };
const INACTIVIDAD = 20 * 60_000;
const DURACION = 12 * 3600_000;
const ESTADOS = ['programada', 'confirmada', 'asistio', 'no_asistio', 'cancelada'];

// Las citas se guardan en hora local de Puerto Rico (sin cambio de horario).
export const ahoraLocal = () => new Date().toLocaleString('sv-SE', { timeZone: 'America/Puerto_Rico' }).replace(' ', 'T').slice(0, 16);

const correo = (v) => {
  const c = texto(v, 'Correo', { obligatorio: true }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c)) falla(400, 'Correo no válido.');
  return c;
};
const contrasena = (v) => {
  if (typeof v !== 'string' || v.length < 12 || v.length > 200) falla(400, 'La contraseña debe tener al menos 12 caracteres.');
  return v;
};

export function crearApp(base, { codigoInstalacion = null, cookieSegura = false, detrasDeProxy = false, cerebro: opcionesCerebro, ia = { conectada: false }, evidencia = crearEvidencia(), oido = null } = {}) {
  const { uno, todos, ejecutar, cifrar, descifrar, transaccion, docs } = base;
  const registrar = (usuario, accion, objeto = null) =>
    ejecutar('INSERT INTO auditoria (momento, usuario, accion, objeto) VALUES (?,?,?,?)', new Date().toISOString(), usuario, accion, objeto);

  // ---------- aprendizaje (se recalcula solo cuando algo cambió) ----------
  let modelo = null; let casos = null; let evaluacion = null;
  const olvidarModelo = () => { modelo = casos = evaluacion = null; };
  function obtenerCasos() {
    if (casos) return casos;
    casos = todos('SELECT id FROM pacientes WHERE consiente = 1 ORDER BY creado').map(({ id }) => {
      const d = todos("SELECT * FROM diagnosticos WHERE paciente = ? AND estado <> 'retirado' ORDER BY creado", id)
        .map((x) => ({ estado: x.estado, creado: x.creado, ...descifrar(x.contenido, `dx:${x.id}`) }));
      const confirmados = d.filter((x) => x.estado === 'confirmado');
      // Solo aprende de lo escrito HASTA el diagnóstico: después la nota ya lo nombra.
      const limite = confirmados.at(-1)?.creado.slice(0, 10) ?? '';
      const t = confirmados.length
        ? todos('SELECT id, contenido FROM notas WHERE paciente = ? AND fecha <= ? ORDER BY fecha', id, limite).map((n) => descifrar(n.contenido, `nota:${n.id}`)).join('\n')
        : '';
      return { paciente: id, texto: t, diagnosticos: confirmados, descartados: d.filter((x) => x.estado === 'descartado') };
    });
    return casos;
  }
  const obtenerModelo = () => (modelo ??= entrenar(obtenerCasos()));

  const cerebro = crearCerebro(base, { ...opcionesCerebro, alCambiar: () => { extra = null; evaluacion = null; } });
  let extra = null;
  const obtenerExtra = () => (extra ??= cerebro.extra());

  // ---------- permisos ----------
  const esPsicologo = (u) => u.rol === 'psicologo' || falla(403, 'Solo el psicólogo tratante puede ver información clínica.');
  const esAdmin = (u) => u.admin || falla(403, 'Solo para administradores.');
  function paciente(u, id) {
    const p = uno('SELECT * FROM pacientes WHERE id = ?', id);
    // Mismo mensaje si no existe o es de otro: no revela quién es paciente.
    if (!p || (u.rol === 'psicologo' && p.psicologo !== u.id)) falla(404, 'Paciente no encontrado.');
    return p;
  }
  const psicologoValido = (id) => uno("SELECT id FROM usuarios WHERE id = ? AND rol = 'psicologo' AND activo = 1", id)?.id ?? falla(400, 'Seleccione un psicólogo activo.');
  const verPaciente = (p) => ({ id: p.id, psicologo: p.psicologo, archivado: !!p.archivado, creado: p.creado, ...descifrar(p.contacto, `contacto:${p.id}`) });
  const datosContacto = (c) => {
    const o = {
      nombre: texto(c.nombre, 'Nombre', { obligatorio: true, max: 120 }), telefono: texto(c.telefono, 'Teléfono', { max: 40 }),
      correo: c.correo ? correo(c.correo) : '', nacimiento: c.nacimiento ? fecha(c.nacimiento, 'Fecha de nacimiento') : '',
      encargado: texto(c.encargado, 'Encargado', { max: 200 }),
      emergencia: texto(c.emergencia, 'Contacto de emergencia', { max: 200 }),
    };
    if (o.nacimiento > ahoraLocal().slice(0, 10)) falla(400, 'La fecha de nacimiento está en el futuro.');
    return o;
  };
  const datosClinicos = (c) => ({
    motivo: texto(c.motivo, 'Motivo', { max: 4000 }), antecedentes: texto(c.antecedentes, 'Antecedentes', { max: 8000 }),
    medicamentos: texto(c.medicamentos, 'Medicamentos', { max: 4000 }), fe: texto(c.fe, 'Fe y comunidad', { max: 2000 }),
  });
  const verCita = (c) => {
    const p = uno('SELECT * FROM pacientes WHERE id = ?', c.paciente);
    const d = verPaciente(p);
    return { ...c, nombre: d.nombre, telefono: d.telefono };
  };
  function sinChoque(psicologo, inicio, fin, ignorar = '') {
    const c = uno("SELECT inicio FROM citas WHERE psicologo = ? AND estado <> 'cancelada' AND id <> ? AND inicio < ? AND fin > ?", psicologo, ignorar, fin, inicio);
    if (c) falla(409, `Choca con otra cita: ${c.inicio.slice(0, 10)} a las ${c.inicio.slice(11)}.`);
  }
  const duracion = (v) => { const n = Number(v ?? 50); return Number.isInteger(n) && n >= 10 && n <= 240 ? n : falla(400, 'Duración no válida.'); };
  const modalidad = (v = 'presencial') => (['presencial', 'virtual'].includes(v) ? v : falla(400, 'Modalidad no válida.'));

  // ---------- sesiones ----------
  const intentos = new Map();
  function limitar(llave) {
    const t = Date.now();
    if (intentos.size > 5000) for (const [k, v] of intentos) if (v.hasta < t) intentos.delete(k);
    const r = intentos.get(llave);
    if (r && r.hasta > t && r.n >= 8) falla(429, 'Demasiados intentos. Espere 15 minutos.');
    // Se cuenta antes de verificar para que intentos simultáneos no evadan el límite.
    intentos.set(llave, r && r.hasta > t ? { n: r.n + 1, hasta: r.hasta } : { n: 1, hasta: t + 15 * 60_000 });
  }
  const galleta = (v, edad) => `sesion=${v}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${edad}${cookieSegura ? '; Secure' : ''}`;
  function abrirSesion(res, id) {
    const t = nuevoToken();
    ejecutar('DELETE FROM sesiones WHERE uso < ? OR creada < ?', Date.now() - INACTIVIDAD, Date.now() - DURACION);
    ejecutar('INSERT INTO sesiones VALUES (?,?,?,?)', huella(t), id, Date.now(), Date.now());
    res.setHeader('Set-Cookie', galleta(t, DURACION / 1000));
  }
  function usuarioDe(req) {
    const t = /(?:^|;\s*)sesion=([\w-]+)/.exec(req.headers.cookie || '')?.[1];
    if (!t) return null;
    const s = uno('SELECT s.creada, s.uso, u.* FROM sesiones s JOIN usuarios u ON u.id = s.usuario WHERE s.huella = ? AND u.activo = 1', huella(t));
    if (!s || Date.now() - s.uso > INACTIVIDAD || Date.now() - s.creada > DURACION) return null;
    ejecutar('UPDATE sesiones SET uso = ? WHERE huella = ?', Date.now(), huella(t));
    return { id: s.id, nombre: s.nombre, correo: s.correo, rol: s.rol, admin: !!s.admin, sesion: huella(t) };
  }
  const yo = (u) => ({ id: u.id, nombre: u.nombre, correo: u.correo, rol: u.rol, admin: !!u.admin });
  const sinUsuarios = () => !uno('SELECT 1 AS x FROM usuarios LIMIT 1');
  async function crearUsuario({ correo: c, nombre, rol, admin, clave }) {
    const datos = [correo(c), texto(nombre, 'Nombre', { obligatorio: true, max: 120 }), ['psicologo', 'recepcion'].includes(rol) ? rol : falla(400, 'Rol no válido.')];
    const h = await hashContrasena(contrasena(clave));
    if (uno('SELECT 1 AS x FROM usuarios WHERE correo = ?', datos[0])) falla(409, 'Ya existe un usuario con ese correo.');
    const id = nuevoId();
    ejecutar('INSERT INTO usuarios (id, correo, nombre, rol, admin, contrasena, creado) VALUES (?,?,?,?,?,?,?)', id, ...datos, admin ? 1 : 0, h, new Date().toISOString());
    return id;
  }
  const HASH_FALSO = hashContrasena(nuevoToken());

  // ---------- lo que comparten los módulos y Alba ----------
  const notasDe = (id) => todos('SELECT id, fecha, contenido FROM notas WHERE paciente = ? ORDER BY fecha DESC, creado DESC', id).map((n) => ({ fecha: n.fecha, texto: descifrar(n.contenido, `nota:${n.id}`) }));
  const citasDe = (u, a, z) => todos(`SELECT * FROM citas WHERE inicio >= ? AND inicio < ?${u.rol === 'psicologo' ? ' AND psicologo = ?' : ''} ORDER BY inicio`, a, z, ...(u.rol === 'psicologo' ? [u.id] : []));
  const psicologos = () => todos("SELECT id, nombre FROM usuarios WHERE rol = 'psicologo' AND activo = 1 ORDER BY nombre");
  const ctx = {
    docs, registrar, transaccion, nuevoId, evidencia, psicologos, marca: MARCA, ahora: ahoraLocal,
    paciente: (u, id) => { const p = paciente(u, id); return { id: p.id, psicologo: p.psicologo, ia: !!p.ia }; },
    nombre: (id) => descifrar(uno('SELECT contacto FROM pacientes WHERE id = ?', id).contacto, `contacto:${id}`).nombre,
    pacientes: (u) => (u.rol === 'psicologo' ? todos('SELECT * FROM pacientes WHERE psicologo = ?', u.id) : todos('SELECT * FROM pacientes')).map((p) => ({ id: p.id, archivado: !!p.archivado, nombre: ctx.nombre(p.id), notas: uno('SELECT COUNT(*) AS n FROM notas WHERE paciente = ?', p.id).n })),
    citas: (u, a, z) => citasDe(u, a, z).map((c) => ({ ...c, nombre: ctx.nombre(c.paciente) })),
    cita: (u, id) => { const c = uno('SELECT * FROM citas WHERE id = ?', id) ?? falla(404, 'Cita no encontrada.'); paciente(u, c.paciente); return verCita(c); },
    riesgos: (id) => (uno('SELECT consiente FROM pacientes WHERE id = ?', id).consiente ? analizarRiesgos(notasDe(id).reverse()) : []),
    expediente(id) {
      const p = uno('SELECT * FROM pacientes WHERE id = ?', id); const c = descifrar(p.contacto, `contacto:${id}`);
      return {
        nombre: c.nombre, edad: c.nacimiento ? Math.floor((Date.now() - Date.parse(c.nacimiento)) / 31557600000) : null, ...descifrar(p.clinico, `clinico:${id}`), notas: notasDe(id), citas: todos('SELECT inicio, estado FROM citas WHERE paciente = ? ORDER BY inicio', id),
        diagnosticos: todos("SELECT * FROM diagnosticos WHERE paciente = ? AND estado <> 'retirado' ORDER BY creado", id).map((d) => ({ estado: d.estado, creado: d.creado, ...descifrar(d.contenido, `dx:${d.id}`) })),
      };
    },
    /** Usa una ruta de la aplicación en nombre de `u`, con sus permisos. */
    llamar(u, metodo, ruta, b = {}) {
      const url = new URL(`/api/${ruta}`, 'http://local');
      for (const r of rutas) { const m = r.metodo === metodo && !r.publica && r.re.exec(url.pathname); if (m) return r.fn({ u, b, url, id: m.groups?.id }); }
      return falla(404, 'No encontrado.');
    },
    /** Hace todos los pasos y los deshace: así una propuesta inválida se descubre antes de mostrarla. */
    ensayar(u, pasos) { const alto = new Error('ensayo'); try { transaccion(() => { for (const p of pasos) ctx.llamar(u, ...p); throw alto; }); } catch (e) { if (e !== alto) throw e; } finally { olvidarModelo(); } },
  };

  // ---------- rutas: [método, patrón, función, «pública» o «flujo»] ----------
  const rutas = [
    ...rutasModulos(ctx), ...rutasAlba(ctx, ia),
    ['GET', '/api/voz', () => ({ posible: !!oido, lista: !!oido?.lista() })],
    ['POST', '/api/voz', async () => { if (!oido) falla(503, 'Este servidor no tiene activado el motor de voz.'); await oido.preparar(); return { posible: true, lista: true }; }],
    ['GET', '/api/estado', ({ u }) => ({ marca: MARCA, instalar: sinUsuarios(), usuario: u && yo(u), ahora: ahoraLocal() }), true],
    ['POST', '/api/instalar', async ({ b, ip, res }) => {
      if (!sinUsuarios()) falla(409, 'El sistema ya está configurado.');
      limitar(`instalar:${ip}`);
      if (!codigoInstalacion || b.codigo !== codigoInstalacion) falla(403, 'Código de instalación incorrecto.');
      const h = await crearUsuario({ ...b, rol: 'psicologo', admin: true });
      if (uno('SELECT COUNT(*) AS n FROM usuarios').n > 1) { ejecutar('DELETE FROM usuarios WHERE id = ?', h); falla(409, 'El sistema ya está configurado.'); }
      abrirSesion(res, h); registrar(h, 'instalar');
      return {};
    }, true],
    ['POST', '/api/entrar', async ({ b, ip, res }) => {
      const c = texto(b.correo, 'Correo').toLowerCase();
      limitar(`ip:${ip}`); limitar(`cuenta:${c}`);
      const x = uno('SELECT * FROM usuarios WHERE correo = ? AND activo = 1', c);
      const bien = await verificarContrasena(String(b.clave ?? '').slice(0, 200), x?.contrasena ?? await HASH_FALSO);
      if (!x || !bien) { registrar(x?.id ?? null, 'entrada fallida'); falla(401, 'Correo o contraseña incorrectos.'); }
      intentos.delete(`ip:${ip}`); intentos.delete(`cuenta:${c}`);
      abrirSesion(res, x.id); registrar(x.id, 'entrar');
      return { usuario: yo(x) };
    }, true],
    ['POST', '/api/salir', ({ u, res }) => { ejecutar('DELETE FROM sesiones WHERE huella = ?', u.sesion); res.setHeader('Set-Cookie', galleta('', 0)); registrar(u.id, 'salir'); return {}; }],
    ['POST', '/api/contrasena', async ({ u, b }) => {
      limitar(`clave:${u.id}`);
      const x = uno('SELECT contrasena FROM usuarios WHERE id = ?', u.id);
      if (!await verificarContrasena(String(b.actual ?? '').slice(0, 200), x.contrasena)) falla(403, 'La contraseña actual no es correcta.');
      ejecutar('UPDATE usuarios SET contrasena = ? WHERE id = ?', await hashContrasena(contrasena(b.nueva)), u.id);
      ejecutar('DELETE FROM sesiones WHERE usuario = ? AND huella <> ?', u.id, u.sesion);
      registrar(u.id, 'cambiar contraseña');
      return {};
    }],

    ['GET', '/api/psicologos', psicologos],
    ['GET', '/api/pacientes', ({ u }) => {
      const f = u.rol === 'psicologo' ? todos('SELECT * FROM pacientes WHERE psicologo = ?', u.id) : todos('SELECT * FROM pacientes');
      registrar(u.id, 'ver lista de pacientes');
      const t = ahoraLocal();
      return f.map((p) => ({ ...verPaciente(p), ...(u.rol === 'psicologo' ? { ia: !!p.ia } : {}), proxima: uno("SELECT MIN(inicio) AS i FROM citas WHERE paciente = ? AND inicio >= ? AND estado IN ('programada','confirmada')", p.id, t).i }))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    }],
    ['POST', '/api/pacientes', ({ u, b }) => {
      const id = nuevoId(); const psi = u.rol === 'psicologo' ? u.id : psicologoValido(b.psicologo);
      const contacto = cifrar(datosContacto(b), `contacto:${id}`);
      const clinico = cifrar(datosClinicos(u.rol === 'psicologo' ? b : {}), `clinico:${id}`);
      ejecutar('INSERT INTO pacientes (id, psicologo, contacto, clinico, consiente, ia, creado) VALUES (?,?,?,?,?,?,?)', id, psi, contacto, clinico, u.rol === 'psicologo' && b.consiente === true ? 1 : 0, u.rol === 'psicologo' && b.ia === true ? 1 : 0, new Date().toISOString());
      if (u.rol === 'psicologo' && b.ia === true) registrar(u.id, 'consentimiento de Alba: sí', id);
      registrar(u.id, 'crear paciente', id);
      return { id };
    }],
    ['GET', '/api/pacientes/:id', ({ u, id }) => {
      const p = paciente(u, id);
      registrar(u.id, 'ver paciente', id);
      const r = verPaciente(p);
      r.citas = todos('SELECT * FROM citas WHERE paciente = ? ORDER BY inicio DESC', id);
      if (u.rol !== 'psicologo') return r;
      Object.assign(r, descifrar(p.clinico, `clinico:${id}`), { consiente: !!p.consiente, ia: !!p.ia });
      r.notas = todos('SELECT n.id, n.fecha, n.contenido, n.creado, n.editado, u.nombre AS autor FROM notas n JOIN usuarios u ON u.id = n.autor WHERE paciente = ? ORDER BY fecha DESC, n.creado DESC', id)
        .map((n) => ({ ...n, contenido: descifrar(n.contenido, `nota:${n.id}`) }));
      r.diagnosticos = todos('SELECT * FROM diagnosticos WHERE paciente = ? ORDER BY creado DESC', id)
        .map((d) => ({ id: d.id, estado: d.estado, sugerido: !!d.sugerido, creado: d.creado, ...descifrar(d.contenido, `dx:${d.id}`) }));
      return r;
    }],
    ['PUT', '/api/pacientes/:id', ({ u, b, id }) => {
      const p = paciente(u, id);
      ejecutar('UPDATE pacientes SET contacto = ?, archivado = ? WHERE id = ?', cifrar(datosContacto(b), `contacto:${id}`), b.archivado === true ? 1 : 0, id);
      if (u.rol === 'psicologo') {
        ejecutar('UPDATE pacientes SET clinico = ?, consiente = ?, ia = ? WHERE id = ?', cifrar(datosClinicos(b), `clinico:${id}`), b.consiente === true ? 1 : 0, b.ia === true ? 1 : 0, id);
        if (!!p.ia !== (b.ia === true)) registrar(u.id, `consentimiento de Alba: ${b.ia ? 'sí' : 'no'}`, id);
        if (!!p.consiente !== (b.consiente === true)) { olvidarModelo(); registrar(u.id, b.consiente ? 'consentimiento de análisis: sí' : 'consentimiento de análisis: no', id); }
      }
      registrar(u.id, 'editar paciente', id);
      return {};
    }],

    ['POST', '/api/pacientes/:id/notas', ({ u, b, id }) => {
      esPsicologo(u); paciente(u, id);
      const f = fecha(b.fecha, 'Fecha'); const t = texto(b.contenido, 'La nota', { obligatorio: true, max: 50_000 });
      if (f > ahoraLocal().slice(0, 10)) falla(400, 'La fecha de la nota está en el futuro.');
      const n = nuevoId();
      ejecutar('INSERT INTO notas (id, paciente, autor, fecha, contenido, creado) VALUES (?,?,?,?,?,?)', n, id, u.id, f, cifrar(t, `nota:${n}`), new Date().toISOString());
      olvidarModelo(); registrar(u.id, 'crear nota', n);
      return { id: n };
    }],
    ['PUT', '/api/notas/:id', ({ u, b, id }) => {
      esPsicologo(u);
      const n = uno('SELECT * FROM notas WHERE id = ?', id) ?? falla(404, 'Nota no encontrada.');
      paciente(u, n.paciente);
      const f = fecha(b.fecha, 'Fecha'); const t = texto(b.contenido, 'La nota', { obligatorio: true, max: 50_000 });
      if (f > ahoraLocal().slice(0, 10)) falla(400, 'La fecha de la nota está en el futuro.');
      const hoy = new Date().toISOString();
      transaccion(() => { // la versión anterior siempre se conserva
        ejecutar('INSERT INTO notas_versiones VALUES (?,?,?,?,?)', id, n.fecha, n.contenido, u.id, hoy);
        ejecutar('UPDATE notas SET fecha = ?, contenido = ?, editado = ? WHERE id = ?', f, cifrar(t, `nota:${id}`), hoy, id);
        registrar(u.id, 'editar nota', id);
      });
      olvidarModelo();
      return {};
    }],
    ['GET', '/api/notas/:id/versiones', ({ u, id }) => {
      esPsicologo(u);
      const n = uno('SELECT * FROM notas WHERE id = ?', id) ?? falla(404, 'Nota no encontrada.');
      paciente(u, n.paciente); registrar(u.id, 'ver versiones de nota', id);
      return todos('SELECT fecha, contenido, reemplazada FROM notas_versiones WHERE nota = ? ORDER BY reemplazada DESC', id).map((v) => ({ ...v, contenido: descifrar(v.contenido, `nota:${id}`) }));
    }],

    ['GET', '/api/pacientes/:id/analisis', ({ u, id }) => {
      esPsicologo(u);
      const p = paciente(u, id);
      const notas = todos('SELECT id, fecha, contenido FROM notas WHERE paciente = ? ORDER BY fecha, creado', id).map((n) => ({ fecha: n.fecha, texto: descifrar(n.contenido, `nota:${n.id}`) }));
      if (!p.consiente) return { consiente: false, riesgos: [], sugerencias: [] };
      registrar(u.id, 'analizar notas', id);
      const ya = todos("SELECT id, contenido FROM diagnosticos WHERE paciente = ? AND estado <> 'retirado'", id).map((d) => descifrar(d.contenido, `dx:${d.id}`).codigo);
      return { consiente: true, notas: notas.length, riesgos: analizarRiesgos(notas), sugerencias: sugerir(notas, obtenerModelo(), { excluir: ya, extra: obtenerExtra() }).map((s) => ({ ...s, fuentes: cerebro.fuentes(s.codigo) })) };
    }],
    ['POST', '/api/pacientes/:id/diagnosticos', ({ u, b, id }) => {
      esPsicologo(u); paciente(u, id);
      const estado = ['confirmado', 'descartado'].includes(b.estado) ? b.estado : falla(400, 'Estado no válido.');
      const dato = { codigo: texto(b.codigo, 'Código', { obligatorio: true, max: 12 }).toUpperCase(), nombre: texto(b.nombre, 'Diagnóstico', { obligatorio: true, max: 200 }), comentario: texto(b.comentario, 'Comentario', { max: 4000 }) };
      const d = nuevoId();
      transaccion(() => {
        for (const x of todos("SELECT id, contenido FROM diagnosticos WHERE paciente = ? AND estado <> 'retirado'", id))
          if (descifrar(x.contenido, `dx:${x.id}`).codigo === dato.codigo) ejecutar("UPDATE diagnosticos SET estado = 'retirado' WHERE id = ?", x.id);
        ejecutar('INSERT INTO diagnosticos VALUES (?,?,?,?,?,?,?)', d, id, u.id, estado, b.sugerido === true ? 1 : 0, cifrar(dato, `dx:${d}`), ahoraLocal());
        registrar(u.id, `diagnóstico ${estado}`, d);
      });
      olvidarModelo();
      return { id: d };
    }],
    ['POST', '/api/diagnosticos/:id/retirar', ({ u, id }) => {
      esPsicologo(u);
      const d = uno('SELECT * FROM diagnosticos WHERE id = ?', id) ?? falla(404, 'Diagnóstico no encontrado.');
      paciente(u, d.paciente);
      ejecutar("UPDATE diagnosticos SET estado = 'retirado' WHERE id = ?", id);
      olvidarModelo(); registrar(u.id, 'retirar diagnóstico', id);
      return {};
    }],
    ['GET', '/api/aprendizaje', ({ u }) => {
      esPsicologo(u);
      const m = obtenerModelo();
      evaluacion ??= evaluar(obtenerCasos(), 80, obtenerExtra());
      const cuenta = new Map(GUIA.map((g) => [g.codigo, { codigo: g.codigo, nombre: g.nombre, casos: 0 }]));
      for (const c of obtenerCasos()) for (const d of c.diagnosticos) {
        if (!cuenta.has(d.codigo)) cuenta.set(d.codigo, { codigo: d.codigo, nombre: d.nombre, casos: 0 });
        cuenta.get(d.codigo).casos++;
      }
      const activos = new Set(m.perfiles.map((p) => p.codigo));
      return { casos: m.total, minimo: MIN_CASOS, evaluacion, diagnosticos: [...cuenta.values()].map((d) => ({ ...d, activo: activos.has(d.codigo) })).sort((a, b) => b.casos - a.casos) };
    }],
    ['GET', '/api/cerebro', ({ u }) => { esPsicologo(u); return cerebro.resumen(); }],
    ['POST', '/api/cerebro/leer', ({ u }) => {
      esPsicologo(u);
      if (!cerebro.leyendo()) { registrar(u.id, 'leer fuentes oficiales'); cerebro.leer().catch((e) => console.error('Cerebro:', e.message)); }
      return {};
    }],
    ['POST', '/api/propuestas/:id', ({ u, b, id }) => {
      esPsicologo(u);
      if (typeof b.aprobar !== 'boolean') falla(400, 'Falta la decisión.');
      const busqueda = texto(b.busqueda, 'La frase', { max: 110 });
      if (busqueda && !raicesFrase(busqueda)) falla(400, 'Use entre una y seis palabras descriptivas; una sola debe tener al menos 6 letras.');
      if (!cerebro.decidir(id, b.aprobar, u.id, busqueda || null)) falla(404, 'Señal no encontrada o ya decidida.');
      registrar(u.id, b.aprobar ? 'aprobar señal' : 'rechazar señal', id);
      return {};
    }],
    ['GET', '/api/catalogo', () => GUIA.map(({ codigo, nombre }) => ({ codigo, nombre }))],

    ['GET', '/api/citas', ({ u, url }) => {
      const a = fecha(url.searchParams.get('desde'), 'Desde'); const z = fecha(url.searchParams.get('hasta'), 'Hasta');
      return citasDe(u, a, z).map(verCita);
    }],
    ['POST', '/api/citas', ({ u, b }) => {
      const p = paciente(u, texto(b.paciente, 'Paciente', { obligatorio: true }));
      const ini = momento(b.inicio); const dur = duracion(b.duracion); const mod = modalidad(b.modalidad);
      const veces = Number(b.repetir ?? 1);
      if (!Number.isInteger(veces) || veces < 1 || veces > 26) falla(400, 'Repeticiones no válidas.');
      const cada = [7, 14].includes(Number(b.cada)) ? Number(b.cada) : 7;
      transaccion(() => {
        for (let i = 0; i < veces; i++) {
          const a = sumar(ini, i * cada * 1440); const z = sumar(a, dur);
          sinChoque(p.psicologo, a, z);
          const id = nuevoId();
          ejecutar("INSERT INTO citas VALUES (?,?,?,?,?,?,'programada',?)", id, p.id, p.psicologo, a, z, mod, new Date().toISOString());
          registrar(u.id, 'crear cita', id);
        }
      });
      return { creadas: veces };
    }],
    ['PUT', '/api/citas/:id', ({ u, b, id }) => {
      const c = uno('SELECT * FROM citas WHERE id = ?', id) ?? falla(404, 'Cita no encontrada.');
      paciente(u, c.paciente);
      const a = b.inicio ? momento(b.inicio) : c.inicio;
      const z = sumar(a, b.duracion ? duracion(b.duracion) : (Date.parse(`${c.fin}Z`) - Date.parse(`${c.inicio}Z`)) / 60_000);
      const e = b.estado === undefined ? c.estado : ESTADOS.includes(b.estado) ? b.estado : falla(400, 'Estado no válido.');
      if (e !== 'cancelada') sinChoque(c.psicologo, a, z, id);
      ejecutar('UPDATE citas SET inicio = ?, fin = ?, estado = ?, modalidad = ? WHERE id = ?', a, z, e, b.modalidad ? modalidad(b.modalidad) : c.modalidad, id);
      registrar(u.id, `cita: ${e}`, id);
      return {};
    }],

    ['GET', '/api/usuarios', ({ u }) => { esAdmin(u); return todos('SELECT id, correo, nombre, rol, admin, activo FROM usuarios ORDER BY nombre'); }],
    ['POST', '/api/usuarios', async ({ u, b }) => { esAdmin(u); const id = await crearUsuario({ ...b, admin: b.admin === true }); registrar(u.id, 'crear usuario', id); return { id }; }],
    ['PUT', '/api/usuarios/:id', async ({ u, b, id }) => {
      esAdmin(u);
      if (!uno('SELECT 1 AS x FROM usuarios WHERE id = ?', id)) falla(404, 'Usuario no encontrado.');
      if (id === u.id) falla(400, 'No puede modificar su propia cuenta aquí.');
      if (b.clave !== undefined) ejecutar('UPDATE usuarios SET contrasena = ? WHERE id = ?', await hashContrasena(contrasena(b.clave)), id);
      if (typeof b.activo === 'boolean') ejecutar('UPDATE usuarios SET activo = ? WHERE id = ?', b.activo ? 1 : 0, id);
      ejecutar('DELETE FROM sesiones WHERE usuario = ?', id);
      registrar(u.id, 'modificar usuario', id);
      return {};
    }],
    ['GET', '/api/auditoria', ({ u }) => { esAdmin(u); return todos('SELECT a.momento, a.accion, a.objeto, u.nombre FROM auditoria a LEFT JOIN usuarios u ON u.id = a.usuario ORDER BY n DESC LIMIT 200'); }],
  ].map(([metodo, patron, fn, extra]) => ({ metodo, fn, publica: extra === true, flujo: extra === 'flujo', re: new RegExp(`^${patron.replace(':id', '(?<id>[a-f0-9]{24})')}$`) }));

  async function cuerpo(req) {
    // Exigir JSON impide que un formulario de otro sitio actúe con la sesión abierta.
    if (!/^application\/json\b/.test(req.headers['content-type'] || '')) falla(415, 'Se esperaba JSON.');
    const partes = []; let n = 0;
    for await (const p of req) { n += p.length; if (n > 300_000) falla(413, 'Contenido demasiado grande.'); partes.push(p); }
    let b; try { b = JSON.parse(Buffer.concat(partes).toString('utf8') || '{}'); } catch { falla(400, 'JSON no válido.'); }
    return b && typeof b === 'object' && !Array.isArray(b) ? b : falla(400, 'JSON no válido.');
  }

  /** Respuesta por líneas JSON, para ver a Alba escribir. Si la persona se va o detiene, se corta la consulta. */
  async function enFlujo(r, d, res, enviar) {
    const c = new AbortController(); res.on('close', () => c.abort());
    const emitir = (x) => { if (res.destroyed) return; if (!res.headersSent) res.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'X-Accel-Buffering': 'no' }); res.write(`${JSON.stringify(x)}\n`); };
    try { await r.fn({ ...d, emitir, senal: c.signal }); res.end(); } catch (e) {
      if (!(e instanceof Fallo)) console.error('Error interno:', e.stack);
      if (res.destroyed) return; const error = e instanceof Fallo ? e.message : 'Error interno. Intente de nuevo.';
      if (!res.headersSent) return enviar(e.codigo ?? 500, { error }); emitir({ t: 'error', d: error }); res.end();
    }
  }

  const servidor = createServer(async (req, res) => {
    const cab = {
      'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store',
      'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; font-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
      ...(cookieSegura ? { 'Strict-Transport-Security': 'max-age=31536000' } : {}),
    };
    for (const [k, v] of Object.entries(cab)) res.setHeader(k, v);
    const enviar = (codigo, dato) => { res.writeHead(codigo, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(dato)); };
    try {
      const url = new URL(req.url, 'http://local');
      if (!url.pathname.startsWith('/api/')) {
        const v = req.method === 'GET' && oido?.archivos[url.pathname];
        if (v && existsSync(v[0])) {
          // El motor compila código (lo exige su WebAssembly), aislado en su propio hilo: sin acceso a la página y sin red externa.
          res.writeHead(200, { 'Content-Type': v[1], 'Content-Length': statSync(v[0]).size, 'Content-Security-Policy': "default-src 'none'; script-src 'self' 'unsafe-eval'; connect-src 'self'" });
          return pipeline(createReadStream(v[0]), res, () => {});
        }
        const f = ESTATICOS[url.pathname];
        const ruta = f && join(RAIZ, 'public', f);
        if (req.method !== 'GET' || !f || !existsSync(ruta)) { res.writeHead(404); return res.end('No encontrado'); }
        res.writeHead(200, { 'Content-Type': TIPOS[extname(f)] });
        return res.end(readFileSync(ruta));
      }
      for (const r of rutas) {
        const m = r.metodo === req.method && r.re.exec(url.pathname);
        if (!m) continue;
        const u = usuarioDe(req);
        if (!u && !r.publica) falla(401, 'Su sesión terminó. Entre de nuevo.');
        const b = req.method === 'GET' ? {} : await cuerpo(req);
        // Solo se confía en X-Forwarded-For (último valor) si hay un proxy propio delante.
        const ip = (detrasDeProxy && req.headers['x-forwarded-for']?.split(',').at(-1).trim()) || req.socket.remoteAddress;
        if (r.flujo) return await enFlujo(r, { u, b, id: m.groups?.id }, res, enviar);
        return enviar(200, await r.fn({ u, b, url, res, ip, id: m.groups?.id }));
      }
      falla(404, 'No encontrado.');
    } catch (e) {
      if (e instanceof Fallo) return enviar(e.codigo, { error: e.message });
      console.error('Error interno:', e.stack);
      if (!res.headersSent) enviar(500, { error: 'Error interno. Intente de nuevo.' });
    }
  });
  servidor.cerebro = cerebro;
  return servidor;
}
