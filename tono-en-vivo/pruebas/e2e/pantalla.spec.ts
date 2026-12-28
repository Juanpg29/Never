import { expect, test, type Page } from '@playwright/test';
import { abrirLider, acorde, C, tonalidad, bajo, conexion, conMidi, pulsar, soltar, unir } from './ayuda';

/** Nada se corta, nada se desborda y ningún texto grande queda tapado. */
async function cabe(p: Page, nombre: string) {
  await p.waitForTimeout(120);
  const r = await p.evaluate(() => {
    const v = { w: innerWidth, h: innerHeight };
    const malos = [...document.querySelectorAll('.lectura .ajustado')].flatMap((caja) => {
      const c = caja.getBoundingClientRect();
      const t = caja.firstElementChild!.getBoundingClientRect();
      return t.left < c.left - 1 || t.right > c.right + 1 || t.top < c.top - 1 || t.bottom > c.bottom + 1 || c.right > v.w + 1 || c.bottom > v.h + 1
        ? [`${caja.textContent}: texto ${t.width.toFixed()}×${t.height.toFixed()} en ${c.width.toFixed()}×${c.height.toFixed()}`] : [];
    });
    const d = document.documentElement;
    for (const el of document.querySelectorAll('.barra > *, .local > *, .lectura h2, .lectura p')) {
      const c = el.getBoundingClientRect();
      if (c.left < -1 || c.right > v.w + 1 || c.top < -1 || c.bottom > v.h + 1) malos.push(`fuera de pantalla: ${el.textContent}`);
    }
    return { malos, desborda: d.scrollWidth > v.w || d.scrollHeight > v.h };
  });
  expect(r, nombre).toEqual({ malos: [], desborda: false });
}

const LARGOS: [string, number[]][] = [
  ['Fa♯ séptima mayor con once aumentada', [42, 58, 61, 65, 72]],
  ['Do séptima mayor sobre Mi', [40, 55, 60, 64, 71]],
  ['Si♭ menor séptima sobre La♭', [44, 58, 61, 65, 68]],
];
const TAMANOS = [[320, 568], [390, 844], [568, 320], [844, 390], [768, 1024]] as const;

test('acordes largos con bajo caben desde 320 px, en vertical y horizontal', async ({ browser }) => {
  const { lider, enlace } = await abrirLider(browser);
  const p = await unir(browser, enlace);
  for (const vista of ['Vista completa', 'Tono base', 'Acordes', 'Bajo']) {
    await p.setViewportSize({ width: 390, height: 844 });
    await p.getByRole('button', { name: 'Mi vista' }).click();
    await p.locator('dialog').getByText(vista, { exact: true }).click();
    await p.keyboard.press('Escape');
    for (const [, notas] of LARGOS) {
      await pulsar(lider, ...notas);
      await expect(acorde(p)).toContainText('Ahora');
      for (const [width, height] of TAMANOS) {
        await p.setViewportSize({ width, height });
        await cabe(p, `${vista} ${width}×${height} ${await acorde(p).innerText()}`);
      }
      await soltar(lider, ...notas);
      await expect(acorde(p)).toContainText('Anterior');
    }
  }
});

test('con aviso de prueba, instrumento transpuesto y teclado desconectado, nada se corta a 320 px', async ({ browser }) => {
  const { lider, enlace } = await abrirLider(browser);
  const p = await unir(browser, enlace, { viewport: { width: 320, height: 568 } });
  await p.getByRole('button', { name: 'Mi vista' }).click();
  await p.locator('dialog').getByRole('radio', { name: /trompeta/ }).check({ force: true });
  await p.keyboard.press('Escape');
  await lider.getByText('Probar sin teclado').click();
  await lider.getByRole('button', { name: 'Activar modo Prueba' }).click();
  await lider.getByRole('button', { name: 'Do con bajo en Mi' }).click();
  await expect(acorde(p)).toContainText('Re con bajo en');
  await expect(p.locator('.etiqueta')).toHaveText('Prueba');
  await cabe(p, 'prueba');
  await conMidi(lider, 'desconectar');
  await lider.getByRole('button', { name: 'Salir del modo Prueba' }).click();
  await expect(conexion(p)).toHaveText('Teclado desconectado');
  await cabe(p, 'desconectado');
});

test('cada músico ajusta su vista sin cambiar la sala', async ({ browser }) => {
  const { lider, enlace } = await abrirLider(browser);
  const trompeta = await unir(browser, enlace);
  const bajista = await unir(browser, enlace);
  await trompeta.getByRole('button', { name: 'Mi vista' }).click();
  await trompeta.locator('dialog').getByRole('radio', { name: /trompeta/ }).check({ force: true });
  await trompeta.keyboard.press('Escape');
  await lider.keyboard.press('t');
  await pulsar(lider, ...C);
  await expect(acorde(trompeta)).toContainText('Re mayor');
  await expect(tonalidad(trompeta)).toContainText('Re mayor');
  // El tono de concierto siempre queda a la vista.
  await expect(trompeta.getByTestId('ajuste')).toContainText('Do');
  await expect(acorde(bajista)).toContainText('Do mayor');
  await expect(bajo(bajista)).toContainText('Do · C');
  await cabe(trompeta, 'trompeta');
  // La preferencia se conserva al volver a entrar.
  await trompeta.reload();
  await expect(acorde(trompeta)).toContainText('Re mayor');
});

test('volver a la pestaña vuelve a pedir la pantalla encendida y comprueba la conexión', async ({ browser }) => {
  const { lider, enlace } = await abrirLider(browser);
  const c = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await c.addInitScript(() => {
    const w = window as unknown as { __bloqueos: number; __oculta: boolean };
    w.__bloqueos = 0;
    w.__oculta = false;
    Object.defineProperty(document, 'visibilityState', { get: () => (w.__oculta ? 'hidden' : 'visible') });
    Object.defineProperty(navigator, 'wakeLock', { value: { request: () => {
      w.__bloqueos++;
      const b = Object.assign(new EventTarget(), { released: false, release: () => Promise.resolve() });
      // Como en un navegador real: al ocultarse la página, el bloqueo se pierde.
      document.addEventListener('visibilitychange', () => { if (w.__oculta && !b.released) { b.released = true; b.dispatchEvent(new Event('release')); } });
      return Promise.resolve(b);
    } } });
  });
  const p = await c.newPage();
  await p.goto(enlace);
  await p.getByRole('button', { name: 'Teclado', exact: true }).click();
  await expect(conexion(p)).toHaveText('En vivo');
  const antes = await p.evaluate(() => (window as unknown as { __bloqueos: number }).__bloqueos);
  expect(antes).toBeGreaterThan(0);
  const ver = (oculta: boolean) => p.evaluate((o) => { (window as unknown as { __oculta: boolean }).__oculta = o; document.dispatchEvent(new Event('visibilitychange')); }, oculta);
  await ver(true);
  await pulsar(lider, ...C);
  await ver(false);
  await expect(acorde(p)).toContainText('Do mayor');
  await expect.poll(() => p.evaluate(() => (window as unknown as { __bloqueos: number }).__bloqueos)).toBeGreaterThan(antes);
});
