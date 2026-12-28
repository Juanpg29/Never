import { expect, test, type Page } from '@playwright/test';
import { abrirLider, acorde, bajo, C, cable, conexion, conMidi, DO_SOBRE_MI, F, G7, invitacion, midi, pulsar, soltar, tocar, tonalidad, unir } from './ayuda';

/** Cadencia completa: la evidencia mínima para que el motor nombre Do mayor. */
async function cadencia(p: Page) {
  for (const a of [C, F, G7, C, F, G7, C]) await tocar(p, a, 420);
}

test('la banda sigue al pianista sin tocar nada', async ({ browser }) => {
  const { lider, enlace } = await abrirLider(browser);
  // Tres navegadores independientes: teléfono, teléfono pequeño y tableta horizontal.
  const banda = await Promise.all([
    unir(browser, enlace),
    unir(browser, enlace, { viewport: { width: 320, height: 568 } }),
    unir(browser, enlace, { viewport: { width: 1024, height: 768 } }),
  ]);
  await expect(lider.getByTestId('musicos')).toHaveText('3 músicos');
  for (const p of banda) await expect(conexion(p)).toHaveText('En vivo');

  // Una nota sola: referencia, no acorde ni tonalidad.
  await pulsar(lider, 62);
  for (const p of banda) {
    await expect(acorde(p)).toContainText('Nota de referencia');
    await expect(acorde(p)).toContainText('Re · D');
    await expect(tonalidad(p)).toContainText('Escuchando');
  }
  await soltar(lider, 62);

  // Primera inversión: acorde y bajo exactos.
  await pulsar(lider, ...DO_SOBRE_MI);
  for (const p of banda) {
    await expect(acorde(p)).toContainText('Do con bajo en Mi');
    await expect(bajo(p)).toContainText('Mi · E');
  }
  await soltar(lider, ...DO_SOBRE_MI);
  // Silencio: queda el último, marcado como anterior.
  for (const p of banda) await expect(acorde(p)).toContainText('Anterior');

  await cadencia(lider);
  for (const p of banda) await expect(tonalidad(p)).toContainText('Do mayor');
});

test('el pedal sostiene el acorde aunque se suelten las teclas', async ({ browser }) => {
  const { lider, enlace } = await abrirLider(browser);
  const p = await unir(browser, enlace);
  await midi(lider, [0xb0, 64, 127]);
  await tocar(lider, C);
  await expect(acorde(p)).toContainText('Do mayor');
  await p.waitForTimeout(1200);
  await expect(acorde(p)).toContainText('Ahora');
  await expect(lider.getByTestId('senal')).toContainText('Pisado');
  await midi(lider, [0xb0, 64, 0]);
  await expect(acorde(p)).toContainText('Anterior');
});

test('quien entra tarde ve el estado actual', async ({ browser }) => {
  const { lider, enlace, codigo } = await abrirLider(browser);
  await cadencia(lider);
  await pulsar(lider, ...DO_SOBRE_MI);
  const tarde = await unir(browser, enlace);
  await expect(tonalidad(tarde)).toContainText('Do mayor');
  await expect(acorde(tarde)).toContainText('Do con bajo en Mi');

  // Y también entra con el código corto, sin el QR.
  const c = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const otro = await c.newPage();
  await otro.goto('/');
  await otro.getByLabel('Código de la sala').fill(codigo.toLowerCase());
  await otro.getByRole('button', { name: 'Entrar a la sala' }).click();
  await otro.getByRole('button', { name: 'Teclado', exact: true }).click();
  await expect(acorde(otro)).toContainText('Do con bajo en Mi');
});

test('dos salas no se mezclan', async ({ browser }) => {
  const a = await abrirLider(browser);
  const b = await abrirLider(browser);
  const ma = await unir(browser, a.enlace);
  const mb = await unir(browser, b.enlace);
  await pulsar(a.lider, ...C);
  await pulsar(b.lider, 45, 57, 60, 64);
  await expect(acorde(ma)).toContainText('Do mayor');
  await expect(acorde(mb)).toContainText('La menor');
  await expect(a.lider.getByTestId('musicos')).toHaveText('1 músico');
});

