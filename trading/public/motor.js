// Indicadores, reglas y simulación. Los usa la pantalla y las pruebas; no depende de nada.
// Una vela es {t (segundos), o, h, l, c}.

export const PARES = {
  EURUSD: { nombre: 'Euro / Dólar', dec: 5, costo: 0.00015 },
  GBPUSD: { nombre: 'Libra / Dólar', dec: 5, costo: 0.0002 },
  USDJPY: { nombre: 'Dólar / Yen', dec: 3, costo: 0.02 },
  BTCUSD: { nombre: 'Bitcoin', dec: 1, costoPct: 0.001 },
  ETHUSD: { nombre: 'Ethereum', dec: 2, costoPct: 0.001 },
  PAXGUSD: { nombre: 'Oro (PAXG)', dec: 2, costoPct: 0.001 },
};
export const MARCOS = { 5: '5m', 15: '15m', 60: '1h', 240: '4h', 1440: '1D' };
export const costoDe = (par, precio) => PARES[par].costo ?? PARES[par].costoPct * precio;

const media = (x, n) => {
  let s = 0;
  return x.map((v, i) => { s += v; if (i >= n) s -= x[i - n]; return i >= n - 1 ? s / n : null; });
};
const exponencial = (x, n) => {
  const k = 2 / (n + 1), r = [];
  let e = 0;
  x.forEach((v, i) => {
    if (i < n) { e += v / n; r.push(i === n - 1 ? e : null); }
    else { e = v * k + e * (1 - k); r.push(e); }
  });
  return r;
};
const rsi = (x, n) => {
  const r = [null];
  let g = 0, p = 0;
  for (let i = 1; i < x.length; i++) {
    const d = x[i] - x[i - 1], a = Math.max(d, 0), b = Math.max(-d, 0);
    if (i <= n) { g += a / n; p += b / n; }
    else { g = (g * (n - 1) + a) / n; p = (p * (n - 1) + b) / n; }
    r.push(i < n ? null : p === 0 ? (g === 0 ? 50 : 100) : 100 - 100 / (1 + g / p));
  }
  return r;
};
const atr = (v, n) => {
  let a = 0;
  return v.map((x, i) => {
    const tr = i ? Math.max(x.h, v[i - 1].c) - Math.min(x.l, v[i - 1].c) : x.h - x.l;
    if (i < n) { a += tr / n; return i === n - 1 ? a : null; }
    return (a = (a * (n - 1) + tr) / n);
  });
};
// Máximo o mínimo de las n velas ANTERIORES: así "precio rompe max20" tiene sentido.
const extremo = (v, n, campo, f) =>
  v.map((_, i) => (i < n ? null : f(...v.slice(i - n, i).map((x) => x[campo]))));
const banda = (x, n, signo) => {
  const m = media(x, n);
  return m.map((c, i) => c === null ? null
    : c + signo * 2 * Math.sqrt(x.slice(i - n + 1, i + 1).reduce((s, y) => s + (y - c) ** 2, 0) / n));
};

const FORMA = /^(ema|sma|rsi|atr|max|min|bbsup|bbinf)(\d{1,3})$/;
export const esOperando = (o) => {
  if (typeof o === 'number') return Number.isFinite(o);
  if (o === 'precio') return true;
  const m = FORMA.exec(o);
  return !!m && +m[2] >= 2 && +m[2] <= 200;
};
export function serie(velas, op, memoria = {}) {
  if (typeof op === 'number') return velas.map(() => op);
  if (memoria[op]) return memoria[op];
  const c = velas.map((x) => x.c);
  if (op === 'precio') return (memoria[op] = c);
  const [, tipo, num] = FORMA.exec(op), n = +num;
  return (memoria[op] = {
    ema: () => exponencial(c, n), sma: () => media(c, n), rsi: () => rsi(c, n), atr: () => atr(velas, n),
    max: () => extremo(velas, n, 'h', Math.max), min: () => extremo(velas, n, 'l', Math.min),
    bbsup: () => banda(c, n, 1), bbinf: () => banda(c, n, -1),
  }[tipo]());
}

export const OPS = {
  cruza_arriba: 'cruza por encima de', cruza_abajo: 'cruza por debajo de',
  mayor: 'está por encima de', menor: 'está por debajo de',
};

