// Genera demo-web.html: la aplicación completa en un solo archivo, con datos ficticios en memoria.
// Usa los mismos archivos de la aplicación; las fuentes salen de la última lectura de datos-demo.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { abrirBase } from '../server/base.js';

const leer = (r) => readFileSync(new URL(`../${r}`, import.meta.url), 'utf8');
const img = (r) => `data:image/png;base64,${readFileSync(new URL(`../${r}`, import.meta.url)).toString('base64')}`;
const modulo = (r) => leer(r).replace(/^import .*$/gm, '').replace(/^export (?=const|function)/gm, '');
function cambiar(s, a, b) { if (s.split(a).length !== 2) throw new Error(`Se esperaba una sola vez: ${a}`); return s.replace(a, () => b); }

const b = abrirBase(resolve('datos-demo'));
const fuentes = {
  ultima: { ...b.uno('SELECT * FROM lecturas ORDER BY momento DESC LIMIT 1') },
  propuestas: b.todos('SELECT codigo, frase, fuente, url FROM propuestas ORDER BY codigo, frase'),
  biblioteca: b.todos('SELECT codigo, titulo, url, fuente FROM biblioteca ORDER BY fuente, cambiado DESC'),
};
b.cerrar();
if (!fuentes.ultima.momento) throw new Error('Primero ejecute npm run demo y deje que lea las fuentes.');

let app = leer('public/app.js');
const a = app.indexOf('async function pedir('); const z = app.indexOf('// ---------- fechas');
app = `${app.slice(0, a)}const pedir = servidorDemo;\n\n${app.slice(z)}`;
const c = app.indexOf('let ultimoLatido'); const d = app.indexOf('// ---------- marco');
app = app.slice(0, c) + app.slice(d); // sin bloqueo por inactividad: aquí no hay contraseña
app = app.replaceAll('/logo.png', img('public/logo.png').replace(/\$/g, '')).replaceAll(`src="data:`, 'src="data:');
app = cambiar(app, '>Salir</button>', ">Ver como ${yo.rol === 'psicologo' ? 'recepción' : 'psicólogo'}</button>");
app = cambiar(app, "borradores = {}; location.hash = ''; location.reload(); };", "borradores = {}; if ($('#dialogo').open) cerrar(); location.hash = ''; await iniciar(); };");
app = cambiar(app, '<main><p class="cargando">Cargando…</p></main>', '<p class="demo">Demostración con pacientes ficticios. No escriba datos reales: todo se borra al cerrar o recargar.</p><main><p class="cargando">Cargando…</p></main>');

const js = [modulo('server/aprende/texto.js'), modulo('server/aprende/guia.js'), modulo('server/aprende/motor.js'), modulo('scripts/casos.js'),
  `const MARCA = ${leer('marca.json')};`, leer('scripts/web/servidor.js').replace('/*FUENTES*/null', () => JSON.stringify(fuentes)),
  `{\n${app}\n}`].join('\n').replace(/<\/script/gi, '<\\/script');
writeFileSync('demo-web.html', `<!DOCTYPE html>
<html lang="es-PR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Servicios Psicológicos, demostración</title>
<meta name="claude:search" content="Demostración de una aplicación para consultorios de psicología, con pacientes ficticios. Se agendan citas, se escriben notas de sesión y se reciben sugerencias de diagnóstico para confirmar o descartar. Muestra una agenda semanal en azul gris y rosa. También: expediente clínico, gestión de pacientes.">
<style>
${leer('public/estilos.css')}
.demo{background:var(--rosa2);color:#7e2531;text-align:center;padding:9px 16px;font-size:14px}
</style>
</head>
<body>
<div id="app"><p class="cargando">Cargando…</p></div>
<dialog id="dialogo"></dialog>
<dialog id="candado"></dialog>
<div id="aviso" role="status" aria-live="polite"></div>
<script type="module">
${js}
</script>
</body>
</html>
`);
console.log('Listo: demo-web.html');
