// Traduce una estrategia de Jazon a Pine Script v6 con las mismas reglas que motor.js:
// decide al cierre, entra en la apertura siguiente, una operación a la vez.
import { PARES, validar, enPalabras } from './motor.js';

const TV = { 5: '5', 15: '15', 60: '60', 240: '240', 1440: '1D' };
export const enlace = (par, tf) => `https://www.tradingview.com/chart/?symbol=KRAKEN%3A${par}&interval=${TV[tf]}`;
const texto = (s) => String(s).replace(/[^\p{L}\p{N} .,:%()+-]/gu, ' ').trim();

const valor = (op) => {
  if (typeof op === 'number') return String(op);
  if (op === 'precio') return 'close';
  const [, t, n] = /^([a-z]+)(\d+)$/.exec(op);
  return {
    ema: `ta.ema(close, ${n})`, sma: `ta.sma(close, ${n})`, rsi: `ta.rsi(close, ${n})`, atr: `ta.atr(${n})`,
    max: `ta.highest(high, ${n})[1]`, min: `ta.lowest(low, ${n})[1]`,
    bbsup: `ta.sma(close, ${n}) + 2 * ta.stdev(close, ${n})`, bbinf: `ta.sma(close, ${n}) - 2 * ta.stdev(close, ${n})`,
  }[t];
};
const nombre = (op) => (typeof op === 'number' ? String(op) : op === 'precio' ? 'close' : `v_${op}`);

export function aPine(estrategia, par) {
  const e = validar(estrategia), todas = [...e.compra, ...e.venta], p = PARES[par];
  const ops = [...new Set(todas.flatMap((c) => [c.a, c.b]))].filter((o) => typeof o === 'string' && o !== 'precio');
  const regla = ({ a, op, b }) => ({ mayor: `${nombre(a)} > ${nombre(b)}`, menor: `${nombre(a)} < ${nombre(b)}`, cruza_arriba: `ta.crossover(${nombre(a)}, ${nombre(b)})`, cruza_abajo: `ta.crossunder(${nombre(a)}, ${nombre(b)})` }[op]);
  // Cada condición en su línea: los cruces deben calcularse en todas las velas.
  const lado = (cs, x) => [...cs.map((c, i) => `${x}${i + 1} = ${regla(c)} // ${enPalabras(c)}`), `${x} = ${cs.length ? cs.map((_, i) => `${x}${i + 1}`).join(' and ') : 'false'}`];
  const comision = p.costo
    ? `commission_type = strategy.commission.cash_per_contract, commission_value = ${(p.costo / 2).toFixed(7).replace(/0+$/, '')}`
    : `commission_type = strategy.commission.percent, commission_value = ${+(p.costoPct * 50).toFixed(4)}`;
  const color = ['color.orange', 'color.blue', 'color.purple', 'color.teal'];
  const entra = (cond, id, dir, aviso) => `if ${cond} and strategy.position_size == 0 and riesgo >= 2 * costo
    strategy.entry("${id}", ${dir}, qty = cantidad)
    strategy.exit("Salida ${id}", "${id}", loss = math.round(riesgo / syminfo.mintick), profit = math.round(riesgo * objetivoR / syminfo.mintick))
    alert("Jazon: señal de ${aviso} en " + syminfo.ticker + " a " + str.tostring(close, format.mintick), alert.freq_once_per_bar_close)`;
  return `//@version=6
// Creado por Jazon para ${p.nombre}. Simulación: no es asesoría financiera.
strategy("Jazon: ${texto(e.nombre)}", overlay = true, initial_capital = 10000, margin_long = 0, margin_short = 0, ${comision})

stopATR = input.float(${e.stopATR}, "Stop (veces el ATR)", minval = 0.3, step = 0.1)
objetivoR = input.float(${e.objetivoR}, "Objetivo (veces el riesgo)", minval = 0.3, step = 0.1)
riesgoPct = input.float(${e.riesgoPct}, "Riesgo por operación (%)", minval = 0.1, maxval = 5, step = 0.1)

${ops.map((o) => `${nombre(o)} = ${valor(o)}`).join('\n')}
riesgo = ta.atr(14) * stopATR
costo = ${p.costo ?? `close * ${p.costoPct}`} // ida y vuelta: si pesa más de medio stop, no entra
cantidad = strategy.equity * riesgoPct / 100 / (riesgo * syminfo.pointvalue)

${lado(e.compra, 'compra').join('\n')}
${lado(e.venta, 'venta').join('\n')}

${entra('compra and not venta', 'Compra', 'strategy.long', 'compra')}
${entra('venta and not compra', 'Venta', 'strategy.short', 'venta')}

${ops.filter((o) => /^(ema|sma|max|min|bb)/.test(o)).map((o, i) => `plot(${nombre(o)}, "${o.toUpperCase()}", color = ${color[i % 4]})`).join('\n')}
`;
}
