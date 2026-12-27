import { Hono } from 'hono'
import { setCookie, deleteCookie } from 'hono/cookie'
import { all, audit, auth, b64u, body, C, clearPlans, COOKIE, country, DEV_COOKIE, EMAIL, Env, Fail, getPlans, hmac, ID, later, limit, now, one, q, rand, run, S, same, secret, settingsOf, sha, track, uid, Vars } from './core.ts'
import { mailOn, sendMail } from './vault.ts'
import { permsOf } from '../shared/plans.ts'
import { t } from '../shared/i18n.ts'

export const TERMS_VERSION = '2026-12-24'
const r = new Hono<{ Bindings: Env; Variables: Vars }>()

/**
 * Contraseñas: el navegador aplica PBKDF2-SHA256 (600 000 iteraciones) y envía la clave derivada; el servidor guarda
 * HMAC(pimienta, sal || clave). Así el costo computacional no recae en los 10 ms de CPU del plan gratuito y
 * una filtración de la base exige, por cada intento, 600 000 iteraciones más el secreto del servidor.
 */
const KEY = (v: any) => { if (typeof v !== 'string' || !/^[0-9a-f]{64}$/.test(v)) throw new Fail(400, 'invalid', { field: 'password' }); return v }
const pw = async (c: C, salt: string, key: string) => b64u(await hmac(secret(c), `pw:${salt}:${key}`))
async function newPw(c: C, key: string) { const salt = b64u(rand(16)); return { salt, hash: await pw(c, salt, key) } }
const ALPH = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const code = (n: number) => [...rand(n)].map((x) => ALPH[x % 31]).join('')
const recovery = () => code(24).match(/.{4}/g)!.join('-')
const normCode = (s: any) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '')

async function openSession(c: C, userId: string, orgId: string | null, mfa: boolean) {
  const token = b64u(rand(32)), exp = now() + 30 * 864e5
  await run(c, 'INSERT INTO sessions (id,user_id,org_id,created_at,expires_at,ua,mfa) VALUES (?,?,?,?,?,?,?)', await sha(token), userId, orgId, now(), exp, (c.req.header('user-agent') ?? '').slice(0, 200), mfa)
  if (c.req.header('x-qp-native')) return { token }
  const https = new URL(c.req.url).protocol === 'https:'
  setCookie(c, https ? COOKIE : DEV_COOKIE, token, { httpOnly: true, secure: https, sameSite: 'Lax', path: '/', expires: new Date(exp) })
  return {}
}
export async function createOrg(c: C, userId: string, name: string, settings: object, ref?: string | null) {
  const id = uid(), by = ref ? await one(c, 'SELECT id FROM orgs WHERE ref_code=?', ref) : null
  return { id, stmts: [
    q(c, 'INSERT INTO orgs (id,name,settings,ref_code,referred_by,country,created_at) VALUES (?,?,?,?,?,?,?)', id, name, JSON.stringify(settings), code(8), by?.id ?? null, country(c), now()),
    q(c, "INSERT INTO members (org_id,user_id,role,created_at) VALUES (?,?,'owner',?)", id, userId, now()),
  ] }
}
export const defaultSettings = (lang: string, currency = 'USD', tz = 'UTC') => ({
  lang, currency, tz, taxes: [], color: '#0E7C5A', template: 'minimal', terms: '', paymentTerms: '', warranty: '', expiryDays: 30, linkDays: 90, targetPct: '20', overheadPct: '0', payMethods: '',
  prefix: { quote: 'Q-', invoice: 'F-' },
  auto: { followup: true, followupDays: 3, expiring: true, overdue: true, inactive: true, inactiveDays: 90, report: true, autoInvoice: false, emailClients: false },
})

