import { expect, test } from 'vitest'
import { B, hook, id, key, mock, PNG, quote, sql, totp, User, user } from './kit.ts'
test('registro, sesión, salida y entrada', async () => {
  const u = new User(), r = await u.register()
  expect(r.recovery).toMatch(/^([A-Z2-9]{4}-){5}[A-Z2-9]{4}$/); expect((await u.get('/auth/me')).b.plan.id).toBe('free')
  expect((await new User(u.email).post('/auth/register', { email: u.email, name: 'x', key: key('z'), terms: true })).b.error).toBe('email_taken')
  await u.post('/auth/logout'); u.cookie = ''
  expect((await u.get('/auth/me')).s).toBe(401)
  expect((await u.post('/auth/login', { email: u.email, key: key('mala') })).b.error).toBe('bad_login')
  expect((await u.post('/auth/login', { email: u.email.toUpperCase(), key: key(u.pass) })).s).toBe(200)
  const c = await new User(u.email).raw('POST', '/api/auth/login', { email: u.email, key: key(u.pass) })
  expect(c.headers.getSetCookie()[0]).toMatch(/HttpOnly/i); expect(c.headers.getSetCookie()[0]).toMatch(/SameSite=Lax/i)
})
test('no guarda la clave recibida ni códigos en claro', async () => { const u = new User(), r = await u.register(), x = sql('SELECT * FROM users WHERE email=?', u.email)[0]; expect(JSON.stringify(x)).not.toContain(key(u.pass)); expect(JSON.stringify(x)).not.toContain(r.recovery); expect(sql('SELECT id FROM sessions WHERE user_id=?', x.id)[0].id).not.toBe(u.cookie.slice(3)) })
test('exige términos y datos válidos', async () => { for (const p of [{ terms: false }, { email: 'no' }, { key: 'abc' }, { name: '' }]) expect((await new User().post('/auth/register', { email: `${id()}@example.com`, name: 'a', key: key('x'), terms: true, ...p })).s).toBe(400) })
test('recuperación con código: cierra sesiones y el código sirve una vez', async () => {
  const u = new User(), { recovery } = await u.register(), v = new User(u.email)
  expect((await v.post('/auth/recover', { email: u.email, code: 'AAAA-BBBB', key: key('n') })).s).toBe(401)
  const r = await v.post('/auth/recover', { email: u.email, code: recovery.toLowerCase(), key: key('nueva') }); expect(r.s).toBe(200); expect(r.b.recovery).not.toBe(recovery)
  expect((await u.get('/auth/me')).s).toBe(401); expect((await v.post('/auth/recover', { email: u.email, code: recovery, key: key('n') })).s).toBe(401)
  expect((await v.post('/auth/login', { email: u.email, key: key('nueva') })).s).toBe(200)
})
test('recuperación por correo no revela si la cuenta existe', async () => {
  const u = await user(), v = new User(), a = await v.post('/auth/forgot', { email: u.email }), b = await v.post('/auth/forgot', { email: 'nadie@example.com' }); expect(a.b).toEqual(b.b)
  await new Promise((r) => setTimeout(r, 300)); const m = (await mock()).filter((x) => x.path === '/mail' && x.body.to[0] === u.email).at(-1), tok = new URL(m.body.text.match(/http\S+/)[0]).searchParams.get('token')
  expect((await v.post('/auth/reset', { token: tok, email: 'otra@example.com', key: key('q') })).s).toBe(401)
  await v.post('/auth/forgot', { email: u.email }); await new Promise((r) => setTimeout(r, 300)); const t2 = new URL((await mock()).filter((x) => x.path === '/mail' && x.body.to[0] === u.email).at(-1).body.text.match(/http\S+/)[0]).searchParams.get('token')
  expect((await v.post('/auth/reset', { token: t2, email: u.email, key: key('q') })).s).toBe(200); expect((await v.post('/auth/reset', { token: t2, email: u.email, key: key('q') })).s).toBe(401)
})
test('CSRF: rechaza escrituras sin cabecera o de otro origen', async () => {
  const u = await user()
  const r = await fetch(B + '/api/auth/logout', { method: 'POST', headers: { cookie: u.cookie } }); expect(r.status).toBe(403)
  expect((await u.req('PUT', '/auth/me', { name: 'x' }, { origin: 'https://malo.example' })).s).toBe(403); expect((await u.req('PUT', '/auth/me', { name: 'x', lang: 'es' }, { origin: B })).s).toBe(200)
})
test('límite de intentos de acceso por cuenta aunque cambie la IP', async () => { const u = await user(); let last = 0; for (let i = 0; i < 12; i++) last = (await new User().post('/auth/login', { email: u.email, key: key('mal' + i) })).s; expect(last).toBe(429) })
test('verificación en dos pasos, sin reutilizar códigos', async () => {
  const u = await user(), s = (await u.post('/auth/2fa/setup', { key: key(u.pass) })).b.secret, code = totp(s)
  expect((await u.post('/auth/2fa/enable', { totp: '000000' })).s).toBe(401); expect((await u.post('/auth/2fa/enable', { totp: code })).s).toBe(200)
  const v = new User(u.email); expect((await v.post('/auth/login', { email: u.email, key: key(u.pass) })).b.error).toBe('need_totp')
  expect((await v.post('/auth/login', { email: u.email, key: key(u.pass), totp: code })).b.error).toBe('bad_totp'); expect((await v.post('/auth/login', { email: u.email, key: key(u.pass), totp: totp(s, 1) })).s).toBe(200)
})
test('panel del propietario: código + 2FA, y solo una vez', async () => {
  const u = await user(); expect((await u.get('/admin/overview')).s).toBe(404); expect((await u.post('/auth/claim-admin', { code: 'test-setup-code' })).b.error).toBe('need_2fa')
  const s = (await u.post('/auth/2fa/setup', { key: key(u.pass) })).b.secret; await u.post('/auth/2fa/enable', { totp: totp(s) })
  expect((await u.post('/auth/claim-admin', { code: 'otro-codigo-malo' })).s).toBe(403); expect((await u.post('/auth/claim-admin', { code: 'test-setup-code' })).s).toBe(200); expect((await u.get('/admin/overview')).s).toBe(200)
  const w = await user(), s2 = (await w.post('/auth/2fa/setup', { key: key(w.pass) })).b.secret; await w.post('/auth/2fa/enable', { totp: totp(s2) }); expect((await w.post('/auth/claim-admin', { code: 'test-setup-code' })).b.error).toBe('admin_exists')
  // operación completa del panel
  const o = await w.orgId()
  for (const p of ['/admin/orgs', '/admin/users', '/admin/plans', '/admin/promos', '/admin/industries', '/admin/posts', '/admin/config', '/admin/support', '/admin/costs']) expect([p, (await u.get(p)).s, (await w.get(p)).s]).toEqual([p, 200, 404])
  expect((await u.post(`/admin/orgs/${o}/plan`, { plan: 'business', months: 2, amount: 3999, note: 'transferencia' })).s).toBe(200); expect((await w.get('/auth/me')).b.plan.id).toBe('business')
  expect((await u.get('/admin/overview')).b.payments.total).toBeGreaterThanOrEqual(3999)
  expect((await u.post(`/admin/orgs/${o}/disabled`, { disabled: true })).s).toBe(200); expect((await w.get('/quotes')).s).toBe(403)
  const pl = (await u.get('/admin/plans')).b.find((p: any) => p.id === 'professional'); expect((await u.put('/admin/plans/professional', { ...pl, price_month: 2099 })).s).toBe(200); expect((await new User().get('/billing/plans')).b.plans.find((p: any) => p.id === 'professional').price_month).toBe(2099); await u.put('/admin/plans/professional', pl)
  // el propietario abre el logotipo al plan gratis sin tocar código
  const fr = (await u.get('/admin/plans')).b.find((p: any) => p.id === 'free'), x = new User(); await x.register(); expect((await x.get('/auth/me')).b.plan.features).not.toContain('branding')
  await u.put('/admin/plans/free', { ...fr, features: ['branding', 'pro_templates'] }); expect((await x.get('/auth/me')).b.plan.features).toContain('branding')
  const f = (await x.req('POST', '/files', PNG)).b.id; expect((await x.put('/org', { logo: f, settings: {} })).s).toBe(200); expect((await x.get('/auth/me')).b.org.logo).toBe(f); await u.put('/admin/plans/free', fr)
  // conexiones: la clave se comprueba, se guarda cifrada y nunca vuelve al navegador
  expect((await w.get('/admin/connect')).s).toBe(404); expect((await w.post('/admin/connect/stripe', { key: 'sk_test_panel1' })).s).toBe(404)
  for (const k of ['pk_live_abcdef', 'sk_live_mala1', 'sk_live_nocobra', '2929']) { const r = await u.post('/admin/connect/stripe', { key: k }); expect([k, r.s, r.b.error]).toEqual([k, 400, 'connect_failed']); expect(JSON.stringify(r.b)).not.toContain(k) }
  const y = await user(); expect((await y.post('/billing/checkout', { plan: 'professional' })).s).toBe(200)
  expect((await u.post('/admin/connect/stripe', { key: 'sk_test_panel1' })).b).toEqual({ ok: true, mode: 'test' }); const lg = await mock()
  expect(lg.find((x) => x.path === 'webhook_endpoints' && x.method === 'POST').body).toMatchObject({ 'enabled_events[4]': 'invoice.paid', url: expect.stringMatching(/\/api\/stripe\/webhook$/) }); expect(lg.filter((x) => x.method === 'DELETE').map((x) => x.path)).toEqual(['webhook_endpoints/we_viejo'])
  const st = await u.get('/admin/connect'); expect(st.b.stripe).toEqual({ mode: 'test', end: 'nel1', ready: true }); const raw = JSON.stringify([sql('SELECT * FROM vault'), sql('SELECT * FROM audit'), (await u.get('/admin/config')).b]); expect(raw).not.toContain('sk_test_panel1'); expect(raw).not.toContain('whsec_test')
  expect((await y.get('/billing/plans')).b).toMatchObject({ payments: false, payments_test: true }); expect((await y.post('/billing/checkout', { plan: 'professional' })).b.error).toBe('payments_off'); expect((await u.post('/billing/checkout', { plan: 'professional' })).s).toBe(200)
  // una compra de prueba da el plan pero no cuenta como ingreso
  const uo = await u.orgId(), t0 = Math.floor(Date.now() / 1000), rev = (await u.get('/admin/overview')).b, sub = (type: string, object: any) => hook({ id: 'evt_' + id(), type, created: t0, data: { object } })
  await sub('customer.subscription.created', { id: 'sub_t', status: 'active', customer: 'cus_' + uo.slice(0, 8), metadata: { org_id: uo, plan: 'professional' }, items: { data: [{ current_period_end: t0 + 9e5, price: { product: 'quotepro_professional', unit_amount: 1999, recurring: { interval: 'month' } } }] } }); await sub('invoice.paid', { id: 'in_t', customer: 'cus_' + uo.slice(0, 8), amount_paid: 1999, currency: 'usd' })
  const rv = (await u.get('/admin/overview')).b; expect((await u.get('/auth/me')).b.plan.id).toBe('professional'); expect([rv.orgs.mrr, rv.payments.total]).toEqual([rev.orgs.mrr, rev.payments.total])
  expect((await u.post('/admin/connect/stripe', { key: 'sk_live_panel2' })).b.mode).toBe('live'); expect((await u.get('/auth/me')).b.plan.id).toBe('free'); expect((await y.post('/billing/checkout', { plan: 'professional' })).s).toBe(200); expect((await u.del('/admin/connect/stripe')).s).toBe(200)
  // correo: solo se guarda si la prueba sale
  const bad = await u.post('/admin/connect/mail', { kind: 'brevo', key: 'xkeysib-mala', email: 'yo@example.com' }); expect([bad.s, bad.b.reason]).toEqual([400, expect.stringContaining('no es válida')]); expect((await u.post('/admin/connect/mail', { kind: 'brevo', key: 'xkeysib-ip', email: 'yo@example.com' })).b.reason).toContain('IP autorizadas'); expect((await u.get('/admin/connect')).b.mail.kind).toBe('resend')
  expect((await u.post('/admin/connect/mail', { kind: 'brevo', key: 'xkeysib-buena', email: 'yo@example.com', name: 'Mi <Marca>' })).b.to).toBe(u.email); const c1 = id(); await u.put('/clients/' + c1, { name: 'Ana', email: 'ana@example.com' }); const q1 = await quote(u, {}, { client_id: c1 }); expect((await u.post(`/quotes/${q1.id}/send`, { rev: q1.rev, email: true })).b.mailed).toBe(true)
  expect((await mock()).findLast((x) => x.path === '/brevo').body).toMatchObject({ sender: { name: 'Mi Marca', email: 'yo@example.com' }, to: [{ email: 'ana@example.com' }], replyTo: { email: u.email } }); expect((await u.del('/admin/connect/mail')).s).toBe(200)
  expect((await u.put('/admin/config/contact', { company: 'X', email: 'a@example.com' })).s).toBe(200)
  expect((await u.post('/admin/costs', { name: 'Dominio', amount: 1200, ym: '2026-12' })).s).toBe(200)
})
test('eliminar cuenta borra usuario, empresa y archivos', async () => {
  const u = await user('professional'), o = await u.orgId(); await u.put('/clients/' + id(), { name: 'C' }); expect((await u.post('/auth/delete', { key: key('mala') })).s).toBe(403)
  expect((await u.post('/auth/delete', { key: key(u.pass) })).s).toBe(200)
  for (const t of ['clients', 'members', 'quotes', 'files', 'sessions']) expect(sql(`SELECT count(*) n FROM ${t} WHERE org_id=?`, o)[0].n).toBe(0)
  expect(sql('SELECT count(*) n FROM users WHERE email=?', u.email)[0].n).toBe(0); expect((await u.get('/auth/me')).s).toBe(401)
})
test('aplicación nativa: token Bearer y CORS limitado', async () => {
  const u = new User(); const r = await u.req('POST', '/auth/register', { email: u.email, name: 'n', key: key('x'), terms: true }, { 'x-qp-native': '1', origin: 'capacitor://localhost' }); expect(r.b.token).toBeTruthy(); expect(r.h.get('access-control-allow-origin')).toBe('capacitor://localhost'); expect(u.cookie).toBe('')
  expect((await new User().req('GET', '/auth/me', undefined, { authorization: 'Bearer ' + r.b.token })).s).toBe(200)
  expect((await fetch(B + '/api/health', { headers: { origin: 'https://malo.example' } })).headers.get('access-control-allow-origin')).toBeNull()
})
