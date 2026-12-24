// La API completa, escrita sobre Request y Response. La usan `node.js` y `worker.js`.
// db: { uno(sql, ...v), todos(sql, ...v), corre(sql, ...v) -> filas cambiadas, lote([[sql, ...v]]) }
import '../app/cerebro.js';
import { Fallo, falla, ID, nuevoDoc, edita, visible, resumen, valida } from './reglas.js';

const DIA = 864e5, SESION = 30 * DIA, ROLES = ['dueno', 'oficina', 'capataz'], enc = new TextEncoder();
const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join(''), azar = n => hex(crypto.getRandomValues(new Uint8Array(n))), huella = async t => hex(await crypto.subtle.digest('SHA-256', enc.encode(t)));
// PBKDF2 en rondas de 100,000 porque Cloudflare no admite más por llamada.
async function deriva(clave, sal, rondas) { let b = enc.encode(clave.normalize('NFKC')); const s = enc.encode(sal); for (let i = 0; i < rondas; i++) { const k = await crypto.subtle.importKey('raw', b, 'PBKDF2', false, ['deriveBits']); b = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: s, iterations: 100000 }, k, 256)); } return hex(b); }
const cifra = async (clave, rondas) => { const sal = azar(16); return `${rondas}$${sal}$${await deriva(clave, sal, rondas)}`; };
const comprueba = async (clave, guardada) => { const [r, sal, h] = guardada.split('$'), q = await deriva(clave, sal, +r); let d = 0; for (let i = 0; i < h.length; i++) d |= h.charCodeAt(i) ^ q.charCodeAt(i); return d === 0; };

const texto = (v, n, max = 140) => { const t = typeof v === 'string' ? v.trim() : ''; if (!t) falla(400, `Falta: ${n}.`); if (t.length > max) falla(400, `${n}: es muy largo.`); return t; };
const clave = v => { if (typeof v !== 'string' || v.length < 10) falla(400, 'La contraseña necesita al menos 10 caracteres.'); if (v.length > 200) falla(400, 'La contraseña es muy larga.'); return v; };
export const ident = v => { const t = String(v ?? '').trim().toLowerCase(); if (t.includes('@')) { if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t) || t.length > 140) falla(400, 'Revisa el correo.'); return t; } let n = t.replace(/\D/g, ''); if (n.length === 11 && n[0] === '1') n = n.slice(1); if (n.length < 10 || n.length > 15) falla(400, 'Escribe tu correo o tu teléfono completo.'); return n; };

