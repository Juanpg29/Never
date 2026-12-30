// Memoria de la oficina: base de datos del artefacto si está disponible; si no, este navegador.
const LS = 'ofi_', mem = {}, oyentes = {}; let db = null, dbLista = false;
export const listo = { v: false };
const local = (c, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(LS + c)) || {}; localStorage.setItem(LS + c, JSON.stringify(v)); } catch { return {}; } };
export const COL = ['agentes', 'ajustes', 'pedidos', 'pruebas', 'hallazgos', 'reportes', 'perras', 'lecciones'];
for (const c of COL) mem[c] = local(c);
const avisa = c => (oyentes[c] || []).forEach(f => f(mem[c]));
export const todos = c => mem[c] || {}, lista = (c, f = () => true) => Object.entries(mem[c] || {}).map(([id, d]) => ({ id, ...d })).filter(f).sort((a, b) => (b.fecha || 0) - (a.fecha || 0));
export const uno = (c, id) => mem[c]?.[id] || null;
export const alCambiar = (c, f) => { (oyentes[c] ||= []).push(f); };
const cola = {}, visto = {}, pend = {}; // hasta leer lo guardado en la nube, los cambios esperan: así nunca pisan datos anteriores
export function pon(c, id, d) { // guarda el documento entero; una escritura a la vez por documento
  mem[c][id] = { ...(mem[c][id] || {}), ...d }; local(c, mem[c]); avisa(c); if (!db && (dbLista || !window.claude?.use)) return; if (!visto[c]) { const q = pend[c] ||= {}; q[id] = { ...(q[id] || {}), ...d }; return; } escribe(c, id);
}
function escribe(c, id) {
  const k = c + '/' + id; if (cola[k]) { cola[k].otra = 1; return; } const q = cola[k] = {};
  const va = async () => { q.otra = 0; try { await db.doc(k).set(JSON.parse(JSON.stringify(mem[c][id]))); } catch (e) { console.warn('guardar', k, e?.code || e?.message); } if (q.otra) return va(); delete cola[k]; }; va();
}
export const mete = (c, d) => { const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); pon(c, id, { fecha: Date.now(), ...d }); return id; };
export async function conectar() {
  try { db = await window.claude?.use?.('db') || null; } catch { db = null; } dbLista = true; if (!db) return false;
  for (const c of COL) try { db.collection(c).onSnapshot(s => { for (const d of s.docs) if (!cola[c + '/' + d.id]) mem[c][d.id] = { ...structuredClone(d.data()), ...(pend[c]?.[d.id] || {}) }; if (!visto[c] && !s.metadata?.fromCache) { visto[c] = 1; const q = pend[c] || {}; delete pend[c]; for (const id in q) escribe(c, id); } local(c, mem[c]); listo.v = true; avisa(c); }, e => console.warn('leer', c, e?.code)); } catch (e) { console.warn('leer', c, e?.message); }
  return true;
}
