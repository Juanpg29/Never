// El modelo gratuito: se prueba el método con un motor falso; el real necesita gigas de descarga.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { crearLocal } from '../server/alba/local.js';
import { herramientasDe } from '../server/alba/herramientas.js';
import { Fallo } from '../server/validar.js';

const P = 'a'.repeat(24); const C = 'c'.repeat(24);
/** `guion` son los pasos que elige el modelo; un texto es la respuesta final. */
function armar(guion, ejecutar, { textoFinal = 'Listo.' } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'loc-')); const modelo = { nombre: 'x', url: 'https://x/m.gguf', bytes: 4, sha256: '' }; writeFileSync(join(dir, 'm.gguf'), 'abcd');
  const visto = []; const sesion = (sistema, mensajes) => ({ async decir(t, { esquema, alTexto }) { visto.push({ t, esquema }); if (esquema) return JSON.stringify({ razon: '', paso: guion.shift() ?? { herramienta: 'responder' } }); for (const d of textoFinal.match(/.{1,3}/gs)) alTexto(d); return { corte: false }; }, historia: () => [...mensajes, 1], cerrar() {} });
  const ia = crearLocal(dir, { modelo, cargar: async () => ({ sesion }) }); const hechas = [];
  return { visto, hechas, pide: (texto, historia = []) => { let dicho = ''; return ia.turno({ sistema: 'S', herramientas: herramientasDe('psicologo'), historia, texto, contexto: '', alTexto: (d) => { dicho += d; }, ejecutar: async (n, x) => { hechas.push([n, x]); return ejecutar(n, x); } }).then((r) => ({ ...r, dicho })); } };
}
const busca = { total: 1, pacientes: [{ paciente: P, nombre: 'Ana Ruiz' }] };

test('sin referencia, primero busca; el identificador nunca llega al modelo', async () => {
  const x = armar([{ herramienta: 'proponer_cita', datos: { paciente_buscado: 'Ana' } }, { herramienta: 'proponer_cita', datos: { paciente: 'paciente_1_ana', inicio: '2030-01-07T10:00', duracion: null } }], (n) => (n === 'buscar_pacientes' ? busca : { preparada: true }));
  const r = await x.pide('Agenda a Ana'); assert.deepEqual(x.hechas, [['buscar_pacientes', { texto: 'Ana' }], ['proponer_cita', { paciente: P, inicio: '2030-01-07T10:00' }]]);
  assert.match(r.dicho, /^Preparé la acción/); assert.equal(r.dicho, r.texto); assert.ok(!JSON.stringify(x.visto).includes(P));
  const cita = x.visto[1].esquema.properties.paso.oneOf.find((o) => o.properties.herramienta.const === 'proponer_cita'); assert.deepEqual(cita.properties.datos.properties.paciente, { enum: ['paciente_1_ana'] });
});
test('si la propuesta falla, lo dice la aplicación y no el modelo', async () => {
  const x = armar([{ herramienta: 'proponer_gasto', datos: {} }], () => { throw new Fallo(400, 'Falta el importe.'); }, { textoFinal: 'Ya lo registré.' });
  assert.equal((await x.pide('Anota un gasto')).texto, 'No pude preparar la acción. Falta el importe.');
});
test('no puede presumir de algo que no preparó, ni mostrar referencias', async () => {
  const x = armar([{ herramienta: 'ver_agenda', datos: { desde: '2030-01-07', hasta: '2030-01-07' } }], () => [{ cita: C, paciente: 'Ana Ruiz' }], { textoFinal: 'Preparé el cambio de Ana (cita_1). La **cita\\_1** sigue.' });
  const r = await x.pide('Mis citas'); assert.match(r.texto, /^Preparé el cambio de Ana\. La \*\*cita\*\* sigue\.\n\nNo hay ninguna acción preparada/);
});
test('el riesgo activo va primero y la evidencia lleva sus citas', async () => {
  const x = armar([{ herramienta: 'leer_expediente', datos: { paciente: 'paciente_1_ana' } }, { herramienta: 'buscar_evidencia', datos: { consulta: 'depression' } }], (n) => (n === 'leer_expediente' ? { alertas_de_riesgo: [{ tipo: 'Suicidio', activa: true }] } : { publicaciones: [{ cita: '[1]' }] }));
  const r = await x.pide('Resuma el expediente'); assert.match(r.texto, /^\*\*Alerta de riesgo activa: Suicidio/); assert.match(r.texto, /\[1\]$/);
});
test('para datos de la consulta, el primer paso no puede ser contestar', async () => {
  const x = armar([], () => []); const hay = (v) => v.esquema.properties.paso.oneOf.some((o) => o.properties.herramienta.const === 'responder');
  await x.pide('¿Quién debe dinero?'); assert.equal(hay(x.visto[0]), false); await x.pide('¿Qué es la ansiedad?'); assert.equal(hay(x.visto.at(-2)), true);
});
test('descarga: comprueba la huella y no instala un archivo distinto', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'loc-')); const sha256 = createHash('sha256').update('abcd').digest('hex'); let cuerpo = 'otro'; let avisado = false;
  const ia = crearLocal(dir, { modelo: { nombre: 'x', url: 'https://x/m.gguf', bytes: 4, sha256 }, traer: async () => new Response(cuerpo) }); ia.alInstalar = () => { avisado = true; };
  const espera = async (f) => { for (let i = 0; i < 100 && !f(); i++) await new Promise((r) => setTimeout(r, 10)); };
  await assert.rejects(ia.json({ sistema: '', texto: '', esquema: { type: 'object', properties: {} } }), { codigo: 503 });
  ia.preparar(); await espera(() => ia.descarga?.error); assert.match(ia.descarga.error, /no es el esperado/); assert.equal(ia.conectada, false); assert.ok(!existsSync(join(dir, 'm.gguf.parcial')));
  cuerpo = 'abcd'; ia.preparar(); await espera(() => ia.conectada); assert.ok(ia.conectada && !ia.descarga); await espera(() => avisado); assert.ok(avisado);
});
test('detener contesta en el acto y la siguiente petición espera su turno', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'loc-')); writeFileSync(join(dir, 'm.gguf'), 'abcd'); let soltar; const lento = new Promise((r) => { soltar = r; }); let n = 0;
  const ia = crearLocal(dir, { modelo: { nombre: 'x', url: 'https://x/m.gguf', bytes: 4, sha256: '' }, cargar: async () => ({ sesion: () => ({ async decir() { if (!n++) await lento; return '{"a":1}'; }, historia: () => [], cerrar() {} }) }) });
  const c = new AbortController(); const e = { type: 'object', properties: { a: { type: 'integer' } } }; const una = ia.json({ sistema: '', texto: '', esquema: e, senal: c.signal }); const dos = ia.json({ sistema: '', texto: '', esquema: e });
  await new Promise((r) => setTimeout(r, 20)); c.abort(); await assert.rejects(una, { codigo: 499 }); assert.equal(n, 1); soltar(); assert.deepEqual((await dos).dato, { a: 1 });
});
