import { expect, type Browser, type BrowserContext, type Page, type WebSocketRoute } from '@playwright/test';

/** Sustituye la Web MIDI API por un teclado de mentira. Lo demás de la página es el código real. */
const tecladoFalso = () => {
  class Entrada extends EventTarget {
    type = 'input'; state = 'connected'; connection = 'closed'; version = '1';
    onmidimessage: ((e: unknown) => void) | null = null; onstatechange = null;
    constructor(public id: string, public name: string, public manufacturer: string) { super(); }
    open() { this.connection = 'open'; return Promise.resolve(this); }
    close() { this.connection = 'closed'; return Promise.resolve(this); }
  }
  const inputs = new Map<string, Entrada>([['k1', new Entrada('k1', 'Teclado de prueba', 'Playwright')]]);
  const acceso = { inputs, outputs: new Map(), sysexEnabled: false, onstatechange: null as null | (() => void) };
  const w = window as unknown as Record<string, unknown>;
  w['__pedidos'] = [];
  w['__midi'] = {
    enviar: (b: number[]) => inputs.get('k1')?.onmidimessage?.({ data: Uint8Array.from(b), timeStamp: performance.now() }),
    desconectar: () => { inputs.delete('k1'); acceso.onstatechange?.(); },
    conectar: () => { inputs.set('k1', new Entrada('k1', 'Teclado de prueba', 'Playwright')); acceso.onstatechange?.(); },
  };
  Object.defineProperty(navigator, 'requestMIDIAccess', { value: (o: unknown) => { (w['__pedidos'] as unknown[]).push(o); return Promise.resolve(acceso); } });
};

export type Midi = { enviar(b: number[]): void; desconectar(): void; conectar(): void };
export const conMidi = (p: Page, fn: 'desconectar' | 'conectar') => p.evaluate((f) => (window as unknown as { __midi: Midi }).__midi[f](), fn);
export const midi = (p: Page, ...mensajes: number[][]) =>
  p.evaluate((ms) => ms.forEach((m) => (window as unknown as { __midi: Midi }).__midi.enviar(m)), mensajes);
export const pulsar = (p: Page, ...notas: number[]) => midi(p, ...notas.map((n) => [0x90, n, 90]));
export const soltar = (p: Page, ...notas: number[]) => midi(p, ...notas.map((n) => [0x80, n, 0]));
export async function tocar(p: Page, notas: number[], ms = 260) {
  await pulsar(p, ...notas);
  await p.waitForTimeout(ms);
  await soltar(p, ...notas);
}

export async function abrirLider(browser: Browser): Promise<{ contexto: BrowserContext; lider: Page; enlace: string; codigo: string }> {
  const contexto = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  await contexto.addInitScript(tecladoFalso);
  // Sin esto el QR se oculta, porque un teléfono no puede abrir localhost.
  await contexto.addInitScript(() => localStorage.setItem('tono.direccion', JSON.stringify('https://ejemplo.test')));
  const lider = await contexto.newPage();
  await lider.goto('/lider');
  await lider.getByRole('button', { name: 'Conectar teclado' }).click();
  await expect(lider.getByTestId('teclado')).toHaveText('Teclado de prueba');
  await lider.getByRole('button', { name: 'Crear sala' }).click();
  await expect(lider.getByTestId('codigo')).toBeVisible();
  const { enlace, codigo } = await invitacion(lider);
  return { contexto, lider, enlace, codigo };
}
export async function invitacion(lider: Page) {
  const enlace = (await lider.locator('[data-enlace]').getAttribute('data-enlace'))!;
  return { enlace: enlace.replace('https://ejemplo.test', ''), codigo: (await lider.getByTestId('codigo').innerText()).replace(/\s/g, '') };
}
/** Cada músico es un contexto independiente: otro almacenamiento, otra conexión. */
export async function unir(browser: Browser, enlace: string, opciones: Parameters<Browser['newContext']>[0] = {}): Promise<Page> {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, ...opciones });
  const p = await c.newPage();
  await p.goto(enlace);
  await expect(p.getByTestId('conexion')).not.toHaveText('Conectando');
  return p;
}
/**
 * Un cable de red que se puede cortar de verdad. setOffline no sirve: Chromium deja vivos
 * los WebSockets ya abiertos y los mensajes seguirían llegando.
 */
export async function cable(donde: Page): Promise<{ cortar(): Promise<void>; volver(): void }> {
  let cortado = false;
  const abiertos = new Set<WebSocketRoute>();
  await donde.routeWebSocket(/\/parties\//, (ws) => {
    if (cortado) return void ws.close({ code: 1001 });
    ws.connectToServer();
    abiertos.add(ws);
  });
  return {
    async cortar() {
      cortado = true;
      await Promise.all([...abiertos].map((ws) => ws.close({ code: 1001 })));
      abiertos.clear();
    },
    volver: () => { cortado = false; },
  };
}
export const acorde = (p: Page) => p.getByTestId('acorde');
export const tonalidad = (p: Page) => p.getByTestId('tonalidad');
export const bajo = (p: Page) => p.getByTestId('bajo');
export const conexion = (p: Page) => p.getByTestId('conexion');

export const C = [36, 55, 60, 64], F = [41, 57, 60, 65], G7 = [43, 55, 59, 65], DO_SOBRE_MI = [40, 55, 60, 67];
