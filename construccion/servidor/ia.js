// Conexión con Claude. Necesita ANTHROPIC_API_KEY en el servidor; sin ella, la aplicación funciona sin el cerebro.
import Anthropic from '@anthropic-ai/sdk';
import '../app/cerebro.js';
import { falla } from './reglas.js';

export function crearIA({ clave, modelo = 'claude-opus-5-6', cliente = new Anthropic({ apiKey: clave, timeout: 240_000 }) }) {
  return async function pide({ sistema, texto, fotos = [], esquema, web, fuerte }) {
    const contenido = [...fotos.map(data => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } })), { type: 'text', text: web ? `${texto}\n\nResponde solo con JSON de esta forma: ${JSON.stringify(Cerebro.forma(esquema))}` : texto }], mensajes = [{ role: 'user', content: contenido }], fuentes = []; let r, todo = '';
    try {
      for (let i = 0; i < 4; i++) {
        r = await cliente.beta.messages.stream({ model: modelo, max_tokens: 32000, system: sistema, messages: mensajes, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default', output_config: { effort: fuerte ? 'high' : 'medium', ...(web ? {} : { format: { type: 'json_schema', schema: esquema } }) }, ...(web ? { tools: [{ type: 'web_search_20260318', name: 'web_search', max_uses: 6 }] } : {}) }).finalMessage();
        for (const b of r.content) { if (b.type === 'text') todo += b.text; if (b.type === 'web_search_tool_result' && Array.isArray(b.content)) for (const x of b.content) if (x.url) fuentes.push({ url: x.url, title: x.title }); }
        if (r.stop_reason !== 'pause_turn') break; mensajes.push({ role: 'assistant', content: r.content });
      }
    } catch (e) {
      if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) { console.error(e.message); falla(503, 'La inteligencia artificial no está bien configurada en el servidor.'); }
      if (e instanceof Anthropic.RateLimitError) falla(503, 'La inteligencia artificial está ocupada. Prueba en un minuto.'); if (e instanceof Anthropic.APIError) { console.error(e.message); falla(503, 'La inteligencia artificial no respondió. Prueba de nuevo.'); } throw e;
    }
    if (r.stop_reason !== 'end_turn') falla(503, r.stop_reason === 'refusal' ? 'La inteligencia artificial no quiso contestar esa consulta.' : 'La respuesta no llegó completa. Prueba de nuevo.');
    try { return { ...JSON.parse(todo.slice(todo.indexOf('{'), todo.lastIndexOf('}') + 1)), ...(web ? { fuentes } : {}) }; } catch { return falla(503, 'La respuesta no llegó completa. Prueba de nuevo.'); }
  };
}
