// Mete las páginas de publico/ dentro del Worker (archivos.js), para publicarlo como una sola pieza.
import fs from 'node:fs';
const TIPOS = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml' };
const BINARIOS = { png: 'image/png', mp4: 'video/mp4' };
const archivos = {};
for (const f of fs.readdirSync('publico')) {
  const [nombre, ext] = f.split('.');
  const ruta = ext === 'html' ? (nombre === 'index' ? '/' : `/${nombre}`) : `/${f}`;
  if (BINARIOS[ext]) { archivos[ruta] = [BINARIOS[ext], fs.readFileSync(`publico/${f}`, 'base64'), true]; continue; }
  archivos[ruta] = [`${TIPOS[ext]}; charset=utf-8`, fs.readFileSync(`publico/${f}`, 'utf8')];
}
fs.writeFileSync('archivos.js', `export default ${JSON.stringify(archivos)};\n`);
