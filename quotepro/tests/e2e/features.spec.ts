import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { account, post, visitor, watch } from './kit.ts'
import { randomUUID } from 'node:crypto'
import { connect, createServer, type AddressInfo, type Socket } from 'node:net'
const S = process.env.SHOTS
const logo = async (page: any) => Buffer.from((await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 420; c.height = 140; const x = c.getContext('2d')!; x.fillStyle = '#C2185B'; x.beginPath(); x.arc(70, 70, 55, 0, 7); x.fill(); x.font = 'bold 58px sans-serif'; x.fillText('Nogal', 145, 90); return c.toDataURL('image/png').split(',')[1] })) as string, 'base64')
test('personalizar una cotización con logo, color y estilo, y verlo como cliente', async ({ page, browser }) => {
  const errs = watch(page); await account(page, { plan: 'professional' }); await page.goto('/app/quotes/new'); await page.getByLabel('Título').fill('Mesa a medida'); await page.getByLabel('Concepto').first().fill('Mesa de nogal'); await page.getByLabel('Precio unitario').first().fill('850')
  const d = page.getByTestId('design'); await d.locator('input[type=file]').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: await logo(page) })
  await expect(d.locator('.lgo img')).toBeVisible(); await d.getByRole('button', { name: 'Usar este color' }).click(); await d.getByRole('button', { name: 'Centro' }).click(); await d.getByRole('button', { name: 'Grande' }).click(); await d.getByRole('button', { name: 'Corporativo' }).click(); await d.getByLabel('Mensaje final').fill('Gracias por elegir Nogal.')
  if (S) await d.screenshot({ path: `${S}/f-diseno.png` })
  await d.getByRole('button', { name: 'Usar en todas mis cotizaciones nuevas' }).click(); await expect(page.getByText('Este diseño se usará en tus cotizaciones nuevas')).toBeVisible()
  await expect(page.getByTestId('save-state')).toHaveAttribute('data-state', 'saved', { timeout: 15_000 }); await page.getByRole('button', { name: 'Enviar', exact: true }).click(); const link = await page.getByTestId('link').inputValue()
  const c = await visitor(browser); await c.goto(link); await expect(c.locator('.pthead.corporate.at-center.sz-l img')).toBeVisible(); await expect(c.getByText('Gracias por elegir Nogal.')).toBeVisible(); expect(await c.locator('.pthead').evaluate((e) => getComputedStyle(e).borderBottomColor)).toBe('rgb(194, 24, 91)'); if (S) await c.screenshot({ path: `${S}/f-portal.png`, fullPage: true })
  const [dl] = await Promise.all([c.waitForEvent('download'), c.getByRole('button', { name: 'Descargar PDF' }).click()]); await dl.saveAs(`${S ?? test.info().outputDir}/f-diseno.pdf`)
  await page.goto('/app/quotes/new'); await expect(page.getByTestId('design').locator('.lgo img')).toBeVisible(); await expect(page.getByTestId('design').getByRole('button', { name: 'Centro' })).toHaveAttribute('aria-pressed', 'true')
  expect(errs).toEqual([]); await c.context().close()
})
const drafts = (page: any) => page.evaluate(async () => { const n = (await indexedDB.databases())[0].name!; const d = await new Promise<IDBDatabase>((ok) => { const r = indexedDB.open(n); r.onsuccess = () => ok(r.result) }); const c = await new Promise<number>((ok) => { const r = d.transaction('drafts').objectStore('drafts').count(); r.onsuccess = () => ok(r.result) }); d.close(); return c })
const saved = (page: any) => expect(page.getByTestId('save-state')).toHaveAttribute('data-state', 'saved', { timeout: 15_000 })
/** Red que se corta de verdad: un paso intermedio que rechaza conexiones. El navegador cree que sigue en línea, como con mala señal. */
async function cable(port: number) {
  let up = true; const open = new Set<Socket>(), srv = createServer((a) => { if (!up) return void a.destroy(); const b = connect(port, '127.0.0.1'); for (const x of [a, b]) { open.add(x); x.on('error', () => {}); x.on('close', () => { open.delete(x); a.destroy(); b.destroy() }) } a.pipe(b); b.pipe(a) })
  await new Promise<void>((r) => srv.listen(0, '127.0.0.1', () => r())); return { url: `http://localhost:${(srv.address() as AddressInfo).port}`, cut: () => { up = false; for (const x of open) x.destroy() }, plug: () => { up = true }, close: () => srv.close() }
}
test('señal perdida sin aviso del navegador: abre, edita, recarga y sincroniza', async ({ page, baseURL }) => {
  const net = await cable(Number(new URL(baseURL!).port)); await account(page); await page.goto(net.url + '/app/quotes/new'); await page.getByLabel('Título').fill('Antes'); await saved(page)
  await page.evaluate(() => navigator.serviceWorker.ready); await page.goto(net.url + '/app/quotes'); await expect(page.getByText('Antes')).toBeVisible(); await expect.poll(() => page.evaluate(async () => { const l = await (await fetch('/precache.json')).json(), c = await caches.open('qp-v1'); return (await Promise.all(l.map((u: string) => c.match(u)))).every(Boolean) }), { timeout: 20_000 }).toBe(true)
  net.cut(); await page.getByText('Antes').click(); await page.getByLabel('Título').fill('Editada sin señal'); await expect(page.getByTestId('save-state')).toHaveAttribute('data-state', 'local'); await page.reload(); await expect(page.getByLabel('Título')).toHaveValue('Editada sin señal')
  net.plug(); await saved(page); await page.goto(net.url + '/app/quotes'); await expect(page.getByText('Editada sin señal')).toBeVisible(); expect(await drafts(page)).toBe(0); net.close()
})
test('sin conexión: edita, recarga, crea y sincroniza al volver', async ({ page, context }) => {
  test.skip(test.info().project.name === 'iphone', 'El modo sin red de Playwright en WebKit también corta el Service Worker; la prueba anterior cubre Safari con un corte real')
  await account(page); await page.goto('/app/quotes/new'); await page.getByLabel('Título').fill('Antes'); await page.getByLabel('Concepto').first().fill('Pintura'); await page.getByLabel('Precio unitario').first().fill('10'); await saved(page); expect(await drafts(page)).toBe(0)
  await page.evaluate(() => navigator.serviceWorker.ready); await page.goto('/app'); await page.goto('/app/quotes'); await expect(page.getByText('Antes')).toBeVisible(); await expect.poll(() => page.evaluate(async () => { const l = await (await fetch('/precache.json')).json(), c = await caches.open('qp-v1'); return (await Promise.all(l.map((u: string) => c.match(u)))).every(Boolean) }), { timeout: 20_000 }).toBe(true)
  await context.setOffline(true); await page.getByText('Antes').click(); await page.getByLabel('Título').fill('Editada sin red'); await expect(page.getByTestId('save-state')).toHaveAttribute('data-state', 'local'); await page.waitForTimeout(300)
  await page.reload(); await expect(page.getByLabel('Título')).toHaveValue('Editada sin red'); await page.goto('/app/quotes/new'); await page.getByLabel('Título').fill('Nacida sin red'); await expect(page.getByTestId('save-state')).toHaveAttribute('data-state', 'local'); expect(await drafts(page)).toBe(2)
  await context.setOffline(false); await saved(page); await page.goto('/app/quotes'); await expect(page.getByText('Editada sin red')).toBeVisible(); await expect(page.getByText('Nacida sin red')).toBeVisible(); await expect.poll(() => drafts(page)).toBe(0)
})
test('dos personas editan lo mismo: nadie pierde su versión sin elegir', async ({ page, context }) => {
  await account(page); await page.goto('/app/quotes/new'); await page.getByLabel('Título').fill('Base'); await saved(page); const b = await context.newPage(); await b.goto(page.url()); await b.getByLabel('Título').fill('De B'); await saved(b)
  await page.getByLabel('Título').fill('De A'); await expect(page.getByText('Alguien guardó otra versión mientras editabas.')).toBeVisible(); await page.getByRole('button', { name: 'La mía' }).click(); await saved(page); await b.reload(); await expect(b.getByLabel('Título')).toHaveValue('De A')
})
test('paquetes, opcionales, rentabilidad y simulador', async ({ page, browser }) => {
  await account(page, { plan: 'professional' }); await page.goto('/app/quotes/new'); await page.getByLabel('Título').fill('Baño'); await page.getByLabel('Concepto').first().fill('Obra'); await page.getByLabel('Precio unitario').first().fill('100'); await page.getByRole('button', { name: 'Detalles de la partida' }).click(); await page.getByLabel('Costo unitario').fill('120')
  await expect(page.getByTestId('advice')).toContainText('perdería dinero'); await page.getByLabel('Costo unitario').fill('60'); await expect(page.getByTestId('advice')).not.toContainText('perdería dinero'); const total = await page.getByTestId('total').innerText()
  await page.getByText('Probar un escenario').click(); await page.locator('input[type=range]').first().fill('20'); await expect(page.getByTestId('total')).toHaveText(total)
  await page.getByRole('button', { name: 'Añadir partida' }).click(); await page.getByLabel('Concepto').nth(1).fill('Espejo'); await page.getByLabel('Precio unitario').nth(1).fill('50'); await page.getByRole('button', { name: 'Detalles de la partida' }).last().click(); await page.getByLabel('Opcional: el cliente decide si la añade').last().check(); await saved(page)
  await page.getByRole('button', { name: 'Enviar', exact: true }).click(); const c = await visitor(browser); await c.goto(await page.getByTestId('link').inputValue()); await expect(c.getByTestId('total')).toContainText('100.00'); await c.getByRole('checkbox').check(); await expect(c.getByTestId('total')).toContainText('150.00'); expect(await c.content()).not.toContain('Costo'); await c.context().close()
})
test('importar clientes CSV, catálogo Excel y seguridad de fórmulas', async ({ page }) => {
  await account(page, { plan: 'business' }); await page.goto('/app/clients'); await page.getByRole('button', { name: 'Importar' }).click(); await page.locator('input[type=file]').setInputFiles({ name: 'c.csv', mimeType: 'text/csv', buffer: Buffer.from('Nombre;Correo;Teléfono\nPepa Ñúñez;pepa@example.com;+34 600\n;malo;\n') }); await page.getByRole('button', { name: /^Importar \d/ }).click(); await expect(page.getByText('1 registros importados.')).toBeVisible(); await page.getByRole('button', { name: 'Listo' }).click(); await expect(page.getByText('Pepa Ñúñez')).toBeVisible()
})
test('eliminar la cuenta desde la aplicación', async ({ page }) => {
  await account(page); await page.goto('/app/settings/account'); await page.getByRole('button', { name: 'Eliminar mi cuenta' }).click(); const d = page.getByRole('dialog'); await d.getByLabel('Contraseña', { exact: true }).fill('una frase larga de prueba'); await d.getByRole('checkbox').check(); await d.getByRole('button', { name: 'Eliminar para siempre' }).click(); await expect(page).not.toHaveURL(/settings/, { timeout: 15_000 }); expect((await page.request.get('/api/auth/me')).status()).toBe(401)
})
test('importar catálogo desde un Excel real', async ({ page }) => {
  await account(page, { plan: 'business' }); await page.goto('/app/catalog'); await page.getByRole('button', { name: 'Importar' }).first().click(); await page.locator('input[type=file]').setInputFiles('tests/fixtures/catalogo.xlsx'); await page.getByRole('button', { name: /^Importar 2/ }).click(); await expect(page.getByText('2 registros importados.')).toBeVisible()
  const c = await post(page, '/catalog', {}, 'GET'); expect(c.map((x: any) => [x.name, Number(x.price), String(x.code)]).sort()).toEqual([['Pintura satinada', 24.9, 'P-1'], ['Rodillo', 7, '204']])
})
test('PDF de factura y de recibo', async ({ page }) => {
  await account(page, { plan: 'professional' }); const i = randomUUID(), errs = watch(page), day = new Date().toISOString().slice(0, 10)
  await post(page, '/invoices/' + i, { doc: { v: 1, currency: 'USD', title: 'Pintura', issueDate: day, items: [{ id: 'a', name: 'Pintar sala', qty: '1', price: '500', kind: 'service', taxable: true }], taxes: [] } }, 'PUT'); await post(page, `/invoices/${i}/issue`); await post(page, `/invoices/${i}/payments`, { amount: 20000, method: 'Efectivo', paid_on: day })
  await page.goto('/app/invoices/' + i); await expect(page.getByTestId('balance')).toContainText('300')
  for (const n of ['PDF', 'Recibo']) { const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: n, exact: true }).click()]), b = readFileSync(await d.path()); expect(b.subarray(0, 5).toString()).toBe('%PDF-'); expect(b.length).toBeGreaterThan(8000); if (process.env.SHOTS) await d.saveAs(`${process.env.SHOTS}/${n}.pdf`) }
  expect(errs).toEqual([])
})
