// Validación de entradas. Sin dependencias: también corre en la demostración web.
export class Fallo extends Error { constructor(codigo, mensaje) { super(mensaje); this.codigo = codigo; } }
export const falla = (codigo, mensaje) => { throw new Fallo(codigo, mensaje); };

export function texto(v, nombre, { max = 200, obligatorio = false } = {}) {
  if (v === undefined || v === null) v = '';
  if (typeof v !== 'string') falla(400, `${nombre}: valor no válido.`);
  const t = v.trim();
  if (obligatorio && !t) falla(400, `${nombre} es obligatorio.`);
  if (t.length > max) falla(400, `${nombre} es demasiado largo.`);
  return t;
}
export function fecha(v, nombre) {
  const t = texto(v, nombre, { obligatorio: true });
  const d = new Date(`${t}T00:00:00Z`);
  if (!/^\d{4}-\d\d-\d\d$/.test(t) || Number.isNaN(+d) || d.toISOString().slice(0, 10) !== t) falla(400, `${nombre} no es válida.`);
  return t;
}
export function momento(v) {
  const t = texto(v, 'Fecha y hora', { obligatorio: true });
  if (!/^\d{4}-\d\d-\d\dT([01]\d|2[0-3]):[0-5]\d$/.test(t)) falla(400, 'Fecha y hora no válidas.');
  fecha(t.slice(0, 10), 'Fecha');
  return t;
}
/** Importe en dólares ("75", "75.50", 75.5) a centavos enteros. */
export function dinero(v, nombre = 'El importe') {
  const t = String(v ?? '').replace(/[$,\s]/g, '');
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(t) || !(Number(t) > 0)) falla(400, `${nombre} no es válido.`);
  return Math.round(Number(t) * 100);
}
export const sumarMin = (local, min) => new Date(Date.parse(`${local}:00Z`) + min * 60_000).toISOString().slice(0, 16);
export const sumarDias = (f, n) => sumarMin(`${f}T00:00`, n * 1440).slice(0, 10);
export const uno_ = (v, lista, nombre) => (lista.includes(v) ? v : falla(400, `${nombre} no válido.`));
