import { expect, test, type Browser, type Page } from '@playwright/test';
import { acorde, C, F, tecladoFalso, type Midi } from './ayuda';

type Ventana = { __midi: Midi };
const enviar = (p: Page, id: string, ...m: number[][]) => p.evaluate(([i, ms]) => ms.forEach((b) => (window as unknown as Ventana).__midi.enviar(b, i)), [id, m] as const);
const abajo = (p: Page, id: string, n: number[], canal = 0) => enviar(p, id, ...n.map((x) => [0x90 | canal, x, 90]));
const arriba = (p: Page, id: string, n: number[]) => enviar(p, id, ...n.map((x) => [0x80, x, 0]));
async function lider(browser: Browser, antes?: () => void) {
  const contexto = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  await contexto.addInitScript(tecladoFalso);
  if (antes) await contexto.addInitScript(antes);
  const p = await contexto.newPage();
  await p.goto('/lider');
  return { contexto, p, dice: p.getByTestId('diagnostico') };
}

test('con varias entradas MIDI, la que suena es la elegida y no se pierde el primer acorde', async ({ browser }) => {
  const { p, dice } = await lider(browser, () => {
    const m = (window as unknown as Ventana).__midi;
    m.agregar('k2', 'Teclado: control'); m.agregar('k3', 'Teclado: notas');
  });
  await p.getByRole('button', { name: 'Conectar teclado' }).click();
  await expect(dice).toContainText('Veo 3 entradas');
  await abajo(p, 'k3', C);
  await expect(p.getByTestId('teclado')).toHaveText('Teclado: notas');
  await expect(acorde(p)).toContainText('C');
  await expect(dice).toContainText('Conexión correcta');
  await arriba(p, 'k3', C);
  await abajo(p, 'k3', F);
  await expect(acorde(p)).toContainText('F');
  // Ya no escucha las demás.
  await arriba(p, 'k3', F);
  await abajo(p, 'k2', C);
  await p.waitForTimeout(200);
  await expect(acorde(p)).toContainText('F');
});

test('si se quedó con una entrada que no toca, pasa a la del piano al conectarlo', async ({ browser }) => {
  const { p, dice } = await lider(browser);
  await p.getByRole('button', { name: 'Conectar teclado' }).click();
  await expect(p.getByTestId('teclado')).toHaveText('Teclado de prueba');
  await expect(dice).toContainText('Toque una tecla');
  await p.evaluate(() => (window as unknown as Ventana).__midi.agregar('p1', 'Piano nuevo'));
  await abajo(p, 'p1', C);
  await expect(p.getByTestId('teclado')).toHaveText('Piano nuevo');
  await expect(acorde(p)).toContainText('C');
});

test('con el permiso ya dado, al recargar se conecta sola', async ({ browser }) => {
  const { contexto, p } = await lider(browser);
  await expect(p.getByRole('button', { name: 'Conectar teclado' })).toBeVisible();
  await contexto.grantPermissions(['midi']);
  await p.reload();
  await expect(p.getByTestId('teclado')).toHaveText('Teclado de prueba');
  await abajo(p, 'k1', C);
  await expect(acorde(p)).toContainText('C');
});

test('teclado ocupado por otro programa: se puede reintentar', async ({ browser }) => {
  const { p, dice } = await lider(browser, () => {
    const m = (window as unknown as Ventana).__midi;
    m.desconectar(); m.agregar('o1', 'Piano ocupado', true);
  });
  await p.getByRole('button', { name: 'Conectar teclado' }).click();
  await expect(p.getByRole('alert')).toContainText('Otro programa');
  await p.evaluate(() => { (window as unknown as { __ocupado: boolean }).__ocupado = false; });
  await p.getByRole('button', { name: 'Reintentar' }).click();
  await expect(p.getByTestId('teclado')).toHaveText('Piano ocupado');
  await abajo(p, 'o1', C);
  await expect(dice).toContainText('Conexión correcta');
});

test('explica por qué no salen acordes: filtros, o un teclado que no envía notas', async ({ browser }) => {
  const { p, dice } = await lider(browser);
  await p.getByRole('button', { name: 'Conectar teclado' }).click();
  await enviar(p, 'k1', [0xfe]);
  await expect(dice).toContainText('El cable funciona, pero no llegan notas', { timeout: 15_000 });
  await p.getByText('Canales, rango y controles').click();
  await p.getByLabel('Canales que se escuchan').selectOption('3');
  await abajo(p, 'k1', C);
  await expect(dice).toContainText('Llegan notas por el canal 1');
  await p.getByRole('button', { name: 'Escuchar todo' }).click();
  await arriba(p, 'k1', C);
  await abajo(p, 'k1', C);
  await expect(acorde(p)).toContainText('C');
  await expect(dice).toContainText('Conexión correcta');
  await p.screenshot({ path: 'node_modules/.tmp/conexion.png' });
});
