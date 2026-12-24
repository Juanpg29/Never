import { API, getToken, NATIVE, setToken } from './native.ts'
import type { QuoteDoc } from '../shared/quote.ts'

export class ApiError extends Error { constructor(public code: string, public status: number, public info: any = {}) { super(code) } }
export async function api<T = any>(method: string, path: string, data?: unknown): Promise<T> {
  let r: Response
  try {
    r = await fetch(`${API}/api${path}`, { method, credentials: NATIVE ? 'omit' : 'same-origin', headers: { 'x-qp': '1', ...(NATIVE ? { 'x-qp-native': '1', ...(getToken() ? { authorization: `Bearer ${getToken()}` } : {}) } : {}), ...(data !== undefined && !(data instanceof Blob) ? { 'content-type': 'application/json' } : {}), ...(data instanceof File ? { 'x-name': encodeURIComponent(data.name) } : {}) }, body: data === undefined ? undefined : data instanceof Blob ? data : JSON.stringify(data) })
  } catch { throw new ApiError('offline', 0) }
  const j: any = await r.json().catch(() => ({}))
  if (!r.ok) { if (r.status === 401 && j.error === 'unauthenticated') dispatchEvent(new Event('qp-logout')); throw new ApiError(j.error ?? 'internal', r.status, j) }
  if (j.token) await setToken(j.token)
  return j
}
export const get = <T = any>(p: string) => api<T>('GET', p)
export const post = <T = any>(p: string, d: unknown = {}) => api<T>('POST', p, d)
export const put = <T = any>(p: string, d: unknown) => api<T>('PUT', p, d)
export const del = (p: string) => api('DELETE', p)
export const track = (event: string) => { if (navigator.onLine) post('/ev', { event }).catch(() => {}) }
export async function fileBlob(path: string) { const r = await fetch(`${API}/api${path}`, { credentials: NATIVE ? 'omit' : 'same-origin', headers: getToken() ? { authorization: `Bearer ${getToken()}` } : {} }); if (!r.ok) throw new ApiError('not_found', r.status); return r.blob() }

/** 600 000 iteraciones de PBKDF2 en el dispositivo; la contraseña nunca sale de él. */
export async function deriveKey(email: string, password: string) {
  const te = new TextEncoder(), salt = await crypto.subtle.digest('SHA-256', te.encode('quotepro:' + email.trim().toLowerCase())), k = await crypto.subtle.importKey('raw', te.encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits'])
  return [...new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600_000 }, k, 256))].map((x) => x.toString(16).padStart(2, '0')).join('')
}

/* IndexedDB: caché privada y bandeja de salida. Se borra al cerrar sesión. */
let dbp: Promise<IDBDatabase> | null = null
const db = () => (dbp ??= new Promise((ok, no) => { const r = indexedDB.open('quotepro', 1); r.onupgradeneeded = () => { r.result.createObjectStore('cache'); r.result.createObjectStore('drafts', { keyPath: 'id' }) }; r.onsuccess = () => ok(r.result); r.onerror = () => { dbp = null; no(r.error) } }))
async function tx<T>(store: string, mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> { try { const d = await db(); return await new Promise((ok, no) => { const x = d.transaction(store, mode), r = f(x.objectStore(store)); x.oncomplete = () => ok(r.result); x.onabort = () => no(x.error); r.onerror = () => no(r.error) }) } catch { return undefined } }
let scope = ''
export const setScope = (user: string, org: string) => { scope = `${user}:${org}:` }
export const cacheGet = (k: string) => tx<any>('cache', 'readonly', (s) => s.get(k.startsWith('@') ? k : scope + k))
export const cachePut = (k: string, v: any) => tx('cache', 'readwrite', (s) => s.put(v, k.startsWith('@') ? k : scope + k))
export async function wipe() { await tx('cache', 'readwrite', (s) => s.clear()); await tx('drafts', 'readwrite', (s) => s.clear()); await setToken(null) }

export interface Draft { id: string; scope: string; doc: QuoteDoc; client_id: string | null; branch_id?: string | null; rev: number; at: number; seconds: number; conflict?: boolean; error?: string }
export const draftGet = (id: string) => tx<Draft>('drafts', 'readonly', (s) => s.get(id)).then((d) => (d?.scope === scope ? d : undefined))
export const draftPut = (d: Omit<Draft, 'scope'>) => tx('drafts', 'readwrite', (s) => s.put({ ...d, scope }))
export const draftDel = (id: string) => tx('drafts', 'readwrite', (s) => s.delete(id))
export const drafts = async () => ((await tx<Draft[]>('drafts', 'readonly', (s) => s.getAll())) ?? []).filter((d) => d.scope === scope)
/** Envía un borrador. Solo lo elimina del dispositivo si no cambió mientras viajaba. */
export async function pushDraft(d: Draft | Omit<Draft, 'scope'>, force = false) {
  const r = await put(`/quotes/${d.id}`, { doc: d.doc, client_id: d.client_id, branch_id: d.branch_id, rev: d.rev, seconds: d.seconds, force })
  // en una sola transacción: lo escrito mientras viajaba no se pierde
  await tx('drafts', 'readwrite', (s) => { const g = s.get(d.id); g.addEventListener('success', () => { const cur = g.result as Draft | undefined; if (cur && cur.at === d.at) s.delete(d.id); else if (cur) s.put({ ...cur, rev: r.rev, seconds: Math.max(0, cur.seconds - d.seconds) }) }); return g })
  return r as { id: string; number: string; rev: number; status: string; dirty: number }
}
let syncing = false
/** Borradores abiertos en el editor: solo él los envía. */
export const editing = new Set<string>()
export async function syncDrafts(): Promise<number> {
  if (syncing || !navigator.onLine) return 0
  syncing = true; let n = 0
  try { for (const d of await drafts()) { if (editing.has(d.id) || d.conflict || d.error) continue; try { await pushDraft(d); n++ } catch (e: any) { if (e.code === 'offline') break; if (e.code === 'conflict') await draftPut({ ...d, conflict: true }); else if (e.status && e.status !== 401) await draftPut({ ...d, error: e.code }) } } } finally { syncing = false }
  if (n) dispatchEvent(new Event('qp-synced'))
  return n
}
