// Solo sirve la página. La cámara, el sonido y las grabaciones nunca salen de la computadora.
import ARCHIVOS from './archivos.js';
const CABECERAS = {
  'content-security-policy': "default-src 'none'; script-src 'self'; worker-src 'self'; style-src 'self'; img-src 'self' blob:; media-src 'self' blob: mediastream:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'permissions-policy': 'camera=(self), microphone=(self), display-capture=(self)',
  'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff',
};
export default {
  fetch(req) {
    const ruta = new URL(req.url).pathname;
    if (!Object.hasOwn(ARCHIVOS, ruta)) return new Response('No existe.', { status: 404 });
    const [tipo, texto] = ARCHIVOS[ruta];
    return new Response(Uint8Array.from(atob(texto), c => c.charCodeAt(0)), { headers: { ...CABECERAS, 'content-type': tipo } });
  },
};
