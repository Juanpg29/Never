import { Hono } from 'hono'
import { all, audit, auth, body, C, can, Env, Fail, getPlans, hex, hmac, now, one, org, q, run, S, same, track, uid, Vars } from './core.ts'
import { appleOn, googleOn } from './stores.ts'
import { testKey, vault } from './vault.ts'

/** Suscripciones de QuotePro (lo que pagan las empresas a QuotePro). No se mezclan con los pagos que cobran las empresas. */
const r = new Hono<{ Bindings: Env; Variables: Vars }>()
const inStore = (o: any) => o.plan !== 'free' && (o.plan_source === 'apple' || o.plan_source === 'google')
const form = (o: Record<string, any>, pre = ''): string[] => Object.entries(o).flatMap(([k, v]) => { const n = pre ? `${pre}[${k}]` : k; return v == null ? [] : typeof v === 'object' ? form(v, n) : [`${encodeURIComponent(n)}=${encodeURIComponent(String(v))}`] })
export async function stripe(c: { env: Env }, method: string, path: string, data?: object, idem?: string, use?: string): Promise<any> {
  const key = use ?? (await vault(c)).STRIPE_KEY
  if (!key) throw new Fail(503, 'payments_off')
  const res = await fetch(`${c.env.STRIPE_API ?? 'https://api.stripe.com'}/v1/${path}`, { method, headers: { authorization: `Bearer ${key}`, 'content-type': 'application/x-www-form-urlencoded', ...(idem ? { 'idempotency-key': idem } : {}) }, body: data ? form(data).join('&') : undefined })
  const j: any = await res.json()
  if (!res.ok) { console.error('stripe', path, res.status, j.error?.code); throw Object.assign(new Fail(502, 'stripe_error'), { stripe: j.error }) }
  return j
}
async function product(c: C, plan: { id: string; name: string }) {
  const id = `quotepro_${plan.id}`
  try { await stripe(c, 'POST', 'products', { id, name: `QuotePro ${plan.name}` }) } catch (e: any) { if (e.stripe?.code !== 'resource_already_exists') throw e }
  return id
}
const pick = async (c: C, b: any) => {
  const plan = (await getPlans(c)).find((p) => p.id === b.plan && p.active && p.price_month > 0)
  if (!plan) throw new Fail(400, 'invalid', { field: 'plan' })
  const cycle = b.cycle === 'year' && plan.price_year > 0 ? 'year' : 'month'
  return { plan, cycle, amount: cycle === 'year' ? plan.price_year : plan.price_month }
}
export const promo = async (c: C, code: any) => {
  if (!code) return null
  const p = await one(c, 'SELECT * FROM promos WHERE code=? AND active=1 AND (expires_at IS NULL OR expires_at>?) AND (max_uses IS NULL OR uses<max_uses)', String(code).toUpperCase().trim(), now())
  if (!p) throw new Fail(400, 'bad_promo')
  return p
}
r.get('/plans', async (c) => { const k = (await vault(c)).STRIPE_KEY; return c.json({ plans: (await getPlans(c)).filter((p) => p.active), payments: !!k && !testKey(k), payments_test: testKey(k), stores: { apple: appleOn(c.env), google: googleOn(c.env) } }) })
r.post('/promo', auth, async (c) => { const p = await promo(c, (await body(c)).code); return c.json({ code: p.code, percent: p.percent, months: p.months }) })
r.post('/checkout', auth, org, can('billing'), async (c) => {
  const b = await body(c), { plan, cycle, amount } = await pick(c, b), o = c.get('org'), base = new URL(c.req.url).origin
  // en modo de prueba solo compra el propietario: con una tarjeta de mentira cualquiera obtendría un plan gratis
  if (testKey((await vault(c)).STRIPE_KEY) && !c.get('user').is_admin) throw new Fail(503, 'payments_off')
  if (o.stripe_sub || inStore(o)) throw new Fail(409, 'has_subscription')
  const p = await promo(c, b.promo)
  let coupon: string | undefined
  if (p) { coupon = `qp_${p.code}_${p.percent}_${p.months}`.replace(/\W/g, '_'); try { await stripe(c, 'POST', 'coupons', { id: coupon, percent_off: p.percent, duration: 'repeating', duration_in_months: p.months }) } catch (e: any) { if (e.stripe?.code !== 'resource_already_exists') throw e } }
  let customer = o.stripe_customer
  if (!customer) { customer = (await stripe(c, 'POST', 'customers', { email: c.get('user').email, name: o.name, metadata: { org_id: o.id } }, `cust-${o.id}`)).id; await run(c, 'UPDATE orgs SET stripe_customer=? WHERE id=?', customer, o.id) }
  const meta = { org_id: o.id, plan: plan.id, cycle, promo: p?.code ?? '' }
  const s = await stripe(c, 'POST', 'checkout/sessions', { mode: 'subscription', customer, client_reference_id: o.id, line_items: { 0: { quantity: 1, price_data: { currency: 'usd', unit_amount: amount, recurring: { interval: cycle }, product: await product(c, plan) } } }, ...(coupon ? { discounts: { 0: { coupon } } } : {}), metadata: meta, subscription_data: { metadata: meta }, success_url: `${base}/app/settings/billing?ok=1`, cancel_url: `${base}/app/settings/billing` })
  await track(c, 'checkout_started').run(); return c.json({ url: s.url })
})
/** Cambio de plan de una suscripción activa, con prorrateo a cargo de Stripe. */
r.post('/change', auth, org, can('billing'), async (c) => {
  const o = c.get('org'), { plan, cycle, amount } = await pick(c, await body(c))
  if (!o.stripe_sub) throw new Fail(409, 'no_subscription')
  const sub = await stripe(c, 'GET', `subscriptions/${o.stripe_sub}`)
  const n = await stripe(c, 'POST', `subscriptions/${o.stripe_sub}`, { items: { 0: { id: sub.items.data[0].id, price_data: { currency: 'usd', unit_amount: amount, recurring: { interval: cycle }, product: await product(c, plan) } } }, metadata: { org_id: o.id, plan: plan.id, cycle }, cancel_at_period_end: false, payment_behavior: 'error_if_incomplete', proration_behavior: 'create_prorations' })
  await applySub(c, n, now()); await audit(c, 'plan_change', plan.id).run(); return c.json({ ok: true })
})
r.post('/portal', auth, org, can('billing'), async (c) => {
  const o = c.get('org'); if (!o.stripe_customer) throw new Fail(409, 'no_subscription')
  return c.json({ url: (await stripe(c, 'POST', 'billing_portal/sessions', { customer: o.stripe_customer, configuration: (await vault(c)).STRIPE_PORTAL, return_url: `${new URL(c.req.url).origin}/app/settings/billing` })).url })
})
/** Cancelación en un paso, efectiva al final del período pagado; registra el motivo si lo dan. */
r.post('/cancel', auth, org, can('billing'), async (c) => {
  const o = c.get('org'), b = await body(c)
  if (o.plan === 'free') throw new Fail(409, 'no_subscription')
  if (inStore(o)) throw new Fail(409, 'cancel_in_store') // solo la tienda puede detener el cobro
  if (o.stripe_sub) await stripe(c, 'POST', `subscriptions/${o.stripe_sub}`, { cancel_at_period_end: true })
  await c.env.DB.batch([q(c, 'UPDATE orgs SET cancel_at_end=1,plan_until=coalesce(plan_until,?),canceled_at=? WHERE id=?', now(), now(), o.id), q(c, 'INSERT INTO cancellations (org_id,plan,reason,comment,created_at) VALUES (?,?,?,?,?)', o.id, o.plan, S(b.reason, 60, 'reason'), S(b.comment, 1000, 'comment'), now()), audit(c, 'plan_cancel', o.plan)])
  return c.json({ ok: true })
})
r.post('/resume', auth, org, can('billing'), async (c) => {
  const o = c.get('org'); if (!o.stripe_sub || !o.cancel_at_end) throw new Fail(409, 'no_subscription')
  await stripe(c, 'POST', `subscriptions/${o.stripe_sub}`, { cancel_at_period_end: false })
  await run(c, 'UPDATE orgs SET cancel_at_end=0,canceled_at=NULL WHERE id=?', o.id); return c.json({ ok: true })
})
r.get('/history', auth, org, can('billing'), async (c) => c.json(await all(c, 'SELECT id,amount,currency,source,created_at FROM saas_payments WHERE org_id=? ORDER BY created_at DESC LIMIT 60', c.get('org').id)))

