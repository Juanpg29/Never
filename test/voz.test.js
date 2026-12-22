import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { abrirBase } from '../server/base.js';
import { crearApp } from '../server/app.js';
import { crearOido } from '../server/voz.js';
import { trasLlamada } from '../public/hola.js';

test('reconoce su nombre y separa la petición', () => {
  for (const [t, r] of [['hola alba qué citas tengo', 'qué citas tengo'], ['Hola, Alba. ¿Qué citas tengo?', '¿Qué citas tengo?'], ['oye alba', ''], ['bueno hola alba prepare mi día', 'prepare mi día']]) assert.equal(trasLlamada(t), r);
  for (const t of ['hola ana', 'mi hermana alba me llamó', 'hola albania', 'al alba', 'hola a la gente', 'chola alba', '']) assert.equal(trasLlamada(t), null);
});
test('el modelo se descarga una vez y solo si es el esperado', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'voz-')); const datos = Buffer.from('modelo'); let veces = 0; const traer = async () => { veces++; return { ok: true, arrayBuffer: async () => datos }; };
  const mal = crearOido(dir, { traer, modelo: { url: 'x', sha256: 'otro' } }); await assert.rejects(mal.preparar(), /no es el esperado/); assert.equal(mal.lista(), false); assert.deepEqual(readdirSync(dir), []);
  veces = 0; const bien = crearOido(dir, { traer, modelo: { url: 'x', sha256: createHash('sha256').update(datos).digest('hex') } });
  const base = abrirBase(join(dir, 'b')); const srv = crearApp(base, { codigoInstalacion: 'abc', oido: bien }); await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const U = `http://127.0.0.1:${srv.address().port}`;
  try {
    assert.equal((await fetch(`${U}/api/voz`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status, 401); assert.equal((await fetch(`${U}/voz/es-042.zip`)).status, 404);
    await Promise.all([bien.preparar(), bien.preparar()]); await bien.preparar(); assert.equal(veces, 1);
    const z = await fetch(`${U}/voz/es-042.zip`); assert.equal(await z.text(), 'modelo');
    // El permiso para compilar código es solo del hilo de voz; la página conserva su política estricta.
    assert.match((await fetch(`${U}/voz/motor.js`)).headers.get('content-security-policy'), /unsafe-eval/); assert.doesNotMatch((await fetch(`${U}/`)).headers.get('content-security-policy'), /unsafe-eval/);
    for (const [, [f]] of Object.entries(bien.archivos)) assert.ok(existsSync(f), f);
  } finally { srv.close(); srv.closeAllConnections(); base.cerrar(); rmSync(dir, { recursive: true }); }
});
