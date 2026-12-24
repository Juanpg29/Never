import { expect, test } from 'vitest'
import { B, cron, id, key, mock, sql, user } from './kit.ts'
import { VARS } from '../server.ts'
const put = (key: string, value: any) => fetch(VARS.STRIPE_API + '/_store', { method: 'POST', body: JSON.stringify({ key, value }) })
const num = () => String(Date.now()) + ((Math.random() * 1e6) | 0), D = 864e5
const tx = (org: string | null, o: any = {}) => ({ productId: 'quotepro_professional_month', transactionId: num(), expiresDate: Date.now() + 30 * D, purchaseDate: Date.now(), price: 19990, currency: 'USD', ...(org ? { appAccountToken: org } : {}), ...o })
const b64 = (o: any) => Buffer.from(JSON.stringify(o)).toString('base64url'), note = (path: string, body: any) => fetch(B + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(async (r) => ({ s: r.status, b: (await r.json()) as any }))
const me = async (u: any) => (await u.get('/auth/me')).b, apple = (ref: string) => note('/api/store/apple', { signedPayload: `x.${b64({ data: { signedTransactionInfo: `x.${b64({ originalTransactionId: ref })}.x` } })}.x` })
test('App Store: compra, renovación, cancelación, restauración y reembolso', async () => {
  const u = await user(), o = await u.orgId(), t1 = num()
  expect((await u.post('/store/verify', { platform: 'apple', id: t1 })).s).toBe(404); expect((await me(u)).plan.id).toBe('free') // un recibo inventado no activa nada
  await put(t1, { status: 1, tx: tx(o) }); expect((await u.post('/store/verify', { platform: 'apple', id: t1 })).b.active).toBe(true); let m = await me(u); expect([m.plan.id, m.org.plan_source, m.org.cancel_at_end]).toEqual(['professional', 'apple', false])
  const jwt = (await mock()).filter((x) => x.path === 'apple').at(-1).auth.split(' ')[1].split('.'); expect(JSON.parse(Buffer.from(jwt[1], 'base64url').toString())).toMatchObject({ aud: 'appstoreconnect-v1', bid: 'app.quotepro.mobile' }); expect(Buffer.from(jwt[2], 'base64url')).toHaveLength(64)
  await u.post('/store/verify', { platform: 'apple', id: t1 }); expect(sql('SELECT amount,fee FROM saas_payments WHERE org_id=?', o)).toEqual([{ amount: 1999, fee: 300 }]) // restaurar no duplica el ingreso
  for (const [p, b] of [['/billing/checkout', { plan: 'business' }], ['/billing/cancel', {}]] as const) expect((await u.post(p, b)).s).toBe(409)
  const other = await user(); expect((await other.post('/store/verify', { platform: 'apple', id: t1 })).b.error).toBe('store_other_account'); expect((await me(other)).plan.id).toBe('free')
  await put(t1, { status: 1, renew: 0, tx: tx(o, { productId: 'quotepro_business_year', price: 399900 }) }); expect((await apple(t1)).s).toBe(200); m = await me(u); expect([m.plan.id, m.org.billing_cycle, m.org.cancel_at_end]).toEqual(['business', 'year', true])
  await put(t1, { status: 5, tx: tx(o, { revocationDate: Date.now() }) }); await apple(t1); expect((await me(u)).plan.id).toBe('free')
  await put(t1, { status: 1, tx: tx(o) }); await apple(t1); expect((await me(u)).plan.id).toBe('professional')
  expect((await u.post('/auth/delete', { key: key(u.pass) })).s).toBe(200)
})
test('App Store: sandbox no cuenta como ingreso, otra app se rechaza y las notificaciones falsas no cambian nada', async () => {
  const u = await user(), o = await u.orgId(), s = num(), x = num(); await put(s, { sandbox: true, status: 1, tx: tx(o) }); expect((await u.post('/store/verify', { platform: 'apple', id: s })).b.active).toBe(true); expect(sql('SELECT mrr FROM orgs WHERE id=?', o)[0].mrr).toBe(0); expect(sql('SELECT 1 FROM saas_payments WHERE org_id=?', o)).toHaveLength(0)
  await put(x, { status: 1, bundle: 'com.otra.app', tx: tx(o) }); expect((await u.post('/store/verify', { platform: 'apple', id: x })).s).toBe(400)
  expect((await apple(num())).s).toBe(200); expect((await note('/api/store/apple', { signedPayload: 'basura' })).s).toBe(400); expect((await note('/api/store/google', {})).s).toBe(400); expect((await u.post('/store/verify', { platform: 'apple', id: '../../x' })).s).toBe(400)
})
test('Google Play: compra con confirmación, período de gracia y vencimiento por repaso diario', async () => {
  const u = await user(), o = await u.orgId(), t = 'tok.' + id(), g = (st: string, until: number, x: any = {}) => ({ subscriptionState: 'SUBSCRIPTION_STATE_' + st, acknowledgementState: 'ACKNOWLEDGEMENT_STATE_PENDING', latestOrderId: 'GPA.' + t, externalAccountIdentifiers: { obfuscatedExternalAccountId: o }, lineItems: [{ productId: 'quotepro_enterprise_month', expiryTime: new Date(until).toISOString(), autoRenewingPlan: { autoRenewEnabled: true, recurringPrice: { currencyCode: 'MXN', units: '1499', nanos: 0 } } }], ...x })
  await put(t, g('ACTIVE', Date.now() + 5 * 36e5)); expect((await u.post('/store/verify', { platform: 'google', id: t })).b.active).toBe(true); expect((await mock()).some((x) => x.path === 'google-ack' && x.body === t)).toBe(true)
  const p = sql('SELECT amount,note FROM saas_payments WHERE org_id=?', o)[0]; expect(p.amount).toBe(7999); expect(p.note).toContain('1499 MXN')
  await put(t, g('IN_GRACE_PERIOD', Date.now() + 4 * 36e5)); await note('/api/store/google', { message: { data: Buffer.from(JSON.stringify({ subscriptionNotification: { purchaseToken: t } })).toString('base64') } }); expect((await me(u)).org.plan_status).toBe('past_due')
  await put(t, g('EXPIRED', Date.now() - 1000)); await cron(); expect((await me(u)).plan.id).toBe('free')
})
