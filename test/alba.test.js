import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { abrirBase } from '../server/base.js';
import { crearApp, ahoraLocal } from '../server/app.js';
import { crearModelo } from '../server/alba/modelo.js';
import { crearEvidencia } from '../server/alba/evidencia.js';
import { sumarDias } from '../server/validar.js';

// Modelo de mentira: cada prueba escribe el guion de lo que «responde».
let guion = []; const vistas = [];
const cliente = { messages: { stream(p) {
  vistas.push(structuredClone(p)); const r = guion.shift(); const oyentes = {};
  return { on(k, f) { oyentes[k] = f; return this; }, async finalMessage() { if (!r) throw new Error('guion vacío'); if (r instanceof Error) throw r; const content = typeof r === 'function' ? r(p) : r; for (const b of content) if (b.type === 'text') oyentes.text?.(b.text); return { content, stop_reason: content.fin ?? (content.some((b) => b.type === 'tool_use') ? 'tool_use' : 'end_turn'), usage: { input_tokens: 1000, output_tokens: 100, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 } }; } };
} } };
const dice = (t) => [{ type: 'thinking', thinking: '', signature: 'f' }, { type: 'text', text: t }];
const usa = (...l) => l.map(([name, input], i) => ({ type: 'tool_use', id: `t${i}${Math.random()}`, name, input }));
const resultado = (p) => p.messages.at(-1).content.map((c) => (c.is_error ? { error: c.content } : JSON.parse(c.content)));

const XML = '<PubmedArticleSet><PubmedArticle><PMID Version="1">111</PMID><ArticleTitle>Behavioral activation &amp; depression</ArticleTitle><ISOAbbreviation>J Test</ISOAbbreviation><PubDate><Year>2024</Year></PubDate><PublicationType UI="x">Meta-Analysis</PublicationType><AbstractText Label="A">Works <i>moderately</i>.</AbstractText></PubmedArticle><PubmedArticle><PMID>222</PMID><ArticleTitle>Malo</ArticleTitle><PublicationType>Retracted Publication</PublicationType></PubmedArticle></PubmedArticleSet>';
const salidas = [];
const evidencia = crearEvidencia({ pausa: 0, descargar: async (u) => { salidas.push(u); return { ok: true, text: async () => (/esearch/.test(u) ? '{"esearchresult":{"idlist":["111","222"]}}' : XML) }; } });

const dir = mkdtempSync(join(tmpdir(), 'alba-')); const base = abrirBase(dir);
const srv = crearApp(base, { codigoInstalacion: 'abc', ia: crearModelo({ cliente }), evidencia });
await new Promise((r) => srv.listen(0, '127.0.0.1', r)); const U = `http://127.0.0.1:${srv.address().port}`;
test.after(() => { srv.close(); srv.closeAllConnections(); base.cerrar(); rmSync(dir, { recursive: true }); });
function cuenta() {
  let ck = '';
  return async (metodo, ruta, b) => {
    const r = await fetch(`${U}/api/${ruta}`, { method: metodo, headers: { cookie: ck, ...(b ? { 'content-type': 'application/json' } : {}) }, body: b && JSON.stringify(b) });
    const g = r.headers.get('set-cookie'); if (g) ck = g.split(';')[0]; const t = await r.text();
    return { c: r.status, d: /ndjson/.test(r.headers.get('content-type')) ? t.trim().split('\n').map(JSON.parse) : JSON.parse(t) };
  };
}
const clave = 'contrasena-larga-1'; const [ana, luis, rec] = [cuenta(), cuenta(), cuenta()];
await ana('POST', 'instalar', { nombre: 'Ana', correo: 'ana@x.pr', clave, codigo: 'abc' });
for (const [n, rol, c] of [['luis', 'psicologo', luis], ['rec', 'recepcion', rec]]) { await ana('POST', 'usuarios', { nombre: n, correo: `${n}@x.pr`, rol, clave }); await c('POST', 'entrar', { correo: `${n}@x.pr`, clave }); }
const hoy = ahoraLocal().slice(0, 10); let lunes = sumarDias(hoy, 7); while (new Date(`${lunes}T00:00Z`).getUTCDay() !== 1) lunes = sumarDias(lunes, 1);
const pac = async (c, d) => (await c('POST', 'pacientes', d)).d.id;
const si = await pac(ana, { nombre: 'Zutana Secreta', motivo: 'Tristeza', ia: true, consiente: true, telefono: '787-555-0101', correo: 'z@x.pr' }); const no = await pac(ana, { nombre: 'Mengano Callado' }); const deLuis = await pac(luis, { nombre: 'Ajeno Privado', ia: true });
await ana('POST', `pacientes/${si}/notas`, { fecha: sumarDias(hoy, -3), contenido: 'Zutana refiere llanto diario. Dejó el coro.' });
await ana('POST', `pacientes/${no}/notas`, { fecha: sumarDias(hoy, -3), contenido: 'nota sin permiso' });
const charla = async (c, b = {}) => (await c('POST', 'alba/charlas', b)).d.id;
const habla = async (c, id, texto, ...g) => { guion = g; const r = await c('POST', `alba/charlas/${id}/mensaje`, { texto }); return { ...r, fin: Array.isArray(r.d) ? r.d.find((x) => x.t === 'fin')?.d.charla : null, acciones: Array.isArray(r.d) ? r.d.filter((x) => x.t === 'accion').map((x) => x.d) : [] }; };

