// El programa del culto: qué se puede presentar y cómo se parte en láminas.
import { revisarVideo } from './video.js';
export const TIPOS = { canto: 'Canto', versiculo: 'Versículo', anuncio: 'Anuncio', fotos: 'Fotos', cuenta: 'Cuenta regresiva', video: 'Video', fondo: 'Fondo' };
export const VIDEOS = ['video/mp4', 'video/webm', 'video/quicktime'], TROZO = 1_400_000, TROZOS_MAXIMO = 150; // un video se guarda en trozos, que son sus «fotos»
export const FONDOS = { agua: 'Agua', aurora: 'Aurora', amanecer: 'Amanecer', bosque: 'Bosque', vino: 'Vino', gris: 'Gris' };
export const ES_ID = /^[a-z2-9]{10}$/;
export const nuevoId = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
/** Todo lo que una cosa tiene guardado como imagen: fotos, trozos de video y su miniatura. */
export const fotosDe = c => c.v?.mini ? [...c.fotos, c.v.mini] : c.fotos;
const FILAS = 6; // en una lámina; más, y desde el fondo no se lee

/** Deja solo lo válido de {poner, quitar, orden}; null si algo no lo es. */
export function revisarPrograma(d) {
  const ids = (l, m) => Array.isArray(l) && l.length <= m && l.every(i => typeof i === 'string' && ES_ID.test(i)), r = {};
  if (!d || typeof d !== 'object') return null;
  if (d.quitar !== undefined) { if (!ids(d.quitar, 100)) return null; r.quitar = d.quitar; }
  if (d.orden !== undefined) { if (!ids(d.orden, 300)) return null; r.orden = [...new Set(d.orden)]; }
  if (d.poner !== undefined) {
    if (!Array.isArray(d.poner) || d.poner.length > 100) return null;
    r.poner = d.poner.map(c => c && ES_ID.test(c.id) && Object.hasOwn(TIPOS, c.tipo) && ids(c.fotos || [], ['video', 'fondo'].includes(c.tipo) ? TROZOS_MAXIMO : 60) && {
      id: c.id, tipo: c.tipo, titulo: String(c.titulo || '').trim().slice(0, 100), texto: String(c.texto || '').trim().slice(0, 6000), fotos: c.fotos || [],
      ...VIDEOS.includes(c.video) && { video: c.video }, ...c.tipo === 'video' && { v: revisarVideo(c.v) },
      minutos: Math.min(180, Math.max(1, Math.round(c.minutos) || 5)), hora: /^([01]\d|2[0-3]):[0-5]\d$/.test(c.hora) ? c.hora : '',
    });
    if (!r.poner.every(Boolean)) return null;
  }
  return r;
}

const RE_PARTE = /^\s*(?:\[([^\]]{1,40})\]|((?:pre-?coro|coro|estrofa|verso|puente|final|intro|estribillo|tag)(?:\s*\d{1,2})?))\s*(x\s*\d|\(x?\s*\d+x?\))?\s*:?\s*$/i;
/**
 * Parte la letra de un canto: una línea en blanco separa láminas. «Coro» o «[Coro]» solo en su línea le pone nombre;
 * si vuelve a salir sin letra debajo, se repite.
 */
export function partirCanto(letra) {
  const bloques = letra.replace(/\r/g, '').split(/\n[ \t]*\n+/).map(b => b.split('\n').map(l => l.trim()).filter(Boolean)).filter(b => b.length), sabidas = {}, r = [];
  let nombre = '', abierta = null; // nombre que espera su letra en el bloque siguiente
  const cerrar = () => { if (abierta && sabidas[abierta]) r.push(...sabidas[abierta]); abierta = null; };
  const guardar = (clave, filas) => {
    const n = Math.ceil(filas.length / FILAS), cada = Math.ceil(filas.length / n), l = [];
    for (let i = 0; i < filas.length; i += cada) l.push({ nombre, texto: filas.slice(i, i + cada).join('\n') });
    if (clave) sabidas[clave] = [...(abierta ? [] : sabidas[clave] && nombre === '' ? sabidas[clave] : []), ...l];
    r.push(...l);
  };
  for (const b of bloques) {
    let filas = b;
    const m = RE_PARTE.exec(b[0]);
    if (m) {
      cerrar(); nombre = (m[1] || m[2]).trim(); nombre = nombre[0].toUpperCase() + nombre.slice(1).toLowerCase(); filas = b.slice(1);
      if (!filas.length) { abierta = nombre.toLowerCase(); if (sabidas[abierta]) { r.push(...sabidas[abierta]); abierta = null; } continue; }
      guardar(nombre.toLowerCase(), filas);
    } else if (abierta) { const k = abierta; guardar(k, filas); abierta = null; } else { nombre = ''; guardar('', filas); }
  }
  return r;
}
/** Las láminas de una cosa, listas para mandar a las pantallas. Un versículo lo parte el proyector. */
export function laminas(c) {
  if (c.tipo === 'canto') return partirCanto(c.texto).map(l => ({ tipo: 'canto', ...l }));
  if (c.tipo === 'anuncio') return [{ tipo: 'anuncio', titulo: c.titulo, texto: c.texto }];
  if (c.tipo === 'fotos') return c.fotos.map(f => ({ tipo: 'foto', foto: f }));
  if (c.tipo === 'video') return c.fotos.length || c.v?.yt || c.v?.local ? [{ tipo: 'video', ...revisarVideo(c.v), ...c.fotos.length && { partes: c.fotos, mime: c.video } }] : [];
  if (c.tipo === 'cuenta') return [{ tipo: 'cuenta', texto: c.texto || 'Comenzamos en' }];
  return [];
}
/** Cuándo acaba una cuenta que empieza en `ahora`: a su hora (hoy o mañana) o pasados los minutos. */
export function finDeCuenta(c, ahora) {
  if (!c.hora) return ahora + c.minutos * 60_000;
  const d = new Date(ahora), [h, m] = c.hora.split(':'); d.setHours(h, m, 0, 0);
  return d <= ahora ? +d + 86_400_000 : +d;
}
export const reloj = ms => { const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), d = n => String(n).padStart(2, '0'); return (h ? h + ':' + d(Math.floor(s / 60) % 60) : Math.floor(s / 60)) + ':' + d(s % 60); };
