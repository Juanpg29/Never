import { Hono } from 'hono'
import { all, audit, auth, b64u, body, C, can, EMAIL, ensureLink, Env, Fail, feature, has, hasFeature, ID, later, limit, needFeature, now, one, org, q, rand, run, S, settingsOf, sha, track, uid, Vars } from './core.ts'
import { mailOn, sendMail } from './vault.ts'
import { seats } from './auth.ts'
import { cleanChoice, computeProfit, computeTotals, DocError, isoDay, addDays, parseDoc, type Choice, type QuoteDoc } from '../shared/quote.ts'
import { CURRENCIES, isDec } from '../shared/money.ts'
import { PERMS, ROLES, type Role } from '../shared/plans.ts'
import { t } from '../shared/i18n.ts'

const r = new Hono<{ Bindings: Env; Variables: Vars }>()
r.use('*', auth, org)
const O = (c: C) => c.get('org').id
const J = (s: string | null) => (s ? JSON.parse(s) : null)
export const event = (c: { env: Env }, o: string, kind: string, id: string, client: string | null, ev: string, actor: string, text?: string | null, meta?: object) =>
  q(c, 'INSERT INTO events (org_id,ref_kind,ref_id,client_id,kind,actor,body,meta,created_at) VALUES (?,?,?,?,?,?,?,?,?)', o, kind, id, client, ev, actor, text, meta ? JSON.stringify(meta) : null, now())
export const notify = (c: { env: Env }, o: string, kind: string, refKind: string, ref: string, data: object, dedupe?: string) =>
  q(c, 'INSERT OR IGNORE INTO notifications (org_id,kind,ref_kind,ref_id,data,dedupe,created_at) VALUES (?,?,?,?,?,?,?)', o, kind, refKind, ref, JSON.stringify(data), dedupe, now())

