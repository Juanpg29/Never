import { expect, test } from 'vitest'
import en from '../../src/shared/locales/en.json' with { type: 'json' }
import { keys } from '../../scripts/i18n.ts'
import { t } from '../../src/shared/i18n.ts'
const D = en as Record<string, string>
test('todo texto tiene traducción al inglés', () => expect([...keys()].filter((k) => !D[k]?.trim())).toEqual([]))
test('las variables coinciden en ambos idiomas', () => { const v = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(); expect(Object.entries(D).filter(([a, b]) => v(a) !== v(b))).toEqual([]) })
test('sustituye variables y conserva las desconocidas', () => { expect(t('en', 'Vence el {d}.', { d: '1' })).toBe('Due 1.'); expect(t('es', 'Hola {x}')).toBe('Hola {x}') })
