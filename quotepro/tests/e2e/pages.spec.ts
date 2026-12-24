import { expect, test, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { account, overflow, post, visitor, watch } from './kit.ts'
import { randomUUID } from 'node:crypto'
const S = process.env.SHOTS
const check = async (page: Page, name: string, project: string) => {
  await page.waitForLoadState('networkidle'); await page.evaluate(() => document.fonts.ready)
  if (S) await page.screenshot({ path: `${S}/p-${project}-${name}.png`, fullPage: true })
  expect.soft(await overflow(page), name + ': desbordamiento horizontal').toEqual([])
  const r = await new AxeBuilder({ page: page as any }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  expect.soft(r.violations.map((v) => `${name}: ${v.id} → ${v.nodes.slice(0, 2).map((n) => n.target + ' ' + (n.any[0]?.message ?? '')).join(' | ')}`)).toEqual([])
}
const doc = (o = {}) => ({ v: 1, currency: 'USD', title: 'Remodelación de baño', issueDate: '2026-12-01', expiryDate: '2099-01-01', items: [{ id: 'a1', name: 'Mano de obra', qty: '10', unit: 'h', price: '55', cost: '30', kind: 'labor', taxable: true }, { id: 'a2', name: 'Azulejo porcelánico', qty: '12', unit: 'm²', price: '38.50', cost: '22', kind: 'material', taxable: true }, { id: 'a3', name: 'Espejo con luz', qty: '1', price: '180', cost: '110', kind: 'material', optional: true, taxable: true }], taxes: [{ name: 'IVA', rate: '16' }], ...o })
for (const scheme of ['light', 'dark'] as const) for (const lang of scheme === 'light' ? ['es', 'en'] : ['es']) test(`app ${lang} ${scheme}: todas las pantallas sin errores, desbordes ni fallos de accesibilidad`, async ({ page }, info) => {
  test.setTimeout(150_000); await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' }); const errs = watch(page)
  await page.addInitScript((l) => { localStorage.setItem('qp-lang', l); (globalThis as any).__i18n = [] }, lang); await account(page, { plan: 'enterprise', lang })
  const c = randomUUID(), q = randomUUID(), i = randomUUID(); await post(page, '/clients/' + c, { name: 'Ana Ruiz', company: 'Casa Ruiz', email: 'ana@example.com', phone: '+1 555 010 0000', tags: ['baños'] }, 'PUT'); await post(page, '/catalog/' + randomUUID(), { name: 'Azulejo', price: '38.5', cost: '22', category: 'Material' }, 'PUT'); await post(page, '/tasks/' + randomUUID(), { title: 'Llamar a Ana', due: '2026-12-20', client_id: c }, 'PUT')
  await post(page, '/quotes/' + q, { doc: doc(), client_id: c }, 'PUT'); await post(page, `/quotes/${q}/send`, { rev: 1 }); await post(page, `/quotes/${q}/status`, { status: 'accepted', note: 'x' }); const q2 = randomUUID(); await post(page, '/quotes/' + q2, { doc: doc({ packages: [{ id: 'p1', name: 'Básica' }, { id: 'p2', name: 'Premium', recommended: true }] }), client_id: c }, 'PUT')
  await post(page, '/invoices/' + i, { doc: doc(), client_id: c }, 'PUT'); await post(page, `/invoices/${i}/issue`); await post(page, `/invoices/${i}/payments`, { amount: 20000, method: 'Zelle', paid_on: new Date().toISOString().slice(0, 10) })
  const tag = `${info.project.name}-${lang}-${scheme}`
  for (const [n, p] of [['inicio', ''], ['cotizaciones', '/quotes'], ['editor', '/quotes/' + q2], ['aceptada', '/quotes/' + q], ['clientes', '/clients'], ['cliente', '/clients/' + c], ['facturas', '/invoices'], ['factura', '/invoices/' + i], ['catalogo', '/catalog'], ['tareas', '/tasks'], ['informes', '/reports'], ['ajustes', '/settings'], ['plan', '/settings/billing'], ['cotizar', '/settings/quotes'], ['auto', '/settings/auto'], ['sucursales', '/settings/branches'], ['referidos', '/settings/refer'], ['ayuda', '/settings/help'], ['equipo', '/settings/team'], ['cuenta', '/settings/account']] as const) { await page.goto('/app' + p); await expect(page.locator('h1').first()).toBeVisible(); await check(page, n, tag) }
  if (lang === 'en') expect.soft(await page.evaluate(() => [...new Set((globalThis as any).__i18n)])).toEqual([])
  expect(errs).toEqual([])
})
test('sitio público, portal y acceso', async ({ page, browser }, info) => {
  test.setTimeout(150_000); const errs = watch(page)
  for (const p of ['/es', '/en', '/es/precios', '/en/pricing', '/es/ayuda', '/es/contacto', '/es/privacidad', '/es/terminos', '/es/blog', '/app/login', '/app/register', '/app/forgot']) { const r = await page.goto(p); expect.soft([p, r!.status()]).toEqual([p, 200]); await check(page, p.replaceAll('/', '_'), info.project.name) }
  const links = new Set<string>(), seen = new Set<string>(); const todo = ['/es', '/en']; while (todo.length) { const u = todo.pop()!; if (seen.has(u)) continue; seen.add(u); const r = await page.request.get(u); if (r.status() !== 200) links.add(`${u} ${r.status()}`); if (/^\/(es|en)/.test(u) && (r.headers()['content-type'] ?? '').includes('html')) for (const m of (await r.text()).matchAll(/href="(\/[^"#?]*)/g)) if (!seen.has(m[1])) todo.push(m[1]) }
  expect.soft([...links]).toEqual([]); expect(errs).toEqual([]); console.log(`${seen.size} enlaces internos revisados`)
  await account(page, { plan: 'business' }); const q = randomUUID(); await post(page, '/quotes/' + q, { doc: doc({ packages: [{ id: 'p1', name: 'Básica' }, { id: 'p2', name: 'Premium', recommended: true }] }) }, 'PUT'); const url = (await post(page, `/quotes/${q}/send`, { rev: 1 })).url
  const v = await visitor(browser, { viewport: page.viewportSize()! }); await v.goto(url); await expect(v.getByRole('heading', { name: 'Remodelación de baño' })).toBeVisible(); await check(v, 'portal', info.project.name); await v.context().close()
})
