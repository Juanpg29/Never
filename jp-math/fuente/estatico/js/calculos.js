// Cálculos puros de JP Math. Los usan las páginas y las pruebas.

/** Lee un número escrito por una persona: acepta "1,250.50", "$300", "5%". Devuelve NaN si no es válido. */
export function leerNumero(texto) {
  const t = String(texto).trim().replace(/^\$\s*/, '').replace(/\s*%$/, '');
  if (!/^-?(\d{1,3}(,\d{3})+|\d+)?(\.\d+)?$/.test(t) || !/\d/.test(t)) return NaN;
  return Number(t.replace(/,/g, ''));
}

const limpiar = n => Math.round(n * 1e10) / 1e10;

/** filas: [{ nota, peso }]. Devuelve { promedio, pesoTotal }. */
export function promedioPonderado(filas) {
  const pesoTotal = limpiar(filas.reduce((s, f) => s + f.peso, 0));
  if (!(pesoTotal > 0)) return null;
  const puntos = filas.reduce((s, f) => s + f.nota * f.peso, 0);
  return { promedio: limpiar(puntos / pesoTotal), pesoTotal };
}

/** Nota necesaria en el peso restante (de 100%) para terminar con la meta. */
export function notaNecesaria(filas, meta) {
  const r = promedioPonderado(filas);
  const peso = r ? r.pesoTotal : 0, puntos = r ? r.promedio * peso : 0;
  if (peso >= 100) return null;
  return limpiar((meta * 100 - puntos) / (100 - peso));
}

export const ESCALA = [
  { letra: 'A', min: 90 }, { letra: 'B', min: 80 }, { letra: 'C', min: 70 }, { letra: 'D', min: 60 }, { letra: 'F', min: 0 },
];

/** Convierte puntos a porcentaje y letra. La letra es la del mínimo más alto alcanzado. */
export function letra(puntos, total, escala = ESCALA, redondear = false) {
  let porcentaje = limpiar(puntos * 100 / total);
  if (redondear) porcentaje = Math.round(porcentaje);
  const orden = [...escala].sort((a, b) => b.min - a.min);
  const fila = orden.find(f => porcentaje >= f.min);
  return { porcentaje, letra: fila ? fila.letra : null };
}

/** A = P(1 + r/n)^(nt) + PMT·((1 + r/n)^(nt) − 1)/(r/n). Aportación al final de cada período. */
export function interesCompuesto({ principal, tasa, n, anos, aporte = 0 }) {
  const i = tasa / 100 / n, N = limpiar(n * anos);
  const crece = N * Math.log1p(i);
  const factor = Math.exp(crece);
  const serie = i === 0 ? N : Math.expm1(crece) / i;
  const final = principal * factor + aporte * serie;
  const aportado = principal + aporte * N;
  return { final, aportado, interes: final - aportado };
}

/** M = P·i / (1 − (1 + i)^−n), con i = tasa anual / 12. */
export function prestamo({ principal, tasa, meses }) {
  const i = tasa / 100 / 12;
  const desc = k => -Math.expm1(-k * Math.log1p(i)); // 1 − (1+i)^−k
  const pago = i === 0 ? principal / meses : principal * i / desc(meses);
  const saldo = k => (i === 0 ? principal * (1 - k / meses) : pago * desc(meses - k) / i);
  return { pago, total: pago * meses, interes: pago * meses - principal, saldo };
}

export const dinero = n => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
export const num = (n, d = 2) => n.toLocaleString('en-US', { maximumFractionDigits: d });

/** Área SVG a partir de valores y ≥ 0 repartidos de izquierda a derecha. */
export function trazo(valores, max, w = 400, h = 160) {
  const p = valores.map((v, k) => `${(k * w / (valores.length - 1)).toFixed(1)} ${(h - v / max * h).toFixed(1)}`);
  return { linea: 'M' + p.join('L'), area: `M0 ${h}L${p.join('L')}L${w} ${h}Z` };
}
export function grafica(series, max) {
  return `<svg viewBox="0 -4 400 168" preserveAspectRatio="none" aria-hidden="true">${series.map(([v, cl]) => {
    const t = trazo(v, max); return `<path class="${cl}" d="${t.area}"/><path class="${cl} l" d="${t.linea}"/>`;
  }).join('')}</svg>`;
}
