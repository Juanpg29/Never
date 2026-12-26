import { currencyDecimals, dec, divRound, lineAmount, pctOf, ratioPct, SCALE, toMinor, isDec, type Num } from './money.ts'

export type ItemKind = 'service' | 'material' | 'labor' | 'other'
export interface QuoteItem {
  id: string; section?: string; catalogId?: string; kind: ItemKind; name: string; desc?: string; unit?: string
  qty: string; price: string; cost?: string; discountPct?: string; taxable: boolean
  optional?: boolean; selected?: boolean; pkgs?: string[]
}
export interface QuotePackage { id: string; name: string; desc?: string; recommended?: boolean }
export interface QuoteTax { name: string; rate: string; withhold?: boolean }
/** Personalización del documento. Sin valor, se usa el de la empresa. */
export interface Look { logo?: string; hide?: boolean; color?: string; pos?: 'left' | 'center' | 'right'; size?: 's' | 'm' | 'l'; foot?: string }
export interface QuoteDoc {
  title: string; description?: string; currency: string; lang: string; issueDate: string; expiryDate?: string
  sections: { id: string; name: string }[]
  items: QuoteItem[]; packages: QuotePackage[]
  discount: { type: 'pct' | 'amt'; value: string }
  taxes: QuoteTax[]
  deposit: { type: 'pct' | 'amt'; value: string }
  expenses: { id: string; name: string; amount: string }[]
  commissionPct?: string; overheadPct?: string; targetPct?: string
  warranty?: string; paymentTerms?: string; terms?: string; internalNote?: string
  photos: { id: string; caption?: string }[]; attachments: { id: string; name: string }[]
  template: 'minimal' | 'corporate' | 'premium'
  sign?: boolean
  look?: Look
}
export interface Choice { pkg?: string | null; options?: string[] }
export interface Line { item: QuoteItem; included: boolean; gross: bigint; discount: bigint; net: bigint; cost: bigint }
export interface Totals {
  dp: number; lines: Line[]; subtotal: bigint; discount: bigint; netSales: bigint; taxable: bigint
  taxes: { name: string; rate: string; withhold: boolean; amount: bigint }[]
  tax: bigint; withheld: bigint; total: bigint; deposit: bigint
}

export const inPackage = (i: QuoteItem, pkg?: string | null) => !i.pkgs?.length || !pkg || i.pkgs.includes(pkg)

/** Selección por defecto: paquete recomendado (o el primero) y opcionales premarcados. */
export function defaultChoice(d: QuoteDoc): Choice {
  return {
    pkg: d.packages.find((p) => p.recommended)?.id ?? d.packages[0]?.id ?? null,
    options: d.items.filter((i) => i.optional && i.selected).map((i) => i.id),
  }
}
/** Descarta paquetes u opciones que no existen en el documento. */
export function cleanChoice(d: QuoteDoc, c: Choice | undefined): Choice {
  const def = defaultChoice(d)
  const pkg = d.packages.length ? (d.packages.some((p) => p.id === c?.pkg) ? c!.pkg : def.pkg) : null
  const opts = Array.isArray(c?.options) ? c!.options! : def.options!
  return { pkg, options: d.items.filter((i) => i.optional && inPackage(i, pkg) && opts.includes(i.id)).map((i) => i.id) }
}

