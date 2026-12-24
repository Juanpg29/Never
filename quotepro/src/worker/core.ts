import type { Context, MiddlewareHandler } from 'hono'
import { getCookie } from 'hono/cookie'
import { permsOf, type Feature, type Perm, type Plan, type Role } from '../shared/plans.ts'

export interface Env {
  DB: D1Database; ASSETS: Fetcher
  APP_SECRET: string; ADMIN_SETUP_CODE?: string
  STRIPE_KEY?: string; STRIPE_WEBHOOK_SECRET?: string; STRIPE_API?: string; PUBLIC_URL?: string
  APPLE_KEY?: string; APPLE_KEY_ID?: string; APPLE_ISSUER?: string; APPLE_BUNDLE?: string; APPLE_API?: string; APPLE_SANDBOX_API?: string
  GOOGLE_SA?: string; GOOGLE_PACKAGE?: string; GOOGLE_API?: string; STORE_FEE?: string
  RESEND_KEY?: string; MAIL_FROM?: string; MAIL_API?: string
}
export interface User { id: string; email: string; name: string; lang: string; is_admin: number; totp_on: number }
export interface Org { id: string; name: string; settings: string; logo_file: string | null; onboarded: number; plan: string; plan_status: string; plan_source: string; plan_until: number | null; billing_cycle: string | null; cancel_at_end: number; stripe_customer: string | null; stripe_sub: string | null; store_ref: string | null; ref_code: string; referred_by: string | null; created_at: number; mrr: number }
export type Vars = { user: User; sid: string; mfa: boolean; org: Org; role: Role; perms: Perm[]; branch: string | null; plan: Plan }
export type C = Context<{ Bindings: Env; Variables: Vars }>
export type MW = MiddlewareHandler<{ Bindings: Env; Variables: Vars }>

export class Fail extends Error { constructor(public status: 400 | 401 | 402 | 403 | 404 | 409 | 410 | 413 | 415 | 429 | 502 | 503, public code: string, public extra?: object) { super(code) } }
export const now = () => Date.now()
export const uid = () => crypto.randomUUID()
export const ip = (c: C) => c.req.header('cf-connecting-ip') ?? 'local'
export const country = (c: C) => ((c.req.raw as any).cf?.country as string | undefined) ?? null

const te = new TextEncoder()
export const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b as ArrayBuffer)].map((x) => x.toString(16).padStart(2, '0')).join('')
export const b64u = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
export const rand = (n = 32) => crypto.getRandomValues(new Uint8Array(n))
export const sha = async (s: string) => hex(await crypto.subtle.digest('SHA-256', te.encode(s)))
export async function hmac(key: string | Uint8Array, msg: string | Uint8Array, alg = 'SHA-256') {
  const k = await crypto.subtle.importKey('raw', (typeof key === 'string' ? te.encode(key) : key) as any, { name: 'HMAC', hash: alg }, false, ['sign'])
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, (typeof msg === 'string' ? te.encode(msg) : msg) as any))
}
export function same(a: string, b: string) { // comparación en tiempo constante
  if (a.length !== b.length) return false
  let d = 0
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return d === 0
}
export const secret = (c: { env: Env }) => { const s = c.env.APP_SECRET; if (!s || s.length < 32) throw new Fail(503, 'not_configured'); return s }

export const q = (c: { env: Env }, sql: string, ...p: any[]) => c.env.DB.prepare(sql).bind(...p.map((x) => (x === undefined ? null : typeof x === 'bigint' ? Number(x) : typeof x === 'boolean' ? +x : x)))
export const one = <T = any>(c: { env: Env }, sql: string, ...p: any[]) => q(c, sql, ...p).first<T>()
export const all = async <T = any>(c: { env: Env }, sql: string, ...p: any[]) => (await q(c, sql, ...p).all<T>()).results
export const run = (c: { env: Env }, sql: string, ...p: any[]) => q(c, sql, ...p).run()

