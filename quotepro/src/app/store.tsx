import { useEffect, useState } from 'react'
import { post } from './api.ts'
import { day, Load, useAct, useApp, useGet } from './ui.tsx'

/** Suscripciones dentro de la app (StoreKit y Google Play Billing). El plan lo activa el servidor tras consultar a la tienda. */
const lib = () => import('@capgo/native-purchases'), platform = async () => ((await import('@capacitor/core')).Capacitor.getPlatform() === 'ios' ? 'apple' : 'google') as 'apple' | 'google'
const SITE = import.meta.env.VITE_API_BASE as string
const refOf = (x: any, p: string) => (p === 'apple' ? x.transactionId : x.purchaseToken) as string | undefined
const current = async () => { const { NativePurchases, PURCHASE_TYPE } = await lib(); return (await NativePurchases.getPurchases({ productType: PURCHASE_TYPE.SUBS, onlyCurrentEntitlements: true })).purchases.filter((x) => x.productIdentifier.startsWith('quotepro_')) }
export async function restore(silent = false) {
  const p = await platform(), { NativePurchases } = await lib(); if (!silent) await NativePurchases.restorePurchases()
  let ok = false, err: unknown
  for (const x of await current()) { const id = refOf(x, p); if (id) try { ok = (await post('/store/verify', { platform: p, id })).active || ok } catch (e) { err = e } }
  if (!ok && err) throw err
  return ok
}
export function StoreBilling() {
  const { t, lang, me, reload, toast } = useApp(), s = useGet('/billing/plans'), [p, setP] = useState<'apple' | 'google'>(), [prod, setProd] = useState<Record<string, any>>(), [year, setYear] = useState(false), [act, busy] = useAct(), o = me.org, mine = o.plan !== 'free' && o.plan_source === p
  useEffect(() => { platform().then(setP) }, [])
  useEffect(() => {
    if (!p || !s.data?.stores?.[p]) return
    const ids = s.data.plans.filter((x: any) => x.price_month > 0).flatMap((x: any) => [`quotepro_${x.id}_month`, ...(x.price_year ? [`quotepro_${x.id}_year`] : [])])
    lib().then(({ NativePurchases, PURCHASE_TYPE }) => NativePurchases.getProducts({ productIdentifiers: ids, productType: PURCHASE_TYPE.SUBS })).then((r) => setProd(Object.fromEntries(r.products.map((x) => [x.identifier, x])))).catch(() => setProd({}))
  }, [p, s.data])
  // Recoge compras que terminaron con la app cerrada
  useEffect(() => { if (p && s.data?.stores?.[p] && o.plan === 'free') restore(true).then(async (ok) => { if (ok) await reload() }).catch(() => {}) }, [p, s.data])
  const buy = (x: any) => act(async () => {
    const { NativePurchases, PURCHASE_TYPE } = await lib(), old = p === 'google' ? (await current())[0] : undefined
    let tx; try { tx = await NativePurchases.purchaseProduct({ productIdentifier: x.identifier, productType: PURCHASE_TYPE.SUBS, planIdentifier: x.identifier.endsWith('_year') ? 'year' : 'month', appAccountToken: o.id, autoAcknowledgePurchases: false, ...(old?.purchaseToken && old.productIdentifier !== x.identifier ? { oldPurchaseToken: old.purchaseToken, oldProductIdentifier: old.productIdentifier, replacementMode: 'WITH_TIME_PRORATION' as const } : {}) }) } catch (e: any) { if (/cancel/i.test(`${e?.code} ${e?.message}`)) return; throw e }
    const id = refOf(tx, p!); if (id && (await post('/store/verify', { platform: p, id })).active) { await reload(); toast(t('Tu plan ya está activo.')) } else toast(t('La tienda todavía está procesando la compra.'))
  })
  const legal = <p className="sm muted">{t('La suscripción se renueva sola y se cobra en tu cuenta de la tienda. Cancélala allí al menos 24 horas antes de la renovación.')} <a href={`${SITE}/${lang}/${lang === 'es' ? 'terminos' : 'terms'}`} target="_blank" rel="noreferrer">{t('Términos')}</a> · <a href={`${SITE}/${lang}/${lang === 'es' ? 'privacidad' : 'privacy'}`} target="_blank" rel="noreferrer">{t('Privacidad')}</a></p>
  return <div className="stack"><section className="card row"><div className="grow"><h2>{t('Tu plan: {p}', { p: me.plan.name })}</h2>{o.plan_until && <p className="muted">{o.cancel_at_end ? t('Cancelado. Conservas el acceso hasta el {d}.', { d: day(o.plan_until, lang) }) : t('Próxima renovación: {d}.', { d: day(o.plan_until, lang) })}</p>}</div>{mine && <button className="btn" onClick={() => act(async () => (await lib()).NativePurchases.manageSubscriptions())}>{t('Administrar suscripción')}</button>}</section>
    <Load s={s}>{(d) => !p || !d.stores[p] ? <p className="msg">{t('Los cambios de plan no están disponibles en esta aplicación.')}</p> : o.plan !== 'free' && !mine ? <p className="msg">{t('Tu plan se administra donde lo contrataste.')}</p> : !prod ? <p className="muted">{t('Cargando…')}</p> : <>
      <div className="seg" role="group" aria-label={t('Ciclo de pago')}><button className={year ? '' : 'on'} aria-pressed={!year} onClick={() => setYear(false)}>{t('Mensual')}</button><button className={year ? 'on' : ''} aria-pressed={year} onClick={() => setYear(true)}>{t('Anual')}</button></div>
      {d.plans.map((x: any) => { const a = prod[`quotepro_${x.id}_${year ? 'year' : 'month'}`]; return a && <section className="card row" key={x.id}><div className="grow"><h2>{x.name}</h2><p><b className="num">{a.priceString}</b> <span className="muted">{year ? t('al año') : t('al mes')}</span></p></div>{o.plan === x.id && o.billing_cycle === (year ? 'year' : 'month') ? <span className="pill ok">{t('Tu plan actual')}</span> : <button className="btn p" disabled={busy} onClick={() => buy(a)}>{t('Elegir {p}', { p: x.name })}</button>}</section> })}
      <button className="btn" disabled={busy} onClick={() => act(async () => { const ok = await restore(); await reload(); toast(ok ? t('Compra restaurada') : t('No encontramos compras activas en esta cuenta de la tienda.')) })}>{t('Restaurar compras')}</button>{legal}</>}</Load></div>
}
