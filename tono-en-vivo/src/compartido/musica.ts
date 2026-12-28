/** Datos musicales independientes del idioma: los comparten motor, servidor y pantallas. */
export const CALIDADES = [
  'M', 'm', 'dim', 'aug', '5', 'sus2', 'sus4', '7', 'maj7', 'm7', 'm7b5', 'dim7', 'mMaj7', '6', 'm6', 'add9', 'madd9',
  '9', 'maj9', 'm9', '69', '7sus4', '9sus4', '7b5', '7#5', '7b9', '7#9', '7#11', 'maj7#11', 'm11', '13', 'maj13', 'm13',
  'add11', 'madd11', 'm69', 'mMaj9', '13sus4', '7sus4b9', '9#5', '7#5b9', '7#5#9', '7b13', '13b9', '9#11', 'maj9#11',
] as const;
export type Calidad = (typeof CALIDADES)[number];
export type Modo = 'mayor' | 'menor';

export interface Acorde {
  raiz: number;
  calidad: Calidad;
  bajo: number;
}
export interface Tonalidad {
  tonica: number;
  /** null = el líder dio solo la tónica; no se adivina el modo. */
  modo: Modo | null;
}

export const NOTAS_DE: Record<Calidad, readonly number[]> = {
  M: [0, 4, 7], m: [0, 3, 7], dim: [0, 3, 6], aug: [0, 4, 8], '5': [0, 7], sus2: [0, 2, 7], sus4: [0, 5, 7],
  '7': [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], m7b5: [0, 3, 6, 10], dim7: [0, 3, 6, 9], mMaj7: [0, 3, 7, 11],
  '6': [0, 4, 7, 9], m6: [0, 3, 7, 9], add9: [0, 2, 4, 7], madd9: [0, 2, 3, 7],
  '9': [0, 2, 4, 7, 10], maj9: [0, 2, 4, 7, 11], m9: [0, 2, 3, 7, 10], '69': [0, 2, 4, 7, 9],
  '7sus4': [0, 5, 7, 10], '9sus4': [0, 2, 5, 7, 10], '7b5': [0, 4, 6, 10], '7#5': [0, 4, 8, 10],
  '7b9': [0, 1, 4, 7, 10], '7#9': [0, 3, 4, 7, 10], '7#11': [0, 4, 6, 7, 10], 'maj7#11': [0, 4, 6, 7, 11],
  m11: [0, 2, 3, 5, 7, 10], '13': [0, 2, 4, 7, 9, 10], maj13: [0, 2, 4, 7, 9, 11], m13: [0, 2, 3, 7, 9, 10],
  add11: [0, 4, 5, 7], madd11: [0, 3, 5, 7], m69: [0, 2, 3, 7, 9], mMaj9: [0, 2, 3, 7, 11], '13sus4': [0, 2, 5, 7, 9, 10], '7sus4b9': [0, 1, 5, 7, 10],
  '9#5': [0, 2, 4, 8, 10], '7#5b9': [0, 1, 4, 8, 10], '7#5#9': [0, 3, 4, 8, 10], '7b13': [0, 4, 7, 8, 10], '13b9': [0, 1, 4, 7, 9, 10],
  '9#11': [0, 2, 4, 6, 7, 10], 'maj9#11': [0, 2, 4, 6, 7, 11],
};

export const mod12 = (n: number): number => ((n % 12) + 12) % 12;

const ESCALA: Record<Modo, readonly number[]> = { mayor: [0, 2, 4, 5, 7, 9, 11], menor: [0, 2, 3, 5, 7, 8, 10] };
export function esDiatonica(clase: number, k: Tonalidad): boolean {
  return ESCALA[k.modo ?? 'mayor'].includes(mod12(clase - k.tonica));
}
export const mismaTonalidad = (a: Tonalidad | null, b: Tonalidad | null): boolean =>
  a === b || (!!a && !!b && a.tonica === b.tonica && a.modo === b.modo);
export const mismoAcorde = (a: Acorde | null, b: Acorde | null): boolean =>
  a === b || (!!a && !!b && a.raiz === b.raiz && a.calidad === b.calidad && a.bajo === b.bajo);

/** Semitonos por el camino corto, −5 a +6. */
export function intervaloCorto(desde: number, hacia: number): number {
  const d = mod12(hacia - desde);
  return d > 6 ? d - 12 : d;
}
