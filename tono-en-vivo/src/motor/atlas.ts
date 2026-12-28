import { CALIDADES, esDiatonica, mod12, NOTAS_DE, type Acorde, type Calidad, type Modo } from '../compartido/musica';

export interface Clave {
  tonica: number;
  modo: Modo;
}
/** Las 24 tonalidades del piano. */
export const CLAVES: readonly Clave[] = Array.from({ length: 24 }, (_, i) => ({ tonica: i % 12, modo: i < 12 ? 'mayor' : 'menor' }));

export interface Relacion {
  /** Cuánto pertenece el acorde a la tonalidad, de 0 a 1. */
  encaje: number;
  /** El acorde puede ser el I (o i) de la tonalidad. */
  tonica: boolean;
}

/**
 * Acordes prestados que no sacan de la tonalidad mayor: ♭VII, ♭VI, ♭III y iv menor (Fa menor en Do).
 * Valen menos que uno propio, pero mucho más que un acorde cualquiera.
 */
const PRESTADOS: Partial<Record<number, 'mayor' | 'menor'>> = { 10: 'mayor', 8: 'mayor', 3: 'mayor', 5: 'menor' };
const PRESTAMO = 0.5;

const SIN_REPOSO = new Set<Calidad>(['dim', 'dim7', 'm7b5', 'aug']);

function relacion(raiz: number, calidad: Calidad, k: Clave): Relacion {
  const notas = NOTAS_DE[calidad];
  // En menor, la sensible es propia: el V mayor no es ajeno.
  const dentro = notas.filter((n) => esDiatonica(raiz + n, k) || (k.modo === 'menor' && mod12(raiz + n) === mod12(k.tonica + 11))).length;
  const mayor = notas.includes(4);
  const reposo = k.modo === 'mayor' ? mayor && !notas.includes(10) : !mayor && notas.includes(3);
  const prestado = k.modo === 'mayor' && PRESTADOS[mod12(raiz - k.tonica)] === (mayor ? 'mayor' : notas.includes(3) && !SIN_REPOSO.has(calidad) ? 'menor' : null);
  return {
    encaje: dentro === notas.length ? 1 : Math.max(prestado ? PRESTAMO : 0, dentro / notas.length - 0.5),
    tonica: raiz === k.tonica && reposo && !SIN_REPOSO.has(calidad),
  };
}

/**
 * Base de datos de tonos: cada tipo de acorde sobre cada una de las 12 raíces, comparado de
 * antemano con las 24 tonalidades. Al tocar solo se consulta, no se calcula.
 */
export const ATLAS: Readonly<Record<Calidad, readonly (readonly Relacion[])[]>> = Object.fromEntries(
  CALIDADES.map((c) => [c, Array.from({ length: 12 }, (_, raiz) => CLAVES.map((k) => relacion(raiz, c, k)))]),
) as unknown as Record<Calidad, Relacion[][]>;

export const relaciones = (a: Pick<Acorde, 'raiz' | 'calidad'>): readonly Relacion[] => ATLAS[a.calidad][a.raiz]!;
