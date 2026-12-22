import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { abrirBase } from '../server/base.js';
import { crearCerebro, extraerSenales, leerMedline, TEMAS } from '../server/aprende/cerebro.js';
import { entrenar, sugerir } from '../server/aprende/motor.js';
import { raicesFrase, buscarFrase, normalizar } from '../server/aprende/texto.js';
import { GUIA } from '../server/aprende/guia.js';

const dir = mkdtempSync(join(tmpdir(), 'cer-')); const base = abrirBase(dir);
test.after(() => { base.cerrar(); rmSync(dir, { recursive: true }); });
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const HTML = '<p>La depresión es grave.</p><p>Los síntomas incluyen:</p><ul><li>Tristeza</li><li>Dolores de cabeza frecuentes</li><li>Moverse lentamente</li></ul><p>Los tratamientos para los síntomas son:</p><ul><li>Caminar mucho</li></ul>';
const xml = (t, h) => `<?xml version="1.0"?><nlmSearchResult><list><document rank="0" url="https://medlineplus.gov/spanish/x.html"><content name="title">${esc(`<span class="qt0">${t}</span>`)}</content><content name="FullSummary">${esc(h)}</content></document><document rank="1" url="https://malo.example/x"><content name="title">Depresión</content><content name="FullSummary">x</content></document></list></nlmSearchResult>`;
let texto = HTML; const pedidas = [];
const descargar = async (u) => {
  pedidas.push(u);
  if (u.includes('wsearch')) return xml(new URL(u).searchParams.get('term') === 'depresion' ? 'Depresión' : 'Otra cosa', texto);
  if (u.includes('esearch')) return JSON.stringify({ esearchresult: { idlist: ['123', '../mal'] } });
  return JSON.stringify({ result: { 123: { title: 'A <i>review</i>', source: 'J Test', pubdate: '2026' } } });
};

test('todos los diagnósticos de la guía tienen fuente', () => { for (const g of GUIA) assert.ok(TEMAS[g.codigo], g.codigo); });
test('extrae solo listas de síntomas y solo enlaces oficiales', () => {
  assert.deepEqual(extraerSenales(HTML), ['Tristeza', 'Dolores de cabeza frecuentes', 'Moverse lentamente']);
  assert.equal(leerMedline(xml('Depresión', HTML)).length, 1);
});
test('busca frases en notas respetando negación', () => {
  const b = (f, t) => !!buscarFrase(normalizar(t), raicesFrase(f));
  assert.ok(b('Dolores de cabeza frecuentes', 'Refiere dolor y dolores de cabeza muy frecuentes.'));
  assert.ok(!b('Dolores de cabeza frecuentes', 'Niega dolores de cabeza frecuentes.'));
  assert.ok(!b('Dolores de cabeza', 'Dolores de espalda. Se golpeó la cabeza.'));
  assert.ok(!b('Incapacidad para relajarse', 'Pudo relajarse bien.'));
});
test('ciclo: leer, proponer, aprobar, influir sin bastar por sí solo', async () => {
  const c = crearCerebro(base, { descargar, pausa: 0 });
  const nota = [{ fecha: '2026-01-01', texto: 'Tristeza. Dolores de cabeza frecuentes.' }];
  const solo = [{ fecha: '2026-01-01', texto: 'Dolores de cabeza frecuentes, parece moverse lentamente.' }];
  const s = (n) => sugerir(n, entrenar([]), { extra: c.extra() })[0];
  assert.equal((await c.leer()).propuestas, 2, 'lo ya cubierto por la guía (tristeza) no se propone');
  assert.ok(pedidas.every((u) => /^https:\/\/(wsearch\.nlm|eutils\.ncbi\.nlm)\.nih\.gov\//.test(u)));
  assert.equal(c.extra().size, 0); const antes = s(nota).puntos;
  for (const p of c.resumen().propuestas) assert.ok(c.decidir(p.id, true, 'u'));
  assert.ok(s(nota).puntos > antes);
  assert.ok(s(nota).senales.some((x) => x.origen === 'MedlinePlus'));
  assert.equal(s(solo), undefined, 'solo con señales de internet no hay sugerencia');
  const r2 = await c.leer(); assert.equal(r2.propuestas, 0); assert.equal(r2.nuevos, 0);
  c.decidir(c.resumen().propuestas[0].id, false, 'u');
  assert.equal((await c.leer()).propuestas, 0, 'lo rechazado no vuelve');
  texto = HTML.replace('Moverse lentamente', 'Hablar lentamente');
  const r3 = await c.leer(); assert.equal(r3.nuevos, 1); assert.equal(r3.propuestas, 1);
});
test('reintenta ante 429 y permite reescribir la señal', async () => {
  let n = 0; texto = HTML.replace('Moverse lentamente', 'Llevarse las manos al rostro');
  const c = crearCerebro(base, { pausa: 0, descargar: async (u) => { if (n++ === 0) throw new Error('Respuesta 429'); return descargar(u); } });
  assert.equal((await c.leer()).errores, 0);
  const p = c.resumen().propuestas.find((x) => x.frase.startsWith('Llevarse'));
  assert.ok(!c.decidir(p.id, true, 'u', 'de la'), 'frase sin contenido');
  assert.ok(c.decidir(p.id, true, 'u', 'se cubre el rostro'));
  assert.ok(sugerir([{ fecha: '', texto: 'Tristeza. Se cubre el rostro.' }], entrenar([]), { extra: c.extra() })[0].senales.some((x) => x.nombre.startsWith('Llevarse')));
});
test('una fuente caída se registra y no borra lo aprendido', async () => {
  const c = crearCerebro(base, { descargar: async () => { throw new Error('caída'); }, pausa: 0 });
  const n = c.resumen().documentos; const r = await c.leer();
  assert.equal(r.bien, 0); assert.equal(r.errores, 6); assert.equal(c.resumen().documentos, n); assert.match(c.resumen().ultima.error, /caída/);
});
test('el descargador real rechaza sitios fuera de la lista', async () => {
  const src = await import('node:fs').then((f) => f.readFileSync('server/aprende/cerebro.js', 'utf8'));
  assert.match(src, /redirect: 'error'/); assert.match(src, /HOSTS\.has/);
});