async function applySub(c: { env: Env }, sub: any, at: number) {
  const test = testKey((await vault(c)).STRIPE_KEY)
  const m = sub.metadata ?? {}, item = sub.items?.data?.[0], prod = typeof item?.price?.product === 'string' ? item.price.product : ''
  const plan = (await getPlans(c)).find((p) => `quotepro_${p.id}` === prod)?.id ?? m.plan
  if (!m.org_id || !plan) return
  const amount = Number(item?.price?.unit_amount ?? 0), year = item?.price?.recurring?.interval === 'year', end = (item?.current_period_end ?? sub.current_period_end) * 1000
  const live = ['active', 'trialing', 'past_due'].includes(sub.status), mrr = live && !test ? Math.round(year ? amount / 12 : amount) : 0
  // `stripe_event_at` descarta eventos que llegan desordenados
  await run(c, `UPDATE orgs SET plan=?1,plan_status=?2,plan_source='stripe',plan_until=?3,billing_cycle=?4,mrr=?5,cancel_at_end=?6,stripe_sub=?7,stripe_customer=?8,stripe_event_at=?9,canceled_at=CASE WHEN ?10=0 THEN coalesce(canceled_at,?9) WHEN ?6=0 THEN NULL ELSE canceled_at END WHERE id=?11 AND stripe_event_at<=?9`,
    live ? plan : 'free', live ? sub.status : 'canceled', live && end ? end : null, year ? 'year' : 'month', mrr, !!sub.cancel_at_period_end && live, live ? sub.id : null, sub.customer, at, live ? 1 : 0, m.org_id)
}
/** Crédito de referidos: solo sobre dinero ya cobrado y nunca superior al porcentaje configurado de ese cobro. */
export async function referralCredit(c: { env: Env }, orgId: string, paymentId: string, net: number) {
  const o = await one(c, 'SELECT o.referred_by, r.stripe_customer FROM orgs o LEFT JOIN orgs r ON r.id=o.referred_by WHERE o.id=?', orgId), cfg = JSON.parse((await one(c, "SELECT value FROM config WHERE key='referral'"))?.value ?? '{}')
  if (!o?.referred_by || !cfg.enabled || net <= 0) return
  const n = await one(c, 'SELECT count(*) n FROM credits WHERE from_org=?', orgId)
  if (n.n >= (cfg.max_payments ?? 0)) return
  const amount = Math.floor((net * Math.min(Math.max(cfg.percent ?? 0, 0), 50)) / 100)
  if (amount <= 0) return
  const id = uid(), ins = await run(c, 'INSERT OR IGNORE INTO credits (id,org_id,from_org,payment_id,amount,created_at) VALUES (?,?,?,?,?,?)', id, o.referred_by, orgId, paymentId, amount, now())
  if (ins.meta.changes && o.stripe_customer && (await vault(c)).STRIPE_KEY) { await stripe(c, 'POST', `customers/${o.stripe_customer}/balance_transactions`, { amount: -amount, currency: 'usd', description: 'QuotePro referral' }, `ref-${paymentId}`); await run(c, 'UPDATE credits SET applied=1 WHERE id=?', id) }
}
export async function webhook(c: C) {
  const { STRIPE_WEBHOOK_SECRET: sec, STRIPE_KEY: k } = await vault(c), test = testKey(k); if (!sec) throw new Fail(503, 'payments_off')
  const raw = await c.req.text(), h = Object.groupBy((c.req.header('stripe-signature') ?? '').split(',').map((x) => x.split('=') as [string, string]), (x) => x[0]), ts = h.t?.[0]?.[1] ?? ''
  const want = hex(await hmac(sec, `${ts}.${raw}`))
  if (!ts || Math.abs(now() / 1000 - Number(ts)) > 300 || !h.v1?.some((x) => same(x[1], want))) throw new Fail(400, 'bad_signature')
  const e = JSON.parse(raw), o = e.data.object, at = e.created * 1000
  if (await one(c, 'SELECT 1 FROM stripe_events WHERE id=?', e.id)) return c.json({ ok: true, duplicate: true })
  if (e.type === 'customer.subscription.created' || e.type === 'customer.subscription.updated' || e.type === 'customer.subscription.deleted') await applySub(c, o, at)
  if (e.type === 'checkout.session.completed' && o.metadata?.promo) await run(c, 'UPDATE promos SET uses=uses+1 WHERE code=?', o.metadata.promo)
  if (e.type === 'invoice.paid' && o.amount_paid > 0 && !test) {
    const x = await one(c, 'SELECT id FROM orgs WHERE stripe_customer=?', o.customer)
    if (x) {
      const ins = await run(c, "INSERT OR IGNORE INTO saas_payments (id,org_id,amount,currency,source,created_at) VALUES (?,?,?,?,'stripe',?)", o.id, x.id, o.amount_paid, o.currency, at)
      if (ins.meta.changes) await c.env.DB.batch([q(c, 'UPDATE orgs SET paid_since=coalesce(paid_since,?) WHERE id=?', at, x.id), track(c, 'subscription_paid')])
      await referralCredit(c, x.id, o.id, o.amount_paid)
    }
  }
  // se marca al final: si algo falla antes, Stripe reintenta y las operaciones anteriores son idempotentes
  await run(c, 'INSERT OR IGNORE INTO stripe_events (id,created_at) VALUES (?,?)', e.id, now()); return c.json({ ok: true })
}
export default r
