import { expect, test } from 'vitest'
import { doc, id, PNG, quote, sent, SIG, sql, User, user } from './kit.ts'
import { emptyItem, uid } from '../../src/shared/quote.ts'
const pub = new User()
test('guardar, numerar, detectar conflicto y forzar', async () => {
  const u = await user(), q = await quote(u); expect(q.number).toBe('Q-0001'); expect((await quote(u)).number).toBe('Q-0002')
  const g = (await u.get('/quotes/' + q.id)).b; expect(g.total).toBe(25000); expect(g.profit).toBe(25000 - 16000)
  expect((await u.put('/quotes/' + q.id, { doc: { ...g.doc, title: 'B' }, rev: 1 })).b.rev).toBe(2)
  const c = await u.put('/quotes/' + q.id, { doc: { ...g.doc, title: 'C' }, rev: 1 }); expect([c.s, c.b.error]).toEqual([409, 'conflict'])
  expect((await u.put('/quotes/' + q.id, { doc: { ...g.doc, title: 'C' }, rev: 1, force: true })).s).toBe(200)
})
test('cinco cotizaciones simultáneas en Free: exactamente cinco, y borrar no devuelve cupo', async () => {
  const u = await user(), r = await Promise.all(Array.from({ length: 8 }, () => u.put('/quotes/' + id(), { doc: doc() }))); expect(r.filter((x) => x.s === 200).length).toBe(5); expect(r.filter((x) => x.b.error === 'limit_quotes').length).toBe(3)
  const one = r.find((x) => x.s === 200)!.b.id; expect((await u.del('/quotes/' + one)).s).toBe(200); expect((await u.put('/quotes/' + id(), { doc: doc() })).s).toBe(402)
})
test('rechaza documentos inválidos', async () => { const u = await user(); for (const p of [{ currency: 'x' }, { items: [{ id: 'a', name: 'x', qty: '1e9', price: '1' }] }, { items: [{ id: '<script>', name: 'x' }] }, { discount: { type: 'pct', value: '101' } }, { issueDate: 'ayer' }, { photos: [{ id: id() }] }]) expect((await u.put('/quotes/' + id(), { doc: { ...doc(), ...p } })).s).toBe(400) })
test('el portal no expone costos ni notas internas', async () => {
  const u = await user('professional'), q = await sent(u, { internalNote: 'SECRETO', expenses: [{ id: uid(), name: 'Gasolina', amount: '33' }], commissionPct: '7', targetPct: '41' }), r = await pub.get('/p/' + q.token), s = JSON.stringify(r.b)
  expect(r.s).toBe(200); for (const x of ['SECRETO', 'Gasolina', '"cost"', 'commissionPct', 'targetPct', 'internalNote']) expect(s).not.toContain(x)
  expect((await pub.get('/p/' + q.token.slice(0, -2) + 'zz')).s).toBe(404)
})
test('ciclo completo: ver, preguntar, pedir cambios, nueva versión, aceptar con firma', async () => {
  const u = await user('professional'), cl = id(); await u.put('/clients/' + cl, { name: 'Ana', email: 'ana@example.com' })
  const P = [uid(), uid()], opt = emptyItem({ name: 'Extra', price: '30', optional: true }), pr = emptyItem({ name: 'Solo premium', price: '500', pkgs: [P[1]] })
  const q = await sent(u, { items: [...doc().items, opt, pr], packages: [{ id: P[0], name: 'Básica' }, { id: P[1], name: 'Premium' }], taxes: [{ name: 'IVA', rate: '16' }], deposit: { type: 'pct', value: '50' } }, { client_id: cl })
  await pub.get('/p/' + q.token); await new Promise((r) => setTimeout(r, 200)); expect((await u.get('/quotes/' + q.id)).b.status).toBe('viewed')
  expect((await pub.post(`/p/${q.token}/message`, { kind: 'changes', text: 'Más barato' })).s).toBe(200); let g = (await u.get('/quotes/' + q.id)).b; expect(g.status).toBe('changes')
  // editar no altera lo que ve el cliente hasta enviar
  await u.put('/quotes/' + q.id, { doc: { ...g.doc, title: 'Cocina v2' }, client_id: cl, rev: g.rev }); expect((await pub.get('/p/' + q.token)).b.doc.title).toBe('Cocina'); g = (await u.get('/quotes/' + q.id)).b; expect(g.dirty).toBe(1)
  await u.post(`/quotes/${q.id}/send`, { rev: g.rev }); expect((await pub.get('/p/' + q.token)).b.doc.title).toBe('Cocina v2')
  const A = { name: 'Ana Ruiz', consent: true, version: 1, choice: { pkg: P[1], options: [opt.id] }, signature: SIG }
  expect((await pub.post(`/p/${q.token}/accept`, A)).b.error).toBe('version_changed'); expect((await pub.post(`/p/${q.token}/accept`, { ...A, version: 2, signature: null })).b.field).toBe('signature'); expect((await pub.post(`/p/${q.token}/accept`, { ...A, version: 2, consent: false })).b.field).toBe('consent')
  const r = await pub.post(`/p/${q.token}/accept`, { ...A, version: 2 }); expect(r.s).toBe(200); expect(r.b.accepted.total).toBe(Math.round((25000 + 3000 + 50000) * 1.16)); expect(r.b.accepted.deposit).toBe(r.b.accepted.total / 2); expect(r.b.accepted.sha256).toHaveLength(64)
  // inmutable: API y base
  expect((await pub.post(`/p/${q.token}/accept`, { ...A, version: 2 })).b.error).toBe('accepted_locked'); expect((await u.put('/quotes/' + q.id, { doc: g.doc, rev: 99, force: true })).b.error).toBe('accepted_locked'); expect((await u.del('/quotes/' + q.id)).s).toBe(409); expect((await u.post(`/quotes/${q.id}/status`, { status: 'rejected' })).s).toBe(409)
  expect(() => sql("UPDATE quotes SET total=1 WHERE id=?", q.id)).toThrow(/accepted_locked/); expect(() => sql("UPDATE quote_versions SET doc='{}' WHERE quote_id=?", q.id)).toThrow(/version_locked/)
  g = (await u.get('/quotes/' + q.id)).b; expect(g.accepted).toMatchObject({ name: 'Ana Ruiz', method: 'signature', version: 2 }); expect(g.accepted.consent).toContain('firma electrónica'); expect((await u.get('/clients/' + cl)).b.client.class).toBe('active')
  expect((await u.get('/notifications')).b.map((n: any) => n.kind)).toEqual(expect.arrayContaining(['viewed', 'changes', 'accepted']))
  // factura idempotente con lo elegido
  const i = (await u.post(`/quotes/${q.id}/invoice`)).b; expect((await u.post(`/quotes/${q.id}/invoice`)).b.id).toBe(i.id); expect((await u.get('/invoices/' + i.id)).b.total).toBe(r.b.accepted.total)
})
test('dos aceptaciones simultáneas: solo una queda registrada', async () => { const u = await user(), q = await sent(u), r = await Promise.all([1, 2, 3].map((n) => new User().post(`/p/${q.token}/accept`, { name: 'N' + n, consent: true, version: 1 }))); expect(r.filter((x) => x.s === 200).length).toBe(1); expect(sql("SELECT count(*) n FROM events WHERE ref_id=? AND kind='accepted'", q.id)[0].n).toBe(1) })
test('enlaces: revocar, renovar, vencer y cotización vencida', async () => {
  const u = await user(), q = await sent(u); expect((await u.post(`/quotes/${q.id}/link`, { renew: true })).b.url).not.toBe(q.url); expect((await pub.get('/p/' + q.token)).b.error).toBe('revoked')
  const l = (await u.post(`/quotes/${q.id}/link`, { days: 5 })).b, tk = l.url.split('/p/')[1]; expect((await pub.get('/p/' + tk)).s).toBe(200); sql('UPDATE links SET expires_at=1 WHERE id=?', l.id); expect((await pub.get('/p/' + tk)).b.error).toBe('link_expired')
  const w = await sent(u); sql("UPDATE quote_versions SET total=total WHERE 0"); const past = await quote(u, { expiryDate: '2020-01-01' }); expect((await u.post(`/quotes/${past.id}/send`, { rev: 1 })).b.error).toBe('expired_date'); expect((await u.post(`/quotes/${w.id}/send`, { rev: 99 })).b.error).toBe('conflict')
})
test('aceptación manual exige nota y queda marcada', async () => { const u = await user(), q = await sent(u); expect((await u.post(`/quotes/${q.id}/status`, { status: 'accepted' })).s).toBe(400); expect((await u.post(`/quotes/${q.id}/status`, { status: 'accepted', note: 'Por teléfono' })).s).toBe(200); expect((await pub.get('/p/' + q.token)).b.accepted.manual).toBe(true) })
test('archivos: tipo real, cuota y acceso solo desde la cotización', async () => {
  const u = await user('professional'), f = (await u.raw('POST', '/api/files', PNG, { 'x-name': 'foto.png' })), fid = ((await f.json()) as any).id; expect((await u.req('POST', '/files', new TextEncoder().encode('<svg onload=alert(1)>'))).b.error).toBe('bad_type')
  const o = (await (await u.raw('POST', '/api/files', PNG)).json() as any).id, q = await sent(u, { photos: [{ id: fid }] }), r = await pub.raw('GET', `/api/p/${q.token}/files/${fid}`); expect(r.status).toBe(200); expect(new Uint8Array(await r.arrayBuffer())).toEqual(PNG); expect(r.headers.get('content-security-policy')).toContain('sandbox')
  expect((await pub.get(`/p/${q.token}/files/${o}`)).s).toBe(404); sql('UPDATE files SET size=5000000000 WHERE id=?', o); expect((await u.req('POST', '/files', PNG)).b.error).toBe('limit_storage')
})
test('facturas y pagos: sin sobrepago ni cambios tras emitir', async () => {
  const u = await user('professional'), i = id(); await u.put('/invoices/' + i, { doc: doc() }); expect((await u.post(`/invoices/${i}/payments`, { amount: 100, method: 'x', paid_on: '2026-12-24' })).b.error).toBe('not_issued')
  const url = (await u.post(`/invoices/${i}/issue`)).b.url; expect((await u.put('/invoices/' + i, { doc: doc({ title: 'z' }), rev: 1 })).b.error).toBe('issued_locked'); expect(() => sql('UPDATE invoices SET total=1 WHERE id=?', i)).toThrow(/issued_locked/)
  const r = await Promise.all([1, 2, 3].map(() => u.post(`/invoices/${i}/payments`, { amount: 10000, method: 'Efectivo', paid_on: '2026-12-24', kind: 'deposit' }))); expect(r.filter((x) => x.s === 200).length).toBe(2); expect(r.find((x) => x.s !== 200)!.b.error).toBe('overpaid')
  expect((await u.post(`/invoices/${i}/void`)).b.error).toBe('has_payments'); expect((await pub.get('/p/' + url.split('/p/')[1])).b).toMatchObject({ kind: 'invoice', total: 25000, paid: 20000 })
  for (const p of (await u.get('/invoices/' + i)).b.payments) await u.del('/payments/' + p.id); expect((await u.get('/invoices/' + i)).b.paid).toBe(0); expect((await u.post(`/invoices/${i}/void`)).s).toBe(200); expect((await pub.get('/p/' + url.split('/p/')[1])).s).toBe(410)
  expect((await u.get('/reports/accounting')).b.invoices).toHaveLength(1)
})
test('estadísticas separan potencial, facturado y cobrado', async () => {
  const u = await user('business'); await sent(u); const q = await sent(u); await pub.post(`/p/${q.token}/accept`, { name: 'A', consent: true, version: 1, signature: SIG }); const i = (await u.post(`/quotes/${q.id}/invoice`)).b; await u.post(`/invoices/${i.id}/issue`); await u.post(`/invoices/${i.id}/payments`, { amount: 5000, method: 'x', paid_on: new Date().toISOString().slice(0, 10) })
  const s = (await u.get('/stats')).b; expect(s.current).toMatchObject({ created: 2, potential: 25000, confirmed: 25000, invoiced: 25000, collected: 5000, conversion: 100 }); expect(s.open.balance).toBe(20000)
  const sv = (await u.get('/reports/services')).b; expect(sv.rows[0].net).toBeGreaterThan(0); for (const p of ['/reports/team', '/reports/monthly']) expect((await u.get(p)).s).toBe(200)
})
test('diseño propio: logo, color y estilo quedan congelados en lo enviado; Free no los obtiene', async () => {
  const u = await user('professional'), up = async (x: User) => ((await (await x.raw('POST', '/api/files', PNG)).json()) as any).id, l1 = await up(u), l2 = await up(u)
  await u.put('/org', { logo: l1, settings: { color: '#112233', look: { pos: 'right', size: 'l', foot: 'Gracias' } } }); expect((await u.get('/auth/me')).b.org.settings).toMatchObject({ color: '#112233', look: { pos: 'right', size: 'l', foot: 'Gracias' } })
  const own = await sent(u, { template: 'premium', look: { logo: l2, color: '#BE123C', pos: 'center', size: 'l', foot: 'Hasta pronto' } }), def = await sent(u)
  const p = (await pub.get('/p/' + own.token)).b; expect(p.brand).toMatchObject({ color: '#BE123C', pos: 'center', size: 'l', logo: true }); expect(p.doc.look.foot).toBe('Hasta pronto'); expect((await pub.raw('GET', `/api/p/${own.token}/files/logo`)).status).toBe(200)
  await u.put('/org', { logo: null, settings: { color: '#445566' } }); expect((await pub.get('/p/' + def.token)).b.brand).toMatchObject({ color: '#112233', logo: true }) // lo enviado no cambia
  const h = await sent(u, { look: { hide: true } }); expect((await pub.get('/p/' + h.token)).b.brand.logo).toBe(false); expect((await pub.raw('GET', `/api/p/${h.token}/files/logo`)).status).toBe(404)
  expect((await u.put('/quotes/' + id(), { doc: doc({ look: { color: 'red;}' } }) })).s).toBe(400)
  const f = await user(), fl = await up(f), q = await sent(f, { look: { logo: fl, color: '#BE123C', foot: 'x' } }), b = (await pub.get('/p/' + q.token)).b; expect(b.brand.logo).toBe(false); expect(b.brand.color).not.toBe('#BE123C'); expect(b.doc.look).toBeUndefined(); expect((await f.put('/quotes/' + id(), { doc: doc({ look: { logo: l1 } }) })).s).toBe(200)
  const o = await user('professional'); expect((await o.put('/quotes/' + id(), { doc: doc({ look: { logo: l1 } }) })).s).toBe(400) // logo de otra empresa
})
