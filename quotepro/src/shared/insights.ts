/**
 * Mejora continua: convierte métricas agregadas en recomendaciones priorizadas.
 * tipo: observation (dato), hypothesis (posible causa por validar), result (cambio medido entre períodos).
 * Solo informa: nunca cambia código, precios ni infraestructura. Con muestras pequeñas lo dice.
 */
export interface Insight { type: 'observation' | 'hypothesis' | 'result'; priority: 1 | 2 | 3; title: string; detail: string; action?: string; sample: number }
const MIN = 20
export function insights(d: any): Insight[] {
  const out: Insight[] = [], f = d.funnel, pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0)
  const ev = (k: string, prev = false) => (prev ? d.prevEvents : d.events).find((x: any) => x.event === k) ?? { n: 0, total: 0 }
  const steps: [string, string, string][] = [['signup', 'onboarded', 'Completar la configuración inicial'], ['onboarded', 'quoted', 'Crear la primera cotización'], ['quoted', 'sent', 'Enviar la primera cotización'], ['sent', 'won', 'Conseguir la primera aceptación'], ['won', 'paid', 'Pasar a un plan de pago']]
  const drops = steps.filter(([a]) => f[a] > 0).map(([a, b, name]) => ({ name, from: f[a], to: f[b], rate: pct(f[b], f[a]) })).sort((x, y) => x.rate - y.rate)
  if (drops[0]) out.push({ type: 'observation', priority: f.signup >= MIN ? 1 : 3, title: `Mayor abandono: ${drops[0].name}`, detail: `${drops[0].to} de ${drops[0].from} empresas completan este paso (${drops[0].rate} %).`, sample: drops[0].from })
  if (drops[0] && drops[0].from >= MIN && drops[0].rate < 60) out.push({ type: 'hypothesis', priority: 1, title: 'El paso con mayor abandono puede ser confuso o pedir demasiado', detail: 'Es una hipótesis: el dato muestra dónde se van, no por qué.', action: 'Habla con cinco empresas que se detuvieron ahí y prueba una versión más corta del paso.', sample: drops[0].from })
  const visits = ev('register_view').n, regs = ev('register_done').n
  if (visits) out.push({ type: 'observation', priority: visits >= 50 && regs / visits < 0.2 ? 1 : 3, title: 'Conversión del formulario de registro', detail: `${regs} registros de ${visits} aperturas en 30 días (${pct(regs, visits)} %).`, sample: visits })
  const t = ev('quote_edit_time')
  if (t.n) { const s = Math.round(t.total / t.n); out.push({ type: 'observation', priority: s > 300 && t.n >= MIN ? 2 : 3, title: 'Tiempo medio de edición por cotización', detail: `${Math.floor(s / 60)} min ${s % 60} s antes del primer envío.`, sample: t.n }) }
  for (const [k, name] of [['register_done', 'Registros'], ['quote_sent', 'Cotizaciones enviadas'], ['quote_accepted', 'Cotizaciones aceptadas']]) {
    const a = ev(k).n, b = ev(k, true).n
    if (b >= MIN) out.push({ type: 'result', priority: a < b * 0.8 ? 1 : 3, title: `${name}: ${a >= b ? '+' : ''}${pct(a - b, b)} % frente a los 30 días anteriores`, detail: `${a} ahora, ${b} antes. Es un cambio medido, no prueba su causa.`, sample: a + b })
  }
  const feats = d.events.filter((x: any) => x.event.startsWith('use_'))
  if (feats.length >= 2) { const lo = feats.at(-1); out.push({ type: 'observation', priority: 3, title: `Más usada: ${feats[0].event.slice(4)}. Menos usada: ${lo.event.slice(4)}`, detail: `${feats[0].n} y ${lo.n} usos en 30 días.`, sample: feats.reduce((s: number, x: any) => s + x.n, 0) }) }
  if (d.errors[0]) { const top = [...d.errors].sort((a: any, b: any) => b.n - a.n)[0]; out.push({ type: 'observation', priority: top.n >= 5 ? 1 : 2, title: `Error recurrente (${top.n} veces)`, detail: top.message, action: 'Reprodúcelo, corrígelo y márcalo como resuelto; se reabre solo si vuelve.', sample: top.n }) }
  if (d.cancellations[0]) out.push({ type: 'observation', priority: 2, title: `Motivo de cancelación más citado: ${d.cancellations[0].reason ?? 'sin motivo'}`, detail: `${d.cancellations[0].n} casos registrados.`, sample: d.cancellations.reduce((s: number, x: any) => s + x.n, 0) })
  const open = d.support.reduce((s: number, x: any) => s + x.n, 0)
  if (open) out.push({ type: 'observation', priority: 1, title: `${open} solicitudes de soporte abiertas`, detail: d.support.map((x: any) => `${x.kind}: ${x.n}`).join(', '), action: 'Respóndelas: son la fuente más directa de mejoras.', sample: open })
  return out.sort((a, b) => a.priority - b.priority)
}
