import { mkdirSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { expect, test, type Page } from '@playwright/test';
import { abrirLider, unir } from '../e2e/ayuda';

/**
 * Todo corre en una sola computadora: los once navegadores comparten el reloj del sistema y por eso
 * sus marcas (timeOrigin + now) se pueden restar. Entre equipos distintos esta resta no sería válida.
 */
const RECEPTORES = 10;
const ACORDES = 150;

type Marca = { etapa: string; dato: { raiz: number; calidad: string; bajo: number } | number | null; t: number };
const vigilar = (p: Page) => p.evaluate(() => { (window as unknown as { __medicion: unknown[] }).__medicion = []; });
const marcas = (p: Page) => p.evaluate(() => (window as unknown as { __medicion: Marca[] }).__medicion);
const resumen = (x: number[]) => {
  const o = x.toSorted((a, b) => a - b);
  const q = (f: number) => Math.round(o[Math.min(o.length - 1, Math.ceil(f * o.length) - 1)]! * 10) / 10;
  return { muestra: o.length, mediana_ms: q(0.5), p95_ms: q(0.95), maximo_ms: q(1) };
};

test('latencia con diez receptores', async ({ browser }) => {
  const { lider, enlace } = await abrirLider(browser);
  const banda = await Promise.all(Array.from({ length: RECEPTORES }, () => unir(browser, enlace)));
  await expect(lider.getByTestId('musicos')).toHaveText('10 músicos');
  await Promise.all([lider, ...banda].map(vigilar));

  // Tríadas con todas las inversiones; las notas llegan arpegiadas en 0–24 ms, como en una mano real.
  const golpes = await lider.evaluate(async (total) => {
    const w = window as unknown as { __midi: { enviar(b: number[]): void } };
    const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const hechos: { t: number; raiz: number; bajo: number }[] = [];
    for (let i = 0; i < total; i++) {
      const raiz = (i * 5) % 12;
      const menor = i % 3 === 0;
      const tres = [raiz, raiz + (menor ? 3 : 4), raiz + 7];
      const bajo = tres[i % 2]! % 12;
      const notas = [36 + bajo, ...tres.map((n) => 60 + (n % 12))];
      for (const n of notas) { w.__midi.enviar([0x90, n, 90]); await espera(6 + (i % 3)); }
      hechos.push({ t: 0, raiz, bajo });
      await espera(330);
      for (const n of notas) w.__midi.enviar([0x80, n, 0]);
      await espera(60 + (i % 7) * 5);
    }
    return hechos;
  }, ACORDES);

  const l = await marcas(lider);
  const musicos = await Promise.all(banda.map(marcas));
  const deteccion: number[] = [], comunicacion: number[] = [], render: number[] = [], total: number[] = [];
  let desde = 0, faltan = 0;
  for (const g of golpes) {
    const es = (m: Marca) => typeof m.dato === 'object' && !!m.dato && m.dato.raiz === g.raiz && m.dato.bajo === g.bajo;
    const i = l.findIndex((m, j) => j >= desde && m.etapa === 'acorde' && es(m));
    if (i < 0) { faltan += RECEPTORES; continue; }
    const tAcorde = l[i]!.t;
    // Última tecla pulsada antes de que el motor nombrara el acorde.
    const nota = l.slice(desde, i).findLast((m) => m.etapa === 'midi')!.t;
    desde = i + 1;
    deteccion.push(tAcorde - nota);
    for (const m of musicos) {
      const r = m.find((x) => x.etapa === 'recibido' && x.t >= tAcorde && es(x));
      const p = r && m.find((x) => x.etapa === 'pintado' && x.t >= r.t && es(x));
      if (!r || !p || p.t - tAcorde > 1000) { faltan++; continue; }
      comunicacion.push(r.t - tAcorde);
      render.push(p.t - r.t);
      total.push(p.t - nota);
    }
  }
  const informe = {
    condiciones: {
      receptores: RECEPTORES, acordes: ACORDES, ventana_ms: 60, navegador: `Chromium ${browser.version()} sin ventana`,
      servidor: 'wrangler dev (workerd) en la misma computadora: sin internet ni wifi de por medio',
      equipo: `${cpus().length} núcleos virtuales`, teclado: 'MIDI simulado; el tiempo del USB y del refresco físico de la pantalla no está incluido',
    },
    deteccion: resumen(deteccion), comunicacion: resumen(comunicacion), renderizado: resumen(render), total_desde_ultima_nota: resumen(total),
    sin_registrar: faltan,
  };
  mkdirSync('resultados', { recursive: true });
  writeFileSync('resultados/latencia.json', JSON.stringify(informe, null, 2) + '\n');
  expect(faltan).toBeLessThan(ACORDES * RECEPTORES * 0.02);
  expect(informe.total_desde_ultima_nota.p95_ms).toBeLessThanOrEqual(250);
});
