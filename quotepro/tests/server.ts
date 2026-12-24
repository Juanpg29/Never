/** Servidor de pruebas: Worker real (wrangler dev), base D1 local nueva y un Stripe simulado. */
import { spawn, execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
export const PORT = Number(process.env.QP_PORT ?? 8788), MOCK = PORT + 100
export const VARS = { APP_SECRET: 'test-only-secret-0123456789-0123456789', ADMIN_SETUP_CODE: 'test-setup-code', STRIPE_KEY: 'sk_test_mock', STRIPE_WEBHOOK_SECRET: 'whsec_test', STRIPE_API: `http://127.0.0.1:${MOCK}`, RESEND_KEY: 're_mock', MAIL_FROM: 'QuotePro <test@example.com>', MAIL_API: `http://127.0.0.1:${MOCK}/mail`, PUBLIC_URL: `http://127.0.0.1:${PORT}` }
export async function start() {
  const dir = mkdtempSync(join(tmpdir(), 'qp-')), env = { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false' }
  execFileSync('npx', ['wrangler', 'd1', 'migrations', 'apply', 'DB', '--local', '--persist-to', dir], { env, stdio: 'ignore' })
  const log: any[] = [], prices: Record<string, any> = {}
  const mock = createServer((q, s) => {
    let b = ''; q.on('data', (x) => (b += x)); q.on('end', () => {
      const end = (o: any, code = 200) => { s.writeHead(code, { 'content-type': 'application/json' }); s.end(JSON.stringify(o)) }
      if (q.url === '/_log') return end(log)
      const f = q.url === '/mail' ? JSON.parse(b) : Object.fromEntries(new URLSearchParams(b)), p = q.url!.replace('/v1/', '')
      log.push({ method: q.method, path: p, body: f, idem: q.headers['idempotency-key'] })
      if (q.url === '/mail') return end({ id: 'mail' })
      if (p === 'customers') return end({ id: 'cus_' + f['metadata[org_id]'].slice(0, 8) })
      if (p === 'products' || p === 'coupons') return prices[f.id] ? end({ error: { code: 'resource_already_exists' } }, 400) : (prices[f.id] = 1, end({ id: f.id }))
      if (p === 'checkout/sessions') return end({ id: 'cs_1', url: 'https://checkout.stripe.test/cs_1' })
      if (p === 'billing_portal/sessions') return end({ url: 'https://billing.stripe.test/p' })
      const sub = p.match(/^subscriptions\/(\w+)$/)
      if (sub && q.method === 'GET') return end({ id: sub[1], items: { data: [{ id: 'si_1' }] } })
      if (sub && f['items[0][id]']) return end({ id: sub[1], status: 'active', customer: 'cus_x', cancel_at_period_end: false, metadata: { org_id: f['metadata[org_id]'], plan: f['metadata[plan]'] }, items: { data: [{ current_period_end: Math.floor(Date.now() / 1000) + 30 * 86400, price: { product: f['items[0][price_data][product]'], unit_amount: Number(f['items[0][price_data][unit_amount]']), recurring: { interval: f['items[0][price_data][recurring][interval]'] } } }] } })
      end({ id: sub?.[1] ?? 'ok' })
    })
  }).listen(MOCK, '127.0.0.1')
  const p = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--inspector-port', '0', '--test-scheduled', '--persist-to', dir, '--log-level', 'error', '--env-file', '/dev/null', ...Object.entries(VARS).flatMap(([k, v]) => ['--var', `${k}:${v}`])], { env, detached: true, stdio: process.env.QP_LOG ? 'inherit' : 'ignore' })
  const stop = async () => { mock.close(); try { process.kill(-p.pid!, 'SIGTERM') } catch {} await new Promise((r) => setTimeout(r, 800)); rmSync(dir, { recursive: true, force: true }) }
  for (let i = 0; i < 120; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/api/health`)).ok) return { dir, stop } } catch {} await new Promise((r) => setTimeout(r, 500)) }
  await stop(); throw new Error('el servidor no arrancó')
}
/** Punto de entrada de vitest (globalSetup) */
export default async function ({ provide }: any) { const s = await start(); provide('dir', s.dir); return s.stop }
if (process.argv[1]?.endsWith('tests/server.ts')) { const s = await start(); console.log('ready', s.dir); for (const e of ['SIGINT', 'SIGTERM'] as const) process.on(e, () => s.stop().then(() => process.exit(0))); setInterval(() => {}, 1e6) }
