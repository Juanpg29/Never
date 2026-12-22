// Conexión con el modelo de Anthropic (Messages API). Todo pasa por funciones estables:
// las de prueba (beta) no están cubiertas por el acuerdo HIPAA del proveedor.
import { createHash } from 'node:crypto';
import Anthropic from '@anthropic-ai/sdk';
import { falla, Fallo } from '../validar.js';

// Dólares por millón de tokens: entrada, salida, lectura y escritura de caché.
const PRECIOS = { 'claude-opus-5-6': [4, 20, 0.2, 5], 'claude-opus-5-5': [4, 20, 0.2, 5], 'claude-sonnet-5-6': [2, 10, 0.1, 2.5] };
const MODELO = 'claude-opus-5-6';
const MAX_VUELTAS = 12;

export function crearModelo({ clave = process.env.ANTHROPIC_API_KEY, modelo = process.env.IA_MODELO || MODELO, cliente } = {}) {
  if (!cliente && !clave) return { conectada: false, modelo };
  cliente ??= new Anthropic({ apiKey: clave, authToken: null, baseURL: 'https://api.anthropic.com', maxRetries: 3 });
  const precio = PRECIOS[modelo];
  const uso = (u) => ({ modelo, entrada: u.input_tokens, salida: u.output_tokens, cacheLee: u.cache_read_input_tokens ?? 0, cacheEscribe: u.cache_creation_input_tokens ?? 0, costo: precio ? (u.input_tokens * precio[0] + u.output_tokens * precio[1] + (u.cache_read_input_tokens ?? 0) * precio[2] + (u.cache_creation_input_tokens ?? 0) * precio[3]) / 1e6 : null });
  const huellaDe = (...x) => createHash('sha256').update(JSON.stringify([modelo, ...x])).digest('hex').slice(0, 16);

  function traducir(e, usos, senal) {
    const con = (x) => Object.assign(x, { usos }); if (e instanceof Fallo) return con(e);
    if (senal?.aborted || e instanceof Anthropic.APIUserAbortError) return con(new Fallo(499, 'Detenido.'));
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return con(new Fallo(502, 'El servicio de IA rechazó la clave. Revise la configuración del servidor.'));
    if (e instanceof Anthropic.RateLimitError) return con(new Fallo(429, 'El servicio de IA está ocupado. Intente en un minuto.'));
    if (e instanceof Anthropic.APIConnectionError) return con(new Fallo(502, 'No hay conexión con el servicio de IA.'));
    if (e instanceof Anthropic.APIError) { console.error('IA:', e.status, e.type, e.requestID); return con(new Fallo(502, e.status >= 500 ? 'El servicio de IA no está disponible. Intente más tarde.' : 'El servicio de IA no aceptó la consulta. Avise al administrador.')); } // sin el mensaje: podría citar datos
    return con(e);
  }
  const corte = (r) => {
    if (r === 'refusal') falla(422, 'El modelo no quiso responder a esta consulta. Reformúlela con el contexto profesional.');
    if (r === 'schema_enforcement_failed') falla(502, 'El análisis llegó incompleto. Intente de nuevo.');
    if (r === 'model_context_window_exceeded') falla(413, 'La conversación es demasiado larga. Empiece una nueva.');
  };

  return {
    conectada: true, modelo,
    /** Una respuesta completa, con las herramientas que hagan falta. La historia solo crece. */
    async turno({ sistema, herramientas, historia, texto, contexto, esfuerzo, senal, alTexto, ejecutar }) {
      const usos = []; const tools = herramientas.map(({ name, description, input_schema }) => ({ name, description, input_schema, eager_input_streaming: true }));
      const huella = huellaDe(sistema, tools);
      // El razonamiento guardado solo vale con las mismas instrucciones: si la aplicación cambió, se quita.
      let previos = historia.mensajes ?? []; if (historia.huella !== huella) previos = previos.map((m) => (m.role === 'assistant' ? { ...m, content: m.content.filter((b) => !['thinking', 'redacted_thinking'].includes(b.type)) } : m)).filter((m) => m.content.length);
      const mensajes = [...previos, { role: 'user', content: texto }, ...(contexto ? [{ role: 'system', content: contexto }] : [])];
      let dicho = ''; let fin = '';
      try {
        for (let i = 0; i < MAX_VUELTAS; i++) {
          let empezado = false;
          const s = cliente.messages.stream({ model: modelo, max_tokens: 16_000, system: [{ type: 'text', text: sistema, cache_control: { type: 'ephemeral' } }], ...(tools.length ? { tools } : {}), thinking: { type: 'adaptive' }, output_config: { effort: esfuerzo }, cache_control: { type: 'ephemeral' }, messages: mensajes }, { signal: senal });
          s.on('text', (d) => { if (!empezado && dicho) { dicho += '\n\n'; alTexto('\n\n'); } empezado = true; dicho += d; alTexto(d); });
          const m = await s.finalMessage(); usos.push(uso(m.usage)); fin = m.stop_reason; corte(fin);
          mensajes.push({ role: 'assistant', content: m.content });
          if (fin === 'pause_turn') continue;
          const pedidas = m.content.filter((b) => b.type === 'tool_use');
          if (fin !== 'tool_use') { if (pedidas.length) falla(502, 'La respuesta quedó cortada. Pida menos a la vez.'); break; }
          const content = [];
          for (const p of pedidas) {
            try { content.push({ type: 'tool_result', tool_use_id: p.id, content: JSON.stringify(await ejecutar(p.name, p.input)) }); } catch (e) {
              if (senal?.aborted) throw e; if (!(e instanceof Fallo)) console.error('Herramienta de Alba:', p.name, e.stack);
              content.push({ type: 'tool_result', tool_use_id: p.id, is_error: true, content: e instanceof Fallo ? e.message : 'Error interno al consultar los datos.' });
            }
          }
          mensajes.push({ role: 'user', content });
          if (i === MAX_VUELTAS - 1) falla(502, 'Alba no pudo terminar. Divida la petición en partes.');
        }
        if (!dicho.trim()) falla(502, 'Alba no devolvió texto. Intente de nuevo.');
        return { historia: { huella, mensajes }, texto: dicho, usos, corte: fin === 'max_tokens' };
      } catch (e) { throw traducir(e, usos, senal); }
    },
    async json({ sistema, texto, esquema, esfuerzo, senal }) {
      const usos = [];
      try {
        for (let intento = 0; ; intento++) {
          const m = await cliente.messages.stream({ model: modelo, max_tokens: 24_000, system: sistema, thinking: { type: 'adaptive' }, output_config: { effort: esfuerzo, format: { type: 'json_schema', schema: esquema } }, messages: [{ role: 'user', content: texto }] }, { signal: senal }).finalMessage();
          usos.push(uso(m.usage)); if (m.stop_reason === 'schema_enforcement_failed' && !intento) continue;
          corte(m.stop_reason); if (m.stop_reason !== 'end_turn') falla(502, 'El análisis llegó incompleto. Intente de nuevo.');
          return { dato: JSON.parse(m.content.findLast((b) => b.type === 'text').text), usos };
        }
      } catch (e) { throw traducir(e, usos, senal); }
    },
  };
}
