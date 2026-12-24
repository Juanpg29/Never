import { useEffect, useState } from 'react'
import { computeTotals, cleanChoice, inPackage, type Choice, type QuoteDoc } from '../shared/quote.ts'
import { t as tr } from '../shared/i18n.ts'
import { fmtMoney } from '../shared/money.ts'
import { onColor, unit, buildPdf, pdfBlob, fileName, save, type PdfInput, type Brand } from '../shared/pdf.ts'
import { fileBlob } from './api.ts'
import { shareFile, NATIVE } from './native.ts'

const urls = new Map<string, Promise<string>>()
export function Img({ path, alt }: { path: string; alt: string }) { const [u, s] = useState(''); useEffect(() => { let on = true; if (!urls.has(path)) urls.set(path, fileBlob(path).then((b) => URL.createObjectURL(b))); urls.get(path)!.then((x) => on && s(x)).catch(() => urls.delete(path)); return () => { on = false } }, [path]); return u ? <img src={u} alt={alt} loading="lazy" /> : <div style={{ aspectRatio: '4 / 3' }} /> }
/** pdfmake admite JPG y PNG: todo se normaliza. */
export async function dataUrl(path: string, max = 1000): Promise<string | null> {
  try { const b = await createImageBitmap(await fileBlob(path)), k = Math.min(1, max / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = b.width * k; c.height = b.height * k; const x = c.getContext('2d')!; const logo = max <= 400; if (!logo) { x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height) } x.drawImage(b, 0, 0, c.width, c.height); return logo ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.82) } catch { return null }
}
export async function makePdf(x: Omit<PdfInput, 'photos' | 'brand'> & { brand: Omit<Brand, 'logo'>; base: string; logo?: string | boolean | null; share?: boolean }) {
  const [logo, ...ph] = await Promise.all([x.logo ? dataUrl(`${x.base}/${x.base === '/files' ? x.logo : 'logo'}`, 400) : null, ...x.doc.photos.map((p) => dataUrl(`${x.base}/${p.id}`))])
  const blob = await pdfBlob(buildPdf({ ...x, brand: { ...x.brand, logo }, photos: ph.map((data, i) => ({ data: data!, caption: x.doc.photos[i].caption })).filter((p) => p.data) })), name = fileName(x)
  if ((x.share || NATIVE) && (await shareFile(blob, name, name))) return
  await save(blob, name)
}
/** Documento legible: lo usan el portal y la vista de cotizaciones cerradas. */
export function DocView({ doc: d, choice, onChoice, files }: { doc: QuoteDoc; choice: Choice; onChoice?: (c: Choice) => void; files: string }) {
  const L = d.lang, T = (k: string, v?: any) => tr(L, k, v), m = (n: bigint) => fmtMoney(n, d.currency, L), ch = cleanChoice(d, choice), tot = computeTotals(d, ch)
  const vis = tot.lines.filter((l) => inPackage(l.item, ch.pkg)), groups = [{ id: '', name: '' }, ...d.sections].map((s) => ({ s, ls: vis.filter((l) => !l.item.optional && (s.id ? l.item.section === s.id : !l.item.section || !d.sections.some((x) => x.id === l.item.section))) })).filter((g) => g.ls.length), opts = vis.filter((l) => l.item.optional && (onChoice || l.included))
  return <div className="stack">
    {d.description && <p className="prose">{d.description}</p>}
    {d.packages.length > 0 && <section><h2 style={{ fontSize: '1.15rem', marginBottom: 10 }}>{onChoice ? T('Elige una propuesta') : T('Propuesta elegida')}</h2><div className="pk" role={onChoice ? 'radiogroup' : undefined}>{d.packages.filter((p) => onChoice || p.id === ch.pkg).map((p) => <button key={p.id} role={onChoice ? 'radio' : undefined} aria-checked={onChoice ? p.id === ch.pkg : undefined} disabled={!onChoice} style={{ opacity: 1 }} className={p.id === ch.pkg ? 'on' : ''} onClick={() => onChoice?.({ ...ch, pkg: p.id })}><b>{p.name}</b><span className="num">{m(computeTotals(d, { ...ch, pkg: p.id }).total)}</span>{p.desc && <span className="muted sm">{p.desc}</span>}{p.recommended && <span className="pill ok" style={{ justifySelf: 'start' }}>{T('Recomendada')}</span>}</button>)}</div></section>}
    <section className="card">{groups.map((g) => <div key={g.s.id}>{g.s.name && <h3 style={{ margin: '14px 0 2px', fontSize: '1.05rem' }}>{g.s.name}</h3>}{g.ls.map((l) => <div className="ln" key={l.item.id}><div className="grow"><b className="bold">{l.item.name}</b>{l.item.desc && <p>{l.item.desc}</p>}<p className="num">{Number(l.item.qty).toLocaleString(L, { maximumFractionDigits: 4 })} {l.item.unit} × {unit(l.item.price, d.currency, L)}{Number(l.item.discountPct) > 0 && ` − ${l.item.discountPct} %`}</p></div><span className="num">{m(l.net)}</span></div>)}</div>)}
      {opts.length > 0 && <div><h3 style={{ margin: '18px 0 2px', fontSize: '1.05rem' }}>{T('Opcionales')}</h3>{opts.map((l) => <label className="ln" key={l.item.id} style={{ cursor: onChoice ? 'pointer' : 'default' }}>{onChoice && <input type="checkbox" checked={l.included} style={{ width: 22, height: 22, accentColor: 'var(--pb, var(--brand))' }} onChange={() => onChoice({ ...ch, options: l.included ? ch.options!.filter((i) => i !== l.item.id) : [...ch.options!, l.item.id] })} />}<span className="grow"><b className="bold">{l.item.name}</b>{l.item.desc && <p>{l.item.desc}</p>}</span><span className="num">{m(l.net)}</span></label>)}</div>}
      <TotalsList doc={d} choice={ch} lang={L} /></section>
    {d.photos.length > 0 && <section className="card"><h2>{T('Fotografías')}</h2><div className="photos">{d.photos.map((p) => <figure key={p.id}><Img path={`${files}/${p.id}`} alt={p.caption || T('Fotografía del proyecto')} />{p.caption && <figcaption className="sm muted">{p.caption}</figcaption>}</figure>)}</div></section>}
    {d.attachments.length > 0 && <section className="card"><h2>{T('Documentos adjuntos')}</h2>{d.attachments.map((a) => <button key={a.id} className="btn s" style={{ margin: '0 8px 8px 0' }} onClick={async () => save(await fileBlob(`${files}/${a.id}`), a.name)}>{a.name}</button>)}</section>}
    {([['Forma de pago', d.paymentTerms], ['Garantía', d.warranty], ['Términos y condiciones', d.terms]] as const).filter(([, v]) => v).map(([k, v]) => <section className="card" key={k}><h2>{T(k)}</h2><p className="prose muted">{v}</p></section>)}
    {d.look?.foot && <p className="prose muted" style={{ textAlign: 'center', padding: '8px 0' }}>{d.look.foot}</p>}
  </div>
}
export function TotalsList({ doc: d, choice, lang }: { doc: QuoteDoc; choice?: Choice; lang: string }) {
  const x = computeTotals(d, choice), m = (n: bigint) => fmtMoney(n, d.currency, lang), T = (k: string) => tr(lang, k)
  return <dl className="tt" style={{ marginTop: 16 }}><div><dt>{T('Subtotal')}</dt><dd>{m(x.subtotal)}</dd></div>{x.discount > 0n && <div><dt>{T('Descuento')}</dt><dd>−{m(x.discount)}</dd></div>}{x.taxes.filter((k) => k.amount).map((k, i) => <div key={i}><dt>{k.name} {k.rate} %</dt><dd>{k.withhold && '−'}{m(k.amount)}</dd></div>)}<div className="big"><dt>{T('Total')}</dt><dd aria-live="polite" data-testid="total">{m(x.total)}</dd></div>{x.deposit > 0n && <div><dt>{T('Depósito para comenzar')}</dt><dd>{m(x.deposit)}</dd></div>}</dl>
}
/** Identidad de la empresa para los PDF generados desde la aplicación. */
export const orgBrand = (me: any, d?: QuoteDoc): Omit<Brand, 'logo'> => { const s = me.org.settings, f = me.plan.features, k = f.includes('branding') ? d?.look : undefined; return { name: me.org.name, color: k?.color ?? s.color, pos: k?.pos, size: k?.size, address: s.address, phone: s.phone, email: s.email, website: s.website, taxId: s.taxId, signer: s.signer, signature: s.signature || null, payMethods: s.payMethods, badge: !f.includes('no_brand') } }
export const orgLogo = (me: any, d?: QuoteDoc): string | null => (!me.plan.features.includes('branding') || d?.look?.hide ? null : d?.look?.logo ?? me.org.logo)
/** Encabezado con la marca de la empresa: portal, vista previa y panel de diseño. */
export function DocHead({ brand: b, logo, label, number, date, template }: { brand: Omit<Brand, 'logo'>; logo: string | null; label: string; number: string; date: string; template: QuoteDoc['template'] }) {
  return <header className={`pthead ${template} at-${b.pos ?? 'left'} sz-${b.size ?? 'm'}`} style={{ ['--pb' as any]: b.color, ['--po' as any]: onColor(b.color) }}>{logo && <div className="lgo"><Img path={logo} alt={b.name} /></div>}<div className="who"><b className="bold">{b.name}</b><p className="sm">{[b.phone, b.email, b.address].filter(Boolean).join(' · ')}</p></div><div className="r"><p className="bold">{label} {number}</p><p className="sm">{date}</p></div></header>
}
