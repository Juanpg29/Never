import { Component, lazy, StrictMode, Suspense, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { Link, Redirect, Route, Router, Switch, useLocation } from 'wouter'
import './app.css'
import { NATIVE, unlock } from './native.ts'
import { api, cacheGet, cachePut, drafts, get, post, setScope, syncDrafts, track, wipe } from './api.ts'
import { AppCtx, errText, Icon, Mark, Modal, useApp, type Ctx } from './ui.tsx'
import { t as tr } from '../shared/i18n.ts'
import { Forgot, Login, Onboarding, NoOrg, Register, Reset } from './auth.tsx'

const Portal = lazy(() => import('./portal.tsx')), Home = lazy(() => import('./home.tsx')), Quotes = lazy(() => import('./quotes.tsx')), Quote = lazy(() => import('./quote.tsx')), Clients = lazy(() => import('./clients.tsx')), Client = lazy(() => import('./clients.tsx').then((m) => ({ default: m.ClientPage })))
const Catalog = lazy(() => import('./catalog.tsx')), Invoices = lazy(() => import('./invoices.tsx')), Invoice = lazy(() => import('./invoices.tsx').then((m) => ({ default: m.InvoicePage }))), Tasks = lazy(() => import('./tasks.tsx')), Reports = lazy(() => import('./reports.tsx')), Settings = lazy(() => import('./settings.tsx')), Ceo = lazy(() => import('./ceo.tsx'))

export const setTheme = (v: string) => { if (v === 'auto') { localStorage.removeItem('qp-theme'); delete document.documentElement.dataset.theme } else { localStorage.setItem('qp-theme', v); document.documentElement.dataset.theme = v } }
const th = localStorage.getItem('qp-theme'); if (th) document.documentElement.dataset.theme = th
const qs = new URLSearchParams(location.search)
const startLang = () => (qs.get('lang') ?? localStorage.getItem('qp-lang') ?? navigator.language).startsWith('en') ? 'en' : 'es'
const report = (m: string, d?: string) => { if (navigator.onLine && m && !/ResizeObserver/.test(m)) api('POST', '/err', { message: m.slice(0, 1900), detail: (d ?? '').slice(0, 1400) }).catch(() => {}) }
addEventListener('error', (e) => report(e.message, e.error?.stack)); addEventListener('unhandledrejection', (e) => { if (!(e.reason?.code)) report(String(e.reason?.message ?? e.reason), e.reason?.stack) })

class Boundary extends Component<{ children: ReactNode; lang: string }, { bad: boolean }> {
  state = { bad: false }
  static getDerivedStateFromError() { return { bad: true } }
  componentDidCatch(e: Error) { report(e.message, e.stack) }
  render() { return this.state.bad ? <main className="empty" style={{ minHeight: '100dvh', placeContent: 'center' }}><h1>{tr(this.props.lang, 'Esta pantalla falló')}</h1><p>{tr(this.props.lang, 'Tus borradores siguen guardados. Recarga para continuar.')}</p><button className="btn p" onClick={() => location.reload()}>{tr(this.props.lang, 'Recargar')}</button></main> : this.props.children }
}
function App() {
  const [me, setMe] = useState<any>(undefined), [lang, setL] = useState(startLang), [msg, setMsg] = useState<{ s: string; k: number }>(), [online, setOnline] = useState(navigator.onLine), [locked, setLocked] = useState(false)
  const setLang = useCallback((l: string) => { localStorage.setItem('qp-lang', l); setL(l) }, []), t = useCallback((k: string, v?: any) => tr(lang, k, v), [lang])
  const toast = useCallback((s: string) => setMsg({ s, k: Date.now() }), []), err = useCallback((e: any) => errText(t, e), [t])
  const reload = useCallback(async () => {
    try { const m = await get('/auth/me'); setScope(m.user.id, m.org?.id ?? ''); cachePut('@me', m); setLang(m.user.lang); setMe(m); syncDrafts(); warm() }
    catch (e: any) { if (e.status === 401) setMe(null); else { const m = await cacheGet('@me'); if (m) { setScope(m.user.id, m.org?.id ?? ''); setLang(m.user.lang); setMe(m) } else setMe(null) } }
  }, [setLang])
  const start = useCallback(async () => { const ok = await unlock(t('Desbloquea QuotePro')); setLocked(!ok); if (ok) await reload() }, [reload, t])
  useEffect(() => { start() }, [])
  useEffect(() => { document.documentElement.lang = lang }, [lang])
  useEffect(() => { if (msg) { const i = setTimeout(() => setMsg(undefined), 4500); return () => clearTimeout(i) } }, [msg])
  useEffect(() => {
    const on = () => { setOnline(true); syncDrafts() }, off = () => setOnline(false), out = () => setMe(null), syn = () => toast(t('Tus cambios sin conexión ya están guardados.'))
    const iv = setInterval(syncDrafts, 30_000); addEventListener('online', on); addEventListener('offline', off); addEventListener('qp-logout', out); addEventListener('qp-synced', syn)
    return () => { clearInterval(iv); removeEventListener('online', on); removeEventListener('offline', off); removeEventListener('qp-logout', out); removeEventListener('qp-synced', syn) }
  }, [t, toast])
  const ctx = useMemo<Ctx>(() => ({ me, lang, setLang, reload, toast, t, err, online, can: (p) => !!me?.perms?.includes(p), has: (f) => !!me?.plan?.features?.includes(f) }), [me, lang, setLang, reload, toast, t, err, online])
  return <AppCtx.Provider value={ctx}><Boundary lang={lang}>
    {locked ? <main className="auth"><Brand /><button className="btn p l" onClick={start}>{t('Desbloquear')}</button></main> : me === undefined ? <main className="empty" style={{ minHeight: '100dvh', placeContent: 'center' }} role="status"><Mark /><span className="skip">{t('Cargando…')}</span></main> : <Router base="/app">{!me ? <Out /> : !me.org ? <NoOrg /> : !me.org.onboarded && me.role === 'owner' ? <Onboarding /> : <In />}</Router>}
    <div className="toasts" role="status" aria-live="polite">{msg && <div className="toast" key={msg.k}>{msg.s}</div>}</div></Boundary></AppCtx.Provider>
}
export const Brand = () => <span className="brandname"><Mark />QuotePro</span>
const Out = () => <Switch><Route path="/register" component={Register} /><Route path="/forgot" component={Forgot} /><Route path="/reset" component={Reset} /><Route component={Login} /></Switch>
export async function logout() { try { await post('/auth/logout') } catch {} await wipe(); if (NATIVE) location.reload(); else location.href = '/app/login' }

function In() {
  const { t, me, can, has, online, reload, toast, err } = useApp(), [loc] = useLocation(), [more, setMore] = useState(false), [out, setOut] = useState(0), [invite] = useState(() => new URLSearchParams(location.search).get('invite'))
  useEffect(() => { setMore(false); scrollTo(0, 0); document.getElementById('main')?.focus({ preventScroll: true }) }, [loc])
  useEffect(() => { if (invite) post('/auth/invite/accept', { token: invite }).then(async () => { history.replaceState(null, '', '/app'); await reload(); toast(t('Ya formas parte del equipo.')) }).catch((e) => toast(err(e))) }, [])
  const nav = ([['/', 'home', 'Inicio', true], ['/quotes', 'quote', 'Cotizaciones', true], ['/clients', 'users', 'Clientes', true], ['/invoices', 'inv', 'Facturas', can('invoices')], ['/catalog', 'box', 'Catálogo', true], ['/tasks', 'task', 'Tareas', has('crm')], ['/reports', 'chart', 'Informes', can('stats')], ['/settings', 'gear', 'Ajustes', true]] as [string, string, string, boolean][]).filter((x) => x[3])
  const on = (p: string) => (p === '/' ? loc === '/' : loc.startsWith(p))
  const leave = async () => { const n = navigator.onLine ? (await syncDrafts(), (await drafts()).length) : (await drafts()).length; if (n) setOut(n); else logout() }
  const extra = <>{!!me.user.is_admin && <Link href="/ceo" className={'n' + (on('/ceo') ? ' on' : '')}><Icon n="crown" />{t('Panel del CEO')}</Link>}<button className="n" onClick={leave}><Icon n="x" />{t('Cerrar sesión')}</button></>
  const bell = me.unread > 0 && <span className="count" aria-label={t('{n} avisos sin leer', { n: me.unread })}>{me.unread}</span>
  return <><a className="skip" href="#main">{t('Ir al contenido')}</a><div className="shell">
    <nav className="side" aria-label={t('Principal')}><Link href="/" className="brandname"><Mark />QuotePro</Link>{me.orgs.length > 1 && <select className="in" style={{ marginBottom: 10 }} aria-label={t('Empresa')} value={me.org.id} onChange={async (e) => { await post('/auth/switch', { org: e.target.value }); location.href = '/app' }}>{me.orgs.map((o: any) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>}{nav.map(([p, i, l]) => <Link key={p} href={p} className={'n' + (on(p) ? ' on' : '')} aria-current={on(p) ? 'page' : undefined}><Icon n={i} />{t(l)}{p === '/' && bell}</Link>)}<span className="sp" />{extra}</nav>
    <main className="main" id="main" tabIndex={-1} style={{ outline: 'none' }}>{!online && <p className="msg warn" style={{ marginBottom: 16 }} role="status">{t('Sin conexión. Puedes seguir editando: lo guardaremos en este dispositivo y se enviará al volver.')}</p>}
      <Suspense fallback={<div className="empty muted" role="status">{t('Cargando…')}</div>}><Switch>
        <Route path="/" component={Home} /><Route path="/quotes" component={Quotes} /><Route path="/quotes/:id">{(p) => <Quote key={p.id} id={p.id} />}</Route><Route path="/clients" component={Clients} /><Route path="/clients/:id">{(p) => <Client key={p.id} id={p.id} />}</Route>
        <Route path="/catalog" component={Catalog} /><Route path="/invoices" component={Invoices} /><Route path="/invoices/:id">{(p) => <Invoice key={p.id} id={p.id} />}</Route><Route path="/tasks" component={Tasks} /><Route path="/reports" component={Reports} /><Route path="/settings/:tab?">{(p) => <Settings tab={p.tab ?? 'company'} />}</Route><Route path="/ceo/:tab?">{(p) => (me.user.is_admin ? <Ceo tab={p.tab ?? 'overview'} /> : <Redirect to="/" />)}</Route>
        <Route path="/login"><Redirect to="/" /></Route><Route path="/register"><Redirect to="/" /></Route><Route><div className="empty"><h1>{t('Esta página no existe')}</h1><Link className="btn" href="/">{t('Ir al inicio')}</Link></div></Route>
      </Switch></Suspense></main>
    <nav className="tabbar" aria-label={t('Principal')}><Link href="/" className={on('/') ? 'on' : ''}><Icon n="home" />{t('Inicio')}{bell}</Link><Link href="/quotes" className={on('/quotes') && !loc.endsWith('new') ? 'on' : ''}><Icon n="quote" />{t('Cotizar')}</Link><Link href="/quotes/new" className="new" aria-label={t('Nueva cotización')}><span><Icon n="plus" /></span></Link><Link href="/clients" className={on('/clients') ? 'on' : ''}><Icon n="users" />{t('Clientes')}</Link><button onClick={() => setMore(true)}><Icon n="more" />{t('Más')}</button></nav>
  </div>
  {more && <Modal title={me.org.name} onClose={() => setMore(false)}><div className="side" style={{ display: 'flex', position: 'static', height: 'auto', border: 0, padding: 0 }}>{nav.slice(3).map(([p, i, l]) => <Link key={p} href={p} className="n"><Icon n={i} />{t(l)}</Link>)}{extra}</div></Modal>}
  {out > 0 && <Modal title={t('Hay cambios sin enviar')} onClose={() => setOut(0)}><p>{t('{n} cotizaciones solo están en este dispositivo. Si sales ahora se perderán.', { n: out })}</p><div className="row"><button className="btn p" onClick={() => setOut(0)}>{t('Seguir aquí')}</button><button className="btn d" onClick={logout}>{t('Salir y perderlas')}</button></div></Modal>}</>
}
if (NATIVE && !location.pathname.startsWith('/app')) history.replaceState(null, '', '/app')
const m = /^\/p\/([^/]+)/.exec(location.pathname)
createRoot(document.getElementById('root')!).render(<StrictMode>{m ? <Suspense><Portal token={m[1]} /></Suspense> : <App />}</StrictMode>)
// Con la sesión abierta, el editor y las listas quedan cargados: abren al instante y también si se va la red.
export const warm = () => setTimeout(() => { import('./quote.tsx').catch(() => {}); import('./quotes.tsx').catch(() => {}); import('./clients.tsx').catch(() => {}) }, 1500)
if (!NATIVE && 'serviceWorker' in navigator && import.meta.env.PROD) { navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready).then(async (r) => r.active?.postMessage({ cache: await (await fetch('/precache.json')).json() })).catch(() => {}); addEventListener('appinstalled', () => track('install')) }
