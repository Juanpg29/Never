import { inject } from 'vitest'
import { createHash, createHmac, randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { PORT, VARS } from '../server.ts'
import { emptyDoc, emptyItem, type QuoteDoc } from '../../src/shared/quote.ts'
export const B = `http://127.0.0.1:${PORT}`
export const id = () => randomUUID()
export const key = (s: string) => createHash('sha256').update(s).digest('hex') // sustituye a PBKDF2: el servidor solo ve 64 hex
const rip = () => `10.${(Math.random() * 255) | 0}.${(Math.random() * 255) | 0}.${(Math.random() * 255) | 0}`
export class User {
  cookie = ''; ip = rip(); constructor(public email = `u-${id()}@example.com`, public pass = 'x') {}
  async raw(method: string, path: string, body?: any, headers: Record<string, string> = {}) {
    const bin = body instanceof Uint8Array
    const r = await fetch(B + path, { method, redirect: 'manual', headers: { 'x-qp': '1', 'cf-connecting-ip': this.ip, ...(this.cookie ? { cookie: this.cookie } : {}), ...(body !== undefined && !bin ? { 'content-type': 'application/json' } : {}), ...headers }, body: body === undefined ? undefined : bin ? body as any : JSON.stringify(body) })
    const c = r.headers.getSetCookie().find((x) => x.startsWith('qp=')); if (c) this.cookie = c.split(';')[0]
    return r
  }
  async req(method: string, path: string, body?: any, headers?: any): Promise<{ s: number; b: any; h: Headers }> { const r = await this.raw(method, '/api' + path, body, headers), t = await r.text(); let b: any = t; try { b = JSON.parse(t) } catch {} return { s: r.status, b, h: r.headers } }
  get = (p: string) => this.req('GET', p); post = (p: string, b: any = {}) => this.req('POST', p, b); put = (p: string, b: any) => this.req('PUT', p, b); del = (p: string) => this.req('DELETE', p)
  async register(o: any = {}) { const r = await this.post('/auth/register', { email: this.email, name: 'Prueba', key: key(this.pass), org: 'Empresa ' + this.email.slice(0, 6), terms: true, ...o }); if (r.s !== 200) throw new Error(JSON.stringify(r)); return r.b }
  async orgId() { return (await this.get('/auth/me')).b.org.id }
  async plan(p: string) { sql('UPDATE orgs SET plan=?,plan_status=?,plan_source=?,plan_until=? WHERE id=?', p, 'active', 'admin', Date.now() + 30 * 864e5, await this.orgId()) }
}
export async function user(plan?: string, o?: any) { const u = new User(); await u.register(o); if (plan) await u.plan(plan); return u }
let db: DatabaseSync
export function sql(q: string, ...p: any[]): any[] {
  if (!db) { const root = join(inject('dir' as never) as string, 'v3/d1/miniflare-D1DatabaseObject'), f = readdirSync(root).filter((x) => x.endsWith('.sqlite') && x !== 'metadata.sqlite').sort((a, b) => statSync(join(root, b)).size - statSync(join(root, a)).size)[0]; db = new DatabaseSync(join(root, f)); db.exec('PRAGMA busy_timeout=5000') }
  const s = db.prepare(q); return /^\s*(select|with)|returning/i.test(q) ? s.all(...p) : (s.run(...p), [])
}
export const doc = (o: Partial<QuoteDoc> = {}): QuoteDoc => emptyDoc({ title: 'Cocina', items: [emptyItem({ name: 'Mano de obra', qty: '2', price: '100', cost: '60', kind: 'labor' }), emptyItem({ name: 'Material', qty: '1', price: '50', cost: '40', kind: 'material' })], ...o })
export async function quote(u: User, o: Partial<QuoteDoc> = {}, extra: any = {}) { const q = id(), r = await u.put('/quotes/' + q, { doc: doc(o), ...extra }); if (r.s !== 200) throw new Error(JSON.stringify(r)); return { id: q, ...r.b } }
export async function sent(u: User, o: Partial<QuoteDoc> = {}, extra: any = {}) { const q = await quote(u, o, extra), r = await u.post(`/quotes/${q.id}/send`, { rev: q.rev }); if (r.s !== 200) throw new Error(JSON.stringify(r)); return { ...q, token: r.b.url.split('/p/')[1] as string, url: r.b.url } }
export const PNG = new Uint8Array(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'))
export const SIG = 'data:image/png;base64,' + Buffer.from(PNG).toString('base64')
export const mock = async () => (await (await fetch(VARS.STRIPE_API + '/_log')).json()) as any[]
export async function hook(event: any, secret = VARS.STRIPE_WEBHOOK_SECRET, at = Math.floor(Date.now() / 1000)) { const raw = JSON.stringify(event); const r = await fetch(B + '/api/stripe/webhook', { method: 'POST', headers: { 'stripe-signature': `t=${at},v1=${createHmac('sha256', secret).update(`${at}.${raw}`).digest('hex')}` }, body: raw }); return { s: r.status, b: (await r.json()) as any } }
export const cron = async () => { const r = await fetch(B + '/cdn-cgi/handler/scheduled?cron=17+11+*+*+*'); if (!r.ok) throw new Error('cron ' + r.status) ; await new Promise((k) => setTimeout(k, 600)) }
export function totp(secret: string, shift = 0) { const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = ''; for (const c of secret) bits += A.indexOf(c).toString(2).padStart(5, '0'); const k = Buffer.from(bits.match(/.{8}/g)!.map((x) => parseInt(x, 2))), m = Buffer.alloc(8); m.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000) + shift)); const h = createHmac('sha1', k).update(m).digest(), o = h[19] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0') }
