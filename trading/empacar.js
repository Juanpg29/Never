// Mete public/ dentro del Worker, para publicar todo en una sola pieza.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
const de = new URL('public/', import.meta.url), o = {};
for (const f of readdirSync(de).sort()) o[`/${f}`] = readFileSync(new URL(f, de), 'utf8');
writeFileSync(new URL('archivos.gen.js', import.meta.url), `export default ${JSON.stringify(o)};\n`);
