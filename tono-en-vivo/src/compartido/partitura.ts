import type { Acorde, Tonalidad } from './musica';

/** Medidas en semicorcheas. En 6/8 el pulso es la negra con puntillo. */
export const COMPASES = {
  '4/4': { ticks: 16, pulso: 4 },
  '3/4': { ticks: 12, pulso: 4 },
  '2/4': { ticks: 8, pulso: 4 },
  '6/8': { ticks: 12, pulso: 6 },
} as const;
export type Compas = keyof typeof COMPASES;
export const NOMBRES_COMPAS = Object.keys(COMPASES) as [Compas, ...Compas[]];
export const pulsosPorCompas = (c: Compas): number => COMPASES[c].ticks / COMPASES[c].pulso;

export const MAX_COMPASES = 300;
/** Caracteres de una partitura en la red. Una canción normal ocupa la décima parte. */
export const MAX_PARTITURA = 300_000;

/** Notas que empiezan juntas en una mano: inicio, duración (semicorcheas) y alturas MIDI. */
export type Golpe = [inicio: number, dura: number, notas: number[]];

/** Siempre en tono de concierto; cada celular la transporta a su instrumento. */
export interface Partitura {
  /** Cambia con cada versión: así un celular sabe si la suya es la vigente. */
  id: string;
  titulo: string;
  bpm: number;
  compas: Compas;
  tonalidad: Tonalidad;
  compases: number;
  derecha: Golpe[];
  izquierda: Golpe[];
  acordes: { en: number; acorde: Acorde }[];
}

/** Qué partitura mira la banda y por dónde va. `compas` empieza en 0. */
export interface Atril {
  id: string;
  compas: number | null;
  /** Pulsos que faltan para entrar. */
  cuenta: number | null;
}