/* ───────── Empresa ───────── */
const HEX = /^#[0-9a-fA-F]{6}$/
r.put('/org', can('settings'), async (c) => {
  const b = await body(c), cur = settingsOf(c.get('org')), s = b.settings ?? {}
  const txt = (k: string, max: number) => (k in s ? S(s[k], max, k) ?? '' : cur[k] ?? '')
  const pct = (k: string) => { const v = k in s ? String(s[k] || '0') : cur[k] ?? '0'; if (!isDec(v) || Number(v) < 0 || Number(v) > 1000) throw new Fail(400, 'invalid', { field: k }); return v }
  const int = (k: string, min: number, max: number) => { const v = Number(k in s ? s[k] : cur[k]); if (!Number.isInteger(v) || v < min || v > max) throw new Fail(400, 'invalid', { field: k }); return v }
  const next: Record<string, any> = {
    ...cur, lang: (s.lang ?? cur.lang) === 'en' ? 'en' : 'es', currency: (CURRENCIES as readonly string[]).includes(s.currency) ? s.currency : cur.currency, tz: txt('tz', 60) || 'UTC',
    industry: txt('industry', 40), address: txt('address', 300), phone: txt('phone', 40), email: 'email' in s ? EMAIL(s.email, false) ?? '' : cur.email ?? '', website: txt('website', 200), taxId: txt('taxId', 60), signer: txt('signer', 120),
    terms: txt('terms', 20000), paymentTerms: txt('paymentTerms', 5000), warranty: txt('warranty', 5000), payMethods: txt('payMethods', 3000),
    payLink: (() => { const v = txt('payLink', 500); if (v && !/^https:\/\//.test(v)) throw new Fail(400, 'invalid', { field: 'payLink' }); return v })(),
    color: HEX.test(s.color ?? '') && hasFeature(c, 'branding') ? s.color : cur.color, template: ['minimal', 'corporate', 'premium'].includes(s.template) ? s.template : cur.template,
    expiryDays: int('expiryDays', 1, 365), linkDays: int('linkDays', 0, 3650), targetPct: pct('targetPct'), overheadPct: pct('overheadPct'),
  }
  if (Array.isArray(s.taxes)) next.taxes = parseDoc({ ...blank, taxes: s.taxes }).taxes
  if (s.look && hasFeature(c, 'branding')) { const { pos, size, foot } = parseDoc({ ...blank, look: s.look }).look!; next.look = { pos, size, foot } }
  if (s.prefix) next.prefix = { quote: S(s.prefix.quote, 12, 'prefix') ?? '', invoice: S(s.prefix.invoice, 12, 'prefix') ?? '' }
  if ('signature' in s) { if (s.signature && !(typeof s.signature === 'string' && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(s.signature) && s.signature.length < 80_000)) throw new Fail(400, 'invalid', { field: 'signature' }); next.signature = s.signature || '' }
  if (s.auto) {
    needFeature(c, 'automations')
    const a = { ...cur.auto }
    for (const k of ['followup', 'expiring', 'overdue', 'inactive', 'report', 'autoInvoice', 'emailClients']) if (k in s.auto) a[k] = !!s.auto[k]
    for (const [k, max] of [['followupDays', 60], ['inactiveDays', 730]] as const) if (k in s.auto) a[k] = INTr(Number(s.auto[k]), k, 1, max)
    next.auto = a
  }
  let logo = c.get('org').logo_file
  if ('logo' in b) { if (b.logo) { needFeature(c, 'branding'); await ownFile(c, b.logo); logo = b.logo } else logo = null }
  const first = b.onboarded && !c.get('org').onboarded
  await c.env.DB.batch([q(c, 'UPDATE orgs SET name=?,settings=?,logo_file=?,onboarded=max(onboarded,?) WHERE id=?', S(b.name ?? c.get('org').name, 120, 'name', true), JSON.stringify(next), logo, b.onboarded ? 1 : 0, O(c)), audit(c, 'org_update'), ...(first ? [track(c, 'onboarded')] : [])])
  return c.json({ ok: true })
})
const blank = { currency: 'USD', issueDate: '2026-01-01' }
const INTr = (v: number, f: string, min: number, max: number) => { if (!Number.isInteger(v) || v < min || v > max) throw new Fail(400, 'invalid', { field: f }); return v }

r.get('/team', can('team'), async (c) => {
  const [members, invites] = await Promise.all([
    all(c, 'SELECT u.id,u.name,u.email,u.last_seen,m.role,m.perms,m.branch_id FROM members m JOIN users u ON u.id=m.user_id WHERE m.org_id=? ORDER BY m.created_at', O(c)),
    all(c, "SELECT substr(hash,1,16) id,data,expires_at FROM tokens WHERE org_id=? AND kind='invite' AND expires_at>?", O(c), now()),
  ])
  return c.json({ members: members.map((m) => ({ ...m, perms: J(m.perms) })), invites: invites.map((i) => ({ id: i.id, expires_at: i.expires_at, ...J(i.data) })) })
})
const ROLE = (v: any): Role => { if (!(v in ROLES) || v === 'owner') throw new Fail(400, 'invalid', { field: 'role' }); return v }
r.post('/team/invite', can('team'), feature('team'), async (c) => {
  await limit(c, 'invite', 30, 3600, O(c))
  const b = await body(c), email = EMAIL(b.email)!, role = ROLE(b.role)
  const pend = await one(c, "SELECT count(*) n FROM tokens WHERE org_id=? AND kind='invite' AND expires_at>?", O(c), now())
  await seats(c, O(c), pend.n)
  const tok = b64u(rand(32)), branch = b.branch ? await ownBranch(c, b.branch) : null
  await c.env.DB.batch([q(c, "INSERT INTO tokens (hash,kind,org_id,data,expires_at) VALUES (?,'invite',?,?,?)", await sha(tok), O(c), JSON.stringify({ email, role, branch }), now() + 7 * 864e5), audit(c, 'invite', email, { role })])
  const url = `${new URL(c.req.url).origin}/app/register?invite=${tok}`
  const L = settingsOf(c.get('org')).lang
  const sent = await sendMail(c, email, t(L, 'Te invitaron a {o} en QuotePro', { o: c.get('org').name }), t(L, 'Acepta la invitación aquí (vence en 7 días):') + `\n\n${url}`)
  return c.json({ url, sent })
})
r.delete('/team/invite/:id', can('team'), async (c) => { await run(c, "DELETE FROM tokens WHERE org_id=? AND kind='invite' AND substr(hash,1,16)=?", O(c), ID(c.req.param('id'))); return c.json({ ok: true }) })
r.put('/team/:id', can('team'), feature('team'), async (c) => {
  const b = await body(c), id = ID(c.req.param('id')), role = ROLE(b.role)
  let perms: string | null = null
  if (Array.isArray(b.perms)) { needFeature(c, 'permissions'); perms = JSON.stringify(PERMS.filter((p) => b.perms.includes(p) && has(c, p))) }
  // nadie que no sea propietario puede cambiarse a sí mismo ni tocar al propietario
  if (id === c.get('user').id) throw new Fail(403, 'forbidden')
  const x = await run(c, "UPDATE members SET role=?,perms=?,branch_id=? WHERE org_id=? AND user_id=? AND role<>'owner'", role, perms, b.branch ? await ownBranch(c, b.branch) : null, O(c), id)
  if (!x.meta.changes) throw new Fail(404, 'not_found')
  await audit(c, 'member_update', id, { role }).run(); return c.json({ ok: true })
})
r.delete('/team/:id', can('team'), async (c) => {
  const id = ID(c.req.param('id'))
  const x = await run(c, "DELETE FROM members WHERE org_id=? AND user_id=? AND role<>'owner'", O(c), id)
  if (!x.meta.changes) throw new Fail(404, 'not_found')
  await c.env.DB.batch([q(c, 'DELETE FROM sessions WHERE org_id=? AND user_id=?', O(c), id), audit(c, 'member_remove', id)]); return c.json({ ok: true })
})
const ownBranch = async (c: C, id: any) => { if (!(await one(c, 'SELECT 1 FROM branches WHERE org_id=? AND id=?', O(c), ID(id)))) throw new Fail(400, 'invalid', { field: 'branch' }); return id as string }
r.get('/branches', async (c) => c.json(await all(c, 'SELECT id,name,address,phone FROM branches WHERE org_id=? ORDER BY name', O(c))))
r.put('/branches/:id', can('settings'), feature('branches'), async (c) => {
  const b = await body(c), id = ID(c.req.param('id'))
  const n = await one(c, 'SELECT count(*) n FROM branches WHERE org_id=? AND id<>?', O(c), id)
  if (n.n >= c.get('plan').limits.branches) throw new Fail(402, 'limit_branches', { max: c.get('plan').limits.branches })
  await run(c, 'INSERT INTO branches (org_id,id,name,address,phone,created_at) VALUES (?,?,?,?,?,?) ON CONFLICT(org_id,id) DO UPDATE SET name=excluded.name,address=excluded.address,phone=excluded.phone', O(c), id, S(b.name, 100, 'name', true), S(b.address, 300, 'address'), S(b.phone, 40, 'phone'), now())
  return c.json({ ok: true })
})
r.delete('/branches/:id', can('settings'), async (c) => {
  const id = ID(c.req.param('id'))
  if (await one(c, 'SELECT 1 FROM quotes WHERE org_id=? AND branch_id=?', O(c), id)) throw new Fail(409, 'in_use')
  await c.env.DB.batch([q(c, 'UPDATE members SET branch_id=NULL WHERE org_id=? AND branch_id=?', O(c), id), q(c, 'DELETE FROM branches WHERE org_id=? AND id=?', O(c), id)]); return c.json({ ok: true })
})
r.get('/audit', can('team'), async (c) => c.json(await all(c, 'SELECT a.action,a.target,a.meta,a.created_at,u.name FROM audit a LEFT JOIN users u ON u.id=a.user_id WHERE a.org_id=? ORDER BY a.created_at DESC LIMIT 200', O(c))))

/* ───────── Clientes ───────── */
const CLASS = ['lead', 'active', 'vip', 'inactive']
const clientVals = (b: any) => {
  const tags = Array.isArray(b.tags) ? [...new Set(b.tags.map((x: any) => S(x, 30, 'tags')).filter(Boolean))].slice(0, 20) : []
  return { name: S(b.name, 150, 'name', true), company: S(b.company, 150, 'company'), email: EMAIL(b.email, false), phone: S(b.phone, 40, 'phone'), address: S(b.address, 300, 'address'), tax_id: S(b.tax_id, 60, 'tax_id'), tags: JSON.stringify(tags), class: CLASS.includes(b.class) ? b.class : 'lead', notes: S(b.notes, 10000, 'notes'), consent: b.consent ? 1 : 0 }
}
const upsertClient = (c: C, id: string, v: ReturnType<typeof clientVals>) => q(c,
  `INSERT INTO clients (org_id,id,name,company,email,phone,address,tax_id,tags,class,notes,consent,consent_at,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,CASE WHEN ?12 THEN ?13 END,?13,?13)
   ON CONFLICT(org_id,id) DO UPDATE SET name=?3,company=?4,email=?5,phone=?6,address=?7,tax_id=?8,tags=?9,class=?10,notes=?11,consent=?12,consent_at=CASE WHEN ?12=0 THEN NULL WHEN consent=0 THEN ?13 ELSE consent_at END,updated_at=?13,rev=rev+1`,
  O(c), id, v.name, v.company, v.email, v.phone, v.address, v.tax_id, v.tags, v.class, v.notes, v.consent, now())
r.get('/clients', async (c) => {
  const s = (c.req.query('q') ?? '').trim().slice(0, 80), like = `%${s.replace(/[\\%_]/g, '\\$&')}%`, tag = c.req.query('tag'), cls = c.req.query('class')
  const rows = await all(c, `SELECT c.id,c.name,c.company,c.email,c.phone,c.address,c.tax_id,c.tags,c.class,c.consent,c.created_at,
      (SELECT count(*) FROM quotes q WHERE q.org_id=c.org_id AND q.client_id=c.id) quotes, (SELECT max(updated_at) FROM quotes q WHERE q.org_id=c.org_id AND q.client_id=c.id) last_quote
    FROM clients c WHERE c.org_id=?1 AND c.archived=0 AND (?2='' OR c.name LIKE ?3 ESCAPE '\\' OR c.company LIKE ?3 ESCAPE '\\' OR c.email LIKE ?3 ESCAPE '\\' OR c.phone LIKE ?3 ESCAPE '\\' OR c.address LIKE ?3 ESCAPE '\\')
      AND (?4 IS NULL OR EXISTS (SELECT 1 FROM json_each(c.tags) WHERE value=?4)) AND (?5 IS NULL OR c.class=?5) ORDER BY c.name COLLATE NOCASE LIMIT 2000`, O(c), s, like, tag, cls)
  return c.json(rows.map((x) => ({ ...x, tags: J(x.tags) })))
})
r.get('/clients/:id', async (c) => {
  const id = ID(c.req.param('id')), mine = has(c, 'all_records') ? null : c.get('user').id
  const cl = await one(c, 'SELECT * FROM clients WHERE org_id=? AND id=?', O(c), id)
  if (!cl) throw new Fail(404, 'not_found')
  const crm = hasFeature(c, 'crm')
  const [quotes, invoices, payments, tasks, events] = await Promise.all([
    all(c, 'SELECT id,number,title,status,total,currency,updated_at FROM quotes WHERE org_id=?1 AND client_id=?2 AND archived=0 AND (?3 IS NULL OR created_by=?3) ORDER BY updated_at DESC LIMIT 200', O(c), id, mine),
    has(c, 'invoices') ? all(c, 'SELECT id,number,title,status,total,paid,currency,issue_date,due_date FROM invoices WHERE org_id=? AND client_id=? ORDER BY issue_date DESC LIMIT 200', O(c), id) : [],
    has(c, 'invoices') ? all(c, 'SELECT p.id,p.number,p.amount,p.currency,p.method,p.paid_on,i.number inv FROM payments p JOIN invoices i ON i.org_id=p.org_id AND i.id=p.invoice_id WHERE p.org_id=? AND i.client_id=? ORDER BY p.paid_on DESC LIMIT 200', O(c), id) : [],
    crm ? all(c, 'SELECT * FROM tasks WHERE org_id=? AND client_id=? ORDER BY done,due LIMIT 100', O(c), id) : [],
    crm ? all(c, 'SELECT id,ref_kind,ref_id,kind,actor,body,created_at FROM events WHERE org_id=? AND client_id=? ORDER BY created_at DESC LIMIT 100', O(c), id) : [],
  ])
  return c.json({ client: { ...cl, tags: J(cl.tags) }, quotes, invoices, payments, tasks, events })
})
r.put('/clients/:id', can('clients'), async (c) => {
  const id = ID(c.req.param('id')), v = clientVals(await body(c))
  await upsertClient(c, id, v).run(); return c.json({ ok: true, id })
})
r.post('/clients/:id/note', can('clients'), feature('crm'), async (c) => {
  const id = ID(c.req.param('id')), b = await body(c)
  if (!(await one(c, 'SELECT 1 FROM clients WHERE org_id=? AND id=?', O(c), id))) throw new Fail(404, 'not_found')
  const kind = ['note', 'call', 'email', 'meeting', 'whatsapp'].includes(b.kind) ? b.kind : 'note'
  await event(c, O(c), 'client', id, id, kind, c.get('user').name, S(b.text, 5000, 'text', true)).run(); return c.json({ ok: true })
})
r.delete('/clients/:id', can('clients'), async (c) => {
  const id = ID(c.req.param('id'))
  const used = await one(c, 'SELECT 1 FROM quotes WHERE org_id=?1 AND client_id=?2 UNION SELECT 1 FROM invoices WHERE org_id=?1 AND client_id=?2', O(c), id)
  if (used) await run(c, 'UPDATE clients SET archived=1 WHERE org_id=? AND id=?', O(c), id)
  else await c.env.DB.batch([q(c, 'DELETE FROM events WHERE org_id=? AND client_id=?', O(c), id), q(c, 'DELETE FROM clients WHERE org_id=? AND id=?', O(c), id)])
  await audit(c, 'client_delete', id).run(); return c.json({ ok: true, archived: !!used })
})
r.post('/clients/import', can('clients'), feature('crm'), async (c) => {
  const rows = (await body(c)).rows
  if (!Array.isArray(rows) || rows.length > 1000) throw new Fail(400, 'invalid', { field: 'rows' })
  const errors: number[] = [], st: D1PreparedStatement[] = []
  rows.forEach((x: any, i: number) => { try { st.push(upsertClient(c, uid(), clientVals({ ...x, tags: String(x?.tags ?? '').split(/[;,]/).filter(Boolean) }))) } catch { errors.push(i + 2) } })
  for (let i = 0; i < st.length; i += 100) await c.env.DB.batch(st.slice(i, i + 100))
  return c.json({ added: st.length, errors })
})

/* ───────── Catálogo ───────── */
const catVals = (c: C, b: any) => {
  const n = (v: any, f: string) => { const s = String(v ?? '').trim() || '0'; if (!isDec(s) || Number(s) < 0 || Number(s) > 1e10) throw new Fail(400, 'invalid', { field: f }); return s }
  return [S(b.name, 200, 'name', true), S(b.descr, 3000, 'descr'), S(b.category, 80, 'category'), S(b.code, 60, 'code'), S(b.unit, 20, 'unit'), ['service', 'material', 'labor', 'other'].includes(b.kind) ? b.kind : 'service', n(b.cost, 'cost'), n(b.price, 'price'), b.taxable === false || b.taxable === 0 ? 0 : 1, S(b.supplier, 120, 'supplier'), b.available === false || b.available === 0 ? 0 : 1, b.photo ? ID(b.photo) : null] as any[]
}
const upsertCat = (c: C, id: string, v: any[]) => q(c, `INSERT INTO catalog (org_id,id,name,descr,category,code,unit,kind,cost,price,taxable,supplier,available,photo,created_at,updated_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?15)
  ON CONFLICT(org_id,id) DO UPDATE SET name=?3,descr=?4,category=?5,code=?6,unit=?7,kind=?8,cost=CASE WHEN ?16 THEN ?9 ELSE cost END,price=?10,taxable=?11,supplier=?12,available=?13,photo=?14,updated_at=?15`, O(c), id, ...v, now(), has(c, 'costs'))
r.get('/catalog', async (c) => {
  const rows = await all(c, 'SELECT id,name,descr,category,code,unit,kind,cost,price,taxable,supplier,available,photo FROM catalog WHERE org_id=? ORDER BY category,name COLLATE NOCASE LIMIT 5000', O(c))
  return c.json(has(c, 'costs') ? rows : rows.map(({ cost, supplier, ...x }) => x))
})
const catRoom = async (c: C, n: number, id?: string) => {
  const max = c.get('plan').limits.catalog, x = await one(c, 'SELECT count(*) n FROM catalog WHERE org_id=? AND id<>?', O(c), id ?? '')
  if (x.n + n > max) throw new Fail(402, 'limit_catalog', { max })
}
r.put('/catalog/:id', can('catalog'), async (c) => {
  const id = ID(c.req.param('id')), b = await body(c), v = catVals(c, b)
  if (v[11]) await ownFile(c, v[11])
  await catRoom(c, 1, id); await upsertCat(c, id, v).run(); return c.json({ ok: true, id })
})
r.delete('/catalog/:id', can('catalog'), async (c) => { await run(c, 'DELETE FROM catalog WHERE org_id=? AND id=?', O(c), ID(c.req.param('id'))); return c.json({ ok: true }) })
r.post('/catalog/import', can('catalog'), feature('catalog_pro'), async (c) => {
  const rows = (await body(c)).rows
  if (!Array.isArray(rows) || rows.length > 1000) throw new Fail(400, 'invalid', { field: 'rows' })
  const errors: number[] = [], st: D1PreparedStatement[] = []
  rows.forEach((x: any, i: number) => { try { st.push(upsertCat(c, uid(), catVals(c, x))) } catch { errors.push(i + 2) } })
  await catRoom(c, st.length)
  for (let i = 0; i < st.length; i += 100) await c.env.DB.batch(st.slice(i, i + 100))
  return c.json({ added: st.length, errors })
})

/* ───────── Archivos (D1, sin tarjeta) ───────── */
const MAGIC: [string, (b: Uint8Array) => boolean][] = [
  ['image/jpeg', (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff], ['image/png', (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47],
  ['image/webp', (b) => String.fromCharCode(...b.slice(0, 4)) === 'RIFF' && String.fromCharCode(...b.slice(8, 12)) === 'WEBP'], ['application/pdf', (b) => String.fromCharCode(...b.slice(0, 5)) === '%PDF-'],
]
const ownFile = async (c: C, id: any) => { if (!(await one(c, 'SELECT 1 FROM files WHERE org_id=? AND id=?', O(c), ID(id, 'file')))) throw new Fail(400, 'invalid', { field: 'file' }) }
r.post('/files', async (c) => {
  if (!has(c, 'quotes') && !has(c, 'settings') && !has(c, 'catalog')) throw new Fail(403, 'forbidden')
  await limit(c, 'files', 200, 3600, O(c))
  const MAX = 1_400_000
  if (Number(c.req.header('content-length') ?? 0) > MAX) throw new Fail(413, 'too_large')
  const b = new Uint8Array(await c.req.arrayBuffer())
  if (!b.length || b.length > MAX) throw new Fail(413, 'too_large')
  const mime = MAGIC.find(([, f]) => f(b))?.[0]
  if (!mime) throw new Fail(415, 'bad_type')
  const used = await one(c, 'SELECT coalesce(sum(size),0) n FROM files WHERE org_id=?', O(c)), mb = c.get('plan').limits.storage_mb
  if (used.n + b.length > mb * 1e6) throw new Fail(402, 'limit_storage', { max: mb })
  const id = uid()
  await run(c, 'INSERT INTO files (org_id,id,name,mime,size,data,created_at) VALUES (?,?,?,?,?,?,?)', O(c), id, (decodeURIComponent(c.req.header('x-name') ?? 'archivo')).replace(/[^\p{L}\p{N} ._-]/gu, '').slice(0, 120) || 'archivo', mime, b.length, b.buffer as any, now())
  return c.json({ id })
})
export const fileResponse = (f: any) => new Response(new Uint8Array(f.data), { headers: { 'content-type': f.mime, 'content-length': String(f.size), 'cache-control': 'private, max-age=86400', 'content-disposition': `${f.mime === 'application/pdf' ? 'attachment' : 'inline'}; filename*=UTF-8''${encodeURIComponent(f.name)}`, 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox" } })
r.get('/files/:id', async (c) => { const f = await one(c, 'SELECT * FROM files WHERE org_id=? AND id=?', O(c), ID(c.req.param('id'))); if (!f) throw new Fail(404, 'not_found'); return fileResponse(f) })

/* ───────── Cotizaciones ───────── */
const doc = (x: any): QuoteDoc => { try { return parseDoc(x) } catch (e) { if (e instanceof DocError) throw new Fail(400, 'invalid', { field: e.field }); throw e } }
const safe = (n: bigint) => { if (n > 9_000_000_000_000_000n || n < -9_000_000_000_000_000n) throw new Fail(400, 'invalid', { field: 'total' }); return Number(n) }
const sums = (d: QuoteDoc, ch?: Choice) => { const x = computeTotals(d, ch), p = computeProfit(d, ch, x); return { total: safe(x.total), net: safe(x.netSales), cost: safe(p.totalCost), profit: safe(p.net), deposit: safe(x.deposit) } }
const stripCosts = (d: QuoteDoc): QuoteDoc => ({ ...d, items: d.items.map(({ cost, ...i }) => i as any), expenses: [], commissionPct: undefined, overheadPct: undefined, targetPct: undefined })
/** Si el usuario no puede ver costos, se conservan los guardados en vez de borrarlos. */
async function mergeCosts(c: C, d: QuoteDoc, prev: QuoteDoc | null): Promise<QuoteDoc> {
  if (has(c, 'costs')) return d
  const old = new Map(prev?.items.map((i) => [i.id, i.cost]) ?? []), s = settingsOf(c.get('org'))
  const need = d.items.filter((i) => !old.has(i.id) && i.catalogId)
  const cat = need.length ? new Map((await all(c, 'SELECT id,cost FROM catalog WHERE org_id=? AND id IN (SELECT value FROM json_each(?))', O(c), JSON.stringify(need.map((i) => i.catalogId)))).map((x) => [x.id, x.cost])) : new Map()
  return { ...d, items: d.items.map((i) => ({ ...i, cost: old.get(i.id) ?? cat.get(i.catalogId) ?? '0' })), expenses: prev?.expenses ?? [], commissionPct: prev?.commissionPct ?? '0', overheadPct: prev?.overheadPct ?? s.overheadPct ?? '0', targetPct: prev?.targetPct ?? s.targetPct ?? '0' }
}
const planDoc = (c: C, d: QuoteDoc): QuoteDoc => ({ ...d, template: hasFeature(c, 'pro_templates') ? d.template : 'minimal', look: hasFeature(c, 'branding') ? d.look : undefined })
/** Marca tal como se ve al enviar: queda dentro de la versión y no cambia si después cambian los ajustes. */
const freezeLook = (c: C, d: QuoteDoc) => { const o = c.get('org'), k = d.look ?? {}; return { ...k, color: k.color ?? settingsOf(o).color, logo: k.logo ?? o.logo_file ?? undefined, hide: k.hide || !(k.logo ?? o.logo_file) || undefined } }
const getQuote = async (c: C, id: string) => {
  const x = await one(c, 'SELECT * FROM quotes WHERE org_id=? AND id=?', O(c), ID(id))
  if (!x || (!has(c, 'all_records') && x.created_by !== c.get('user').id)) throw new Fail(404, 'not_found')
  return x
}
r.get('/quotes', async (c) => {
  const s = (c.req.query('q') ?? '').trim().slice(0, 80), like = `%${s.replace(/[\\%_]/g, '\\$&')}%`, st = c.req.query('status') || null, arch = c.req.query('archived') ? 1 : 0
  return c.json(await all(c, `SELECT q.id,q.number,q.title,q.status,q.total,q.currency,q.expiry,q.updated_at,q.sent_at,q.viewed_at,q.client_id,q.dirty,q.version,c.name client,${has(c, 'costs') ? 'q.net,q.profit' : 'NULL net,NULL profit'}
    FROM quotes q LEFT JOIN clients c ON c.org_id=q.org_id AND c.id=q.client_id WHERE q.org_id=?1 AND q.archived=?2 AND (?3 IS NULL OR q.created_by=?3) AND (?4 IS NULL OR q.status=?4) AND (?5='' OR q.title LIKE ?6 ESCAPE '\\' OR q.number LIKE ?6 ESCAPE '\\' OR c.name LIKE ?6 ESCAPE '\\') ORDER BY q.updated_at DESC LIMIT 500`,
    O(c), arch, has(c, 'all_records') ? null : c.get('user').id, st, s, like))
})
r.get('/quotes/:id', async (c) => {
  const x = await getQuote(c, c.req.param('id')), id = x.id
  const [versions, events, link, inv, hist] = await Promise.all([
    all(c, 'SELECT v.version,v.total,v.created_at,u.name by FROM quote_versions v LEFT JOIN users u ON u.id=v.created_by WHERE v.org_id=? AND v.quote_id=? ORDER BY v.version DESC', O(c), id),
    all(c, "SELECT id,kind,actor,body,meta,created_at FROM events WHERE org_id=? AND ref_kind='quote' AND ref_id=? ORDER BY id DESC LIMIT 200", O(c), id),
    one(c, "SELECT id,expires_at,views,revoked,last_view FROM links WHERE org_id=? AND ref_kind='quote' AND ref_id=? ORDER BY created_at DESC LIMIT 1", O(c), id),
    one(c, "SELECT id,number FROM invoices WHERE org_id=? AND quote_id=? AND status<>'void'", O(c), id),
    x.client_id ? one(c, "SELECT count(*) decided, coalesce(sum(status='accepted'),0) accepted FROM quotes WHERE org_id=? AND client_id=? AND status IN ('accepted','rejected','expired')", O(c), x.client_id) : null,
  ])
  const d = J(x.doc)
  return c.json({ ...x, doc: has(c, 'costs') ? d : stripCosts(d), cost: has(c, 'costs') ? x.cost : null, profit: has(c, 'costs') ? x.profit : null, choice: J(x.choice), accepted: J(x.accepted), versions, events: events.map((e) => ({ ...e, meta: J(e.meta) })), link, invoice: inv, history: hist })
})
r.get('/quotes/:id/versions/:v', async (c) => {
  const x = await getQuote(c, c.req.param('id'))
  const v = await one(c, 'SELECT * FROM quote_versions WHERE org_id=? AND quote_id=? AND version=?', O(c), x.id, Number(c.req.param('v')))
  if (!v) throw new Fail(404, 'not_found')
  const d = J(v.doc); return c.json({ version: v.version, created_at: v.created_at, doc: has(c, 'costs') ? d : stripCosts(d), client: J(v.client) })
})
/** Crear o guardar. El id lo genera el dispositivo (permite trabajar sin conexión); `rev` detecta conflictos. */
r.put('/quotes/:id', can('quotes'), async (c) => {
  const id = ID(c.req.param('id')), b = await body(c)
  let d = planDoc(c, doc(b.doc))
  if (b.client_id && !(await one(c, 'SELECT 1 FROM clients WHERE org_id=? AND id=?', O(c), ID(b.client_id)))) throw new Fail(400, 'invalid', { field: 'client' })
  const branch = b.branch_id ? await ownBranch(c, b.branch_id) : c.get('branch')
  const files = [...d.photos, ...d.attachments, ...(d.look?.logo ? [{ id: d.look.logo }] : [])].map((f) => f.id)
  if (files.length) { const n = await one(c, 'SELECT count(*) n FROM files WHERE org_id=? AND id IN (SELECT value FROM json_each(?))', O(c), JSON.stringify([...new Set(files)])); if (n.n !== new Set(files).size) throw new Fail(400, 'invalid', { field: 'photos' }) }
  const old = await one(c, 'SELECT * FROM quotes WHERE org_id=? AND id=?', O(c), id)
  if (old) {
    await getQuote(c, id)
    if (old.status === 'accepted') throw new Fail(409, 'accepted_locked')
    if (b.rev !== old.rev && !b.force) throw new Fail(409, 'conflict', { rev: old.rev, updated_at: old.updated_at })
    d = await mergeCosts(c, d, J(old.doc)); const s = sums(d), js = JSON.stringify(d)
    // guardar sin cambios no crea revisión
    if (js === old.doc && (b.client_id ?? null) === old.client_id && (branch ?? null) === old.branch_id) return c.json({ id, number: old.number, rev: old.rev, status: old.status, dirty: old.dirty })
    const x = await one(c, "UPDATE quotes SET doc=?,title=?,currency=?,client_id=?,branch_id=?,total=?,net=?,cost=?,profit=?,expiry=?,rev=rev+1,dirty=1,updated_at=?,edit_seconds=coalesce(edit_seconds,0)+? WHERE org_id=? AND id=? AND rev=? AND status<>'accepted' RETURNING rev,number,status",
      js, d.title, d.currency, b.client_id, branch, s.total, s.net, s.cost, s.profit, d.expiryDate, now(), Math.min(Math.max(Number(b.seconds) || 0, 0) | 0, 3600), O(c), id, old.rev)
    if (!x) throw new Fail(409, 'conflict', { rev: null })
    return c.json({ id, ...x, dirty: 1 })
  }
  // cuota mensual atómica: borrar cotizaciones no devuelve cupo
  const max = c.get('plan').limits.quotes, ym = new Date().toISOString().slice(0, 7)
  const okq = await one(c, 'INSERT INTO usage_month (org_id,ym,quotes) SELECT ?1,?2,1 WHERE ?3>0 ON CONFLICT(org_id,ym) DO UPDATE SET quotes=quotes+1 WHERE quotes<?3 RETURNING quotes', O(c), ym, max)
  if (!okq) throw new Fail(402, 'limit_quotes', { max })
  d = await mergeCosts(c, d, null); const s = sums(d)
  const seq = await one(c, 'UPDATE orgs SET quote_seq=quote_seq+1 WHERE id=? RETURNING quote_seq', O(c))
  const number = `${settingsOf(c.get('org')).prefix?.quote ?? 'Q-'}${String(seq.quote_seq).padStart(4, '0')}`
  await c.env.DB.batch([
    q(c, 'INSERT INTO quotes (org_id,id,number,client_id,branch_id,created_by,title,currency,doc,total,net,cost,profit,expiry,created_at,updated_at,edit_seconds) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', O(c), id, number, b.client_id, branch, c.get('user').id, d.title, d.currency, JSON.stringify(d), s.total, s.net, s.cost, s.profit, d.expiryDate, now(), now(), Math.min(Math.max(Number(b.seconds) || 0, 0) | 0, 3600)),
    event(c, O(c), 'quote', id, b.client_id ?? null, 'created', c.get('user').name), track(c, 'quote_created'),
  ])
  return c.json({ id, number, rev: 1, status: 'draft', dirty: 1 })
})
r.post('/quotes/:id/send', can('send'), async (c) => {
  const x = await getQuote(c, c.req.param('id')), b = await body(c)
  if (x.status === 'accepted') throw new Fail(409, 'accepted_locked')
  if (b.rev !== x.rev) throw new Fail(409, 'conflict', { rev: x.rev })
  const d: QuoteDoc = J(x.doc)
  if (!d.items.some((i) => i.name.trim())) throw new Fail(400, 'no_items')
  if (d.expiryDate && d.expiryDate < isoDay()) throw new Fail(400, 'expired_date')
  const cl = x.client_id ? await one(c, 'SELECT id,name,company,email,phone,address,tax_id,consent FROM clients WHERE org_id=? AND id=?', O(c), x.client_id) : null
  const link = await ensureLink(c, 'quote', x.id), v = x.version + 1, first = !x.sent_at
  if (x.dirty || !x.version || ['rejected', 'expired', 'changes'].includes(x.status)) {
    // el envío toma la revisión de forma atómica: si alguien guardó mientras tanto, no se crea ninguna versión
    const ins = await run(c, "INSERT OR IGNORE INTO quote_versions (org_id,quote_id,version,doc,client,total,created_by,created_at) SELECT org_id,id,?1,CASE WHEN ?9 IS NULL THEN doc ELSE json_set(doc,'$.look',json(?9)) END,?2,total,?3,?4 FROM quotes WHERE org_id=?5 AND id=?6 AND rev=?7 AND version=?8 AND status<>'accepted'", v, cl ? JSON.stringify(cl) : null, c.get('user').id, now(), O(c), x.id, x.rev, x.version, hasFeature(c, 'branding') ? JSON.stringify(freezeLook(c, d)) : null)
    if (!ins.meta.changes) throw new Fail(409, 'conflict', { rev: null })
    await c.env.DB.batch([
    q(c, "UPDATE quotes SET version=?,dirty=CASE WHEN rev=? THEN 0 ELSE 1 END,status='sent',sent_at=coalesce(sent_at,?),decided_at=NULL,updated_at=? WHERE org_id=? AND id=? AND status<>'accepted'", v, x.rev, now(), now(), O(c), x.id),
    event(c, O(c), 'quote', x.id, x.client_id, first ? 'sent' : 'updated', c.get('user').name, null, { version: v }), track(c, first ? 'quote_sent' : 'quote_updated', first ? Math.round((now() - x.created_at) / 1000) : 0), audit(c, 'quote_send', x.id, { version: v }),
    ...(first && x.edit_seconds ? [track(c, 'quote_edit_time', x.edit_seconds)] : []),
    ])
  }
  let mailed = false
  if (b.email && cl?.email && (await mailOn(c))) {
    await limit(c, 'mail', 60, 3600, O(c))
    mailed = await sendMail(c, cl.email, t(d.lang, 'Cotización {n} de {o}', { n: x.number, o: c.get('org').name }), t(d.lang, 'Hola {n}: puedes revisar y responder tu cotización aquí:', { n: cl.name }) + `\n\n${link.url}`, c.get('user').email)
  }
  return c.json({ url: link.url, version: x.dirty || !x.version ? v : x.version, mailed })
})
r.post('/quotes/:id/link', can('send'), async (c) => {
  const x = await getQuote(c, c.req.param('id')), b = await body(c), exp = b.days ? now() + INTr(Number(b.days), 'days', 1, 3650) * 864e5 : null
  if (!x.version) throw new Fail(409, 'not_sent')
  if (b.revoke || b.renew) await c.env.DB.batch([q(c, "UPDATE links SET revoked=1 WHERE org_id=? AND ref_kind='quote' AND ref_id=?", O(c), x.id), audit(c, 'link_revoke', x.id), event(c, O(c), 'quote', x.id, x.client_id, 'link_revoked', c.get('user').name)])
  if (b.revoke) return c.json({ ok: true })
  const l = await ensureLink(c, 'quote', x.id)
  if ('days' in b) await run(c, 'UPDATE links SET expires_at=? WHERE id=? AND org_id=?', exp, l.id, O(c))
  return c.json({ ...l, expires_at: 'days' in b ? exp : l.expires_at })
})
r.post('/quotes/:id/reply', can('send'), async (c) => {
  const x = await getQuote(c, c.req.param('id'))
  await event(c, O(c), 'quote', x.id, x.client_id, 'reply', c.get('user').name, S((await body(c)).text, 3000, 'text', true)).run(); return c.json({ ok: true })
})
/** Registro manual (aceptada en persona o por teléfono). Queda marcado como manual, sin firma del cliente. */
r.post('/quotes/:id/status', can('send'), async (c) => {
  const x = await getQuote(c, c.req.param('id')), b = await body(c)
  if (x.status === 'accepted') throw new Fail(409, 'accepted_locked')
  if (b.status === 'rejected') { await c.env.DB.batch([q(c, "UPDATE quotes SET status='rejected',decided_at=?,updated_at=? WHERE org_id=? AND id=?", now(), now(), O(c), x.id), event(c, O(c), 'quote', x.id, x.client_id, 'rejected', c.get('user').name, S(b.note, 1000, 'note'), { manual: true })]); return c.json({ ok: true }) }
  if (b.status !== 'accepted') throw new Fail(400, 'invalid', { field: 'status' })
  if (x.dirty || !x.version) throw new Fail(409, 'not_sent')
  const res = await acceptQuote(c, { org: c.get('org'), quote: x, choice: b.choice, by: c.get('user').name, evidence: { method: 'manual', note: S(b.note, 1000, 'note', true) } })
  return c.json(res)
})
r.post('/quotes/:id/archive', can('quotes'), async (c) => { const x = await getQuote(c, c.req.param('id')); await run(c, 'UPDATE quotes SET archived=1-archived,updated_at=? WHERE org_id=? AND id=?', now(), O(c), x.id); return c.json({ ok: true }) })
r.delete('/quotes/:id', can('quotes'), async (c) => {
  const x = await getQuote(c, c.req.param('id'))
  if (x.status !== 'draft') throw new Fail(409, 'only_draft')
  await c.env.DB.batch([q(c, "DELETE FROM events WHERE org_id=? AND ref_kind='quote' AND ref_id=?", O(c), x.id), q(c, 'DELETE FROM quotes WHERE org_id=? AND id=?', O(c), x.id), audit(c, 'quote_delete', x.number)]); return c.json({ ok: true })
})

/** Aceptación atómica sobre una versión concreta; guarda evidencia y huella SHA-256. */
export async function acceptQuote(c: C, a: { org: any; quote: any; choice?: Choice; by: string; evidence: Record<string, any>; version?: number }) {
  const { quote: x } = a, v = await one(c, 'SELECT * FROM quote_versions WHERE org_id=? AND quote_id=? AND version=?', a.org.id, x.id, x.version)
  if (!v || (a.version != null && a.version !== x.version)) throw new Fail(409, 'version_changed')
  const d: QuoteDoc = JSON.parse(v.doc)
  if (d.expiryDate && d.expiryDate < isoDay() && a.evidence.method !== 'manual') throw new Fail(410, 'quote_expired')
  const ch = cleanChoice(d, a.choice), s = sums(d, ch), at = now()
  const ev = { ...a.evidence, name: a.by, at, version: x.version, choice: ch, total: s.total, deposit: s.deposit, currency: d.currency, sha256: await sha(JSON.stringify([v.doc, v.client, ch, s.total, a.by, at])) }
  // publica exactamente la versión aceptada como documento definitivo; `rev` impide carreras con una edición simultánea
  const upd = await run(c, "UPDATE quotes SET status='accepted',doc=?,choice=?,accepted=?,total=?,net=?,cost=?,profit=?,decided_at=?,updated_at=?,dirty=0 WHERE org_id=? AND id=? AND status IN ('sent','viewed','changes','expired','rejected') AND version=?",
    v.doc, JSON.stringify(ch), JSON.stringify(ev), s.total, s.net, s.cost, s.profit, at, at, a.org.id, x.id, x.version)
  if (!upd.meta.changes) throw new Fail(409, 'version_changed')
  await c.env.DB.batch([event(c, a.org.id, 'quote', x.id, x.client_id, 'accepted', a.by, a.evidence.note ?? null, { version: x.version, total: s.total, sha256: ev.sha256, manual: a.evidence.method === 'manual' }), notify(c, a.org.id, 'accepted', 'quote', x.id, { number: x.number, name: a.by, total: s.total, currency: d.currency }), track(c, 'quote_accepted'), q(c, "UPDATE clients SET class='active' WHERE org_id=? AND id=? AND class IN ('lead','inactive')", a.org.id, x.client_id)])
  const { effectivePlan } = await import('./core.ts'), plan = await effectivePlan(c, a.org)
  let invoice = null
  if (plan.features.includes('automations') && plan.features.includes('invoicing') && settingsOf(a.org).auto?.autoInvoice) invoice = await invoiceFromQuote(c, a.org, x.id, null).catch((e) => { console.error('autoInvoice', e); return null })
  return { ok: true, accepted: { name: a.by, at, version: x.version, total: s.total, deposit: s.deposit, sha256: ev.sha256 }, invoice }
}

/* ───────── Facturas y pagos ───────── */
async function invoiceNumber(c: { env: Env }, o: any) { const s = await one(c, 'UPDATE orgs SET invoice_seq=invoice_seq+1 WHERE id=? RETURNING invoice_seq', o.id); return `${settingsOf(o).prefix?.invoice ?? 'F-'}${String(s!.invoice_seq).padStart(4, '0')}` }
export async function invoiceFromQuote(c: C, o: any, quoteId: string, user: string | null) {
  const x = await one(c, 'SELECT * FROM quotes WHERE org_id=? AND id=?', o.id, quoteId)
  if (!x || x.status !== 'accepted') throw new Fail(409, 'not_accepted')
  const ex = await one(c, "SELECT id,number FROM invoices WHERE org_id=? AND quote_id=? AND status<>'void'", o.id, quoteId)
  if (ex) return ex
  const d: QuoteDoc = J(x.doc), inc = new Set(computeTotals(d, J(x.choice)).lines.filter((l) => l.included).map((l) => l.item.id)), today = isoDay()
  const nd: QuoteDoc = { ...d, issueDate: today, expiryDate: addDays(today, 30), packages: [], items: d.items.filter((i) => inc.has(i.id)).map((i) => ({ ...i, optional: false, pkgs: [] })) }
  const v = await one(c, 'SELECT client FROM quote_versions WHERE org_id=? AND quote_id=? AND version=?', o.id, quoteId, x.version)
  return insertInvoice(c, o, { d: nd, client_id: x.client_id, client: v?.client ?? null, quote_id: quoteId, branch: x.branch_id, user })
}
async function insertInvoice(c: C, o: any, a: { d: QuoteDoc; client_id: string | null; client: string | null; quote_id: string | null; branch: string | null; user: string | null; id?: string }) {
  const s = sums(a.d), id = a.id ?? uid(), number = await invoiceNumber(c, o)
  await c.env.DB.batch([
    q(c, 'INSERT INTO invoices (org_id,id,number,client_id,client,quote_id,branch_id,created_by,title,currency,doc,total,net,cost,issue_date,due_date,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', o.id, id, number, a.client_id, a.client, a.quote_id, a.branch, a.user, a.d.title, a.d.currency, JSON.stringify(a.d), s.total, s.net, s.cost, a.d.issueDate, a.d.expiryDate, now(), now()),
    event(c, o.id, 'invoice', id, a.client_id, 'created', 'QuotePro'), track(c, 'invoice_created'),
  ])
  return { id, number }
}
r.post('/quotes/:id/invoice', can('invoices'), feature('invoicing'), async (c) => { const x = await getQuote(c, c.req.param('id')); return c.json(await invoiceFromQuote(c, c.get('org'), x.id, c.get('user').id)) })
r.get('/invoices', can('invoices'), async (c) => c.json(await all(c, `SELECT i.id,i.number,i.title,i.status,i.total,i.paid,i.currency,i.issue_date,i.due_date,i.updated_at,c.name client FROM invoices i LEFT JOIN clients c ON c.org_id=i.org_id AND c.id=i.client_id WHERE i.org_id=? ORDER BY i.updated_at DESC LIMIT 1000`, O(c))))
const getInv = async (c: C, id: string) => { const x = await one(c, 'SELECT * FROM invoices WHERE org_id=? AND id=?', O(c), ID(id)); if (!x) throw new Fail(404, 'not_found'); return x }
r.get('/invoices/:id', can('invoices'), async (c) => {
  const x = await getInv(c, c.req.param('id'))
  const [payments, events, quote, live] = await Promise.all([
    all(c, 'SELECT id,number,amount,currency,method,note,kind,paid_on FROM payments WHERE org_id=? AND invoice_id=? ORDER BY paid_on,created_at', O(c), x.id), all(c, "SELECT id,kind,actor,body,created_at FROM events WHERE org_id=? AND ref_kind='invoice' AND ref_id=? ORDER BY id DESC LIMIT 100", O(c), x.id),
    x.quote_id ? one(c, 'SELECT id,number,accepted FROM quotes WHERE org_id=? AND id=?', O(c), x.quote_id) : null, x.client_id ? one(c, 'SELECT id,name,company,email,phone,address,tax_id,consent FROM clients WHERE org_id=? AND id=?', O(c), x.client_id) : null,
  ])
  const d = J(x.doc); return c.json({ ...x, doc: has(c, 'costs') ? d : stripCosts(d), client: x.status === 'draft' ? live : J(x.client) ?? live, payments, events, quote: quote && { id: quote.id, number: quote.number } })
})
r.put('/invoices/:id', can('invoices'), feature('invoicing'), async (c) => {
  const id = ID(c.req.param('id')), b = await body(c); let d = planDoc(c, doc(b.doc)); d = { ...d, packages: [], items: d.items.map((i) => ({ ...i, optional: false, pkgs: [] })) }
  if (b.client_id && !(await one(c, 'SELECT 1 FROM clients WHERE org_id=? AND id=?', O(c), ID(b.client_id)))) throw new Fail(400, 'invalid', { field: 'client' })
  const old = await one(c, 'SELECT * FROM invoices WHERE org_id=? AND id=?', O(c), id)
  d = await mergeCosts(c, d, old ? J(old.doc) : null)
  if (!old) return c.json({ ...(await insertInvoice(c, c.get('org'), { d, client_id: b.client_id ?? null, client: null, quote_id: null, branch: c.get('branch'), user: c.get('user').id, id })), rev: 1 })
  if (old.status !== 'draft') throw new Fail(409, 'issued_locked')
  const s = sums(d), x = await one(c, "UPDATE invoices SET doc=?,title=?,currency=?,client_id=?,total=?,net=?,cost=?,issue_date=?,due_date=?,rev=rev+1,updated_at=? WHERE org_id=? AND id=? AND rev=? AND status='draft' RETURNING rev,number", JSON.stringify(d), d.title, d.currency, b.client_id, s.total, s.net, s.cost, d.issueDate, d.expiryDate, now(), O(c), id, b.rev)
  if (!x) throw new Fail(409, 'conflict', { rev: old.rev })
  return c.json({ id, ...x })
})
r.post('/invoices/:id/issue', can('invoices'), feature('invoicing'), async (c) => {
  const x = await getInv(c, c.req.param('id'))
  if (x.status === 'void') throw new Fail(409, 'void')
  if (x.status === 'draft') {
    if (x.total <= 0) throw new Fail(400, 'no_items')
    const cl = x.client_id ? await one(c, 'SELECT id,name,company,email,phone,address,tax_id FROM clients WHERE org_id=? AND id=?', O(c), x.client_id) : null
    await c.env.DB.batch([q(c, "UPDATE invoices SET status='issued',client=?,updated_at=? WHERE org_id=? AND id=? AND status='draft'", cl ? JSON.stringify(cl) : null, now(), O(c), x.id), event(c, O(c), 'invoice', x.id, x.client_id, 'issued', c.get('user').name), audit(c, 'invoice_issue', x.number), track(c, 'invoice_issued')])
  }
  return c.json({ url: (await ensureLink(c, 'invoice', x.id)).url })
})
r.post('/invoices/:id/void', can('invoices'), async (c) => {
  const x = await getInv(c, c.req.param('id'))
  if (x.paid > 0) throw new Fail(409, 'has_payments')
  await c.env.DB.batch([q(c, "UPDATE invoices SET status='void',updated_at=? WHERE org_id=? AND id=? AND status<>'void'", now(), O(c), x.id), q(c, "UPDATE links SET revoked=1 WHERE org_id=? AND ref_kind='invoice' AND ref_id=?", O(c), x.id), event(c, O(c), 'invoice', x.id, x.client_id, 'void', c.get('user').name), audit(c, 'invoice_void', x.number)]); return c.json({ ok: true })
})
r.post('/invoices/:id/payments', can('payments'), feature('invoicing'), async (c) => {
  const x = await getInv(c, c.req.param('id')), b = await body(c), amount = INTr(b.amount, 'amount', 1, 9e15)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.paid_on ?? '') || isNaN(Date.parse(b.paid_on))) throw new Fail(400, 'invalid', { field: 'paid_on' })
  const seq = await one(c, 'UPDATE orgs SET receipt_seq=receipt_seq+1 WHERE id=? RETURNING receipt_seq', O(c)), id = uid(), number = `R-${String(seq.receipt_seq).padStart(4, '0')}`
  try {
    await c.env.DB.batch([q(c, 'INSERT INTO payments (org_id,id,invoice_id,number,amount,currency,method,note,kind,paid_on,created_by,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)', O(c), id, x.id, number, amount, x.currency, S(b.method, 40, 'method', true), S(b.note, 500, 'note'), b.kind === 'deposit' ? 'deposit' : 'payment', b.paid_on, c.get('user').id, now()), event(c, O(c), 'invoice', x.id, x.client_id, 'payment', c.get('user').name, null, { amount, number }), audit(c, 'payment_add', number, { amount })])
  } catch (e: any) { for (const k of ['overpaid', 'not_issued']) if (String(e.message).includes(k)) throw new Fail(409, k); throw e }
  return c.json({ id, number })
})
r.delete('/payments/:id', can('payments'), async (c) => {
  const x = await one(c, 'SELECT p.*, i.client_id FROM payments p JOIN invoices i ON i.org_id=p.org_id AND i.id=p.invoice_id WHERE p.org_id=? AND p.id=?', O(c), ID(c.req.param('id')))
  if (!x) throw new Fail(404, 'not_found')
  await c.env.DB.batch([q(c, 'DELETE FROM payments WHERE org_id=? AND id=?', O(c), x.id), event(c, O(c), 'invoice', x.invoice_id, x.client_id, 'payment_removed', c.get('user').name, null, { amount: x.amount, number: x.number }), audit(c, 'payment_delete', x.number, { amount: x.amount })]); return c.json({ ok: true })
})

/* ───────── Tareas, avisos y plantillas ───────── */
r.get('/tasks', async (c) => c.json(await all(c, 'SELECT t.*,c.name client,q.number quote FROM tasks t LEFT JOIN clients c ON c.org_id=t.org_id AND c.id=t.client_id LEFT JOIN quotes q ON q.org_id=t.org_id AND q.id=t.quote_id WHERE t.org_id=? AND (t.done=0 OR t.created_at>?) ORDER BY t.done, t.due IS NULL, t.due LIMIT 300', O(c), now() - 30 * 864e5)))
r.put('/tasks/:id', can('clients'), feature('crm'), async (c) => {
  const b = await body(c), id = ID(c.req.param('id'))
  if (b.due && !/^\d{4}-\d{2}-\d{2}$/.test(b.due)) throw new Fail(400, 'invalid', { field: 'due' })
  for (const [tb, v] of [['clients', b.client_id], ['quotes', b.quote_id]] as const) if (v && !(await one(c, `SELECT 1 FROM ${tb} WHERE org_id=? AND id=?`, O(c), ID(v)))) throw new Fail(400, 'invalid', { field: tb })
  await run(c, 'INSERT INTO tasks (org_id,id,title,due,done,client_id,quote_id,created_by,created_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9) ON CONFLICT(org_id,id) DO UPDATE SET title=?3,due=?4,done=?5', O(c), id, S(b.title, 200, 'title', true), b.due || null, !!b.done, b.client_id, b.quote_id, c.get('user').id, now()); return c.json({ ok: true })
})
r.delete('/tasks/:id', can('clients'), async (c) => { await run(c, 'DELETE FROM tasks WHERE org_id=? AND id=?', O(c), ID(c.req.param('id'))); return c.json({ ok: true }) })
r.get('/notifications', async (c) => c.json((await all(c, `SELECT n.id,n.kind,n.ref_kind,n.ref_id,n.data,n.read,n.created_at FROM notifications n WHERE n.org_id=?1 AND (?2 IS NULL OR (n.ref_kind='quote' AND EXISTS (SELECT 1 FROM quotes q WHERE q.org_id=n.org_id AND q.id=n.ref_id AND q.created_by=?2))) ORDER BY n.created_at DESC LIMIT 60`, O(c), has(c, 'all_records') ? null : c.get('user').id)).map((n) => ({ ...n, data: J(n.data) }))))
r.post('/notifications/read', async (c) => { await run(c, 'UPDATE notifications SET read=1 WHERE org_id=? AND read=0', O(c)); return c.json({ ok: true }) })
r.get('/templates', async (c) => {
  const [mine, inds] = await Promise.all([all(c, 'SELECT id,name,doc FROM templates WHERE org_id=? ORDER BY name', O(c)), all(c, 'SELECT id,data FROM industries WHERE active=1 ORDER BY sort')])
  return c.json({ mine: mine.map((m) => { const d = J(m.doc); return { ...m, doc: has(c, 'costs') ? d : stripCosts(d) } }), industries: inds.map((i) => { const d = J(i.data); return { id: i.id, name: d.name, icon: d.icon, items: d.items, warranty: d.warranty, terms: d.terms } }) })
})
r.put('/templates/:id', can('quotes'), async (c) => {
  const b = await body(c), n = await one(c, 'SELECT count(*) n FROM templates WHERE org_id=? AND id<>?', O(c), ID(c.req.param('id'))), max = hasFeature(c, 'pro_templates') ? 200 : 2
  if (n.n >= max) throw new Fail(402, 'upgrade', { feature: 'pro_templates' })
  const d = await mergeCosts(c, doc(b.doc), null)
  await run(c, 'INSERT INTO templates (org_id,id,name,doc,created_at) VALUES (?1,?2,?3,?4,?5) ON CONFLICT(org_id,id) DO UPDATE SET name=?3,doc=?4', O(c), c.req.param('id'), S(b.name, 100, 'name', true), JSON.stringify({ ...d, photos: [], attachments: [], internalNote: undefined }), now()); return c.json({ ok: true })
})
r.delete('/templates/:id', can('quotes'), async (c) => { await run(c, 'DELETE FROM templates WHERE org_id=? AND id=?', O(c), ID(c.req.param('id'))); return c.json({ ok: true }) })

/* ───────── Estadísticas: todo proviene de registros reales, separado por moneda ───────── */
r.get('/stats', async (c) => {
  const from = c.req.query('from') ?? addDays(isoDay(), -29), to = c.req.query('to') ?? isoDay()
  if (![from, to].every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d))) || from > to) throw new Fail(400, 'invalid', { field: 'dates' })
  const money = has(c, 'stats'), mine = has(c, 'all_records') ? null : c.get('user').id, o = O(c), cur = c.req.query('currency') || settingsOf(c.get('org')).currency
  const span = (Date.parse(to) - Date.parse(from)) / 864e5 + 1, pf = addDays(from, -span), pt = addDays(from, -1)
  const ms = (d: string, end = false) => Date.parse(d + 'T00:00:00Z') + (end ? 864e5 : 0)
  const period = async (a: string, b: string) => {
    const [x, i, p] = await Promise.all([
      one(c, `SELECT count(*) created, coalesce(sum(sent_at IS NOT NULL),0) sent, coalesce(sum(viewed_at IS NOT NULL),0) viewed, coalesce(sum(status IN ('sent','viewed','changes')),0) pending, coalesce(sum(status='accepted'),0) accepted, coalesce(sum(status='rejected'),0) rejected, coalesce(sum(status='expired'),0) expired,
        coalesce(sum(CASE WHEN status IN ('sent','viewed','changes') AND currency=?5 THEN total END),0) potential, coalesce(sum(CASE WHEN status='accepted' AND currency=?5 THEN total END),0) confirmed, coalesce(sum(CASE WHEN status='accepted' AND currency=?5 THEN profit END),0) profit, coalesce(sum(CASE WHEN status='accepted' AND currency=?5 AND cost=0 THEN 1 END),0) nocost, count(DISTINCT client_id) clients
        FROM quotes WHERE org_id=?1 AND created_at>=?2 AND created_at<?3 AND (?4 IS NULL OR created_by=?4)`, o, ms(a), ms(b, true), mine, cur),
      money ? one(c, "SELECT coalesce(sum(total),0) n, count(*) k FROM invoices WHERE org_id=? AND status='issued' AND currency=? AND issue_date BETWEEN ? AND ?", o, cur, a, b) : null,
      money ? one(c, 'SELECT coalesce(sum(amount),0) n FROM payments WHERE org_id=? AND currency=? AND paid_on BETWEEN ? AND ?', o, cur, a, b) : null,
    ])
    const decided = x.accepted + x.rejected + x.expired
    return { ...x, ...(has(c, 'costs') ? {} : { profit: null, nocost: null }), conversion: decided ? Math.round((x.accepted / decided) * 1000) / 10 : null, invoiced: i?.n ?? null, collected: p?.n ?? null }
  }
  const adv = hasFeature(c, 'stats') && money
  const [now_, prev, series, open, activity, top, curs, cl] = await Promise.all([
    period(from, to), period(pf, pt),
    money ? all(c, `SELECT ym, sum(q) quoted, sum(i) invoiced, sum(p) collected FROM (SELECT strftime('%Y-%m',created_at/1000,'unixepoch') ym,total q,0 i,0 p FROM quotes WHERE org_id=?1 AND currency=?2 AND sent_at IS NOT NULL AND created_at>=?4
        UNION ALL SELECT substr(issue_date,1,7),0,total,0 FROM invoices WHERE org_id=?1 AND currency=?2 AND status='issued' AND issue_date>=?3 UNION ALL SELECT substr(paid_on,1,7),0,0,amount FROM payments WHERE org_id=?1 AND currency=?2 AND paid_on>=?3) GROUP BY ym ORDER BY ym`, o, cur, addDays(isoDay(), -365).slice(0, 8) + '01', ms(addDays(isoDay(), -365).slice(0, 8) + '01')) : [],
    money ? one(c, "SELECT coalesce(sum(total-paid),0) balance, coalesce(sum(CASE WHEN due_date<?3 THEN total-paid END),0) overdue FROM invoices WHERE org_id=?1 AND currency=?2 AND status='issued'", o, cur, isoDay()) : null,
    all(c, `SELECT e.id,e.kind,e.actor,e.ref_kind,e.ref_id,e.created_at,coalesce(q.number,i.number) number FROM events e LEFT JOIN quotes q ON e.ref_kind='quote' AND q.org_id=e.org_id AND q.id=e.ref_id LEFT JOIN invoices i ON e.ref_kind='invoice' AND i.org_id=e.org_id AND i.id=e.ref_id WHERE e.org_id=?1 AND (?2 IS NULL OR q.created_by=?2) ORDER BY e.created_at DESC LIMIT 12`, o, mine),
    adv ? all(c, `SELECT trim(json_extract(j.value,'$.name')) name, count(*) n FROM quotes q, json_each(q.doc,'$.items') j WHERE q.org_id=? AND q.status='accepted' AND q.created_at>=? AND q.created_at<? AND (coalesce(json_extract(j.value,'$.optional'),0)=0 OR EXISTS (SELECT 1 FROM json_each(q.choice,'$.options') WHERE value=json_extract(j.value,'$.id'))) GROUP BY lower(trim(json_extract(j.value,'$.name'))) ORDER BY n DESC LIMIT 8`, o, ms(from), ms(to, true)) : [],
    all(c, 'SELECT DISTINCT currency FROM quotes WHERE org_id=?', o),
    adv && has(c, 'costs') ? all(c, "SELECT c.id,c.name,sum(q.net) net,sum(q.profit) profit,count(*) n,min(q.cost) mincost FROM quotes q JOIN clients c ON c.org_id=q.org_id AND c.id=q.client_id WHERE q.org_id=? AND q.status='accepted' AND q.currency=? AND q.created_at>=? AND q.created_at<? GROUP BY c.id ORDER BY profit DESC LIMIT 8", o, cur, ms(from), ms(to, true)) : [],
  ])
  return c.json({ from, to, prevFrom: pf, prevTo: pt, currency: cur, currencies: curs.map((x) => x.currency), current: now_, previous: prev, series, open, activity, top, clients: cl })
})
/** Rentabilidad por servicio, calculada con el motor decimal sobre las cotizaciones aceptadas. */
r.get('/reports/services', can('costs'), feature('stats'), async (c) => {
  const cur = settingsOf(c.get('org')).currency, rows = await all(c, "SELECT doc,choice FROM quotes WHERE org_id=? AND status='accepted' AND currency=? ORDER BY decided_at DESC LIMIT 60", O(c), cur), m = new Map<string, { name: string; n: number; net: number; cost: number }>()
  for (const x of rows) for (const l of computeTotals(J(x.doc), J(x.choice)).lines) if (l.included) { const k = l.item.name.trim().toLowerCase(), e = m.get(k) ?? { name: l.item.name, n: 0, net: 0, cost: 0 }; e.n++; e.net += Number(l.net); e.cost += Number(l.cost); m.set(k, e) }
  return c.json({ currency: cur, sample: rows.length, rows: [...m.values()].sort((a, b) => b.net - b.cost - (a.net - a.cost)).slice(0, 100) })
})
r.get('/reports/monthly', can('stats'), feature('automations'), async (c) => c.json((await all(c, 'SELECT ym,data FROM reports WHERE org_id=? ORDER BY ym DESC LIMIT 24', O(c))).map((x) => ({ ym: x.ym, ...J(x.data) }))))
r.get('/reports/branches', can('stats'), feature('reports'), async (c) => c.json(await all(c, "SELECT b.name, q.currency, count(*) quotes, sum(q.status='accepted') accepted, sum(CASE WHEN q.status='accepted' THEN q.total ELSE 0 END) total FROM quotes q LEFT JOIN branches b ON b.org_id=q.org_id AND b.id=q.branch_id WHERE q.org_id=? GROUP BY q.branch_id,q.currency ORDER BY total DESC", O(c))))
r.get('/reports/team', can('stats'), feature('stats'), async (c) => c.json(await all(c, "SELECT coalesce(u.name,'—') name, q.currency, count(*) quotes, sum(q.status='accepted') accepted, sum(CASE WHEN q.status='accepted' THEN q.total ELSE 0 END) total FROM quotes q LEFT JOIN users u ON u.id=q.created_by WHERE q.org_id=? GROUP BY q.created_by,q.currency ORDER BY total DESC", O(c))))
r.get('/reports/accounting', can('export'), feature('invoicing'), async (c) => {
  const inv = await all(c, "SELECT i.number,i.issue_date,i.due_date,i.status,i.currency,i.net,i.total,i.paid,i.doc,c.name client,c.tax_id FROM invoices i LEFT JOIN clients c ON c.org_id=i.org_id AND c.id=i.client_id WHERE i.org_id=? AND i.status<>'draft' ORDER BY i.issue_date LIMIT 2000", O(c))
  const pay = await all(c, 'SELECT p.number,p.paid_on,p.method,p.amount,p.currency,p.kind,i.number invoice FROM payments p JOIN invoices i ON i.org_id=p.org_id AND i.id=p.invoice_id WHERE p.org_id=? ORDER BY p.paid_on LIMIT 5000', O(c))
  return c.json({ invoices: inv.map(({ doc, ...x }) => x), payments: pay })
})

/* ───────── Exportación completa y soporte ───────── */
r.get('/export', can('export'), async (c) => {
  await limit(c, 'export', 10, 3600, O(c))
  const names = ['clients', 'catalog', 'quotes', 'quote_versions', 'events', 'invoices', 'payments', 'tasks', 'templates', 'branches'], out: Record<string, any> = { exported_at: new Date().toISOString(), org: { name: c.get('org').name, settings: settingsOf(c.get('org')) } }
  const res = await c.env.DB.batch(names.map((n) => q(c, `SELECT * FROM ${n} WHERE org_id=?`, O(c))))
  names.forEach((n, i) => { out[n] = res[i].results })
  out.files = await all(c, 'SELECT id,name,mime,size FROM files WHERE org_id=?', O(c))
  later(c, audit(c, 'export')); c.header('content-disposition', 'attachment; filename="quotepro-export.json"'); return c.json(out)
})
r.get('/referrals', async (c) => {
  const [n, cr, cfg] = await Promise.all([one(c, "SELECT count(*) n, coalesce(sum(paid_since IS NOT NULL),0) paid FROM orgs WHERE referred_by=?", O(c)), one(c, 'SELECT coalesce(sum(amount),0) n, coalesce(sum(CASE WHEN applied THEN amount END),0) applied FROM credits WHERE org_id=?', O(c)), one(c, "SELECT value FROM config WHERE key='referral'")])
  return c.json({ code: c.get('org').ref_code, signups: n.n, paid: n.paid, credit: cr.n, applied: cr.applied, config: J(cfg?.value) })
})
r.get('/support', async (c) => c.json(await all(c, 'SELECT id,kind,body,status,reply,created_at FROM support WHERE org_id=? AND user_id=? ORDER BY created_at DESC LIMIT 50', O(c), c.get('user').id)))
r.post('/support', async (c) => {
  await limit(c, 'support', 10, 3600, c.get('user').id)
  const b = await body(c)
  await run(c, 'INSERT INTO support (id,org_id,user_id,email,name,kind,body,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)', uid(), O(c), c.get('user').id, c.get('user').email, c.get('user').name, ['help', 'idea', 'bug', 'upgrade'].includes(b.kind) ? b.kind : 'help', S(b.body, 5000, 'body', true), now(), now()); return c.json({ ok: true })
})
export default r
