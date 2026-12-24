import { expect, type Page, type Browser } from '@playwright/test'
import { createHash, pbkdf2Sync, randomUUID } from 'node:crypto'
export const PASS = 'una frase larga de prueba'
export const deriveKey = (email: string, p = PASS) => pbkdf2Sync(p.normalize('NFKC'), createHash('sha256').update('quotepro:' + email).digest(), 600_000, 32, 'sha256').toString('hex')
const ip = () => `10.${[1, 2, 3].map(() => (Math.random() * 250) | 0).join('.')}`
export const post = (p: Page, path: string, data: any = {}, method = 'POST') => p.evaluate(async ([path, data, method]) => { const r = await fetch('/api' + path, { method: method as string, headers: { 'x-qp': '1', 'content-type': 'application/json' }, body: method === 'GET' ? undefined : JSON.stringify(data) }); return r.json() }, [path, data, method] as const) as Promise<any>
/** Cuenta creada por la API (rápida) y ya con sesión en el navegador. */
export async function account(page: Page, o: { plan?: string; lang?: string; onboard?: boolean } = {}) {
  const email = `e-${randomUUID()}@example.com`; await page.context().setExtraHTTPHeaders({ 'cf-connecting-ip': ip() })
  await page.goto('/robots.txt'); const r = await post(page, '/auth/register', { email, name: 'Lucía Prueba', key: deriveKey(email), org: 'Taller Prueba', terms: true, lang: o.lang ?? 'es', tz: 'UTC' }); expect(r.ok).toBe(true)
  if (o.onboard !== false) await post(page, '/org', { onboarded: true }, 'PUT')
  if (o.plan) await grant(page, o.plan)
  return { email, recovery: r.recovery as string }
}
/** Suscripción mediante el webhook firmado, igual que en producción. */
export async function grant(page: Page, plan: string) {
  const org = (await post(page, '/auth/me', {}, 'GET')).org.id, now = Math.floor(Date.now() / 1000), raw = JSON.stringify({ id: 'evt_' + randomUUID(), type: 'customer.subscription.updated', created: now, data: { object: { id: 'sub_e2e', status: 'active', customer: 'cus_e2e' + org.slice(0, 6), cancel_at_period_end: false, metadata: { org_id: org, plan }, items: { data: [{ current_period_end: now + 2592000, price: { product: 'quotepro_' + plan, unit_amount: 1999, recurring: { interval: 'month' } } }] } } } })
  const { createHmac } = await import('node:crypto'); const r = await page.request.post('/api/stripe/webhook', { data: raw, headers: { 'stripe-signature': `t=${now},v1=${createHmac('sha256', 'whsec_test').update(`${now}.${raw}`).digest('hex')}`, 'content-type': 'application/json' } }); expect(r.ok()).toBe(true)
}
export const visitor = async (b: Browser, o = {}): Promise<Page> => { const c = await b.newContext({ locale: 'es-MX', extraHTTPHeaders: { 'cf-connecting-ip': ip() }, ...o }); return c.newPage() }
export const watch = (page: Page) => { const errs: string[] = []; page.on('pageerror', (e) => errs.push('pageerror ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/status of (4\d\d|503)|ERR_INTERNET|net::/.test(m.text())) errs.push(m.text()) }); return errs }
export const overflow = (page: Page) => page.evaluate(() => { const w = document.documentElement.clientWidth; return document.documentElement.scrollWidth > w + 1 ? [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > w + 1 && !e.closest('.tablewrap,.tabs')).slice(0, 4).map((e) => e.tagName + '.' + e.className) : [] })
