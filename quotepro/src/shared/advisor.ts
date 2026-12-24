import { fmtMoney, fmtPct, dec } from './money.ts'
import { computeProfit, computeTotals, type Choice, type QuoteDoc } from './quote.ts'
import { t } from './i18n.ts'

/** Asistente de rentabilidad: reglas explicables, sin IA externa. Nunca modifica precios. */
export interface Advice { id: string; level: 'critical' | 'warning' | 'info' | 'good'; title: string; why: string; data: [string, string][] }
export interface ClientHistory { decided: number; accepted: number; orgDecided?: number; orgAccepted?: number }

export function advise(d: QuoteDoc, choice: Choice | undefined, lang: string, hist?: ClientHistory): Advice[] {
  const T = (k: string, v?: Record<string, string | number>) => t(lang, k, v)
  const tot = computeTotals(d, choice), p = computeProfit(d, choice, tot)
  const m = (x: bigint) => fmtMoney(x, d.currency, lang), out: Advice[] = []
  if (tot.netSales <= 0n) return out
  const hasCost = p.direct > 0n
  const target = Number(d.targetPct || 0)
  if (hasCost && p.net < 0n) out.push({
    id: 'loss', level: 'critical', title: T('Esta cotización perdería dinero'),
    why: T('Los costos superan la venta neta. El precio mínimo para no perder es {min}.', { min: p.minPrice == null ? '—' : m(p.minPrice) }),
    data: [[T('Venta neta'), m(tot.netSales)], [T('Costo total'), m(p.totalCost)], [T('Resultado'), m(p.net)]],
  })
  else if (hasCost && target > 0 && p.netMargin != null && p.netMargin < target) out.push({
    id: 'target', level: 'warning', title: T('El margen está por debajo de tu objetivo'),
    why: T('Para llegar a {t} necesitas una venta neta de {p}.', { t: fmtPct(target, lang), p: p.targetPrice == null ? '—' : m(p.targetPrice) }),
    data: [[T('Margen neto estimado'), fmtPct(p.netMargin, lang)], [T('Margen objetivo'), fmtPct(target, lang)]],
  })
  // ¿el descuento es la causa de la pérdida?
  if (hasCost && p.net < 0n && tot.discount > 0n && p.net + tot.discount > 0n) out.push({
    id: 'discount', level: 'critical', title: T('El descuento supera el límite rentable'),
    why: T('Sin el descuento, esta cotización sí tendría ganancia. Redúcelo {x} o más.', { x: m(-(p.maxDiscount ?? 0n)) }),
    data: [[T('Descuento actual'), m(tot.discount)], [T('Descuento máximo'), m(tot.discount + (p.maxDiscount ?? 0n))]],
  })
  if (p.missingCost.length) out.push({
    id: 'missing', level: hasCost ? 'warning' : 'info', title: T('Hay partidas sin costo registrado'),
    why: T('La ganancia mostrada es más alta de lo real si estas partidas te cuestan algo: {list}', { list: p.missingCost.slice(0, 4).join(', ') + (p.missingCost.length > 4 ? '…' : '') }),
    data: [[T('Partidas sin costo'), String(p.missingCost.length)]],
  })
  if (hasCost && !d.expenses.length && !(dec(d.overheadPct) > 0n)) out.push({
    id: 'overhead', level: 'info', title: T('No has incluido gastos indirectos'),
    why: T('Transporte, herramientas, seguros o alquiler no aparecen en esta cotización.'), data: [[T('Costos directos'), m(p.direct)]],
  })
  for (const l of tot.lines) {
    if (!l.included || l.net <= 0n || l.cost <= 0n) continue
    if (l.cost >= l.net) out.push({
      id: 'item-' + l.item.id, level: 'warning', title: T('«{n}» se vende al costo o por debajo', { n: l.item.name }),
      why: T('Revisa su precio o su costo.'), data: [[T('Precio'), m(l.net)], [T('Costo'), m(l.cost)]],
    })
  }
  if (hist && hist.decided >= 4) {
    const rate = (hist.accepted / hist.decided) * 100
    if (rate < 25) out.push({
      id: 'client', level: 'info', title: T('Este cliente acepta pocas cotizaciones'),
      why: T('Ha aceptado {a} de {n}. Conviene confirmar su presupuesto antes de invertir más tiempo.', { a: hist.accepted, n: hist.decided }),
      data: [[T('Tasa de aceptación'), fmtPct(rate, lang)]],
    })
  }
  if (hasCost && !out.some((a) => a.level !== 'info')) out.unshift({
    id: 'ok', level: 'good', title: T('Esta cotización es rentable'), why: T('Puedes descontar hasta {x} más sin perder dinero.', { x: m(p.maxDiscount ?? 0n) }),
    data: [[T('Ganancia neta estimada'), m(p.net)], [T('Margen neto estimado'), fmtPct(p.netMargin, lang)]],
  })
  return out
}
