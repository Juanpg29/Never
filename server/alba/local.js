// Modelo de lenguaje gratuito dentro de esta computadora. Ni las notas ni las preguntas salen de aquí:
// no hay clave, ni cobro por uso, ni proveedor externo que reciba datos.
import { createHash } from 'node:crypto';
import { createWriteStream, existsSync, mkdirSync, renameSync, rmSync, statfsSync } from 'node:fs';
import { join } from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { falla, Fallo } from '../validar.js';

const HF = 'https://huggingface.co/unsloth';
/** Licencia Apache 2.0. Se fija la versión y se comprueba su huella. */
const MODELOS = {
  ligero: { nombre: 'Gemma 4 E2B', url: `${HF}/gemma-4-E2B-it-GGUF/resolve/0314792d7f1f7e229411f620751375812bb9faf2/gemma-4-E2B-it-Q4_K_M.gguf`, bytes: 3106738272, sha256: '740185b21d22ceb83a11c3aa62ad5842ef32c70f6096d756bbee85a1e4ec34b8' },
  completo: { nombre: 'Gemma 4 E4B', url: `${HF}/gemma-4-E4B-it-GGUF/resolve/bfc15c382204943c3a8fff0c750b94ae2364d7a3/gemma-4-E4B-it-Q4_K_M.gguf`, bytes: 4977171584, sha256: '85a896a047553e842f25297ee5b031d64ff30147d9c4af17b1e4b394cd1fab87' },
};
const GB = 1024 ** 3; const MAX_PASOS = 8;
const CLASES = ['paciente', 'cita', 'factura', 'registro', 'psicologo']; const llano = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z]+/).filter(Boolean)[0] ?? '';
/** Si la petición trata de datos de la consulta, el primer paso siempre es consultarlos. */
const DE_DATOS = /\b(citas?|agenda|horas? libres?|deben?|pag[oóa]|pagos|cobr|facturas?|balance|ingresos|gastos|expediente|seguimiento|evidencia|estudios|investigaci)/i;
const PRESUME = /\b(le |he )?(prepar[eé]|preparado|propongo|propuse|agend[eé]|registr[eé]|cancel[eé]|reprogram[eé])(?![\p{L}])|qued[oó] (preparad|agendad|registrad)/iu;
const MAX_RESULTADO = 26_000;
const DECIDE = 'Decide el siguiente paso: la herramienta que falta o «responder» si ya tienes lo necesario. En «razon» escribe en una frase qué pidió la persona, con la fecha y hora exactas si las hay, y qué falta.';
const RESPONDE = 'Ahora contesta a la persona, en español y de usted, con lo que obtuviste. Ve al grano: sin contar qué herramientas usaste, sin referencias internas y sin inventar. Usa los datos concretos de los resultados, con sus fechas; si algo no aparece, dilo.';
/** Son modelos pequeños: el método va por escrito y cada paso tiene formato obligado. */
const tipo = (v) => v.enum?.join('|') ?? { string: 'texto', number: 'número', boolean: 'sí/no' }[v.type];
const metodo = (l) => `Cómo trabajas: en cada paso eliges una sola herramienta, recibes su resultado y vuelves a decidir. Cuando tengas todo, eliges «responder».
- Si la petición trata de la agenda, un paciente, las cuentas o el consultorio, consulta primero. No preguntes lo que puedes consultar.
- La fecha de hoy y el calendario están en el contexto: calcula tú las fechas.
- Las referencias (paciente_1_ana, cita_2) salen de los resultados: la de un paciente, de buscar_pacientes; la de una cita, de ver_agenda; la de una factura, de ver_cuentas. Comprueba que la referencia sea de la persona nombrada; si no, búscala.
- Quién faltó, canceló o confirmó se ve en ver_agenda, en el estado de cada cita. ver_informe solo da totales.
- Si piden agendar, mover, cancelar, facturar, cobrar, anotar o recordar algo, primero busca y después usa la herramienta «proponer» que corresponda. No propongas nada que no hayan pedido.

Herramientas (? indica dato opcional; pon null si no hace falta):
${l.map((t) => `${t.name}(${Object.entries(t.input_schema.properties).map(([k, v]) => `${k}${t.input_schema.required.includes(k) ? '' : '?'}: ${tipo(v)}${v.enum || !v.description ? '' : `, ${v.description}`}`).join('; ')}): ${t.description}`).join('\n')}
responder(): ya puedes contestar, o falta un dato que solo la persona conoce.

Ejemplos (hoy es jueves 2025-03-06):
Petición «Pasa la cita de Luis Rosa al lunes a las 9 de la mañana», y ver_agenda ya devolvió su cita cita_4 el 2025-03-07T15:00:
{"razon":"Pide mover la cita de Luis Rosa al lunes 2025-03-10 a las 09:00. Ya tengo la cita: cita_4.","paso":{"herramienta":"proponer_cambio_cita","datos":{"cita":"cita_4","inicio":"2025-03-10T09:00","estado":null}}}
Petición «¿Quién faltó ayer?», sin resultados todavía:
{"razon":"Pide las citas de ayer, 2025-03-05, con estado no_asistio. Falta ver la agenda.","paso":{"herramienta":"ver_agenda","datos":{"desde":"2025-03-05","hasta":"2025-03-05"}}}`;
const dato = (v, d) => (v.type === 'string' && !v.enum && /AAAA-MM-DD(?!T)/.test(d) ? { type: 'string', format: 'date' } : v.enum ? { enum: v.enum } : { type: v.type });
/** Solo puede elegir identificadores que ya encontró. Sin ninguno, da el nombre y se busca primero. */
function pasos(l, ids, consulta) {
  const de = (k) => ids.map((x) => x[1]).filter((x) => x.startsWith(`${k}_`));
  const campo = (k, v, obliga) => { const c = CLASES.includes(k) ? de(k) : null; if (c && !c.length) return { type: 'null' }; const x = c ? { enum: c } : dato(v, v.description); return obliga ? x : { oneOf: [{ type: 'null' }, x] }; };
  const datos = (t) => { const q = t.input_schema; const falta = q.required.find((k) => CLASES.includes(k) && !de(k).length); return falta ? { [`${falta}_buscado`]: { type: 'string' } } : Object.fromEntries(Object.entries(q.properties).map(([k, v]) => [k, campo(k, v, q.required.includes(k))])); };
  return { type: 'object', properties: { razon: { type: 'string' }, paso: { oneOf: [...l.map((t) => ({ type: 'object', properties: { herramienta: { const: t.name }, datos: { type: 'object', properties: datos(t) } } })), ...(consulta ? [] : [{ type: 'object', properties: { herramienta: { const: 'responder' } } }])] } } };
}
/** Listas y textos con tope: sin él, un modelo pequeño puede repetirse sin fin. */
const acotar = (e) => (e.type === 'array' ? { type: 'array', items: acotar(e.items), maxItems: 4, ...(e.items.type === 'string' ? { minItems: 1 } : {}) } : e.type === 'object' ? { type: 'object', properties: Object.fromEntries(Object.entries(e.properties).map(([k, v]) => [k, acotar(v)])) } : e.enum ? { enum: e.enum } : { type: e.type });
/** Quita las referencias internas del texto que se va mostrando. */
function sinRefs(sale) {
  const REF = '(paciente|cita|factura|registro|psicologo)\\\\?_\\d(?:\\w|\\\\_)*'; const entre = new RegExp(`\\s*[([]${REF}[)\\]]`, 'g'); const suelta = new RegExp(`\\b${REF}`, 'g');
  let resto = ''; const quitar = (t) => t.replace(entre, '').replace(suelta, '$1');
  const soltar = (n) => { const t = quitar(resto.slice(0, n)); resto = resto.slice(n); if (t) sale(t); };
  return { pon(d) { resto += d; const i = resto.search(/\s*[([]?[\w\\]*[)\]]?$/); if (i > 0) soltar(i); }, fin: () => soltar(resto.length) };
}
const completo = (sistema, l) => (l.length ? `${sistema}\n\n${metodo(l)}` : sistema);
const elegido = () => (MODELOS[process.env.IA_LOCAL] ? process.env.IA_LOCAL : 'ligero');