export function computeTotals(d: QuoteDoc, choice?: Choice): Totals {
  const dp = currencyDecimals(d.currency)
  const c = cleanChoice(d, choice)
  const lines = d.items.map((item): Line => {
    const included = inPackage(item, c.pkg) && (!item.optional || c.options!.includes(item.id))
    const gross = lineAmount(item.qty, item.price, dp)
    const discount = pctOf(gross, item.discountPct)
    return { item, included, gross, discount, net: gross - discount, cost: lineAmount(item.qty, item.cost, dp) }
  })
  const inc = lines.filter((l) => l.included)
  const subtotal = inc.reduce((s, l) => s + l.net, 0n)
  let discount = d.discount.type === 'pct' ? pctOf(subtotal, d.discount.value) : toMinor(d.discount.value, dp)
  if (discount > subtotal) discount = subtotal
  if (discount < 0n) discount = 0n
  const taxSub = inc.filter((l) => l.item.taxable).reduce((s, l) => s + l.net, 0n)
  // el descuento global se reparte en proporción entre lo gravado y lo exento
  const taxable = subtotal > 0n ? taxSub - divRound(discount * taxSub, subtotal) : 0n
  const taxes = d.taxes.map((t) => ({ name: t.name, rate: t.rate, withhold: !!t.withhold, amount: pctOf(taxable, t.rate) }))
  const tax = taxes.filter((t) => !t.withhold).reduce((s, t) => s + t.amount, 0n)
  const withheld = taxes.filter((t) => t.withhold).reduce((s, t) => s + t.amount, 0n)
  const netSales = subtotal - discount
  const total = netSales + tax - withheld
  let deposit = d.deposit.type === 'pct' ? pctOf(total, d.deposit.value) : toMinor(d.deposit.value, dp)
  if (deposit > total) deposit = total
  if (deposit < 0n) deposit = 0n
  return { dp, lines, subtotal, discount, netSales, taxable, taxes, tax, withheld, total, deposit }
}

export interface Profit {
  material: bigint; labor: bigint; otherDirect: bigint; expenses: bigint; direct: bigint
  overhead: bigint; commission: bigint; totalCost: bigint; gross: bigint; net: bigint
  grossMargin: number | null; netMargin: number | null; markup: number | null
  /** venta neta (antes de impuestos) con la que la ganancia neta es cero; null si es inalcanzable */
  minPrice: bigint | null
  /** descuento adicional máximo sobre la venta neta actual sin perder dinero, en % */
  maxDiscountPct: number | null; maxDiscount: bigint | null
  /** venta neta necesaria para alcanzar el margen objetivo */
  targetPrice: bigint | null
  missingCost: string[]
}
const priceFor = (cost: bigint, commissionPct: Num, marginPct: Num): bigint | null => {
  const den = 100n * SCALE - dec(commissionPct) - dec(marginPct)
  if (den <= 0n) return null
  // redondeo hacia arriba: el precio mínimo nunca debe quedar un centavo por debajo
  const n = cost * 100n * SCALE
  return n <= 0n ? 0n : (n + den - 1n) / den
}
export function computeProfit(d: QuoteDoc, choice?: Choice, totals = computeTotals(d, choice)): Profit {
  const inc = totals.lines.filter((l) => l.included)
  const by = (k: ItemKind[]) => inc.filter((l) => k.includes(l.item.kind)).reduce((s, l) => s + l.cost, 0n)
  const material = by(['material']), labor = by(['labor']), otherDirect = by(['service', 'other'])
  const expenses = d.expenses.reduce((s, e) => s + toMinor(e.amount, totals.dp), 0n)
  const direct = material + labor + otherDirect + expenses
  const overhead = pctOf(direct, d.overheadPct)
  const commission = pctOf(totals.netSales, d.commissionPct)
  const totalCost = direct + overhead + commission
  const gross = totals.netSales - direct
  const net = totals.netSales - totalCost
  const minPrice = priceFor(direct + overhead, d.commissionPct, 0)
  const maxDiscount = minPrice == null ? null : totals.netSales - minPrice
  return {
    material, labor, otherDirect, expenses, direct, overhead, commission, totalCost, gross, net,
    grossMargin: ratioPct(gross, totals.netSales), netMargin: ratioPct(net, totals.netSales), markup: ratioPct(gross, direct),
    minPrice, maxDiscount, maxDiscountPct: maxDiscount == null ? null : ratioPct(maxDiscount, totals.netSales),
    targetPrice: priceFor(direct + overhead, d.commissionPct, d.targetPct),
    missingCost: inc.filter((l) => l.net > 0n && !(dec(l.item.cost) > 0n)).map((l) => l.item.name),
  }
}

