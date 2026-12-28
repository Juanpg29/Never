import { esDiatonica, intervaloCorto, mod12, NOTAS_DE, type Acorde, type Calidad, type Modo, type Tonalidad } from '../compartido/musica';

/**
 * Nombres musicales. Cada nota es una posición en el círculo de quintas
 * (Fa −1, Do 0, Sol 1 … Fa♯ 6, Si♭ −2): así C/E transportado da D/F♯ y nunca D/G♭.
 */
export type Notacion = 'numeros' | 'ambas' | 'latina' | 'cifrado';
export type Alteraciones = 'auto' | 'bemoles' | 'sostenidos';
export type Quinta = number;

const LETRAS = ['F', 'C', 'G', 'D', 'A', 'E', 'B'] as const;
const LATINAS: Record<string, string> = { C: 'Do', D: 'Re', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };
const pcDe = (q: Quinta) => mod12(q * 7);
const letra = (q: Quinta) => LETRAS[mod7(q + 1)]!;
const mod7 = (n: number) => ((n % 7) + 7) % 7;
const signo = (q: Quinta) => {
  const a = Math.floor((q + 1) / 7);
  return a === 0 ? '' : a > 0 ? '♯'.repeat(a) : '♭'.repeat(-a);
};
export const cifrado = (q: Quinta): string => letra(q) + signo(q);
export const latina = (q: Quinta): string => LATINAS[letra(q)]! + signo(q);

/** Posición con el nombre pedido para una clase de altura. */
function ortografia(clase: number, alteraciones: Alteraciones, preferida: Quinta): Quinta {
  if (alteraciones === 'auto') return preferida;
  const natural = [-1, 0, 1, 2, 3, 4, 5].find((q) => pcDe(q) === clase);
  if (natural !== undefined) return natural;
  return (alteraciones === 'sostenidos' ? [6, 7, 8, 9, 10] : [-2, -3, -4, -5, -6]).find((q) => pcDe(q) === clase)!;
}

const TONICAS: Record<Modo, Quinta[]> = {
  // Do Re♭ Re Mi♭ Mi Fa Fa♯ Sol La♭ La Si♭ Si
  mayor: [0, -5, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5],
  // Do Do♯ Re Mi♭ Mi Fa Fa♯ Sol Sol♯ La Si♭ Si
  menor: [0, 7, 2, -3, 4, -1, 6, 1, 8, 3, -2, 5],
};
export function quintaTonica(k: Tonalidad, alteraciones: Alteraciones = 'auto'): Quinta {
  return ortografia(k.tonica, alteraciones, TONICAS[k.modo ?? 'mayor'][k.tonica]!);
}

/** Grados cromáticos como se escriben en la práctica, en quintas desde la tónica. */
const GRADOS: Record<Modo, Quinta[]> = {
  // 1 ♭2 2 ♭3 3 4 ♯4 5 ♭6 6 ♭7 7
  mayor: [0, -5, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5],
  // 1 ♭2 2 ♭3 3 4 ♯4 5 ♭6 6 ♭7 7
  menor: [0, -5, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5],
};
const acotar = (q: Quinta): Quinta => (q > 11 ? q - 12 : q < -8 ? q + 12 : q);

export function quintaNota(clase: number, k: Tonalidad | null, alteraciones: Alteraciones = 'auto', calidad?: Calidad): Quinta {
  let q: Quinta;
  if (k) q = acotar(quintaTonica(k) + GRADOS[k.modo ?? 'mayor'][mod12(clase - k.tonica)]!);
  else q = TONICAS[calidad && /^m(?!aj)|^dim/.test(calidad) ? 'menor' : 'mayor'][clase]!;
  return ortografia(clase, alteraciones, q);
}

