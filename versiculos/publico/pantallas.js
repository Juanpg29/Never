// Quién es esta pantalla y qué le toca mostrar. Lo decide el control; aquí solo se recuerda el nombre fijo.
import { ES_ID, nuevoId } from './programa.js';
const q = new URLSearchParams(location.search);
export const pide = q.get('papel') === 'anuncios' ? 'anuncios' : 'publico';
export function quienSoy() {
  if (ES_ID.test(q.get('p') || '')) return q.get('p');
  const k = 'pantalla:' + location.pathname + (q.get('papel') || ''); let id = localStorage.getItem(k);
  if (!ES_ID.test(id || '')) localStorage.setItem(k, id = nuevoId());
  return id;
}
/** Si el control cambió el papel, esta ventana pasa sola a la página que toca. */
export function irAlPapel(papel, yo) {
  const debe = papel === 'escenario' ? '/escenario' : '/pantalla';
  if (location.pathname !== debe) { sessionStorage.setItem('lista', '1'); location.replace(`${debe}?p=${yo}${location.hash}`); }
}
export function identificar(nombre) {
  document.getElementById('identidad')?.remove();
  const d = Object.assign(document.createElement('div'), { id: 'identidad', textContent: nombre });
  d.style.cssText = 'position:fixed;inset:0;z-index:99;display:grid;place-content:center;text-align:center;background:#1c4f9c;color:#fff;font:700 16vh/1.1 system-ui,sans-serif';
  document.body.append(d); setTimeout(() => d.remove(), 5000);
}
const videos = new Map(), guardados = () => globalThis.caches?.open('videos').catch(() => null);
async function trozo(dir) {
  const g = await guardados(), ya = await g?.match(dir); if (ya) return ya.blob();
  for (let i = 0; ; i++) try {
    const r = await fetch(dir); if (!r.ok) throw new Error('video'); await g?.put(dir, r.clone()).catch(() => {}); return await r.blob();
  } catch (e) { if (i === 2) throw e; await new Promise(f => setTimeout(f, 800 * (i + 1))); }
}
/** Baja un video entero, así no depende del internet mientras corre. Devuelve una dirección local. */
export function bajarVideo(url, partes, mime, contar = () => {}) {
  const k = partes[0];
  if (!videos.has(k)) {
    const p = (async () => {
      const t = []; let sigue = 0, hechos = 0, dicho = 0;
      await Promise.all(Array.from({ length: 4 }, async () => { while (sigue < partes.length) { const i = sigue++; t[i] = await trozo(url(partes[i])); const q = ++hechos / partes.length; if (q < 1 && q - dicho >= .1) { dicho = q; p.contar(q); } } }));
      return URL.createObjectURL(new Blob(t, { type: mime === 'video/quicktime' ? 'video/mp4' : mime }));
    })();
    p.contar = contar; videos.set(k, p); p.catch(() => videos.delete(k));
    if (videos.size > 4) { const [v, u] = videos.entries().next().value; videos.delete(v); u.then(d => setTimeout(() => URL.revokeObjectURL(d), 600_000), () => {}); }
  } else videos.get(k).contar = contar;
  return videos.get(k);
}
/** Va guardando los videos del programa antes de que toquen, y suelta los que ya no están. */
let tanda = 0;
export async function prepararVideos(url, ids) {
  const mia = ++tanda, g = await guardados(); if (!g) return;
  const van = new Set(ids.map(i => new URL(url(i), location.href).href));
  for (const r of await g.keys()) if (!van.has(r.url)) await g.delete(r);
  for (const i of ids) { if (mia !== tanda) return; if (!await g.match(url(i))) await trozo(url(i)).catch(() => {}); }
}
