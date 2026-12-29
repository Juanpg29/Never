import test from 'node:test';
import assert from 'node:assert/strict';
import { crearProyector } from '../publico/proyector.js';
import { leerVerso, modernizar, separarPasaje } from '../publico/biblia.js';
import { ES_CLAVE, ES_SALA, nuevaClave, salaDe } from '../publico/sala.js';

import fs from 'node:fs';
import { LIBROS } from '../publico/citas.js';

const BIBLIA = JSON.parse(fs.readFileSync(new URL('../publico/rv1909.json', import.meta.url)));
const crear = (versos = {}, completa = false) => { const salidas = []; return { p: crearProyector(id => leerVerso(versos, id), () => BIBLIA, () => ({ web: !completa, antiguo: false, letras: 380 }), e => salidas.push(e)), salidas }; };
const largo = n => 'x'.repeat(200) + n;
const JUAN5 = { 'JHN.5.1': largo(1), 'JHN.5.2': largo(2), 'JHN.5.3': largo(3) };

test('pasaje guardado: avanza por partes, retrocede y limpia', () => {
  const { p, salidas } = crear(JUAN5);
  assert.equal(p.decir('Juan 5:1-3').estado.paginas, 3);
  assert.equal(p.decir('siguiente').estado.referencia, 'Juan 5:2');
  assert.equal(p.decir('anterior').estado.referencia, 'Juan 5:1');
  assert.equal(p.decir('versículo 3').estado.versos[0].texto, largo(3));
  assert.deepEqual(p.decir('limpiar').estado, { visible: false });
  assert.equal(salidas.length, 5);
});
test('si se prefiere la web, lo no guardado va a Bible Gateway', () => {
  const { p } = crear();
  assert.equal(p.decir('Juan 3:16').estado.version, 'RV1960');
  assert.match(p.decir('Romanos 8:28-29').estado.externo, /search=Romanos%208%3A28-29&version=RVR1960/);
  assert.equal(p.decir('siguiente').estado.referencia, 'Romanos 8:30');
});
test('la Biblia está completa', () => {
  assert.deepEqual(Object.keys(BIBLIA), LIBROS.map(l => l.id));
  let total = 0;
  for (const l of LIBROS) {
    assert.equal(BIBLIA[l.id].length, l.caps, l.nombre);
    for (const [i, c] of BIBLIA[l.id].entries()) for (const [j, t] of c.entries()) {
      total++;
      assert.ok(typeof t === 'string' && t.length > 4 && !/[<>\\¶{}\[\]|]|  /.test(t), `${l.id} ${i + 1}:${j + 1} «${t}»`);
    }
  }
  assert.ok(total > 31_000 && total < 31_200, String(total));
});
test('todo sale en la app: RV1960 si está guardado, si no RV1909, sin mezclar', () => {
  const { p } = crear({ 'ROM.8.28': 'guardado' }, BIBLIA);
  assert.equal(p.decir('Romanos 8:28').estado.version, 'RV1960');
  const e = p.decir('Romanos 8:28-29').estado;
  assert.equal(e.version, 'RV1909');
  assert.notEqual(e.versos[0].texto, 'guardado');
  assert.match(p.decir('Juan 3:99').aviso, /termina en el versículo 36/);
  assert.equal(p.decir('Juan 3:36').estado.referencia, 'Juan 3:36');
  assert.equal(p.decir('siguiente').estado.referencia, 'Juan 4:1');
  assert.equal(p.decir('anterior').estado.referencia, 'Juan 3:36');
  p.decir('Apocalipsis 22:21');
  assert.match(p.decir('siguiente').aviso, /termina Apocalipsis/);
});
test('otro control sigue donde iba la sala', () => {
  const a = crear(JUAN5).p, b = crear(JUAN5).p;
  a.decir('Juan 5:1-3'); a.decir('siguiente');
  b.adoptar(a.estado());
  assert.deepEqual(b.estado(), a.estado());
  assert.equal(b.decir('siguiente').estado.referencia, 'Juan 5:3');
});
test('separar un pasaje pegado', () => {
  assert.deepEqual(separarPasaje('28 Texto uno, 7 veces.\n29Texto dos.', 28, 29), ['Texto uno, 7 veces.', 'Texto dos.']);
  assert.deepEqual(separarPasaje('16 Porque', 16, 16), ['Porque']);
  assert.equal(separarPasaje('sin números', 1, 2), null);
});
test('la sala sale siempre igual de la clave', async () => {
  const c = nuevaClave();
  assert.match(c, ES_CLAVE);
  assert.match(await salaDe(c), ES_SALA);
  assert.equal(await salaDe(c), await salaDe(c));
  assert.notEqual(await salaDe(c), await salaDe(nuevaClave()));
});
test('la numeración sigue la de RV1960 donde la edición de 1909 difería', () => {
  const v = (l, c, n) => BIBLIA[l][c - 1][n - 1];
  assert.match(v('NUM', 12, 16), /^Y después movió/);
  assert.match(v('JOB', 40, 1), /respondió Jehová/);
  assert.match(v('JON', 1, 17), /gran pez/);
  assert.match(v('JDG', 14, 19), /^Y el espíritu de Jehová/);
  assert.match(v('ACT', 19, 41), /despidió/);
  assert.match(v('2CO', 13, 14), /^La gracia.*Amén\.$/);
});
test('capítulos enteros y pasajes entre capítulos', () => {
  const { p } = crear({}, BIBLIA);
  assert.equal(p.decir('Salmo 23').estado.cita, 'Salmos 23:1-6');
  const e = p.decir('Juan 3:36-4:2').estado;
  assert.equal(e.cita, 'Juan 3:36-4:2');
  assert.deepEqual(e.versos.map(v => v.num), ['36', '4:1', '2'].slice(0, e.versos.length));
  assert.equal(p.decir('Mateo 5:3 en adelante').estado.cita, 'Mateo 5:3-48');
  const q = crear({}, BIBLIA).p;
  q.adoptar(e);
  assert.deepEqual(q.estado(), e);
});
test('dudas y modo confirmar: se sugiere sin tocar la pantalla', () => {
  const { p, salidas } = crear({}, BIBLIA);
  assert.deepEqual(p.decir('Mateo 5', { voz: true }).sugerencias, ['Mateo 5']);
  assert.deepEqual(p.decir('Marcos 10 15 personas', { voz: true }).sugerencias, ['Marcos 10:15']);
  assert.deepEqual(p.decir('Corintios 13 4', { voz: true }).sugerencias, ['1 Corintios 13:4', '2 Corintios 13:4']);
  assert.deepEqual(p.decir('Juan 3:16', { voz: true, confirmar: true }).sugerencias, ['Juan 3:16']);
  assert.equal(salidas.length, 0);
  assert.equal(p.decir('Juan 3:16', { confirmar: true }).hecho, true);
});
test('ortografía actual sin cambiar palabras', () => {
  assert.equal(modernizar('Y sabemos que á los que á Dios aman; fué y dió. É hizo Él más ó menos'), 'Y sabemos que a los que a Dios aman; fue y dio. E hizo Él más o menos');
});