/** Devuelve la estrategia limpia, o lanza un Error que explica qué está mal. */
export function validar(e) {
  if (!e || typeof e !== 'object') throw new Error('No hay estrategia.');
  const lado = (cs) => {
    if (cs == null) return [];
    if (!Array.isArray(cs) || cs.length > 5) throw new Error('Cada lado admite hasta 5 condiciones.');
    return cs.map(({ a, op, b }) => {
      const num = (x) => (typeof x === 'string' && x.trim() !== '' && !Number.isNaN(+x) ? +x : x);
      a = num(a); b = num(b);
      if (!esOperando(a) || !esOperando(b)) throw new Error(`No conozco el indicador "${esOperando(a) ? b : a}".`);
      if (!Object.hasOwn(OPS, op)) throw new Error(`No conozco la comparación "${op}".`);
      return { a, op, b };
    });
  };
  const compra = lado(e.compra), venta = lado(e.venta);
  if (!compra.length && !venta.length) throw new Error('Falta al menos una condición de entrada.');
  const rango = (x, def, min, max, que) => {
    const n = x == null ? def : +x;
    if (!(n >= min && n <= max)) throw new Error(`${que} debe estar entre ${min} y ${max}.`);
    return n;
  };
  return {
    nombre: String(e.nombre || 'Mi estrategia').slice(0, 60), compra, venta,
    stopATR: rango(e.stopATR, 1.5, 0.3, 10, 'El stop (en ATR)'),
    objetivoR: rango(e.objetivoR, 2, 0.3, 10, 'El objetivo (en veces el riesgo)'),
    riesgoPct: rango(e.riesgoPct, 1, 0.1, 5, 'El riesgo por operación'),
  };
}

/** Señal con la vela i ya cerrada: 1 compra, -1 vende, 0 nada. */
export function senal(velas, e, i, memoria) {
  const cumple = ({ a, op, b }) => {
    const A = serie(velas, a, memoria), B = serie(velas, b, memoria);
    if (A[i] == null || B[i] == null) return false;
    if (op === 'mayor') return A[i] > B[i];
    if (op === 'menor') return A[i] < B[i];
    if (i === 0 || A[i - 1] == null || B[i - 1] == null) return false;
    return op === 'cruza_arriba' ? A[i - 1] <= B[i - 1] && A[i] > B[i] : A[i - 1] >= B[i - 1] && A[i] < B[i];
  };
  const c = e.compra.length > 0 && e.compra.every(cumple), v = e.venta.length > 0 && e.venta.every(cumple);
  return c === v ? 0 : c ? 1 : -1;
}

/**
 * Simula una operación a la vez. Entra en la apertura siguiente a la señal (no usa el futuro),
 * descuenta el costo y, si una vela toca stop y objetivo, cuenta el stop.
 * `desde`: solo acepta entradas en velas que abren en ese momento o después.
 */
export function simular(velas, estrategia, { par = 'EURUSD', capital = 10000, desde = 0 } = {}) {
  const e = validar(estrategia), memoria = {}, A = serie(velas, 'atr14', memoria), ops = [];
  let saldo = capital, pico = capital, caida = 0, abierta = null;
  for (let i = 1; i < velas.length; i++) {
    const v = velas[i];
    if (!abierta && v.t >= desde && A[i - 1]) {
      const dir = senal(velas, e, i - 1, memoria);
      if (dir) {
        const riesgo = A[i - 1] * e.stopATR;
        // Mercado casi quieto: si el costo se come más de la mitad del stop, no hay operación sensata.
        if (riesgo >= 2 * costoDe(par, v.o)) abierta = {
          dir, i, t: v.t, entrada: v.o, riesgo, dinero: saldo * e.riesgoPct / 100,
          stop: v.o - dir * riesgo, objetivo: v.o + dir * riesgo * e.objetivoR,
        };
      }
    }
    if (!abierta) continue;
    const { dir, stop, objetivo } = abierta;
    const salta = dir > 0 ? v.l <= stop : v.h >= stop, llega = dir > 0 ? v.h >= objetivo : v.l <= objetivo;
    if (!salta && !llega) continue;
    // Si abre más allá del stop, sale a esa apertura, que es peor.
    const salida = salta ? (dir > 0 ? Math.min(stop, v.o) : Math.max(stop, v.o)) : objetivo;
    const r = (dir * (salida - abierta.entrada) - costoDe(par, abierta.entrada)) / abierta.riesgo;
    saldo += r * abierta.dinero;
    pico = Math.max(pico, saldo);
    caida = Math.max(caida, (pico - saldo) / pico * 100);
    ops.push({ ...abierta, salida, tSalida: v.t, iSalida: i, r, saldo });
    abierta = null;
  }
  if (abierta) {
    const c = velas.at(-1).c;
    abierta.r = (abierta.dir * (c - abierta.entrada) - costoDe(par, abierta.entrada)) / abierta.riesgo;
  }
  return { ops, abierta, capital, saldo, caida, ...resumen(ops), retorno: (saldo / capital - 1) * 100 };
}

