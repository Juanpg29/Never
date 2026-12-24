/** Extrae todas las claves de texto del código. Uso: node scripts/i18n.ts → lista las que faltan en en.json */
import { readdirSync, readFileSync } from 'node:fs'
export function keys(): Set<string> {
  const out = new Set<string>(), lit = String.raw`'((?:[^'\\]|\\.)*)'`, un = (s: string) => s.replace(/\\n/g, '\n').replace(/\\(.)/g, '$1')
  for (const dir of ['src/app', 'src/shared', 'src/worker']) for (const f of readdirSync(dir)) {
    if (!/\.tsx?$/.test(f) || ['ceo.tsx', 'insights.ts', 'site.ts', 'legal.ts', 'stores.ts'].includes(f)) continue
    const s = readFileSync(`${dir}/${f}`, 'utf8')
    for (const m of s.matchAll(new RegExp(String.raw`(?<![\w.])(?:t|T)\((?:(?:lang|[\w.]*\blang|L|'\w\w')\s*,\s*)?` + lit, 'g'))) out.add(un(m[1]))
    // ternarios dentro de t(...)
    for (const m of s.matchAll(new RegExp(String.raw`(?<![\w.])(?:t|T)\([^()']*\?\s*` + lit + String.raw`\s*:\s*` + lit, 'g'))) { out.add(un(m[1])); out.add(un(m[2])) }
    // tablas de etiquetas: const X: Record<string, string> = {...} y pares [id, 'Texto', ...]
    for (const m of s.matchAll(/(?:const |, |export const )(ST|EV|CLASS|KIND|ROLE|RD|PL|FL|ERR)\b[^=]*=\s*\{([\s\S]*?)\n?\}/g)) for (const v of m[2].matchAll(new RegExp(String.raw`:\s*(?:\[\s*)?` + lit, 'g'))) out.add(un(v[1]))
    for (const m of s.matchAll(/CONSENT = '([^']+)'/g)) out.add(m[1])
    for (const m of s.matchAll(new RegExp(String.raw`\[(?:'[^']*'|"[^"]*"),\s*'([A-ZÁÉÍÓÚÑ¿][^']*)'[\],]`, 'g'))) out.add(un(m[1]))
    for (const m of s.matchAll(/\['(Transferencia[^\]]+|Es caro[^\]]+)\]/g)) for (const v of ("'" + m[1]).matchAll(new RegExp(lit, 'g'))) out.add(un(v[1]))
  }
  for (const x of ['', 'info', 'warn', 'ok', 'bad', 'HEAD']) out.delete(x)
  return new Set([...out].filter((x) => !/^[A-Z]{3}$/.test(x)))
}
if (process.argv[1]?.endsWith('i18n.ts')) { const en = JSON.parse(readFileSync('src/shared/locales/en.json', 'utf8')), k = [...keys()]; const miss = k.filter((x) => !(x in en)); console.log(miss.join('\n')); console.error(`${k.length} claves, faltan ${miss.length}, sobran ${Object.keys(en).filter((x) => !k.includes(x)).length}`) }
