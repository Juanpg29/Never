/** El texto en español es la clave (estilo gettext). Añadir un idioma = añadir un diccionario aquí. */
import en from './locales/en.json' with { type: 'json' }
export const DICTS: Record<string, Record<string, string>> = { en }
export const LANGS = ['es', 'en'] as const
export type Lang = (typeof LANGS)[number]
export function t(lang: string, key: string, vars?: Record<string, string | number>): string {
  let s = lang === 'es' ? key : DICTS[lang]?.[key] ?? key
  if (lang !== 'es' && !DICTS[lang]?.[key]) (globalThis as any).__i18n?.push(key) // solo lo usan las pruebas
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m))
  return s
}
