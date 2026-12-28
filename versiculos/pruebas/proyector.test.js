import test from 'node:test';
import assert from 'node:assert/strict';
import { crearProyector } from '../publico/proyector.js';
import { leerVerso, separarPasaje } from '../publico/biblia.js';
import { ES_CLAVE, ES_SALA, nuevaClave, salaDe } from '../publico/sala.js';

const crear = (versos = {}) => { const salidas = []; return { p: crearProyector(id => leerVerso(versos, id), e => salidas.push(e)), salidas }; };
const largo = n => 'x'.repeat(200) + n;
const JUAN5 = { 'JHN.5.1': largo(1), 'JHN.5.2': largo(2), 'JHN.5.3': largo(3) };

test('pasaje guardado: avanza por partes, retrocede y limpia', () => {
  const { p, salidas } = crear(JUAN5);
  assert.equal(p.decir('Juan 5:1-3').estado.paginas, 3);
  assert.equal(p.decir('siguiente').estado.referencia, 'Juan 5:2');
  assert.equal(p.decir('anterior').estado.referencia, 'Juan 5:1');
  assert.match(p.decir('anterior').aviso, /primer versículo/);
  assert.equal(p.decir('versículo 3').estado.versos[0].texto, largo(3));
  assert.deepEqual(p.decir('limpiar').estado, { visible: false });
  assert.equal(salidas.length, 5);
});
test('lo no guardado va a Bible.com', () => {
  const { p } = crear();
  assert.match(p.decir('Juan 3:16').estado.versos[0].texto, /^Porque de tal manera/);
  assert.equal(p.decir('Romanos 8:28-29').estado.externo, 'https://www.bible.com/es/bible/149/ROM.8.28-29.RVR1960');
  assert.equal(p.decir('siguiente').estado.referencia, 'Romanos 8:30');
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
