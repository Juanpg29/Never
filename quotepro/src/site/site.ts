import './site.css'
import { fmtMoney, dec, SCALE, divRound, minorToDec, ratioPct, fmtPct } from '../shared/money.ts'
import { computeTotals, emptyDoc, emptyItem, breakEven, type QuoteDoc } from '../shared/quote.ts'

const $ = <T extends HTMLElement>(s: string, p: ParentNode = document) => p.querySelector<T>(s)!
const el = (h: string) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstElementChild as HTMLElement }
const post = (p: string, b: object) => fetch(p, { method: 'POST', headers: { 'content-type': 'application/json', 'x-qp': '1' }, body: JSON.stringify(b) })

/* Demostración de la portada: usa el mismo motor que la aplicación */
const demo = document.querySelector<HTMLElement>('[data-demo]')
if (demo) {
  const es = demo.dataset.demo === 'es', L = (a: string, b: string) => (es ? a : b)
  const doc: QuoteDoc = emptyDoc({ taxes: [{ name: 't', rate: '8' }], packages: [{ id: 'b', name: '' }, { id: 'm', name: '', recommended: true }, { id: 'p', name: '' }], items: [
    emptyItem({ id: 'prep', name: L('Preparación de paredes', 'Wall preparation'), desc: '45 m²', qty: '45', price: '4' }), emptyItem({ id: '1', name: L('Una mano de pintura', 'One coat of paint'), desc: '45 m²', qty: '45', price: '7.5', pkgs: ['b'] }),
    emptyItem({ id: '2', name: L('Dos manos, pintura lavable', 'Two coats, washable paint'), desc: '45 m²', qty: '45', price: '12', pkgs: ['m', 'p'] }), emptyItem({ id: '3', name: L('Molduras y puertas', 'Trim and doors'), qty: '1', price: '260', pkgs: ['p'] }), emptyItem({ id: 'opt', name: '', qty: '20', price: '9', optional: true }),
  ] })
  const f = (n: bigint) => fmtMoney(n, 'USD', es ? 'es' : 'en')
  const draw = () => {
    const pkg = $<HTMLInputElement>('input[name=pk]:checked', demo).value, opt = $<HTMLInputElement>('[data-opt]', demo).checked, r = computeTotals(doc, { pkg, options: opt ? ['opt'] : [] })
    $('[data-rows]', demo).replaceChildren(...r.lines.filter((l) => l.included && l.item.id !== 'opt').map((l) => { const d = el('<div><span></span><b style="font-weight:500"></b></div>'); d.firstElementChild!.textContent = l.item.name; if (l.item.desc) { const s = document.createElement('small'); s.textContent = l.item.desc; d.firstElementChild!.append(s) } d.lastElementChild!.textContent = f(l.net); return d }))
    $('[data-optp]', demo).textContent = f(r.lines.at(-1)!.net); $('[data-sub]', demo).textContent = f(r.subtotal); $('[data-tax]', demo).textContent = f(r.tax); $('[data-tot]', demo).textContent = f(r.total)
  }
  demo.addEventListener('change', draw); draw()
  const ok = $<HTMLButtonElement>('[data-ok]', demo); ok.onclick = () => { ok.textContent = ok.dataset.done!; ok.disabled = true; const p = $('.pill', demo); p.textContent = L('Aceptada', 'Accepted'); p.classList.add('ok') }
}

const cf = document.querySelector<HTMLFormElement>('[data-contact]')
cf?.addEventListener('submit', async (e) => { e.preventDefault(); const r = await post('/api/contact', Object.fromEntries(new FormData(cf))).catch(() => null); if (r?.ok) location.href = cf.dataset.ok!; else $('.err', cf).hidden = false })

