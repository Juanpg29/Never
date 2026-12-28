import { mkdirSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { medir, percentil } from './banco';

/**
 * Los umbrales se ajustaron con las semillas 0–399. Aquí se mide con otras
 * que no se usaron para ajustar.
 */
describe('banco sintético de tonalidad (semillas reservadas)', () => {
  it('acierta, modula y casi nunca cambia en falso', { timeout: 60_000 }, () => {
    const n = 500;
    const r = medir(Array.from({ length: n }, (_, i) => 10_000 + i));
    const resumen = {
      muestra: `${n} piezas sintéticas de 32 acordes con una modulación`,
      aciertoPrimeraTonalidad: r.acierto,
      aciertoTrasAcorde: Object.fromEntries([1, 2, 3, 4, 6, 8].map((i) => [i, Number(r.trasAcorde[i - 1]!.toFixed(2))])),
      correccionesPorCancion: r.correcciones,
      aciertoTrasModular: r.modulacionCorrecta,
      cambiosFalsos: r.cambiosFalsos,
      acordesObservados: r.acordesSinModular,
      hastaTonalidad: { acordes: { mediana: percentil(r.acordesHastaTonalidad, 0.5), p95: percentil(r.acordesHastaTonalidad, 0.95) }, segundos: { mediana: percentil(r.segundosHastaTonalidad, 0.5), p95: percentil(r.segundosHastaTonalidad, 0.95) } },
      hastaModular: { acordes: { mediana: percentil(r.acordesHastaModular, 0.5), p95: percentil(r.acordesHastaModular, 0.95) }, segundos: { mediana: percentil(r.segundosHastaModular, 0.5), p95: percentil(r.segundosHastaModular, 0.95) } },
    };
    mkdirSync('resultados', { recursive: true });
    writeFileSync('resultados/tonalidad.json', `${JSON.stringify(resumen, null, 2)}\n`);
    expect(r.trasAcorde[3]).toBeGreaterThanOrEqual(0.8);
    expect(r.acierto).toBeGreaterThan(0.88);
    expect(r.modulacionCorrecta).toBeGreaterThan(0.85);
    expect(r.cambiosFalsos / r.acordesSinModular).toBeLessThan(0.01);
  });
});
