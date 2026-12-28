import { esDiatonica, mod12, NOTAS_DE, type Acorde, type Calidad, type Tonalidad } from '../compartido/musica';
import { clases, pc } from './notas';

export interface Candidato extends Acorde {
  /** Cuanto menor, más natural es la lectura. No es una probabilidad. */
  costo: number;
}
export type Confianza = 'alta' | 'media' | 'baja';
export interface Lectura {
  mejor: Candidato;
  confianza: Confianza;
  candidatos: Candidato[];
}

/** Por encima de este costo preferimos decir «Acorde incierto». */
export const COSTO_MAXIMO = 1.4;

const COSTO: Record<Calidad, number> = {
  M: 0, m: 0, dim: 0.45, aug: 0.8, '5': 0.6, sus2: 0.6, sus4: 0.5, '7': 0.3, maj7: 0.35, m7: 0.3, m7b5: 0.5, dim7: 0.5,
  mMaj7: 0.9, '6': 0.45, m6: 0.5, add9: 0.4, madd9: 0.5, '9': 0.5, maj9: 0.55, m9: 0.5, '69': 0.7, '7sus4': 0.6, '9sus4': 0.7,
  '7b5': 1, '7#5': 0.9, '7b9': 0.8, '7#9': 0.8, '7#11': 0.95, 'maj7#11': 0.95, m11: 0.8, '13': 0.85, maj13: 0.9, m13: 0.9,
  add11: 0.75, madd11: 0.8, m69: 0.7, mMaj9: 1, '13sus4': 0.85, '7sus4b9': 0.7, '9#5': 1, '7#5b9': 0.95, '7#5#9': 0.95, '7b13': 1, '13b9': 1, '9#11': 1, 'maj9#11': 1,
};
/** Calidades que pierden su sentido al invertirse: casi siempre hay una lectura mejor. */
const FRAGILES = new Set<Calidad>(['sus2', 'sus4', '6', 'm6', 'aug', '69', '7sus4', '9sus4', 'add9', 'madd9', '7#5', '7b5', 'add11', 'madd11', 'm69', '13sus4', '7sus4b9']);

const croma = (intervalos: Iterable<number>): string => {
  const s = new Set([...intervalos].map(mod12));
  return Array.from({ length: 12 }, (_, i) => (s.has(i) ? '1' : '0')).join('');
};
/** Disposiciones de todos los días que omiten notas: un pianista rara vez toca la novena o la quinta de un 13. */
const ABREVIADOS: [Calidad, number[]][] = [
  ['m11', [0, 3, 5, 7, 10]], ['m11', [0, 2, 3, 5, 10]], ['m11', [0, 3, 5, 10]],
  ['13', [0, 4, 7, 9, 10]], ['13', [0, 2, 4, 9, 10]], ['13', [0, 4, 9, 10]],
  ['maj13', [0, 4, 7, 9, 11]], ['maj13', [0, 2, 4, 9, 11]], ['m13', [0, 3, 7, 9, 10]],
  ['13sus4', [0, 5, 7, 9, 10]], ['13sus4', [0, 2, 5, 9, 10]], ['13sus4', [0, 5, 9, 10]],
  ['13b9', [0, 1, 4, 9, 10]], ['9#11', [0, 2, 4, 6, 10]],
];
/** Croma → calidad, con y sin las notas que se suelen omitir. */
const POR_CROMA = new Map<string, { calidad: Calidad; sinQuinta: boolean }>();
for (const [calidad, notas] of Object.entries(NOTAS_DE) as [Calidad, readonly number[]][]) {
  POR_CROMA.set(croma(notas), { calidad, sinQuinta: false });
}
for (const [calidad, notas] of Object.entries(NOTAS_DE) as [Calidad, readonly number[]][]) {
  // Solo los acordes con tercera y séptima se reconocen sin la quinta (voicings de mano izquierda).
  if (!notas.includes(7) || !(notas.includes(10) || notas.includes(11)) || !(notas.includes(3) || notas.includes(4))) continue;
  const c = croma(notas.filter((n) => n !== 7));
  if (!POR_CROMA.has(c)) POR_CROMA.set(c, { calidad, sinQuinta: true });
}
for (const [calidad, notas] of ABREVIADOS) {
  const c = croma(notas);
  if (!POR_CROMA.has(c)) POR_CROMA.set(c, { calidad, sinQuinta: true });
}