export async function body(c: C): Promise<any> {
  if (Number(c.req.header('content-length') ?? 0) > 1_500_000) throw new Fail(413, 'too_large')
  const b = await c.req.json().catch(() => null)
  if (!b || typeof b !== 'object') throw new Fail(400, 'bad_json')
  return b
}
export const S = (v: any, max: number, field: string, required = false): string | null => {
  const s = typeof v === 'string' ? v.trim() : v == null ? '' : null
  if (s === null || s.length > max || (required && !s)) throw new Fail(400, 'invalid', { field })
  return s || null
}
export const ID = (v: any, field = 'id'): string => { if (typeof v !== 'string' || !/^[\w-]{1,64}$/.test(v)) throw new Fail(400, 'invalid', { field }); return v }
export const EMAIL = (v: any, required = true) => {
  const s = (S(v, 254, 'email', required) ?? '').toLowerCase()
  if (s && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s)) throw new Fail(400, 'invalid', { field: 'email' })
  return s || null
}
export const INT = (v: any, field: string, min: number, max: number) => { if (!Number.isInteger(v) || v < min || v > max) throw new Fail(400, 'invalid', { field }); return v as number }

/** Límite de solicitudes por ventana, atómico en la base. */
export async function limit(c: C, name: string, max: number, seconds: number, who = ip(c)) {
  const t = now(), key = `${name}:${(await sha(who)).slice(0, 24)}`
  const r = await one<{ n: number }>(c, `INSERT INTO ratelimit (key,n,reset_at) VALUES (?1,1,?2) ON CONFLICT(key) DO UPDATE SET n = CASE WHEN reset_at < ?3 THEN 1 ELSE n+1 END, reset_at = CASE WHEN reset_at < ?3 THEN ?2 ELSE reset_at END RETURNING n`, key, t + seconds * 1000, t)
  if (r!.n > max) throw new Fail(429, 'rate_limited')
}
export const audit = (c: C, action: string, target?: string | null, meta?: object) =>
  q(c, 'INSERT INTO audit (org_id,user_id,action,target,meta,ip,created_at) VALUES (?,?,?,?,?,?,?)', c.get('org')?.id, c.get('user')?.id, action, target, meta ? JSON.stringify(meta) : null, ip(c), now())
export const track = (c: { env: Env }, event: string, value = 0) =>
  q(c, 'INSERT INTO usage (day,event,n,total) VALUES (?1,?2,1,?3) ON CONFLICT(day,event) DO UPDATE SET n=n+1,total=total+?3', new Date().toISOString().slice(0, 10), event, value)
export const later = (c: C, ...s: D1PreparedStatement[]) => c.executionCtx.waitUntil(c.env.DB.batch(s).catch((e) => console.error('later', e)))

export const parsePlan = (r: any): Plan => ({ ...r, limits: JSON.parse(r.limits), features: JSON.parse(r.features) })
let planCache: { at: number; plans: Plan[] } | null = null
export async function getPlans(c: { env: Env }) {
  if (!planCache || now() - planCache.at > 30_000) planCache = { at: now(), plans: (await all(c, 'SELECT * FROM plans ORDER BY sort')).map(parsePlan) }
  return planCache.plans
}
export const clearPlans = () => { planCache = null }
/** Plan efectivo: si la suscripción venció (con 3 días de gracia) se aplica Free, sin depender del cron. */
export async function effectivePlan(c: { env: Env }, o: Org): Promise<Plan> {
  const plans = await getPlans(c), free = plans.find((p) => p.id === 'free')!
  if (o.plan === 'free' || !['active', 'trialing', 'past_due'].includes(o.plan_status)) return free
  if (o.plan_until && o.plan_until + 3 * 864e5 < now()) return free
  return plans.find((p) => p.id === o.plan) ?? free
}

