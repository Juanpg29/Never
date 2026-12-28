import { mod12, type Calidad, type Modo } from '../../src/compartido/musica';
import { cifra, Teclado, voces } from './teclado';

/** Azar reproducible (mulberry32). */
export function azar(semilla: number) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Grado = [number, Calidad];
/** Gramática funcional sencilla: de cada grado, a dónde suele ir. */
const REGLAS: Record<Modo, { g: Record<string, Grado>; va: Record<string, string[]> }> = {
  mayor: {
    g: { I: [0, 'M'], ii: [2, 'm'], iii: [4, 'm'], IV: [5, 'M'], V: [7, 'M'], V7: [7, '7'], vi: [9, 'm'], sus: [7, 'sus4'], 'V/V': [2, '7'], 'V/vi': [4, '7'] },
    va: { I: ['IV', 'IV', 'vi', 'V', 'ii', 'iii'], ii: ['V', 'V7', 'V7'], iii: ['vi', 'IV'], IV: ['V', 'V7', 'I', 'ii', 'V/V'], V: ['I', 'I', 'vi'], V7: ['I', 'I', 'I', 'vi'], vi: ['IV', 'ii', 'V', 'V/V'], sus: ['V'], 'V/V': ['V', 'sus'], 'V/vi': ['vi'] },
  },
  menor: {
    g: { i: [0, 'm'], iv: [5, 'm'], V: [7, 'M'], V7: [7, '7'], VI: [8, 'M'], VII: [10, 'M'], III: [3, 'M'], ii: [2, 'm7b5'] },
    va: { i: ['iv', 'VI', 'V7', 'VII', 'iv'], iv: ['V', 'V7', 'i', 'V7'], V: ['i', 'i', 'VI'], V7: ['i', 'i', 'i', 'VI'], VI: ['iv', 'V7', 'VII', 'ii'], VII: ['i', 'VI', 'III'], III: ['iv', 'VI', 'ii'], ii: ['V7'] },
  },
};
export function progresion(r: () => number, tonica: number, modo: Modo, n: number, desde = modo === 'mayor' ? 'I' : 'i'): { raiz: number; calidad: Calidad; bajo: number }[] {
  const { g, va } = REGLAS[modo];
  let x = desde;
  return Array.from({ length: n }, () => {
    const [d, calidad] = g[x]!;
    const sig = va[x]!;
    x = sig[Math.floor(r() * sig.length)]!;
    const raiz = mod12(tonica + d);
    return { raiz, calidad, bajo: raiz };
  });
}

export interface Resultado {
  acierto: number;
  /** Aciertos de lo que ve la banda justo después del acorde 1, 2, 3… */
  trasAcorde: number[];
  /** Veces que la pantalla cambió de tono antes de acertar o confirmar, en total. */
  correcciones: number;
  acordesHastaTonalidad: number[];
  segundosHastaTonalidad: number[];
  cambiosFalsos: number;
  acordesSinModular: number;
  modulacionCorrecta: number;
  acordesHastaModular: number[];
  segundosHastaModular: number[];
}

/** 16 acordes en una tonalidad y 16 en otra, con tempo y toque variables. */
export function medir(semillas: number[]): Resultado {
  const R: Resultado = { acierto: 0, trasAcorde: new Array<number>(16).fill(0), correcciones: 0, acordesHastaTonalidad: [], segundosHastaTonalidad: [], cambiosFalsos: 0, acordesSinModular: 0, modulacionCorrecta: 0, acordesHastaModular: [], segundosHastaModular: [] };
  for (const s of semillas) {
    const r = azar(s);
    const modo: Modo = r() < 0.65 ? 'mayor' : 'menor';
    const t1 = Math.floor(r() * 12);
    const t2 = mod12(t1 + [1, 2, 5, 7, 10, 3, 9][Math.floor(r() * 7)]!);
    const ms = 900 + r() * 1600;
    const k = new Teclado();
    const es = (t: number) => k.e.tonalidad?.tonica === t && k.e.tonalidad.modo === modo;
    const tocar = (lista: ReturnType<typeof progresion>, t: number, medidas: number[], segundos: number[], primera = false) => {
      const t0 = k.reloj.ahora();
      let listo = false;
      lista.forEach((a, i) => {
        const antes = JSON.stringify([k.e.tonalidad?.tonica, k.e.tonalidad?.modo]);
        k.bloque(voces(cifra(a)), ms * (r() < 0.2 ? 0.5 : 1));
        const ahora = JSON.stringify([k.e.tonalidad?.tonica, k.e.tonalidad?.modo]);
        if (primera && es(t)) R.trasAcorde[i]!++;
        if (primera && i > 0 && antes !== ahora) R.correcciones++;
        if (listo && antes !== ahora) R.cambiosFalsos++;
        if (listo) R.acordesSinModular++;
        if (!listo && es(t)) {
          listo = true;
          medidas.push(i + 1);
          segundos.push((k.reloj.ahora() - t0) / 1000);
        }
      });
    };
    // No toda canción empieza en la tónica: tres de cada diez entran por otro grado.
    const x = r();
    const desde = modo === 'mayor' ? (x < 0.7 ? 'I' : x < 0.82 ? 'vi' : x < 0.92 ? 'IV' : 'V') : x < 0.7 ? 'i' : x < 0.85 ? 'VI' : 'iv';
    tocar(progresion(r, t1, modo, 16, desde), t1, R.acordesHastaTonalidad, R.segundosHastaTonalidad, true);
    if (es(t1)) R.acierto++;
    tocar(progresion(r, t2, modo, 16), t2, R.acordesHastaModular, R.segundosHastaModular);
    if (es(t2)) R.modulacionCorrecta++;
  }
  R.acierto /= semillas.length;
  R.correcciones /= semillas.length;
  R.trasAcorde = R.trasAcorde.map((x) => x / semillas.length);
  R.modulacionCorrecta /= semillas.length;
  return R;
}
export const percentil = (v: number[], p: number) => [...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(p * v.length))] ?? NaN;