/* Herramientas */
const box = document.querySelector<HTMLElement>('[data-tool]')
if (box) {
  const es = box.dataset.lang === 'es', L = (a: string, b: string) => (es ? a : b), id = box.dataset.tool!, lang = es ? 'es' : 'en'
  let used = false; const mark = () => { if (!used) { used = true; post('/api/ev', { event: 'use_tool' }).catch(() => {}) } }
  const money = (v: bigint) => fmtMoney(divRound(v * 100n, SCALE), 'USD', lang), pct = (n: number | null) => fmtPct(n, lang), H = 100n * SCALE
  type F = [string, string, string][]; type Out = [string, string, boolean?][]
  const calc: Record<string, { f: F; run: (v: Record<string, bigint>) => Out | null }> = {
    margin: { f: [['c', L('Costo', 'Cost'), '70'], ['p', L('Precio de venta', 'Selling price'), '100'], ['g', L('Margen que quieres (%)', 'Target margin (%)'), '35']], run: ({ c, p, g }) => [[L('Tu margen', 'Your margin'), pct(ratioPct(p - c, p)), true], ['Markup', pct(ratioPct(p - c, c))], [L('Ganancia', 'Profit'), money(p - c)], [L('Precio para tu margen', 'Price for your target'), g < H ? money(divRound(c * H, H - g)) : '—']] },
    markup: { f: [['c', L('Costo', 'Cost'), '70'], ['m', 'Markup (%)', '50']], run: ({ c, m }) => { const p = c + divRound(c * m, H); return [[L('Precio de venta', 'Selling price'), money(p), true], [L('Ganancia', 'Profit'), money(p - c)], [L('Margen equivalente', 'Equivalent margin'), pct(ratioPct(p - c, p))]] } },
    discount: { f: [['p', L('Precio', 'Price'), '1000'], ['c', L('Costo', 'Cost'), '700'], ['d', L('Descuento (%)', 'Discount (%)'), '10']], run: ({ p, c, d }) => { const n = p - divRound(p * d, H), a = p - c, b = n - c; return [[L('Precio con descuento', 'Discounted price'), money(n), true], [L('Margen antes', 'Margin before'), pct(ratioPct(a, p))], [L('Margen después', 'Margin after'), pct(ratioPct(b, n))], [L('Ventas extra para ganar lo mismo', 'Extra sales to earn the same'), b > 0n ? pct(ratioPct(a - b, b)) : L('Imposible: vendes a pérdida', 'Impossible: you sell at a loss')]] } },
    labor: { f: [['w', L('Salario por hora', 'Hourly wage'), '18'], ['b', L('Cargas y beneficios (%)', 'Burden and benefits (%)'), '25'], ['u', L('Horas facturables (%)', 'Billable hours (%)'), '75'], ['h', L('Horas del trabajo', 'Hours on the job'), '16'], ['g', L('Margen que quieres (%)', 'Target margin (%)'), '30']], run: ({ w, b, u, h, g }) => { if (u <= 0n) return null; const c = divRound(w * (H + b), u); const j = divRound(c * h, SCALE); return [[L('Costo real por hora', 'True cost per hour'), money(c), true], [L('Costo de este trabajo', 'Cost of this job'), money(j)], [L('Tarifa sugerida por hora', 'Suggested hourly rate'), g < H ? money(divRound(c * H, H - g)) : '—']] } },
    materials: { f: [['a', L('Área total', 'Total area'), '120'], ['r', L('Rendimiento por unidad', 'Coverage per unit'), '35'], ['k', L('Capas o manos', 'Coats or layers'), '2'], ['w', L('Desperdicio (%)', 'Waste (%)'), '10'], ['p', L('Precio por unidad', 'Price per unit'), '38']], run: ({ a, r, k, w, p }) => { if (r <= 0n) return null; const n = a * k * (H + w), d = r * SCALE * H, un = (n + d - 1n) / d; return [[L('Unidades a comprar', 'Units to buy'), String(un), true], [L('Costo de materiales', 'Material cost'), money(un * p)]] } },
    tax: { f: [['a', L('Importe', 'Amount'), '100'], ['r', L('Tasa (%)', 'Rate (%)'), '11.5']], run: ({ a, r }) => { const t = divRound(a * r, H), b = divRound(a * H, H + r); return [[L('Importe más impuesto', 'Amount plus tax'), money(a + t), true], [L('Impuesto a añadir', 'Tax to add'), money(t)], [L('Si el importe ya lo incluye, base', 'If tax is included, base'), money(b)], [L('Si ya lo incluye, impuesto', 'If tax is included, tax'), money(a - b)]] } },
    breakeven: { f: [['f', L('Costos fijos al mes', 'Monthly fixed costs'), '4000'], ['p', L('Precio medio por trabajo', 'Average price per job'), '500'], ['v', L('Costo variable por trabajo', 'Variable cost per job'), '220']], run: ({ f, p, v }) => { const x = breakEven(minorToDec(f, 6), minorToDec(p, 6), minorToDec(v, 6)); return x ? [[L('Trabajos al mes', 'Jobs per month'), String(x.units), true], [L('Ventas necesarias', 'Sales needed'), fmtMoney(x.revenue, 'USD', lang)], [L('Aporte de cada trabajo', 'Contribution per job'), pct(x.contributionPct)]] : null } },
  }
  if (calc[id]) {
    const { f, run } = calc[id]; box.innerHTML = `<div class="fields">${f.map(([k, t, v]) => `<label>${t}<input inputmode="decimal" name="${k}" value="${v}" autocomplete="off"></label>`).join('')}</div><div class="out" role="status" aria-live="polite"></div>`
    const draw = () => { const v: Record<string, bigint> = {}; box.querySelectorAll('input').forEach((i) => { v[i.name] = dec(i.value.replace(/[$\s%]/g, '').replace(',', '.')) }); const o = run(v); $('.out', box).replaceChildren(...(o ?? [[L('Revisa los valores', 'Check the values'), '—'] as Out[number]]).map(([a, b, m]) => { const d = el(`<div${m ? ' class="m"' : ''}><span></span><span></span></div>`); d.firstElementChild!.textContent = a; d.lastElementChild!.textContent = b; return d })) }
    box.addEventListener('input', () => { mark(); draw() }); draw()
  } else {
    const inv = id === 'invoice', field = (n: string, t: string, a = '') => `<label>${t}<input name="${n}" ${a}></label>`
    box.innerHTML = `<div class="fields">${field('from', L('Tu negocio', 'Your business'), 'autocomplete="organization"')}${field('to', L('Cliente', 'Client'))}${field('num', L('Número', 'Number'), `value="${inv ? 'F-0001' : 'Q-0001'}"`)}${field('title', L('Proyecto', 'Project'))}</div><div class="items" role="group" aria-label="${L('Partidas', 'Items')}"></div><button type="button" class="btn ghost" data-add>${L('Añadir partida', 'Add item')}</button><div class="fields" style="margin-top:20px">${field('tax', L('Impuesto (%)', 'Tax (%)'), 'value="0" inputmode="decimal"')}<label>${L('Moneda', 'Currency')}<select name="cur">${['USD', 'EUR', 'MXN', 'COP', 'GBP', 'PEN', 'CLP', 'ARS', 'DOP'].map((c) => `<option>${c}`).join('')}</select></label></div><div class="out" aria-live="polite"><div class="m"><span>Total</span><span data-t></span></div></div><div class="toolrow"><button type="button" class="btn big" data-pdf>${L('Descargar PDF', 'Download PDF')}</button><a class="btn big ghost" href="/app/register?lang=${lang}">${L('Enviarla por enlace', 'Send it as a link')}</a></div>`
    const items = $('.items', box), add = () => { const n = items.children.length + 1; items.append(el(`<div class="it"><input aria-label="${L('Descripción', 'Description')} ${n}" placeholder="${L('Descripción', 'Description')}" data-n><input aria-label="${L('Cantidad', 'Quantity')} ${n}" value="1" inputmode="decimal" data-q><input aria-label="${L('Precio', 'Price')} ${n}" placeholder="0.00" inputmode="decimal" data-p><button type="button" aria-label="${L('Quitar partida', 'Remove item')} ${n}">×</button></div>`)) }
    add(); add()
    const val = (n: string) => ($<HTMLInputElement>(`[name=${n}]`, box)).value.trim(), num = (s: string) => s.replace(/[^\d.,-]/g, '').replace(',', '.')
    const doc = (): QuoteDoc => emptyDoc({ title: val('title'), currency: val('cur'), lang, template: 'minimal', taxes: dec(num(val('tax'))) > 0n ? [{ name: L('Impuesto', 'Tax'), rate: num(val('tax')) }] : [], items: [...items.children].map((r) => emptyItem({ name: $<HTMLInputElement>('[data-n]', r).value, qty: num($<HTMLInputElement>('[data-q]', r).value), price: num($<HTMLInputElement>('[data-p]', r).value) })).filter((i) => i.name || i.price) })
    const draw = () => { const d = doc(); $('[data-t]', box).textContent = fmtMoney(computeTotals(d).total, d.currency, lang) }
    box.addEventListener('input', () => { mark(); draw() }); $('[data-add]', box).onclick = add; items.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('button'); if (b) { b.parentElement!.remove(); draw() } }); draw()
    $('[data-pdf]', box).onclick = async () => { const { downloadPdf } = await import('../shared/pdf.ts'); await downloadPdf({ kind: inv ? 'invoice' : 'quote', number: val('num') || '1', doc: doc(), brand: { name: val('from') || 'QuotePro', color: '#0E7C5A', badge: true }, client: val('to') ? { name: val('to') } : null }) }
  }
}
