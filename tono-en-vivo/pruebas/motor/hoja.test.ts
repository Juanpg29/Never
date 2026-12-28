import { expect, it } from 'vitest';
import { claveDe, componer, Escriba } from '../../src/motor/hoja';
import { cifra, Teclado, voces } from './teclado';

const tocarCon = (h: Escriba, k: Teclado, prog: string, ms = 1000) => {
  for (const c of prog.split(' ')) {
    k.baja(...voces(c)).espera(120);
    h.anotar(k.e, k.reloj.ahora());
    k.espera(ms - 120).sube(...voces(c)).espera(40);
  }
};
const ver = (h: Escriba) => componer(h.pasos).map((b) => [b.parte, b.lineas.map((l) => l.acordes.map(cifra).join(' ') + (l.veces > 1 ? ` x${l.veces}` : ''))]);

it('escribe partes y pliega las vueltas', () => {
  const k = new Teclado();
  const h = new Escriba();
  k.motor.senalar('verso');
  tocarCon(h, k, 'C G Am F C G Am F C G Am F');
  k.motor.senalar('coro');
  tocarCon(h, k, 'F G C');
  expect(ver(h)).toEqual([['verso', ['C G Am F x3']], ['coro', ['F G C']]]);
  expect(claveDe(h.pasos)).toMatchObject({ tonica: 0, modo: 'mayor' });
});
it('un acorde de paso muy corto no entra en la hoja', () => {
  const k = new Teclado();
  const h = new Escriba();
  tocarCon(h, k, 'C');
  tocarCon(h, k, 'D', 200);
  tocarCon(h, k, 'G');
  expect(ver(h)).toEqual([[null, ['C G']]]);
});
it('una canción del repertorio empieza en su tono y todavía puede modular', () => {
  const k = new Teclado();
  k.motor.nuevaCancion({ titulo: 'Prueba', tonalidad: { tonica: 0, modo: 'mayor' } });
  expect(k.e).toMatchObject({ titulo: 'Prueba', tonalidad: { tonica: 0, estado: 'estable' } });
  for (const c of 'F G Am F'.split(' ')) k.bloque(voces(c), 1200);
  expect(k.clave).toBe('C mayor');
  for (const c of 'A7 D G A7 D G A7 D'.split(' ')) k.bloque(voces(c), 1200);
  expect(k.clave).toBe('D mayor');
});
it('las órdenes no borran la parte actual', () => {
  const k = new Teclado();
  k.motor.senalar('coro');
  k.motor.senalar('suave');
  expect(k.e).toMatchObject({ parte: 'coro', senal: { n: 2, id: 'suave' } });
});