export const COOKIE = '__Host-qp'
export const DEV_COOKIE = 'qp'
/** Sesión + CSRF. La cookie es HttpOnly/SameSite=Lax; además toda escritura exige cabecera propia y origen válido. */
export const auth: MW = async (c, next) => {
  const bearer = c.req.header('authorization')?.match(/^Bearer ([\w-]{40,})$/)?.[1]
  const token = bearer ?? getCookie(c, COOKIE) ?? getCookie(c, DEV_COOKIE)
  if (!token) throw new Fail(401, 'unauthenticated')
  const r = await one(c, `SELECT s.id sid, s.org_id, s.mfa, s.expires_at, u.id, u.email, u.name, u.lang, u.is_admin, u.totp_on, u.disabled, u.last_seen FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id=?`, await sha(token))
  if (!r || r.expires_at < now() || r.disabled) throw new Fail(401, 'unauthenticated')
  c.set('user', { id: r.id, email: r.email, name: r.name, lang: r.lang, is_admin: r.is_admin, totp_on: r.totp_on }); c.set('sid', r.sid); c.set('mfa', !!r.mfa)
  if (now() - r.last_seen > 36e5) later(c, q(c, 'UPDATE users SET last_seen=? WHERE id=?', now(), r.id), q(c, 'UPDATE sessions SET expires_at=? WHERE id=?', now() + 30 * 864e5, r.sid))
  if (r.org_id) {
    const o = await one(c, 'SELECT o.*, m.role, m.perms, m.branch_id FROM orgs o JOIN members m ON m.org_id=o.id WHERE o.id=? AND m.user_id=?', r.org_id, r.id)
    if (o && !o.disabled) {
      const { role, perms, branch_id, ...org } = o
      c.set('org', org); c.set('role', role); c.set('branch', branch_id)
      const plan = await effectivePlan(c, org)
      c.set('plan', plan)
      // sin plan de equipo, solo el propietario conserva acceso de escritura; los demás quedan en lectura
      c.set('perms', role !== 'owner' && !plan.features.includes('team') ? ['all_records'] : permsOf(role, plan.features.includes('permissions') ? perms : null))
    }
  }
  await next()
}
export const org: MW = async (c, next) => { if (!c.get('org')) throw new Fail(403, 'no_org'); await next() }
export const can = (p: Perm): MW => async (c, next) => { need(c, p); await next() }
export const need = (c: C, p: Perm) => { if (!c.get('perms')?.includes(p)) throw new Fail(403, 'forbidden', { perm: p }) }
export const has = (c: C, p: Perm) => !!c.get('perms')?.includes(p)
export const feature = (f: Feature): MW => async (c, next) => { needFeature(c, f); await next() }
export const needFeature = (c: C, f: Feature) => { if (!c.get('plan').features.includes(f)) throw new Fail(402, 'upgrade', { feature: f }) }
export const hasFeature = (c: C, f: Feature) => c.get('plan').features.includes(f)
export const settingsOf = (o: { settings: string }) => JSON.parse(o.settings || '{}') as Record<string, any>

/** Token de enlace privado: derivado con HMAC, así no se guarda en la base y puede volver a mostrarse. */
export const linkToken = async (c: { env: Env }, id: string) => `${id}.${b64u((await hmac(secret(c), 'link:' + id)).slice(0, 24))}`
export async function linkFromToken(c: C, token: string) {
  const [id, sig] = token.split('.')
  if (!id || !sig || !/^[\w-]{10,40}$/.test(id) || !same(token, await linkToken(c, id))) throw new Fail(404, 'not_found')
  const l = await one(c, 'SELECT * FROM links WHERE id=?', id)
  if (!l) throw new Fail(404, 'not_found')
  if (l.revoked) throw new Fail(410, 'revoked')
  if (l.expires_at && l.expires_at < now()) throw new Fail(410, 'link_expired')
  return l
}
export async function ensureLink(c: C, kind: 'quote' | 'invoice', ref: string) {
  const o = c.get('org').id
  let l = await one(c, 'SELECT * FROM links WHERE org_id=? AND ref_kind=? AND ref_id=? AND revoked=0 AND (expires_at IS NULL OR expires_at>?) ORDER BY created_at DESC', o, kind, ref, now())
  if (!l) {
    const days = Number(settingsOf(c.get('org')).linkDays ?? 90)
    l = { id: b64u(rand(12)), expires_at: days > 0 ? now() + days * 864e5 : null }
    await run(c, 'INSERT INTO links (id,org_id,ref_kind,ref_id,expires_at,created_at) VALUES (?,?,?,?,?,?)', l.id, o, kind, ref, l.expires_at, now())
  }
  return { id: l.id as string, url: `${new URL(c.req.url).origin}/p/${await linkToken(c, l.id)}`, expires_at: l.expires_at as number | null, views: l.views ?? 0 }
}
export async function sendMail(c: { env: Env }, to: string, subject: string, text: string): Promise<boolean> {
  if (!c.env.RESEND_KEY || !c.env.MAIL_FROM) return false
  const r = await fetch(c.env.MAIL_API ?? 'https://api.resend.com/emails', { method: 'POST', headers: { authorization: `Bearer ${c.env.RESEND_KEY}`, 'content-type': 'application/json' }, body: JSON.stringify({ from: c.env.MAIL_FROM, to: [to], subject, text }) })
  if (!r.ok) console.error('mail', r.status)
  return r.ok
}
