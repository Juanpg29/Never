import { expect, type Browser, type BrowserContext, type Page, type WebSocketRoute } from '@playwright/test';

/** Sustituye la Web MIDI API por un teclado de mentira. Lo demás de la página es el código real. */
export const tecladoFalso = () => {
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
    enviar: (b: number[], id = 'k1') => inputs.get(id)?.onmidimessage?.({ data: Uint8Array.from(b), timeStamp: performance.now() }),
    desconectar: () => { inputs.delete('k1'); acceso.onstatechange?.(); },
    agregar: (id: string, nombre: string, ocupado = false) => {
      const e = new Entrada(id, nombre, 'Playwright');
      if (ocupado) e.open = () => ((w['__ocupado'] ?? true) ? Promise.reject(new DOMException('ocupado', 'InvalidAccessError')) : Promise.resolve(e));
      inputs.set(id, e); acceso.onstatechange?.();
    },
    conectar: () => { inputs.set('k1', new Entrada('k1', 'Teclado de prueba', 'Playwright')); acceso.onstatechange?.(); },
  };
  Object.defineProperty(navigator, 'requestMIDIAccess', { value: (o: unknown) => { (w['__pedidos'] as unknown[]).push(o); return Promise.resolve(acceso); } });
};

export type Midi = { enviar(b: number[], id?: string): void; agregar(id: string, nombre: string, ocupado?: boolean): void; desconectar(): void; conectar(): void };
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
export async function unir(browser: Browser, enlace: string, opciones: Parameters<Browser['newContext']>[0] = {}, instrumento = 'Teclado'): Promise<Page> {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, ...opciones });
  const p = await c.newPage();
  await p.goto(enlace);
  await p.getByRole('button', { name: instrumento, exact: true }).click();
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

/** Toca sobre el metrónomo desde dentro de la página: así el viaje de Playwright no desafina el pulso. */
export async function grabar(lider: Page, bloques: number[][], bpm = 120) {
  await lider.getByLabel('Pulsos por minuto').first().fill(String(bpm));
  await lider.getByRole('button', { name: 'Grabar partitura' }).click();
  await expect(lider.getByTestId('grabando')).toContainText('Entrada: 4');
  await lider.evaluate(({ bloques, ms }) => new Promise<void>((listo) => {
    const m = (window as unknown as { __midi: { enviar(b: number[]): void } }).__midi;
    const caja = document.querySelector('[data-prueba=grabando]')!;
    const ver = new MutationObserver(() => {
      if (!caja.textContent!.includes('compás 1')) return;
      ver.disconnect();
      // El aviso del pulso llega 150 ms antes de que se oiga.
      const inicio = performance.now() + 150;
      bloques.forEach((b, i) => {
        // Una redonda en la izquierda y dos blancas en la derecha.
        const en = (x: number, f: () => void) => setTimeout(f, inicio + (i + x) * ms * 4 - performance.now());
        const [grave, ...resto] = b;
        en(0, () => b.forEach((n) => m.enviar([0x90, n, 90])));
        en(0.49, () => resto.forEach((n) => m.enviar([0x80, n, 0])));
        en(0.5, () => resto.forEach((n) => m.enviar([0x90, n, 80])));
        en(0.98, () => [grave!, ...resto].forEach((n) => m.enviar([0x80, n, 0])));
      });
      setTimeout(listo, 150 + bloques.length * ms * 4);
    });
    ver.observe(caja, { subtree: true, childList: true, characterData: true });
  }), { bloques, ms: 60_000 / bpm });
  await lider.getByRole('button', { name: 'Terminar grabación' }).click();
}
