// Cerebro: un comité de estrategias que compite, y un aprendizaje que reparte la confianza según aciertos y errores.
// Usa solo cierres (las mechas de mercados poco líquidos engañan) y nunca mira la vela siguiente.
import { PARES, costoDe } from './motor.js';

export const EXPERTOS = [
  { id: 'mom20', nombre: 'Momento corto', idea: 'sigue el rumbo de las últimas 20 velas' },
  { id: 'mom60', nombre: 'Momento medio', idea: 'sigue el rumbo de las últimas 60 velas' },
  { id: 'mom120', nombre: 'Momento largo', idea: 'sigue el rumbo de las últimas 120 velas' },
  { id: 'mom250', nombre: 'Momento anual', idea: 'sigue el rumbo de las últimas 250 velas' },
  { id: 'ema8', nombre: 'Cruce rápido', idea: 'compara medias de 8 y 24 velas, medido en volatilidad' },
  { id: 'ema32', nombre: 'Cruce lento', idea: 'compara medias de 32 y 96 velas, medido en volatilidad' },
  { id: 'canal20', nombre: 'Ruptura de 20', idea: 'entra al romper 20 velas y sale al perder 10' },
  { id: 'canal55', nombre: 'Ruptura de 55', idea: 'entra al romper 55 velas y sale al perder 20' },
  { id: 'kalman', nombre: 'Filtro de Kalman', idea: 'estima la pendiente oculta del precio y su incertidumbre' },
  { id: 'recta', nombre: 'Regresión', idea: 'mide si la pendiente de 40 velas es estadísticamente clara' },
  { id: 'ou40', nombre: 'Reversión rápida', idea: 'apuesta a que el precio vuelve a su media (Ornstein-Uhlenbeck, 40 velas)' },
  { id: 'ou100', nombre: 'Reversión lenta', idea: 'apuesta a que el precio vuelve a su media (Ornstein-Uhlenbeck, 100 velas)' },
  { id: 'banda', nombre: 'Bandas', idea: 'opera contra desvíos de más de 2 desviaciones' },
  { id: 'rsi2', nombre: 'RSI de 2', idea: 'compra caídas bruscas a favor de la tendencia larga, y al revés' },
  { id: 'golpe', nombre: 'Ruptura de volatilidad', idea: 'sigue los movimientos anormalmente grandes' },
  { id: 'cambio', nombre: 'Razón de varianzas', idea: 'sigue o contradice al precio según si el mercado persiste o rebota' },
];
export const REGIMENES = ['tranquilo y sin rumbo', 'tranquilo y con rumbo', 'agitado y sin rumbo', 'agitado y con rumbo'];
export const AJUSTE = { eta: 0.03, memoria: 0.998, umbral: 0.25, efectivo: 1.5 };
// Solo opera en velas diarias: fue el único marco con ventaja en datos que no había visto. En los demás ensaya y aprende.
export const OPERA = { 5: false, 60: false, 240: false, 1440: true };
const K = EXPERTOS.length, CALOR = 250;
const lim = (x, a = 1) => Math.max(-a, Math.min(a, x || 0));