export function crearLocal(carpeta, { tamano = elegido(), traer = fetch, modelo = MODELOS[tamano], cargar = cargarMotor } = {}) {
  const archivo = join(carpeta, modelo.url.split('/').at(-1)); let alInstalar = null; let descarga = null; let motor = null; let cola = Promise.resolve();

  async function bajar() {
    const parcial = `${archivo}.parcial`; mkdirSync(carpeta, { recursive: true });
    const d = statfsSync(carpeta); if (d.bavail * d.bsize < modelo.bytes + GB) falla(507, `Faltan ${Math.ceil((modelo.bytes + GB) / GB)} GB libres en el disco para el modelo.`);
    try {
      const r = await traer(modelo.url); if (!r.ok) throw new Error(`respuesta ${r.status}`); const huella = createHash('sha256');
      await pipeline(Readable.fromWeb(r.body), new Transform({ transform(x, _, listo) { descarga.hecho += x.length; huella.update(x); listo(null, x); } }), createWriteStream(parcial));
      if (huella.digest('hex') !== modelo.sha256) throw new Fallo(502, 'El modelo descargado no es el esperado. No se instaló.');
      renameSync(parcial, archivo);
    } catch (e) { rmSync(parcial, { force: true }); if (e instanceof Fallo) throw e; console.error('Modelo local:', e.message); falla(502, 'No se pudo descargar el modelo. Revise la conexión e intente de nuevo.'); }
  }
  /** Empieza la descarga sin hacer esperar; el avance se ve en Ajustes. */
  function preparar() {
    if (existsSync(archivo) || (descarga && !descarga.error)) return; descarga = { hecho: 0, error: '' };
    bajar().then(() => { descarga = null; alInstalar?.(); }, (e) => { descarga.error = e instanceof Fallo ? e.message : 'No se pudo descargar el modelo.'; });
  }
  const encender = () => (motor ??= cargar(archivo).catch((e) => { motor = null; console.error('Modelo local:', e.message); falla(503, 'Esta computadora no pudo abrir el modelo. Necesita al menos 8 GB de memoria.'); }));
  /** Una petición a la vez: comparten la memoria de la computadora. */
  function turnarse(senal, f) {
    const mia = cola.then(async () => { if (senal?.aborted) falla(499, 'Detenido.'); if (!existsSync(archivo)) falla(503, 'El modelo todavía no está descargado.'); return f(await encender()); });
    cola = mia.catch(() => {}); if (!senal) return mia;
    // Al detener se contesta en el acto; el motor termina de soltar por su cuenta.
    return Promise.race([mia, new Promise((_, no) => { const f = () => no(new Fallo(499, 'Detenido.')); if (senal.aborted) f(); else senal.addEventListener('abort', f, { once: true }); })]);
  }
  const uso = [{ entrada: 0, salida: 0, costo: 0 }];
  function traducir(e, senal) { if (e instanceof Fallo) return e; if (senal?.aborted) return new Fallo(499, 'Detenido.'); console.error('Modelo local:', e.message); return new Fallo(502, /context/i.test(e.message) ? 'La conversación es demasiado larga para el modelo de esta computadora. Empiece una nueva.' : 'El modelo local falló. Intente de nuevo.'); }

  return {
    local: true, modelo: modelo.nombre, gigas: Math.round(modelo.bytes / 1e8) / 10, preparar,
    set alInstalar(f) { alInstalar = f; },
    get conectada() { return existsSync(archivo); },
    get descarga() { return descarga && { avance: Math.floor((100 * descarga.hecho) / modelo.bytes), error: descarga.error }; },
    /** Deja leídas las instrucciones, que es lo más largo, para que la primera respuesta no espere. */
    calentar: (sistema, herramientas) => { if (existsSync(archivo)) turnarse(null, async (m) => { const s = m.sesion(completo(sistema, herramientas), []); try { await s.adelantar(); } finally { s.cerrar(); } }).catch(() => {}); },
    async turno({ sistema, herramientas, historia, texto, contexto, senal, alTexto, ejecutar }) {
      try {
        return await turnarse(senal, async (m) => {
          const h = historia?.local ?? { mensajes: [], ids: [] }; const ids = [...h.ids]; let dicho = ''; const hay = herramientas.length > 0;
          // Cada identificador se cambia por un nombre corto con su clase: «cita_2», «paciente_1_sofia».
          const alias = (id, clase, nombre) => { let x = ids.find((k) => k[0] === id && k[1].startsWith(`${clase}_`)); if (!x) ids.push(x = [id, `${clase}_${ids.length + 1}${nombre ? `_${llano(nombre)}` : ''}`]); return x[1]; };
          const corto = (t) => t.replace(/ficha de ([^(]+) \(paciente ([a-f0-9]{24})\)/g, (_, n, id) => `ficha de ${n} (${alias(id, 'paciente', n)})`).replace(/"(paciente|cita|factura|registro|psicologo)":"([a-f0-9]{24})"(?=(?:,"nombre":"([^"]+)")?)/g, (_, k, id, n) => `"${k}":"${alias(id, k, n)}"`);
          const largo = (x) => Object.fromEntries(Object.entries(x ?? {}).filter(([, v]) => v !== null).map(([k, v]) => [k, CLASES.includes(k) ? ids.find((z) => z[1] === v)?.[0] ?? v : v]));
          // El contexto va antes de la pregunta: estos modelos solo admiten instrucciones de sistema al principio.
          const s = m.sesion(completo(sistema, herramientas), h.mensajes);
          try {
            let entra = [contexto && `<contexto>\n${corto(contexto)}\n</contexto>`, texto, hay && DECIDE].filter(Boolean).join('\n\n'); const hechas = new Set(); const ofrecidas = herramientas.filter((t) => t.name !== 'proponer_memoria' || /rec[uo]erd|memori|prefier|siempre|nunca|adelante|correg|corrij/i.test(texto)); let propuso = 0; let riesgos = []; let citas = []; let error = '';
            for (let i = 0; hay && i < MAX_PASOS; i++) {
              const { paso: { herramienta: n, datos } } = JSON.parse(await s.decir(entra, { esquema: pasos(ofrecidas, ids, i === 0 && DE_DATOS.test(texto)), senal })); if (senal?.aborted) falla(499, 'Detenido.');
              const firma = JSON.stringify([n, datos]); if (n === 'responder' || hechas.has(firma)) break; hechas.add(firma);
              let r; try {
                if (datos?.paciente_buscado) { hechas.delete(firma); const b = await ejecutar('buscar_pacientes', { texto: datos.paciente_buscado }); throw new Fallo(400, `Faltaba la referencia del paciente. La búsqueda dio: ${JSON.stringify(b)}. ${b.total === 1 ? `Repite ${n} con esa referencia.` : 'No hay una sola coincidencia: responde preguntando a quién se refiere.'}`); }
                const otro = Object.keys(datos ?? {}).find((k) => k.endsWith('_buscado')); if (otro) throw new Fallo(400, `Falta la referencia. Búscala primero con ${{ cita: 'ver_agenda', factura: 'ver_cuentas', registro: 'leer_expediente' }[otro.split('_')[0]]}.`);
                const x = await ejecutar(n, largo(datos)); if (x?.preparada) propuso++; if (n === 'buscar_evidencia') citas = x.publicaciones.map((k) => k.cita); if (n === 'leer_expediente') riesgos = x.alertas_de_riesgo.filter((k) => k.activa).map((k) => k.tipo); r = JSON.stringify(x); } catch (e) { if (senal?.aborted) throw e; if (!(e instanceof Fallo)) console.error('Herramienta de Alba:', n, e.stack); const x = e instanceof Fallo ? e.message : 'Error interno al consultar los datos.'; r = `ERROR: ${x}`; if (n.startsWith('proponer') && !Object.keys(datos).some((k) => k.endsWith('_buscado'))) error = x; }
              if (r.length > MAX_RESULTADO) r = `${r.slice(0, MAX_RESULTADO)}… [recortado: hay más datos; dilo si importa]`;
              entra = `<resultado de="${n}">\n${corto(r)}\n</resultado>\n\n${DECIDE}`;
            }
            // Lo que se preparó, o no, lo dice la aplicación: el modelo podría describir otra cosa que la tarjeta.
            const aviso = propuso > 1 ? `Preparé ${propuso} acciones. Compruebe los datos de cada tarjeta y confirme las que estén bien.` : propuso ? 'Preparé la acción. Compruebe los datos de la tarjeta y confírmela si están bien.' : error && `No pude preparar la acción. ${error}`;
            if (aviso) { alTexto(aviso); return { historia: { local: { mensajes: s.historia(), ids } }, texto: aviso, usos: uso, corte: false }; }
            // El riesgo va siempre primero, aunque el modelo lo olvide.
            if (riesgos.length) { dicho = `**Alerta de riesgo activa: ${riesgos.join(', ')}.** Evalúe el riesgo hoy y repase el plan de seguridad. Línea PAS 1-800-981-0023 o 988.\n\n`; alTexto(dicho); }
            const limpio = sinRefs((d) => { dicho += d; alTexto(d); });
            const f = await s.decir(hay ? `${RESPONDE}${citas.length ? ' Pon tras cada afirmación el número de su publicación, así: [1].' : ''}\nLa persona pidió: «${texto}»` : entra, { alTexto: limpio.pon, senal }); limpio.fin(); if (senal?.aborted) falla(499, 'Detenido.');
            if (citas.length && !/\[\d+\]/.test(dicho)) { const n = `\n\nPublicaciones encontradas en esta búsqueda: ${citas.join(' ')}`; dicho += n; alTexto(n); }
            if (hay && PRESUME.test(dicho)) { const n = '\n\nNo hay ninguna acción preparada. Pídamela con el nombre, la fecha y la hora.'; dicho += n; alTexto(n); }
            if (!dicho.trim()) falla(502, 'Alba no devolvió texto. Intente de nuevo.');
            return { historia: { local: { mensajes: s.historia(), ids } }, texto: dicho.trim(), usos: uso, corte: f.corte };
          } finally { s.cerrar(); }
        });
      } catch (e) { throw traducir(e, senal); }
    },
    async json({ sistema, texto, esquema, senal }) {
      try {
        return await turnarse(senal, async (m) => {
          const s = m.sesion(sistema, []); let t; try { t = await s.decir(`${texto}\n\nEscribe solo JSON en español con estos campos, todos con contenido. Dentro de los textos cita con «», nunca con comillas dobles:\n${JSON.stringify(esquema)}`, { esquema: acotar(esquema), senal }); } finally { s.cerrar(); } if (senal?.aborted) falla(499, 'Detenido.');
          try { return { dato: JSON.parse(t), usos: uso }; } catch { return falla(502, 'El análisis llegó incompleto. Intente de nuevo.'); }
        });
      } catch (e) { throw traducir(e, senal); }
    },
  };
}

async function cargarMotor(archivo) {
  let L; try { L = await import('node-llama-cpp'); } catch { throw new Error('falta node-llama-cpp; ejecute npm install'); }
  const llama = await L.getLlama({ build: 'never', logLevel: L.LlamaLogLevel.error }); const modelo = await llama.loadModel({ modelPath: archivo });
  const contexto = await modelo.createContext({ contextSize: { min: 8192, max: 24_576 } }); const secuencia = contexto.getSequence(); const gramaticas = new Map();
  const gramatica = async (e) => { const k = JSON.stringify(e); if (!gramaticas.has(k)) gramaticas.set(k, await llama.createGrammarForJsonSchema(e)); return gramaticas.get(k); };
  const envoltura = new L.Gemma4ChatWrapper({ reasoning: false });
  return {
    sesion(sistema, mensajes) {
      const s = new L.LlamaChatSession({ contextSequence: secuencia, systemPrompt: sistema, autoDisposeSequence: false, chatWrapper: envoltura });
      if (mensajes.length) s.setChatHistory([s.getChatHistory()[0], ...mensajes]);
      return {
        async decir(texto, { esquema, senal, alTexto }) {
          const r = await s.promptWithMeta(texto, { temperature: esquema ? 0.1 : 0.4, topP: 0.9, topK: 40, minP: 0.05, maxTokens: esquema ? 4000 : 2000, signal: senal, stopOnAbortSignal: true, onTextChunk: alTexto, budgets: { thoughtTokens: 0 }, ...(esquema ? { grammar: await gramatica(esquema) } : {}) });
          return esquema ? r.responseText : { corte: r.stopReason === 'maxTokens' };
        },
        adelantar: () => s.preloadPrompt(''),
        historia: () => s.getChatHistory().slice(1), cerrar: () => s.dispose({ disposeSequence: false }),
      };
    },
  };
}