r.post('/register', async (c) => {
  await limit(c, 'reg', 8, 3600)
  const b = await body(c)
  const email = EMAIL(b.email)!, name = S(b.name, 100, 'name', true)!, key = KEY(b.key), lang = b.lang === 'en' ? 'en' : 'es'
  if (b.terms !== true) throw new Fail(400, 'invalid', { field: 'terms' })
  if (await one(c, 'SELECT 1 FROM users WHERE email=?', email)) throw new Fail(409, 'email_taken')
  const p = await newPw(c, key), rec = recovery(), id = uid()
  const stmts = [q(c, 'INSERT INTO users (id,email,name,lang,pw_salt,pw_hash,recovery_hash,country,created_at,last_seen,terms_version) VALUES (?,?,?,?,?,?,?,?,?,?,?)', id, email, name, lang, p.salt, p.hash, await sha(normCode(rec)), country(c), now(), now(), TERMS_VERSION)]
  let orgId: string
  if (b.invite) {
    const inv = await invite(c, b.invite)
    if (inv.data.email !== email) throw new Fail(403, 'invite_email')
    await seats(c, inv.org_id); orgId = inv.org_id; stmts.push(...joinStmts(c, inv, id))
  } else {
    const cur = /^[A-Z]{3}$/.test(b.currency ?? '') ? b.currency : 'USD'
    const o = await createOrg(c, id, S(b.org, 120, 'org') ?? name, defaultSettings(lang, cur, S(b.tz, 60, 'tz') ?? 'UTC'), S(b.ref, 16, 'ref'))
    orgId = o.id; stmts.push(...o.stmts)
  }
  stmts.push(track(c, 'register_done'))
  await c.env.DB.batch(stmts)
  return c.json({ ok: true, recovery: rec, ...(await openSession(c, id, orgId, false)) })
})

r.post('/login', async (c) => {
  const b = await body(c), email = EMAIL(b.email)!, key = KEY(b.key)
  await limit(c, 'login-ip', 40, 900); await limit(c, 'login', 10, 900, email)
  const u = await one(c, 'SELECT * FROM users WHERE email=?', email)
  const ok = same(await pw(c, u?.pw_salt ?? 'x', key), u?.pw_hash ?? 'y')
  if (!u || !ok || u.disabled) throw new Fail(401, 'bad_login')
  if (u.totp_on) {
    if (!b.totp) throw new Fail(401, 'need_totp')
    await useTotp(c, u, b.totp)
  }
  const m = await one(c, 'SELECT org_id FROM members WHERE user_id=? ORDER BY created_at LIMIT 1', u.id)
  if (b.invite) await acceptInvite(c, b.invite, u)
  return c.json({ ok: true, ...(await openSession(c, u.id, m?.org_id ?? null, !!u.totp_on)) })
})
r.post('/logout', auth, async (c) => {
  await run(c, 'DELETE FROM sessions WHERE id=?', c.get('sid'))
  deleteCookie(c, COOKIE, { path: '/', secure: true }); deleteCookie(c, DEV_COOKIE, { path: '/' })
  return c.json({ ok: true })
})

/* Recuperación: con el código entregado al registrarse (siempre disponible) o por correo (si hay proveedor configurado) */
async function resetPw(c: C, userId: string, key: string) {
  const p = await newPw(c, key), rec = recovery()
  await c.env.DB.batch([
    q(c, 'UPDATE users SET pw_salt=?,pw_hash=?,recovery_hash=? WHERE id=?', p.salt, p.hash, await sha(normCode(rec)), userId),
    q(c, 'DELETE FROM sessions WHERE user_id=?', userId), q(c, "DELETE FROM tokens WHERE user_id=? AND kind='reset'", userId),
    q(c, "INSERT INTO audit (user_id,action,created_at) VALUES (?,'password_reset',?)", userId, now()),
  ])
  return rec
}
r.post('/recover', async (c) => {
  const b = await body(c), email = EMAIL(b.email)!, key = KEY(b.key)
  await limit(c, 'rec-ip', 20, 3600); await limit(c, 'rec', 6, 3600, email)
  const u = await one(c, 'SELECT id,recovery_hash,disabled FROM users WHERE email=?', email)
  if (!same(await sha(normCode(b.code)), u?.recovery_hash ?? '') || u.disabled) throw new Fail(401, 'bad_code')
  return c.json({ ok: true, recovery: await resetPw(c, u.id, key) })
})
r.post('/forgot', async (c) => {
  await limit(c, 'forgot', 5, 3600)
  const email = EMAIL((await body(c)).email)!
  if (!(await mailOn(c))) return c.json({ ok: true, email: false })
  const u = await one(c, 'SELECT id,lang FROM users WHERE email=? AND disabled=0', email)
  if (u) {
    const tok = b64u(rand(32))
    await run(c, "INSERT INTO tokens (hash,kind,user_id,data,expires_at) VALUES (?,'reset',?,?,?)", await sha(tok), u.id, email, now() + 36e5)
    const url = `${new URL(c.req.url).origin}/app/reset?token=${tok}&email=${encodeURIComponent(email)}`
    c.executionCtx.waitUntil(sendMail(c, email, t(u.lang, 'Restablece tu contraseña de QuotePro'), t(u.lang, 'Abre este enlace para crear una contraseña nueva (vence en 1 hora):') + `\n\n${url}`))
  }
  return c.json({ ok: true, email: true })
})
r.post('/reset', async (c) => {
  await limit(c, 'reset', 10, 3600)
  const b = await body(c), key = KEY(b.key)
  const tk = await one(c, "DELETE FROM tokens WHERE hash=? AND kind='reset' RETURNING *", await sha(String(b.token ?? '')))
  if (!tk || tk.expires_at < now() || tk.data !== EMAIL(b.email)) throw new Fail(401, 'bad_code')
  return c.json({ ok: true, recovery: await resetPw(c, tk.user_id, key) })
})
const checkPw = async (c: C, key: any) => {
  await limit(c, 'pwcheck', 10, 900, c.get('user').id)
  const u = await one(c, 'SELECT * FROM users WHERE id=?', c.get('user').id)
  if (!same(await pw(c, u.pw_salt, KEY(key)), u.pw_hash)) throw new Fail(403, 'bad_password')
  return u
}
r.post('/password', auth, async (c) => {
  const b = await body(c); await checkPw(c, b.old)
  const p = await newPw(c, KEY(b.key))
  await c.env.DB.batch([q(c, 'UPDATE users SET pw_salt=?,pw_hash=? WHERE id=?', p.salt, p.hash, c.get('user').id), q(c, 'DELETE FROM sessions WHERE user_id=? AND id<>?', c.get('user').id, c.get('sid')), audit(c, 'password_change')])
  return c.json({ ok: true })
})
r.post('/recovery', auth, async (c) => {
  await checkPw(c, (await body(c)).key)
  const rec = recovery()
  await run(c, 'UPDATE users SET recovery_hash=? WHERE id=?', await sha(normCode(rec)), c.get('user').id)
  return c.json({ recovery: rec })
})

