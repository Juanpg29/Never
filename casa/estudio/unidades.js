// Medidas: por dentro todo va en milímetros (número de doble precisión). Aquí se lee y se escribe en la unidad del usuario.
export const PULG = 25.4, PIE = 304.8;
export const UNIDADES = { pi: 'Pies y pulgadas', ft: 'Pies', in: 'Pulgadas', m: 'Metros', cm: 'Centímetros', mm: 'Milímetros' };
const FACTOR = { pi: PIE, ft: PIE, in: PULG, m: 1000, cm: 10, mm: 1 };

// Acepta 15'6", 15' 6 1/2", 15 6 (pies y pulgadas), 3/4", 4.72 m, 472cm, 4720 mm, 15.5 ft, y sumas como 3'+6".
export function lee(texto, u = 'pi') {
  let t = String(texto ?? '').trim().toLowerCase().replace(/[’′‘´`]/g, "'").replace(/[”″“]|''/g, '"').replace(/,(?=\d)/g, '.').replace(/½/g, ' 1/2').replace(/¼/g, ' 1/4').replace(/¾/g, ' 3/4').replace(/pies|pie|feet|foot|ft/g, "'").replace(/pulgadas|pulgada|pulg\.?|inches|inch|in\b/g, '"').trim();
  if (!t) return NaN;
  if (/.\+./.test(t)) { const p = t.split('+').map(q => lee(q, u)); return p.reduce((a, b) => a + b, 0); }
  let s = 1; if (/^[-+]/.test(t)) { if (t[0] === '-') s = -1; t = t.slice(1).trim(); }
  let m = t.match(/^(\d*\.?\d+)\s*(mm|cm|m|metros?|cent[ií]metros?|mil[ií]metros?)$/);
  if (m) { const k = /^mm|^mil/.test(m[2]) ? 1 : /^c/.test(m[2]) ? 10 : 1000; return s * m[1] * k; }
  const frac = (e, n, d) => (+e || 0) + (n ? n / d : 0);
  m = t.match(/^(\d*\.?\d+)\s*'\s*-?\s*(?:(\d*\.?\d+)(?!\/)(?:[\s-]+(\d+)\/(\d+))?|(\d+)\/(\d+))?\s*"?$/);
  if (m) return s * (m[1] * PIE + PULG * (m[5] ? m[5] / m[6] : frac(m[2], m[3], m[4])));
  m = t.match(/^(?:(\d*\.?\d+)(?!\/)(?:[\s-]+(\d+)\/(\d+))?|(\d+)\/(\d+))\s*"$/);
  if (m) return s * PULG * (m[4] ? m[4] / m[5] : frac(m[1], m[2], m[3]));
  if (u === 'pi') { m = t.match(/^(\d+)\s+(\d*\.?\d+)(?:\s+(\d+)\/(\d+))?$/); if (m) return s * (m[1] * PIE + PULG * frac(m[2], m[3], m[4])); }
  if (u === 'in') { m = t.match(/^(?:(\d+)\s+)?(\d+)\/(\d+)$/); if (m) return s * PULG * frac(m[1], m[2], m[3]); }
  return /^\d*\.?\d+$/.test(t) ? s * t * FACTOR[u] : NaN;
}
const mcd = (a, b) => b ? mcd(b, a % b) : a;
export function escribe(mm, u = 'pi', prec = 16) {
  if (!Number.isFinite(mm)) return '—';
  const neg = mm < 0 ? '-' : '', v = Math.abs(mm);
  if (u === 'm') return neg + (v / 1000).toFixed(3) + ' m';
  if (u === 'cm') return neg + +(v / 10).toFixed(2) + ' cm';
  if (u === 'mm') return neg + +v.toFixed(1) + ' mm';
  if (u === 'ft') return neg + +(v / PIE).toFixed(4) + ' ft';
  const n = Math.round(v / PULG * prec), pies = u === 'pi' ? Math.floor(n / (12 * prec)) : 0, r = n - pies * 12 * prec, ent = Math.floor(r / prec), f = r % prec, k = mcd(f, prec), fr = f ? `${f / k}/${prec / k}` : '';
  if (!n) return u === 'pi' ? `0'-0"` : '0"';
  return neg + (u === 'pi' ? `${pies}'-` : '') + (ent || !fr ? ent : '') + (fr ? (ent ? ' ' : '') + fr : '') + '"';
}
export const area = (mm2, u = 'pi') => /^(m|cm|mm)$/.test(u) ? (mm2 / 1e6).toFixed(2) + ' m²' : (mm2 / PIE / PIE).toFixed(1) + ' pie²';
export const areaN = (mm2, u) => /^(m|cm|mm)$/.test(u) ? mm2 / 1e6 : mm2 / PIE / PIE;

// Escalas y papeles. k = milímetros reales por milímetro de papel.
export const ESCALAS = { '1:20': 20, '1:25': 25, '1:50': 50, '1:75': 75, '1:100': 100, '1:200': 200, '1/2" = 1\'-0"': 24, '1/4" = 1\'-0"': 48, '3/16" = 1\'-0"': 64, '1/8" = 1\'-0"': 96, '1/16" = 1\'-0"': 192 };
export const PAPELES = { 'A4': [297, 210], 'A3': [420, 297], 'A2': [594, 420], 'A1': [841, 594], 'A0': [1189, 841], '11 × 17"': [431.8, 279.4], '18 × 24"': [609.6, 457.2], '24 × 36"': [914.4, 609.6], '30 × 42"': [1066.8, 762] };
