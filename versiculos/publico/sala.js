// Cada iglesia tiene una clave secreta (para controlar) y una sala pública (para mostrar).
// La sala se calcula de la clave, así el servidor comprueba el permiso sin guardar contraseñas.
const LETRAS = 'abcdefghjkmnpqrstuvwxyz23456789';
export const ES_CLAVE = /^[a-z2-9]{26}$/;
export const ES_SALA = /^[a-z2-9]{12}$/;

const aLetras = bytes => Array.from(bytes, b => LETRAS[b % LETRAS.length]).join('');
export const nuevaClave = () => aLetras(crypto.getRandomValues(new Uint8Array(26)));
export async function salaDe(clave) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('versiculos:' + clave));
  return aLetras(new Uint8Array(h).slice(0, 12));
}