/* TOTP (RFC 6238) */
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const b32 = (u: Uint8Array) => { let bits = '', o = ''; for (const x of u) bits += x.toString(2).padStart(8, '0'); for (let i = 0; i + 5 <= bits.length; i += 5) o += B32[parseInt(bits.slice(i, i + 5), 2)]; return o }
const unb32 = (s: string) => { let bits = ''; for (const ch of s) bits += B32.indexOf(ch).toString(2).padStart(5, '0'); return new Uint8Array(bits.match(/.{8}/g)!.map((x) => parseInt(x, 2))) }
export async function totpAt(secretB32: string, step: number) {
  const m = new Uint8Array(8); new DataView(m.buffer).setBigUint64(0, BigInt(step))
  const h = await hmac(unb32(secretB32), m, 'SHA-1'), o = h[19] & 15
  return String((((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1e6).padStart(6, '0')
}
async function useTotp(c: C, u: any, given: any) {
  await limit(c, 'totp', 8, 900, u.id)
  const step = Math.floor(now() / 30000), g = String(given).replace(/\s/g, '')
  for (const s of [step, step - 1, step + 1]) if (s > u.totp_last && same(g, await totpAt(u.totp_secret, s))) { await run(c, 'UPDATE users SET totp_last=? WHERE id=?', s, u.id); return }
  throw new Fail(401, 'bad_totp')
}
r.post('/2fa/setup', auth, async (c) => {
  const u = await checkPw(c, (await body(c)).key)
  if (u.totp_on) throw new Fail(409, 'already_on')
  const s = b32(rand(20))
  await run(c, 'UPDATE users SET totp_secret=? WHERE id=?', s, u.id)
  return c.json({ secret: s, uri: `otpauth://totp/QuotePro:${encodeURIComponent(u.email)}?secret=${s}&issuer=QuotePro` })
})
r.post('/2fa/enable', auth, async (c) => {
  const u = await one(c, 'SELECT * FROM users WHERE id=?', c.get('user').id)
  if (!u.totp_secret || u.totp_on) throw new Fail(409, 'no_setup')
  await useTotp(c, u, (await body(c)).totp)
  await c.env.DB.batch([q(c, 'UPDATE users SET totp_on=1 WHERE id=?', u.id), q(c, 'UPDATE sessions SET mfa=1 WHERE id=?', c.get('sid')), q(c, 'DELETE FROM sessions WHERE user_id=? AND id<>?', u.id, c.get('sid')), audit(c, '2fa_on')])
  return c.json({ ok: true })
})
r.post('/2fa/disable', auth, async (c) => {
  const b = await body(c), u = await checkPw(c, b.key)
  await useTotp(c, u, b.totp)
  await c.env.DB.batch([q(c, 'UPDATE users SET totp_on=0,totp_secret=NULL WHERE id=?', u.id), audit(c, '2fa_off')])
  return c.json({ ok: true })
})

r.get('/me', auth, async (c) => {
  const u = c.get('user'), o = c.get('org')
  const orgs = await all(c, 'SELECT o.id,o.name,m.role FROM members m JOIN orgs o ON o.id=m.org_id WHERE m.user_id=? AND o.disabled=0', u.id)
  if (!o) return c.json({ user: { ...u, mfa: c.get('mfa') }, orgs, org: null })
  const ym = new Date().toISOString().slice(0, 7)
  const [us, un] = await Promise.all([one(c, 'SELECT quotes FROM usage_month WHERE org_id=? AND ym=?', o.id, ym), one(c, 'SELECT count(*) n FROM notifications WHERE org_id=? AND read=0', o.id)])
  return c.json({
    user: { ...u, mfa: c.get('mfa') }, orgs, role: c.get('role'), perms: c.get('perms'), branch: c.get('branch'), plan: c.get('plan'), usage: { quotes: us?.quotes ?? 0 }, unread: un.n, mail: await mailOn(c),
    org: { id: o.id, name: o.name, settings: settingsOf(o), logo: o.logo_file, onboarded: !!o.onboarded, ref_code: o.ref_code, plan: o.plan, plan_status: o.plan_status, plan_source: o.plan_source, plan_until: o.plan_until, cancel_at_end: !!o.cancel_at_end, billing_cycle: o.billing_cycle, stripe: !!o.stripe_sub },
  })
})
r.put('/me', auth, async (c) => {
  const b = await body(c)
  await run(c, 'UPDATE users SET name=?, lang=? WHERE id=?', S(b.name, 100, 'name', true), b.lang === 'en' ? 'en' : 'es', c.get('user').id)
  return c.json({ ok: true })
})
r.get('/sessions', auth, async (c) => c.json((await all(c, 'SELECT id,ua,created_at,expires_at FROM sessions WHERE user_id=? AND expires_at>? ORDER BY created_at DESC', c.get('user').id, now())).map((s) => ({ ...s, id: undefined, current: s.id === c.get('sid') }))))
r.post('/sessions/revoke', auth, async (c) => { await run(c, 'DELETE FROM sessions WHERE user_id=? AND id<>?', c.get('user').id, c.get('sid')); return c.json({ ok: true }) })
r.post('/switch', auth, async (c) => {
  const id = ID((await body(c)).org)
  if (!(await one(c, 'SELECT 1 FROM members WHERE org_id=? AND user_id=?', id, c.get('user').id))) throw new Fail(404, 'not_found')
  await run(c, 'UPDATE sessions SET org_id=? WHERE id=?', id, c.get('sid')); return c.json({ ok: true })
})
r.post('/org', auth, async (c) => { // una empresa nueva para un usuario que se quedó sin ninguna
  if (c.get('org')) throw new Fail(409, 'has_org')
  const b = await body(c), o = await createOrg(c, c.get('user').id, S(b.name, 120, 'name', true)!, defaultSettings(c.get('user').lang))
  await c.env.DB.batch([...o.stmts, q(c, 'UPDATE sessions SET org_id=? WHERE id=?', o.id, c.get('sid'))]); return c.json({ ok: true })
})

/* Invitaciones */
async function invite(c: C, token: string) {
  const i = await one(c, "SELECT * FROM tokens WHERE hash=? AND kind='invite'", await sha(String(token)))
  if (!i || i.expires_at < now()) throw new Fail(410, 'invite_invalid')
  return { ...i, data: JSON.parse(i.data) }
}
export async function seats(c: C, orgId: string, extra = 0) {
  const o = await one(c, 'SELECT * FROM orgs WHERE id=?', orgId), { effectivePlan } = await import('./core.ts'), plan = await effectivePlan(c, o)
  if (!plan.features.includes('team')) throw new Fail(402, 'upgrade', { feature: 'team' })
  const n = await one(c, 'SELECT count(*) n FROM members WHERE org_id=?', orgId)
  if (n.n + extra >= plan.limits.users) throw new Fail(402, 'limit_users', { max: plan.limits.users })
}
const joinStmts = (c: C, inv: any, userId: string) => [
  q(c, 'INSERT INTO members (org_id,user_id,role,branch_id,created_at) VALUES (?,?,?,?,?) ON CONFLICT DO NOTHING', inv.org_id, userId, inv.data.role, inv.data.branch ?? null, now()),
  q(c, 'DELETE FROM tokens WHERE hash=?', inv.hash),
]
async function acceptInvite(c: C, token: string, u: { id: string; email: string }) {
  const inv = await invite(c, token)
  if (inv.data.email !== u.email) throw new Fail(403, 'invite_email')
  await seats(c, inv.org_id); await c.env.DB.batch(joinStmts(c, inv, u.id)); return inv.org_id
}
r.get('/invite/:token', async (c) => {
  await limit(c, 'inv', 30, 600)
  const i = await invite(c, c.req.param('token')), o = await one(c, 'SELECT name FROM orgs WHERE id=?', i.org_id)
  return c.json({ org: o.name, email: i.data.email, role: i.data.role })
})
r.post('/invite/accept', auth, async (c) => {
  const orgId = await acceptInvite(c, (await body(c)).token, c.get('user'))
  await run(c, 'UPDATE sessions SET org_id=? WHERE id=?', orgId, c.get('sid')); return c.json({ ok: true })
})

/* Eliminación de cuenta: borra usuario y las empresas donde es único propietario */
r.post('/delete', auth, async (c) => {
  const b = await body(c); const u = await checkPw(c, b.key)
  const owned = await all(c, "SELECT o.id,o.plan,o.stripe_sub,o.cancel_at_end FROM members m JOIN orgs o ON o.id=m.org_id WHERE m.user_id=? AND m.role='owner'", u.id)
  if (owned.some((o) => o.stripe_sub && !o.cancel_at_end)) throw new Fail(409, 'cancel_subscription_first')
  const st: D1PreparedStatement[] = []
  for (const o of owned) st.push(...deleteOrgStmts(c, o.id))
  st.push(q(c, 'DELETE FROM users WHERE id=?', u.id), q(c, "UPDATE support SET user_id=NULL,email=NULL,name=NULL WHERE user_id=?", u.id), q(c, 'DELETE FROM audit WHERE user_id=?', u.id), track(c, 'account_deleted'))
  await c.env.DB.batch(st)
  deleteCookie(c, COOKIE, { path: '/', secure: true }); deleteCookie(c, DEV_COOKIE, { path: '/' })
  return c.json({ ok: true })
})
/** Orden explícito para respetar las claves foráneas compuestas. */
export const deleteOrgStmts = (c: C, id: string) => [
  ...['tasks', 'payments', 'invoices', 'quote_versions', 'quotes', 'events', 'links', 'clients', 'catalog', 'files', 'templates', 'notifications', 'reports', 'usage_month', 'audit', 'tokens', 'credits', 'members', 'sessions', 'branches'].map((tb) => q(c, `DELETE FROM ${tb} WHERE org_id=?`, id)),
  q(c, 'UPDATE saas_payments SET org_id=NULL WHERE org_id=?', id), q(c, 'UPDATE support SET org_id=NULL WHERE org_id=?', id), q(c, 'UPDATE cancellations SET org_id=NULL WHERE org_id=?', id), q(c, 'DELETE FROM orgs WHERE id=?', id),
]
/* Alta única del CEO: exige el código secreto del servidor, 2FA activo y que no exista otro administrador */
r.post('/claim-admin', auth, async (c) => {
  await limit(c, 'claim', 5, 3600)
  const b = await body(c), want = c.env.ADMIN_SETUP_CODE
  if (!want || want.length < 12) throw new Fail(503, 'not_configured')
  if (!same(await sha(String(b.code ?? '')), await sha(want))) throw new Fail(403, 'bad_code')
  if (!c.get('user').totp_on || !c.get('mfa')) throw new Fail(403, 'need_2fa')
  const x = await run(c, 'UPDATE users SET is_admin=1 WHERE id=? AND NOT EXISTS (SELECT 1 FROM users WHERE is_admin=1)', c.get('user').id)
  if (!x.meta.changes) throw new Fail(409, 'admin_exists')
  await audit(c, 'admin_claimed').run(); clearPlans(); return c.json({ ok: true })
})
export { getPlans, permsOf, later }
export default r
