// Modelo único del edificio. Todo lo que se ve (plano, 3D, láminas, IFC) sale de aquí.
// Entidades en un diccionario plano por id; cada cambio guarda antes/después de lo tocado para deshacer.
import * as G from './geometria.js';
export const nid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
export const copia = o => o === undefined ? undefined : JSON.parse(JSON.stringify(o));

export const CAPAS = { muros: ['Muros', '#23262b', 7, .5], huecos: ['Puertas y ventanas', '#23262b', 5, .25], estructura: ['Columnas y vigas', '#5a3d2b', 30, .5], losas: ['Pisos y losas', '#8b8f95', 8, .18], techos: ['Techos', '#a14a2f', 1, .3], escaleras: ['Escaleras y barandas', '#3b5f7d', 4, .25], muebles: ['Mobiliario', '#7a746b', 9, .18], exterior: ['Exterior y jardín', '#4d7a46', 3, .18], cuartos: ['Nombres y áreas', '#23262b', 2, .18], cotas: ['Cotas', '#9c1240', 6, .18], ejes: ['Ejes', '#b0601e', 40, .18], dibujo: ['Dibujo', '#23262b', 7, .25], referencia: ['Referencia', '#8b8f95', 8, .13] };

// Campos editables: [clave, rótulo, clase, extra]. L longitud, A ángulo, N número, O opciones, M material, C color, T texto, B sí/no
const Z = ['z', 'Elevación', 'L'];
export const TIPOS = {
  muro: { n: 'Muro', capa: 'muros', def: { e: 150, h: 0, z: 0, f: 0, clase: 'int' }, campos: [['clase', 'Tipo', 'O', { ext: 'Exterior', int: 'Interior', div: 'Divisorio', cristal: 'Cristalería', bajo: 'Muro bajo' }], ['_largo', 'Longitud', 'L'], ['e', 'Espesor', 'L'], ['h', 'Altura', 'L', 'nivel'], Z, ['f', 'Curva (flecha)', 'L'], ['_ang', 'Orientación', 'A'], ['mi', 'Acabado izquierdo', 'M'], ['md', 'Acabado derecho', 'M']] },
  hueco: { n: 'Hueco', capa: 'huecos', def: { k: 'puerta', w: 900, h: 2100, z: 0, mano: 1, lado: 1 }, campos: [['k', 'Tipo', 'O', { puerta: 'Puerta', doble: 'Puerta doble', corrediza: 'Puerta corrediza de cristal', closet: 'Puertas de clóset', garaje: 'Puerta de garaje', porton: 'Portón', abertura: 'Paso abierto', ventana: 'Ventana corrediza', proyectante: 'Ventana de hoja', panoramica: 'Ventana panorámica', persiana: 'Ventana de celosía', bloque: 'Bloques decorativos' }], ['w', 'Ancho', 'L'], ['h', 'Altura', 'L'], ['z', 'Altura del antepecho', 'L'], ['s', 'Distancia desde el inicio del muro', 'L'], ['mano', 'Bisagra', 'O', { 1: 'Izquierda', '-1': 'Derecha' }], ['lado', 'Abre hacia', 'O', { 1: 'Lado izquierdo', '-1': 'Lado derecho' }], ['mat', 'Marco y hoja', 'M']] },
  columna: { n: 'Columna', capa: 'estructura', def: { w: 300, d: 300, r: 0, h: 0, z: 0, forma: 'rect', mat: 'hormigon' }, campos: [['forma', 'Forma', 'O', { rect: 'Rectangular', circ: 'Circular' }], ['w', 'Ancho', 'L'], ['d', 'Fondo', 'L'], ['h', 'Altura', 'L', 'nivel'], Z, ['r', 'Giro', 'A'], ['mat', 'Material', 'M']] },
  viga: { n: 'Viga', capa: 'estructura', def: { w: 200, h: 350, z: 2400, mat: 'hormigon' }, campos: [['_largo', 'Longitud', 'L'], ['w', 'Ancho', 'L'], ['h', 'Peralte', 'L'], ['z', 'Altura de la cara inferior', 'L'], ['mat', 'Material', 'M']] },
  losa: { n: 'Losa o superficie', capa: 'losas', def: { k: 'losa', e: 150, z: 0, mat: 'hormigon' }, campos: [['k', 'Uso', 'O', { losa: 'Losa', piso: 'Piso', balcon: 'Balcón', terraza: 'Terraza', patio: 'Patio', marquesina: 'Marquesina', camino: 'Camino', grama: 'Jardín', piscina: 'Piscina' }], ['e', 'Espesor o profundidad', 'L'], Z, ['mat', 'Material', 'M']] },
  techo: { n: 'Techo', capa: 'techos', def: { k: 'cuatro', pend: 22, alero: 500, e: 150, z: 0, dir: 0, mat: 'teja', muro: '' }, campos: [['k', 'Forma', 'O', { plano: 'Plano', una: 'Una pendiente', dos: 'Dos aguas', cuatro: 'Cuatro aguas' }], ['pend', 'Pendiente', 'A'], ['alero', 'Alero', 'L'], ['e', 'Espesor', 'L'], ['z', 'Elevación sobre el nivel', 'L', 'nivel'], ['dir', 'Lado que manda', 'N'], ['mat', 'Material', 'M']] },
  escalera: { n: 'Escalera', capa: 'escaleras', def: { k: 'recta', w: 1000, largo: 3600, alto: 0, n: 0, r: 0, z: 0, giro: 1, mat: 'roble' }, campos: [['k', 'Forma', 'O', { recta: 'Recta', L: 'En L', U: 'En U' }], ['w', 'Ancho', 'L'], ['largo', 'Desarrollo en planta', 'L'], ['alto', 'Altura total', 'L', 'nivel'], ['n', 'Contrahuellas (0 = automático)', 'N'], ['r', 'Orientación', 'A'], ['giro', 'Dobla hacia', 'O', { 1: 'Izquierda', '-1': 'Derecha' }], Z, ['mat', 'Material', 'M']] },
  rampa: { n: 'Rampa', capa: 'escaleras', def: { w: 1200, largo: 3600, alto: 300, r: 0, z: 0, mat: 'hormigon' }, campos: [['w', 'Ancho', 'L'], ['largo', 'Longitud', 'L'], ['alto', 'Sube', 'L'], ['r', 'Orientación', 'A'], Z, ['mat', 'Material', 'M']] },
  baranda: { n: 'Baranda', capa: 'escaleras', def: { h: 1070, k: 'metal', z: 0, mat: 'acero-negro' }, campos: [['k', 'Tipo', 'O', { metal: 'Barrotes', cristal: 'Cristal', madera: 'Madera', verja: 'Verja exterior' }], ['h', 'Altura', 'L'], Z, ['mat', 'Material', 'M']] },
  mueble: { n: 'Mueble', capa: 'muebles', def: { r: 0, z: 0 }, campos: [['w', 'Ancho', 'L'], ['d', 'Fondo', 'L'], ['h', 'Altura', 'L'], ['r', 'Giro', 'A'], Z, ['c1', 'Color principal', 'C'], ['c2', 'Color secundario', 'C']] },
  luz: { n: 'Luz', capa: 'muebles', def: { z: 2300, int: 800, tono: 3000 }, campos: [['int', 'Lúmenes', 'N'], ['tono', 'Temperatura (K)', 'N'], ['z', 'Altura', 'L']] },
  cuarto: { n: 'Espacio', capa: 'cuartos', def: { n: 'Espacio' }, campos: [['n', 'Nombre', 'T'], ['piso', 'Piso', 'M'], ['techo', 'Techo', 'M'], ['pared', 'Paredes', 'M']] },
  separa: { n: 'Límite de espacio', capa: 'cuartos', def: {}, campos: [['_largo', 'Longitud', 'L']] },
  linea: { n: 'Línea', capa: 'dibujo', def: {}, campos: [['_largo', 'Longitud', 'L'], ['_ang', 'Ángulo', 'A']] },
  poli: { n: 'Polilínea', capa: 'dibujo', def: { cerrada: false }, campos: [['cerrada', 'Cerrada', 'B']] },
  arco: { n: 'Arco', capa: 'dibujo', def: {}, campos: [['r', 'Radio', 'L']] },
  circulo: { n: 'Círculo', capa: 'dibujo', def: {}, campos: [['r', 'Radio', 'L']] },
  texto: { n: 'Texto', capa: 'dibujo', def: { alt: 3, r: 0 }, campos: [['txt', 'Texto', 'T'], ['alt', 'Tamaño en papel (mm)', 'N'], ['r', 'Giro', 'A']] },
  cota: { n: 'Cota', capa: 'cotas', def: { off: 600 }, campos: [['_largo', 'Medida', 'L'], ['off', 'Separación', 'L']] },
  eje: { n: 'Eje', capa: 'ejes', def: {}, campos: [['n', 'Nombre', 'T'], ['_largo', 'Longitud', 'L']] },
  corte: { n: 'Línea de corte', capa: 'ejes', def: { n: 'A', mira: 1 }, campos: [['n', 'Nombre', 'T'], ['mira', 'Mira hacia', 'O', { 1: 'Izquierda', '-1': 'Derecha' }]] },
  fondo: { n: 'Plano de referencia', capa: 'referencia', def: { r: 0, op: .5 }, campos: [['w', 'Ancho real', 'L'], ['r', 'Giro', 'A'], ['op', 'Opacidad (0 a 1)', 'N']] },
};
export const DOS = ['muro', 'viga', 'linea', 'cota', 'eje', 'separa', 'corte'], PTS = ['losa', 'techo', 'baranda', 'poli'];
export const SIN3D = new Set(['linea', 'poli', 'arco', 'circulo', 'texto', 'cota', 'eje', 'corte', 'fondo', 'separa', 'cuarto']);

