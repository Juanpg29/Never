import { readdirSync, readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { expect, test } from 'vitest'
import { statements } from '../../src/shared/sql.ts'
const dir = new URL('../../migrations/', import.meta.url), files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()
test('todas las migraciones están incluidas y en orden', () => { const s = readFileSync(new URL('../../src/worker/schema.ts', import.meta.url), 'utf8'); expect([...s.matchAll(/\['([\w.]+\.sql)', m\d+\]/g)].map((m) => m[1])).toEqual(files); expect([...s.matchAll(/import m\d+ from '.*\/([\w.]+)'/g)].map((m) => m[1])).toEqual(files) })
test('separar en sentencias produce la misma base que ejecutar el archivo entero', () => {
  const a = new DatabaseSync(':memory:'), b = new DatabaseSync(':memory:'), dump = (d: DatabaseSync) => d.prepare("SELECT type,name FROM sqlite_master ORDER BY type,name").all()
  for (const f of files) { const s = readFileSync(new URL(f, dir), 'utf8'); a.exec(s); for (const x of statements(s)) b.prepare(x).run() }
  expect(dump(b)).toEqual(dump(a)); expect(dump(b).length).toBeGreaterThan(60); expect(b.prepare('SELECT count(*) n FROM industries').get()).toEqual(a.prepare('SELECT count(*) n FROM industries').get())
})
