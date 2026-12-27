/** Servidor de pruebas: Worker real (wrangler dev), base D1 local nueva y un Stripe simulado. */
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { generateKeyPairSync } from 'node:crypto'
export const PORT = Number(process.env.QP_PORT ?? 8788), MOCK = PORT + 100
export const VARS = { APP_SECRET: 'test-only-secret-0123456789-0123456789', ADMIN_SETUP_CODE: 'test-setup-code', STRIPE_KEY: 'sk_live_mock', STRIPE_WEBHOOK_SECRET: 'whsec_test', STRIPE_API: `http://127.0.0.1:${MOCK}`, RESEND_KEY: 're_mock', MAIL_FROM: 'QuotePro <test@example.com>', MAIL_API: `http://127.0.0.1:${MOCK}/mail`, BREVO_API: `http://127.0.0.1:${MOCK}/brevo`, PUBLIC_URL: `http://127.0.0.1:${PORT}` }
const der = (k: any) => k.privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64'), jws = (o: any) => ['{}', JSON.stringify(o), 'x'].map((x) => Buffer.from(x).toString('base64url')).join('.')
const f0 = (l: any[]) => l.findLast((x) => x.method === 'POST' && x.path === 'webhook_endpoints')?.body.url
export async function start() {
  const keys = { APPLE_KEY: der(generateKeyPairSync('ec', { namedCurve: 'P-256' })), APPLE_KEY_ID: 'K1', APPLE_ISSUER: 'iss', APPLE_BUNDLE: 'app.quotepro.mobile', APPLE_API: `http://127.0.0.1:${MOCK}/apple`, APPLE_SANDBOX_API: `http://127.0.0.1:${MOCK}/apple-sandbox`, GOOGLE_SA: JSON.stringify({ client_email: 'sa@example.com', private_key: der(generateKeyPairSync('rsa', { modulusLength: 2048 })) }), GOOGLE_PACKAGE: 'app.quotepro.mobile', GOOGLE_API: `http://127.0.0.1:${MOCK}/google`, STORE_FEE: '15' }, stores: Record<string, any> = {}
  const dir = mkdtempSync(join(tmpdir(), 'qp-')), env = { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false' }
  const log: any[] = [], prices: Record<string, any> = {}
  const mock = createServer((q, s) => {
    let b = ''; q.on('data', (x) => (b += x)); q.on('end', () => {
      const end = (o: any, code = 200) => { s.writeHead(code, { 'content-type': 'application/json' }); s.end(JSON.stringify(o)) }
      if (q.url === '/_log') return end(log)
      if (q.url === '/_store') { const o = JSON.parse(b); stores[o.key] = o.value; return end({}) }
      const ap = q.url!.match(/^\/apple(-sandbox)?\/inApps\/v1\/subscriptions\/(\d+)$/)
      if (ap) { log.push({ path: 'apple', auth: q.headers.authorization }); const s = stores[ap[2]]; return !s || !!s.sandbox !== !!ap[1] ? end({}, 404) : end({ bundleId: s.bundle ?? 'app.quotepro.mobile', data: [{ lastTransactions: [{ originalTransactionId: s.orig ?? ap[2], status: s.status, signedTransactionInfo: jws(s.tx), signedRenewalInfo: jws({ autoRenewStatus: s.renew ?? 1 }) }] }] }) }
      if (q.url === '/google/token') return end({ access_token: 'g', expires_in: 3600 })
      const go = q.url!.match(/\/tokens\/([\w.-]+?)(:acknowledge)?$/)
      if (go && q.url!.startsWith('/google/')) { if (go[2]) { log.push({ path: 'google-ack', body: go[1] }); return end({}) } const s = stores[go[1]]; return s ? end(s) : end({}, 404) }
      const f = q.url === '/mail' || q.url === '/brevo' ? JSON.parse(b) : Object.fromEntries(new URLSearchParams(b)), p = q.url!.replace('/v1/', '')
      log.push({ method: q.method, path: p, body: f, idem: q.headers['idempotency-key'] })
      if (q.url === '/brevo') return q.headers['api-key'] === 'xkeysib-buena' ? end({ messageId: 'm' }, 201) : q.headers['api-key'] === 'xkeysib-ip' ? end({ message: 'We have detected you are using an unrecognised IP address 1.2.3.4' }, 401) : end({ message: 'Key not found' }, 401)
      if (p === 'account') return /mala/.test(q.headers.authorization!) ? end({ error: { type: 'invalid_request_error', message: 'Invalid API Key provided' } }, 401) : end({ id: 'acct_1', charges_enabled: !/nocobra/.test(q.headers.authorization!) })
      if (p.startsWith('webhook_endpoints')) return q.method === 'GET' ? end({ data: [{ id: 'we_viejo', url: f0(log), metadata: { app: 'quotepro' } }, { id: 'we_ajeno', url: 'https://otra.example', metadata: {} }] }) : q.method === 'POST' ? end({ id: 'we_nuevo', url: f.url, secret: 'whsec_test' }) : end({ deleted: true })
      if (p === 'billing_portal/configurations') return end({ id: 'bpc_1' })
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
  const p = spawn('npx', ['wrangler', 'dev', ...(process.env.QP_CONFIG ? ['-c', process.env.QP_CONFIG] : []), '--port', String(PORT), '--inspector-port', '0', '--test-scheduled', '--persist-to', dir, '--log-level', 'error', '--env-file', '/dev/null', ...Object.entries({ ...VARS, ...keys }).flatMap(([k, v]) => ['--var', `${k}:${v}`])], { env, detached: true, stdio: process.env.QP_LOG ? 'inherit' : 'ignore' })
  const stop = async () => { mock.close(); try { process.kill(-p.pid!, 'SIGTERM') } catch {} await new Promise((r) => setTimeout(r, 800)); rmSync(dir, { recursive: true, force: true }) }
  for (let i = 0; i < 120; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/api/health`)).ok) return { dir, stop } } catch {} await new Promise((r) => setTimeout(r, 500)) }
  await stop(); throw new Error('el servidor no arrancó')
}
/** Punto de entrada de vitest (globalSetup) */
export default async function ({ provide }: any) { const s = await start(); provide('dir', s.dir); return s.stop }
if (process.argv[1]?.endsWith('tests/server.ts')) { const s = await start(); console.log('ready', s.dir); for (const e of ['SIGINT', 'SIGTERM'] as const) process.on(e, () => s.stop().then(() => process.exit(0))); setInterval(() => {}, 1e6) }
