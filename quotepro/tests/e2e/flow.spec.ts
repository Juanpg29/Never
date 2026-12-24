import { expect, test } from '@playwright/test'
import { PASS, visitor, watch } from './kit.ts'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
const S = process.env.SHOTS
test('del registro al cobro: cuenta, primera cotización, firma del cliente, factura y pago', async ({ page, browser }, info) => {
  test.setTimeout(120_000)
  const errs = watch(page), email = `flow-${randomUUID()}@example.com`, shot = async (n: string, p = page) => { if (S) await p.screenshot({ path: `${S}/${info.project.name}-${n}.png`, fullPage: true }) }
  await page.setExtraHTTPHeaders({ 'cf-connecting-ip': '10.9.' + ((Math.random() * 250) | 0) + '.1' })
  await page.goto('/app/register'); await shot('01-registro')
  await page.getByLabel('Tu nombre').fill('Lucía Prueba'); await page.getByLabel('Nombre de tu empresa').fill('Cocinas Prueba'); await page.getByLabel('Correo').fill(email); await page.getByLabel('Contraseña', { exact: true }).fill(PASS); await page.getByRole('checkbox').check(); await page.getByRole('button', { name: 'Crear cuenta' }).click()
  await expect(page.getByText(/^([A-Z2-9]{4}-){5}/)).toBeVisible({ timeout: 20_000 }); await page.getByRole('checkbox').check(); await page.getByRole('button', { name: 'Continuar' }).click()
  await shot('02-inicio-guiado'); const t0 = Date.now()
  await page.getByLabel('¿A qué te dedicas?').selectOption({ label: 'Remodelación' }); await page.getByRole('button', { name: 'Ver mi primera cotización' }).click()
  await expect(page).toHaveURL(/\/quotes\//); await expect(page.getByLabel('Concepto').first()).not.toHaveValue(''); await page.getByLabel('Título').fill('Cocina de prueba')
  const n = await page.getByLabel('Precio unitario').count(); for (let i = 0; i < n; i++) await page.getByLabel('Precio unitario').nth(i).fill('100.10')
  await expect(page.getByTestId('save-state')).toHaveAttribute('data-state', 'saved', { timeout: 15_000 }); await shot('03-editor')
  await page.getByRole('button', { name: 'Enviar', exact: true }).click(); const link = await page.getByTestId('link').inputValue(); expect(Date.now() - t0).toBeLessThan(60_000); await shot('04-enviar')
  await page.getByRole('button', { name: 'QR' }).click(); await expect(page.getByRole('img', { name: 'Código QR del enlace' })).toBeVisible(); await page.getByRole('button', { name: 'Cerrar', exact: true }).click()
  // cliente, sin cuenta
  const c = await visitor(browser, info.project.name === 'mobile' ? { viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true } : {}), cerr = watch(c); await c.goto(link); await expect(c.getByRole('heading', { name: 'Cocina de prueba' })).toBeVisible(); await shot('05-portal', c)
  await c.getByRole('button', { name: 'Preguntar o pedir cambios' }).click(); await c.getByLabel('Mensaje').fill('¿Incluye la instalación?'); await c.getByRole('button', { name: 'Enviar pregunta' }).click(); await expect(c.getByText('¿Incluye la instalación?')).toBeVisible()
  await c.getByRole('button', { name: 'Aceptar cotización' }).first().click(); await c.getByLabel('Tu nombre completo').fill('Ana Cliente'); await c.getByRole('dialog').getByRole('checkbox').check(); await shot('06-aceptar', c); await c.getByRole('dialog').getByRole('button', { name: /^Aceptar/ }).click(); await expect(c.getByText('Aceptada por Ana Cliente')).toBeVisible(); await shot('07-aceptada', c)
  const [d] = await Promise.all([c.waitForEvent('download'), c.getByRole('button', { name: 'Descargar PDF' }).click()]); const b = readFileSync(await d.path()); expect(b.subarray(0, 5).toString()).toBe('%PDF-'); expect(b.length).toBeGreaterThan(8000); if (S) await d.saveAs(`${S}/${info.project.name}-cotizacion.pdf`)
  // la empresa lo ve
  await page.reload(); await expect(page.getByText('Ana Cliente').first()).toBeVisible(); await expect(page.getByText('¿Incluye la instalación?')).toBeVisible(); await shot('08-seguimiento'); await page.goto('/app'); await expect(page.getByText('Aceptada').first()).toBeVisible(); await shot('09-inicio')
  expect(errs).toEqual([]); expect(cerr).toEqual([]); await c.context().close()
})
