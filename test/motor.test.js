import test from 'node:test';
import assert from 'node:assert/strict';
import { analizarRiesgos, entrenar, sugerir, evaluar } from '../server/aprende/motor.js';
import { GUIA, RIESGOS } from '../server/aprende/guia.js';
import { normalizar, buscar } from '../server/aprende/texto.js';

const vacio = entrenar([]);
const s = (t, m = vacio) => sugerir([{ fecha: '2026-01-01', texto: t }], m);
const codigos = (t, m) => s(t, m).map((x) => x.codigo);
const riesgo = (t) => analizarRiesgos([{ fecha: '2026-01-01', texto: t }]);

test('todas las expresiones de la guía compilan y no aceptan vacío', () => {
  for (const g of GUIA) for (const [n, , e] of g.s) assert.ok(!new RegExp(`^(?:${e})$`).test(''), n);
  for (const [n, e] of RIESGOS) assert.ok(!new RegExp(`^(?:${e})$`).test(''), n);
});
test('reconoce cuadros típicos', () => {
  for (const [t, c] of [
    ['Ánimo deprimido, ya no disfruta nada, insomnio, fatiga y culpa.', 'F32.9'],
    ['Se preocupa por todo, no puede controlar la ansiedad, tensión muscular.', 'F41.1'],
    ['Tuvo ataques de pánico con palpitaciones y miedo a morir.', 'F41.0'],
    ['Tras el asalto tiene pesadillas, flashbacks e hipervigilancia.', 'F43.10'],
    ['Se lava las manos sin parar por obsesiones con gérmenes; compulsiones.', 'F42.2'],
    ['Euforia, duerme tres horas pero se siente con energía, gastos impulsivos.', 'F31.9'],
    ['Conflicto de pareja, no se comunican.', 'Z63.0'],
  ]) assert.equal(codigos(t)[0], c, t);
});
test('respeta negaciones', () => {
  assert.deepEqual(codigos('Niega tristeza, insomnio, fatiga, culpa o pérdida de interés.'), []);
  assert.deepEqual(codigos('No presenta alucinaciones ni delirios.'), []);
  assert.deepEqual(codigos('No refiere ataques de pánico, palpitaciones ni miedo a morir.'), []);
  assert.ok(codigos('Niega consumo de alcohol pero refiere tristeza, llanto y pérdida de interés.').includes('F32.9'));
  assert.ok(!buscar(normalizar('No puede evitar preocuparse'), 'preocuparse')[0].negado);
  assert.ok(buscar(normalizar('No tiene ansiedad'), 'ansiedad')[0].negado);
});
test('las vivencias de fe no se toman como psicosis', () => {
  assert.deepEqual(codigos('Siente que Dios le habla en la oración. Escuchó la voz de Dios en el culto. Cree en los ángeles.'), []);
  assert.ok(codigos('Escucha voces que le ordenan hacerse daño y cree que lo persiguen.').includes('F29'));
});
test('pocos síntomas generales no producen diagnóstico', () => {
  assert.deepEqual(codigos('Fatiga e insomnio esta semana.'), []);
  assert.equal(codigos('Insomnio crónico desde hace seis meses.')[0], 'F51.01');
  assert.deepEqual(codigos('Paciente estable, buen ánimo.'), []);
});
test('riesgo: alerta, y lo negado queda visible', () => {
  assert.equal(riesgo('Tiene ideación suicida con plan.')[0].activo, true);
  assert.equal(riesgo('Niega ideación suicida.')[0].activo, false);
  assert.equal(riesgo('Niega plan, pero refiere pensamientos de muerte.')[0].activo, true);
  assert.equal(riesgo('Sin apetito, ideación suicida pasiva.')[0].activo, true);
  assert.equal(riesgo('No duerme, piensa en quitarse la vida.')[0].activo, true);
  assert.equal(riesgo('No quiere vivir.')[0].activo, true);
  for (const t of ['Dice que no quiere vivir', 'Ya no quiere vivir así', 'Piensa que sería mejor estar muerta', 'Se corta los brazos', 'No duerme y tiene ideas de muerte', 'No solo está triste, también quiere morir', 'Niega consumo de alcohol y tiene ideas de muerte', 'Sin sueño, pensamientos de morir', 'No come y se corta']) assert.equal(riesgo(t)[0]?.activo, true, t);
  for (const t of ['Sin ideas suicidas actuales.', 'No presenta ideación suicida', 'Niega tristeza, insomnio e ideación suicida', 'No hay historial de intentos suicidas']) assert.equal(riesgo(t)[0]?.activo, false, t);
  assert.deepEqual(riesgo('Buen ánimo.'), []);
});
test('cita el fragmento original con acentos', () => {
  assert.match(riesgo('Él expresó ideación suicida — según su mamá.')[0].citas[0].texto, /expresó ideación suicida/);
});

const caso = (texto, codigo, i) => ({ paciente: String(i), texto, diagnosticos: codigo ? [{ codigo, nombre: codigo }] : [], descartados: [] });
const historia = [
  ...['bruxismo nocturno y estómago revuelto', 'bruxismo, estómago revuelto diario', 'estómago revuelto con bruxismo', 'bruxismo nocturno, estómago delicado'].map((t, i) => caso(t, 'F41.1', i)),
  ...['aislada en cuarto oscuro', 'cuarto oscuro, aislada siempre', 'aislada, prefiere cuarto oscuro', 'cuarto oscuro y aislada'].map((t, i) => caso(t, 'F32.9', i + 9)),
];
test('aprende señales que la guía no conoce', () => {
  const nota = 'Llega con bruxismo nocturno y estómago revuelto.';
  assert.deepEqual(codigos(nota), []);
  const r = s(nota, entrenar(historia));
  assert.equal(r[0].codigo, 'F41.1');
  assert.equal(r[0].casos, 4);
  assert.ok(r[0].palabras.includes('bruxismo'));
});
test('aprende diagnósticos nuevos y exige mínimo de casos', () => {
  const con = (n) => entrenar([...historia, ...Array.from({ length: n }, (_, i) => caso('tartamudeo bloqueos silábicos lectura', 'F80.81', 50 + i))]);
  assert.deepEqual(codigos('tartamudeo con bloqueos silábicos en lectura', con(2)), []);
  assert.equal(codigos('tartamudeo con bloqueos silábicos en lectura', con(3))[0], 'F80.81');
});
test('descartar reduce la confianza', () => {
  const t = 'Conflicto de pareja, no se comunican.';
  const m = entrenar(Array.from({ length: 4 }, (_, i) => ({ ...caso('', null, i), descartados: [{ codigo: 'Z63.0' }] })));
  assert.ok(s(t, m)[0].puntos < s(t)[0].puntos);
});
test('términos de un solo paciente no entran al modelo', () => {
  const m = entrenar([...historia, caso('Fulanito bruxismo', 'F41.1', 99)]);
  assert.ok(![...m.idf.keys()].some((k) => k.startsWith('fulan')));
});
test('la evaluación necesita 10 casos y mide el aprendizaje', () => {
  assert.equal(evaluar(historia).evaluados, 0);
  const e = evaluar([...historia, ...historia]);
  assert.equal(e.evaluados, 16);
  assert.ok(e.conAprendizaje > e.soloGuia);
});
