import { expect, test } from '@playwright/test';
import { abrirLider, acorde, bajo, C, F, G7, tocar, pulsar, tonalidad, unir } from './ayuda';

test('señales, repertorio y hoja de acordes', async ({ browser }) => {
  const { lider, enlace } = await abrirLider(browser);
  const p = await unir(browser, enlace, { viewport: { width: 320, height: 568 } });

  await lider.getByText('Agregar una canción').click();
  await lider.getByLabel('Nombre', { exact: true }).fill('Cuán grande');
  await lider.locator('aside form select').selectOption({ label: 'Do mayor · C' });
  await lider.getByRole('button', { name: 'Agregar', exact: true }).click();
  await lider.locator('.canciones').getByRole('button', { name: /^Cuán grande/ }).click();
  // La banda ve la canción y el tono antes de la primera nota.
  await expect(p.getByTestId('cancion')).toContainText('Cuán grande');
  await expect(tonalidad(p)).toContainText('Do mayor');

  await lider.keyboard.press('3');
  await expect(p.getByTestId('senal-banda')).toHaveText('Coro');
  await expect(p.getByTestId('senal-banda')).toBeHidden({ timeout: 6000 });
  await expect(p.getByTestId('cancion')).toContainText('Coro');

  for (const a of [C, F, G7, C]) await tocar(lider, a, 450);
  await lider.getByRole('button', { name: /Ver la hoja/ }).click();
  await expect(lider.getByTestId('hoja')).toContainText('Coro');
  await expect(lider.getByTestId('hoja').locator('.cifra')).toHaveText(['C', 'F', 'G7', 'C']);
  await lider.getByRole('button', { name: 'Guardar en canciones' }).click();

  // Sigue ahí al recargar.
  lider.on('dialog', (d) => void d.accept());
  await lider.reload();
  await lider.getByRole('button', { name: 'Ver Cuán grande' }).click();
  await expect(lider.getByTestId('hoja').locator('.cifra')).toHaveCount(4);
});

test('un músico lee en números', async ({ browser }) => {
  const { lider, enlace } = await abrirLider(browser);
  const p = await unir(browser, enlace);
  await p.getByRole('button', { name: 'Mi vista' }).click();
  await p.getByRole('radio', { name: /Números/ }).check({ force: true });
  await p.keyboard.press('Escape');
  await tocar(lider, C, 400);
  await pulsar(lider, 45, 57, 60, 64);
  await expect(acorde(p).locator('.cifra')).toHaveText('6m');
  await expect(acorde(p)).toContainText('La menor');
  await expect(bajo(p)).toContainText('6 · A');
});

test('la portada muestra el motor en marcha y rechaza un código falso', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.demo [data-prueba=acorde]')).toContainText('mayor', { timeout: 5000 });
  await page.getByLabel('Código de la sala').fill('ZZZZZZ');
  await page.getByRole('button', { name: 'Entrar a la sala' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
});
