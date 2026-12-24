import { Hono } from 'hono'
import { all, audit, auth, b64u, body, C, can, Env, Fail, getPlans, limit, now, one, org, q, run, S, track, Vars } from './core.ts'
import { referralCredit } from './billing.ts'

/** Compras en App Store y Google Play.
 * El dispositivo solo aporta un identificador: el estado se pide siempre a Apple o a Google por TLS con nuestra clave.
 * Las notificaciones de las tiendas tampoco se creen: solo indican qué suscripción hay que volver a consultar. */
type E = { env: Env }
export type StoreState = { ref: string; org: string | null; product: string; live: boolean; status: string; until: number; renews: boolean; test: boolean; pay: { id: string; amount: number; currency: string; at: number } | null }
const te = new TextEncoder(), json64 = (s: string) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (x) => x.charCodeAt(0))))
export const claims = (jws: string) => { try { return json64(jws.split('.')[1]) } catch { throw new Fail(400, 'invalid', { field: 'token' }) } }
async function jwt(alg: 'ES256' | 'RS256', pem: string, head: object, payload: object) {
  const der = Uint8Array.from(atob(pem.replace(/-----[^-]+-----|\\n|\s/g, '')), (x) => x.charCodeAt(0)), a: any = alg === 'ES256' ? { name: 'ECDSA', namedCurve: 'P-256', hash: 'SHA-256' } : { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }
  const k = await crypto.subtle.importKey('pkcs8', der, a, false, ['sign']), m = [{ alg, typ: 'JWT', ...head }, payload].map((x) => b64u(te.encode(JSON.stringify(x)))).join('.')
  return `${m}.${b64u(await crypto.subtle.sign(a, k, te.encode(m)))}`
}
export const appleOn = (e: Env) => !!(e.APPLE_KEY && e.APPLE_KEY_ID && e.APPLE_ISSUER && e.APPLE_BUNDLE), googleOn = (e: Env) => !!(e.GOOGLE_SA && e.GOOGLE_PACKAGE)
const sec = () => Math.floor(now() / 1000)

export async function appleState(c: E, tx: string): Promise<StoreState> {
  const e = c.env; if (!appleOn(e)) throw new Fail(503, 'payments_off')
  if (!/^\d{5,30}$/.test(tx)) throw new Fail(400, 'invalid', { field: 'token' })
  const token = await jwt('ES256', e.APPLE_KEY!, { kid: e.APPLE_KEY_ID }, { iss: e.APPLE_ISSUER, iat: sec(), exp: sec() + 600, aud: 'appstoreconnect-v1', bid: e.APPLE_BUNDLE })
  // Apple indica probar producción y después sandbox: su equipo de revisión compra en sandbox con la versión final
  const ask = (host: string) => fetch(`${host}/inApps/v1/subscriptions/${tx}`, { headers: { authorization: `Bearer ${token}` } })
  let res = await ask(e.APPLE_API ?? 'https://api.storekit.itunes.apple.com'), test = false
  if (res.status === 404) { res = await ask(e.APPLE_SANDBOX_API ?? 'https://api.storekit-sandbox.itunes.apple.com'); test = true }
  if (!res.ok) { console.error('apple', res.status); throw res.status === 404 ? new Fail(404, 'not_found') : new Fail(502, 'store_error') }
  const d: any = await res.json(); if (d.bundleId !== e.APPLE_BUNDLE) throw new Fail(400, 'invalid', { field: 'token' })
  const list = d.data.flatMap((g: any) => g.lastTransactions), l = list.find((x: any) => x.status === 1 || x.status === 4) ?? list[0]; if (!l) throw new Fail(404, 'not_found')
  const t = claims(l.signedTransactionInfo), r = l.signedRenewalInfo ? claims(l.signedRenewalInfo) : {}, live = l.status === 1 || l.status === 4
  return { ref: l.originalTransactionId, org: t.appAccountToken ?? null, product: t.productId, live, status: l.status === 4 ? 'past_due' : live ? 'active' : 'canceled', until: Math.max(t.expiresDate ?? 0, l.status === 4 ? (r.gracePeriodExpiresDate ?? 0) : 0), renews: r.autoRenewStatus === 1, test, pay: t.price > 0 && !t.revocationDate ? { id: 'apple_' + t.transactionId, amount: Math.round(t.price / 10), currency: String(t.currency ?? 'USD'), at: t.purchaseDate } : null }
}

