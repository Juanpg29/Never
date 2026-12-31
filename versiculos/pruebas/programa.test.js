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

import { aSegundos, idDeYoutube, largo, posicion, revisarVideo, turnoDePasillo } from '../publico/video.js';
test('enlaces de YouTube', () => {
  for (const u of ['https://youtu.be/dQw4w9WgXcQ?t=3', 'www.youtube.com/watch?v=dQw4w9WgXcQ&list=x', 'https://m.youtube.com/shorts/dQw4w9WgXcQ', 'https://www.youtube.com/live/dQw4w9WgXcQ?si=a']) assert.equal(idDeYoutube(u), 'dQw4w9WgXcQ');
  for (const u of ['', 'hola', 'https://vimeo.com/1', 'https://malo.com/watch?v=dQw4w9WgXcQ', 'https://youtube.com/watch?v=corto']) assert.equal(idDeYoutube(u), '');
});
test('por dónde va un video', () => {
  const l = { dur: 60, ini: 10, corte: 30, desde: 1000, final: 'limpiar' };
  assert.equal(largo(l), 20); assert.equal(posicion(l, 6000), 15); assert.equal(posicion(l, 99_000), 30); assert.equal(posicion({ ...l, final: 'repetir' }, 26_000), 15); assert.equal(posicion({ ...l, pausa: 12 }, 99_000), 12);
  assert.deepEqual([aSegundos('1:30'), aSegundos('90'), aSegundos('1:00:05'), aSegundos('')], [90, 90, 3605, 0]); assert.ok(isNaN(aSegundos('uno')));
});
test('ajustes de video: solo lo válido', () => {
  const v = revisarVideo({ volumen: 900, final: 'constructor', ini: 9, corte: 4, yt: '<script>', mini: '../x', llenar: 'si' });
  assert.deepEqual(v, { dur: 0, ini: 9, corte: 0, volumen: 100, final: 'limpiar', llenar: false, pausado: false, parejo: true });
  assert.equal(revisarVideo({ volumen: 0 }).volumen, 0);
});
test('en el pasillo un video dura lo suyo', () => {
  const a = { desde: 0, cada: 5, laminas: [{ n: 1 }, { n: 2, lamina: { tipo: 'video', dur: 20 } }] };
  assert.deepEqual([4000, 6000, 24_900, 25_100].map(t => turnoDePasillo(a, t).n), [1, 2, 2, 1]); assert.equal(turnoDePasillo(a, 31_000).lamina.desde, 30_000);
});