export function resumen(ops) {
  const g = ops.filter((o) => o.r > 0), p = ops.filter((o) => o.r <= 0), suma = (x) => x.reduce((s, o) => s + o.r, 0);
  return {
    total: ops.length, ganadas: g.length, acierto: ops.length ? g.length / ops.length * 100 : null,
    factor: p.length && suma(p) ? suma(g) / -suma(p) : null, esperanza: ops.length ? suma(ops) / ops.length : null,
  };
}

/** Juicio honesto del resultado: poca muestra o pérdida al final pesan más que la ganancia. */
export function veredicto(res, velas) {
  const corte = velas[Math.floor(velas.length * 0.7)].t;
  const reciente = resumen(res.ops.filter((o) => o.t >= corte));
  if (res.total < 30) return { tono: 'duda', reciente, texto: `Solo ${res.total} ${res.total === 1 ? 'operación' : 'operaciones'}: muy pocas para saber si funciona. Con menos de 30, el resultado puede ser suerte.` };
  if (res.esperanza <= 0) return { tono: 'mal', reciente, texto: 'Pierde dinero en este período después de costos. No la uses así.' };
  if (!reciente.total || reciente.esperanza <= 0) return { tono: 'duda', reciente, texto: 'Gana en total, pero no en el tramo más reciente. Puede haber dejado de funcionar.' };
  return { tono: 'bien', reciente, texto: 'Gana en total y también en el tramo reciente. Es buena señal, no garantía: déjala en papel antes de creerle.' };
}

/** Mete una vela en vivo en el historial. Devuelve false si es vieja y se ignora. */
export function unir(velas, v) {
  const u = velas.at(-1);
  if (!u || v.t < u.t) return false;
  if (v.t === u.t) velas[velas.length - 1] = v; else velas.push(v);
  return true;
}

/** Lo que muestra el gráfico ahora, en números. La IA recibe esto y nada más. */
export function lectura(velas, par) {
  const m = {}, i = velas.length - 1, dec = PARES[par].dec, u = (o) => serie(velas, o, m)[i];
  const f = (x) => (x == null ? null : +x.toFixed(dec)), n = Math.min(60, i);
  const cola = velas.slice(-n), precio = velas[i].c, e20 = u('ema20'), e50 = u('ema50');
  return {
    precio: f(precio), cambioPct: +((precio / cola[0].o - 1) * 100).toFixed(2), velasMiradas: n,
    ema20: f(e20), ema50: f(e50), rsi14: u('rsi14') == null ? null : +u('rsi14').toFixed(1), atr14: f(u('atr14')),
    resistencia: f(Math.max(...cola.map((x) => x.h))), soporte: f(Math.min(...cola.map((x) => x.l))),
    tendencia: e50 == null ? 'sin datos' : precio > e20 && e20 > e50 ? 'alcista' : precio < e20 && e20 < e50 ? 'bajista' : 'lateral o mixta',
  };
}

const NOMBRES = { ema: 'EMA', sma: 'SMA', rsi: 'RSI', atr: 'ATR', max: 'máximo de', min: 'mínimo de', bbsup: 'banda superior', bbinf: 'banda inferior' };
const decir = (o) => {
  if (o === 'precio') return 'el precio';
  if (typeof o === 'number') return String(o);
  const [, t, n] = FORMA.exec(o);
  return t === 'max' || t === 'min' ? `el ${NOMBRES[t]} ${n} velas` : t.startsWith('bb') ? `la ${NOMBRES[t]} (${n})` : `${NOMBRES[t]} ${n}`;
};
export const enPalabras = (c) => `${decir(c.a)} ${OPS[c.op]} ${decir(c.b)}`;
