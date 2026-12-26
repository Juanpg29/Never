/** Escenarios financieros → docs/SIMULACION.md. Cambia los supuestos y ejecuta: node scripts/finance.ts */
import { writeFileSync } from 'node:fs'
const A = {
  mix: { Professional: 0.75, Business: 0.2, Enterprise: 0.05 }, price: { Professional: 19.99, Business: 39.99, Enterprise: 79.99 },
  yearly: 0.2, yearlyFactor: 10 / 12, // el plan anual cuesta 10 meses
  store: 0.2, storeFee: 0.15, // parte vendida en App Store / Google Play y su comisión
  stripePct: 0.029 + 0.007, stripeFix: 0.3, // tarjeta nacional EE. UU. + Stripe Billing
  churn: 0.05, conv: 0.04, refund: 0.02, taxOnProfit: 0.25,
  ticketsPerPaid: 0.15, minutesPerTicket: 15, supportHour: 15, ownerSupportHours: 20, // hasta 20 h las atiende el dueño
}
const f = (n: number, d = 0) => (n < 0 ? '−' : '') + '$' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })
const N = (n: number) => Math.round(n).toLocaleString('en-US')
const list = Object.entries(A.mix).reduce((s, [k, w]) => s + w * A.price[k as 'Business'], 0)
const arpu = list * (1 - A.yearly + A.yearly * A.yearlyFactor)
function month(mrr: number, churn = A.churn) {
  const subs = mrr / arpu, accounts = subs / A.conv
  const charges = subs * (1 - A.store) * (1 - A.yearly + A.yearly / 12)
  const card = mrr * (1 - A.store) * A.stripePct + charges * A.stripeFix
  const store = mrr * A.store * A.storeFee, refund = mrr * A.refund
  // Infraestructura: gratis mientras quepa; después Workers Paid y correo
  const infra = (accounts < 1500 ? 0 : 5 + Math.max(0, accounts / 1000 - 5) * 0.75) + (accounts < 1000 ? 0 : 20 * Math.ceil(accounts / 12000))
  const fixed = 99 / 12 + 1 + (mrr >= 10000 ? 150 : mrr >= 5000 ? 50 : 0) // Apple, dominio, contabilidad
  const hours = (subs * A.ticketsPerPaid * A.minutesPerTicket) / 60, support = Math.max(0, hours - A.ownerSupportHours) * A.supportHour
  const costs = card + store + refund + infra + fixed + support, before = mrr - costs, tax = Math.max(0, before) * A.taxOnProfit
  return { subs, accounts, card, store, refund, infra, fixed, hours, support, costs, before, tax, net: before - tax, replace: subs * churn, signups: (subs * churn) / A.conv }
}
const goals = [1000, 5000, 10000, 25000, 50000], R = goals.map((g) => month(g))
const row = (l: string, k: (r: ReturnType<typeof month>) => string) => `| ${l} | ${R.map(k).join(' | ')} |`
const ltv = (c: number) => (arpu * 0.85) / c
const pct = (n: number) => `${Math.round(n * 100)} %`
const out = `# Simulación financiera

> Generado por \`node scripts/finance.ts\`. Son escenarios con supuestos editables, **no pronósticos ni promesas de ingreso**. Hoy QuotePro tiene cero clientes.

## Supuestos

| Supuesto | Valor | Por qué |
| --- | --- | --- |
| Mezcla de planes | 75 % Professional, 20 % Business, 5 % Enterprise | Hipótesis; se corrige con las primeras 50 ventas |
| Pago anual | ${pct(A.yearly)} de clientes, al precio de 10 meses | Hipótesis |
| Ingreso medio por cliente | ${f(arpu, 2)} al mes | Resultado de lo anterior |
| Ventas dentro de las apps | ${pct(A.store)}, con ${pct(A.storeFee)} de comisión | Apple cobra 15 % en su programa para pequeñas empresas; Google varía por región |
| Tarjeta en la web | 3.6 % + $0.30 | 2.9 % + $0.30 más 0.7 % de Stripe Billing. Confírmalo en tu cuenta de Stripe |
| Cancelación mensual | ${pct(A.churn)} | Las referencias públicas para pymes van de 3 % a 7 % |
| Paso de gratis a pago | ${pct(A.conv)} | De 3 % a 5 % se considera bueno en modelos gratuitos de autoservicio |
| Reembolsos y contracargos | ${pct(A.refund)} | Hipótesis prudente |
| Impuesto sobre la ganancia | ${pct(A.taxOnProfit)} | Solo para reservar dinero. La tasa real depende de tu país y de la forma de la empresa |
| Soporte | ${pct(A.ticketsPerPaid)} de los clientes escribe cada mes, ${A.minutesPerTicket} min por caso | Las primeras ${A.ownerSupportHours} horas las cubres tú; después, $${A.supportHour} por hora |

## Resultado mensual

| Ingreso mensual | ${goals.map((g) => f(g)).join(' | ')} |
| --- | ${goals.map(() => '---:').join(' | ')} |
${row('Suscriptores de pago', (r) => N(r.subs))}
${row('Cuentas totales necesarias', (r) => N(r.accounts))}
${row('Cobro con tarjeta', (r) => f(r.card))}
${row('Comisión de tiendas', (r) => f(r.store))}
${row('Reembolsos', (r) => f(r.refund))}
${row('Servidores y correo', (r) => f(r.infra))}
${row('Apple, dominio, contabilidad', (r) => f(r.fixed))}
${row('Horas de soporte', (r) => N(r.hours))}
${row('Costo de soporte contratado', (r) => f(r.support))}
${row('**Costos totales**', (r) => f(r.costs))}
${row('Ganancia antes de impuestos', (r) => f(r.before))}
${row('Reserva para impuestos', (r) => f(r.tax))}
${row('**Queda después de impuestos**', (r) => `**${f(r.net)}**`)}
${row('Bajas que hay que reponer al mes', (r) => N(r.replace))}
${row('Registros nuevos solo para no bajar', (r) => N(r.signups))}

No incluye publicidad ni tu sueldo.

## Qué pasa si cambia la cancelación

Con ${pct(A.churn)} de cancelación, sostener $50,000 exige reponer ${N(R[4].replace)} clientes cada mes. Retener importa más que vender.

| Cancelación mensual | Valor de un cliente (85 % de margen) | Gasto máximo sano por cliente nuevo (un tercio) | Registros al mes para sostener $10,000 |
| ---: | ---: | ---: | ---: |
${[0.03, 0.05, 0.07, 0.1].map((c) => `| ${pct(c)} | ${f(ltv(c))} | ${f(ltv(c) / 3)} | ${N(month(10000, c).signups)} |`).join('\n')}

Con estos precios, la publicidad pagada solo tiene sentido si traer un cliente cuesta menos que la tercera columna. Por eso el plan comercial empieza por canales sin costo.

## Cuándo pasar a infraestructura de pago

No por ingresos, sino por señales. Pasa a Workers Paid (mínimo $5 al mes) cuando ocurra cualquiera:

1. Cloudflare muestra más de 60,000 solicitudes en un día (el límite gratis es 100,000).
2. La base supera 350 MB (el límite gratis es 500 MB por base).
3. Aparecen errores de límite de CPU en los registros.
4. Tienes 20 clientes de pago. A esa altura una interrupción cuesta más que $5.

Correo: el plan gratis de Resend permite 100 envíos al día; pasa al de $20 cuando llegues a 70 diarios.
`
writeFileSync(new URL('../docs/SIMULACION.md', import.meta.url), out)
console.log(out.slice(out.indexOf('## Resultado')))