test('seguimiento clínico: historial, límites y permisos', async () => {
  assert.equal((await rec('GET', `pacientes/${si}/seguimiento`)).c, 403); assert.equal((await luis('GET', `pacientes/${si}/seguimiento`)).c, 404);
  const { d: { id } } = await ana('POST', `pacientes/${si}/seguimiento`, { clase: 'objetivo', titulo: 'Volver al coro', fecha: sumarDias(hoy, -1) });
  assert.equal((await ana('PUT', `seguimiento/${id}`, { avance: 120 })).c, 400); assert.equal((await luis('PUT', `seguimiento/${id}`, { avance: 10 })).c, 404);
  assert.equal((await ana('PUT', `seguimiento/${id}`, { avance: 40, comentario: 'Fue un domingo' })).c, 200);
  const [o] = (await ana('GET', `pacientes/${si}/seguimiento`)).d; assert.deepEqual([o.avance, o.titulo, o.historial.length], [40, 'Volver al coro', 2]);
});
test('cuentas: balance, exceso, anulación y alcance por psicólogo', async () => {
  const f = (await rec('POST', 'cobros', { paciente: si, monto: '100.10', fecha: hoy })).d; const g = (await luis('POST', 'cobros', { paciente: deLuis, monto: 50 })).d;
  assert.deepEqual([f.numero, g.numero], [1, 2]);
  assert.equal((await ana('POST', `cobros/${g.id}/pagos`, { monto: 10, metodo: 'ath' })).c, 404);
  assert.equal((await rec('POST', `cobros/${f.id}/pagos`, { monto: 100.11, metodo: 'ath' })).c, 409);
  assert.equal((await rec('POST', `cobros/${f.id}/pagos`, { monto: 0.1, metodo: 'ath' })).d.saldo, 10000);
  assert.equal((await rec('POST', `cobros/${f.id}/anular`, { motivo: 'error' })).c, 409);
  await ana('POST', 'gastos', { descripcion: 'Papel', monto: 5, categoria: 'materiales' }); await rec('POST', 'gastos', { descripcion: 'Alquiler', monto: 500, categoria: 'alquiler' });
  const i = (await ana('GET', `informe?desde=${hoy}&hasta=${hoy}`)).d; assert.deepEqual([i.facturado, i.cobrado, i.gastado, i.pendiente], [10010, 10, 50500, 10000]);
  assert.equal((await luis('GET', `informe?desde=${hoy}&hasta=${hoy}`)).d.facturado, 5000); assert.equal((await rec('GET', 'cobros')).d.length, 2); assert.equal((await ana('GET', 'cobros')).d.length, 1);
  const pago = (await ana('GET', 'cobros')).d[0].pagos[0].id; assert.equal((await rec('POST', `cobros/${f.id}/anular`, { pago, motivo: 'duplicado' })).c, 200); assert.equal((await ana('GET', 'cobros')).d[0].saldo, 10010);
});
test('panel y huecos', async () => {
  const p = (await ana('GET', 'panel')).d; const z = p.seguir.find((s) => s.id === si); assert.ok(z.razones.some((r) => /plazo vencido/.test(r.texto))); assert.ok(!JSON.stringify(p).includes('Ajeno'));
  const r = (await rec('GET', 'panel')).d; assert.equal(r.objetivos.length, 0); assert.ok(!JSON.stringify(r).includes('coro'));
  await ana('POST', 'citas', { paciente: si, inicio: `${lunes}T09:00` }); const h = (await ana('GET', `huecos?desde=${lunes}&hasta=${lunes}`)).d; assert.ok(!h.includes(`${lunes}T09:00`) && !h.includes(`${lunes}T09:30`) && h.includes(`${lunes}T10:00`));
});
test('Alba apagada hasta que un administrador declara el acuerdo', async () => {
  assert.equal((await ana('POST', 'alba/charlas', {})).c, 503); assert.equal((await rec('PUT', 'alba/estado', { activa: true, contrato: true, tope: 50 })).c, 403); assert.equal((await ana('PUT', 'alba/estado', { activa: true, tope: 50 })).c, 400);
  assert.equal((await ana('PUT', 'alba/estado', { activa: true, contrato: true, tope: 50 })).c, 200); assert.equal((await rec('GET', 'alba/estado')).d.gasto, undefined);
});
test('leer un expediente exige consentimiento, y lo ajeno no existe', async () => {
  const id = await charla(ana); let r;
  const x = await habla(ana, id, 'Hábleme', usa(['leer_expediente', { paciente: si }], ['leer_expediente', { paciente: no }], ['leer_expediente', { paciente: deLuis }], ['leer_expediente', {}], ['borrar_todo', {}]), (p) => { r = resultado(p); return dice('Leído.'); });
  assert.equal(x.c, 200); assert.match(r[0].notas[0].texto, /coro/); assert.match(r[1].error, /no ha autorizado/); assert.match(r[2].error, /no encontrado/i); assert.match(r[3].error, /Falta/); assert.match(r[4].error, /no existe/);
  assert.ok(!JSON.stringify(vistas).includes('787-555') && !JSON.stringify(vistas).includes('nota sin permiso') && !JSON.stringify(vistas).includes('z@x.pr'));
  await ana('PUT', `pacientes/${si}`, { nombre: 'Zutana Secreta', motivo: 'Tristeza', consiente: true, telefono: '787-555-0101' }); assert.equal((await habla(ana, id, '¿Y ahora?')).c, 403);
  await ana('PUT', `pacientes/${si}`, { nombre: 'Zutana Secreta', motivo: 'Tristeza', consiente: true, ia: true, telefono: '787-555-0101' });
  assert.equal((await luis('GET', `alba/charlas/${id}`)).c, 404);
});
test('recepción no recibe herramientas ni datos clínicos', async () => {
  let r; await habla(rec, await charla(rec), 'Lea el expediente', usa(['leer_expediente', { paciente: si }], ['buscar_pacientes', { texto: 'zutana' }]), (p) => { r = resultado(p); return dice('No puedo.'); });
  assert.match(r[0].error, /no existe/); assert.deepEqual(Object.keys(r[1].pacientes[0]).sort(), ['nombre', 'paciente', 'proxima_cita']);
  const n = vistas.at(-1).tools.map((t) => t.name); assert.ok(!n.includes('leer_expediente') && !n.includes('proponer_nota') && n.includes('proponer_factura')); assert.equal((await rec('GET', 'alba/memoria')).c, 403);
});
test('nada se guarda sin confirmar; lo inválido no llega a proponerse', async () => {
  const id = await charla(ana); const antes = (await ana('GET', `pacientes/${si}`)).d.citas.length; let r;
  const x = await habla(ana, id, 'Agende', usa(['proponer_cita', { paciente: si, inicio: `${lunes}T11:00` }], ['proponer_cita', { paciente: si, inicio: `${lunes}T09:10` }]), (p) => { r = resultado(p); return dice('Quedó preparada.'); });
  assert.equal(r[0].preparada, true); assert.match(r[1].error, /Choca/); assert.equal(x.acciones.length, 1); assert.equal((await ana('GET', `pacientes/${si}`)).d.citas.length, antes);
  assert.equal((await rec('POST', `alba/acciones/${x.acciones[0].id}`, { confirmar: true })).c, 404);
  assert.equal((await ana('POST', `alba/acciones/${x.acciones[0].id}`, { confirmar: true })).d.estado, 'confirmada'); assert.equal((await ana('GET', `pacientes/${si}`)).d.citas.length, antes + 1); assert.equal((await ana('POST', `alba/acciones/${x.acciones[0].id}`, { confirmar: true })).c, 409);
  await habla(ana, id, 'Gracias', dice('Listo.')); const sis = vistas.at(-1).messages.filter((m) => m.role === 'system'); assert.match(sis.at(-1).content, /confirmada y hecha/);
  // La historia solo crece: lo enviado antes se repite idéntico.
  const previa = vistas.at(-2).messages; assert.deepEqual(vistas.at(-1).messages.slice(0, previa.length), previa);
  const y = await habla(ana, id, 'Otra', usa(['proponer_factura', { paciente: si, monto: 80 }]), dice('Preparada.')); assert.equal((await ana('POST', `alba/acciones/${y.acciones[0].id}`, { confirmar: false })).d.estado, 'rechazada'); assert.equal((await ana('GET', 'cobros')).d.length, 1);
});
test('una propuesta que deja de ser válida falla sin efectos', async () => {
  const x = await habla(ana, await charla(ana), 'Agende', usa(['proponer_cita', { paciente: si, inicio: `${lunes}T13:00` }]), dice('Ok.')); await ana('POST', 'citas', { paciente: no, inicio: `${lunes}T13:00` });
  const r = (await ana('POST', `alba/acciones/${x.acciones[0].id}`, { confirmar: true })).d; assert.equal(r.estado, 'fallida'); assert.match(r.error, /Choca/);
});
test('evidencia: sin datos de pacientes, sin retractados y con enlace real', async () => {
  let r; const x = await habla(ana, await charla(ana), '¿Qué dice la investigación?', usa(['buscar_evidencia', { consulta: 'Zutana Secreta depression' }], ['buscar_evidencia', { consulta: 'behavioral activation depression' }]), (p) => { r = resultado(p); return dice('Ayuda [1].'); });
  assert.match(r[0].error, /nombre de un paciente/); assert.equal(r[1].publicaciones.length, 1); assert.deepEqual([r[1].publicaciones[0].tipo, r[1].publicaciones[0].resumen], ['Metaanálisis', 'Works moderately .']); assert.equal(x.fin.fuentes[0].url, 'https://pubmed.ncbi.nlm.nih.gov/111/'); assert.ok(!salidas.join().includes('Zutana'));
});
test('memoria supervisada: propuesta, aprobada, enviada y borrada', async () => {
  const x = await habla(ana, await charla(ana), 'Prefiero breve', usa(['proponer_memoria', { tipo: 'preferencia', texto: 'Respuestas breves' }]), dice('Preparada.')); assert.equal((await ana('GET', 'alba/memoria')).d.length, 0); await ana('POST', `alba/acciones/${x.acciones[0].id}`, { confirmar: true });
  await habla(ana, await charla(ana), 'Hola', dice('Hola.')); assert.match(JSON.stringify(vistas.at(-1).messages), /Respuestas breves/); await habla(luis, await charla(luis), 'Hola', dice('Hola.')); assert.ok(!JSON.stringify(vistas.at(-1).messages).includes('Respuestas breves'));
  const [m] = (await ana('GET', 'alba/memoria')).d; assert.equal((await luis('POST', `alba/memoria/${m.id}/borrar`, {})).c, 404); assert.equal((await ana('POST', `alba/memoria/${m.id}/borrar`, {})).c, 200);
});
test('simulador: sin nombre, comprueba lo documentado y las citas', async () => {
  assert.equal((await ana('POST', 'alba/simulaciones', { paciente: no, foco: 'x', actitud: 'reservado' })).c, 403); assert.equal((await rec('POST', 'alba/simulaciones', { paciente: si, foco: 'x', actitud: 'reservado' })).c, 403);
  const s = (await ana('POST', 'alba/simulaciones', { paciente: si, foco: 'Aislamiento', actitud: 'reservado' })).d; assert.equal((await ana('POST', `alba/charlas/${s.id}/analizar`, {})).c, 400);
  await habla(ana, s.id, '¿Cómo ha estado?', dice('Ahí.')); assert.ok(!vistas.at(-1).tools); assert.ok(!/Zutana|Secreta/.test(JSON.stringify(vistas.at(-1).messages))); await habla(ana, s.id, '¿Qué extraña?', dice('El coro.'));
  const an = { resumen: 'r', documentado: [{ frase: 'Dejó el coro', fecha: '2026-01-01' }, { frase: 'Intentó huir de casa', fecha: '' }], hipotesis: ['h'], simulado: ['s'], fortalezas: [], dificultades: [], preguntas: [], estrategias: [{ nombre: 'Activación', fundamento: 'f', fuentes: [1, 9] }], riesgos: [], objetivos: [], pertinencia: { nivel: 'parcial', explicacion: 'e' } };
  const texto = (o) => [{ type: 'text', text: JSON.stringify(o) }]; guion = [texto({ consultas: ['behavioral activation depression'] }), Object.assign([], { fin: 'schema_enforcement_failed' }), texto(an)];
  const f = (await ana('POST', `alba/charlas/${s.id}/analizar`, {})).d.at(-1).d.charla.analisis; assert.equal(f.documentado.length, 1); assert.match(f.hipotesis[1], /no se halló/); assert.deepEqual(f.estrategias[0].fuentes, [1]); assert.equal((await habla(ana, s.id, 'más')).c, 409);
});
test('lo pedido por voz avisa de posibles errores del dictado', async () => {
  const id = await charla(ana); guion = [dice('Ok.'), dice('Ok.')]; await ana('POST', `alba/charlas/${id}/mensaje`, { texto: 'Viper mi día', voz: true }); assert.match(JSON.stringify(vistas.at(-1).messages), /mal reconocidas/);
  await ana('POST', `alba/charlas/${await charla(ana)}/mensaje`, { texto: 'Prepare mi día' }); assert.doesNotMatch(JSON.stringify(vistas.at(-1).messages), /mal reconocidas/);
});
test('fallos del modelo: mensaje claro, turno sin guardar y límite de gasto', async () => {
  const id = await charla(ana); const x = await habla(ana, id, 'Hola', Object.assign([], { fin: 'refusal' })); assert.equal(x.c, 422); assert.equal((await ana('GET', `alba/charlas/${id}`)).d.vista.length, 0);
  const y = await habla(ana, id, 'Hola', Object.assign([...dice('a medias'), ...usa(['proponer_factura', { paciente: si, monto: 1 }])], { fin: 'max_tokens' })); assert.match(y.d.at(-1).d, /cortada/);
  assert.ok((await ana('GET', 'alba/estado')).d.gasto > 0); const uso = base.docs.lista('uso')[0]; base.docs.poner({ ...uso, costo: 60 }); assert.equal((await habla(ana, id, 'Hola')).c, 402);
});
test('sin clave, Alba dice que no está conectada', async () => { const m = crearModelo({ clave: '' }); assert.equal(m.conectada, false); });
test('cuentas y conversaciones quedan cifradas en disco', () => { const b = readFileSync(join(dir, 'expedientes.db-wal')).toString('latin1') + readFileSync(join(dir, 'expedientes.db')).toString('latin1'); for (const t of ['Papel', 'Volver al coro', 'Servicios profesionales', 'Respuestas breves']) assert.ok(!b.includes(t), t); });
