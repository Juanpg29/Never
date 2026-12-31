// Videos que se quedan en esta computadora, sin subir: el navegador guarda el archivo y sus ventanas lo leen de ahí.
let base;
const abrir = () => base ||= new Promise((si, no) => { const r = indexedDB.open('videos', 1); r.onupgradeneeded = () => r.result.createObjectStore('v'); r.onsuccess = () => si(r.result); r.onerror = () => { base = null; no(r.error); }; });
const hacer = async (modo, f) => { const t = (await abrir()).transaction('v', modo), r = f(t.objectStore('v')); return new Promise((si, no) => { t.oncomplete = () => si(r.result); t.onabort = t.onerror = () => no(t.error || r.error); }); };
export const guardarLocal = (id, archivo) => { navigator.storage?.persist?.().catch(() => {}); return hacer('readwrite', s => s.put(archivo, id)); };
export const leerLocal = id => hacer('readonly', s => s.get(id)).catch(() => undefined);
export const borrarLocal = id => hacer('readwrite', s => s.delete(id)).catch(() => {});
export const locales = () => hacer('readonly', s => s.getAllKeys()).catch(() => []);
