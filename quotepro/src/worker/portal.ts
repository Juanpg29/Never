import { Hono } from 'hono'
import { all, body, C, EMAIL, Env, effectivePlan, Fail, ID, ip, later, limit, linkFromToken, now, one, q, run, S, settingsOf, track, Vars } from './core.ts'
import { sendMail } from './vault.ts'
import { acceptQuote, event, fileResponse, notify } from './biz.ts'
import { isoDay, publicDoc, type QuoteDoc } from '../shared/quote.ts'
import { t } from '../shared/i18n.ts'

/** Portal del cliente final: sin cuenta, solo con el enlace privado. Muestra siempre la última versión enviada. */
const r = new Hono<{ Bindings: Env; Variables: Vars }>()
export const CONSENT_VERSION = '1'
async function load(c: C) {
  await limit(c, 'portal', 240, 600)
  const l = await linkFromToken(c, c.req.param('token')!)
  const o = await one(c, 'SELECT * FROM orgs WHERE id=? AND disabled=0', l.org_id)
  if (!o) throw new Fail(404, 'not_found')
  return { l, o, plan: await effectivePlan(c, o), s: settingsOf(o) }
}
const logoOf = (o: any, plan: any, d: QuoteDoc): string | null => (!plan.features.includes('branding') || d.look?.hide ? null : d.look?.logo ?? o.logo_file)
r.get('/:token', async (c) => {
  const { l, o, plan, s } = await load(c)
  const brandOf = (d: QuoteDoc) => ({ name: o.name, color: (plan.features.includes('branding') && d.look?.color) || s.color, pos: d.look?.pos, size: d.look?.size, logo: !!logoOf(o, plan, d), address: s.address, phone: s.phone, email: s.email, website: s.website, taxId: s.taxId, signer: s.signer, signature: s.signature || null, badge: !plan.features.includes('no_brand'), esign: plan.features.includes('esign'), payMethods: s.payMethods, payLink: s.payLink })
  if (l.ref_kind === 'invoice') {
    const x = await one(c, "SELECT * FROM invoices WHERE org_id=? AND id=? AND status='issued'", o.id, l.ref_id)
    if (!x) throw new Fail(404, 'not_found')
    const payments = await all(c, 'SELECT number,amount,method,paid_on,kind FROM payments WHERE org_id=? AND invoice_id=? ORDER BY paid_on', o.id, x.id)
    if (!l.views) later(c, event(c, o.id, 'invoice', x.id, x.client_id, 'viewed', 'client'))
    later(c, q(c, 'UPDATE links SET views=views+1,last_view=? WHERE id=?', now(), l.id))
    return c.json({ kind: 'invoice', brand: brandOf(JSON.parse(x.doc)), number: x.number, doc: publicDoc(JSON.parse(x.doc)), client: x.client && JSON.parse(x.client), total: x.total, paid: x.paid, issue_date: x.issue_date, due_date: x.due_date, payments })
  }
  const x = await one(c, 'SELECT * FROM quotes WHERE org_id=? AND id=?', o.id, l.ref_id)
  const v = x && (await one(c, 'SELECT * FROM quote_versions WHERE org_id=? AND quote_id=? AND version=?', o.id, x.id, x.version))
  if (!v) throw new Fail(404, 'not_found')
  const preview = c.req.query('preview') === '1' // el remitente revisando su propio enlace no cuenta como visita
  if (!preview && now() - (l.last_view ?? 0) > 6e5) {
    const st = [q(c, 'UPDATE links SET views=views+1,last_view=? WHERE id=?', now(), l.id), event(c, o.id, 'quote', x.id, x.client_id, 'viewed', 'client', null, { version: x.version })]
    if (x.status === 'sent') st.push(q(c, "UPDATE quotes SET status='viewed',viewed_at=coalesce(viewed_at,?) WHERE org_id=? AND id=? AND status='sent'", now(), o.id, x.id))
    if (!x.viewed_at) st.push(notify(c, o.id, 'viewed', 'quote', x.id, { number: x.number }, `viewed:${x.id}`), track(c, 'quote_viewed'))
    later(c, ...st)
  }
  const d: QuoteDoc = publicDoc(JSON.parse(v.doc)), cl = v.client && JSON.parse(v.client)
  const msgs = await all(c, "SELECT kind,actor,body,created_at FROM events WHERE org_id=? AND ref_kind='quote' AND ref_id=? AND kind IN ('question','changes','reply') ORDER BY id", o.id, x.id)
  const acc = x.accepted && JSON.parse(x.accepted)
  return c.json({
    kind: 'quote', brand: brandOf(d), number: x.number, version: x.version, sent_at: v.created_at, status: x.status !== 'accepted' && d.expiryDate && d.expiryDate < isoDay() ? 'expired' : x.status, doc: d,
    client: cl && { name: cl.name, company: cl.company, email: cl.email, phone: cl.phone, address: cl.address, tax_id: cl.tax_id }, choice: x.choice && JSON.parse(x.choice), messages: msgs,
    accepted: acc && { name: acc.name, at: acc.at, version: acc.version, total: acc.total, deposit: acc.deposit, sha256: acc.sha256, signature: acc.signature ?? null, manual: acc.method === 'manual' },
  })
})
const files = async (c: C) => {
  const { l, o, plan } = await load(c), id = ID(c.req.param('id'))
  const x = l.ref_kind === 'quote' ? await one(c, 'SELECT v.doc FROM quotes q JOIN quote_versions v ON v.org_id=q.org_id AND v.quote_id=q.id AND v.version=q.version WHERE q.org_id=? AND q.id=?', o.id, l.ref_id) : await one(c, 'SELECT doc FROM invoices WHERE org_id=? AND id=?', o.id, l.ref_id)
  const d: QuoteDoc = JSON.parse(x?.doc ?? '{"photos":[],"attachments":[]}')
  if (id !== 'logo' && ![...d.photos, ...d.attachments].some((f) => f.id === id)) throw new Fail(404, 'not_found')
  const f = await one(c, 'SELECT * FROM files WHERE org_id=? AND id=?', o.id, id === 'logo' ? logoOf(o, plan, d) : id)
  if (!f) throw new Fail(404, 'not_found')
  return fileResponse(f)
}
r.get('/:token/files/:id', files)
const quote = async (c: C) => {
  await limit(c, 'portal-act', 20, 600)
  const x = await load(c)
  if (x.l.ref_kind !== 'quote') throw new Fail(404, 'not_found')
  const qt = await one(c, 'SELECT * FROM quotes WHERE org_id=? AND id=?', x.o.id, x.l.ref_id)
  if (!qt) throw new Fail(404, 'not_found')
  if (qt.status === 'accepted') throw new Fail(409, 'accepted_locked')
  return { ...x, x: qt }
}
/** Aviso por correo al propietario, solo si hay proveedor configurado. */
const mailOwner = (c: C, o: any, subject: string, text: string) => {
  const to = settingsOf(o).email
  if (to) c.executionCtx.waitUntil(sendMail(c, to, subject, `${text}\n\n${new URL(c.req.url).origin}/app`).catch(() => false))
}
r.post('/:token/accept', async (c) => {
  const { o, x, plan, s } = await quote(c), b = await body(c), name = S(b.name, 120, 'name', true)!
  if (b.consent !== true) throw new Fail(400, 'invalid', { field: 'consent' })
  const v = await one(c, 'SELECT doc FROM quote_versions WHERE org_id=? AND quote_id=? AND version=?', o.id, x.id, x.version)
  if (!v) throw new Fail(404, 'not_found')
  const d: QuoteDoc = JSON.parse(v.doc) // lo que el cliente vio, no el borrador en curso
  let signature: string | null = null
  if (b.signature) {
    if (typeof b.signature !== 'string' || !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(b.signature) || b.signature.length > 80_000) throw new Fail(400, 'invalid', { field: 'signature' })
    if (plan.features.includes('esign')) signature = b.signature
  }
  if (plan.features.includes('esign') && d.sign && !signature) throw new Fail(400, 'invalid', { field: 'signature' })
  const res = await acceptQuote(c, { org: o, quote: x, choice: b.choice, by: name, version: b.version, evidence: { method: signature ? 'signature' : 'typed', signature, email: EMAIL(b.email, false), ip: ip(c), ua: (c.req.header('user-agent') ?? '').slice(0, 300), consent: t(d.lang, CONSENT), consent_version: CONSENT_VERSION } })
  mailOwner(c, o, t(s.lang, 'Cotización {n} aceptada por {c}', { n: x.number, c: name }), t(s.lang, 'Tu cliente aceptó la cotización.'))
  return c.json({ ok: true, accepted: res.accepted })
})
export const CONSENT = 'Acepto esta propuesta, sus precios y sus condiciones, y consiento usar una firma electrónica con la misma validez que mi firma manuscrita.'
r.post('/:token/reject', async (c) => {
  const { o, x, s } = await quote(c), b = await body(c), reason = S(b.reason, 1000, 'reason')
  await c.env.DB.batch([q(c, "UPDATE quotes SET status='rejected',decided_at=?,updated_at=? WHERE org_id=? AND id=? AND status<>'accepted'", now(), now(), o.id, x.id), event(c, o.id, 'quote', x.id, x.client_id, 'rejected', 'client', reason, { version: x.version }), notify(c, o.id, 'rejected', 'quote', x.id, { number: x.number, reason }), track(c, 'quote_rejected')])
  mailOwner(c, o, t(s.lang, 'Cotización {n} rechazada', { n: x.number }), reason ?? t(s.lang, 'El cliente no indicó un motivo.'))
  return c.json({ ok: true })
})
r.post('/:token/message', async (c) => {
  const { o, x, s } = await quote(c), b = await body(c), text = S(b.text, 3000, 'text', true)!, kind = b.kind === 'changes' ? 'changes' : 'question'
  await c.env.DB.batch([event(c, o.id, 'quote', x.id, x.client_id, kind, 'client', text, { version: x.version }), notify(c, o.id, kind, 'quote', x.id, { number: x.number, text: text.slice(0, 140) }), ...(kind === 'changes' ? [q(c, "UPDATE quotes SET status='changes',updated_at=? WHERE org_id=? AND id=? AND status IN ('sent','viewed')", now(), o.id, x.id)] : [])])
  mailOwner(c, o, t(s.lang, 'Mensaje sobre la cotización {n}', { n: x.number }), text)
  return c.json({ ok: true })
})
/** Baja de recordatorios por correo: GET muestra confirmación, POST la ejecuta. */
r.post('/:token/unsubscribe', async (c) => {
  const { l, o } = await load(c)
  await run(c, `UPDATE clients SET consent=0,consent_at=NULL,updated_at=? WHERE org_id=? AND id=(SELECT client_id FROM ${l.ref_kind === 'quote' ? 'quotes' : 'invoices'} WHERE org_id=? AND id=?)`, now(), o.id, o.id, l.ref_id)
  return c.json({ ok: true })
})
export default r
