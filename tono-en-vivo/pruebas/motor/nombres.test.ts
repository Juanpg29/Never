import { describe, expect, it } from 'vitest';
import type { Acorde, Tonalidad } from '../../src/compartido/musica';
import { cifrado, grado, quintaTonica, semitonosDe, simplificar, textoAcorde, textoModulacion, textoNota, textoTonalidad, transportarAcorde, transportarTonalidad } from '../../src/cliente/nombres';

const A = (raiz: number, calidad: Acorde['calidad'] = 'M', bajo = raiz): Acorde => ({ raiz, calidad, bajo });
const mayor = (tonica: number): Tonalidad => ({ tonica, modo: 'mayor' });
const menor = (tonica: number): Tonalidad => ({ tonica, modo: 'menor' });
const ver = (a: Acorde, k: Tonalidad | null = null) => {
  const t = textoAcorde(a, k, 'cifrado', 'auto');
  return t.raiz + t.sufijo + (t.bajo ? `/${t.bajo}` : '');
};

describe('nombres', () => {
  it('casos del encargo', () => {
    expect(textoNota(2, null, 'ambas', 'auto')).toBe('Re · D');
    expect(textoAcorde(A(0), null, 'ambas', 'auto')).toMatchObject({ raiz: 'C', frase: 'Do mayor' });
    expect(ver(A(0, 'M', 4))).toBe('C/E');
    expect(textoAcorde(A(0, 'M', 4), null, 'ambas', 'auto').frase).toBe('Do con bajo en Mi');
    expect(textoTonalidad(mayor(0), 'ambas', 'auto')).toBe('Do mayor · C');
    expect(textoTonalidad(menor(9), 'latina', 'auto')).toBe('La menor');
    expect(textoTonalidad({ tonica: 2, modo: null }, 'ambas', 'auto')).toBe('Re · D');
  });

  it('las alteraciones siguen la tonalidad', () => {
    expect(ver(A(10), mayor(5))).toBe('B♭');
    expect(ver(A(6, 'm'), mayor(2))).toBe('F♯m');
    expect(ver(A(8, 'm'), mayor(4))).toBe('G♯m');
    expect(ver(A(8), mayor(0))).toBe('A♭');
    expect(ver(A(4, '7', 8), menor(9))).toBe('E7/G♯');
    expect(ver(A(3), menor(0))).toBe('E♭');
    expect(textoNota(6, null, 'cifrado', 'bemoles')).toBe('G♭');
    expect(textoNota(10, mayor(5), 'latina', 'sostenidos')).toBe('La♯');
  });

  it('las tónicas de las 24 tonalidades usan el nombre habitual', () => {
    expect(Array.from({ length: 12 }, (_, t) => cifrado(quintaTonica(mayor(t)))).join(' ')).toBe('C D♭ D E♭ E F F♯ G A♭ A B♭ B');
    expect(Array.from({ length: 12 }, (_, t) => cifrado(quintaTonica(menor(t)))).join(' ')).toBe('C C♯ D E♭ E F F♯ G G♯ A B♭ B');
  });

  it('ningún acorde de ninguna tonalidad usa doble alteración', () => {
    for (let t = 0; t < 12; t++)
      for (const k of [mayor(t), menor(t), null])
        for (let r = 0; r < 12; r++)
          for (const q of ['M', 'm', 'dim', 'aug', '7', 'dim7', 'm7b5'] as const) for (let b = 0; b < 12; b++) expect(ver(A(r, q, b), k)).not.toMatch(/♯♯|♭♭|undefined/);
  });
});

describe('ajustes personales (una sola vez y sin tocar la sala)', () => {
  const para = (a: Acorde, k: Tonalidad, n: number) => ver(transportarAcorde(a, n), transportarTonalidad(k, n));
  it('C/E de concierto se escribe D/F♯ para Si♭', () => {
    const original = A(0, 'M', 4);
    expect(para(original, mayor(0), semitonosDe({ tipo: 'sib' }))).toBe('D/F♯');
    expect(original).toEqual(A(0, 'M', 4));
  });
  it('Do de concierto es La para saxo alto en Mi♭', () => expect(para(A(0), mayor(0), semitonosDe({ tipo: 'mib' }))).toBe('A'));
  it('para sonar Re con cejilla en 2 se pisa Do, y el bajo también se transporta', () => {
    const n = semitonosDe({ tipo: 'cejilla', traste: 2 });
    expect(para(A(2), mayor(2), n)).toBe('C');
    expect(para(A(2, 'M', 6), mayor(2), n)).toBe('C/E');
  });
  it('simplifica sin perder la función', () => {
    expect(ver(simplificar(A(0, 'maj9', 4)))).toBe('C');
    expect(ver(simplificar(A(7, '13')))).toBe('G7');
  });
});

describe('grados y avisos', () => {
  it('grados', () => {
    expect([A(0), A(2, 'm7'), A(7, '7'), A(9, 'm'), A(11, 'dim'), A(10)].map((a) => grado(a, mayor(0)))).toEqual(['I', 'ii7', 'V7', 'vi', 'vii°', '♭VII']);
    expect([A(9, 'm'), A(5), A(4, '7')].map((a) => grado(a, menor(9)))).toEqual(['i', 'VI', 'V7']);
    expect(grado(A(0), null)).toBeNull();
    expect(grado(A(0), { tonica: 0, modo: null })).toBeNull();
  });
  it('dice subir o bajar solo cuando es claro', () => {
    expect(textoModulacion(mayor(0), mayor(2))).toBe('Subimos 1 tono');
    expect(textoModulacion(mayor(0), mayor(11))).toBe('Bajamos medio tono');
    expect(textoModulacion(mayor(0), mayor(6))).toBeNull();
    expect(textoModulacion(mayor(0), mayor(7))).toBeNull();
    expect(textoModulacion(mayor(0), menor(9))).toBeNull();
    expect(textoModulacion({ tonica: 0, modo: null }, mayor(2))).toBeNull();
  });
});

it('números: iguales en cualquier tono, y cifrado si aún no hay tono', () => {
  const n = (raiz: number, calidad: 'M' | 'm', bajo: number, tonica: number) => {
    const t = textoAcorde({ raiz, calidad, bajo }, { tonica, modo: 'mayor' }, 'numeros', 'auto');
    return t.raiz + t.sufijo + (t.bajo ? `/${t.bajo}` : '');
  };
  expect([n(0, 'M', 4, 0), n(9, 'm', 9, 0), n(10, 'M', 10, 0)]).toEqual(['1/3', '6m', '♭7']);
  expect(n(2, 'M', 6, 2)).toBe('1/3');
  expect(textoAcorde({ raiz: 0, calidad: 'M', bajo: 0 }, null, 'numeros', 'auto').raiz).toBe('C');
});