export const vacio = (n = 'Proyecto nuevo', u = 'pi') => ({ v: 2, id: 'e' + nid(), n, mod: 0, u, escala: 48, capas: Object.fromEntries(Object.keys(CAPAS).map(k => [k, { ver: true, bloq: false }])), niveles: [{ id: 'n1', n: 'Planta baja', z: 0, h: 2743.2 }], ents: {}, acab: { ext: 'estuco', int: '#f2efe9', piso: 'porcelanato', techo: '#f8f7f4' }, sol: { mes: 2, hora: 10, lat: 18.2, norte: 0 }, cajetin: { empresa: '', prof: '', proyecto: '', cliente: '', nota: 'Documento preliminar. Requiere revisión de un profesional autorizado.' }, estilo: null });

// Valida y completa una entidad que viene de fuera (IA, importación, archivo).
const num = (v, d = 0) => Number.isFinite(+v) && v !== null && v !== '' ? +v : d, pt = p => Array.isArray(p) && p.length >= 2 && p.slice(0, 2).every(v => Number.isFinite(+v) && Math.abs(v) < 5e6) ? [+p[0], +p[1]] : null;
export function valida(e, d) {
  if (!e || !Object.hasOwn(TIPOS, e.t)) return null; const T = TIPOS[e.t], r = { ...copia(T.def), capa: T.capa, ...copia(e) };
  if (!d.niveles.some(n => n.id === r.niv)) r.niv = d.niveles[0].id; if (!Object.hasOwn(CAPAS, r.capa)) r.capa = T.capa;
  for (const [k, , c, x] of T.campos) { if (k[0] === '_' || r[k] === undefined) continue; if (c === 'L' || c === 'A' || c === 'N') r[k] = num(r[k], T.def[k] ?? 0); if (c === 'O' && !Object.hasOwn(x, r[k])) r[k] = T.def[k]; if (c === 'O' && /^-?1$/.test(r[k])) r[k] = +r[k]; if (c === 'M' && r[k] !== undefined && !/^(#[0-9a-f]{6}|[a-z][a-z0-9-]{0,30}(@#[0-9a-f]{6})?)?$/i.test(r[k])) delete r[k]; if (c === 'C' && !/^#[0-9a-f]{6}$/i.test(r[k])) delete r[k]; if (c === 'T') r[k] = String(r[k]).slice(0, 200); }
  if (DOS.includes(e.t)) { r.a = pt(e.a); r.b = pt(e.b); if (!r.a || !r.b || G.dist(r.a, r.b) < 1) return null; }
  else if (PTS.includes(e.t)) { r.pts = (Array.isArray(e.pts) ? e.pts : []).map(pt).filter(Boolean); if (r.pts.length < (e.t === 'losa' || e.t === 'techo' ? 3 : 2)) return null; if (e.t !== 'poli' && e.t !== 'baranda' && Math.abs(G.areaP(r.pts)) < 100) return null; }
  else if (e.t === 'arco' || e.t === 'circulo') { r.c = pt(e.c); r.r = num(e.r); if (!r.c || r.r <= 0) return null; if (e.t === 'arco') { r.a0 = num(e.a0); r.g = num(e.g, Math.PI); } }
  else if (e.t === 'hueco') { r.s = num(e.s, NaN); const m = d.ents[r.muro]; if (!m || m.t !== 'muro' || !Number.isFinite(r.s)) return null; r.niv = m.niv; r.w = Math.max(100, Math.min(r.w, 12000)); r.h = Math.max(100, Math.min(r.h, 8000)); r.z = Math.max(0, r.z); }
  else { r.p = pt(e.p); if (!r.p) return null; }
  if (e.t === 'muro') { r.e = Math.max(20, Math.min(1500, r.e)); r.h = Math.max(0, Math.min(30000, r.h)); r.f = Math.max(-G.dist(r.a, r.b) / 2, Math.min(G.dist(r.a, r.b) / 2, r.f)); }
  if (e.t === 'techo') r.pend = Math.max(0, Math.min(65, r.pend));
  for (const k of ['w', 'd', 'h', 'largo', 'alto', 'e', 'r', 'alero']) if (typeof r[k] === 'number' && !Number.isFinite(r[k])) return null;
  if (e.t === 'mueble') { r.w = Math.max(10, num(r.w, 500)); r.d = Math.max(5, num(r.d, 500)); r.h = Math.max(1, num(r.h, 500)); if (typeof r.c !== 'string') return null; }
  return r;
}
export function repara(d) { // Un proyecto leído de un archivo o de la nube
  if (!d || typeof d !== 'object' || !d.ents || !Array.isArray(d.niveles) || !d.niveles.length) return null;
  const b = vacio(), r = { ...b, ...copia(d), capas: { ...b.capas, ...d.capas }, acab: { ...b.acab, ...d.acab }, sol: { ...b.sol, ...d.sol }, cajetin: { ...b.cajetin, ...d.cajetin } }; r.niveles = r.niveles.filter(n => n && n.id).map((n, i) => ({ id: String(n.id), n: String(n.n || 'Nivel ' + (i + 1)), z: num(n.z), h: Math.max(1000, num(n.h, 2743.2)) }));
  const e = {}, l = Object.values(d.ents).filter(Boolean); r.ents = e; for (const q of l) if (q.t !== 'hueco') { const v = valida(q, r); if (v) e[v.id ||= nid()] = v; } for (const q of l) if (q.t === 'hueco') { const v = valida(q, r); if (v) e[v.id ||= nid()] = v; } return r;
}

export class Modelo {
  constructor(d) { this.carga(d || vacio()); this.oyentes = new Set(); }
  carga(d) { this.d = d; this.atras = []; this.adelante = []; this.tx = null; this.rev = (this.rev || 0) + 1; }
  oye(f) { this.oyentes.add(f); return () => this.oyentes.delete(f); }
  avisa(ids, tipo) { this.rev++; this.oyentes.forEach(f => f(ids, tipo)); }
  get ents() { return this.d.ents; }
  de(id) { return this.d.ents[id]; }
  nivel(id) { return this.d.niveles.find(n => n.id === id) || this.d.niveles[0]; }
  en(niv, t) { return Object.values(this.d.ents).filter(e => (!niv || e.niv === niv) && (!t || e.t === t)); }
  altoDe(e) { return e.h > 0 ? e.h : Math.max(200, this.nivel(e.niv).h - (e.z || 0)); }
  // Todo cambio pasa por una transacción
  // previa: función que descarta una vista previa abierta antes de cualquier otro cambio
  abre(n) { this.previa?.(); if (this.tx) this.cierra(); this.tx = { n, antes: {}, raiz: null, ids: new Set() }; }
  toca(id) { if (!(id in this.tx.antes)) this.tx.antes[id] = copia(this.d.ents[id]) ?? null; this.tx.ids.add(id); }
  pon(e) { const v = valida(e, this.d); if (!v) return null; v.id ||= nid(); this.toca(v.id); this.d.ents[v.id] = v; return v; }
  edita(id, c) { const e = this.d.ents[id]; if (!e) return null; this.toca(id); const v = valida({ ...e, ...c }, this.d); if (!v) return null; this.d.ents[id] = v; return v; }
  quita(id) { const e = this.d.ents[id]; if (!e) return; this.toca(id); delete this.d.ents[id]; if (e.t === 'muro') for (const h of Object.values(this.d.ents)) if (h.muro === id) this.quita(h.id); }
  raiz(c) { this.tx.raiz ||= {}; for (const k in c) { if (!(k in this.tx.raiz)) this.tx.raiz[k] = copia(this.d[k]); this.d[k] = c[k]; } }
  // Vuelve al inicio de la transacción sin cerrarla (para arrastrar)
  vuelve() { for (const id in this.tx.antes) if (this.tx.antes[id]) this.d.ents[id] = copia(this.tx.antes[id]); else delete this.d.ents[id]; }
  vivo() { if (this.tx) this.avisa([...this.tx.ids], 'vivo'); }
  cierra() {
    const t = this.tx; if (!t) return false; this.tx = null; const desp = {}, an = {}; for (const id in t.antes) { const b = copia(this.d.ents[id]) ?? null; if (JSON.stringify(b) !== JSON.stringify(t.antes[id])) { desp[id] = b; an[id] = t.antes[id]; } }
    const r0 = {}, r1 = {}; for (const k in t.raiz || {}) if (JSON.stringify(t.raiz[k]) !== JSON.stringify(this.d[k])) { r0[k] = t.raiz[k]; r1[k] = copia(this.d[k]); }
    if (!Object.keys(desp).length && !Object.keys(r1).length) { this.avisa([...t.ids], 'vivo'); return false; }
    this.atras.push({ n: t.n, antes: an, desp, r0, r1 }); if (this.atras.length > 200) this.atras.shift(); this.adelante = []; this.d.mod = Date.now(); this.avisa(Object.keys(desp), 'hecho'); return true;
  }
  cancela() { const t = this.tx; if (!t) return; this.tx = null; for (const id in t.antes) if (t.antes[id]) this.d.ents[id] = t.antes[id]; else delete this.d.ents[id]; for (const k in t.raiz || {}) this.d[k] = t.raiz[k]; this.avisa([...t.ids], 'vivo'); }
  cambia(n, f) { this.abre(n); let r; try { r = f(this); } catch (e) { this.cancela(); throw e; } this.cierra(); return r; }
  salta(de, a, k, kr) { const h = de.pop(); if (!h) return null; for (const id in h[k]) if (h[k][id]) this.d.ents[id] = copia(h[k][id]); else delete this.d.ents[id]; for (const q in h[kr]) this.d[q] = copia(h[kr][q]); a.push(h); this.d.mod = Date.now(); this.avisa(Object.keys(h[k]), 'hecho'); return h.n; }
  deshace() { this.previa?.(); if (this.tx) this.cancela(); return this.salta(this.atras, this.adelante, 'antes', 'r0'); }
  rehace() { this.previa?.(); return this.salta(this.adelante, this.atras, 'desp', 'r1'); }
  grupoDe(ids) { const g = new Set(ids.map(i => this.de(i)?.grupo).filter(Boolean)); return g.size ? [...new Set([...ids, ...Object.values(this.ents).filter(e => g.has(e.grupo)).map(e => e.id)])] : ids; }
  bloqueada(e) { return !!(e.bloq || this.d.capas[e.capa]?.bloq); }
}

// Transforma los puntos de una entidad con f(p); g es el giro en grados, k la escala, esp si hay reflexión
export function transforma(e, f, { g = 0, k = 1, esp = false } = {}) {
  const r = copia(e); if (r.a && r.b) { r.a = f(r.a); r.b = f(r.b); } if (r.pts) r.pts = r.pts.map(f); if (r.p) r.p = f(r.p); if (r.c && Array.isArray(r.c)) r.c = f(r.c);
  if (e.t === 'arco') { const q0 = f(G.enArco(e.c, e.r, e.a0)); r.a0 = Math.atan2(q0[1] - r.c[1], q0[0] - r.c[0]); if (esp) r.g = -e.g; r.r = e.r * k; } if (e.t === 'circulo') r.r = e.r * k;
  if (e.t === 'muro' || e.t === 'cota' || e.t === 'corte') { if (r.f) r.f = e.f * k * (esp ? -1 : 1); if (r.off) r.off = e.off * k * (esp ? -1 : 1); if (esp && e.t === 'muro') [r.mi, r.md] = [e.md, e.mi]; if (esp && r.mira) r.mira = -e.mira; }
  if (typeof r.r === 'number' && r.p) { r.r = esp ? ((g * 2 - e.r) % 360 + 360) % 360 : ((e.r + g) % 360 + 360) % 360; if (e.t === 'escalera' && esp) r.giro = -e.giro; }
  if (k !== 1) for (const q of ['w', 'd', 'largo']) if (r[q] && ['columna', 'losa', 'mueble', 'escalera', 'rampa', 'fondo'].includes(e.t)) r[q] = e[q] * k; if (k !== 1 && e.t === 'mueble') r.h = e.h * k; return r;
}
