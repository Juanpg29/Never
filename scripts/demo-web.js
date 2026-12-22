// Genera demo-web.html: la aplicación completa en un solo archivo, con datos ficticios en memoria.
// Usa los mismos archivos de la aplicación; las fuentes salen de la última lectura de datos-demo.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { abrirBase } from '../server/base.js';
import { crearEvidencia } from '../server/alba/evidencia.js';

const leer = (r) => readFileSync(new URL(`../${r}`, import.meta.url), 'utf8');
const img = (r) => `data:image/png;base64,${readFileSync(new URL(`../${r}`, import.meta.url)).toString('base64')}`;
const modulo = (r) => leer(r).replace(/^import .*$/gm, '').replace(/^export (?=const|function|class|async)/gm, '');
function cambiar(s, a, b) { if (s.split(a).length !== 2) throw new Error(`Se esperaba una sola vez: ${a}`); return s.replace(a, () => b); }

const b = abrirBase(resolve('datos-demo'));
const fuentes = {
  ultima: { ...b.uno('SELECT * FROM lecturas ORDER BY momento DESC LIMIT 1') },
  propuestas: b.todos('SELECT codigo, frase, fuente, url FROM propuestas ORDER BY codigo, frase'),
  biblioteca: b.todos('SELECT codigo, titulo, url, fuente FROM biblioteca ORDER BY fuente, cambiado DESC'),
};
b.cerrar();
if (!fuentes.ultima.momento) throw new Error('Primero ejecute npm run demo y deje que lea las fuentes.');

// La página no puede salir a PubMed: se guardan búsquedas reales sobre estos temas.
const guardadas = resolve('datos-demo/evidencia.json');
if (!existsSync(guardadas)) {
  const buscar = crearEvidencia(); const vistas = new Map();
  for (const t of ['behavioral activation depression', 'cognitive behavioral therapy depression adults', 'religious cognitive behavioral therapy depression', 'suicide safety planning intervention', 'cognitive behavioral therapy insomnia', 'generalized anxiety psychotherapy', 'exposure therapy anxiety', 'couple therapy relationship distress', 'emotionally focused couple therapy', 'therapeutic alliance outcome', 'homework compliance psychotherapy', 'motivational interviewing engagement', 'shame depression intervention', 'self-compassion intervention', 'infidelity couple therapy'])
    for (const f of (await buscar(t)).slice(0, 4)) vistas.set(f.url, { ...f, resumen: f.resumen.slice(0, 900) });
  writeFileSync(guardadas, JSON.stringify([...vistas.values()]));
}
fuentes.evidencia = JSON.parse(readFileSync(guardadas, 'utf8'));

let app = leer('public/app.js');
const a = app.indexOf('async function pedir('); const z = app.indexOf('// ---------- fechas');
app = `${app.slice(0, a)}const pedir = servidorDemo;\n\n${app.slice(z)}`;
const c = app.indexOf('let ultimoLatido'); const d = app.indexOf('// ---------- marco');
app = app.slice(0, c) + app.slice(d); // sin bloqueo por inactividad: aquí no hay contraseña
app = app.replace(/^import .*$/gm, '').replaceAll('/logo.png', img('public/logo.png'));
app = cambiar(app, "const textoSalir = () => 'Salir';", "const textoSalir = () => `Ver como ${yo.rol === 'psicologo' ? 'recepción' : 'psicólogo'}`;");
app = cambiar(app, "borradores = {}; location.hash = ''; location.reload(); };", "borradores = {}; if ($('#dialogo').open) cerrar(); location.hash = ''; await iniciar(); };");
app = cambiar(app, '<main id="main"', '<p class="demo">Demostración con pacientes ficticios. No escriba datos reales: todo se borra al cerrar o recargar. <button class="t" data-a="salir">${textoSalir()}</button></p><main id="main"');
// Dentro de un marco, los enlaces «#…» pueden resolverse contra la página que lo contiene.
app += "\ndocument.addEventListener('click', (e) => { const a = e.target.closest('a[href^=\"#\"]'); if (a) { e.preventDefault(); location.hash = a.getAttribute('href'); } });";
const css = leer('public/estilos.css').replace('/mona-sans.woff2', `data:font/woff2;base64,${readFileSync(new URL('../public/mona-sans.woff2', import.meta.url)).toString('base64')}`).replace('/icono.png', img('public/icono.png'));

const js = [modulo('public/iconos.js'), modulo('server/aprende/texto.js'), modulo('server/aprende/guia.js'), modulo('server/aprende/motor.js'), modulo('scripts/casos.js'),
  `const { Fallo, falla, rutasModulos, rutasAlba } = (() => {\n${['server/validar.js', 'server/modulos.js', 'server/alba/textos.js', 'server/alba/herramientas.js', 'server/alba/nucleo.js'].map(modulo).join('\n')}\nreturn { Fallo, falla, rutasModulos, rutasAlba };\n})();`,
  modulo('public/cuentas.js'), modulo('public/alba.js'), modulo('public/hola.js'),
  `const MARCA = ${leer('marca.json')};`, leer('scripts/web/servidor.js').replace('/*FUENTES*/null', () => JSON.stringify(fuentes)),
  `{\n${app}\n}`].join('\n').replace(/<\/script/gi, '<\\/script');
writeFileSync('demo-web.html', `<!DOCTYPE html>
<html lang="es-PR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Servicios Psicológicos, demostración</title>
<meta name="claude:search" content="Demostración de una aplicación para consultorios de psicología, con pacientes ficticios. Se agendan citas, se escriben notas de sesión y se reciben sugerencias de diagnóstico para confirmar o descartar. Muestra una agenda semanal en blanco, tinta azul y carmín. Incluye a Alba, asistente con inteligencia artificial, cuentas y simulador de sesiones. También: expediente clínico, gestión de pacientes.">
<style>
${css}
:root{--demo:36px}.demo{background:var(--tinta);color:#dfe4ec;padding:8px var(--orilla);font-size:13px;border-bottom:1px solid #ffffff2b}.demo .t{color:#fff}
</style>
</head>
<body>
<div id="app"></div>
<dialog id="dialogo"></dialog>
<dialog id="paleta" aria-label="Búsqueda rápida"></dialog>
<dialog id="candado"></dialog>
<div id="aviso" role="status" aria-live="polite"></div>
<script type="module">
${js}
</script>
</body>
</html>
`);
console.log('Listo: demo-web.html');
