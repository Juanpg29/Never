// Lo que no debe perderse si se cierra la página: la marca y el video que se está grabando. Se queda en este equipo.
let base;
const abrir = () => base ||= new Promise((si, no) => { const r = indexedDB.open('estudio', 1); r.onupgradeneeded = () => { r.result.createObjectStore('marca'); r.result.createObjectStore('trozos', { autoIncrement: true }); }; r.onsuccess = () => si(r.result); r.onerror = () => { base = null; no(r.error); }; });
const hacer = async (donde, modo, f) => { const t = (await abrir()).transaction(donde, modo), r = f(t.objectStore(donde)); return new Promise((si, no) => { t.oncomplete = () => si(r.result); t.onabort = t.onerror = () => no(t.error || r.error); }); };
export const conservar = () => navigator.storage?.persist?.().catch(() => {});
export const ponerMarca = (k, v) => hacer('marca', 'readwrite', s => v ? s.put(v, k) : s.delete(k));
export const leerMarca = k => hacer('marca', 'readonly', s => s.get(k)).catch(() => undefined);
export const ponerTrozo = (nombre, tipo, datos) => hacer('trozos', 'readwrite', s => s.add({ nombre, tipo, datos }));
export const leerTrozos = () => hacer('trozos', 'readonly', s => s.getAll()).catch(() => []);
export const borrarTrozos = () => hacer('trozos', 'readwrite', s => s.clear()).catch(() => {});
