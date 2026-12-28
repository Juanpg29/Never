import { expect, test } from '@playwright/test';
import { abrirLider, C, F, G7, grabar, midi, pulsar, soltar, unir } from './ayuda';

test('grabar, ver la partitura y tocarla todos juntos', async ({ browser }) => {
  const { lider, enlace } = await abrirLider(browser);
  const piano = await unir(browser, enlace);
  const sax = await unir(browser, enlace, { viewport: { width: 320, height: 568 } }, 'Saxo alto');
  await expect(lider.getByTestId('banda')).toContainText('Saxo alto');

  await grabar(lider, [C, F, G7, C]);
  const hoja = lider.locator('dialog[open]').getByTestId('partitura');
  await expect(hoja.locator('.abcjs-chord')).toHaveText(['C', 'F', 'G7', 'C']);
  await expect(hoja.locator('.abcjs-note.abcjs-v0')).toHaveCount(8);
  await lider.getByLabel('Nombre de la canción').fill('Cuatro acordes');
  const bajada = lider.waitForEvent('download');
  await lider.getByRole('button', { name: 'Descargar para MuseScore' }).click();
  expect((await bajada).suggestedFilename()).toBe('Cuatro acordes.musicxml');
  await lider.getByRole('button', { name: 'Guardar y abrir a la banda' }).click();

  // Cada uno ve su versión: dos manos en Do; melodía y acordes en La para el saxo alto.
  await expect(piano.getByTestId('partitura').locator('.abcjs-chord')).toHaveText(['C', 'F', 'G7', 'C']);
  await expect(sax.getByTestId('partitura').locator('.abcjs-chord')).toHaveText(['A', 'D', 'E7', 'A']);
  expect(await sax.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

  // Quien llega tarde también la recibe.
  const tarde = await unir(browser, enlace, {}, 'Bajo');
  await expect(tarde.getByTestId('partitura').locator('.abcjs-note')).toHaveCount(4);

  await lider.getByRole('button', { name: 'Tocar juntos' }).click();
  await expect(sax.getByTestId('cuenta')).toBeVisible();
  for (const c of ['1', '2', '3']) {
    await Promise.all([lider, piano, sax, tarde].map((p) => expect(p.locator('.atril .compas-actual')).toHaveAttribute('data-compas', c)));
  }
  await expect(sax.locator('.compas-actual')).toHaveCount(0, { timeout: 6000 });

  // Un toque en un compás lleva a todos allí.
  await lider.locator('.atril .abcjs-mm2.abcjs-note').first().click({ force: true });
  await expect(sax.locator('.compas-actual')).toHaveAttribute('data-compas', '3');

  // El músico puede mirar el acorde en vivo, y el líder cierra la partitura para todos.
  await pulsar(lider, ...C);
  await piano.getByRole('button', { name: 'Ver acorde', exact: true }).click();
  await expect(piano.getByTestId('acorde')).toContainText('Do mayor');
  await soltar(lider, ...C);
  await lider.getByRole('button', { name: 'Cerrar partitura' }).click();
  await expect(sax.getByTestId('acorde')).toBeVisible();

  // Sigue guardada y se vuelve a abrir con un toque.
  await lider.getByRole('list', { name: 'Partituras guardadas' }).getByRole('button', { name: /Cuatro acordes/ }).click();
  await expect(sax.getByTestId('partitura')).toBeVisible();
});

test('recargar la página del líder no le quita la partitura a nadie', async ({ browser }) => {
  const { lider, enlace } = await abrirLider(browser);
  const p = await unir(browser, enlace);
  await grabar(lider, [C], 200);
  await lider.getByLabel('Nombre de la canción').fill('Corta');
  await lider.getByRole('button', { name: 'Guardar y abrir a la banda' }).click();
  await expect(p.getByTestId('partitura')).toBeVisible();
  lider.on('dialog', (d) => void d.accept());
  await lider.reload();
  await expect(lider.locator('.atril')).toContainText('Corta');
  await expect(p.getByTestId('partitura')).toBeVisible();
});

test('una grabación sin notas no abre una partitura vacía', async ({ browser }) => {
  const { lider } = await abrirLider(browser);
  await midi(lider, [0xb0, 64, 0]);
  await lider.getByRole('button', { name: 'Grabar partitura' }).click();
  await lider.getByRole('button', { name: 'Terminar grabación' }).click();
  await expect(lider.getByRole('button', { name: 'Grabar partitura' })).toBeVisible();
  await expect(lider.locator('dialog[open]')).toHaveCount(0);
});

test('cada instrumento entra con su lectura, y no se vuelve a preguntar al recargar', async ({ browser }) => {
  const { lider, enlace } = await abrirLider(browser);
  const [bajo, trompeta] = await Promise.all([unir(browser, enlace, {}, 'Bajo'), unir(browser, enlace, {}, 'Trompeta')]);
  await pulsar(lider, ...C);
  await expect(bajo.locator('.vista-bajo')).toBeVisible();
  await expect(trompeta.getByTestId('acorde')).toContainText('Re mayor');
  await expect(trompeta.getByTestId('ajuste')).toContainText('Escrito para Si');
  await expect(lider.getByTestId('banda')).toContainText('Bajo');
  await expect(lider.getByTestId('banda')).toContainText('Trompeta');
  await trompeta.reload();
  await expect(trompeta.getByTestId('acorde')).toContainText('Re mayor');
  await trompeta.getByRole('button', { name: 'Mi vista' }).click();
  await trompeta.getByRole('button', { name: 'Cambiar', exact: true }).click();
  await trompeta.getByRole('button', { name: 'Voz', exact: true }).click();
  await expect(trompeta.getByTestId('acorde')).toContainText('Do mayor');
  await expect(lider.getByTestId('banda')).toContainText('Voz');
});