test('un músico sin red vuelve solo al acorde de ahora, sin repetir los que se perdió', async ({ browser }) => {
  const { lider, enlace } = await abrirLider(browser);
  const p = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const red = await cable(p);
  await p.goto(enlace);
  await p.getByRole('button', { name: 'Teclado', exact: true }).click();
  await pulsar(lider, ...C);
  await expect(acorde(p)).toContainText('Do mayor');
  await soltar(lider, ...C);

  await red.cortar();
  await expect(conexion(p)).toHaveText('Reconectando');
  await p.evaluate(() => {
    const w = window as unknown as { __vistos: string[] };
    w.__vistos = [];
    const el = document.querySelector('[data-prueba=acorde]')!;
    new MutationObserver(() => w.__vistos.push(el.textContent ?? '')).observe(el, { subtree: true, childList: true, characterData: true });
  });
  for (const x of [F, G7, F]) await tocar(lider, x);
  await pulsar(lider, 45, 57, 60, 64);
  await lider.waitForTimeout(300);
  red.volver();
  await expect(conexion(p)).toHaveText('En vivo', { timeout: 10_000 });
  await expect(acorde(p)).toContainText('La menor');
  const vistos = await p.evaluate(() => (window as unknown as { __vistos: string[] }).__vistos.join('|'));
  // Pasaron Fa mayor y Sol séptima mientras no había red: nunca deben aparecer.
  expect(vistos).toContain('La menor');
  expect(vistos).not.toMatch(/Fa mayor|Sol séptima/);
});

test('el líder sigue analizando sin red y al volver manda solo lo actual', async ({ browser }) => {
  const { contexto, lider, enlace } = await abrirLider(browser);
  const p = await unir(browser, enlace);
  await expect(conexion(p)).toHaveText('En vivo');
  // Se recarga con el cable puesto: la sala guardada se abre sola.
  await lider.close();
  const l = await contexto.newPage();
  const red = await cable(l);
  await l.goto('/lider');
  await l.getByRole('button', { name: 'Conectar teclado' }).click();
  await expect(l.getByTestId('red')).toHaveText('Sala en línea');
  await expect(l.getByTestId('teclado')).toHaveText('Teclado de prueba');
  await red.cortar();
  await expect(l.getByTestId('red')).toContainText('su análisis sigue aquí');
  await tocar(l, F);
  await pulsar(l, ...G7);
  await expect(acorde(l)).toContainText('Sol séptima');
  red.volver();
  await expect(l.getByTestId('red')).toHaveText('Sala en línea', { timeout: 10_000 });
  await expect(acorde(p)).toContainText('Sol séptima', { timeout: 10_000 });
});

test('desconectar el USB se distingue del silencio y de la red', async ({ browser }) => {
  const { lider, enlace } = await abrirLider(browser);
  const p = await unir(browser, enlace);
  await pulsar(lider, ...C);
  await expect(acorde(p)).toContainText('Ahora');
  await conMidi(lider, 'desconectar');
  await expect(conexion(p)).toHaveText('Teclado desconectado');
  await expect(lider.getByTestId('teclado')).toHaveText('Teclado desconectado');
  await expect(acorde(p)).toContainText('Anterior');
  // Al volver a enchufar no hay que pulsar nada.
  await conMidi(lider, 'conectar');
  await expect(conexion(p)).toHaveText('En vivo');
  await pulsar(lider, ...F);
  await expect(acorde(p)).toContainText('Fa mayor');
});

test('si el líder cierra su página, la banda lo sabe; al volver recupera la canción', async ({ browser }) => {
  const { contexto, lider, enlace } = await abrirLider(browser);
  const p = await unir(browser, enlace);
  await cadencia(lider);
  await expect(tonalidad(p)).toContainText('Do mayor');
  await lider.close();
  await expect(conexion(p)).toHaveText('Líder desconectado', { timeout: 15_000 });
  const otra = await contexto.newPage();
  await otra.goto('/lider');
  await expect(otra.getByTestId('red')).toHaveText('Sala en línea');
  await expect(tonalidad(otra)).toContainText('Do mayor');
});

