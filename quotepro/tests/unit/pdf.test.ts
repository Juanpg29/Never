import { expect, test } from 'vitest'
import { createRequire } from 'node:module'
import { buildPdf, onColor } from '../../src/shared/pdf.ts'
import { emptyDoc, emptyItem, publicDoc } from '../../src/shared/quote.ts'
const pm = createRequire(import.meta.url)('pdfmake/build/pdfmake.js'), vfs = createRequire(import.meta.url)('pdfmake/build/vfs_fonts.js'); if (pm.addVirtualFileSystem) pm.addVirtualFileSystem(vfs); else pm.vfs = vfs
const LOGO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
const make = async (x: any) => Buffer.from(await pm.createPdf(buildPdf(x)).getBuffer()), pages = (b: Buffer) => (b.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length
const doc = (n: number, o = {}) => emptyDoc({ title: 'Obra', lang: 'es', items: Array.from({ length: n }, (_, i) => emptyItem({ name: `Partida ${i + 1}`, desc: 'Descripción '.repeat(8), qty: '2', price: '10.5', cost: '777.77' })), taxes: [{ name: 'IVA', rate: '16' }], terms: 'Términos. '.repeat(200), ...o })
for (const template of ['minimal', 'corporate', 'premium'] as const) for (const pos of ['left', 'center', 'right'] as const) test(`PDF ${template} con logotipo ${pos}`, async () => { const b = await make({ kind: 'quote', number: 'Q-1', doc: publicDoc(doc(4, { template })), brand: { name: 'E', color: '#0E7C5A', logo: LOGO, pos, size: 'l' }, url: 'https://example.com/p/x' }); expect(b.subarray(0, 5).toString()).toBe('%PDF-'); expect(pages(b)).toBeLessThanOrEqual(2) })
test('documento largo: 400 partidas en varias páginas', async () => { const b = await make({ kind: 'quote', number: 'Q-1', doc: publicDoc(doc(400)), brand: { name: 'E', color: '#0E7C5A' } }); expect(pages(b)).toBeGreaterThan(15) }, 60_000)
test('el PDF nunca lleva costos', () => expect(JSON.stringify(buildPdf({ kind: 'quote', number: 'Q', doc: publicDoc(doc(2)), brand: { name: 'E', color: '#0E7C5A' } }))).not.toContain('777'))
test('texto legible sobre cualquier color de marca', () => { expect(onColor('#FFEE00')).toBe('#13201B'); expect(onColor('#112233')).toBe('#FFFFFF') })
