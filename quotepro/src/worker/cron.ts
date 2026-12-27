import { all, Env, linkToken, now, q, settingsOf, sha } from './core.ts'
import { mailOn, sendMail } from './vault.ts'
import { addDays, isoDay } from '../shared/quote.ts'
import { t } from '../shared/i18n.ts'
import { refreshStores } from './stores.ts'

/** Automatizaciones diarias. Todo el trabajo pesado ocurre en SQL para no gastar CPU del Worker (10 ms gratis). */
export async function daily(env: Env, origin: string | null) {
  const c = { env }, today = isoDay(), at = now(), ym = today.slice(0, 7), prev = addDays(ym + '-01', -1).slice(0, 7)
  // plan con automatizaciones vigente
  const on = (k: string, a = 'o') => `EXISTS (SELECT 1 FROM plans p, json_each(p.features) f WHERE p.id=${a}.plan AND f.value='automations') AND ${a}.plan_status IN ('active','trialing','past_due') AND (${a}.plan_until IS NULL OR ${a}.plan_until>${at - 3 * 864e5}) AND ${a}.disabled=0 AND json_extract(${a}.settings,'$.auto.${k}')=1`
  const days = (k: string, def: number) => `coalesce(json_extract(o.settings,'$.auto.${k}'),${def})`
  await refreshStores({ env }) // antes de bajar planes vencidos
  await env.DB.batch([
    q(c, "UPDATE quotes SET status='expired',decided_at=? WHERE status IN ('sent','viewed','changes') AND expiry IS NOT NULL AND expiry<?", at, today),
    // seguimiento de cotizaciones sin respuesta: aviso y tarea (una sola vez por cotización)
    q(c, `INSERT OR IGNORE INTO notifications (org_id,kind,ref_kind,ref_id,data,dedupe,created_at) SELECT q.org_id,'followup','quote',q.id,json_object('number',q.number),'followup:'||q.id||':'||q.version,?1 FROM quotes q JOIN orgs o ON o.id=q.org_id WHERE q.status IN ('sent','viewed') AND q.archived=0 AND q.updated_at<?1-${days('followupDays', 3)}*86400000 AND ${on('followup')}`, at),
    q(c, `INSERT OR IGNORE INTO tasks (org_id,id,title,due,client_id,quote_id,auto,created_at) SELECT q.org_id,lower(hex(randomblob(16))),CASE WHEN json_extract(o.settings,'$.lang')='en' THEN 'Follow up on quote ' ELSE 'Dar seguimiento a la cotización ' END||q.number,?2,q.client_id,q.id,'followup:'||q.id||':'||q.version,?1 FROM quotes q JOIN orgs o ON o.id=q.org_id WHERE q.status IN ('sent','viewed') AND q.archived=0 AND q.updated_at<?1-${days('followupDays', 3)}*86400000 AND ${on('followup')}`, at, today),
    q(c, `INSERT OR IGNORE INTO notifications (org_id,kind,ref_kind,ref_id,data,dedupe,created_at) SELECT q.org_id,'expiring','quote',q.id,json_object('number',q.number,'date',q.expiry),'expiring:'||q.id||':'||q.expiry,?1 FROM quotes q JOIN orgs o ON o.id=q.org_id WHERE q.status IN ('sent','viewed','changes') AND q.expiry BETWEEN ?2 AND ?3 AND ${on('expiring')}`, at, today, addDays(today, 3)),
    q(c, `INSERT OR IGNORE INTO notifications (org_id,kind,ref_kind,ref_id,data,dedupe,created_at) SELECT i.org_id,'overdue','invoice',i.id,json_object('number',i.number,'date',i.due_date),'overdue:'||i.id||':'||?3,?1 FROM invoices i JOIN orgs o ON o.id=i.org_id WHERE i.status='issued' AND i.paid<i.total AND i.due_date<?2 AND ${on('overdue')}`, at, today, ym),
    q(c, `INSERT OR IGNORE INTO notifications (org_id,kind,ref_kind,ref_id,data,dedupe,created_at) SELECT x.org_id,'inactive','client',x.id,json_object('name',x.name),'inactive:'||x.id||':'||?2,?1 FROM clients x JOIN orgs o ON o.id=x.org_id WHERE x.archived=0 AND x.class IN ('active','vip') AND ${on('inactive')} AND NOT EXISTS (SELECT 1 FROM quotes q WHERE q.org_id=x.org_id AND q.client_id=x.id AND q.updated_at>?1-${days('inactiveDays', 90)}*86400000) AND x.created_at<?1-${days('inactiveDays', 90)}*86400000`, at, ym),
    // informe mensual del mes anterior
    q(c, `INSERT OR IGNORE INTO reports (org_id,ym,data,created_at) SELECT o.id,?2,json_object('currency',json_extract(o.settings,'$.currency'),
        'created',(SELECT count(*) FROM quotes q WHERE q.org_id=o.id AND strftime('%Y-%m',q.created_at/1000,'unixepoch')=?2),'accepted',(SELECT count(*) FROM quotes q WHERE q.org_id=o.id AND q.status='accepted' AND strftime('%Y-%m',q.decided_at/1000,'unixepoch')=?2),
        'confirmed',(SELECT coalesce(sum(total),0) FROM quotes q WHERE q.org_id=o.id AND q.status='accepted' AND q.currency=json_extract(o.settings,'$.currency') AND strftime('%Y-%m',q.decided_at/1000,'unixepoch')=?2),
        'invoiced',(SELECT coalesce(sum(total),0) FROM invoices i WHERE i.org_id=o.id AND i.status='issued' AND i.currency=json_extract(o.settings,'$.currency') AND substr(i.issue_date,1,7)=?2),
        'collected',(SELECT coalesce(sum(amount),0) FROM payments p WHERE p.org_id=o.id AND p.currency=json_extract(o.settings,'$.currency') AND substr(p.paid_on,1,7)=?2)),?1 FROM orgs o WHERE o.created_at<?3 AND ${on('report')}`, at, prev, Date.parse(ym + '-01T00:00:00Z')),
    q(c, `INSERT OR IGNORE INTO notifications (org_id,kind,data,dedupe,created_at) SELECT org_id,'report',json_object('ym',ym),'report:'||ym,?1 FROM reports WHERE ym=?2`, at, prev),
    // suscripciones vencidas (manuales o sin renovación confirmada)
    q(c, "UPDATE orgs SET plan='free',plan_status='active',plan_source='free',mrr=0,cancel_at_end=0,stripe_sub=NULL,canceled_at=coalesce(canceled_at,?1) WHERE plan<>'free' AND plan_until IS NOT NULL AND plan_until<?1-3*86400000", at),
    // retención mínima
    q(c, 'DELETE FROM sessions WHERE expires_at<?', at), q(c, 'DELETE FROM tokens WHERE expires_at<?', at), q(c, 'DELETE FROM ratelimit WHERE reset_at<?', at),
    q(c, 'DELETE FROM notifications WHERE created_at<?', at - 180 * 864e5), q(c, 'DELETE FROM stripe_events WHERE created_at<?', at - 60 * 864e5), q(c, 'DELETE FROM audit WHERE created_at<?', at - 730 * 864e5),
    q(c, "DELETE FROM errors WHERE last_at<? AND status<>'open'", at - 90 * 864e5), q(c, 'DELETE FROM pageviews WHERE day<?', addDays(today, -400)),
  ])
  // Correos a clientes: solo con proveedor, automatización activada y consentimiento registrado del cliente.
  if (origin && (await mailOn(c))) {
    const rows = await all(c, `SELECT l.id link,q.id,q.number,q.org_id,q.version,x.email,x.name,o.name org,o.settings FROM quotes q JOIN orgs o ON o.id=q.org_id JOIN clients x ON x.org_id=q.org_id AND x.id=q.client_id JOIN links l ON l.org_id=q.org_id AND l.ref_kind='quote' AND l.ref_id=q.id AND l.revoked=0 AND (l.expires_at IS NULL OR l.expires_at>?1)
      WHERE q.status IN ('sent','viewed') AND x.consent=1 AND x.email IS NOT NULL AND q.updated_at<?1-${days('followupDays', 3)}*86400000 AND ${on('emailClients')} AND NOT EXISTS (SELECT 1 FROM events e WHERE e.org_id=q.org_id AND e.ref_kind='quote' AND e.ref_id=q.id AND e.kind='reminder') GROUP BY q.org_id,q.id LIMIT 15`, at)
    for (const r of rows) {
      const L = settingsOf(r).lang, url = `${origin}/p/${await linkToken(c, r.link)}`
      const ok = await sendMail(c, r.email, t(L, 'Tu cotización de {o} sigue disponible', { o: r.org }), t(L, 'Hola {n}: tu cotización {q} sigue pendiente de respuesta. Puedes verla aquí:', { n: r.name, q: r.number }) + `\n\n${url}\n\n` + t(L, 'Para no recibir más recordatorios:') + ` ${url}?baja=1`)
      if (ok) await q(c, "INSERT INTO events (org_id,ref_kind,ref_id,kind,actor,created_at) VALUES (?,'quote',?,'reminder','QuotePro',?)", r.org_id, r.id, at).run()
    }
  }
}
export async function logError(c: { env: Env }, source: string, message: string, detail?: string) {
  const m = message.slice(0, 300), h = (await sha(source + m)).slice(0, 32)
  await q(c, "INSERT INTO errors (hash,message,source,detail,first_at,last_at) VALUES (?1,?2,?3,?4,?5,?5) ON CONFLICT(hash) DO UPDATE SET n=n+1,last_at=?5,status=CASE WHEN status='fixed' THEN 'open' ELSE status END", h, m, source, detail?.slice(0, 1500), now()).run()
}