let cached = { t: '', exp: 0 }
async function googleToken(e: Env) {
  if (cached.exp > sec() + 60) return cached.t
  const sa = JSON.parse(e.GOOGLE_SA!), assertion = await jwt('RS256', sa.private_key, {}, { iss: sa.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: 'https://oauth2.googleapis.com/token', iat: sec(), exp: sec() + 3600 })
  const res = await fetch(e.GOOGLE_API ? e.GOOGLE_API + '/token' : 'https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }) })
  if (!res.ok) { console.error('google token', res.status); throw new Fail(502, 'store_error') }
  const j: any = await res.json(); cached = { t: j.access_token, exp: sec() + j.expires_in }; return cached.t
}
export async function googleState(c: E, ref: string): Promise<StoreState> {
  const e = c.env; if (!googleOn(e)) throw new Fail(503, 'payments_off')
  if (!/^[\w.-]{10,1000}$/.test(ref)) throw new Fail(400, 'invalid', { field: 'token' })
  const base = `${e.GOOGLE_API ?? 'https://androidpublisher.googleapis.com'}/androidpublisher/v3/applications/${e.GOOGLE_PACKAGE}/purchases`, headers = { authorization: `Bearer ${await googleToken(e)}`, 'content-type': 'application/json' }
  const res = await fetch(`${base}/subscriptionsv2/tokens/${ref}`, { headers })
  if (!res.ok) { console.error('google', res.status); throw [400, 404, 410].includes(res.status) ? new Fail(404, 'not_found') : new Fail(502, 'store_error') }
  const d: any = await res.json(), l = d.lineItems?.[0]; if (!l) throw new Fail(404, 'not_found')
  const until = Date.parse(l.expiryTime ?? '') || 0, phase = String(d.subscriptionState).replace('SUBSCRIPTION_STATE_', ''), live = ['ACTIVE', 'IN_GRACE_PERIOD'].includes(phase) || (phase === 'CANCELED' && until > now()), p = l.autoRenewingPlan?.recurringPrice
  // Sin confirmación en 3 días Google reembolsa la compra
  if (live && d.acknowledgementState === 'ACKNOWLEDGEMENT_STATE_PENDING') { const a = await fetch(`${base}/subscriptions/${l.productId}/tokens/${ref}:acknowledge`, { method: 'POST', headers, body: '{}' }); if (!a.ok) throw new Fail(502, 'store_error') }
  return { ref, org: d.externalAccountIdentifiers?.obfuscatedExternalAccountId ?? null, product: l.productId, live, status: phase === 'IN_GRACE_PERIOD' ? 'past_due' : live ? 'active' : 'canceled', until, renews: !!l.autoRenewingPlan?.autoRenewEnabled, test: !!d.testPurchase, pay: live && p && d.latestOrderId && phase !== 'IN_GRACE_PERIOD' ? { id: 'google_' + d.latestOrderId, amount: Number(p.units ?? 0) * 100 + Math.round((p.nanos ?? 0) / 1e7), currency: p.currencyCode, at: now() } : null }
}

/** Aplica el estado confirmado por la tienda. Una compra solo puede activar la empresa que la hizo. */
export async function applyStore(c: E, source: 'apple' | 'google', orgId: string, s: StoreState) {
  const o = await one(c, 'SELECT id,stripe_sub,store_ref,plan_source FROM orgs WHERE id=?', orgId); if (!o) throw new Fail(404, 'not_found')
  const used = await one(c, 'SELECT id FROM orgs WHERE store_ref=? AND id<>?', s.ref, orgId), buyer = s.org && s.org !== orgId ? await one(c, 'SELECT id FROM orgs WHERE id=?', s.org) : null
  if (used || buyer) throw new Fail(409, 'store_other_account')
  if (!s.live) { // un recibo viejo no debe apagar un plan pagado por otra vía
    if (o.store_ref === s.ref && o.plan_source === source) await run(c, "UPDATE orgs SET plan='free',plan_status='active',plan_source='free',plan_until=NULL,mrr=0,cancel_at_end=0,canceled_at=coalesce(canceled_at,?) WHERE id=?", now(), orgId)
    return false
  }
  if (o.stripe_sub) throw new Fail(409, 'has_subscription')
  const m = /^quotepro_(\w+)_(month|year)$/.exec(s.product), plan = m && (await getPlans(c)).find((p) => p.id === m[1] && p.price_month > 0); if (!m || !plan) throw new Fail(400, 'invalid', { field: 'plan' })
  const year = m[2] === 'year', usd = year ? plan.price_year : plan.price_month
  await run(c, "UPDATE orgs SET plan=?,plan_status=?,plan_source=?,plan_until=?,billing_cycle=?,mrr=?,cancel_at_end=?,store_ref=?,canceled_at=CASE WHEN ? THEN NULL ELSE coalesce(canceled_at,?) END WHERE id=?", plan.id, s.status, source, s.until, m[2], s.test ? 0 : Math.round(year ? usd / 12 : usd), !s.renews, s.ref, s.renews, now(), orgId)
  if (s.pay && !s.test) {
    const same = s.pay.currency === 'USD', amount = same ? s.pay.amount : usd, fee = Math.round((amount * Math.min(Math.max(Number(c.env.STORE_FEE ?? 30), 0), 50)) / 100)
    const ins = await run(c, "INSERT OR IGNORE INTO saas_payments (id,org_id,amount,fee,currency,source,note,created_at) VALUES (?,?,?,?,'usd',?,?,?)", s.pay.id, orgId, amount, fee, source, `Comisión estimada${same ? '' : `; cobrado ${s.pay.amount / 100} ${s.pay.currency}, se anota el precio en USD`}`, s.pay.at)
    if (ins.meta.changes) { await c.env.DB.batch([q(c, 'UPDATE orgs SET paid_since=coalesce(paid_since,?) WHERE id=?', s.pay.at, orgId), track(c as C, 'subscription_paid')]); await referralCredit(c, orgId, s.pay.id, amount - fee) }
  }
  return true
}
const state = (c: E, source: string, ref: string) => (source === 'apple' ? appleState(c, ref) : googleState(c, ref))
/** Repaso diario por si se perdió una notificación. Tope bajo: cada consulta es una petición externa. */
export async function refreshStores(c: E) {
  if (!appleOn(c.env) && !googleOn(c.env)) return
  for (const o of await all(c, "SELECT id,plan_source,store_ref FROM orgs WHERE plan_source IN ('apple','google') AND store_ref IS NOT NULL AND plan_until<? ORDER BY plan_until LIMIT 12", now() + 864e5))
    try { await applyStore(c, o.plan_source, o.id, await state(c, o.plan_source, o.store_ref)) } catch (e) { console.error('store refresh', o.plan_source, (e as Error).message) }
}
const r = new Hono<{ Bindings: Env; Variables: Vars }>()
r.post('/verify', auth, org, can('billing'), async (c) => {
  await limit(c, 'store', 30, 600, c.get('org').id)
  const b = await body(c), source = b.platform === 'apple' ? 'apple' : b.platform === 'google' ? 'google' : null; if (!source) throw new Fail(400, 'invalid', { field: 'platform' })
  const ok = await applyStore(c, source, c.get('org').id, await state(c, source, S(b.id, 1000, 'id', true)!)); if (ok) await audit(c, 'plan_store', source).run()
  return c.json({ active: ok })
})
const again = async (c: C, source: 'apple' | 'google', ref: unknown) => { if (typeof ref !== 'string' || !ref) return; const o = await one(c, 'SELECT id FROM orgs WHERE store_ref=?', ref); if (o) try { await applyStore(c, source, o.id, await state(c, source, ref)) } catch (e) { if (!(e instanceof Fail) || e.status >= 500) throw e } }
r.post('/apple', async (c) => { await limit(c, 'store-hook', 300, 60); const p = claims(String((await body(c)).signedPayload ?? '')), t = p.data?.signedTransactionInfo; if (t) await again(c, 'apple', claims(t).originalTransactionId); return c.json({ ok: true }) })
r.post('/google', async (c) => { await limit(c, 'store-hook', 300, 60); let n: any; try { n = json64((await body(c)).message.data) } catch { throw new Fail(400, 'invalid', { field: 'message' }) } await again(c, 'google', n.subscriptionNotification?.purchaseToken); return c.json({ ok: true }) })
export default r