/** Señales de -1 a 1 de cada experto, volatilidad y régimen, con cada vela ya cerrada. */
export function observar(velas) {
  const n = velas.length, x = velas.map((v) => Math.log(v.c)), r = x.map((v, i) => (i ? v - x[i - 1] : 0));
  const S = Array.from({ length: K }, () => new Float64Array(n)), vol = new Float64Array(n), reg = new Uint8Array(n);
  const c1 = new Float64Array(n + 1), c2 = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) { c1[i + 1] = c1[i] + (x[i] - x[0]); c2[i + 1] = c2[i] + (x[i] - x[0]) ** 2; }
  const media = (i, w) => (c1[i + 1] - c1[i + 1 - w]) / w + x[0];
  const desv = (i, w) => { const m = media(i, w) - x[0]; return Math.sqrt(Math.max(0, (c2[i + 1] - c2[i + 1 - w]) / w - m * m)); };
  const ema = (w) => { const k = 2 / (w + 1), o = [x[0]]; for (let i = 1; i < n; i++) o.push(o[i - 1] + k * (x[i] - o[i - 1])); return o; };
  const e8 = ema(8), e24 = ema(24), e32 = ema(32), e96 = ema(96);

  let v = 0, vl = 0, g = 0, p = 0, d20 = 0, d55 = 0, b = 0, golpe = 0;
  // Kalman de nivel y pendiente; la covarianza se expresa en unidades de la varianza actual.
  let nivel = x[0], pend = 0, P = [1, 0, 0, 1];
  for (let i = 1; i < n; i++) {
    const antes = Math.sqrt(v), a = i < 30 ? 1 / i : 0.06, al = i < 200 ? 1 / i : 0.005;
    v += a * (r[i] ** 2 - v); vl += al * (r[i] ** 2 - vl);
    const s = (vol[i] = Math.sqrt(Math.max(v, vl * 0.1, 1e-14)));

    const Q = 0.0005, a11 = P[0] + P[1] + P[2] + P[3] + 0.05, a12 = P[1] + P[3], a22 = P[3] + Q;
    const err = x[i] - (nivel + pend), k1 = a11 / (a11 + 1), k2 = a12 / (a11 + 1);
    nivel += pend + k1 * err; pend += k2 * err;
    P = [a11 * (1 - k1), a12 * (1 - k1), a12 * (1 - k1), a22 - k2 * a12];

    g += (Math.max(r[i], 0) - g) / 2; p += (Math.max(-r[i], 0) - p) / 2;
    if (i < CALOR) continue;

    [20, 60, 120, 250].forEach((w, k) => { S[k][i] = Math.tanh((x[i] - x[i - w]) / (s * Math.sqrt(w))); });
    // z·exp(-z²/4): la convicción baja cuando la tendencia ya está muy estirada.
    const cruce = (d, w) => { const z = d / (s * Math.sqrt(w)); return lim(z * Math.exp(-z * z / 4) / 0.86); };
    S[4][i] = cruce(e8[i] - e24[i], 8); S[5][i] = cruce(e32[i] - e96[i], 32);

    const rompe = (w) => { let hi = -Infinity, lo = Infinity; for (let j = i - w; j < i; j++) { if (x[j] > hi) hi = x[j]; if (x[j] < lo) lo = x[j]; } return x[i] > hi ? 1 : x[i] < lo ? -1 : 0; };
    const sale = (d, ent, sal) => { const q = rompe(ent); if (q) return q; return d && rompe(sal) === -d ? 0 : d; };
    S[6][i] = d20 = sale(d20, 20, 10); S[7][i] = d55 = sale(d55, 55, 20);
    S[8][i] = Math.tanh(pend / (s * Math.sqrt(P[3])) / 1.5);

    { const w = 40, m = media(i, w), sxx = w * (w * w - 1) / 12; let sxy = 0;
      for (let j = 0; j < w; j++) sxy += (j - (w - 1) / 2) * (x[i - w + 1 + j] - m);
      const be = sxy / sxx, sse = Math.max(1e-18, desv(i, w) ** 2 * w - be * sxy);
      S[9][i] = Math.tanh(be / Math.sqrt(sse / (w - 2) / sxx) / 12); } // los residuos están autocorrelacionados: t muy grande es normal

    [40, 100].forEach((w, k) => { // Δx = -θ(x-μ): solo opera si θ es claro y la vida media cabe en la ventana
      const m = (c1[i] - c1[i - w]) / w + x[0], md = (x[i] - x[i - w]) / w; let sxy = 0, sxx = 0, syy = 0;
      for (let j = i - w; j < i; j++) { const q = x[j] - m, y = r[j + 1] - md; sxy += q * y; sxx += q * q; syy += y * y; }
      const be = sxy / (sxx || 1), t = be / Math.sqrt(Math.max(1e-18, syy - be * sxy) / (w - 2) / (sxx || 1)), vida = be < 0 ? Math.LN2 / -be : Infinity;
      S[10 + k][i] = t < -2.5 && vida < w / 3 ? lim(-(x[i] - m) / (desv(i, w) || 1) / 2) : 0; });

    const z = (x[i] - media(i, 20)) / (desv(i, 20) || 1);
    if (Math.abs(z) > 2) b = -Math.sign(z); else if (b * z >= 0) b = 0;
    S[12][i] = b;
    const rsi = g + p ? 100 * g / (g + p) : 50, larga = Math.sign(x[i] - media(i, 200));
    S[13][i] = larga > 0 && rsi < 10 ? 1 : larga < 0 && rsi > 90 ? -1 : 0;
    golpe = Math.abs(r[i]) > 2 * antes ? Math.sign(r[i]) : golpe * 0.8; S[14][i] = golpe;

    let v1 = 0, v5 = 0; const W = 120, mu = (x[i] - x[i - W]) / W;
    for (let j = i - W + 1; j <= i; j++) { v1 += (r[j] - mu) ** 2; v5 += (x[j] - x[j - 5] - 5 * mu) ** 2; }
    const vr = v5 / (5 * v1 || 1), fuerza = lim((vr - 1) * 3);
    S[15][i] = fuerza * Math.tanh((x[i] - x[i - 5]) / (s * 2.2));

    let camino = 0; for (let j = i - 29; j <= i; j++) camino += Math.abs(r[j]);
    reg[i] = (v > vl ? 2 : 0) + (Math.abs(x[i] - x[i - 30]) / (camino || 1) > 0.25 ? 1 : 0);
  }
  return { S, vol, reg, r };
}

export const nuevo = () => ({ v: 1, t: 0, n: 0, general: Array(K + 1).fill(0), porRegimen: REGIMENES.map(() => Array(K + 1).fill(0)), pos: 0, op: null, gan: 0, per: 0, suma: 0, suma2: 0, diario: [] });

/** Confianza en cada experto (el último es «no operar»). Suma 1. */
export function confianza(e, regimen, a = AJUSTE) {
  const l = e.general.map((g, k) => a.eta * (g + e.porRegimen[regimen][k]) + (k === K ? a.efectivo : 0));
  const m = Math.max(...l), w = l.map((x) => Math.exp(x - m)), s = w.reduce((x, y) => x + y, 0);
  return w.map((x) => x / s);
}