/** Intervalo desde la fundamental → quintas. La ♭5 y la ♯5 dependen del acorde. */
function quintaBajo(a: Acorde, raiz: Quinta, k: Tonalidad | null, alteraciones: Alteraciones): Quinta {
  if (alteraciones !== 'auto') return quintaNota(a.bajo, k, alteraciones);
  const tabla = [0, -5, 2, -3, 4, -1, /dim|b5/.test(a.calidad) ? -6 : 6, 1, /aug|#5/.test(a.calidad) ? 8 : -4, a.calidad === 'dim7' ? -9 : 3, -2, 5];
  const q = raiz + tabla[mod12(a.bajo - a.raiz)]!;
  // Mejor un enarmónico común que un doble bemol o un Mi♯ perdido.
  return q > 11 || q < -8 ? acotar(q) : q;
}

/** Nombre de una nota en el pentagrama. En Do, sobre Mi 7 se escribe Sol♯ y nunca La♭. */
export function quintaMelodia(clase: number, k: Tonalidad, acorde: Acorde | null, alteraciones: Alteraciones): Quinta {
  if (alteraciones !== 'auto' || esDiatonica(clase, k)) return quintaNota(clase, k, alteraciones);
  if (acorde && NOTAS_DE[acorde.calidad].includes(mod12(clase - acorde.raiz))) {
    return acotar(quintaBajo({ ...acorde, bajo: clase }, quintaNota(acorde.raiz, k, 'auto', acorde.calidad), k, 'auto'));
  }
  // Entre el primer y el segundo grado, de paso: Do♯, no Re♭.
  return mod12(clase - k.tonica) === 1 ? acotar(quintaTonica(k) + 7) : quintaNota(clase, k);
}

const SUFIJO: Record<Calidad, string> = {
  M: '', m: 'm', dim: 'dim', aug: 'aug', '5': '5', sus2: 'sus2', sus4: 'sus4', '7': '7', maj7: 'maj7', m7: 'm7', m7b5: 'm7♭5', dim7: 'dim7',
  mMaj7: 'm(maj7)', '6': '6', m6: 'm6', add9: 'add9', madd9: 'm(add9)', '9': '9', maj9: 'maj9', m9: 'm9', '69': '6/9', '7sus4': '7sus4', '9sus4': '9sus4',
  '7b5': '7♭5', '7#5': '7♯5', '7b9': '7♭9', '7#9': '7♯9', '7#11': '7♯11', 'maj7#11': 'maj7♯11', m11: 'm11', '13': '13', maj13: 'maj13', m13: 'm13',
  add11: 'add11', madd11: 'm(add11)', m69: 'm6/9', mMaj9: 'm(maj9)', '13sus4': '13sus4', '7sus4b9': '7sus4♭9', '9#5': '9♯5', '7#5b9': '7♯5♭9', '7#5#9': '7♯5♯9',
  '7b13': '7♭13', '13b9': '13♭9', '9#11': '9♯11', 'maj9#11': 'maj9♯11',
};
const PALABRAS: Record<Calidad, string> = {
  M: 'mayor', m: 'menor', dim: 'disminuido', aug: 'aumentado', '5': 'quinta (sin tercera)', sus2: 'suspendido segunda', sus4: 'suspendido cuarta', '7': 'séptima',
  maj7: 'mayor séptima', m7: 'menor séptima', m7b5: 'semidisminuido', dim7: 'disminuido séptima', mMaj7: 'menor con séptima mayor', '6': 'sexta', m6: 'menor sexta',
  add9: 'con novena añadida', madd9: 'menor con novena añadida', '9': 'novena', maj9: 'mayor novena', m9: 'menor novena', '69': 'sexta y novena',
  '7sus4': 'séptima suspendida', '9sus4': 'novena suspendida', '7b5': 'séptima con quinta bemol', '7#5': 'séptima con quinta sostenida', '7b9': 'séptima con novena bemol',
  '7#9': 'séptima con novena sostenida', '7#11': 'séptima con oncena sostenida', 'maj7#11': 'mayor séptima con oncena sostenida', m11: 'menor oncena',
  '13': 'trecena', maj13: 'mayor trecena', m13: 'menor trecena',
  add11: 'con cuarta añadida', madd11: 'menor con cuarta añadida', m69: 'menor sexta y novena', mMaj9: 'menor novena con séptima mayor', '13sus4': 'trecena suspendida',
  '7sus4b9': 'séptima suspendida con novena bemol', '9#5': 'novena con quinta sostenida', '7#5b9': 'séptima con quinta sostenida y novena bemol',
  '7#5#9': 'séptima con quinta y novena sostenidas', '7b13': 'séptima con trecena bemol', '13b9': 'trecena con novena bemol', '9#11': 'novena con oncena sostenida',
  'maj9#11': 'mayor novena con oncena sostenida',
};

const NUMEROS = ['1', '♭2', '2', '♭3', '3', '4', '♯4', '5', '♭6', '6', '♭7', '7'];
/** Sistema de números: 1, 4, 5, 6m… Igual en cualquier tono. */
const numero = (clase: number, k: Tonalidad) => NUMEROS[mod12(clase - k.tonica)]!;

export interface TextoAcorde {
  raiz: string;
  sufijo: string;
  bajo: string | null;
  /** «Do con bajo en Mi». */
  frase: string;
}
export function textoAcorde(a: Acorde, k: Tonalidad | null, notacion: Notacion, alteraciones: Alteraciones): TextoAcorde {
  let qr = quintaNota(a.raiz, k, alteraciones, a.calidad);
  // El disminuido de paso sube: en Do es Do♯dim7 y Sol♯dim7, no Re♭ ni La♭.
  if (k?.modo === 'mayor' && alteraciones === 'auto' && (a.calidad === 'dim' || a.calidad === 'dim7') && [1, 8].includes(mod12(a.raiz - k.tonica))) qr = acotar(qr + 12);
  const qb = quintaBajo(a, qr, k, alteraciones);
  const nombrar = notacion === 'latina' ? latina : cifrado;
  const invertido = a.bajo !== a.raiz;
  // Los números cuentan desde la tónica; sin tonalidad no significan nada y se lee el cifrado.
  const enNumeros = notacion === 'numeros' && k !== null;
  // «Do con bajo en Mi», «Re menor séptima», «Do mayor».
  const base = a.calidad === 'M' && invertido ? latina(qr) : `${latina(qr)} ${PALABRAS[a.calidad]}`;
  return {
    raiz: enNumeros ? numero(a.raiz, k) : nombrar(qr),
    sufijo: SUFIJO[a.calidad],
    bajo: invertido ? (enNumeros ? numero(a.bajo, k) : nombrar(qb)) : null,
    frase: invertido ? `${base} con bajo en ${latina(qb)}` : base,
  };
}

export function textoNota(clase: number, k: Tonalidad | null, n: Notacion, alteraciones: Alteraciones): string {
  const q = quintaNota(clase, k, alteraciones);
  return n === 'latina' ? latina(q) : n === 'cifrado' ? cifrado(q) : n === 'numeros' && k ? `${numero(clase, k)} · ${cifrado(q)}` : `${latina(q)} · ${cifrado(q)}`;
}

export function textoTonalidad(k: Tonalidad, n: Notacion, alteraciones: Alteraciones): string {
  const q = quintaTonica(k, alteraciones);
  const nombre = n === 'cifrado' ? cifrado(q) : latina(q);
  const corto = n === 'ambas' || n === 'numeros' ? ` · ${cifrado(q)}${k.modo === 'menor' ? 'm' : ''}` : '';
  return `${nombre}${k.modo ? ` ${k.modo}` : ''}${corto}`;
}

const ROMANOS = ['I', '♭II', 'II', '♭III', 'III', 'IV', '♯IV', 'V', '♭VI', 'VI', '♭VII', 'VII'];
const ROMANOS_MENOR = ['I', '♭II', 'II', 'III', '♯III', 'IV', '♯IV', 'V', 'VI', '♯VI', 'VII', '♯VII'];
/** Grado de la escala; solo tiene sentido con tónica y modo conocidos. */
export function grado(a: Acorde, k: Tonalidad | null): string | null {
  if (!k?.modo) return null;
  const r = (k.modo === 'mayor' ? ROMANOS : ROMANOS_MENOR)[mod12(a.raiz - k.tonica)]!;
  const menor = /^m(?!aj)|^dim/.test(a.calidad);
  const suf = SUFIJO[a.calidad].replace(/^m(?!aj)/, '').replace(/^dim/, '°').replace(/^aug/, '+');
  return (menor ? r.toLowerCase() : r) + suf;
}

/** Diferencia aproximada en palabras; null si el sentido no es claro. */
export function textoModulacion(desde: Tonalidad, hacia: Tonalidad): string | null {
  if (!desde.modo || desde.modo !== hacia.modo) return null;
  const d = intervaloCorto(desde.tonica, hacia.tonica);
  // De una cuarta en adelante, «subir» o «bajar» depende del registro: no se afirma.
  if (d === 0 || Math.abs(d) > 4) return null;
  const n = Math.abs(d);
  const cuanto = ['', 'medio tono', '1 tono', 'un tono y medio', '2 tonos'][n];
  return `${d > 0 ? 'Subimos' : 'Bajamos'} ${cuanto}`;
}

// ─── Ajuste personal ──────────────────────────────────────────────────────

export type Ajuste = { tipo: 'concierto' } | { tipo: 'sib' } | { tipo: 'mib' } | { tipo: 'cejilla'; traste: number };
/** Semitonos que se suman al tono de concierto para lo que lee este músico. */
export function semitonosDe(a: Ajuste): number {
  switch (a.tipo) {
    case 'concierto': return 0;
    case 'sib': return 2;
    case 'mib': return 9;
    case 'cejilla': return mod12(-a.traste);
  }
}
export function textoAjuste(a: Ajuste): string | null {
  switch (a.tipo) {
    case 'concierto': return null;
    case 'sib': return 'Escrito para Si♭';
    case 'mib': return 'Escrito para Mi♭';
    case 'cejilla': return a.traste ? `Posición con cejilla en ${a.traste}` : null;
  }
}
/** Transporta fundamental y bajo a la vez. */
export const transportarAcorde = <T extends Acorde>(a: T, n: number): T => ({ ...a, raiz: mod12(a.raiz + n), bajo: mod12(a.bajo + n) });
export const transportarTonalidad = <T extends Tonalidad>(k: T, n: number): T => ({ ...k, tonica: mod12(k.tonica + n) });

const SENCILLA: Partial<Record<Calidad, Calidad>> = {
  maj7: 'M', '6': 'M', add9: 'M', maj9: 'M', '69': 'M', maj13: 'M', 'maj7#11': 'M', m7: 'm', m6: 'm', madd9: 'm', m9: 'm', m11: 'm', m13: 'm', mMaj7: 'm',
  '9': '7', '13': '7', '7b9': '7', '7#9': '7', '7#11': '7', '7b5': '7', '7#5': '7', '7sus4': 'sus4', '9sus4': 'sus4', m7b5: 'dim', dim7: 'dim',
  add11: 'M', madd11: 'm', m69: 'm', mMaj9: 'm', '13sus4': 'sus4', '7sus4b9': 'sus4', '9#5': '7', '7#5b9': '7', '7#5#9': '7', '7b13': '7', '13b9': '7', '9#11': '7', 'maj9#11': 'M',
};
/** Para principiantes: la tríada o séptima básica. El bajo se sigue mostrando aparte. */
export const simplificar = <T extends Acorde>(a: T): T => ({ ...a, calidad: SENCILLA[a.calidad] ?? a.calidad, bajo: a.raiz });
