import { fmtMoney } from './money.ts'
import { computeTotals, cleanChoice, inPackage, type Choice, type Look, type QuoteDoc } from './quote.ts'
import { t } from './i18n.ts'

export interface Brand { name: string; color: string; logo?: string | null; address?: string; phone?: string; email?: string; website?: string; taxId?: string; signer?: string; signature?: string | null; badge?: boolean; payMethods?: string; pos?: Look['pos']; size?: Look['size'] }
export interface Party { name: string; company?: string | null; email?: string | null; phone?: string | null; address?: string | null; tax_id?: string | null }
export interface PdfInput {
  kind: 'quote' | 'invoice'; number: string; doc: QuoteDoc; brand: Brand; client?: Party | null; choice?: Choice | null; url?: string; version?: number
  photos?: { data: string; caption?: string }[]; accepted?: { name: string; at: number; signature?: string | null; sha256: string; manual?: boolean } | null
  paid?: number; payments?: { number: string; amount: number; method: string; paid_on: string }[]
}
const date = (d: string | number, lang: string) => new Date(typeof d === 'string' ? d + 'T12:00:00Z' : d).toLocaleDateString(lang, { dateStyle: 'long', ...(typeof d === 'string' ? { timeZone: 'UTC' } : {}) })
/** Texto legible sobre el color de marca (WCAG) */
export const onColor = (hex: string) => { const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }); return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.36 ? '#13201B' : '#FFFFFF' }