test('dar el tono, fijar, corregir y canción nueva', async ({ browser }) => {
  const { lider, enlace } = await abrirLider(browser);
  const p = await unir(browser, enlace);
  await lider.keyboard.press('t');
  await tocar(lider, [38, 57, 62, 66]);
  await expect(tonalidad(p)).toContainText('Re mayor');
  await expect(tonalidad(p)).toContainText('Fijado por el líder');

  await lider.getByRole('button', { name: 'Corregir' }).click();
  await lider.locator('dialog').getByText('Menor', { exact: true }).click();
  await lider.locator('.tonicas').getByRole('button', { name: 'La', exact: true }).click();
  await expect(tonalidad(p)).toContainText('La menor');

  await lider.getByRole('button', { name: 'Volver a automático' }).click();
  await expect(tonalidad(p)).not.toContainText('Fijado');
  await lider.keyboard.press('Shift+N');
  await expect(tonalidad(p)).toContainText('Escuchando');

  await lider.keyboard.press('p');
  await expect(conexion(p)).toHaveText('En pausa');
});

test('el líder oculta el QR, renueva el acceso y termina la sala', async ({ browser }) => {
  const { lider, enlace } = await abrirLider(browser);
  await expect(lider.getByAltText('QR de invitación')).toBeVisible();
  await lider.getByRole('button', { name: 'Ocultar QR' }).click();
  await expect(lider.getByAltText('QR de invitación')).toBeHidden();
  await expect(lider.getByTestId('codigo')).toBeHidden();
  await lider.getByRole('button', { name: 'Mostrar QR' }).click();

  const p = await unir(browser, enlace);
  await lider.getByRole('button', { name: 'Renovar y sacar a todos' }).click();
  await lider.locator('dialog').getByRole('button', { name: 'Renovar y sacar a todos' }).click();
  await expect(p.getByRole('heading', { name: 'El líder renovó el acceso' })).toBeVisible();
  // El enlace viejo ya no abre.
  const viejo = await (await browser.newContext()).newPage();
  await viejo.goto(enlace);
  await expect(viejo.getByRole('heading', { name: 'Esta invitación ya no sirve' })).toBeVisible();

  const nueva = await invitacion(lider);
  expect(nueva.enlace).not.toBe(enlace);
  const q = await unir(browser, nueva.enlace);
  await lider.locator('.mandos').getByRole('button', { name: 'Finalizar sala' }).click();
  await lider.locator('dialog').getByRole('button', { name: 'Finalizar sala' }).click();
  await expect(q.getByRole('heading', { name: 'La sala terminó' })).toBeVisible();
});

test('la invitación no permite dirigir', async ({ browser }) => {
  const { lider, enlace } = await abrirLider(browser);
  const p = await unir(browser, enlace);
  await pulsar(lider, ...C);
  await expect(acorde(p)).toContainText('Do mayor');
  const [sala, credencial] = enlace.split('#')[1]!.split('.');
  const intruso = await (await browser.newContext()).newPage();
  await intruso.goto('/');
  const rechazos = await intruso.evaluate(async ([s, c]) => {
    const ws = new WebSocket(`ws://${location.host}/parties/sala/${s}`, ['tono-en-vivo.v1', c!]);
    await new Promise((r) => (ws.onopen = r));
    const rechazos: string[] = [];
    ws.onmessage = (e) => { const m = JSON.parse(e.data as string) as { t: string; motivo: string }; if (m.t === 'error') rechazos.push(m.motivo); };
    ws.send(JSON.stringify({ v: 1, t: 'cerrar' }));
    ws.send(JSON.stringify({ v: 1, t: 'tomar' }));
    ws.send(JSON.stringify({ v: 1, t: 'estado', cancion: 99, n: 1, estado: {} }));
    await new Promise((r) => setTimeout(r, 1000));
    return rechazos;
  }, [sala, credencial]);
  expect(rechazos).toEqual(['solo_lectura', 'solo_lectura', 'solo_lectura']);
  await expect(acorde(p)).toContainText('Do mayor');
  await expect(conexion(p)).toHaveText('En vivo');
});

test('diez músicos ven el mismo acorde', async ({ browser }) => {
  const { lider, enlace } = await abrirLider(browser);
  const banda = await Promise.all(Array.from({ length: 10 }, () => unir(browser, enlace)));
  await expect(lider.getByTestId('musicos')).toHaveText('10 músicos');
  await pulsar(lider, ...DO_SOBRE_MI);
  await Promise.all(banda.map((p) => expect(acorde(p)).toContainText('Do con bajo en Mi')));
});

test('no pide micrófono, cámara ni SysEx', async ({ browser }) => {
  const { lider } = await abrirLider(browser);
  expect(await lider.evaluate(() => (window as unknown as { __pedidos: unknown[] }).__pedidos)).toEqual([{ sysex: false }]);
});
