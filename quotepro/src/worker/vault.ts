import { b64u, Env, hmac, now, q, run, secret } from './core.ts'

/** Claves de Stripe y correo que el propietario pega en su panel. Se guardan cifradas y nunca se devuelven al navegador. */
export interface Vault {
  STRIPE_KEY?: string; STRIPE_WEBHOOK_SECRET?: string; STRIPE_HOOK?: string; STRIPE_PORTAL?: string; STRIPE_ACCOUNT?: string
  MAIL_KIND?: 'brevo' | 'resend'; MAIL_KEY?: string; MAIL_EMAIL?: string; MAIL_NAME?: string
}
type W = { env: Env }
const un64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (x) => x.charCodeAt(0))
const aes = async (c: W) => crypto.subtle.importKey('raw', await hmac(secret(c), 'vault-v1'), 'AES-GCM', false, ['encrypt', 'decrypt'])
const aad = (k: string) => new TextEncoder().encode(k)
let memo: { at: number; v: Vault } | null = null

/** Lo guardado en el panel manda sobre las variables de Cloudflare. Se recuerda 30 s para no consultar la base en cada petición. */
export async function vault(c: W): Promise<Vault> {
  if (memo && now() - memo.at < 30_000) return memo.v
  const rows = (await q(c, 'SELECT key,value FROM vault').all<{ key: string; value: string }>()).results, v: any = {}
  if (rows.length) {
    const k = await aes(c)
    for (const r of rows) try { const b = un64(r.value); v[r.key] = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12), additionalData: aad(r.key) }, k, b.slice(12))) } catch { console.error('vault', r.key, 'no se pudo descifrar') }
  }
  const e = c.env
  if (!v.STRIPE_KEY && e.STRIPE_KEY) { v.STRIPE_KEY = e.STRIPE_KEY; v.STRIPE_WEBHOOK_SECRET = e.STRIPE_WEBHOOK_SECRET }
  if (!v.MAIL_KEY && e.RESEND_KEY && e.MAIL_FROM) { const m = /^(.*?)\s*<(.+)>$/.exec(e.MAIL_FROM); Object.assign(v, { MAIL_KIND: 'resend', MAIL_KEY: e.RESEND_KEY, MAIL_NAME: m?.[1] || 'QuotePro', MAIL_EMAIL: m?.[2] ?? e.MAIL_FROM }) }
  memo = { at: now(), v }; return v
}
export async function vaultSet(c: W, o: Vault) {
  const k = await aes(c), qs = []
  for (const [key, val] of Object.entries(o)) {
    if (val == null) { qs.push(q(c, 'DELETE FROM vault WHERE key=?', key)); continue }
    const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad(key) }, k, new TextEncoder().encode(val)))
    qs.push(q(c, 'INSERT INTO vault (key,value,updated_at) VALUES (?1,?2,?3) ON CONFLICT(key) DO UPDATE SET value=?2,updated_at=?3', key, b64u(new Uint8Array([...iv, ...ct])), now()))
  }
  await c.env.DB.batch(qs); memo = null
}
export const testKey = (k?: string) => /^(sk|rk)_test_/.test(k ?? '')

export const mailOn = async (c: W) => !!(await vault(c)).MAIL_KEY
export interface Mail { to: string; subject: string; text: string; replyTo?: string | null }
/** Envío con el proveedor indicado. Devuelve el motivo del fallo sin exponer la clave. */
export async function deliver(c: W, v: Vault, m: Mail): Promise<{ ok: boolean; status: number; reason: string }> {
  const from = { name: (v.MAIL_NAME || 'QuotePro').replace(/[<>"\r\n]/g, ''), email: v.MAIL_EMAIL! }
  const [url, headers, body] = v.MAIL_KIND === 'brevo'
    ? [c.env.BREVO_API ?? 'https://api.brevo.com/v3/smtp/email', { 'api-key': v.MAIL_KEY! }, { sender: from, to: [{ email: m.to }], subject: m.subject, textContent: m.text, ...(m.replyTo ? { replyTo: { email: m.replyTo } } : {}) }] as const
    : [c.env.MAIL_API ?? 'https://api.resend.com/emails', { authorization: `Bearer ${v.MAIL_KEY}` }, { from: `${from.name} <${from.email}>`, to: [m.to], subject: m.subject, text: m.text, ...(m.replyTo ? { reply_to: m.replyTo } : {}) }] as const
  const r = await fetch(url, { method: 'POST', headers: { ...headers, 'content-type': 'application/json', accept: 'application/json' } as Record<string, string>, body: JSON.stringify(body) })
  if (r.ok) return { ok: true, status: r.status, reason: '' }
  const reason = String(((await r.json().catch(() => ({}))) as any).message ?? '').replaceAll(v.MAIL_KEY!, '…').slice(0, 300)
  console.error('mail', v.MAIL_KIND, r.status); return { ok: false, status: r.status, reason }
}
export async function sendMail(c: W, to: string, subject: string, text: string, replyTo?: string | null): Promise<boolean> {
  const v = await vault(c); if (!v.MAIL_KEY) return false
  try { return (await deliver(c, v, { to, subject, text, replyTo })).ok } catch (e) { console.error('mail', String(e).slice(0, 200)); return false }
}
export const clearCustomers = (c: W) => run(c, "UPDATE orgs SET plan=CASE WHEN plan_source='stripe' THEN 'free' ELSE plan END, plan_status=CASE WHEN plan_source='stripe' THEN 'active' ELSE plan_status END, plan_until=CASE WHEN plan_source='stripe' THEN NULL ELSE plan_until END, mrr=CASE WHEN plan_source='stripe' THEN 0 ELSE mrr END, cancel_at_end=0, stripe_event_at=0, stripe_customer=NULL, stripe_sub=NULL, plan_source=CASE WHEN plan_source='stripe' THEN 'free' ELSE plan_source END WHERE stripe_customer IS NOT NULL")
