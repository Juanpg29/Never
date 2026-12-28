import { getServerByName, routePartykitRequest } from 'partyserver';
import { z } from 'zod';
import { CREDENCIAL, LARGO_CODIGO, limpiarCodigo, SALA_ID, SUBPROTOCOLO } from '../compartido/protocolo';
import { aleatorio, coincide, huella } from './seguridad';

export { Sala } from './sala';
export { Codigo, Portero } from './auxiliares';

const json = (datos: unknown, status = 200) =>
  Response.json(datos, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const error = (motivo: string, status: number) => json({ error: motivo }, status);

/** Solo páginas servidas desde este mismo sitio pueden crear salas o abrir WebSockets. */
function mismoOrigen(request: Request): boolean {
  const origen = request.headers.get('Origin');
  try {
    return !!origen && new URL(origen).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

async function cuerpo<T>(request: Request, esquema: z.ZodType<T>): Promise<T | null> {
  if (Number(request.headers.get('Content-Length') ?? 0) > 1024) return null;
  try {
    const texto = await request.text();
    return texto.length > 1024 ? null : (esquema.safeParse(JSON.parse(texto)).data ?? null);
  } catch {
    return null;
  }
}

async function api(request: Request, env: Env, ruta: string): Promise<Response> {
  if (request.method !== 'POST') return error('metodo', 405);
  if (!mismoOrigen(request)) return error('origen', 403);
  const red = await huella(`tono:${request.headers.get('CF-Connecting-IP') ?? 'local'}`);
  const portero = env.PORTERO.getByName(red);

  if (ruta === '/api/salas') {
    const datos = await cuerpo(request, z.strictObject({ clave: z.string().max(200).optional() }));
    if (!datos) return error('datos', 400);
    if (!(await portero.permite('salas'))) return error('demasiadas_salas', 429);
    const clave = env.CLAVE_LIDER;
    if (clave) {
      if (!datos.clave) return error('clave_requerida', 401);
      if (!(await portero.permite('fallos'))) return error('demasiados_intentos', 429);
      if (!(await coincide(datos.clave, await huella(clave)))) {
        await portero.anotar('fallos');
        return error('clave_incorrecta', 401);
      }
    }
    await portero.anotar('salas');
    const sala = await getServerByName(env.SALA, aleatorio(12));
    return json(await sala.crear(), 201);
  }

  if (ruta === '/api/entrar') {
    const datos = await cuerpo(request, z.strictObject({ codigo: z.string().max(20) }));
    if (!datos) return error('datos', 400);
    if (!(await portero.permite('fallos'))) return error('demasiados_intentos', 429);
    const codigo = limpiarCodigo(datos.codigo);
    const destino = codigo.length === LARGO_CODIGO ? await env.CODIGO.getByName(codigo).resolver() : null;
    if (!destino) {
      await portero.anotar('fallos');
      return error('codigo', 404);
    }
    return json(destino);
  }
  return error('ruta', 404);
}

async function conectar(request: Request, env: Env): Promise<Response> {
  if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return error('ruta', 404);
  if (!mismoOrigen(request)) return error('origen', 403);
  const url = new URL(request.url);
  const partes = url.pathname.split('/');
  const [subprotocolo, credencial] = (request.headers.get('Sec-WebSocket-Protocol') ?? '').split(',').map((s) => s.trim());
  // Nada con mala forma llega a despertar una sala.
  if (partes.length !== 4 || partes[2] !== 'sala' || !SALA_ID.test(partes[3]!)) return error('sala', 404);
  if (subprotocolo !== SUBPROTOCOLO || !CREDENCIAL.test(credencial ?? '')) return error('credencial', 401);
  // PartySocket propone un `_pk` como identificador; se descarta para que lo asigne el servidor.
  const pestana = url.searchParams.get('pestana');
  url.search = pestana ? `?${new URLSearchParams({ pestana })}` : '';
  const r = await routePartykitRequest(new Request(url, request), env);
  if (!r?.webSocket) return error('conexion', 502);
  // El navegador exige que el servidor confirme el subprotocolo elegido (nunca la credencial).
  return new Response(null, { status: 101, webSocket: r.webSocket, headers: { 'Sec-WebSocket-Protocol': SUBPROTOCOLO } });
}

export default {
  async fetch(request, env): Promise<Response> {
    const { pathname } = new URL(request.url);
    try {
      if (pathname.startsWith('/parties/')) return await conectar(request, env);
      if (pathname.startsWith('/api/')) return await api(request, env, pathname);
      return error('ruta', 404);
    } catch (e) {
      console.error(JSON.stringify({ evento: 'error', ruta: pathname.split('/')[1], mensaje: e instanceof Error ? e.message : 'desconocido' }));
      return error('interno', 500);
    }
  },
} satisfies ExportedHandler<Env>;
