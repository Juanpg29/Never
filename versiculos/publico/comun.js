// Lo que comparten el control por voz (/) y el de presentar (/presentar).
import { ES_CLAVE, nuevaClave, salaDe } from './sala.js';

export function crear(etiqueta, props, ...hijos) { const e = Object.assign(document.createElement(etiqueta), props); e.append(...hijos); return e; }

/** La clave viene en el enlace de control; si no, la que ya tenía este navegador, o una nueva. */
export async function abrirSala() {
  const enlace = location.hash.slice(1);
  let clave = ES_CLAVE.test(enlace) ? enlace : localStorage.getItem('clave');
  if (!ES_CLAVE.test(clave || '')) clave = nuevaClave();
  localStorage.setItem('clave', clave);
  navigator.storage?.persist?.().catch(() => {}); // que el navegador no borre la clave para hacer sitio
  history.replaceState(null, '', location.pathname);
  addEventListener('hashchange', () => location.reload());
  const sala = await salaDe(clave);
  async function pedir(ruta, opciones = {}, conClave = clave, enSala = sala) {
    try {
      const r = await fetch(`/api/${enSala}/${ruta}`, { ...opciones, headers: { 'x-clave': conClave, ...opciones.headers } });
      return await r.json();
    } catch { return { aviso: 'No hay conexión. Inténtelo de nuevo.' }; }
  }
  return { clave, sala, pedir };
}
/** Achica una imagen para que quepa en ancho × alto. */
export async function encoger(archivo, ancho, alto, tipo) {
  const img = await createImageBitmap(archivo), k = Math.min(1, ancho / img.width, alto / img.height);
  const lienzo = crear('canvas', { width: Math.max(1, Math.round(img.width * k)), height: Math.max(1, Math.round(img.height * k)) }), c = lienzo.getContext('2d');
  if (tipo === 'image/jpeg') { c.fillStyle = '#fff'; c.fillRect(0, 0, lienzo.width, lienzo.height); }
  c.drawImage(img, 0, 0, lienzo.width, lienzo.height); img.close();
  return new Promise(f => lienzo.toBlob(f, tipo, .82));
}
export const cargar = async tarea => { while (!await tarea().catch(() => false)) await new Promise(f => setTimeout(f, 3000)); };
/** Abre la ventana del proyector; `cual` es 0 para el segundo monitor, 1 para el tercero…, si el navegador deja saberlo. */
export async function abrirPantalla(sala, { ruta = 'pantalla', busca = '', nombre = 'pantalla', cual = 0 } = {}) {
  let lugar = 'popup,width=1000,height=600';
  try {
    if (window.getScreenDetails && screen.isExtended) {
      const otras = (await window.getScreenDetails()).screens.filter(s => !s.isPrimary), s = otras[cual % otras.length];
      if (s) lugar = `popup,fullscreen,left=${s.availLeft},top=${s.availTop},width=${s.availWidth},height=${s.availHeight}`;
    }
  } catch { /* sin permiso: se arrastra a mano */ }
  return window.open(`/${ruta}${busca}#${sala}`, nombre, lugar);
}
