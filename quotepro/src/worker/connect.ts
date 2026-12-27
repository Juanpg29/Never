import { Hono } from 'hono'
import { audit, body, C, EMAIL, Env, Fail, limit, one, S, Vars } from './core.ts'
import { stripe } from './billing.ts'
import { clearCustomers, deliver, testKey, vault, Vault, vaultSet } from './vault.ts'

/** Conexiones del propietario. Se monta dentro de /admin, que ya exige ser propietario y haber entrado con dos pasos. */
const r = new Hono<{ Bindings: Env; Variables: Vars }>()
export const EVENTS = ['checkout.session.completed', 'customer.subscription.created', 'customer.subscription.updated', 'customer.subscription.deleted', 'invoice.paid']
const site = (c: C) => (c.env.PUBLIC_URL || new URL(c.req.url).origin).replace(/\/$/, '')
const why = (e: any): never => { throw new Fail(400, 'connect_failed', { reason: e?.stripe?.code === 'api_key_expired' ? 'La clave venció.' : e?.stripe?.type === 'invalid_request_error' && !e.stripe.param && !e.stripe.code ? 'Stripe no reconoce esa clave o le faltan permisos.' : `Stripe rechazó la conexión (${e?.stripe?.code ?? e?.stripe?.type ?? 'sin respuesta'}).` }) }

r.get('/', async (c) => {
  const v = await vault(c)
  return c.json({
    stripe: v.STRIPE_KEY ? { mode: testKey(v.STRIPE_KEY) ? 'test' : 'live', end: v.STRIPE_KEY.slice(-4), ready: !!v.STRIPE_WEBHOOK_SECRET } : null,
    mail: v.MAIL_KEY ? { kind: v.MAIL_KIND, email: v.MAIL_EMAIL, name: v.MAIL_NAME } : null,
  })
})
r.post('/stripe', async (c) => {
  await limit(c, 'connect', 20, 3600)
  const key = String((await body(c)).key ?? '').trim(), old = await vault(c), base = site(c)
  if (!/^(sk|rk)_(test|live)_\w{4,}$/.test(key)) throw new Fail(400, 'connect_failed', { reason: 'La clave debe empezar por sk_test_, sk_live_, rk_test_ o rk_live_. La que empieza por pk_ no sirve aquí.' })
  const live = !testKey(key), acct = await stripe(c, 'GET', 'account', undefined, undefined, key).catch(why)
  if (live && !acct.charges_enabled) throw new Fail(400, 'connect_failed', { reason: 'Tu cuenta de Stripe todavía no puede cobrar. Completa en Stripe los datos del negocio y del banco, y vuelve a intentarlo.' })
  // clientes y suscripciones solo existen en su cuenta y su modo
  const moved = !!old.STRIPE_KEY && (testKey(old.STRIPE_KEY) === live || (!!old.STRIPE_ACCOUNT && old.STRIPE_ACCOUNT !== acct.id))
  if (moved && (await one(c, 'SELECT 1 FROM orgs WHERE stripe_sub IS NOT NULL AND mrr>0'))) throw new Fail(409, 'connect_failed', { reason: 'Hay clientes con suscripciones activas en la conexión actual. No se puede cambiar de cuenta ni volver al modo de prueba.' })
  let hook: any, portal: any
  try {
    hook = await stripe(c, 'POST', 'webhook_endpoints', { url: `${base}/api/stripe/webhook`, enabled_events: EVENTS, description: 'QuotePro', metadata: { app: 'quotepro' } }, undefined, key)
    portal = await stripe(c, 'POST', 'billing_portal/configurations', { business_profile: { privacy_policy_url: `${base}/es/privacidad`, terms_of_service_url: `${base}/es/terminos` }, features: { payment_method_update: { enabled: true }, invoice_history: { enabled: true } } }, undefined, key)
    // los avisos anteriores de QuotePro en esa misma cuenta sobran: solo se borran los que creó esta aplicación
    for (const h of (await stripe(c, 'GET', 'webhook_endpoints?limit=100', undefined, undefined, key)).data ?? []) if (h.id !== hook.id && h.metadata?.app === 'quotepro' && h.url === hook.url) await stripe(c, 'DELETE', `webhook_endpoints/${h.id}`, undefined, undefined, key)
  } catch (e) { if (hook?.id) await stripe(c, 'DELETE', `webhook_endpoints/${hook.id}`, undefined, undefined, key).catch(() => {}); why(e) }
  if (moved) await clearCustomers(c)
  await vaultSet(c, { STRIPE_KEY: key, STRIPE_WEBHOOK_SECRET: hook.secret, STRIPE_HOOK: hook.id, STRIPE_PORTAL: portal.id, STRIPE_ACCOUNT: acct.id })
  await audit(c, 'connect_stripe', live ? 'live' : 'test').run(); return c.json({ ok: true, mode: live ? 'live' : 'test' })
})
r.delete('/stripe', async (c) => {
  if (await one(c, 'SELECT 1 FROM orgs WHERE stripe_sub IS NOT NULL AND mrr>0')) throw new Fail(409, 'connect_failed', { reason: 'Hay suscripciones activas. Cancélalas en Stripe antes de desconectar.' })
  const v = await vault(c)
  if (v.STRIPE_HOOK) await stripe(c, 'DELETE', `webhook_endpoints/${v.STRIPE_HOOK}`).catch(() => {})
  await vaultSet(c, { STRIPE_KEY: undefined, STRIPE_WEBHOOK_SECRET: undefined, STRIPE_HOOK: undefined, STRIPE_PORTAL: undefined, STRIPE_ACCOUNT: undefined })
  await audit(c, 'disconnect_stripe').run(); return c.json({ ok: true })
})
/** Solo se guarda si el proveedor acepta un correo real de prueba a la cuenta del propietario. */
r.post('/mail', async (c) => {
  await limit(c, 'connect', 20, 3600)
  const b = await body(c), to = c.get('user').email
  const v: Vault = { MAIL_KIND: b.kind === 'resend' ? 'resend' : 'brevo', MAIL_KEY: S(b.key, 300, 'key', true)!, MAIL_EMAIL: EMAIL(b.email)!, MAIL_NAME: S(b.name, 60, 'name') ?? 'QuotePro' }
  if (/^xsmtpsib-/.test(v.MAIL_KEY!)) throw new Fail(400, 'connect_failed', { reason: 'Esa es la clave SMTP. Usa la clave API, que empieza por xkeysib-.' })
  const x = await deliver(c, v, { to, subject: 'QuotePro ya puede enviar correos', text: 'Este es un correo de prueba. Si lo ves en la bandeja principal, todo está listo. Si llegó a «no deseado», márcalo como correo normal.' }).catch(() => ({ ok: false, status: 0, reason: '' }))
  if (!x.ok) throw new Fail(400, 'connect_failed', { reason: (/\bIP\b/i.test(x.reason) ? 'Brevo bloqueó la dirección del servidor. En Brevo abre Seguridad → IP autorizadas y desactiva el bloqueo para claves API. ' : x.status === 401 ? 'La clave no es válida. ' : 'El proveedor no aceptó el correo. ') + (x.reason && `Respuesta: ${x.reason}`) })
  await vaultSet(c, v); await audit(c, 'connect_mail', v.MAIL_KIND).run(); return c.json({ ok: true, to })
})
r.delete('/mail', async (c) => { await vaultSet(c, { MAIL_KIND: undefined, MAIL_KEY: undefined, MAIL_EMAIL: undefined, MAIL_NAME: undefined }); await audit(c, 'disconnect_mail').run(); return c.json({ ok: true }) })
export default r
