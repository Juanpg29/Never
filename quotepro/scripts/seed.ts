import { writeFileSync } from 'node:fs'
import { INDUSTRIES, industryData } from './industries.ts'
import { POSTS } from './posts.ts'
const e = (v: unknown) => (typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`)
const ins = (t: string, cols: string, v: unknown[]) => `INSERT OR IGNORE INTO ${t} (${cols}) VALUES (${v.map(e).join(',')});`
const AT = Date.parse('2026-12-24T12:00:00Z')
const pro = ['branding', 'pro_templates', 'no_brand', 'crm', 'finance', 'esign', 'invoicing'], biz = [...pro, 'team', 'automations', 'stats', 'catalog_pro'], ent = [...biz, 'branches', 'permissions', 'reports']
const P = 'id,name,price_month,price_year,limits,features,active,sort'
const lim = (quotes: number, users: number, branches: number, storage_mb: number, catalog: number) => JSON.stringify({ quotes, users, branches, storage_mb, catalog })
const out = ['-- Generado por scripts/seed.ts (npm run seed). No editar a mano.',
  // anual = 10 mensualidades (hipótesis comercial por validar, editable en el panel)
  ins('plans', P, ['free', 'Free', 0, 0, lim(5, 1, 0, 5, 25), '[]', 1, 0]),
  ins('plans', P, ['professional', 'Professional', 1999, 19990, lim(500, 1, 0, 50, 500), JSON.stringify(pro), 1, 1]),
  ins('plans', P, ['business', 'Business', 3999, 39990, lim(2000, 5, 0, 100, 5000), JSON.stringify(biz), 1, 2]),
  ins('plans', P, ['enterprise', 'Enterprise', 7999, 79990, lim(10000, 25, 20, 200, 5000), JSON.stringify(ent), 1, 3]),
  ins('config', 'key,value', ['referral', JSON.stringify({ enabled: true, percent: 20, max_payments: 3 })]),
  ins('config', 'key,value', ['contact', JSON.stringify({ email: '', company: 'QuotePro', address: '', jurisdiction: '' })]),
  ins('config', 'key,value', ['stores', JSON.stringify({ ios: '', android: '' })]),
  ins('config', 'key,value', ['google', JSON.stringify({ verification: '' })]),
  ins('config', 'key,value', ['site', JSON.stringify({ banner: { es: '', en: '' } })]),
  ...INDUSTRIES.map((r, i) => ins('industries', 'id,data,active,sort', [r[0], JSON.stringify(industryData(r)), 1, i])),
  ...POSTS.map(([id, alt, lang, slug, title, descr, body]) => `INSERT OR IGNORE INTO posts (id,lang,slug,title,descr,body,alt_id,published,created_at,updated_at) VALUES (${[id, lang, slug, title, descr].map(e).join(',')},replace(${e(body.replace(/\n/g, '\\n'))},'\\n',char(10)),${e(alt)},1,${AT},${AT});`)]
writeFileSync(new URL('../migrations/0002_seed.sql', import.meta.url), out.join('\n') + '\n')
console.log(out.length - 1, 'filas')
