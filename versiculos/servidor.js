import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomInt } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Aviso, CREDITO, conectar, crearBiblia, esServicio, separarPasaje } from './biblia.js';
import { leerCita } from './citas.js';
import { crearProyector } from './proyector.js';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const ARCHIVOS = {
  '/': ['control.html', 'text/html'], '/control.js': ['control.js', 'text/javascript'],
  '/pantalla': ['pantalla.html', 'text/html'], '/obs': ['obs.html', 'text/html'], '/estilos.css': ['estilos.css', 'text/css'],
};

// La editorial permite citar hasta 500 versículos sin permiso escrito.
const GUARDADOS_MAXIMO = 500;

export function crearServidor({ datos = path.join(AQUI, 'datos'), buscar = fetch, pin = String(randomInt(100000, 1000000)) } = {}) {
  const archivo = path.join(datos, 'ajustes.json');
  const leer = ruta => { try { return JSON.parse(fs.readFileSync(ruta, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; return {}; } };
  const escribir = (ruta, dato) => {
    fs.mkdirSync(datos, { recursive: true, mode: 0o700 });
    fs.writeFileSync(ruta + '.tmp', JSON.stringify(dato), { mode: 0o600 });
    fs.renameSync(ruta + '.tmp', ruta);
  };
  let config = leer(archivo);
  const archivoVersos = path.join(datos, 'versiculos.json');
  const guardados = new Map(Object.entries(leer(archivoVersos)));

  const pantallas = new Set(), controles = new Set();
  const enviar = (grupo, tipo, dato) => { for (const r of grupo) r.write(`event: ${tipo}\ndata: ${JSON.stringify(dato)}\n\n`); };
  const contar = () => enviar(controles, 'pantallas', pantallas.size);
  const proyector = crearProyector(crearBiblia(() => config, guardados, buscar), () => config.credito || CREDITO, e => { enviar(pantallas, 'estado', e); enviar(controles, 'estado', e); });

  let fallos = 0, bloqueo = 0;
  // La computadora donde corre no necesita PIN. El nombre del host evita que otra web se haga pasar por ella.
  const esLocal = q => /^(::1|(::ffff:)?127\.)/.test(q.socket.remoteAddress || '') && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(q.headers.host || '');
  function autorizado(q, url) {
    if (esLocal(q)) return true;
    const dado = q.headers['x-pin'] || url.searchParams.get('pin');
    if (!dado || Date.now() < bloqueo) return false;
    if (dado === pin) { fallos = 0; return true; }
    if (++fallos >= 5) { fallos = 0; bloqueo = Date.now() + 60_000; }
    return false;
  }
  const json = (r, codigo, dato) => { r.writeHead(codigo, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); r.end(JSON.stringify(dato)); };
  async function cuerpo(q) {
    if (!/^application\/json/.test(q.headers['content-type'] || '')) throw new Aviso('Petición no válida.');
    let s = '';
    for await (const c of q) { s += c; if (s.length > 20_000) throw new Aviso('Texto demasiado largo.'); }
    try { return Object(JSON.parse(s)); } catch { throw new Aviso('Petición no válida.'); }
  }
  function eventos(q, r, grupo) {
    r.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
    grupo.add(r);
    r.write(`retry: 2000\nevent: estado\ndata: ${JSON.stringify(proyector.estado())}\n\n`);
    contar();
    const pulso = setInterval(() => r.write(': sigo\n\n'), 20_000);
    r.on('close', () => { clearInterval(pulso); grupo.delete(r); contar(); });
  }

  const servidor = http.createServer(async (q, r) => {
    try {
      const url = new URL(q.url, 'http://x');
      const ruta = `${q.method} ${url.pathname}`;
      r.setHeader('x-content-type-options', 'nosniff');
      if (q.method === 'GET' && Object.hasOwn(ARCHIVOS, url.pathname)) {
        const [nombre, tipo] = ARCHIVOS[url.pathname];
        r.writeHead(200, { 'content-type': `${tipo}; charset=utf-8`, 'cache-control': 'no-cache' });
        return r.end(fs.readFileSync(path.join(AQUI, 'publico', nombre)));
      }
      if (ruta === 'GET /api/pantalla') return eventos(q, r, pantallas);
      if (!url.pathname.startsWith('/api/')) return json(r, 404, { aviso: 'No existe.' });
      if (!autorizado(q, url)) return json(r, 401, { aviso: 'Escriba el PIN que aparece en la computadora principal.' });

      if (ruta === 'GET /api/control') return eventos(q, r, controles);
      if (ruta === 'GET /api/info') {
        const local = esLocal(q);
        const { port } = servidor.address();
        const redes = Object.values(os.networkInterfaces()).flat().filter(x => x.family === 'IPv4' && !x.internal).map(x => `http://${x.address}:${port}`);
        return json(r, 200, { local, conectado: Boolean(config.clave), servicio: config.servicio, redes, pin: local ? pin : undefined });
      }
      if (ruta === 'POST /api/decir') {
        const { texto, voz } = await cuerpo(q);
        return json(r, 200, await proyector.decir(String(texto || '').slice(0, 1000), { voz: voz === true }));
      }
      if (ruta === 'POST /api/guardar') {
        if (!esLocal(q)) return json(r, 403, { aviso: 'Los versículos se guardan en la computadora principal.' });
        const { cita, texto } = await cuerpo(q);
        const c = leerCita(String(cita || ''));
        if (!c || c.error || c.soloCapitulo) throw new Aviso(c?.error || 'Escriba la cita con versículo. Ejemplo: Romanos 8:28-29');
        const partes = separarPasaje(String(texto || ''), c.desde, c.hasta);
        if (!partes) throw new Aviso(c.hasta > c.desde ? 'Pegue el pasaje con el número delante de cada versículo.' : 'Pegue el texto del versículo.');
        const ids = partes.map((_, i) => `${c.libro.id}.${c.cap}.${c.desde + i}`);
        if (guardados.size + ids.filter(id => !guardados.has(id)).length > GUARDADOS_MAXIMO) throw new Aviso(`Ya hay ${guardados.size} versículos guardados; sin licencia el máximo es ${GUARDADOS_MAXIMO}.`);
        partes.forEach((p, i) => guardados.set(ids[i], p));
        escribir(archivoVersos, Object.fromEntries(guardados));
        return json(r, 200, { hecho: true, total: guardados.size });
      }
      if (ruta === 'POST /api/ajustes') {
        if (!esLocal(q)) return json(r, 403, { aviso: 'Los ajustes solo se cambian en la computadora principal.' });
        const { servicio, clave } = await cuerpo(q);
        if (!esServicio(servicio) || typeof clave !== 'string' || !/^[\x21-\x7e]{8,200}$/.test(clave.trim())) throw new Aviso('Escriba la clave del servicio.');
        const { biblia, credito } = await conectar(servicio, clave.trim(), buscar);
        config = { servicio, clave: clave.trim(), biblia, credito };
        escribir(archivo, config);
        return json(r, 200, { hecho: true });
      }
      json(r, 404, { aviso: 'No existe.' });
    } catch (e) {
      if (!(e instanceof Aviso)) console.error(e);
      if (!r.headersSent) json(r, e instanceof Aviso ? 400 : 500, { aviso: e instanceof Aviso ? e.message : 'Algo falló. Inténtelo de nuevo.' });
      else r.end();
    }
  });
  return { servidor, pin };
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const puerto = Number(process.env.PUERTO || 3100);
  const { servidor, pin } = crearServidor();
  servidor.on('error', e => {
    console.error(e.code === 'EADDRINUSE' ? `El puerto ${puerto} está ocupado. ¿Ya está abierta la aplicación?` : e);
    process.exit(1);
  });
  servidor.listen(puerto, () => console.log(`\n  Control:   http://localhost:${puerto}  (ábralo en Google Chrome)\n  Pantalla:  http://localhost:${puerto}/pantalla\n  PIN para controlar desde otro equipo: ${pin}\n\n  No cierre esta ventana durante el culto.\n`));
}
