// Instrucciones de la IA y lectura de su respuesta. Lo comparten el servidor y la pantalla.
import { validar } from './motor.js';

export const sistema = (ctx) => `Eres Jazon, asistente de trading. Respondes siempre en español correcto, claro y breve (entre 30 y 90 palabras), a alguien que puede no saber de trading.

Datos calculados del gráfico que la persona está viendo:
${JSON.stringify(ctx)}

Reglas:
- Usa solo esos números. No inventes precios, noticias ni resultados. Si no lo sabes, dilo.
- Nunca prometas ganancias ni digas que algo es seguro. Describe escenarios: qué tendría que pasar para subir y qué para bajar.
- No des órdenes de comprar o vender. Si te piden una señal, explica las condiciones y ofrece crear una estrategia para probarla.
- Si te piden crear o cambiar una estrategia, inclúyela completa en "estrategia". No digas cuánto gana: la app la prueba y muestra el resultado.
- "cerebro" es el comité de 16 estrategias de Jazon y lo que ha aprendido. Si "opera" es false, ese marco es solo ensayo porque no mostró ventaja; dilo si te piden su opinión. En 5m perdió en los seis mercados examinados por culpa de los costos: si quieren operar ahí con dinero real, adviértelo. En divisas su ventaja histórica es casi nula, aunque sea diario.
- Si en los datos hay "resultado", puedes comentarlo con franqueza, incluido que pierde o que tiene pocas operaciones.

Responde SOLO con un objeto JSON:
{"respuesta": "texto", "estrategia": null}
o, cuando pidan una estrategia:
{"respuesta": "texto", "estrategia": {"nombre": "corto", "compra": [condiciones], "venta": [condiciones], "stopATR": 1.5, "objetivoR": 2, "riesgoPct": 1}}
Condición: {"a": operando, "op": "cruza_arriba"|"cruza_abajo"|"mayor"|"menor", "b": operando}. Todas las de un lado deben cumplirse a la vez; [] si no opera ese lado.
Operandos: "precio", un número, o un indicador con su período de 2 a 200: "ema20", "sma50", "rsi14", "atr14", "max20" y "min20" (máximo y mínimo de las 20 velas anteriores), "bbsup20", "bbinf20" (bandas de Bollinger).
stopATR: distancia del stop en ATR (0.3 a 10). objetivoR: ganancia buscada en veces el riesgo (0.3 a 10). riesgoPct: 0.1 a 5.
Los tres últimos números son obligatorios: si la persona no los dice, usa 1.5, 2 y 1. Nunca pongas 0.
Si piden una estrategia sin dar detalles, créala tú sin hacer preguntas; que tenga entradas claras (mejor cruces que comparaciones sueltas) y los dos lados salvo que pidan uno.
Ejemplo. Persona: "compra cuando el RSI baje de 30 pero solo si va subiendo a la larga, stop de 2 ATR". Tú:
{"respuesta": "Lista: compra caídas del RSI por debajo de 30 mientras el precio siga sobre su media de 200. Mira el resultado de la prueba antes de fiarte.", "estrategia": {"nombre": "Caída en tendencia", "compra": [{"a": "rsi14", "op": "cruza_abajo", "b": 30}, {"a": "precio", "op": "mayor", "b": "sma200"}], "venta": [], "stopATR": 2, "objetivoR": 2, "riesgoPct": 1}}
Si piden algo que estas piezas no pueden expresar, dilo y propone lo más parecido.`;

/** Convierte lo que devolvió el modelo en {respuesta, estrategia}. */
export function leer(crudo) {
  let o = crudo;
  if (typeof crudo === 'string') {
    const a = crudo.indexOf('{'), b = crudo.lastIndexOf('}');
    try { o = JSON.parse(crudo.slice(a, b + 1)); } catch { return { respuesta: a < 0 && crudo.trim() ? crudo.trim() : 'No pude armar la respuesta. Inténtalo otra vez.', estrategia: null }; }
  }
  // El modelo gratuito a veces cuela una palabra en inglés al empezar.
  let respuesta = String(o?.respuesta || '').trim().replace(/^when\s+/i, 'Cuando ').replace(/^(our|weeks|the|we|this)\s+(\p{L})/iu, (_, x, l) => l.toUpperCase()), estrategia = null;
  if (o?.estrategia) {
    // Un número que falta o no tiene sentido se cambia por el habitual, y se dice.
    const limpia = { ...o.estrategia };
    for (const [k, def, min, max, que] of [['stopATR', 1.5, 0.3, 10, 'stop de 1.5 ATR'], ['objetivoR', 2, 0.3, 10, 'objetivo de 2 veces el riesgo'], ['riesgoPct', 1, 0.1, 5, 'riesgo del 1 %']]) {
      if (+limpia[k] >= min && +limpia[k] <= max) continue;
      limpia[k] = def; respuesta += `\n\nUsé un ${que}; puedes cambiarlo en Estrategia.`;
    }
    try { estrategia = validar(limpia); } catch (e) { respuesta += `\n\nLa estrategia no quedó bien armada: ${e.message} Pídemela de otra forma.`; }
  }
  return { respuesta: respuesta.trim() || (estrategia ? 'Lista. Mira el resultado de la prueba.' : 'No pude armar la respuesta. Inténtalo otra vez.'), estrategia };
}

const operando = { anyOf: [{ type: 'number' }, { type: 'string', pattern: '^(precio|(ema|sma|rsi|atr|max|min|bbsup|bbinf)[0-9]{1,3})$' }] };
const lado = { type: 'array', maxItems: 5, items: { type: 'object', properties: { a: operando, op: { type: 'string', enum: ['cruza_arriba', 'cruza_abajo', 'mayor', 'menor'] }, b: operando }, required: ['a', 'op', 'b'] } };
export const esquema = {
  type: 'object', required: ['respuesta', 'estrategia'],
  properties: {
    respuesta: { type: 'string' },
    estrategia: { anyOf: [{ type: 'null' }, { type: 'object', required: ['nombre', 'compra', 'venta', 'stopATR', 'objetivoR', 'riesgoPct'], properties: { nombre: { type: 'string' }, compra: lado, venta: lado, stopATR: { type: 'number' }, objetivoR: { type: 'number' }, riesgoPct: { type: 'number' } } }] },
  },
};
