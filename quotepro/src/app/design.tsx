import { useState } from 'react'
import { post, put } from './api.ts'
import { DocHead, Img, orgBrand, orgLogo } from './doc.tsx'
import { F, shrink, Upgrade, useAct, useApp } from './ui.tsx'
import type { Look, QuoteDoc } from '../shared/quote.ts'

const COLORS = [['#0E7C5A', 'Verde'], ['#1D4ED8', 'Azul'], ['#0F766E', 'Turquesa'], ['#7C3AED', 'Violeta'], ['#BE123C', 'Rojo'], ['#C2410C', 'Naranja'], ['#8A6A1F', 'Dorado'], ['#1F2937', 'Grafito']] as const
/** Color más presente del logotipo, sin contar blancos, negros y grises. */
async function mainColor(f: File): Promise<string | null> {
  const b = await createImageBitmap(f), c = document.createElement('canvas'), n = new Map<string, [number, number, number, number]>(); c.width = c.height = 48; const x = c.getContext('2d')!; x.drawImage(b, 0, 0, 48, 48); const p = x.getImageData(0, 0, 48, 48).data
  for (let i = 0; i < p.length; i += 4) { const [r, g, b, a] = p.subarray(i, i + 4); if (a < 128 || Math.max(r, g, b) - Math.min(r, g, b) < 40) continue; const k = `${r >> 5},${g >> 5},${b >> 5}`, v = n.get(k) ?? [0, 0, 0, 0]; n.set(k, [v[0] + 1, v[1] + r, v[2] + g, v[3] + b]) }
  const top = [...n.values()].sort((a, b) => b[0] - a[0])[0]; return top && top[0] > 20 ? '#' + [1, 2, 3].map((i) => Math.round(top[i] / top[0]).toString(16).padStart(2, '0')).join('').toUpperCase() : null
}
function Seg({ l, v, set, items }: { l: string; v: string; set: (v: any) => void; items: [string, string][] }) { return <div><p className="bold sm" style={{ marginBottom: 6 }}>{l}</p><div className="seg" role="group" aria-label={l}>{items.map(([k, s]) => <button key={k} aria-pressed={v === k} className={v === k ? 'on' : ''} onClick={() => set(k)}>{s}</button>)}</div></div> }
/** Personalización de una cotización. Se congela en cada versión enviada. */
export function Design({ d, set }: { d: QuoteDoc; set: (p: Partial<QuoteDoc>) => void }) {
  const { t, me, has, can, reload } = useApp(), [act, busy] = useAct(), [tip, setTip] = useState<string | null>(null), k = d.look ?? {}, brand = orgBrand(me, d), logo = orgLogo(me, d), look = (p: Partial<Look>) => set({ look: { ...k, ...p } })
  if (!has('branding')) return <section className="card stack" data-testid="design"><h2>{t('Diseño con tu marca')}</h2><p className="muted">{t('Tu logotipo, tus colores y tu estilo en el enlace y en el PDF.')}</p><Upgrade f={t('Logotipo, colores y diseños están en Professional.')} /></section>
  const upload = (f: File) => act(async () => { const c = await mainColor(f).catch(() => null), r = await post('/files', await shrink(f, 600)); if (!me.org.logo && can('settings')) { await put('/org', { logo: r.id }); await reload() } look({ logo: r.id, hide: false }); setTip(c && c !== brand.color ? c : null) })
  return <section className="card stack" data-testid="design"><h2>{t('Diseño con tu marca')}</h2>
    <div className="lookbox"><DocHead brand={brand} logo={logo ? '/files/' + logo : null} label={t('Cotización')} number="" template={d.template} date="" /></div>
    <div className="row">{logo && <div className="thumb"><Img path={'/files/' + logo} alt={t('Tu logotipo')} /></div>}<label className="btn s">{logo ? t('Cambiar logotipo') : t('Subir logotipo')}<input type="file" className="vh" accept="image/png,image/jpeg" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) upload(f) }} /></label>{logo && <button className="btn t s" onClick={() => look({ hide: true })}>{t('Quitar')}</button>}{!logo && (k.logo || me.org.logo) && <button className="btn t s" onClick={() => look({ hide: false })}>{t('Volver a mostrarlo')}</button>}</div>
    {tip && <div className="msg"><span className="sw" style={{ background: tip }} aria-hidden="true" /><span>{t('Encontramos este color en tu logotipo.')}</span><button className="btn s" onClick={() => { look({ color: tip }); setTip(null) }}>{t('Usar este color')}</button></div>}
    <div className="grid2"><Seg l={t('Posición del logotipo')} v={k.pos ?? 'left'} set={(pos) => look({ pos })} items={[['left', t('Izquierda')], ['center', t('Centro')], ['right', t('Derecha')]]} /><Seg l={t('Tamaño')} v={k.size ?? 'm'} set={(size) => look({ size })} items={[['s', t('Pequeño')], ['m', t('Mediano')], ['l', t('Grande')]]} /></div>
    <div><p className="bold sm" style={{ marginBottom: 6 }}>{t('Color principal')}</p><div className="row" role="group" aria-label={t('Color principal')}>{COLORS.map(([c, n]) => <button key={c} className={'sw' + (brand.color.toUpperCase() === c ? ' on' : '')} style={{ background: c }} aria-label={t(n)} aria-pressed={brand.color.toUpperCase() === c} onClick={() => look({ color: c })} />)}<input type="color" className="in" style={{ width: 56 }} aria-label={t('Otro color')} value={brand.color} onChange={(e) => look({ color: e.target.value })} /></div></div>
    <Seg l={t('Estilo')} v={d.template} set={(template) => set({ template })} items={[['minimal', t('Minimalista')], ['corporate', t('Corporativo')], ['premium', t('Premium')]]} />
    <F l={t('Mensaje final')} value={k.foot ?? ''} maxLength={300} placeholder={t('Gracias por confiar en nosotros.')} onChange={(e) => look({ foot: e.target.value })} />
    {can('settings') && <button className="btn" style={{ justifySelf: 'start' }} disabled={busy} onClick={() => act(async () => { await put('/org', { logo, settings: { color: brand.color, template: d.template, look: { pos: k.pos, size: k.size, foot: k.foot } } }); await reload() }, t('Este diseño se usará en tus cotizaciones nuevas'))}>{t('Usar en todas mis cotizaciones nuevas')}</button>}
  </section>
}
