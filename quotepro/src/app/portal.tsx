import { useEffect, useState } from 'react'
import { get, post } from './api.ts'
import { DocView, Img, makePdf } from './doc.tsx'
import { AppCtx, Check, day, F, Icon, Modal, SignPad, Status, errText, when } from './ui.tsx'
import { computeTotals, defaultChoice, type Choice } from '../shared/quote.ts'
import { fmtMoney } from '../shared/money.ts'
import { onColor } from '../shared/pdf.ts'
import { t as tr } from '../shared/i18n.ts'

export default function Portal({ token }: { token: string }) {
  const [x, set] = useState<any>(), [error, setError] = useState<any>(), [toastMsg, toast] = useState(''), qs = new URLSearchParams(location.search), preview = qs.has('preview')
  const [lang, setLang] = useState(navigator.language.startsWith('es') ? 'es' : 'en'), t = (k: string, v?: any) => tr(lang, k, v)
  const load = () => get(`/p/${token}${preview ? '?preview=1' : ''}`).then((d) => { set(d); setLang(d.doc.lang); setError(null); document.title = `${d.number} · ${d.brand.name}` }).catch(setError)
  useEffect(() => { load() }, [])
  useEffect(() => { document.documentElement.lang = lang }, [lang]); useEffect(() => { if (toastMsg) { const i = setTimeout(() => toast(''), 4500); return () => clearTimeout(i) } }, [toastMsg])
  const ctx: any = { t, lang, toast, err: (e: any) => errText(t, e), can: () => true, has: () => true }
  return <AppCtx.Provider value={ctx}>{qs.has('baja') && x ? <Unsub token={token} /> : x ? (x.kind === 'quote' ? <Quote x={x} token={token} reload={load} preview={preview} /> : <Invoice x={x} token={token} />) : <main className="pt empty">{error ? <><h1>{t('No podemos mostrar este documento')}</h1><p role="alert">{ctx.err(error)}</p></> : <p role="status">{t('Cargando…')}</p>}</main>}
    <div className="toasts" role="status">{toastMsg && <div className="toast">{toastMsg}</div>}</div></AppCtx.Provider>
}
const Unsub = ({ token }: { token: string }) => { const [ok, set] = useState(false), t = (k: string) => tr(document.documentElement.lang, k); return <main className="pt empty"><h1>{t('Recordatorios por correo')}</h1>{ok ? <p role="status">{t('Listo. No recibirás más recordatorios de esta empresa.')}</p> : <button className="btn p" onClick={() => post(`/p/${token}/unsubscribe`).then(() => set(true))}>{t('Dejar de recibirlos')}</button>}</main> }
const css = (b: any) => ({ ['--pb' as any]: b.color, ['--po' as any]: onColor(b.color) })
function Top({ x, token, label }: { x: any; token: string; label: string }) {
  const b = x.brand, L = x.doc.lang
  return <header className="pthead"><div>{b.logo && <Img path={`/p/${token}/files/logo`} alt={b.name} />}<b className="bold" style={{ fontSize: '1.15rem' }}>{b.name}</b><p className="muted sm">{[b.phone, b.email, b.address].filter(Boolean).join(' · ')}</p></div><div className="r"><p className="bold">{label} {x.number}</p><p className="muted sm">{day(x.doc.issueDate, L)}</p></div></header>
}
function Quote({ x, token, reload, preview }: { x: any; token: string; reload: () => Promise<any>; preview: boolean }) {
  const d = x.doc, L = d.lang, t = (k: string, v?: any) => tr(L, k, v), [choice, setChoice] = useState<Choice>(x.choice ?? defaultChoice(d)), [dlg, setDlg] = useState(''), [busy, setBusy] = useState(false), [err, setErr] = useState(''), open = ['sent', 'viewed', 'changes'].includes(x.status), total = computeTotals(d, choice).total
  const [name, setName] = useState(x.client?.name ?? ''), [sig, setSig] = useState<string | null>(null), [consent, setConsent] = useState(false), [text, setText] = useState(''), needSig = x.brand.esign && d.sign
  const act = async (f: () => Promise<any>) => { setBusy(true); setErr(''); try { await f(); setDlg(''); setText(''); await reload(); scrollTo({ top: 0, behavior: 'smooth' }) } catch (e: any) { setErr(errText(t, e)); if (e.code === 'version_changed') reload() } finally { setBusy(false) } }
  const pdf = () => makePdf({ kind: 'quote', number: x.number, doc: d, client: x.client, choice, version: x.version, accepted: x.accepted, url: location.origin + location.pathname, brand: x.brand, logo: x.brand.logo, base: `/p/${token}/files` })
  return <div style={css(x.brand)}><div className="band" style={{ height: 7, background: 'var(--pb)' }} /><main className="pt">
    {preview && <p className="msg" style={{ marginBottom: 18 }}>{t('Vista previa: así la ve tu cliente.')}</p>}<Top x={x} token={token} label={t('Cotización')} />
    <div className="stack">
      <div><h1>{d.title || t('Tu cotización')}</h1><p className="muted" style={{ marginTop: 8 }}>{x.client?.name && <>{t('Preparada para {n}', { n: x.client.name })}. </>}{d.expiryDate && x.status !== 'accepted' && t('Válida hasta el {d}.', { d: day(d.expiryDate, L) })}</p></div>
      {x.status === 'accepted' && <div className="msg ok" role="status"><div><b>{x.accepted.manual ? t('Aceptación registrada por la empresa') : t('Aceptada por {n}', { n: x.accepted.name })}</b><br /><span className="sm">{when(x.accepted.at, L)} · {fmtMoney(x.accepted.total, d.currency, L)}</span></div></div>}
      {x.status === 'accepted' && (x.brand.payMethods || x.brand.payLink) && <section className="card"><h2>{t('Cómo pagar')}</h2>{x.accepted.deposit > 0 && <p>{t('Depósito para comenzar')}: <b className="num">{fmtMoney(x.accepted.deposit, d.currency, L)}</b></p>}<p className="prose muted">{x.brand.payMethods}</p>{x.brand.payLink && <PayLink url={x.brand.payLink} />}</section>}
      {x.status === 'rejected' && <p className="msg">{t('Rechazaste esta cotización. Si cambias de idea, escribe a la empresa.')}</p>}{x.status === 'expired' && <p className="msg warn">{t('Esta cotización venció. Puedes pedir una actualizada con un mensaje.')}</p>}
      <DocView doc={d} choice={choice} onChoice={open ? setChoice : undefined} files={`/p/${token}/files`} />
      {x.messages.length > 0 && <section className="card"><h2>{t('Conversación')}</h2><ul className="tl">{x.messages.map((m: any, i: number) => <li key={i}><span className="sm muted">{m.actor === 'client' ? t('Tú') : m.actor} · {when(m.created_at, L)}</span><div className="b">{m.body}</div></li>)}</ul></section>}
      <div className="row"><button className="btn" onClick={() => { setBusy(true); pdf().finally(() => setBusy(false)) }} disabled={busy}><Icon n="dl" />{t('Descargar PDF')}</button>{x.status !== 'accepted' && <button className="btn" onClick={() => { setErr(''); setDlg('msg') }}>{t('Preguntar o pedir cambios')}</button>}{open && <button className="btn t" onClick={() => { setErr(''); setDlg('no') }}>{t('Rechazar')}</button>}</div>
      {x.brand.badge && <p className="muted sm">{t('Creado con')} <a href={`/${L}`}>QuotePro</a></p>}
    </div></main>
    {open && <div className="paybar"><div><div><span className="muted sm">{t('Total')}</span><br /><b className="num" style={{ fontSize: '1.3rem' }}>{fmtMoney(total, d.currency, L)}</b></div><button className="btn p l pb" disabled={preview} onClick={() => { setErr(''); setDlg('ok') }}>{t('Aceptar cotización')}</button></div></div>}
    {dlg === 'ok' && <Modal title={t('Aceptar cotización')} onClose={() => setDlg('')}><p>{t('Aceptas la cotización {n} por {t}.', { n: x.number, t: fmtMoney(total, d.currency, L) })}</p><F l={t('Tu nombre completo')} value={name} autoComplete="name" onChange={(e) => setName(e.target.value)} />{needSig && <div><p className="bold sm" style={{ marginBottom: 6 }}>{t('Dibuja tu firma')}</p><SignPad label={t('Área para firmar')} onChange={setSig} /></div>}
      <Check checked={consent} onChange={(e) => setConsent(e.target.checked)} l={t('Acepto esta propuesta, sus precios y sus condiciones, y consiento usar una firma electrónica con la misma validez que mi firma manuscrita.')} /><p className="sm muted">{t('Guardamos fecha, dirección IP y navegador como evidencia de la aceptación.')}</p>{err && <p className="msg bad" role="alert">{err}</p>}
      <button className="btn p l pb" disabled={busy || !name.trim() || !consent || (needSig && !sig)} onClick={() => act(() => post(`/p/${token}/accept`, { name, consent, signature: sig, choice, version: x.version }))}>{t('Aceptar y firmar')}</button></Modal>}
    {dlg === 'no' && <Modal title={t('Rechazar cotización')} onClose={() => setDlg('')}><F l={t('¿Quieres contar por qué? (opcional)')}><textarea className="in" maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} /></F>{err && <p className="msg bad" role="alert">{err}</p>}<button className="btn d l" disabled={busy} onClick={() => act(() => post(`/p/${token}/reject`, { reason: text }))}>{t('Rechazar cotización')}</button></Modal>}
    {dlg === 'msg' && <Modal title={t('Escribir a {n}', { n: x.brand.name })} onClose={() => setDlg('')}><F l={t('Mensaje')}><textarea className="in" rows={5} maxLength={3000} value={text} onChange={(e) => setText(e.target.value)} /></F>{err && <p className="msg bad" role="alert">{err}</p>}<div className="row"><button className="btn p pb" disabled={busy || !text.trim()} onClick={() => act(() => post(`/p/${token}/message`, { text, kind: 'question' }))}>{t('Enviar pregunta')}</button><button className="btn" disabled={busy || !text.trim()} onClick={() => act(() => post(`/p/${token}/message`, { text, kind: 'changes' }))}>{t('Pedir cambios')}</button></div></Modal>}
  </div>
}
const PayLink = ({ url }: { url: string }) => { const t = (k: string, v?: any) => tr(document.documentElement.lang, k, v); return <p style={{ marginTop: 12 }}><a className="btn p pb" href={url} target="_blank" rel="noopener noreferrer">{t('Ir a la página de pago')}</a><br /><span className="sm muted">{t('Abre {h}, un sitio externo elegido por la empresa.', { h: new URL(url).hostname })}</span></p> }
function Invoice({ x, token }: { x: any; token: string }) {
  const d = x.doc, L = d.lang, t = (k: string, v?: any) => tr(L, k, v), bal = x.total - x.paid, m = (n: number) => fmtMoney(n, d.currency, L), st = bal <= 0 ? 'paid' : x.due_date && x.due_date < new Date().toISOString().slice(0, 10) ? 'overdue' : x.paid ? 'partial' : 'issued'
  return <div style={css(x.brand)}><div style={{ height: 7, background: 'var(--pb)' }} /><main className="pt"><Top x={x} token={token} label={t('Factura')} /><div className="stack"><div><h1>{bal > 0 ? m(bal) : t('Pagada')}</h1><p className="muted" style={{ marginTop: 8 }}>{bal > 0 && x.due_date && `${t('Vence el {d}.', { d: day(x.due_date, L) })} `}<Status s={st} /></p></div>
    {bal > 0 && (x.brand.payMethods || x.brand.payLink) && <section className="card"><h2>{t('Cómo pagar')}</h2><p className="prose muted">{x.brand.payMethods}</p>{x.brand.payLink && <PayLink url={x.brand.payLink} />}</section>}
    <DocView doc={{ ...d, description: d.title ? `${d.title}\n${d.description ?? ''}`.trim() : d.description }} choice={{}} files={`/p/${token}/files`} />
    {x.payments.length > 0 && <section className="card"><h2>{t('Pagos recibidos')}</h2>{x.payments.map((p: any) => <div className="ln" key={p.number}><span className="grow">{p.number} · {p.method}<br /><span className="muted sm">{day(p.paid_on, L)}</span></span><span className="num">{m(p.amount)}</span></div>)}</section>}
    <div className="row"><button className="btn" onClick={() => makePdf({ kind: 'invoice', number: x.number, doc: d, client: x.client, paid: x.paid, payments: x.payments, url: location.href, brand: x.brand, logo: x.brand.logo, base: `/p/${token}/files` })}><Icon n="dl" />{t('Descargar PDF')}</button></div></div></main></div>
}
