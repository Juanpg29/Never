import { expect, test } from 'vitest'
import { cron, hook, id, key, mock, quote, sent, sql, user } from './kit.ts'
const now = () => Math.floor(Date.now() / 1000)
const subEv = (org: string, o: any = {}) => ({ id: 'evt_' + id(), type: 'customer.subscription.updated', created: now(), ...o, data: { object: { id: 'sub_' + org.slice(0, 6), status: 'active', customer: 'cus_' + org.slice(0, 8), cancel_at_period_end: false, metadata: { org_id: org, plan: 'professional' }, items: { data: [{ id: 'si', current_period_end: now() + 30 * 86400, price: { product: 'quotepro_professional', unit_amount: 1999, recurring: { interval: 'month' } } }] }, ...o.object } } })
test('suscripción completa con referidos', async () => {
  const r = await user(), code = (await r.get('/auth/me')).b.org.ref_code, u = await user(undefined, { ref: code }), o = await u.orgId()
  const c = await u.post('/billing/checkout', { plan: 'professional', cycle: 'month' }); expect(c.b.url).toContain('checkout.stripe'); const co = (await mock()).filter((x) => x.path === 'checkout/sessions').at(-1).body; expect(co['line_items[0][price_data][unit_amount]']).toBe('1999'); expect(co['metadata[org_id]']).toBe(o)
  expect((await u.get('/auth/me')).b.plan.id).toBe('free') // abrir el pago no activa nada
  const ev = subEv(o); expect((await hook(ev, 'whsec_falso')).b.error).toBe('bad_signature'); expect((await hook(ev, undefined, now() - 900)).s).toBe(400); expect((await u.get('/auth/me')).b.plan.id).toBe('free')
  expect((await hook(ev)).s).toBe(200); expect((await u.get('/auth/me')).b.plan.id).toBe('professional'); expect((await hook(ev)).b.duplicate).toBe(true)
  const pay = { id: 'evt_' + id(), type: 'invoice.paid', created: now(), data: { object: { id: 'in_' + id(), customer: 'cus_' + o.slice(0, 8), amount_paid: 1999, currency: 'usd' } } }; await hook(pay); await hook({ ...pay, id: 'evt_' + id() })
  expect((await u.get('/billing/history')).b).toHaveLength(1); expect((await r.get('/referrals')).b).toMatchObject({ signups: 1, paid: 1, credit: 399 }) // 20 % de 19.99, una sola vez
  expect((await u.post('/billing/change', { plan: 'business', cycle: 'year' })).s).toBe(200); expect((await u.get('/auth/me')).b.plan.id).toBe('business')
  expect((await u.post('/auth/delete', { key: key(u.pass) })).b.error).toBe('cancel_subscription_first')
  expect((await u.post('/billing/cancel', { reason: 'Otro' })).s).toBe(200); let me = (await u.get('/auth/me')).b; expect([me.org.cancel_at_end, me.plan.id]).toEqual([true, 'business']); await u.post('/billing/resume'); expect((await u.get('/auth/me')).b.org.cancel_at_end).toBe(false)
  await hook(subEv(o, { created: now() - 500 })); expect((await u.get('/auth/me')).b.plan.id).toBe('business') // evento atrasado
  await hook(subEv(o, { type: 'customer.subscription.deleted', created: now() + 5, object: { status: 'canceled' } })); me = (await u.get('/auth/me')).b; expect([me.plan.id, me.org.stripe]).toEqual(['free', false])
})
test('códigos promocionales', async () => { sql("INSERT INTO promos (code,percent,months,max_uses,created_at) VALUES ('PRUEBA20',20,3,1,1)"); const u = await user(); expect((await u.post('/billing/promo', { code: 'prueba20' })).b.percent).toBe(20); expect((await u.post('/billing/promo', { code: 'NO' })).s).toBe(400); await u.post('/billing/checkout', { plan: 'business', cycle: 'year', promo: 'PRUEBA20' }); expect((await mock()).filter((x) => x.path === 'checkout/sessions').at(-1).body['discounts[0][coupon]']).toBe('qp_PRUEBA20_20_3') })
test('tareas diarias: vencimiento, seguimiento, informe y correos con consentimiento', async () => {
  const u = await user('business'), o = await u.orgId(), c1 = id(), c2 = id(); await u.put('/clients/' + c1, { name: 'Con', email: 'con@example.com', consent: true }); await u.put('/clients/' + c2, { name: 'Sin', email: 'sin@example.com', consent: false })
  const me = (await u.get('/auth/me')).b.org.settings; await u.put('/org', { settings: { auto: { ...me.auto, emailClients: true } } })
  const a = await sent(u, {}, { client_id: c1 }), b = await sent(u, {}, { client_id: c2 }), x = await sent(u), d = await quote(u); const old = Date.now() - 10 * 864e5
  sql('UPDATE quotes SET updated_at=? WHERE org_id=?', old, o); sql("UPDATE quotes SET expiry='2020-01-01' WHERE id IN (?,?)", x.id, d.id); sql('UPDATE orgs SET created_at=? WHERE id=?', Date.now() - 70 * 864e5, o)
  await cron(); await cron()
  const st = Object.fromEntries((await u.get('/quotes')).b.map((q: any) => [q.id, q.status])); expect([st[x.id], st[d.id], st[a.id]]).toEqual(['expired', 'draft', 'sent'])
  expect((await u.get('/tasks')).b.filter((t: any) => t.quote_id === a.id)).toHaveLength(1); expect((await u.get('/notifications')).b.filter((n: any) => n.kind === 'followup')).toHaveLength(2)
  const m = (await mock()).filter((y) => y.path === '/mail'); expect(m.filter((y) => y.body.to[0] === 'con@example.com')).toHaveLength(1); expect(m.filter((y) => y.body.to[0] === 'sin@example.com')).toHaveLength(0)
  expect((await u.get('/reports/monthly')).b).toHaveLength(1); void b
  await u.post(`/p/${a.token}/unsubscribe`); expect((await u.get('/clients/' + c1)).b.client.consent).toBe(0)
})
