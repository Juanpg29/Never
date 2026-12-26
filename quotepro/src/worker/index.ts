import { Hono } from 'hono'
import { C, Env, Fail, limit, body, later, S, track, Vars } from './core.ts'
import authR from './auth.ts'
import biz from './biz.ts'
import portal from './portal.ts'
import billing, { webhook } from './billing.ts'
import stores from './stores.ts'
import admin from './admin.ts'
import site, { contact, missing } from './site.ts'
import { daily, logError } from './cron.ts'
import { ready } from './schema.ts'

const app = new Hono<{ Bindings: Env; Variables: Vars }>()
const HOOKS = new Set(['/api/stripe/webhook', '/api/store/apple', '/api/store/google'])
const NATIVE = new Set(['capacitor://localhost', 'https://localhost'])

app.use('*', async (c, next) => {
  const url = new URL(c.req.url), origin = c.req.header('origin'), native = !!origin && NATIVE.has(origin)
  if (native && c.req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { 'access-control-allow-origin': origin!, 'access-control-allow-headers': 'content-type,authorization,x-qp,x-qp-native,x-name', 'access-control-allow-methods': 'GET,POST,PUT,DELETE', 'access-control-max-age': '86400', vary: 'origin' } })
  // CSRF: las escrituras exigen cabecera propia (fuerza preflight) y origen propio. El webhook se valida por firma.
  if (url.pathname.startsWith('/api/') && !['GET', 'HEAD', 'OPTIONS'].includes(c.req.method) && !HOOKS.has(url.pathname)) {
    if (!c.req.header('x-qp') || (origin && origin !== url.origin && !native)) return c.json({ error: 'csrf' }, 403)
  }
  if (!/^\/(app|sw\.js|manifest|precache|favicon|\.well-known)/.test(url.pathname)) await ready(c.env)
  await next()
  const h = c.res.headers, file = h.get('content-security-policy')
  h.set('x-content-type-options', 'nosniff'); h.set('referrer-policy', url.pathname.startsWith('/p/') || url.pathname.startsWith('/app') ? 'no-referrer' : 'strict-origin-when-cross-origin'); h.set('x-frame-options', 'DENY')
  h.set('permissions-policy', 'camera=(self), geolocation=(), microphone=()'); h.set('cross-origin-opener-policy', 'same-origin')
  if (url.protocol === 'https:') h.set('strict-transport-security', 'max-age=31536000; includeSubDomains')
  if (!file) h.set('content-security-policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; worker-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'")
  if (url.pathname.startsWith('/api/') && !h.has('cache-control')) h.set('cache-control', 'no-store')
  if (native) { h.set('access-control-allow-origin', origin!); h.append('vary', 'origin') }
})
app.onError((e, c) => {
  if (e instanceof Fail) return c.json({ error: e.code, ...e.extra }, e.status)
  const msg = String((e as Error).message ?? e)
  if (/accepted_locked|version_locked|issued_locked/.test(msg)) return c.json({ error: /(\w+_locked)/.exec(msg)![1] }, 409)
  if (/FOREIGN KEY|UNIQUE constraint/.test(msg)) return c.json({ error: 'conflict_data' }, 409)
  console.error(c.req.method, new URL(c.req.url).pathname.replace(/^(\/api\/p\/)[^/]+/, '$1…'), e)
  c.executionCtx.waitUntil(logError(c, 'server', msg, `${c.req.method} ${new URL(c.req.url).pathname.replace(/^(\/api\/p\/)[^/]+/, '$1…')}\n${(e as Error).stack ?? ''}`).catch(() => {}))
  return c.json({ error: 'internal' }, 500)
})
app.get('/api/health', async (c) => c.json({ ok: !!(await c.env.DB.prepare('SELECT 1 x').first()), configured: (c.env.APP_SECRET?.length ?? 0) >= 32 }))
app.route('/api/auth', authR)
app.route('/api/p', portal)
app.route('/api/billing', billing)
app.route('/api/store', stores)
app.route('/api/admin', admin)
app.post('/api/stripe/webhook', (c) => webhook(c))
app.post('/api/contact', (c) => contact(c))
const EVENTS = new Set(['register_view', 'use_pdf', 'use_scenario', 'use_template', 'use_packages', 'use_catalog', 'use_share', 'use_import', 'use_camera', 'use_offline', 'use_tool', 'install'])
app.post('/api/ev', async (c) => { await limit(c, 'ev', 120, 600); const e = String((await body(c)).event); if (EVENTS.has(e)) later(c, track(c, e)); return c.json({ ok: true }) })
app.post('/api/err', async (c) => { await limit(c, 'err', 20, 600); const b = await body(c); await logError(c, 'app', S(b.message, 2000, 'message', true)!, String(b.detail ?? '').replace(/\/p\/[^\s:]+/g, '/p/…')); return c.json({ ok: true }) })
app.route('/api', biz)
app.all('/api/*', (c) => c.json({ error: 'not_found' }, 404))

const shell = async (c: C) => {
  const res = await c.env.ASSETS.fetch(new Request(new URL('/app', c.req.url)))
  return new Response(res.body, { status: res.status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', 'x-robots-tag': 'noindex' } })
}
app.get('/app', shell); app.get('/app/*', shell); app.get('/p/:token', shell)
app.on('GET', ['/sw.js', '/manifest.webmanifest', '/precache.json', '/favicon.ico', '/.well-known/*'], async (c) => { const r = await c.env.ASSETS.fetch(c.req.raw); const x = new Response(r.body, r); if (/sw.js|precache/.test(c.req.path)) x.headers.set('cache-control', 'no-cache'); return x })
app.route('/', site)
app.notFound((c) => missing(c, c.req.path.startsWith('/en') ? 'en' : 'es'))

export default {
  fetch: app.fetch,
  scheduled: (_e: ScheduledController, env: Env, ctx: ExecutionContext) => ctx.waitUntil(ready(env).then(() => daily(env, env.PUBLIC_URL ?? null)).catch(async (e) => { console.error('cron', e); await logError({ env }, 'cron', String(e?.message ?? e)) })),
} satisfies ExportedHandler<Env>
