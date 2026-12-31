import test from 'node:test';
import assert from 'node:assert/strict';
import { finDeCuenta, laminas, nuevoId, partirCanto, reloj, revisarPrograma } from '../publico/programa.js';
const t = l => partirCanto(l).map(x => x.nombre + '|' + x.texto.replaceAll('\n', '/'));
test('una línea en blanco separa láminas', () => assert.deepEqual(t('uno\ndos\n\n\ntres\r\n \ncuatro'), ['|uno/dos', '|tres', '|cuatro']));
test('el coro se nombra y se repite sin volver a escribirlo', () => {
  assert.deepEqual(t('Estrofa 1\na\n\nCoro:\nb\nc\n\n[Estrofa 2]\nd\n\nCORO\n\nfinal'), ['Estrofa 1|a', 'Coro|b/c', 'Estrofa 2|d', 'Coro|b/c']);
  assert.deepEqual(t('[Coro]\n\nb\n\nx\n\ncoro (x2)'), ['Coro|b', '|x', 'Coro|b']);
});
test('una estrofa larga se parte pareja', () => assert.deepEqual(t('1\n2\n3\n4\n5\n6\n7\n8'), ['|1/2/3/4', '|5/6/7/8']));
test('una frase que empieza por «final» o «coro» es letra', () => assert.deepEqual(t('Coro celestial\nque canta'), ['|Coro celestial/que canta']));
test('solo pasa lo válido', () => {
  const id = nuevoId(), c = { id, tipo: 'canto', titulo: 'x', texto: 'y' };
  assert.equal(revisarPrograma({ poner: [c], orden: [id, id] }).orden.length, 1);
  assert.deepEqual(revisarPrograma({ poner: [{ ...c, raro: 1 }] }).poner[0], { id, tipo: 'canto', titulo: 'x', texto: 'y', fotos: [], minutos: 5, hora: '' });
  for (const mal of [null, { poner: [{ ...c, id: '../x' }] }, { poner: [{ ...c, tipo: 'constructor' }] }, { poner: [{ ...c, fotos: ['x'] }] }, { quitar: 'a' }, { orden: [1] }]) assert.equal(revisarPrograma(mal), null);
});
test('cuenta regresiva', () => {
  const a = +new Date(2026, 0, 4, 9, 50);
  assert.equal(finDeCuenta({ minutos: 5, hora: '' }, a) - a, 300_000);
  assert.equal(finDeCuenta({ hora: '10:00' }, a) - a, 600_000);
  assert.equal(finDeCuenta({ hora: '09:00' }, a) - a, 23 * 3_600_000 + 600_000);
  assert.deepEqual([reloj(599_001), reloj(3_661_000), reloj(-5)], ['10:00', '1:01:01', '0:00']);
  assert.equal(laminas({ tipo: 'fotos', fotos: ['a', 'b'] }).length, 2);
});
