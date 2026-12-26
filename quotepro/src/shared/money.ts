/**
 * Aritmética decimal exacta con BigInt. Ningún importe pasa por coma flotante.
 * - Importes: enteros en unidades menores (centavos) de la moneda.
 * - Cantidades, precios unitarios y porcentajes: cadenas decimales, escaladas a 1e6.
 */
export const SCALE = 1_000_000n
const DP = 6

const ZERO_DP = new Set(['JPY', 'KRW', 'CLP', 'PYG', 'VND', 'ISK', 'UGX', 'XAF', 'XOF', 'RWF'])
const THREE_DP = new Set(['KWD', 'BHD', 'OMR', 'JOD', 'TND'])
export const currencyDecimals = (c: string) => (ZERO_DP.has(c) ? 0 : THREE_DP.has(c) ? 3 : 2)

export const CURRENCIES = ['USD', 'EUR', 'GBP', 'MXN', 'COP', 'ARS', 'CLP', 'PEN', 'BRL', 'DOP', 'GTQ', 'CRC', 'HNL', 'NIO', 'PAB', 'UYU', 'PYG', 'BOB', 'CAD', 'AUD', 'NZD', 'CHF', 'JPY', 'INR', 'ZAR', 'AED', 'KWD'] as const

export type Num = string | number | null | undefined

const DEC_RE = /^(-?)(\d*)(?:\.(\d*))?$/
export function isDec(v: Num): boolean {
  const s = String(v ?? '').trim()
  return s !== '' && s !== '-' && s !== '.' && s !== '-.' && DEC_RE.test(s) && s.length <= 20
}
/** Convierte "12.5" en 12500000n. Un valor vacío es 0; uno inválido también (la API valida antes con isDec). */
export function dec(v: Num): bigint {
  if (!isDec(v)) return 0n
  const [, sign, int, frac = ''] = DEC_RE.exec(String(v).trim())!
  const f = (frac + '0'.repeat(DP)).slice(0, DP)
  const n = BigInt(int || '0') * SCALE + BigInt(f)
  // redondeo del séptimo decimal
  const up = frac.length > DP && frac[DP] >= '5' ? 1n : 0n
  return sign ? -(n + up) : n + up
}
export const abs = (a: bigint) => (a < 0n ? -a : a)
/** División con redondeo comercial (mitad se aleja de cero). */
export function divRound(a: bigint, b: bigint): bigint {
  if (b === 0n) throw new RangeError('division by zero')
  const neg = a < 0n !== b < 0n
  const x = abs(a), y = abs(b)
  const q = (x * 2n + y) / (y * 2n)
  return neg ? -q : q
}
/** cantidad × precio unitario → unidades menores */
export function lineAmount(qty: Num, unit: Num, dp: number): bigint {
  return divRound(dec(qty) * dec(unit) * 10n ** BigInt(dp), SCALE * SCALE)
}
/** Importe decimal ("12.50") → unidades menores */
export const toMinor = (v: Num, dp: number) => divRound(dec(v) * 10n ** BigInt(dp), SCALE)
/** pct "8.25" de un importe en unidades menores */
export const pctOf = (amount: bigint, pct: Num) => divRound(amount * dec(pct), 100n * SCALE)
/** a/b como porcentaje con 2 decimales, solo para mostrar */
export const ratioPct = (a: bigint, b: bigint): number | null => (b === 0n ? null : Number(divRound(a * 10000n, b)) / 100)

export function minorToDec(m: bigint | number, dp: number): string {
  const n = BigInt(m), s = abs(n).toString().padStart(dp + 1, '0')
  return (n < 0n ? '-' : '') + (dp ? `${s.slice(0, -dp)}.${s.slice(-dp)}` : s)
}
const LOCALE: Record<string, string> = { es: 'es', en: 'en-US' }
/** Región del documento: con dólares o pesos mexicanos el español usa punto decimal; con euros o pesos colombianos, coma. */
export const localeOf = (currency: string, lang = 'es') => lang === 'es' ? ({ USD: 'es-US', MXN: 'es-MX', EUR: 'es-ES', COP: 'es-CO', ARS: 'es-AR', CLP: 'es-CL', PEN: 'es-PE', DOP: 'es-DO' }[currency] ?? 'es-419') : LOCALE[lang] ?? lang
export const fmtQty = (v: string | number, currency: string, lang = 'es') => Number(v).toLocaleString(localeOf(currency, lang), { maximumFractionDigits: 4 })
const fmtCache = new Map<string, Intl.NumberFormat>()
export function fmtMoney(minor: bigint | number, currency: string, lang = 'es'): string {
  const dp = currencyDecimals(currency), k = `${lang}|${currency}`
  let f = fmtCache.get(k)
  if (!f) {
    try { f = new Intl.NumberFormat(localeOf(currency, lang), { style: 'currency', currency, minimumFractionDigits: dp, maximumFractionDigits: dp, currencyDisplay: 'narrowSymbol' }) }
    catch { f = new Intl.NumberFormat('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp }) }
    fmtCache.set(k, f)
  }
  return f.format(minorToDec(minor, dp) as unknown as number)
}
export const fmtPct = (n: number | null | undefined, lang = 'es') => (n == null ? '—' : `${n.toLocaleString(LOCALE[lang] ?? lang, { maximumFractionDigits: 2 })} %`)