/** Punto de equilibrio de un negocio: ventas necesarias para cubrir costos fijos. */
export function breakEven(fixed: Num, price: Num, variable: Num, dp = 2) {
  const contribution = dec(price) - dec(variable)
  if (contribution <= 0n) return null
  const f = dec(fixed)
  const units = (f + contribution - 1n) / contribution
  return { units, revenue: divRound(units * dec(price) * 10n ** BigInt(dp), SCALE), contributionPct: ratioPct(contribution, dec(price)) }
}
export const marginToMarkup = (m: Num) => { const x = dec(m), d = 100n * SCALE - x; return d <= 0n ? null : Number(divRound(x * 100n * 10000n, d)) / 10000 }
export const markupToMargin = (k: Num) => { const x = dec(k), d = 100n * SCALE + x; return d <= 0n ? null : Number(divRound(x * 100n * 10000n, d)) / 10000 }

/** Vista para el cliente final: elimina costos, gastos, comisiones, objetivos y notas internas. */
export function publicDoc(d: QuoteDoc): QuoteDoc {
  return {
    ...pick(d, ['title', 'description', 'currency', 'lang', 'issueDate', 'expiryDate', 'discount', 'taxes', 'deposit', 'warranty', 'paymentTerms', 'terms', 'template', 'sign', 'look']),
    sections: d.sections.map((s) => ({ id: s.id, name: s.name })),
    packages: d.packages, photos: d.photos, attachments: d.attachments, expenses: [],
    items: d.items.map((i) => pick(i, ['id', 'section', 'kind', 'name', 'desc', 'unit', 'qty', 'price', 'discountPct', 'taxable', 'optional', 'selected', 'pkgs']) as QuoteItem),
  } as QuoteDoc
}
const pick = <T extends object, K extends keyof T>(o: T, ks: K[]) => Object.fromEntries(ks.filter((k) => o[k] !== undefined).map((k) => [k, o[k]])) as Pick<T, K>

export const uid = () => crypto.randomUUID()
export const isoDay = (d = new Date()) => d.toISOString().slice(0, 10)
export const addDays = (day: string, n: number) => { const d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return isoDay(d) }

export function emptyDoc(o: Partial<QuoteDoc> = {}): QuoteDoc {
  const today = isoDay()
  return {
    title: '', currency: 'USD', lang: 'es', issueDate: today, expiryDate: addDays(today, 30), sections: [], items: [], packages: [],
    discount: { type: 'pct', value: '0' }, taxes: [], deposit: { type: 'pct', value: '0' }, expenses: [], photos: [], attachments: [], template: 'minimal', sign: true, ...o,
  }
}
export const emptyItem = (o: Partial<QuoteItem> = {}): QuoteItem => ({ id: uid(), kind: 'service', name: '', qty: '1', price: '', taxable: true, ...o })

