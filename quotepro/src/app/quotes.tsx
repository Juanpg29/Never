import { useEffect, useState } from 'react'
import { Link } from 'wouter'
import { drafts, type Draft } from './api.ts'
import { day, Empty, Head, Icon, Load, money, Status, useApp, useGet } from './ui.tsx'
import { computeTotals } from '../shared/quote.ts'
export default function Quotes() {
  const { t, lang, can, me } = useApp(), [q, setQ] = useState(''), [dq, setDq] = useState(''), [st, setSt] = useState(''), [arch, setArch] = useState(false), [dr, setDr] = useState<Draft[]>([])
  useEffect(() => { const i = setTimeout(() => setDq(q), 250); return () => clearTimeout(i) }, [q])
  const s = useGet<any[]>(`/quotes?q=${encodeURIComponent(dq)}&status=${st}${arch ? '&archived=1' : ''}`)
  useEffect(() => { drafts().then(setDr) }, [s.data])
  const local = dr.filter((d) => !s.data?.some((x) => x.id === d.id))
  return <><Head title={t('Cotizaciones')}>{can('quotes') && <Link className="btn p" href="/quotes/new"><Icon n="plus" />{t('Nueva cotización')}</Link>}</Head><div className="stack">
    <div className="row"><input className="in q" type="search" placeholder={t('Buscar por número, título o cliente')} aria-label={t('Buscar')} value={q} onChange={(e) => setQ(e.target.value)} /><select className="in" style={{ width: 190 }} aria-label={t('Estado')} value={arch ? 'arch' : st} onChange={(e) => { setArch(e.target.value === 'arch'); setSt(e.target.value === 'arch' ? '' : e.target.value) }}><option value="">{t('Todas')}</option>{[['draft', 'Borradores'], ['sent', 'Enviadas'], ['viewed', 'Vistas'], ['changes', 'Piden cambios'], ['accepted', 'Aceptadas'], ['rejected', 'Rechazadas'], ['expired', 'Vencidas'], ['arch', 'Archivadas']].map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}</select>{me.plan.id === 'free' && <span className="muted sm">{t('{a} de {b} este mes', { a: me.usage.quotes, b: me.plan.limits.quotes })}</span>}</div>
    {local.length > 0 && !dq && !st && !arch && <div className="list">{local.map((d) => <Link key={d.id} href={'/quotes/' + d.id}><div className="grow"><b>{d.doc.title || t('Sin título')}</b><span>{t('Solo en este dispositivo')}</span></div><span className="num">{money(computeTotals(d.doc).total, d.doc.currency, lang)}</span><span className="pill warn">{t('Sin enviar')}</span></Link>)}</div>}
    <Load s={s}>{(rows) => rows.length ? <div className="list">{rows.map((x: any) => <Link key={x.id} href={'/quotes/' + x.id}><div className="grow"><b>{x.title || x.client || t('Sin título')}</b><span>{x.number}{x.client && x.title && ` · ${x.client}`} · {day(x.updated_at, lang)}{x.dirty && x.version ? ` · ${t('cambios sin enviar')}` : ''}</span></div><span className="num bold">{money(x.total, x.currency, lang)}</span><Status s={x.status} /></Link>)}</div>
      : dq || st || arch ? <Empty title={t('Nada con esos filtros')} text={t('Prueba con otra búsqueda o estado.')} /> : local.length ? null : <Empty title={t('Tu primera cotización toma menos de un minuto')} text={t('Escribe qué vas a hacer y cuánto cuesta. Nosotros calculamos el resto.')}><Link className="btn p l" href="/quotes/new">{t('Crear cotización')}</Link></Empty>}</Load></div></>
}
