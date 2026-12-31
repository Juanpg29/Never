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
const videos = new Map();
/** Baja un video entero, así el bucle no depende del internet. Devuelve una dirección local. */
export function bajarVideo(url, partes, mime) {
  const k = partes[0];
  if (!videos.has(k)) {
    const p = (async () => { const t = []; for (const id of partes) { const r = await fetch(url(id)); if (!r.ok) throw new Error('video'); t.push(await r.blob()); } return URL.createObjectURL(new Blob(t, { type: mime === 'video/quicktime' ? 'video/mp4' : mime })); })();
    videos.set(k, p); p.catch(() => videos.delete(k));
    if (videos.size > 4) { const [v, u] = videos.entries().next().value; videos.delete(v); u.then(URL.revokeObjectURL, () => {}); }
  }
  return videos.get(k);
}
