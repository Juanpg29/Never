import m1 from '../../migrations/0001_init.sql'
import m2 from '../../migrations/0002_seed.sql'
import m3 from '../../migrations/0003_stores.sql'
import m4 from '../../migrations/0004_vault.sql'
import { statements } from '../shared/sql.ts'
import type { Env } from './core.ts'

/** Al añadir un archivo en migrations/ hay que listarlo aquí (una prueba lo exige). */
const MIGRATIONS: [string, string][] = [['0001_init.sql', m1], ['0002_seed.sql', m2], ['0003_stores.sql', m3], ['0004_vault.sql', m4]]

let done: Promise<void> | null = null
/** La base se crea y actualiza sola al publicar. Usa la misma tabla que `wrangler d1 migrations`, así que ambos caminos son compatibles. */
export const ready = (env: Env) => (done ??= apply(env.DB).catch((e) => { done = null; throw e }))
async function apply(db: D1Database) {
  const list = async () => new Set((await db.prepare('SELECT name FROM d1_migrations').all<{ name: string }>().catch((e) => { if (/no such table/.test(String(e?.message))) return { results: [] }; throw e })).results.map((x) => x.name))
  let have = await list()
  for (const [name, sql] of MIGRATIONS) {
    if (have.has(name)) continue
    // Un solo lote es una transacción: o entra la migración completa o nada. El nombre único frena a otra instancia simultánea.
    try { await db.batch(['CREATE TABLE IF NOT EXISTS d1_migrations(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL)', `INSERT INTO d1_migrations (name) VALUES ('${name}')`, ...statements(sql)].map((s) => db.prepare(s))) }
    catch (e) { have = await list(); if (!have.has(name)) throw e }
  }
}
