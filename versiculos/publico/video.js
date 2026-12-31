// Los videos: de dónde salen, por dónde van y cuándo acaban. Lo usan el control, las pantallas y el servidor.
export const FINALES = { limpiar: 'Quitarlo de la pantalla', siguiente: 'Pasar a lo siguiente del programa', repetir: 'Repetirlo sin parar', quedarse: 'Quedarse en la última imagen' };
const numero = (n, m) => Math.min(m, Math.max(0, Math.round((+n || 0) * 100) / 100)), ID = /^[a-z2-9]{10}$/;
/** Los ajustes de un video, solo lo válido. */
export function revisarVideo(v) {
  v = v && typeof v === 'object' ? v : {};
  const r = { dur: numero(v.dur, 86400), ini: numero(v.ini, 86400), corte: numero(v.corte, 86400), volumen: v.volumen === undefined ? 100 : Math.round(numero(v.volumen, 100)), final: Object.hasOwn(FINALES, v.final) ? v.final : 'limpiar', llenar: v.llenar === true, pausado: v.pausado === true, parejo: v.parejo !== false };
  if (r.corte && r.corte <= r.ini) r.corte = 0;
  if (/^[\w-]{11}$/.test(v.yt)) r.yt = v.yt; else if (ID.test(v.local)) r.local = v.local;
  if (ID.test(v.mini)) r.mini = v.mini;
  return r;
}
/** El código de un enlace de YouTube, en cualquiera de sus formas; '' si no lo es. */
export function idDeYoutube(t) {
  let u; try { u = new URL(/^https?:/i.test(t.trim()) ? t.trim() : 'https://' + t.trim()); } catch { return ''; }
  const casa = u.hostname.replace(/^(www|m|music)\./, ''), id = casa === 'youtu.be' ? u.pathname.slice(1) : /^youtube(-nocookie)?\.com$/.test(casa) ? u.searchParams.get('v') || /^\/(?:shorts|embed|live|v)\/([^/]+)/.exec(u.pathname)?.[1] : '';
  return /^[\w-]{11}$/.test(id || '') ? id : '';
}
/** Segundos que dura lo que se ve (con su recorte); 0 si aún no se sabe. */
export const largo = l => Math.max(0, (l.corte || l.dur || 0) - (l.ini || 0));
/** Por qué segundo del archivo va. */
export function posicion(l, ahora) {
  if (typeof l.pausa === 'number') return l.pausa;
  const ini = l.ini || 0, va = Math.max(0, ahora - (l.desde || ahora)) / 1000, L = largo(l);
  return ini + (!L ? va : l.final === 'repetir' ? va % L : Math.min(va, L));
}
export const fuenteDe = l => l.yt || l.local || l.partes?.[0] || '';
/** «1:05», «1:02:03» o «90» a segundos; NaN si no se entiende. */
export function aSegundos(t) {
  if (!t.trim()) return 0; if (!/^\d+(:[0-5]?\d){0,2}(\.\d+)?$/.test(t.trim())) return NaN;
  return t.trim().split(':').reduce((s, x) => s * 60 + +x, 0);
}
/** Qué le toca al pasillo ahora: cada lámina dura lo suyo; un video, lo que dure. */
export function turnoDePasillo(a, ahora) {
  const d = a.laminas.map(l => l.lamina?.tipo === 'video' && largo(l.lamina) || a.cada), total = d.reduce((x, y) => x + y, 0);
  const pasados = Math.max(0, ahora - a.desde) / 1000, vuelta = Math.floor(pasados / total); let va = pasados - vuelta * total, i = 0, antes = vuelta * total;
  while (i < d.length - 1 && va >= d[i]) { va -= d[i]; antes += d[i]; i++; }
  const e = a.laminas[i];
  return e.lamina?.tipo !== 'video' ? e : { ...e, lamina: { ...e.lamina, desde: Math.round(a.desde + antes * 1000), va: true, final: 'quedarse' } };
}