const DAY = /^\d{4}-\d{2}-\d{2}$/
/** Validación y saneado estrictos; lanza Error con la ruta del campo. Nunca confía en la forma recibida. */
export function parseDoc(x: any): QuoteDoc {
  const fail = (p: string): never => { throw new DocError(p) }
  if (!x || typeof x !== 'object') fail('doc')
  const str = (v: any, max: number, p: string) => (v == null ? '' : typeof v === 'string' && v.length <= max ? v : fail(p))
  const opt = (v: any, max: number, p: string) => str(v, max, p) || undefined
  const num = (v: any, p: string, min: number, max: number) => {
    if (v == null || v === '') return '0'
    const s = String(v).trim()
    if (!isDec(s) || Number(s) < min || Number(s) > max) fail(p)
    return s
  }
  const id = (v: any, p: string) => (typeof v === 'string' && /^[\w-]{1,64}$/.test(v) ? v : fail(p))
  const arr = (v: any, max: number, p: string): any[] => (v == null ? [] : Array.isArray(v) && v.length <= max ? v : fail(p))
  const day = (v: any, p: string) => (typeof v === 'string' && DAY.test(v) && !isNaN(Date.parse(v)) ? v : fail(p))
  const adj = (v: any, p: string) => {
    const type = v?.type === 'amt' ? 'amt' : 'pct'
    return { type, value: num(v?.value, p, 0, type === 'pct' ? 100 : 1e12) } as const
  }
  const one = <T extends string>(v: any, of: readonly T[], def: T) => (of.includes(v) ? (v as T) : def)
  if (!/^[A-Z]{3}$/.test(x.currency ?? '')) fail('currency')
  const packages = arr(x.packages, 6, 'packages').map((p, i) => ({ id: id(p.id, `packages.${i}`), name: str(p.name, 80, `packages.${i}`), desc: opt(p.desc, 500, `packages.${i}`), recommended: !!p.recommended }))
  const pkgIds = new Set(packages.map((p) => p.id))
  return {
    title: str(x.title, 200, 'title'), description: opt(x.description, 10000, 'description'), currency: x.currency, lang: one(x.lang, ['es', 'en'], 'es'),
    issueDate: day(x.issueDate, 'issueDate'), expiryDate: x.expiryDate ? day(x.expiryDate, 'expiryDate') : undefined,
    sections: arr(x.sections, 50, 'sections').map((s, i) => ({ id: id(s.id, `sections.${i}`), name: str(s.name, 120, `sections.${i}`) })),
    packages,
    items: arr(x.items, 500, 'items').map((it, i) => ({
      id: id(it.id, `items.${i}`), section: it.section ? id(it.section, `items.${i}`) : undefined, catalogId: it.catalogId ? id(it.catalogId, `items.${i}`) : undefined,
      kind: one(it.kind, ['service', 'material', 'labor', 'other'], 'service'), name: str(it.name, 200, `items.${i}.name`), desc: opt(it.desc, 3000, `items.${i}.desc`), unit: opt(it.unit, 20, `items.${i}.unit`),
      qty: num(it.qty, `items.${i}.qty`, 0, 1e9), price: num(it.price, `items.${i}.price`, -1e10, 1e10), cost: num(it.cost, `items.${i}.cost`, 0, 1e10), discountPct: num(it.discountPct, `items.${i}.discountPct`, 0, 100),
      taxable: it.taxable !== false, optional: !!it.optional, selected: !!it.selected, pkgs: arr(it.pkgs, 6, `items.${i}.pkgs`).filter((p) => pkgIds.has(p)),
    })),
    discount: adj(x.discount, 'discount'), deposit: adj(x.deposit, 'deposit'),
    taxes: arr(x.taxes, 6, 'taxes').map((t, i) => ({ name: str(t.name, 40, `taxes.${i}`), rate: num(t.rate, `taxes.${i}.rate`, 0, 100), withhold: !!t.withhold })),
    expenses: arr(x.expenses, 50, 'expenses').map((e, i) => ({ id: id(e.id, `expenses.${i}`), name: str(e.name, 120, `expenses.${i}`), amount: num(e.amount, `expenses.${i}.amount`, 0, 1e10) })),
    commissionPct: num(x.commissionPct, 'commissionPct', 0, 99), overheadPct: num(x.overheadPct, 'overheadPct', 0, 1000), targetPct: num(x.targetPct, 'targetPct', 0, 99),
    warranty: opt(x.warranty, 5000, 'warranty'), paymentTerms: opt(x.paymentTerms, 5000, 'paymentTerms'), terms: opt(x.terms, 20000, 'terms'), internalNote: opt(x.internalNote, 5000, 'internalNote'),
    photos: arr(x.photos, 20, 'photos').map((p, i) => ({ id: id(p.id, `photos.${i}`), caption: opt(p.caption, 200, `photos.${i}`) })),
    attachments: arr(x.attachments, 10, 'attachments').map((p, i) => ({ id: id(p.id, `attachments.${i}`), name: str(p.name, 200, `attachments.${i}`) })),
    template: one(x.template, ['minimal', 'corporate', 'premium'], 'minimal'), sign: x.sign !== false,
    ...(x.look && typeof x.look === 'object' ? { look: { logo: x.look.logo ? id(x.look.logo, 'look.logo') : undefined, hide: x.look.hide ? true : undefined, color: x.look.color ? (/^#[0-9a-fA-F]{6}$/.test(x.look.color) ? String(x.look.color) : fail('look.color')) : undefined, pos: one(x.look.pos, ['left', 'center', 'right'], 'left'), size: one(x.look.size, ['s', 'm', 'l'], 'm'), foot: opt(x.look.foot, 300, 'look.foot') } } : {}),
  }
}
export class DocError extends Error { field: string; constructor(field: string) { super(`invalid ${field}`); this.field = field } }
