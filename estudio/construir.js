// Mete publico/ y una de las marcas dentro del Worker (archivos.js), para publicarlo como una sola pieza.
import fs from 'node:fs';
const TIPOS = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', svg: 'image/svg+xml', png: 'image/png', mp4: 'video/mp4' };
const archivos = {};
for (const d of ['publico', 'marcas/' + (process.argv[2] || 'iglesia')]) for (const f of fs.readdirSync(d)) archivos[f === 'index.html' ? '/' : '/' + f] = [TIPOS[f.split('.').pop()], fs.readFileSync(`${d}/${f}`, 'base64')];
fs.writeFileSync('archivos.js', `export default ${JSON.stringify(archivos)};\n`);
