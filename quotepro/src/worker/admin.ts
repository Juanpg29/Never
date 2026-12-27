import { Hono } from 'hono'
import { all, audit, auth, body, clearPlans, Env, Fail, getPlans, ID, INT, MW, now, one, q, run, S, uid, Vars } from './core.ts'
import { FEATURES } from '../shared/plans.ts'
import { addDays, isoDay } from '../shared/quote.ts'
import { insights } from '../shared/insights.ts'
import { referralCredit } from './billing.ts'
import connect from './connect.ts'

const r = new Hono<{ Bindings: Env; Variables: Vars }>()
/** Permiso independiente del rol en cualquier empresa: marca is_admin + sesión iniciada con segundo factor. */
const admin: MW = async (c, next) => { const u = c.get('user'); if (!u.is_admin) throw new Fail(404, 'not_found'); if (!u.totp_on || !c.get('mfa')) throw new Fail(403, 'need_2fa'); await next() }
r.use('*', auth, admin)
r.route('/connect', connect)
const LIVE = "plan<>'free' AND plan_status IN ('active','trialing','past_due') AND (plan_until IS NULL OR plan_until>?1-259200000)"

r.get('/overview', async (c) => {
  const t = now(), d30 = t - 30 * 864e5, day30 = addDays(isoDay(), -30)
  const [u, o, s, pay, months, countries, events, prevEvents, funnel, errs, sup, costs, pv, sources, cancels, storage] = await Promise.all([
    one(c, 'SELECT count(*) total, coalesce(sum(last_seen>?1),0) active30, coalesce(sum(last_seen>?2),0) active7, coalesce(sum(created_at>?1),0) new30, coalesce(sum(created_at>?3 AND created_at<=?1),0) prev30 FROM users', d30, t - 7 * 864e5, t - 60 * 864e5),
    one(c, `SELECT count(*) total, coalesce(sum(${LIVE}),0) paid, coalesce(sum(CASE WHEN ${LIVE} THEN mrr END),0) mrr, coalesce(sum(${LIVE} AND plan_source='manual' AND mrr=0),0) gifted, coalesce(sum(canceled_at>?2),0) canceled30, coalesce(sum(paid_since IS NOT NULL),0) ever_paid, coalesce(sum(paid_since IS NOT NULL AND paid_since<?2 AND (canceled_at IS NULL OR canceled_at>?2)),0) base30 FROM orgs`, t, d30),
    all(c, `SELECT plan,count(*) n FROM orgs WHERE ${LIVE} OR plan='free' GROUP BY plan`, t),
    one(c, 'SELECT coalesce(sum(amount),0) total, coalesce(sum(fee),0) fees, coalesce(sum(CASE WHEN created_at>? THEN amount END),0) d30 FROM saas_payments', d30),
    all(c, "SELECT ym,sum(rev) collected,sum(cost) cost,sum(reg) signups FROM (SELECT strftime('%Y-%m',created_at/1000,'unixepoch') ym,amount-fee rev,0 cost,0 reg FROM saas_payments UNION ALL SELECT ym,0,amount,0 FROM costs UNION ALL SELECT strftime('%Y-%m',created_at/1000,'unixepoch'),0,0,1 FROM orgs) GROUP BY ym ORDER BY ym DESC LIMIT 13"),
    all(c, "SELECT coalesce(country,'?') country,count(*) n FROM users GROUP BY country ORDER BY n DESC LIMIT 20"),
    all(c, 'SELECT event,sum(n) n,sum(total) total FROM usage WHERE day>=? GROUP BY event ORDER BY n DESC', day30),
    all(c, 'SELECT event,sum(n) n,sum(total) total FROM usage WHERE day>=? AND day<? GROUP BY event', addDays(day30, -30), day30),
    one(c, `SELECT count(*) signup, coalesce(sum(onboarded),0) onboarded, coalesce(sum(EXISTS(SELECT 1 FROM quotes q WHERE q.org_id=o.id)),0) quoted, coalesce(sum(EXISTS(SELECT 1 FROM quotes q WHERE q.org_id=o.id AND q.sent_at IS NOT NULL)),0) sent, coalesce(sum(EXISTS(SELECT 1 FROM quotes q WHERE q.org_id=o.id AND q.status='accepted')),0) won, coalesce(sum(paid_since IS NOT NULL),0) paid FROM orgs o`),
    all(c, "SELECT * FROM errors WHERE status='open' ORDER BY last_at DESC LIMIT 30"), all(c, "SELECT kind,count(*) n FROM support WHERE status='open' GROUP BY kind"),
    one(c, 'SELECT coalesce(sum(amount),0) total FROM costs'), all(c, 'SELECT path,sum(n) n FROM pageviews WHERE day>=? GROUP BY path ORDER BY n DESC LIMIT 25', day30), all(c, 'SELECT source,sum(n) n FROM pageviews WHERE day>=? GROUP BY source ORDER BY n DESC LIMIT 15', day30),
    all(c, 'SELECT reason,count(*) n FROM cancellations GROUP BY reason ORDER BY n DESC'), one(c, 'SELECT coalesce(sum(size),0) n FROM files'),
  ])
  const data = { users: u, orgs: o, plans: s, payments: pay, months: months.reverse(), countries, events, prevEvents, funnel, errors: errs, support: sup, costs, pages: pv, sources, cancellations: cancels, storage: storage.n, arr: o.mrr * 12, churn30: o.base30 ? Math.round((o.canceled30 / o.base30) * 1000) / 10 : null, conversion: o.total ? Math.round((o.ever_paid / o.total) * 1000) / 10 : null }
  return c.json({ ...data, insights: insights(data) })
})
r.get('/orgs', async (c) => { const s = `%${(c.req.query('q') ?? '').slice(0, 60)}%`; return c.json(await all(c, `SELECT o.id,o.name,o.plan,o.plan_status,o.plan_source,o.plan_until,o.mrr,o.country,o.created_at,o.disabled,u.email owner,(SELECT count(*) FROM members m WHERE m.org_id=o.id) members,(SELECT count(*) FROM quotes q WHERE q.org_id=o.id) quotes,(SELECT max(last_seen) FROM users x JOIN members m ON m.user_id=x.id WHERE m.org_id=o.id) seen FROM orgs o LEFT JOIN members mo ON mo.org_id=o.id AND mo.role='owner' LEFT JOIN users u ON u.id=mo.user_id WHERE o.name LIKE ?1 OR u.email LIKE ?1 ORDER BY o.created_at DESC LIMIT 200`, s)) })
/** Plan manual: cortesía (0) o pago recibido fuera de Stripe, que queda registrado como ingreso real. */
r.post('/orgs/:id/plan', async (c) => {
  const id = ID(c.req.param('id')), b = await body(c), plan = (await getPlans(c)).find((p) => p.id === b.plan), o = await one(c, 'SELECT * FROM orgs WHERE id=?', id)
  if (!o || !plan) throw new Fail(404, 'not_found')
  if (o.stripe_sub || (o.plan !== 'free' && ['apple', 'google'].includes(o.plan_source))) throw new Fail(409, 'has_subscription')
  if (plan.id === 'free') await run(c, "UPDATE orgs SET plan='free',plan_status='active',plan_source='free',plan_until=NULL,mrr=0,canceled_at=CASE WHEN paid_since IS NOT NULL THEN ? END WHERE id=?", now(), id)
  else {
    const months = INT(b.months, 'months', 1, 36), amount = INT(b.amount ?? 0, 'amount', 0, 1e8), pid = uid(), from = o.plan === plan.id && o.plan_until > now() ? o.plan_until : now(), d = new Date(from); d.setUTCMonth(d.getUTCMonth() + months)
    await c.env.DB.batch([q(c, "UPDATE orgs SET plan=?,plan_status='active',plan_source='manual',plan_until=?,billing_cycle='month',mrr=?,cancel_at_end=0,canceled_at=NULL,paid_since=CASE WHEN ?>0 THEN coalesce(paid_since,?) ELSE paid_since END WHERE id=?", plan.id, d.getTime(), Math.round(amount / months), amount, now(), id), ...(amount ? [q(c, "INSERT INTO saas_payments (id,org_id,amount,source,note,created_at) VALUES (?,?,?,'manual',?,?)", pid, id, amount, S(b.note, 200, 'note'), now())] : [])])
    if (amount) await referralCredit(c, id, pid, amount)
  }
  await audit(c, 'admin_plan', id, { plan: plan.id, months: b.months, amount: b.amount }).run(); return c.json({ ok: true })
})
r.post('/orgs/:id/disabled', async (c) => { const id = ID(c.req.param('id')), v = !!(await body(c)).disabled; await c.env.DB.batch([q(c, 'UPDATE orgs SET disabled=? WHERE id=?', v, id), audit(c, 'admin_org_disabled', id, { v })]); return c.json({ ok: true }) })
r.get('/users', async (c) => c.json(await all(c, 'SELECT id,email,name,country,created_at,last_seen,disabled,is_admin,totp_on FROM users WHERE email LIKE ?1 OR name LIKE ?1 ORDER BY created_at DESC LIMIT 200', `%${(c.req.query('q') ?? '').slice(0, 60)}%`)))
r.post('/users/:id', async (c) => {
  const id = ID(c.req.param('id')), b = await body(c)
  if (id === c.get('user').id) throw new Fail(403, 'forbidden')
  await c.env.DB.batch([q(c, 'UPDATE users SET disabled=?,is_admin=? WHERE id=?', !!b.disabled, !!b.is_admin, id), ...(b.disabled ? [q(c, 'DELETE FROM sessions WHERE user_id=?', id)] : []), audit(c, 'admin_user', id, { disabled: !!b.disabled, is_admin: !!b.is_admin })]); return c.json({ ok: true })
})
r.get('/plans', async (c) => { clearPlans(); return c.json(await getPlans(c)) })
r.put('/plans/:id', async (c) => {
  const b = await body(c), l = b.limits ?? {}, id = ID(c.req.param('id'))
  const limits = Object.fromEntries((['quotes', 'users', 'branches', 'storage_mb', 'catalog'] as const).map((k) => [k, INT(l[k], k, 0, 1e7)]))
  const x = await run(c, 'UPDATE plans SET name=?,price_month=?,price_year=?,limits=?,features=?,active=? WHERE id=?', S(b.name, 40, 'name', true), id === 'free' ? 0 : INT(b.price_month, 'price_month', 0, 1e7), id === 'free' ? 0 : INT(b.price_year, 'price_year', 0, 1e8), JSON.stringify(limits), JSON.stringify(FEATURES.filter((f) => b.features?.includes(f))), id === 'free' || !!b.active, id)
  if (!x.meta.changes) throw new Fail(404, 'not_found')
  clearPlans(); await audit(c, 'admin_plan_edit', id).run(); return c.json({ ok: true })
})
r.get('/promos', async (c) => c.json(await all(c, 'SELECT * FROM promos ORDER BY created_at DESC')))
r.put('/promos/:code', async (c) => {
  const b = await body(c), code = c.req.param('code').toUpperCase(); if (!/^[A-Z0-9]{3,20}$/.test(code)) throw new Fail(400, 'invalid', { field: 'code' })
  await run(c, 'INSERT INTO promos (code,percent,months,max_uses,expires_at,active,created_at) VALUES (?1,?2,?3,?4,?5,?6,?7) ON CONFLICT(code) DO UPDATE SET percent=?2,months=?3,max_uses=?4,expires_at=?5,active=?6', code, INT(b.percent, 'percent', 1, 100), INT(b.months, 'months', 1, 36), b.max_uses ? INT(b.max_uses, 'max_uses', 1, 1e6) : null, b.expires_at ? INT(b.expires_at, 'expires_at', 0, 1e14) : null, b.active !== false, now()); return c.json({ ok: true })
})
r.get('/industries', async (c) => c.json((await all(c, 'SELECT * FROM industries ORDER BY sort')).map((x) => ({ ...x, data: JSON.parse(x.data) }))))
r.put('/industries/:id', async (c) => {
  const b = await body(c), d = b.data, bi = (v: any, f: string, max = 5000) => ({ es: S(v?.es, max, f, true), en: S(v?.en, max, f, true) })
  if (!d || !Array.isArray(d.items) || d.items.length > 60) throw new Fail(400, 'invalid', { field: 'items' })
  const slug = (v: any) => { if (!/^[a-z0-9-]{2,60}$/.test(v ?? '')) throw new Fail(400, 'invalid', { field: 'slug' }); return v }
  const list = (v: any, f: string) => (Array.isArray(v) ? v.slice(0, 12).map((x) => bi(x, f, 600)) : [])
  const clean = { name: bi(d.name, 'name', 60), slug: { es: slug(d.slug?.es), en: slug(d.slug?.en) }, icon: S(d.icon, 8, 'icon') ?? '', intro: bi(d.intro, 'intro'), include: list(d.include, 'include'), mistakes: list(d.mistakes, 'mistakes'), warranty: bi(d.warranty, 'warranty'), terms: bi(d.terms, 'terms'), items: d.items.map((i: any) => ({ name: bi(i.name, 'item', 200), kind: ['service', 'material', 'labor', 'other'].includes(i.kind) ? i.kind : 'service', unit: S(i.unit, 20, 'unit') ?? '' })) }
  await run(c, 'INSERT INTO industries (id,data,active,sort) VALUES (?1,?2,?3,?4) ON CONFLICT(id) DO UPDATE SET data=?2,active=?3,sort=?4', ID(c.req.param('id')), JSON.stringify(clean), b.active !== false, Number(b.sort) || 0); return c.json({ ok: true })
})
r.get('/posts', async (c) => c.json(await all(c, 'SELECT * FROM posts ORDER BY updated_at DESC')))
r.put('/posts/:id', async (c) => {
  const b = await body(c); if (!/^[a-z0-9-]{3,90}$/.test(b.slug ?? '')) throw new Fail(400, 'invalid', { field: 'slug' })
  await run(c, 'INSERT INTO posts (id,lang,slug,title,descr,body,alt_id,published,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?9) ON CONFLICT(id) DO UPDATE SET lang=?2,slug=?3,title=?4,descr=?5,body=?6,alt_id=?7,published=?8,updated_at=?9', ID(c.req.param('id')), b.lang === 'en' ? 'en' : 'es', b.slug, S(b.title, 140, 'title', true), S(b.descr, 300, 'descr', true), S(b.body, 40000, 'body', true), b.alt_id ? ID(b.alt_id) : null, !!b.published, now()); return c.json({ ok: true })
})
r.delete('/posts/:id', async (c) => { await run(c, 'DELETE FROM posts WHERE id=?', ID(c.req.param('id'))); return c.json({ ok: true }) })
const CONFIG = ['referral', 'site', 'contact', 'stores', 'google'] as const
r.get('/config', async (c) => c.json(Object.fromEntries((await all(c, 'SELECT * FROM config')).map((x) => [x.key, JSON.parse(x.value)]))))
r.put('/config/:key', async (c) => { const k = c.req.param('key'); if (!CONFIG.includes(k as any)) throw new Fail(404, 'not_found'); const v = JSON.stringify(await body(c)); if (v.length > 20000) throw new Fail(413, 'too_large'); await c.env.DB.batch([q(c, 'INSERT INTO config (key,value) VALUES (?1,?2) ON CONFLICT(key) DO UPDATE SET value=?2', k, v), audit(c, 'admin_config', k)]); return c.json({ ok: true }) })
r.get('/support', async (c) => c.json(await all(c, "SELECT s.*,o.name org FROM support s LEFT JOIN orgs o ON o.id=s.org_id ORDER BY s.status='open' DESC, s.created_at DESC LIMIT 200")))
r.put('/support/:id', async (c) => { const b = await body(c); await run(c, 'UPDATE support SET status=?,reply=?,updated_at=? WHERE id=?', b.status === 'closed' ? 'closed' : 'open', S(b.reply, 5000, 'reply'), now(), ID(c.req.param('id'))); return c.json({ ok: true }) })
r.post('/errors/:hash', async (c) => { await run(c, 'UPDATE errors SET status=? WHERE hash=?', (await body(c)).status === 'open' ? 'open' : 'fixed', ID(c.req.param('hash'))); return c.json({ ok: true }) })
r.get('/costs', async (c) => c.json(await all(c, 'SELECT * FROM costs ORDER BY ym DESC')))
r.post('/costs', async (c) => { const b = await body(c); if (!/^\d{4}-\d{2}$/.test(b.ym ?? '')) throw new Fail(400, 'invalid', { field: 'ym' }); await run(c, 'INSERT INTO costs (id,name,amount,ym,created_at) VALUES (?,?,?,?,?)', uid(), S(b.name, 100, 'name', true), INT(b.amount, 'amount', 1, 1e10), b.ym, now()); return c.json({ ok: true }) })
r.delete('/costs/:id', async (c) => { await run(c, 'DELETE FROM costs WHERE id=?', ID(c.req.param('id'))); return c.json({ ok: true }) })
export default r