export function crearApi({ db, codigo = '', rondas = 6, ahora = Date.now, maxFotos = 400e6, ia = null, consultasDia = 40 }) {
  const falsa = cifra(azar(8), rondas); falsa.catch(() => { });
  const json = (o, estado = 200, cab = {}) => new Response(JSON.stringify(o), { status: estado, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...cab } });
  const galleta = (url, seguro, t, seg) => `sesion=${t}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${seg}${seguro || url.protocol === 'https:' ? '; Secure' : ''}`;
  const anota = (e, quien, t) => [['INSERT INTO actividad (empresa, quien, t, texto) VALUES (?, ?, ?, ?)', e, quien, ahora(), t.slice(0, 300)], ['UPDATE empresas SET rev = rev + 1 WHERE id = ?', e]];
  const freno = async (k, max, min) => { const t = ahora(); await db.corre('DELETE FROM intentos WHERE t < ?', t - DIA); const r = await db.uno('SELECT COUNT(*) AS n FROM intentos WHERE clave = ? AND t > ?', k, t - min * 6e4); if (r.n >= max) falla(429, 'Demasiados intentos. Espera unos minutos.'); await db.corre('INSERT INTO intentos (clave, t) VALUES (?, ?)', k, t); };
  const sesion = async uid => { const t = azar(32); await db.corre('DELETE FROM sesiones WHERE vence < ?', ahora()); await db.corre('INSERT INTO sesiones (h, usuario, vence) VALUES (?, ?, ?)', await huella(t), uid, ahora() + SESION); return t; };
  const fila = u => ({ id: u.id, empresa: u.empresa, n: u.n, ident: u.ident, rol: u.rol, obras: JSON.parse(u.obras), activo: !!u.activo }), yo = u => ({ id: u.id, n: u.n, ident: u.ident, rol: u.rol });
  const token = req => (/(?:^|;\s*)sesion=([0-9a-f]{64})/.exec(req.headers.get('cookie') || '') || [])[1];
  async function quien(req) { const t = token(req); if (!t) return null; const h = await huella(t), u = await db.uno('SELECT u.*, s.vence FROM sesiones s JOIN usuarios u ON u.id = s.usuario WHERE s.h = ? AND s.vence > ? AND u.activo = 1', h, ahora()); if (!u) return null; if (u.vence < ahora() + SESION - DIA) await db.corre('UPDATE sesiones SET vence = ? WHERE h = ?', ahora() + SESION, h); return { ...fila(u), h }; }
  const cuerpo = async (req, max = 1.5e6) => { if (+req.headers.get('content-length') > max) falla(413, 'Eso pesa demasiado.'); if (!(req.headers.get('content-type') || '').startsWith('application/json')) falla(415, 'Formato incorrecto.'); const t = await req.text(); if (t.length > max) falla(413, 'Eso pesa demasiado.'); try { const o = JSON.parse(t); if (o && typeof o === 'object') return o; } catch { } return falla(400, 'No se entendió la petición.'); };
  const doc = async (e, id) => { const r = await db.uno('SELECT * FROM docs WHERE empresa = ? AND id = ?', e, id); return r && { ...r, d: { ...JSON.parse(r.json), id: r.id } }; };
  const guardaJson = d => { const { id, ...o } = d, t = JSON.stringify(o); if (t.length > 1.7e6) falla(413, 'Esta obra llegó al máximo de datos.'); return t; };
  const libre = async i => { if (await db.uno('SELECT 1 AS x FROM usuarios WHERE ident = ?', i)) falla(409, 'Ese correo o teléfono ya tiene una cuenta.'); };
  const obrasDe = async (e, l) => { if (!Array.isArray(l) || l.length > 500) falla(400, 'Escoge las obras.'); const h = new Set((await db.todos("SELECT id FROM docs WHERE empresa = ? AND k = 'obra'", e)).map(r => r.id)); return [...new Set(l)].filter(i => h.has(i)); };
  const enlace = async (e, tipo, usuario, datos, dias) => { const t = azar(24); await db.corre('INSERT INTO enlaces (h, empresa, tipo, usuario, datos, vence) VALUES (?, ?, ?, ?, ?, ?)', await huella(t), e, tipo, usuario, JSON.stringify(datos), ahora() + dias * DIA); return t; };
  const buscaEnlace = async t => { const l = typeof t === 'string' && /^[0-9a-f]{48}$/.test(t) && await db.uno('SELECT * FROM enlaces WHERE h = ? AND usado = 0 AND vence > ?', await huella(t), ahora()); if (!l) falla(410, 'Este enlace ya se usó o venció. Pide uno nuevo.'); return l; };
  const soloDueno = u => { if (u.rol !== 'dueno') falla(403, 'Solo el dueño puede manejar los usuarios.'); };
  const otroDueno = async (e, id) => { const r = await db.uno("SELECT COUNT(*) AS n FROM usuarios WHERE empresa = ? AND rol = 'dueno' AND activo = 1 AND id <> ?", e, id); if (!r.n) falla(400, 'La empresa necesita al menos un dueño activo.'); };

  const LISTA = { obra: 'obras', cot: 'cots', caso: 'casos', sab: 'sab' };
  // --- Cerebro: solo recibe datos de la empresa de quien pregunta ---
  const memoria = async u => { const r = await db.todos("SELECT id, k, json FROM docs WHERE empresa = ? AND borrado = 0 AND k IN ('caso', 'sab')", u.empresa), l = k => r.filter(x => x.k === k).map(x => visible(k, { ...JSON.parse(x.json), id: x.id }, u)).filter(Boolean); return { casos: l('caso'), saber: l('sab') }; };
  const b64 = b => { let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };
  const conIA = async (u, peso = 1) => { if (!ia) falla(503, 'La inteligencia artificial no está activada en este servidor.'); for (let i = 0; i < peso; i++) await freno('ia:' + u.empresa, consultasDia * 6, 1440); };
  const obraDe = async (u, id) => { if (!id) { if (u.rol === 'capataz') falla(400, 'Escoge la obra.'); return ''; } if (u.rol === 'capataz' && !u.obras.includes(id)) falla(403, 'Esa obra no es tuya.'); const o = await doc(u.empresa, String(id)); if (!o || o.k !== 'obra' || o.borrado) falla(404, 'Esa obra ya no existe.'); return o.d.n; };

  const PUB = {
    async 'POST registro'({ req, url, ip, seguro }) {
      const b = await cuerpo(req); await freno('reg:' + ip, 10, 60); if (!codigo) falla(403, 'El registro de empresas está cerrado.'); if (await huella(String(b.codigo ?? '').trim()) !== await huella(codigo)) falla(403, 'El código de registro no es correcto.');
      const e = azar(8), u = azar(8), n = texto(b.n, 'tu nombre'), emp = texto(b.empresa, 'nombre de la empresa'), i = ident(b.ident), c = clave(b.clave); await libre(i); const h = await cifra(c, rondas);
      await db.lote([['INSERT INTO empresas (id, creada) VALUES (?, ?)', e, ahora()], ["INSERT INTO usuarios (id, empresa, n, ident, clave, rol, creado) VALUES (?, ?, ?, ?, ?, 'dueno', ?)", u, e, n, i, h, ahora()], ["INSERT INTO docs (empresa, id, k, json) VALUES (?, 'empresa', 'emp', ?)", e, JSON.stringify({ n: emp, tel: '', email: i.includes('@') ? i : '', reg: '', carga: 0, gente: [], papeles: [] })], ...anota(e, n, 'creó la empresa')]);
      return json({ yo: { id: u, n, ident: i, rol: 'dueno' } }, 201, { 'set-cookie': galleta(url, seguro, await sesion(u), SESION / 1000) });
    },
    async 'POST entrar'({ req, url, ip, seguro }) {
      const b = await cuerpo(req), i = ident(b.ident); await freno('ip:' + ip, 60, 15); await freno('id:' + i, 10, 15); const u = await db.uno('SELECT * FROM usuarios WHERE ident = ?', i), bien = await comprueba(String(b.clave ?? '').slice(0, 200), u ? u.clave : await falsa);
      if (!u || !bien || !u.activo) falla(401, 'Los datos no coinciden.'); await db.corre('DELETE FROM intentos WHERE clave = ?', 'id:' + i); return json({ yo: yo(u) }, 200, { 'set-cookie': galleta(url, seguro, await sesion(u.id), SESION / 1000) });
    },
    async 'POST enlace'({ req, ip }) { const b = await cuerpo(req); await freno('enl:' + ip, 60, 15); const l = await buscaEnlace(b.t), e = await doc(l.empresa, 'empresa'), d = JSON.parse(l.datos), u = l.usuario && await db.uno('SELECT n, ident FROM usuarios WHERE id = ?', l.usuario); return json({ tipo: l.tipo, empresa: e.d.n, n: u ? u.n : d.n, ident: u ? u.ident : '', rol: d.rol }); },
    async 'POST aceptar'({ req, url, ip, seguro }) {
      const b = await cuerpo(req); await freno('enl:' + ip, 60, 15); const l = await buscaEnlace(b.t), c = clave(b.clave), d = JSON.parse(l.datos); let i = null; if (l.tipo === 'invita') { i = ident(b.ident); await libre(i); } const h = await cifra(c, rondas);
      if (await db.corre('UPDATE enlaces SET usado = 1 WHERE h = ? AND usado = 0', l.h) !== 1) falla(410, 'Este enlace ya se usó.'); let id = l.usuario;
      if (l.tipo === 'invita') { id = azar(8); await db.lote([['INSERT INTO usuarios (id, empresa, n, ident, clave, rol, obras, creado) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', id, l.empresa, d.n, i, h, d.rol, JSON.stringify(d.obras || []), ahora()], ...anota(l.empresa, d.n, 'aceptó la invitación')]); }
      else await db.lote([['UPDATE usuarios SET clave = ? WHERE id = ?', h, id], ['DELETE FROM sesiones WHERE usuario = ?', id]]);
      const u = await db.uno('SELECT * FROM usuarios WHERE id = ?', id); if (!u.activo) falla(403, 'Esta cuenta está desactivada.'); return json({ yo: yo(u) }, 200, { 'set-cookie': galleta(url, seguro, await sesion(id), SESION / 1000) });
    },
    async 'POST salir'({ req, url, seguro }) { const t = token(req); if (t) await db.corre('DELETE FROM sesiones WHERE h = ?', await huella(t)); return json({}, 200, { 'set-cookie': galleta(url, seguro, '', 0) }); },
  };
  const PRI = {
    async 'GET datos'({ url, u }) {
      const { rev } = await db.uno('SELECT rev FROM empresas WHERE id = ?', u.empresa); if (url.searchParams.get('rev') === `${rev}.${u.rol}`) return json({ igual: true });
      const D = { obras: [], cots: [], casos: [], sab: [], emp: null }; for (const r of await db.todos('SELECT id, k, json FROM docs WHERE empresa = ? AND borrado = 0', u.empresa)) { const d = visible(r.k, { ...JSON.parse(r.json), id: r.id }, u); if (!d) continue; if (r.k === 'emp') D.emp = d; else D[LISTA[r.k]].push(d); }
      return json({ ia: !!ia, rev: `${rev}.${u.rol}`, yo: yo(u), D });
    },
    async 'POST cambios'({ req, u }) {
      const b = await cuerpo(req); if (!['obra', 'cot', 'emp', 'caso', 'sab'].includes(b.k) || typeof b.id !== 'string' || !(ID.test(b.id)) || (b.k === 'emp') !== (b.id === 'empresa')) falla(400, 'No se entendió la petición.'); const cap = u.rol === 'capataz', puede = !cap || (b.op === 'edita' && ((b.k === 'obra' && u.obras.includes(b.id)) || b.k === 'caso')); if (!puede) falla(403, 'Tu acceso no permite ese cambio.');
      if (b.op === 'crea') { if (b.k === 'emp' || b.k === 'caso') falla(400, 'No se entendió la petición.'); const d = nuevoDoc(b.k, b.doc, u); if (b.k === 'sab') { valida(d.est, u); d.val = d.est === 'validado' ? u.n : ''; d.fval = d.val ? new Date(ahora()).toISOString().slice(0, 10) : ''; } if (await db.corre('INSERT INTO docs (empresa, id, k, json) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING', u.empresa, b.id, b.k, guardaJson(d))) await db.lote(anota(u.empresa, u.n, `creó ${d.n || d.t}`)); return json({}); }
      for (let i = 0; i < 6; i++) {
        const r = await doc(u.empresa, b.id); if (!r || r.k !== b.k) falla(404, 'Eso ya no existe.');
        if (b.op === 'borra' || b.op === 'repone') { if (b.k === 'emp') falla(400, 'No se entendió la petición.'); if (await db.corre('UPDATE docs SET borrado = ?, ver = ver + 1 WHERE empresa = ? AND id = ? AND borrado = ?', b.op === 'borra' ? 1 : 0, u.empresa, b.id, b.op === 'borra' ? 0 : 1)) await db.lote(anota(u.empresa, u.n, `${b.op === 'borra' ? 'borró' : 'recuperó'} ${r.d.n || r.d.t || 'una consulta'}`)); return json({}); }
        if (b.op !== 'edita') falla(400, 'No se entendió la petición.'); if (cap && b.k === 'caso' && !u.obras.includes(r.d.obra)) falla(403, 'Esa obra no es tuya.'); if (r.borrado) falla(404, 'Otra persona lo borró.');
        const emp = cap ? (await doc(u.empresa, 'empresa')).d : null, [d, p] = edita(b.k, r.d, b.p, u, emp);
        const fs = Object.values(p.l && p.l.diario || {}).length ? d.diario.flatMap(x => x.fotos) : []; if (fs.length && b.p.l.diario) { const mias = new Set((await db.todos('SELECT id FROM fotos WHERE empresa = ? AND obra = ?', u.empresa, b.id)).map(x => x.id)); if (!fs.every(f => mias.has(f))) falla(400, 'Una foto no es de esta obra.'); }
        if (await db.corre('UPDATE docs SET json = ?, ver = ver + 1 WHERE empresa = ? AND id = ? AND ver = ? AND borrado = 0', guardaJson(d), u.empresa, b.id, r.ver)) { await db.lote(anota(u.empresa, u.n, `${resumen(p) || 'revisó'} en ${d.n || d.t || (b.k === 'caso' ? 'una consulta' : 'la empresa')}`)); return json({}); }
      } return falla(503, 'Hay muchos cambios a la vez. Prueba de nuevo.');
    },
    async 'POST fotos'({ req, url, u }) {
      const obra = url.searchParams.get('obra') || ''; if (u.rol === 'capataz' && !u.obras.includes(obra)) falla(403, 'Esa obra no es tuya.'); await obraDe(u, obra);
      if (+req.headers.get('content-length') > 15e5) falla(413, 'La foto pesa demasiado.'); const b = new Uint8Array(await req.arrayBuffer()); if (b.length > 15e5) falla(413, 'La foto pesa demasiado.'); if (b.length < 100 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) falla(415, 'Solo se aceptan fotos JPG.');
      const { s } = await db.uno('SELECT COALESCE(SUM(tam), 0) AS s FROM fotos WHERE empresa = ?', u.empresa); if (s + b.length > maxFotos) falla(413, 'La empresa llegó al máximo de fotos.'); const id = azar(12); await db.corre('INSERT INTO fotos (id, empresa, obra, por, tam, datos, creada) VALUES (?, ?, ?, ?, ?, ?, ?)', id, u.empresa, obra, u.id, b.length, b, ahora()); return json({ id }, 201);
    },
    async 'POST consulta'({ req, u }) {
      const b = await cuerpo(req), preg = texto(b.texto, 'la pregunta', 3000), medidas = String(b.medidas ?? '').slice(0, 1000), obra = String(b.obra ?? ''), nombre = await obraDe(u, obra), ids = Array.isArray(b.fotos) ? b.fotos.slice(0, 6) : []; if (!ID.test(b.id)) falla(400, 'No se entendió la petición.');
      const fotos = []; for (const i of ids) { const f = await db.uno('SELECT datos FROM fotos WHERE id = ? AND empresa = ? AND obra = ?', String(i), u.empresa, obra); if (!f) falla(400, 'Una foto no es de esta obra.'); fotos.push(b64(new Uint8Array(f.datos))); }
      await conIA(u, 5); const resp = await Cerebro.consulta({ texto: preg, medidas, fotos, obra: nombre, dinero: u.rol !== 'capataz', ...await memoria(u) }, { pide: ia });
      const d = { obra, f: new Date(ahora()).toISOString().slice(0, 10), preg, medidas, fotos: ids, area: resp.area, resp, res: '', por: u.id }; if (await db.corre('INSERT INTO docs (empresa, id, k, json) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING', u.empresa, b.id, 'caso', guardaJson(d)) !== 1) falla(409, 'Esa consulta ya existe.'); await db.lote(anota(u.empresa, u.n, `consultó: ${resp.titulo}`)); return json({ id: b.id }, 201);
    },
    async 'POST vivo'({ req, u }) {
      const b = await cuerpo(req, 3e6), preg = texto(b.texto, 'la pregunta', 1500); await obraDe(u, String(b.obra ?? '')); const f = typeof b.foto === 'string' && b.foto.length < 2.5e6 && /^\/9j[A-Za-z0-9+/=]+$/.test(b.foto) ? [b.foto] : [], historial = (Array.isArray(b.historial) ? b.historial : []).slice(-8).map(h => ({ yo: !!(h && h.yo), t: String(h && h.t || '').slice(0, 1500) }));
      await conIA(u); return json(await Cerebro.vivo({ texto: preg, fotos: f, historial, dinero: u.rol !== 'capataz', ...await memoria(u) }, { pide: ia }));
    },
    async 'POST investiga'({ req, u }) { if (u.rol === 'capataz') falla(403, 'Tu acceso no permite ese cambio.'); const b = await cuerpo(req), tema = texto(b.tema, 'el tema', 300); await conIA(u, 3); return json({ datos: await Cerebro.investiga(tema, { pide: ia }) }); },
    async 'GET usuarios'({ u }) { soloDueno(u); const l = (await db.todos('SELECT * FROM usuarios WHERE empresa = ? ORDER BY creado', u.empresa)).map(x => { const { empresa, ...r } = fila(x); return r; }); return json({ usuarios: l, actividad: await db.todos('SELECT quien, t, texto FROM actividad WHERE empresa = ? ORDER BY id DESC LIMIT 60', u.empresa) }); },
    async 'POST invitar'({ req, u }) { soloDueno(u); const b = await cuerpo(req); if (!ROLES.includes(b.rol)) falla(400, 'Escoge el acceso.'); const t = await enlace(u.empresa, 'invita', null, { n: texto(b.n, 'nombre'), rol: b.rol, obras: b.rol === 'capataz' ? await obrasDe(u.empresa, b.obras ?? []) : [] }, 7); return json({ t }, 201); },
    async 'POST usuario'({ req, u }) {
      soloDueno(u); const b = await cuerpo(req), x = await db.uno('SELECT * FROM usuarios WHERE id = ? AND empresa = ?', String(b.id), u.empresa); if (!x) falla(404, 'Ese usuario no existe.'); if (!ROLES.includes(b.rol) || typeof b.activo !== 'boolean') falla(400, 'Escoge el acceso.'); if (x.rol === 'dueno' && x.activo && (b.rol !== 'dueno' || !b.activo)) await otroDueno(u.empresa, x.id);
      const n = texto(b.n, 'nombre'); await db.lote([['UPDATE usuarios SET n = ?, rol = ?, obras = ?, activo = ? WHERE id = ? AND empresa = ?', n, b.rol, JSON.stringify(b.rol === 'capataz' ? await obrasDe(u.empresa, b.obras ?? []) : []), b.activo ? 1 : 0, x.id, u.empresa], ...(b.activo ? [] : [['DELETE FROM sesiones WHERE usuario = ?', x.id]]), ...anota(u.empresa, u.n, `cambió el acceso de ${n}`)]); return json({});
    },
    async 'POST restablecer'({ req, u }) { soloDueno(u); const b = await cuerpo(req), x = await db.uno('SELECT * FROM usuarios WHERE id = ? AND empresa = ? AND activo = 1', String(b.id), u.empresa); if (!x) falla(404, 'Ese usuario no existe.'); const t = await enlace(u.empresa, 'clave', x.id, {}, 1); await db.lote(anota(u.empresa, u.n, `pidió contraseña nueva para ${x.n}`)); return json({ t }, 201); },
    async 'POST clave'({ req, u }) { const b = await cuerpo(req); await freno('cla:' + u.id, 10, 15); const x = await db.uno('SELECT clave FROM usuarios WHERE id = ?', u.id); if (!await comprueba(String(b.actual ?? '').slice(0, 200), x.clave)) falla(400, 'La contraseña actual no es correcta.'); await db.lote([['UPDATE usuarios SET clave = ? WHERE id = ?', await cifra(clave(b.clave), rondas), u.id], ['DELETE FROM sesiones WHERE usuario = ? AND h <> ?', u.id, u.h]]); return json({}); },
  };
  async function foto(u, id) { const f = await db.uno('SELECT f.obra, f.datos FROM fotos f WHERE f.id = ? AND f.empresa = ?', id, u.empresa); if (!f || (u.rol === 'capataz' && !u.obras.includes(f.obra))) falla(404, 'Esa foto no existe.'); return new Response(new Uint8Array(f.datos), { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=86400', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'" } }); }

  return async function api(req, { ip = '', seguro = false } = {}) {
    const url = new URL(req.url), ruta = url.pathname.slice(5), op = `${req.method} ${ruta}`;
    try {
      if (req.method !== 'GET') { const o = req.headers.get('origin'); if (!o || new URL(o).host !== url.host) falla(403, 'Petición no permitida.'); }
      if (Object.hasOwn(PUB, op)) return await PUB[op]({ req, url, ip, seguro });
      const m = /^fotos\/([a-z0-9]{4,24})$/.exec(ruta), priv = Object.hasOwn(PRI, op); if (!priv && !(m && req.method === 'GET')) falla(404, 'No existe.');
      const u = await quien(req); if (!u) falla(401, 'Entra a tu cuenta.'); return m ? await foto(u, m[1]) : await PRI[op]({ req, url, u });
    } catch (e) { if (e instanceof Fallo) return json({ error: e.message }, e.estado); if (/UNIQUE/.test(e && e.message)) return json({ error: 'Ese correo o teléfono ya tiene una cuenta.' }, 409); console.error(op, e); return json({ error: 'Algo falló en el servidor.' }, 500); }
  };
}
