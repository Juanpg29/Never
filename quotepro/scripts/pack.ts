/**
 * Prepara una publicación en un solo archivo: mete dist/ dentro del Worker.
 * Solo hace falta donde no se pueden subir archivos estáticos por separado (por ejemplo, detrás de un
 * proxy que reemplaza la cabecera Authorization). La publicación normal es `npx wrangler deploy`.
 * Diferencia: cada archivo servido cuenta como una petición del Worker; por separado son gratis.
 */
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
const OUT = '.packed', MIME: Record<string, string> = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', webmanifest: 'application/manifest+json', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2', txt: 'text/plain; charset=utf-8' }
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT)
const files = readdirSync('dist', { recursive: true, withFileTypes: true }).filter((f) => f.isFile() && f.name !== '_headers').map((f) => `${f.parentPath}/${f.name}`.slice(5)).sort()
const rows = files.map((f, i) => {
  const b = readFileSync('dist/' + f), type = MIME[f.split('.').pop()!]; if (!type) throw new Error(`Tipo desconocido: ${f}`)
  writeFileSync(`${OUT}/${i}.bin`, b)
  const cache = /^fonts\/|^assets\/.+-[\w-]{8}\.\w+$/.test(f) ? 'public, max-age=31536000, immutable' : f.startsWith('icons/') ? 'public, max-age=86400' : 'public, max-age=0, must-revalidate'
  return [f === 'app.html' ? '/app' : '/' + f, `[f${i}, ${JSON.stringify(type)}, ${JSON.stringify(`"${createHash('sha256').update(b).digest('hex').slice(0, 20)}"`)}, ${JSON.stringify(cache)}]`]
})
writeFileSync(`${OUT}/index.ts`, `// Generado por scripts/pack.ts
import worker from '../src/worker/index.ts'
${rows.map((_, i) => `import f${i} from './${i}.bin'`).join('\n')}
const FILES = new Map<string, [ArrayBuffer, string, string, string]>([\n${rows.map(([p, v]) => `  [${JSON.stringify(p)}, ${v}],`).join('\n')}\n])
const serve = (req: Request) => {
  const f = FILES.get(new URL(req.url).pathname)
  if (!f) return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain', 'x-content-type-options': 'nosniff' } })
  const headers = { 'content-type': f[1], etag: f[2], 'cache-control': f[3], 'x-content-type-options': 'nosniff' }
  return req.headers.get('if-none-match')?.includes(f[2]) ? new Response(null, { status: 304, headers }) : new Response(req.method === 'HEAD' ? null : f[0], { headers })
}
let last: any, full: any
const wrap = (env: any) => (env === last ? full : ((last = env), (full = { ...env, ASSETS: { fetch: async (r: Request) => serve(r) } })))
export default {
  fetch: (req: Request, env: any, ctx: any) => (/^\\/(assets|icons|fonts)\\//.test(new URL(req.url).pathname) ? serve(req) : worker.fetch(req, wrap(env), ctx)),
  scheduled: (e: any, env: any, ctx: any) => worker.scheduled(e, wrap(env), ctx),
}
`)
const { assets: _, $schema: __, ...cfg } = JSON.parse(readFileSync('wrangler.jsonc', 'utf8').replace(/(^|\s)\/\/.*$/gm, ''))
cfg.d1_databases[0].migrations_dir = '../migrations'
writeFileSync(`${OUT}/wrangler.json`, JSON.stringify({ ...cfg, main: 'index.ts' }, null, 2))
console.log(`${files.length} archivos incluidos en ${OUT}/`)
