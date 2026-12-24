/** Inventario de licencias de lo que se distribuye (dependencias de producción). Falla si aparece una licencia no revisada. */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
const OK = new Set(['MIT', 'MIT-0', 'ISC', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', '0BSD', 'OFL-1.1', 'BlueOak-1.0.0', 'Unlicense', 'CC0-1.0', 'MPL-2.0', 'Python-2.0'])
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8')).packages as Record<string, any>, rows: string[][] = [], bad: string[] = []
for (const [path, p] of Object.entries(lock)) {
  if (!path || p.dev || p.optional && !existsSync(path)) continue
  const file = path + '/package.json', j = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : p, lic = String(p.license ?? j.license?.type ?? j.license ?? (j.licenses?.[0]?.type) ?? '?')
  rows.push([path.replace(/^.*node_modules\//, ''), p.version, lic]); if (!lic.replace(/[()]/g, '').split(' OR ').some((x) => x.split(' AND ').every((y) => OK.has(y)))) bad.push(path + ' → ' + lic)
}
rows.sort((a, b) => a[0].localeCompare(b[0])); const n = Object.entries(Object.groupBy(rows, (r) => r[2])).map(([k, v]) => `${k}: ${v!.length}`).join(' · ')
writeFileSync('docs/LICENCIAS.md', `# Licencias de terceros\n\nGenerado con \`npm run licenses\`. Incluye lo que se distribuye con la aplicación, no las herramientas de desarrollo.\n\n${n}\n\nMPL-2.0 permite uso comercial; obliga a publicar solo los cambios que hagamos a los archivos de esa biblioteca, y no hemos modificado ninguno. La tipografía Hanken Grotesk usa OFL-1.1: puede incluirse en el producto, pero no venderse por separado.\n\n| Paquete | Versión | Licencia |\n|---|---|---|\n${rows.map((r) => `| ${r.join(' | ')} |`).join('\n')}\n`)
console.log(rows.length, 'paquetes ·', n); if (bad.length) { console.error('Sin revisar:\n' + bad.join('\n')); process.exit(1) }