export function buildPdf(x: PdfInput): any {
  const { doc: d, brand: b } = x, L = d.lang, T = (k: string, v?: any) => t(L, k, v), ch = cleanChoice(d, x.choice ?? undefined), tot = computeTotals(d, ch), m = (n: bigint | number) => fmtMoney(n, d.currency, L)
  const tpl = d.template, color = onColor(b.color) === '#FFFFFF' ? b.color : '#13201B', soft = '#5A6762', line = '#DCE2DB', on = onColor(b.color)
  const label = x.kind === 'quote' ? T('Cotización') : T('Factura')
  const small = (s: any) => ({ text: s, fontSize: 9, color: soft })
  const lines = (a: (string | null | undefined)[]) => a.filter(Boolean).map((s) => small(s))
  const inclLines = tot.lines.filter((l) => l.included), optional = x.kind === 'quote' && !x.accepted ? tot.lines.filter((l) => l.item.optional && !l.included && inPackage(l.item, ch.pkg)) : []
  const row = (l: (typeof tot.lines)[number]) => [
    { stack: [{ text: l.item.name || '—', bold: tpl !== 'minimal' }, ...(l.item.desc ? [small(l.item.desc)] : []), ...(Number(l.item.discountPct) > 0 ? [small(T('Descuento {p} %', { p: l.item.discountPct! }))] : [])] },
    { text: `${Number(l.item.qty).toLocaleString(L, { maximumFractionDigits: 4 })}${l.item.unit ? ' ' + l.item.unit : ''}`, alignment: 'right' },
    { text: unit(l.item.price, d.currency, L), alignment: 'right' }, { text: m(l.net), alignment: 'right' },
  ]
  const th = (s: string, a = 'left') => ({ text: s, fontSize: 9, bold: true, alignment: a, color: tpl === 'corporate' ? on : soft, fillColor: tpl === 'corporate' ? b.color : undefined })
  const table = (ls: typeof tot.lines) => ({ table: { headerRows: 1, dontBreakRows: true, widths: ['*', 70, 78, 82], body: [[th(T('Descripción')), th(T('Cantidad'), 'right'), th(T('Precio'), 'right'), th(T('Importe'), 'right')], ...ls.map(row)] },
    layout: { hLineWidth: (i: number, n: any) => (i === 0 ? 0 : i === 1 && tpl !== 'corporate' ? 1 : i === n.table.body.length ? 0 : 0.5), vLineWidth: () => 0, hLineColor: (i: number) => (i === 1 ? color : line), paddingTop: () => 6, paddingBottom: () => 6, paddingLeft: (i: number) => (i === 0 && tpl !== 'corporate' ? 0 : 6), paddingRight: (i: number) => (i === 3 && tpl !== 'corporate' ? 0 : 6) } })
  const h = (s: string) => ({ text: s, bold: true, fontSize: 12, color, margin: [0, 16, 0, 6], headlineLevel: 1 })
  const groups: any[] = [], none = inclLines.filter((l) => !l.item.section || !d.sections.some((s) => s.id === l.item.section))
  if (none.length) groups.push(table(none))
  for (const s of d.sections) { const g = inclLines.filter((l) => l.item.section === s.id); if (g.length) groups.push(h(s.name), table(g), { text: `${T('Subtotal')}: ${m(g.reduce((a, l) => a + l.net, 0n))}`, alignment: 'right', fontSize: 9, color: soft, margin: [0, 4, 0, 0] }) }
  const tr = (a: string, v: string, big = false) => [{ text: a, color: big ? color : soft, bold: big, fontSize: big ? 13 : 10 }, { text: v, alignment: 'right', bold: big, fontSize: big ? 13 : 10, color: big ? color : '#13201B' }]
  const totals = [tr(T('Subtotal'), m(tot.subtotal)), ...(tot.discount > 0n ? [tr(T('Descuento'), '-' + m(tot.discount))] : []), ...tot.taxes.filter((k) => k.amount !== 0n).map((k) => tr(`${k.name} ${k.rate} %`, (k.withhold ? '-' : '') + m(k.amount))), tr(T('Total'), m(tot.total), true),
    ...(tot.deposit > 0n && x.kind === 'quote' ? [tr(T('Depósito para comenzar'), m(tot.deposit))] : []), ...(x.kind === 'invoice' && x.paid != null ? [tr(T('Pagado'), m(x.paid)), tr(T('Saldo pendiente'), m(tot.total - BigInt(x.paid)), true)] : [])]
  const pkg = d.packages.find((p) => p.id === ch.pkg)
  const text = (title: string, s?: string) => (s ? [h(title), { text: s, fontSize: 9.5, lineHeight: 1.25 }] : [])
  const logo = b.logo ? { image: b.logo, fit: ({ s: [90, 36], m: [130, 54], l: [210, 90] } as const)[b.size ?? 'm'], alignment: b.pos ?? 'left' } : null, inverse = tpl === 'premium'
  const cols = { columns: [{ width: '*', stack: [...(logo && (b.pos ?? 'left') === 'left' ? [{ ...logo, margin: [0, 0, 0, 6] }] : []), { text: b.name, bold: true, fontSize: 15, color: inverse ? on : color }, ...[b.address, b.phone, b.email, b.website, b.taxId].filter(Boolean).map((s) => ({ text: s, fontSize: 9, color: inverse ? on : soft }))] },
    { width: logo && b.pos === 'right' ? 220 : 'auto', stack: [...(logo && b.pos === 'right' ? [{ ...logo, margin: [0, 0, 0, 6] }] : []), { text: label, fontSize: tpl === 'minimal' ? 20 : 24, bold: true, color: inverse ? on : color, alignment: 'right' }, { text: x.number, alignment: 'right', fontSize: 11, color: inverse ? on : soft }] }] }
  const head = logo && b.pos === 'center' ? { stack: [{ ...logo, margin: [0, 0, 0, 10] }, cols] } : cols
  const footer = (p: number, n: number) => ({ margin: [44, 14, 44, 0], columns: [small(b.badge ? T('Creado con QuotePro') : b.name), { ...small(T('Página {p} de {n}', { p, n })), alignment: 'right' }] })
  return {
    pageSize: ['USD', 'CAD', 'MXN', 'COP', 'DOP', 'CLP'].includes(d.currency) ? 'LETTER' : 'A4', pageMargins: [44, 44, 44, 54], defaultStyle: { font: 'Roboto', fontSize: 10, color: '#13201B' }, footer, info: { title: `${label} ${x.number}`, author: b.name, creator: 'QuotePro' },
    pageBreakBefore: (n: any, q: any) => n.headlineLevel === 1 && (q.getFollowingNodesOnPage?.() ?? []).length === 0,
    content: [
      inverse ? { table: { widths: ['*'], body: [[{ ...head, fillColor: b.color, margin: [18, 18, 18, 18] }]] }, layout: 'noBorders' } : head,
      ...(tpl === 'corporate' ? [{ canvas: [{ type: 'rect', x: 0, y: 0, w: 524, h: 3, color: b.color }], margin: [0, 12, 0, 0] }] : []),
      { margin: [0, 20, 0, 0], columns: [
        { width: '*', stack: [small(T('Para')), ...(x.client ? [{ text: x.client.name, bold: true, fontSize: 11 }, ...lines([x.client.company, x.client.address, x.client.phone, x.client.email, x.client.tax_id])] : [{ text: '—' }])] },
        { width: 170, stack: [{ columns: [small(T('Emisión')), { ...small(date(d.issueDate, L)), alignment: 'right', width: 'auto' }] }, ...(d.expiryDate ? [{ columns: [small(x.kind === 'quote' ? T('Válida hasta') : T('Vence')), { ...small(date(d.expiryDate, L)), alignment: 'right', width: 'auto' }] }] : []), ...(x.version && x.version > 1 ? [{ columns: [small(T('Versión')), { ...small(String(x.version)), alignment: 'right' }] }] : [])] },
      ] },
      ...(d.title ? [{ text: d.title, fontSize: 16, bold: true, margin: [0, 20, 0, 4] }] : [{ text: '', margin: [0, 14, 0, 0] }]), ...(d.description ? [{ text: d.description, color: soft, margin: [0, 0, 0, 10], lineHeight: 1.25 }] : []),
      ...(pkg ? [{ text: `${T('Propuesta')}: ${pkg.name}`, bold: true, color, margin: [0, 4, 0, pkg.desc ? 0 : 8] }, ...(pkg.desc ? [{ ...small(pkg.desc), margin: [0, 0, 0, 8] }] : [])] : []),
      ...groups,
      { unbreakable: true, margin: [0, 16, 0, 0], columns: [x.url ? { width: 90, stack: [{ qr: x.url, fit: 78, foreground: '#13201B' }, { ...small(T('Ver en línea')), margin: [0, 5, 0, 0] }] } : { width: 90, text: '' }, { width: '*', text: '' }, { width: 250, table: { widths: ['*', 'auto'], body: totals }, layout: { hLineWidth: () => 0, vLineWidth: () => 0, paddingTop: () => 3, paddingBottom: () => 3 } }] },
      ...(optional.length ? [h(T('Opcionales no incluidos en el total')), table(optional)] : []),
      ...(d.packages.length > 1 && !x.accepted && x.kind === 'quote' ? [h(T('Otras propuestas')), { ul: d.packages.filter((p) => p.id !== ch.pkg).map((p) => `${p.name}: ${m(computeTotals(d, { pkg: p.id, options: ch.options }).total)}`), fontSize: 10 }] : []),
      ...(x.photos?.length ? [h(T('Fotografías')), ...pairs(x.photos).map((p) => ({ unbreakable: true, margin: [0, 0, 0, 10], columnGap: 12, columns: [...p.map((f) => ({ width: '*', stack: [{ image: f.data, fit: [250, 190] }, ...(f.caption ? [small(f.caption)] : [])] })), ...(p.length < 2 ? [{ width: '*', text: '' }] : [])] }))] : []),
      ...(x.payments?.length ? [h(T('Pagos recibidos')), { table: { widths: ['auto', '*', 'auto', 'auto'], body: x.payments.map((p) => [p.number, p.method, date(p.paid_on, L), { text: m(p.amount), alignment: 'right' }]) }, layout: 'lightHorizontalLines' }] : []),
      ...text(T('Forma de pago'), d.paymentTerms), ...(x.kind === 'invoice' || x.accepted ? text(T('Cómo pagar'), b.payMethods) : []), ...text(T('Garantía'), d.warranty), ...text(T('Términos y condiciones'), d.terms),
      ...(d.look?.foot ? [{ text: d.look.foot, alignment: 'center', color: soft, italics: true, margin: [0, 22, 0, 0] }] : []),
      ...(x.kind === 'quote' && (b.signature || b.signer || x.accepted) ? [{ unbreakable: true, margin: [0, 26, 0, 0], columnGap: 30, columns: [sign(b.signature, b.signer || b.name, b.name), x.accepted ? sign(x.accepted.signature, x.accepted.name, `${x.accepted.manual ? T('Aceptación registrada manualmente') : T('Aceptada electrónicamente')} · ${new Date(x.accepted.at).toLocaleString(L)}`) : sign(null, T('Firma del cliente'), '')] }] : []),
      ...(x.accepted ? [{ text: `SHA-256 ${x.accepted.sha256}`, fontSize: 7, color: soft, margin: [0, 8, 0, 0] }] : []),
    ],
  }
  function sign(img: string | null | undefined, a: string, c: string) { return { width: '*', stack: [img ? { image: img, fit: [180, 56] } : { text: ' ', fontSize: 40 }, { canvas: [{ type: 'line', x1: 0, y1: 2, x2: 220, y2: 2, lineWidth: 0.7, lineColor: soft }] }, { text: a, margin: [0, 4, 0, 0], bold: true }, small(c)] } }
}
const pairs = <X,>(a: X[]) => a.reduce<X[][]>((r, v, i) => (i % 2 ? r.at(-1)!.push(v) : r.push([v]), r), [])
/** Precio unitario: conserva hasta 4 decimales si el usuario los escribió ($0.0850 por pie). */
export function unit(price: string, cur: string, lang: string) {
  const f = (price.split('.')[1] ?? '').replace(/0+$/, '').length, base = fmtMoney(0, cur, lang), dp = (/0([.,])(0+)/.exec(base)?.[2] ?? '').length
  if (f <= dp) return fmtMoney(BigInt(Math.round(Number(price) * 10 ** dp)), cur, lang)
  return new Intl.NumberFormat(lang === 'es' && cur === 'USD' ? 'es-US' : lang, { style: 'currency', currency: cur, currencyDisplay: 'narrowSymbol', minimumFractionDigits: dp, maximumFractionDigits: 6 }).format(price as any)
}
export interface TableDoc { title: string; brand: Brand; lang: string; meta: [string, string][]; head: string[]; rows: string[][]; foot?: [string, string][] }
/** Recibos y estados de cuenta */
export const buildTable = (x: TableDoc): any => ({
  pageSize: 'LETTER', pageMargins: [44, 44, 44, 54], defaultStyle: { font: 'Roboto', fontSize: 10, color: '#13201B' }, info: { title: x.title, author: x.brand.name },
  footer: (p: number, n: number) => ({ margin: [44, 14, 44, 0], columns: [{ text: x.brand.badge ? t(x.lang, 'Creado con QuotePro') : x.brand.name, fontSize: 9, color: '#5A6762' }, { text: t(x.lang, 'Página {p} de {n}', { p, n }), alignment: 'right', fontSize: 9, color: '#5A6762' }] }),
  content: [{ columns: [{ stack: [...(x.brand.logo ? [{ image: x.brand.logo, fit: [120, 52], margin: [0, 0, 0, 6] }] : []), { text: x.brand.name, bold: true, fontSize: 14 }, ...[x.brand.address, x.brand.phone, x.brand.email, x.brand.taxId].filter(Boolean).map((s) => ({ text: s, fontSize: 9, color: '#5A6762' }))] }, { text: x.title, bold: true, fontSize: 18, alignment: 'right' }] },
    { margin: [0, 20, 0, 16], table: { widths: ['auto', '*'], body: x.meta.map(([a, b]) => [{ text: a, color: '#5A6762' }, b]) }, layout: 'noBorders' },
    ...(x.rows.length ? [{ table: { headerRows: 1, widths: x.head.map((_, i) => (i === 1 ? '*' : 'auto')), body: [x.head.map((s) => ({ text: s, bold: true, fontSize: 9 })), ...x.rows.map((r) => r.map((c, i) => ({ text: c, alignment: i === r.length - 1 ? 'right' : 'left' })))] }, layout: 'lightHorizontalLines' }] : []),
    ...(x.foot ? [{ margin: [0, 14, 0, 0], columns: [{ text: '', width: '*' }, { width: 'auto', table: { body: x.foot.map(([a, b]) => [{ text: a, color: '#5A6762' }, { text: b, bold: true, alignment: 'right' }]) }, layout: 'noBorders' }] }] : [])],
})
async function engine() {
  const [{ default: pm }, { default: vfs }] = await Promise.all([import('pdfmake/build/pdfmake.js') as any, import('pdfmake/build/vfs_fonts.js') as any])
  if (pm.addVirtualFileSystem) pm.addVirtualFileSystem(vfs); else pm.vfs = vfs
  pm.setUrlAccessPolicy?.(() => false) // el documento nunca descarga recursos externos
  return pm
}
export const pdfBlob = async (def: any): Promise<Blob> => (await engine()).createPdf(def).getBlob()
export async function save(blob: Blob, name: string) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60_000) }
export const fileName = (x: { kind: string; number: string; doc: { lang: string } }) => `${x.kind === 'quote' ? t(x.doc.lang, 'Cotización') : t(x.doc.lang, 'Factura')}-${x.number}.pdf`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.-]/g, '_')
export const downloadPdf = async (x: PdfInput) => save(await pdfBlob(buildPdf(x)), fileName(x))
