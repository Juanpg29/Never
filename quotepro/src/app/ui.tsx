import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'wouter'
import { ApiError, cacheGet, cachePut, get } from './api.ts'
import { t as tr } from '../shared/i18n.ts'
import { fmtMoney } from '../shared/money.ts'
import type { Feature, Perm } from '../shared/plans.ts'

export interface Ctx { me: any; lang: string; setLang: (l: string) => void; reload: () => Promise<void>; toast: (s: string) => void; t: (k: string, v?: Record<string, string | number>) => string; can: (p: Perm) => boolean; has: (f: Feature) => boolean; err: (e: unknown) => string; online: boolean }
export const AppCtx = createContext<Ctx>(null as any)
export const useApp = () => useContext(AppCtx)
export function errText(t: Ctx['t'], e: any): string {
  const c = e instanceof ApiError ? e.code : 'internal', max = e?.info?.max
  const M: Record<string, string> = {
    offline: t('Sin conexión. Tus borradores están a salvo en este dispositivo.'), bad_login: t('El correo o la contraseña no coinciden.'), email_taken: t('Ese correo ya tiene una cuenta. Inicia sesión.'), bad_code: t('El código no es correcto.'), bad_totp: t('El código de verificación no es correcto o ya se usó.'), bad_password: t('La contraseña actual no es correcta.'),
    rate_limited: t('Demasiados intentos. Espera unos minutos.'), forbidden: t('Tu rol no permite hacer esto. Pídeselo al propietario.'), upgrade: t('Tu plan no incluye esta función. Puedes cambiarlo en Ajustes, Plan y pagos.'), limit_quotes: t('Llegaste a las {n} cotizaciones de este mes.', { n: max }), limit_users: t('Tu plan permite {n} usuarios.', { n: max }), limit_catalog: t('Tu plan permite {n} productos en el catálogo.', { n: max }), limit_storage: t('Llegaste a los {n} MB de archivos de tu plan.', { n: max }), limit_branches: t('Tu plan permite {n} sucursales.', { n: max }),
    accepted_locked: t('La cotización ya fue aceptada y no puede modificarse. Duplícala para hacer una nueva.'), issued_locked: t('La factura ya fue emitida. Anúlala y crea otra si necesitas cambiarla.'), conflict: t('Alguien guardó otra versión mientras editabas.'), version_changed: t('La cotización cambió. Recarga la página para ver la versión actual.'), quote_expired: t('La cotización venció. Pide una actualizada.'), no_items: t('Añade al menos una partida.'), expired_date: t('La fecha de vencimiento ya pasó. Cámbiala antes de enviar.'),
    too_large: t('El archivo es demasiado grande.'), bad_type: t('Usa una foto JPG o PNG, o un PDF.'), overpaid: t('El pago supera el saldo pendiente.'), not_issued: t('Emite la factura antes de registrar pagos.'), has_payments: t('No puedes anular una factura con pagos. Elimina los pagos primero.'), payments_off: t('El cobro con tarjeta aún no está activado.'), stripe_error: t('El proveedor de pagos rechazó la operación. Inténtalo otra vez.'), bad_promo: t('Ese código no es válido o ya venció.'), invite_invalid: t('La invitación venció o ya se usó. Pide otra.'), invite_email: t('Esta invitación es para otro correo.'),
    revoked: t('Este enlace fue desactivado por la empresa.'), link_expired: t('Este enlace venció. Pide uno nuevo a la empresa.'), not_found: t('No lo encontramos. Puede que se haya eliminado.'), in_use: t('No se puede eliminar porque está en uso.'), only_draft: t('Solo se eliminan borradores. Puedes archivarla.'), cancel_subscription_first: t('Cancela primero la suscripción en Plan y pagos.'), need_2fa: t('Activa primero la verificación en dos pasos.'), not_sent: t('Envía la cotización primero.'), not_configured: t('Esta función todavía no está configurada en el servidor.'), admin_exists: t('Ya hay un administrador.'), has_subscription: t('Ya hay una suscripción activa.'), cancel_in_store: t('Cancela la suscripción en la tienda donde la compraste.'), store_other_account: t('Esa compra pertenece a otra cuenta de QuotePro.'), store_error: t('La tienda no respondió. Inténtalo otra vez en unos minutos.'),
    invalid: t('Revisa este dato: {f}', { f: e?.info?.field ?? '' }),
  }
  if (c === 'connect_failed') return e.info?.reason // solo en el panel del propietario
  return M[c] ?? t('Algo falló de nuestro lado. Inténtalo otra vez.')
}
const D: Record<string, string> = {
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z', quote: 'M6 3h9l4 4v14H6zM9 12h7M9 16h5M14 3v5h5', users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-4 3-6 7-6s7 2 7 6M16 4a4 4 0 0 1 0 7M18 15c2.5.7 4 2.700 4 6', box: 'M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10', inv: 'M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM9 8h6M9 12h6', task: 'M4 5h16v15H4zM8 3v4M16 3v4M8 13l3 3 5-6', chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2', gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12l2 1.500-2 3.500-2.500-1-2 1.200L14 20h-4l-.5-2.800-2-1.200-2.500 1-2-3.500L5 12l-2-1.500L5 7l2.500 1 2-1.200L10 4h4l.5 2.800 2 1.200L19 7l2 3.500z', plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6L6 18', dots: 'M5 12h.01M12 12h.01M19 12h.01', bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4', trash: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14', dl: 'M12 4v11M7 11l5 5 5-5M4 20h16', copy: 'M9 9h11v11H9zM5 15H4V4h11v1', send: 'M4 12l16-8-6 16-3-7z', more: 'M4 7h16M4 12h16M4 17h16', cam: 'M4 7h4l2-3h4l2 3h4v13H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', crown: 'M3 8l5 4 4-7 4 7 5-4-2 11H5z', chev: 'M6 9l6 6 6-6', up: 'M6 15l6-6 6 6',
}
export const Icon = ({ n }: { n: string }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={D[n]} /></svg>
export const Mark = () => <svg className="mark" viewBox="0 0 32 32" aria-hidden="true"><path d="M28.600 13A13 13 0 1 0 23.600 26.500" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /><path d="M11 19.500l5 5L29 12.500" fill="none" stroke="var(--brand)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></svg>
export const money = (n: number | bigint, c: string, l: string) => fmtMoney(n, c, l)
export const day = (d: string | number | null | undefined, l: string) => (!d ? '—' : new Date(typeof d === 'string' ? d + 'T12:00:00Z' : d).toLocaleDateString(l, { day: 'numeric', month: 'short', year: 'numeric', ...(typeof d === 'string' ? { timeZone: 'UTC' } : {}) }))
export const when = (d: number, l: string) => new Date(d).toLocaleString(l, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

/** Lee de la red y, mientras tanto o sin conexión, de la copia privada del dispositivo. */
export function useGet<T = any>(path: string | null) {
  const [s, set] = useState<{ data?: T; error?: any; stale?: boolean; path?: string | null }>({}), ref = useRef(path)
  ref.current = path
  const load = useCallback(async () => {
    if (!path) return
    try { const d = await get<T>(path); if (ref.current === path) set({ data: d, path }); cachePut(path, d) } catch (e) { const c = await cacheGet(path); if (ref.current === path) set((o) => ({ data: c ?? (o.path === path ? o.data : undefined), error: c ? undefined : e, stale: true, path })) }
  }, [path])
  useEffect(() => { let live = true; if (path) cacheGet(path).then((c) => { if (c && live) set((s) => (s.path === path && s.data ? s : { data: c, stale: true, path })) }); load(); return () => { live = false } }, [load, path])
  useEffect(() => { const f = () => load(); addEventListener('qp-synced', f); addEventListener('online', f); return () => { removeEventListener('qp-synced', f); removeEventListener('online', f) } }, [load])
  const cur = s.path === path
  return { data: cur ? s.data : undefined, error: cur ? s.error : undefined, stale: s.stale, reload: load }
}
export function useAct() { // evita dobles envíos y muestra errores
  const { toast, err } = useApp(), [busy, setBusy] = useState(false), lock = useRef(false)
  const act = useCallback(async (f: () => Promise<any>, ok?: string) => { if (lock.current) return; lock.current = true; setBusy(true); try { const r = await f(); if (ok) toast(ok); return r ?? true } catch (e) { toast(err(e)); return undefined } finally { lock.current = false; setBusy(false) } }, [toast, err])
  return [act, busy] as const
}
export const Load = ({ s, children }: { s: { data?: any; error?: any; reload: () => void }; children: (d: any) => ReactNode }) => { const { t, err } = useApp(); if (s.data !== undefined) return <>{children(s.data)}</>; if (s.error) return <div className="empty" role="alert"><p>{err(s.error)}</p><button className="btn" onClick={s.reload}>{t('Reintentar')}</button></div>; return <div className="empty muted" role="status">{t('Cargando…')}</div> }
export function F({ l, hint, children, ...p }: { l: string; hint?: string; children?: ReactNode } & React.InputHTMLAttributes<HTMLInputElement>) { const id = useId(); return <div className="f"><label className="f">{l}{children ?? <input className="in" aria-describedby={hint ? id : undefined} {...p} />}</label>{hint && <small id={id}>{hint}</small>}</div> }
export const Check = ({ l, hint, ...p }: { l: ReactNode; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) => <label className="chk"><input type="checkbox" {...p} /><span>{l}{hint && <small>{hint}</small>}</span></label>
export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const r = useRef<HTMLDialogElement>(null), id = useId(), { t } = useApp()
  useEffect(() => { const d = r.current!; if (!d.open) d.showModal(); return () => d.close() }, [])
  return <dialog ref={r} className="modal" style={wide ? { width: 'min(820px, calc(100vw - 24px))' } : undefined} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose() }}><header><h2 id={id}>{title}</h2><button className="ic" aria-label={t('Cerrar')} onClick={onClose}><Icon n="x" /></button></header><div className="mb">{children}</div></dialog>
}
export function Confirm({ title, text, yes, danger, onYes, onClose }: { title: string; text: string; yes: string; danger?: boolean; onYes: () => Promise<any> | void; onClose: () => void }) { const { t } = useApp(), [act, busy] = useAct(); return <Modal title={title} onClose={onClose}><p>{text}</p><div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn" onClick={onClose}>{t('Volver')}</button><button className={'btn ' + (danger ? 'd' : 'p')} disabled={busy} onClick={() => act(async () => { await onYes(); onClose() })}>{yes}</button></div></Modal> }
export const Head = ({ title, children }: { title: string; children?: ReactNode }) => { useEffect(() => { document.title = `${title} · QuotePro` }, [title]); return <div className="head"><h1>{title}</h1><div className="acts">{children}</div></div> }
export const Empty = ({ title, text, children }: { title: string; text: string; children?: ReactNode }) => <div className="card empty"><h2>{title}</h2><p>{text}</p>{children}</div>
export function Tabs({ items, value, onChange }: { items: [string, string][]; value: string; onChange: (v: string) => void }) { const box = useRef<HTMLDivElement>(null); useEffect(() => { const b = box.current, e = b?.querySelector<HTMLElement>('.on'); if (b && e) b.scrollLeft = e.offsetLeft - b.offsetLeft - (b.clientWidth - e.clientWidth) / 2 }, [value]); return <div className="tabs" role="tablist" ref={box}>{items.map(([v, l]) => <button key={v} role="tab" aria-selected={v === value} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>{l}</button>)}</div> }
export function Upgrade({ f }: { f: string }) { const { t, can } = useApp(); return <div className="msg warn" role="note"><span>{f}</span>{can('billing') && <Link className="btn s" href="/settings/billing">{t('Ver planes')}</Link>}</div> }
const ST: Record<string, [string, string]> = { draft: ['', 'Borrador'], sent: ['info', 'Enviada'], viewed: ['info', 'Vista'], changes: ['warn', 'Pide cambios'], accepted: ['ok', 'Aceptada'], rejected: ['bad', 'Rechazada'], expired: ['', 'Vencida'], issued: ['info', 'Emitida'], void: ['', 'Anulada'], paid: ['ok', 'Pagada'], partial: ['warn', 'Pago parcial'], overdue: ['bad', 'Atrasada'] }
export const Status = ({ s }: { s: string }) => { const { t } = useApp(), [c, l] = ST[s] ?? ['', s]; return <span className={'pill ' + c}>{t(l)}</span> }
export const invStatus = (i: any) => (i.status !== 'issued' ? i.status : i.paid >= i.total ? 'paid' : i.due_date && i.due_date < new Date().toISOString().slice(0, 10) ? 'overdue' : i.paid > 0 ? 'partial' : 'issued')
/** Campo numérico que acepta coma o punto decimal */
export function Dec({ value, onChange, ...p }: { value: string; onChange: (v: string) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) { return <input className="in num" inputMode="decimal" autoComplete="off" {...p} value={value ?? ''} onFocus={(e) => e.target.select()} onChange={(e) => { let v = e.target.value.replace(/[^\d.,-]/g, ''); if (v.includes(',') && v.includes('.')) v = v.lastIndexOf(',') > v.lastIndexOf('.') ? v.replace(/\./g, '').replace(',', '.') : v.replace(/,/g, ''); else v = v.replace(',', '.'); if ((v.match(/\./g) ?? []).length > 1) return; onChange(v) }} /> }
export function AC<T>({ value, onText, options, onPick, render, label, placeholder, extra, invalid }: { value: string; onText: (s: string) => void; options: T[]; onPick: (x: T) => void; render: (x: T) => ReactNode; label: string; placeholder?: string; extra?: { label: string; run: () => void } | null; invalid?: boolean }) {
  const [open, setOpen] = useState(false), [i, setI] = useState(-1), id = useId(), n = options.length + (extra ? 1 : 0), go = (k: number) => { if (k < options.length) onPick(options[k]); else extra?.run(); setOpen(false); setI(-1) }
  return <div className="ac" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}>
    <input className="in" role="combobox" aria-expanded={open && n > 0} aria-controls={id} aria-label={label} aria-invalid={invalid} aria-activedescendant={i >= 0 ? `${id}-${i}` : undefined} autoComplete="off" placeholder={placeholder} value={value} onFocus={() => setOpen(true)} onChange={(e) => { onText(e.target.value); setOpen(true); setI(-1) }}
      onKeyDown={(e) => { if (e.key === 'ArrowDown' && n) { e.preventDefault(); setOpen(true); setI((i + 1) % n) } else if (e.key === 'ArrowUp' && n) { e.preventDefault(); setI((i - 1 + n) % n) } else if (e.key === 'Enter' && open && i >= 0) { e.preventDefault(); go(i) } else if (e.key === 'Escape' && open) { e.stopPropagation(); setOpen(false) } }} />
    {open && n > 0 && <div className="acl" role="listbox" id={id}>{options.map((o, k) => <button type="button" tabIndex={-1} role="option" id={`${id}-${k}`} aria-selected={i === k} className={i === k ? 'on' : ''} key={k} onMouseDown={(e) => e.preventDefault()} onClick={() => go(k)}>{render(o)}</button>)}{extra && <button type="button" tabIndex={-1} role="option" aria-selected={i === options.length} id={`${id}-${options.length}`} className={i === options.length ? 'on' : ''} onMouseDown={(e) => e.preventDefault()} onClick={() => go(options.length)}><b>{extra.label}</b></button>}</div>}
  </div>
}
export function SignPad({ onChange, label }: { onChange: (png: string | null) => void; label: string }) {
  const r = useRef<HTMLCanvasElement>(null), down = useRef(false), any = useRef(false), { t } = useApp()
  useEffect(() => { const c = r.current!; c.width = c.offsetWidth * 2; c.height = c.offsetHeight * 2; const x = c.getContext('2d')!; x.scale(2, 2); x.lineWidth = 2.4; x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = '#13201B' }, [])
  const at = (e: React.PointerEvent) => { const b = r.current!.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top] as const }
  const out = () => { const c = r.current!, s = document.createElement('canvas'), k = Math.min(1, 480 / c.width); s.width = c.width * k; s.height = c.height * k; s.getContext('2d')!.drawImage(c, 0, 0, s.width, s.height); onChange(any.current ? s.toDataURL('image/png') : null) }
  return <div><canvas ref={r} className="sigpad" role="img" aria-label={label} onPointerDown={(e) => { r.current!.setPointerCapture(e.pointerId); down.current = true; const x = r.current!.getContext('2d')!; x.beginPath(); x.moveTo(...at(e)) }} onPointerMove={(e) => { if (!down.current) return; any.current = true; const x = r.current!.getContext('2d')!; x.lineTo(...at(e)); x.stroke() }} onPointerUp={() => { down.current = false; out() }} />
    <button type="button" className="btn t s" onClick={() => { any.current = false; r.current!.getContext('2d')!.clearRect(0, 0, 9999, 9999); onChange(null) }}>{t('Borrar firma')}</button></div>
}
/** Reduce la imagen en el dispositivo (también elimina metadatos como la ubicación). */
export async function shrink(f: File, max = 1400): Promise<File> {
  if (!f.type.startsWith('image/')) return f
  const b = await createImageBitmap(f), k = Math.min(1, max / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height)
  const png = f.type === 'image/png' && max <= 600, blob = await new Promise<Blob>((ok) => c.toBlob((x) => ok(x!), png ? 'image/png' : 'image/jpeg', 0.8)); return new File([blob], f.name.replace(/\.\w+$/, png ? '.png' : '.jpg'), { type: blob.type })
}
export const csv = (rows: (string | number | null | undefined)[][]) => '\ufeff' + rows.map((r) => r.map((v) => { let s = String(v ?? ''); if (/^[=+@\t\r]|^-\D/.test(s)) s = "'" + s; return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }).join(',')).join('\r\n')
export async function readSheet(f: File): Promise<string[][]> {
  if (/\.xlsx$/i.test(f.name)) { const m: any = await import('read-excel-file/browser'), r: any = await (m.readSheet ?? m.default)(f), rows = Array.isArray(r[0]) ? r : r[0]?.data ?? []; return rows.map((x: any[]) => x.map((v) => (v == null ? '' : String(v)))) }
  const s = (await f.text()).replace(/^\ufeff/, ''), first = s.split('\n')[0], sep = (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ';' : ',', out: string[][] = [[]]; let cur = '', q = false
  for (let i = 0; i < s.length; i++) { const c = s[i]; if (q) { if (c === '"') { if (s[i + 1] === '"') { cur += '"'; i++ } else q = false } else cur += c } else if (c === '"') q = true; else if (c === sep) { out.at(-1)!.push(cur); cur = '' } else if (c === '\n') { out.at(-1)!.push(cur.replace(/\r$/, '')); out.push([]); cur = '' } else cur += c }
  out.at(-1)!.push(cur.replace(/\r$/, '')); return out.filter((r) => r.some((v) => v.trim()))
}
export { tr, Link, useLocation }