/**
 * Avanza por las velas cerradas que aún no conocía. Cada una:
 * 1) cobra o paga lo que dejó la posición anterior, 2) corrige la confianza de cada experto, 3) decide.
 * Devuelve el estado nuevo y el resultado neto por vela, en unidades de volatilidad.
 */
export function aprender(velas, previo, par, a = AJUSTE) {
  const e = structuredClone(previo || nuevo()), { S, vol, reg, r } = observar(velas), netos = [], poss = [];
  for (let i = CALOR + 1; i < velas.length; i++) {
    if (velas[i].t <= e.t) continue;
    const j = i - 1, s = vol[j], costo = costoDe(par, velas[j].c) / velas[j].c / 2 / s, mueve = lim(r[i] / s, 6);
    const antes = confianza(e, reg[j], a);
    let meta = 0; for (let k = 0; k < K; k++) meta += antes[k] * S[k][j];
    const pos = Math.abs(meta - e.pos) >= a.umbral || meta * e.pos < 0 ? meta : e.pos;
    const neto = pos * mueve - Math.abs(pos - e.pos) * costo;

    // Diario: una operación va desde que abre hasta que cambia de lado o se cierra.
    const lado = Math.abs(pos) < 0.05 ? 0 : Math.sign(pos);
    if (e.op && lado !== e.op.lado) cerrar(e, a, velas[j].t, confianza(e, e.op.reg, a)); // misma clase de mercado, para que se pueda comparar
    if (lado && !e.op) e.op = { lado, t: velas[j].t, reg: reg[j], neto: 0, culpa: Array(K).fill(0), w: antes };
    if (e.op) { e.op.neto += neto; for (let k = 0; k < K; k++) e.op.culpa[k] += antes[k] * S[k][j] * mueve; }

    for (let k = 0; k <= K; k++) {
      const g = k === K ? 0 : lim(S[k][j] * mueve - Math.abs(S[k][j] - S[k][j - 1]) * costo, 3);
      e.general[k] = e.general[k] * a.memoria + g;
      e.porRegimen[reg[j]][k] = e.porRegimen[reg[j]][k] * a.memoria + g;
    }
    e.pos = pos; e.t = velas[i].t; e.n++; e.suma += neto; e.suma2 += neto * neto;
    netos.push(neto); poss.push(pos);
  }
  const u = velas.length - 1, ahora = confianza(e, reg[u], a);
  let meta = 0; for (let k = 0; k < K; k++) meta += ahora[k] * S[k][u];
  const posicion = Math.abs(meta - e.pos) >= a.umbral || meta * e.pos < 0 ? meta : e.pos;
  return { estado: e, netos, poss, ahora: { regimen: reg[u], confianza: ahora, senales: S.map((x) => x[u]), posicion } };
}
function cerrar(e, a, t, despues) {
  const o = e.op; e.op = null;
  if (o.neto > 0) e.gan++; else e.per++;
  const signo = o.neto > 0 ? 1 : -1; let k = 0;
  o.culpa.forEach((c, i) => { if (c * signo > o.culpa[k] * signo) k = i; });
  e.diario.push({ t: o.t, fin: t, lado: o.lado, reg: o.reg, neto: +o.neto.toFixed(3), quien: k, antes: +o.w[k].toFixed(3), despues: +despues[k].toFixed(3) });
  if (e.diario.length > 60) e.diario.shift();
}

/* ---------- estadística: ¿habilidad o suerte? ---------- */
export function normal(z) { // distribución normal acumulada (Abramowitz y Stegun 26.2.17)
  const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI);
  const p = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z > 0 ? 1 - p : p;
}
export function normalInv(p) { let a = -8, b = 8; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (normal(m) < p) a = m; else b = m; } return (a + b) / 2; }

/**
 * Sharpe y probabilidad de que sea real (Bailey y López de Prado): corrige por asimetría, colas gordas y,
 * si se probaron varias versiones, por haber escogido la mejor.
 */
export function habilidad(x, porAno, intentos = 1, dispersion = 0) {
  const n = x.length, m = x.reduce((s, y) => s + y, 0) / n, sd = Math.sqrt(x.reduce((s, y) => s + (y - m) ** 2, 0) / n);
  if (n < 30 || !sd) return { sharpe: 0, prob: null, n };
  const g3 = x.reduce((s, y) => s + ((y - m) / sd) ** 3, 0) / n, g4 = x.reduce((s, y) => s + ((y - m) / sd) ** 4, 0) / n, sr = m / sd;
  const vara = intentos > 1 ? dispersion * (0.42278 * normalInv(1 - 1 / intentos) + 0.57722 * normalInv(1 - 1 / (intentos * Math.E))) : 0;
  return { sharpe: sr * Math.sqrt(porAno), prob: normal((sr - vara) * Math.sqrt(n - 1) / Math.sqrt(Math.max(1e-9, 1 - g3 * sr + (g4 - 1) / 4 * sr * sr))), n };
}
