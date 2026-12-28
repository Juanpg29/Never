import { expect, test } from '@playwright/test';
import { abrirLider, C, F, G7, tocar } from './ayuda';

test('los doce agentes trabajan sobre lo que se toca y se actualizan solos', async ({ browser }) => {
  const { lider } = await abrirLider(browser);
  const externas: string[] = [];
  lider.on('request', (r) => { if (!r.url().startsWith('http://localhost') && !r.url().startsWith('blob:')) externas.push(r.url()); });
  const mesa = lider.locator('dialog[open]');
  await lider.getByRole('button', { name: 'Consultar a los 12 agentes' }).click();
  await expect(mesa).toContainText('Toque unos acordes');
  for (const n of [C, F, G7, C]) await tocar(lider, n, 450);
  await expect(mesa.locator('.agentes section')).toHaveCount(12);
  await expect(mesa.getByTestId('agente-armonia')).toContainText('C – F – G7 – C');
  // Con el diálogo abierto, seguir tocando los actualiza.
  await tocar(lider, [38, 57, 62, 65], 450);
  await expect(mesa.getByTestId('agente-armonia')).toContainText('C – F – G7 – C – Dm');
  // Con bemoles y en un teléfono angosto, nada se sale.
  await tocar(lider, [46, 58, 62, 65], 450);
  await tocar(lider, [41, 56, 60, 65], 450);
  await expect(mesa.getByTestId('agente-armonia')).toContainText('Fm');
  await lider.setViewportSize({ width: 360, height: 740 });
  expect(await mesa.evaluate((d) => d.scrollWidth - d.clientWidth)).toBeLessThanOrEqual(0);
  expect(externas).toEqual([]);
});