/** Prueba cada nota que suena como fundamental. */
function posibles(notas: number[]): { raiz: number; calidad: Calidad; sinQuinta: boolean }[] {
  const reales = [...clases(notas)];
  return reales.flatMap((raiz) => {
    const propia = POR_CROMA.get(croma(reales.map((x) => x - raiz)));
    return propia ? [{ raiz, ...propia }] : [];
  });
}

function evaluar(notas: number[], clave: Tonalidad | null, previo: Acorde | null): Candidato[] {
  const bajo = pc(notas[0]!);
  const reales = clases(notas);
  const lista: Candidato[] = [];
  const anadir = (raiz: number, calidad: Calidad, extra: number) => {
    let costo = COSTO[calidad] + extra;
    if (clave) {
      const fuera = [...reales].filter((x) => !esDiatonica(x, clave)).length;
      costo += Math.min(0.1, fuera * 0.05) + (esDiatonica(raiz, clave) ? 0 : 0.06);
    }
    if (previo?.raiz === raiz) costo -= 0.06;
    lista.push({ raiz, calidad, bajo, costo });
  };

  for (const { raiz, calidad, sinQuinta } of posibles(notas)) {
    const invertido = raiz !== bajo;
    anadir(raiz, calidad, (sinQuinta ? 0.15 : 0) + (invertido ? (FRAGILES.has(calidad) ? 0.6 : 0.25) : 0));
  }

  // Tríada completa sobre un bajo ajeno: F/G, C/D, C/B♭. Es como lo escriben y lo tocan las bandas.
  const arriba = notas.filter((n) => pc(n) !== bajo);
  const clasesArriba = clases(arriba);
  if (clasesArriba.size === 3) {
    for (const raiz of clasesArriba) {
      const propia = POR_CROMA.get(croma([...clasesArriba].map((x) => x - raiz)));
      if (propia && (propia.calidad === 'M' || propia.calidad === 'm')) anadir(raiz, propia.calidad, 0.5);
    }
  }
  return lista.sort((a, b) => a.costo - b.costo);
}

/**
 * Lee un conjunto de alturas reales (no clases) y ordena las interpretaciones.
 * Devuelve null si no hay lectura razonable: el motor no fuerza etiquetas.
 */
export function leerAcorde(alturas: Iterable<number>, clave: Tonalidad | null = null, previo: Acorde | null = null): Lectura | null {
  const notas = [...new Set(alturas)].sort((a, b) => a - b);
  if (clases(notas).size < 2) return null;
  let candidatos = evaluar(notas, clave, previo);

  if (candidatos.length === 0 && clases(notas).size >= 4) {
    // Una melodía encima del acorde: probar sin la nota aguda si aparece una sola vez.
    const aguda = notas[notas.length - 1]!;
    if (notas.filter((n) => pc(n) === pc(aguda)).length === 1) {
      candidatos = evaluar(notas.slice(0, -1), clave, previo).map((c) => ({ ...c, costo: c.costo + 0.8 }));
    }
  }
  const mejor = candidatos[0];
  if (!mejor || mejor.costo > COSTO_MAXIMO) return null;
  const rival = candidatos.find((c) => c.raiz !== mejor.raiz);
  const margen = rival ? rival.costo - mejor.costo : 1;
  const confianza: Confianza = mejor.costo > 0.95 || margen < 0.08 ? 'baja' : margen < 0.2 ? 'media' : 'alta';
  return { mejor, confianza, candidatos };
}

export const alturasDe = (a: Acorde): Set<number> => new Set([...NOTAS_DE[a.calidad].map((i) => mod12(a.raiz + i)), a.bajo]);
