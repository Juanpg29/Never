// Qué datos se aceptan y qué puede ver y hacer cada rol.
import '../app/parche.js';

export class Fallo extends Error { constructor(estado, mensaje) { super(mensaje); this.estado = estado; } }
export const falla = (estado, mensaje) => { throw new Fallo(estado, mensaje); };
export const ID = /^[a-z0-9]{4,24}$/;

const txt = max => v => typeof v === 'string' && v.length <= max, num = (a, b) => v => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b, uno = (...l) => v => l.includes(v), id0 = v => v === '' || (typeof v === 'string' && ID.test(v));
const FECHA = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, fecha = v => typeof v === 'string' && FECHA.test(v), fecha0 = v => v === '' || fecha(v), M = 1e9, din = num(-M, M), pos = num(0, M), pct = num(0, 100);
const S = {
  obra: { n: txt(140), cliente: txt(140), tel: txt(40), dir: txt(140), contrato: pos, ret: num(0, 50), ini: fecha0, fin: fecha0, est: uno('activa', 'terminada'), l: {
    partidas: { n: txt(140), pres: pos, av: pct },
    cambios: { num: num(1, 1e5), f: fecha, d: txt(2000), m: din, costo: pos, dias: num(0, 3650), est: uno('sinp', 'pend', 'ok', 'no'), quien: txt(140), ff: fecha, firma: v => typeof v === 'string' && v.length < 30000 && /^[ML\d. -]*$/.test(v) },
    facturas: { num: num(1, 1e5), f: fecha, vence: fecha, d: txt(140), m: pos, ret: num(0, 50), pagos: v => Array.isArray(v) && v.length < 200 && v.every(p => p && Object.keys(p).every(k => k === 'f' || k === 'm') && fecha(p.f) && pos(p.m)) },
    gastos: { f: fecha, d: txt(140), prov: txt(140), m: din, par: id0 },
    horas: { f: fecha, p: v => ID.test(v), pn: txt(140), h: num(0, 24), tar: pos, carga: pct, par: id0 },
    diario: { f: fecha, clima: txt(40), gente: num(0, 1e4), d: txt(2000), fotos: v => Array.isArray(v) && v.length <= 40 && v.every(x => typeof x === 'string' && ID.test(x)) } } },
  cot: { n: txt(140), cliente: txt(140), tel: txt(40), f: fecha, notas: txt(2000), est: uno('borrador', 'enviada', 'ganada', 'perdida'), ind: pct, gan: num(0, 90), imp: pct, obra: id0, l: { lineas: { n: txt(140), cant: pos, u: txt(40), mat: pos, mo: pos } } },
  emp: { n: txt(140), tel: txt(40), email: txt(140), reg: txt(140), carga: pct, l: { gente: { n: txt(140), of: txt(140), tar: pos }, papeles: { n: txt(140), vence: fecha0 } } },
  // De una consulta solo se edita lo que pasó después; la respuesta la escribe el servidor.
  caso: { res: uno('', 'si', 'parte', 'no', 'volvio'), sig: uno('', 'si', 'parte', 'no'), mat: txt(140), costo: pos, dias: num(0, 3650), cond: txt(1000), obs: txt(2000), fres: fecha0, rev: uno('', 'bien', 'parte', 'mal'), revq: txt(140), revn: txt(2000) },
  sab: { t: txt(140), texto: txt(2000), fuente: txt(140), url: v => v === '' || (typeof v === 'string' && v.length <= 500 && /^https:\/\/[^\s"'<>]+$/.test(v)), f: fecha0, jur: txt(80), area: txt(80), conf: uno('oficial', 'fabricante', 'investigación', 'secundaria', 'informal', 'experiencia'), est: uno('pendiente', 'validado', 'retirado'), val: txt(140), fval: fecha0 },
};
const objeto = v => v !== null && typeof v === 'object' && !Array.isArray(v), propio = (o, k) => Object.hasOwn(o, k);
const valor = (esq, f, v) => { if (!propio(esq, f) || f === 'l') falla(400, 'Hay un dato que la aplicación no reconoce.'); if (v !== null && !esq[f](v)) falla(400, `Revisa este dato: ${f}.`); };
const elemento = (esq, x) => { if (!objeto(x) || !ID.test(x.id)) falla(400, 'Falta un dato.'); const o = { id: x.id }; for (const f of Object.keys(x)) if (!['id', 'por', 'mod'].includes(f)) { valor(esq, f, x[f]); if (x[f] !== null) o[f] = x[f]; } return o; };
const NEC = { obra: ['n', 'contrato', 'est'], cot: ['n', 'f', 'est'], sab: ['t', 'texto', 'est', 'conf'], partidas: ['n'], cambios: ['num', 'f', 'd', 'est'], facturas: ['num', 'f', 'vence', 'd', 'm', 'pagos'], gastos: ['f', 'd', 'm'], horas: ['f', 'p', 'pn', 'h', 'tar'], diario: ['f', 'd', 'fotos'], lineas: ['n', 'cant'], gente: ['n', 'tar'], papeles: ['n'] };
const completo = (q, o) => { for (const f of NEC[q] || []) if (o[f] === undefined || o[f] === null) falla(400, `Falta un dato: ${f}.`); return o; };

// Documento nuevo: valida todo y firma cada elemento con su autor.
export function nuevoDoc(k, d, u) {
  if (!objeto(d)) falla(400, 'Falta un dato.'); const o = {}; for (const f of Object.keys(d)) if (!Parche.LISTAS[k].includes(f) && !['id', 'mod', 'k'].includes(f)) { valor(S[k], f, d[f]); if (d[f] !== null) o[f] = d[f]; }
  completo(k, o); for (const l of Parche.LISTAS[k]) { const x = d[l] ?? []; if (!Array.isArray(x) || x.length > 5000) falla(400, 'Falta un dato.'); o[l] = x.map(e => ({ ...completo(l, elemento(S[k].l[l], e)), por: u.id })); if (new Set(o[l].map(e => e.id)).size !== o[l].length) falla(400, 'Hay un dato repetido.'); }
  return o;
}
function parcheLimpio(k, p) {
  if (!objeto(p)) falla(400, 'Falta un dato.'); const r = {}, pares = (esq, c, q) => { if (!objeto(c)) falla(400, 'Falta un dato.'); const o = {}; for (const f of Object.keys(c)) { if (!Array.isArray(c[f]) || c[f].length !== 2) falla(400, 'Falta un dato.'); valor(esq, f, c[f][1]); if (c[f][1] === null && (NEC[q] || []).includes(f)) falla(400, `Falta un dato: ${f}.`); o[f] = [c[f][0], c[f][1]]; } return o; };
  if (p.c) r.c = pares(S[k], p.c, k); if (p.l !== undefined && !objeto(p.l)) falla(400, 'Falta un dato.');
  for (const l of Object.keys(p.l || {})) { if (!Parche.LISTAS[k].includes(l) || !objeto(p.l[l])) falla(400, 'Falta un dato.'); const q = p.l[l], e = S[k].l[l], z = (r.l ||= {})[l] = {};
    if (q.mas) { if (!Array.isArray(q.mas) || q.mas.length > 500) falla(400, 'Falta un dato.'); z.mas = q.mas.map(m => { if (!Array.isArray(m)) falla(400, 'Falta un dato.'); return [completo(l, elemento(e, m[0])), Number.isInteger(m[1]) && m[1] >= 0 ? m[1] : 1e6]; }); }
    if (q.menos) { if (!Array.isArray(q.menos) || !q.menos.every(i => ID.test(i))) falla(400, 'Falta un dato.'); z.menos = q.menos; }
    if (q.c) { if (!objeto(q.c)) falla(400, 'Falta un dato.'); z.c = {}; for (const i of Object.keys(q.c)) { if (!ID.test(i)) falla(400, 'Falta un dato.'); z.c[i] = pares(e, q.c[i], l); } } }
  return r;
}

// Aplica el parche de una persona sobre el documento guardado.
export function edita(k, doc, bruto, u, emp) {
  if (k === 'caso') { const p = parcheLimpio(k, bruto); if (u.rol === 'capataz' && Object.keys(p.c || {}).some(f => ['costo', 'rev', 'revq', 'revn'].includes(f))) falla(403, 'Tu acceso no permite ese cambio.'); return aplicado(k, doc, p); }
  if (k === 'sab') { const p = parcheLimpio(k, bruto); valida(p.c && p.c.est && p.c.est[1], u); if (u.rol !== 'dueno' && doc.est === 'validado') falla(403, 'Solo el dueño puede cambiar un conocimiento validado.'); if (p.c && p.c.est) Object.assign(p.c, firmaVal(doc, p.c.est[1], u)); return aplicado(k, doc, p); }
  if (u.rol === 'capataz') bruto = deCapataz(doc, bruto, emp); const p = parcheLimpio(k, bruto); if (u.rol === 'capataz') permisoCapataz(doc, p, u);
  for (const l of Object.keys(p.l || {})) for (const m of p.l[l].mas || []) { const e = m[0]; e.por = u.id; if ((l === 'cambios' || l === 'facturas') && !doc[l].some(x => x.id === e.id) && doc[l].some(x => x.num === e.num)) e.num = Math.max(...doc[l].map(x => x.num)) + 1; }
  return aplicado(k, doc, p);
}
export const valida = (est, u) => { if (est === 'validado' && u.rol !== 'dueno') falla(403, 'Solo el dueño puede validar conocimiento.'); };
const firmaVal = (doc, est, u) => ({ val: [doc.val ?? null, est === 'validado' ? u.n : ''], fval: [doc.fval ?? null, est === 'validado' ? new Date().toISOString().slice(0, 10) : ''] });
function aplicado(k, doc, p) {
  try { return [Parche.aplica(k, doc, p, true), p]; } catch (e) { if (e.message === 'conflicto') falla(409, 'Otra persona cambió ese dato primero. Ya ves la versión más reciente.'); throw e; }
}

// --- Capataz: ve sus obras sin dinero y solo anota trabajo ---
const CAMPOS = { obra: ['id', 'n', 'cliente', 'dir', 'ini', 'fin', 'est'], partidas: ['id', 'n', 'av'], cambios: ['id', 'num', 'f', 'd', 'dias', 'est', 'por'], horas: ['id', 'f', 'p', 'pn', 'h', 'par', 'por'] };
const toma = (o, l) => Object.fromEntries(l.filter(f => o[f] !== undefined).map(f => [f, o[f]]));
export function visible(k, doc, u) {
  if (u.rol !== 'capataz') return doc; if (k === 'cot') return null; if (k === 'sab') return doc;
  if (k === 'caso') { if (!doc.obra || !u.obras.includes(doc.obra)) return null; const { costo, rev, revq, revn, ...d } = structuredClone(doc); for (const a of d.resp && d.resp.alternativas || []) a.costo = { min: 0, max: 0, base: 'sin datos' }; return d; }
  if (k === 'emp') return { id: doc.id, n: doc.n, gente: doc.gente.map(g => toma(g, ['id', 'n', 'of'])), papeles: [] };
  if (!u.obras.includes(doc.id)) return null;
  return { ...toma(doc, CAMPOS.obra), partidas: doc.partidas.map(p => toma(p, CAMPOS.partidas)), cambios: doc.cambios.map(c => toma(c, CAMPOS.cambios)), facturas: [], gastos: doc.gastos.filter(g => g.por === u.id), horas: doc.horas.map(h => toma(h, CAMPOS.horas)), diario: doc.diario };
}
// Completa lo que el capataz no puede ver: pago por hora y estado de los cambios que reporta.
function deCapataz(doc, p, emp) {
  if (!objeto(p) || !objeto(p.l)) return p; const q = structuredClone(p), mas = l => objeto(q.l[l]) && Array.isArray(q.l[l].mas) ? q.l[l].mas : [];
  for (const m of mas('horas')) { const g = Array.isArray(m) && objeto(m[0]) && emp.gente.find(x => x.id === m[0].p); if (!g) falla(400, 'Esa persona ya no está en la cuadrilla.'); m[0] = { ...toma(m[0], ['id', 'f', 'h', 'par']), p: g.id, pn: g.n, tar: g.tar, carga: emp.carga || 0 }; }
  for (const m of mas('cambios')) if (Array.isArray(m) && objeto(m[0])) m[0] = { ...toma(m[0], ['id', 'f', 'd', 'dias', 'num']), est: 'sinp' };
  return q;
}
function permisoCapataz(doc, p, u) {
  const no = () => falla(403, 'Tu acceso no permite ese cambio.'); if (p.c) no();
  for (const l of Object.keys(p.l || {})) { const q = p.l[l], mio = i => { const x = doc[l].find(y => y.id === i); return !x || (x.por === u.id && (l !== 'cambios' || x.est === 'sinp')); };
    if (l === 'partidas') { if (q.mas || q.menos || Object.values(q.c || {}).some(c => Object.keys(c).some(f => f !== 'av'))) no(); continue; }
    if (!['gastos', 'horas', 'diario', 'cambios'].includes(l) || !(q.menos || []).every(mio) || !Object.keys(q.c || {}).every(mio)) no();
    const deja = { gastos: ['f', 'd', 'prov', 'm', 'par'], horas: [], diario: ['f', 'clima', 'gente', 'd', 'fotos'], cambios: ['f', 'd', 'dias'] }[l]; if (Object.values(q.c || {}).some(c => Object.keys(c).some(f => !deja.includes(f)))) no(); }
}
export const NOMBRES = { partidas: 'partida', cambios: 'cambio', facturas: 'factura', gastos: 'gasto', horas: 'horas', diario: 'diario', lineas: 'partida', gente: 'cuadrilla', papeles: 'papel' };
export const resumen = p => [p.c && 'editó datos', ...Object.entries(p.l || {}).flatMap(([l, q]) => [q.mas && `añadió ${NOMBRES[l]}`, q.menos && `borró ${NOMBRES[l]}`, q.c && `editó ${NOMBRES[l]}`])].filter(Boolean).join(', ');
