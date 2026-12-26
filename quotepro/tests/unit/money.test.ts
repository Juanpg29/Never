import { describe, expect, test } from 'vitest'
import { breakEven, computeProfit, computeTotals, emptyDoc, emptyItem, marginToMarkup, markupToMargin, parseDoc, publicDoc } from '../../src/shared/quote.ts'
import { dec, divRound, fmtMoney, isDec, lineAmount, minorToDec, pctOf, toMinor, fmtQty } from '../../src/shared/money.ts'
import { advise } from '../../src/shared/advisor.ts'
const d = (o = {}, items: any[] = [{ price: '100', cost: '60' }]) => emptyDoc({ items: items.map((i) => emptyItem({ name: 'x', ...i })), ...o })
describe('decimales', () => {
  test('exactos donde la coma flotante falla', () => { expect(lineAmount('3', '0.1', 2)).toBe(30n); expect(lineAmount('1', '1.005', 2)).toBe(101n); expect(lineAmount('0.1', '0.2', 2)).toBe(2n); expect(toMinor('1.255', 2)).toBe(126n); expect(pctOf(10000n, '8.875')).toBe(888n) })
  test('negativos redondean de forma simétrica', () => { expect(divRound(-5n, 2n)).toBe(-3n); expect(divRound(5n, 2n)).toBe(3n); expect(minorToDec(-5n, 2)).toBe('-0.05') })
  test('monedas sin decimales y con tres', () => { expect(computeTotals(d({ currency: 'CLP' }, [{ price: '1990.5' }])).total).toBe(1991n); expect(computeTotals(d({ currency: 'KWD' }, [{ price: '1.2345' }])).total).toBe(1235n); expect(fmtMoney(1990n, 'CLP')).not.toContain(',') })
  test('rechaza notación y texto', () => { for (const x of ['1e5', 'abc', '', '-', '.', '1,5', 'NaN', '9'.repeat(21)]) expect(isDec(x)).toBe(false); expect(dec('abc')).toBe(0n) })
  test('importes grandes sin pérdida', () => expect(lineAmount('999999999', '9999999999', 2)).toBe(999999998900000000100n))
})
describe('totales', () => {
  test('descuento global prorrateado entre gravado y exento', () => { const t = computeTotals(d({ discount: { type: 'amt', value: '50' }, taxes: [{ name: 'IVA', rate: '16' }] }, [{ price: '100' }, { price: '100', taxable: false }])); expect([t.subtotal, t.discount, t.taxable, t.tax, t.total]).toEqual([20000n, 5000n, 7500n, 1200n, 16200n]) })
  test('varios impuestos y retención', () => { const t = computeTotals(d({ taxes: [{ name: 'IVA', rate: '16' }, { name: 'ISR', rate: '10', withhold: true }] })); expect([t.tax, t.withheld, t.total]).toEqual([1600n, 1000n, 10600n]) })
  test('descuento y depósito nunca superan el total', () => { const t = computeTotals(d({ discount: { type: 'amt', value: '999' }, deposit: { type: 'amt', value: '50' } })); expect([t.total, t.deposit]).toEqual([0n, 0n]) })
  test('paquetes y opcionales', () => { const x = d({ packages: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B', recommended: true }] }, [{ price: '10' }, { price: '20', pkgs: ['b'] }, { id: 'o', price: '5', optional: true }]); expect(computeTotals(x).total).toBe(3000n); expect(computeTotals(x, { pkg: 'a', options: ['o', 'falso'] }).total).toBe(1500n); expect(computeTotals(x, { pkg: 'inexistente' }).total).toBe(3000n) })
  test('propiedad: líneas − descuento + impuestos = total en 2,000 casos', () => { let s = 7; const r = (n: number) => (s = (s * 48271) % 2147483647) % n; for (let k = 0; k < 2000; k++) { const x = d({ discount: { type: r(2) ? 'pct' : 'amt', value: String(r(100)) }, taxes: [{ name: 'a', rate: `${r(30)}.${r(99)}` }, { name: 'b', rate: String(r(10)), withhold: true }] }, Array.from({ length: 1 + r(8) }, () => ({ qty: `${r(50)}.${r(999)}`, price: `${r(5000)}.${r(99)}`, cost: String(r(3000)), discountPct: String(r(100)), taxable: !!r(2) }))), t = computeTotals(x), p = computeProfit(x); expect(t.total).toBe(t.lines.reduce((a, l) => a + l.net, 0n) - t.discount + t.tax - t.withheld); expect(t.netSales >= 0n && t.discount <= t.subtotal).toBe(true); expect(p.net).toBe(t.netSales - p.totalCost) } })
})
describe('rentabilidad', () => {
  test('margen y recargo no son lo mismo', () => { const p = computeProfit(d()); expect([p.grossMargin, p.markup]).toEqual([40, 66.67]); expect(marginToMarkup(50)).toBe(100); expect(markupToMargin(100)).toBe(50); expect(marginToMarkup(100)).toBeNull() })
  test('gastos, indirectos, comisión y precio mínimo', () => { const x = d({ expenses: [{ id: 'e', name: 'g', amount: '10' }], overheadPct: '10', commissionPct: '5', targetPct: '20' }), p = computeProfit(x); expect([p.direct, p.overhead, p.commission, p.net]).toEqual([7000n, 700n, 500n, 1800n]); expect(p.minPrice).toBe(8106n) // 77 / 0.95 hacia arriba
    const at = (c: string) => computeProfit({ ...x, items: [{ ...x.items[0], price: c }] }).net; expect(at('81.06') >= 0n).toBe(true); expect(at('81.04') < 0n).toBe(true); expect(p.targetPrice).toBe(10267n) })
  test('comisión + margen imposibles', () => expect(computeProfit(d({ commissionPct: '60', targetPct: '50' })).targetPrice).toBeNull())
  test('punto de equilibrio', () => { expect(breakEven('1000', '50', '30')).toMatchObject({ units: 50n, revenue: 250000n, contributionPct: 40 }); expect(breakEven('1', '10', '10')).toBeNull() })
  test('asesor: pérdida, objetivo, descuento y sin costos', () => {
    const L = (x: any) => advise(x, undefined, 'es').map((a) => a.id); expect(L(d({}, [{ price: '50', cost: '60' }]))).toContain('loss'); expect(L(d({ targetPct: '50', overheadPct: '1' }))).toContain('target'); expect(L(d({ discount: { type: 'pct', value: '50' }, overheadPct: '1' }))).toEqual(expect.arrayContaining(['loss', 'discount'])); expect(L(d({}, [{ price: '10' }]))).toContain('missing'); expect(L(d({ overheadPct: '5', targetPct: '10' }))[0]).toBe('ok')
    const x = d({ overheadPct: '5' }), b = JSON.stringify(x); advise(x, undefined, 'es'); expect(JSON.stringify(x)).toBe(b) // nunca modifica precios
  })
})
test('publicDoc elimina datos internos y parseDoc descarta campos desconocidos', () => { const s = JSON.stringify(publicDoc(d({ internalNote: 'N', commissionPct: '3' }))); expect(s).not.toMatch(/cost|internalNote|commission|target/); expect(parseDoc({ ...d(), hack: 1 })).not.toHaveProperty('hack'); expect(() => parseDoc(null)).toThrow(); expect(() => parseDoc({ ...d(), __proto__: null, items: 'x' })).toThrow() })
test('cantidades y dinero usan el mismo separador decimal', () => { for (const [c, l, s] of [['USD', 'es', '.'], ['MXN', 'es', '.'], ['EUR', 'es', ','], ['USD', 'en', '.']] as const) { expect(fmtQty('3.2', c, l)).toBe('3' + s + '2'); expect(fmtMoney(320, c, l)).toContain('3' + s + '20') } })
