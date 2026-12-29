import test from 'node:test';
import assert from 'node:assert/strict';
import { esContinuacion, interpretar, LIBROS } from '../publico/citas.js';

const ver = (t, o) => {
  const p = interpretar(t, o);
  return p?.orden === 'cita' ? (p.duda ? '?' : '') + `${p.libro.id} ${p.cap}` + (p.soloCapitulo ? '' : `:${p.desde}` + (p.capFin > p.cap ? `-${p.capFin}:${p.hasta}` : p.hasta > p.desde ? '-' + p.hasta : '')) : p?.orden ?? (p?.error ? 'error' : null);
};

test('66 libros y 1189 capítulos', () => {
  assert.equal(LIBROS.length, 66);
  assert.equal(LIBROS.reduce((s, l) => s + l.caps, 0), 1189);
});

for (const [dicho, cita] of [
  ['Juan 3:16', 'JHN 3:16'], ['Juan tres dieciséis', 'JHN 3:16'], ['Juan 316', 'JHN 3:16'], ['Juan 1010', 'JHN 10:10'],
  ['vamos a leer San Juan capítulo 3 versículo 16 hermanos', 'JHN 3:16'],
  ['Evangelio según San Juan, capítulo tres, versos dieciséis al dieciocho', 'JHN 3:16-18'],
  ['primera de Juan cuatro ocho', '1JN 4:8'], ['1 Juan 4:8', '1JN 4:8'], ['1ra de Juan 4 8', '1JN 4:8'],
  ['primera carta del apóstol Pablo a los Corintios capítulo 13 versículo 4', '1CO 13:4'],
  ['2da a Timoteo 1:7', '2TI 1:7'], ['segunda de Crónicas siete catorce', '2CH 7:14'], ['1 Corintios 13:4-7', '1CO 13:4-7'],
  ['capítulo 3 de Juan versículo 16', 'JHN 3:16'], ['versículo 16 del capítulo 3 de Juan', 'JHN 3:16'],
  ['Salmo ciento diecinueve ciento cinco', 'PSA 119:105'], ['Salmo 119:105', 'PSA 119:105'], ['Salmo 23', 'PSA 23'], ['todo el Salmo 23', 'PSA 23'], ['Juan 3 con 16', 'JHN 3:16'], ['Juan 3 punto 16 al 18', 'JHN 3:16-18'],
  ['Salmo 1191', 'PSA 119:1'], ['Isaías 535', 'ISA 53:5'], ['Mateo 5 versículo 3 en adelante', 'MAT 5:3-Infinity'], ['Juan 3:16-4:2', 'JHN 3:16-4:2'],
  ['Juan 3:16 al capítulo 4 versículo 2', 'JHN 3:16-4:2'], ['segunda de Timoteo 3 16 17', '2TI 3:16-17'], ['Exequiel 37 1', 'EZK 37:1'], ['Mateo capítulo 5', 'MAT 5'],
  ['Romanos 8:1-9', 'ROM 8:1-9'], ['Juan 3 16 porque de tal manera', 'JHN 3:16'],
  ['Mateo 5', '?MAT 5'], ['Marcos 10 15 personas vinieron', '?MRK 10:15'], ['nació en Santiago 5 10 años atrás', '?JAS 5:10'], ['Santiago 1 2 3 probando', '?JAS 1:2-3'],
  ['Salmos noventa y uno uno', 'PSA 91:1'], ['Isaías cuarenta y uno diez', 'ISA 41:10'], ['Isaías 40 31', 'ISA 40:31'],
  ['Proverbios treinta y uno treinta', 'PRO 31:30'], ['Génesis capítulo primero versículo primero', 'GEN 1:1'],
  ['Romanos 8 28 y 29', 'ROM 8:28-29'], ['Romanos 8:38 hasta el 39', 'ROM 8:38-39'],
  ['Judas 24', 'JUD 1:24'], ['Judas 1:24', 'JUD 1:24'], ['Filemón versículo 6', 'PHM 1:6'], ['tercera de Juan 1 2', '3JN 1:2'],
  ['Cantar de los Cantares 2:4', 'SNG 2:4'], ['Hechos de los Apóstoles 2:38', 'ACT 2:38'], ['Éxodo veinte tres', 'EXO 20:3'],
  ['leímos Juan 3:16 y ahora Romanos 5:8', 'ROM 5:8'], ['Apocalipsis 21:4', 'REV 21:4'],
]) test(`voz: ${dicho}`, () => assert.equal(ver(dicho, { voz: true }), cita));

test('la predicación normal no cambia la pantalla', () => {
  for (const t of ['Juan tenía tres hijos', 'tengo a Daniel 10 minutos esperando', 'sigue adelante hermano', 'todos adelante', 'el siguiente punto es la fe', 'los hechos hablan', 'buenas noches iglesia', 'Daniel y Pedro llegaron', '', 'es anterior a eso'])
    assert.equal(ver(t, { voz: true }), null, t);
});
test('órdenes', () => {
  assert.equal(ver('siguiente versículo'), 'siguiente');
  assert.equal(ver('Versículo anterior.'), 'anterior');
  for (const t of ['limpiar', 'limpiar pantalla', 'borrar la pantalla', 'limpiar las pantallas']) assert.equal(ver(t), 'limpiar', t);
  for (const t of ['sigue', 'pasa al siguiente', 'el siguiente versículo por favor', 'adelante']) assert.equal(ver(t, { voz: true }), 'siguiente', t);
  for (const t of ['atrás', 'volver', 'regresa al versículo anterior']) assert.equal(ver(t, { voz: true }), 'anterior', t);
  for (const t of ['limpia la pantalla', 'quítalo', 'quita el versículo', 'apaga la pantalla', 'pantalla en negro']) assert.equal(ver(t, { voz: true }), 'limpiar', t);
  assert.deepEqual(interpretar('versículo 17 al 19'), { orden: 'verso', desde: 17, hasta: 19, duda: false });
  assert.equal(interpretar('lee el versículo 18 por favor', { voz: true }).desde, 18);
});
test('citas imposibles o dudosas avisan', () => {
  assert.equal(ver('Juan capítulo 45 versículo 2'), 'error');
  assert.equal(ver('Corintios 13:4'), 'error');
});
test('escrito, el capítulo solo vale entero', () => assert.equal(ver('Marcos 2').replace('?', ''), 'MRK 2'));
test('sin decir primera o segunda se ofrecen las que existen', () => {
  assert.deepEqual(interpretar('Corintios 13 4', { voz: true }).opciones.map(c => c.libro.id), ['1CO', '2CO']);
  assert.deepEqual(interpretar('Pedro 5 7', { voz: true }).opciones.map(c => c.libro.id), ['1PE']);
});
test('una pausa entre capítulo y versículo se une', () => {
  for (const t of ['dieciséis', 'versículo 16', '16 al 18', 'el dieciséis']) assert.ok(esContinuacion(t), t);
  for (const t of ['y dijo Jesús', 'hermanos', '']) assert.ok(!esContinuacion(t), t);
});
