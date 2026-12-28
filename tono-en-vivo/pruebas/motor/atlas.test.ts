import { expect, it } from 'vitest';
import { CALIDADES } from '../../src/compartido/musica';
import { ATLAS, CLAVES, relaciones } from '../../src/motor/atlas';

const encajan = (raiz: number, calidad: (typeof CALIDADES)[number]) =>
  relaciones({ raiz, calidad }).flatMap((r, i) => (r.encaje === 1 && CLAVES[i]!.modo === 'mayor' ? [CLAVES[i]!.tonica] : []));

it('cubre todos los acordes sobre las 12 raíces en las 24 tonalidades', () => {
  let n = 0;
  for (const c of CALIDADES) for (const porRaiz of ATLAS[c]) n += porRaiz.length;
  expect(n).toBe(CALIDADES.length * 12 * 24);
});
it('sabe a qué tonalidades pertenece cada acorde', () => {
  expect(encajan(0, 'M')).toEqual([0, 5, 7]); // Do: en Do, Fa y Sol.
  expect(encajan(7, '7')).toEqual([0]); // Sol7: solo en Do.
  expect(encajan(11, 'dim')).toEqual([0]);
  expect(CLAVES.filter((_, i) => relaciones({ raiz: 9, calidad: 'm7' })[i]!.tonica)).toEqual([{ tonica: 9, modo: 'menor' }]);
});
