/** Capturas para las tiendas, tomadas de la aplicación real con una empresa de ejemplo.
 *  Uso: QP_PORT=8790 node tests/server.ts  (en otra terminal)  y después  node scripts/store.ts */
import { chromium, type Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { randomUUID as id } from 'node:crypto'
import { account, post } from '../tests/e2e/kit.ts'
import { emptyDoc, emptyItem } from '../src/shared/quote.ts'
const base = `http://localhost:${process.env.QP_PORT ?? 8790}`, F = process.env.FORM
const forms: Record<string, any> = {
  'iphone-6.9': { viewport: { width: 440, height: 956 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  'ipad-13': { viewport: { width: 1032, height: 1376 }, deviceScaleFactor: 2, hasTouch: true },
  'android-telefono': { viewport: { width: 412, height: 824 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true },
}
const T = {
  es: { org: 'Carpintería Ejemplo', q: 'Cocina integral a medida', items: [['Muebles de cocina en encino', 'material', '1', '2400', '1450'], ['Cubierta de cuarzo', 'material', '3.2', '310', '190'], ['Instalación y ajustes', 'labor', '24', '38', '20']], pk: ['Básico', 'Completo'], opt: 'Iluminación LED bajo gabinete', clients: ['Ana Ejemplo', 'Café de Muestra', 'Luis Prueba'], others: ['Clóset principal', 'Barra para café', 'Puertas interiores'], accept: 'Ana Ejemplo', foot: 'Gracias por tu confianza.' },
  en: { org: 'Sample Woodworks', q: 'Custom kitchen cabinets', items: [['White oak kitchen cabinets', 'material', '1', '2400', '1450'], ['Quartz countertop', 'material', '3.2', '310', '190'], ['Installation and fitting', 'labor', '24', '38', '20']], pk: ['Basic', 'Complete'], opt: 'Under-cabinet LED lighting', clients: ['Ann Sample', 'Demo Coffee Shop', 'Luke Example'], others: ['Primary closet', 'Coffee bar', 'Interior doors'], accept: 'Ann Sample', foot: 'Thank you for your trust.' },
}
const b = await chromium.launch()
await Promise.all(Object.entries(forms).filter(([f]) => !F || f === F).flatMap(([form, o]) => (['es', 'en'] as const).map(async (l) => {
  const t = T[l], out = `store/${l}/${form}`; mkdirSync(out, { recursive: true })
  const c = await b.newContext({ ...o, baseURL: base, locale: l === 'es' ? 'es-MX' : 'en-US' }), p: Page = await c.newPage(); p.setDefaultTimeout(15_000)
  await account(p, { plan: 'business', lang: l }); const me = await post(p, '/auth/me', {}, 'GET')
  await post(p, '/org', { name: t.org, onboarded: true, settings: { ...(me.org.settings ?? {}), currency: 'USD', lang: l } }, 'PUT')
  const cl = t.clients.map(() => id()); for (const [i, n] of t.clients.entries()) { const r = await post(p, '/clients/' + cl[i], { name: n, class: 'active' }, 'PUT'); if (r.error) throw new Error(JSON.stringify(r)) }
  const pk = t.pk.map((name, i) => ({ id: 'p' + i, name, recommended: i === 1 }))
  const main = emptyDoc({ title: t.q, currency: 'USD', lang: l, packages: pk, items: [...t.items.map(([name, kind, qty, price, cost]) => emptyItem({ name, kind: kind as any, qty, price, cost })), emptyItem({ name: t.opt, qty: '1', price: '180', cost: '95', kind: 'material', pkgs: ['p1'] })], deposit: { type: 'pct', value: '40' }, look: { color: '#7A4B2A', foot: t.foot } } as any)
  const mk = async (doc: any, client: string, send = true) => { const q = id(), r = await post(p, '/quotes/' + q, { doc, client_id: client }, 'PUT'); if (!r.rev) throw new Error(JSON.stringify(r)); const s = send ? await post(p, `/quotes/${q}/send`, { rev: r.rev }) : null; return { q, token: s?.url?.split('/p/')[1] as string } }
  const m = await mk(main, cl[0]), mult = [1, 0.6, 1.8]
  for (const [i, title] of t.others.entries()) { const q = await mk(emptyDoc({ title, currency: 'USD', lang: l, items: [emptyItem({ name: title, qty: '1', price: String(900 * mult[i]), cost: String(520 * mult[i]), kind: 'material' })], sign: false } as any), cl[i], i < 2); if (i === 1) await post(p, `/p/${q.token}/accept`, { name: t.clients[1], consent: true, version: 1 }).then((r: any) => { if (r.error) throw new Error(JSON.stringify(r)) }) }
  const shot = async (n: string) => { await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(900); await p.screenshot({ path: `${out}/${n}.png` }) }
  await p.goto('/app'); await shot('1-inicio')
  await p.goto(`/app/quotes/${m.q}`); await shot('2-cotizacion')
  await p.goto(`/p/${m.token}`); await shot('3-portal')
  await p.goto('/app/quotes'); await shot('4-lista')
  await p.goto('/app/clients'); await shot('5-clientes'); await c.close()
})))
await b.close()
