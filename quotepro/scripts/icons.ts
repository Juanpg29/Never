/** Genera iconos y gráficos de marca desde SVG con Chromium. Uso: node scripts/icons.ts */
import { chromium } from '@playwright/test'
import { mkdirSync, readFileSync } from 'node:fs'
const font = `data:font/woff2;base64,${readFileSync('public/fonts/hanken.woff2').toString('base64')}`
const mark = (q: string, c: string, s: number) => `<svg width="${s}" height="${s}" viewBox="0 0 32 32" fill="none" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" style="overflow:visible"><path stroke="${q}" d="M28.6 13A13 13 0 1 0 23.6 26.5"/><path stroke="${c}" d="M11 19.5l5 5L29 12.5"/></svg>`
const icon = (s: number, k: number, r: number) => `<div style="width:${s}px;height:${s}px;border-radius:${s * r}px;background:#0E7C5A;display:grid;place-items:center">${mark('#fff', '#A9F0D0', s * k)}</div>`
const og = (h: string, d: string) => `<div style="width:1200px;height:630px;background:#F7F8F5;padding:72px 80px;box-sizing:border-box;display:flex;flex-direction:column;color:#13201B"><div style="display:flex;align-items:center;gap:18px;font-size:38px;font-weight:750;letter-spacing:-.03em">${mark('#13201B', '#0E7C5A', 50)}QuotePro</div><div style="flex:1"></div><div style="font-size:80px;font-weight:750;letter-spacing:-.045em;line-height:1.02;max-width:980px">${h}</div><div style="font-size:32px;color:#51605A;margin-top:26px">${d}</div></div>`
const splash = (w: number, h: number, dark: boolean) => `<div style="width:${w}px;height:${h}px;background:${dark ? '#0E1714' : '#F7F8F5'};display:grid;place-items:center">${mark(dark ? '#EAF1ED' : '#13201B', dark ? '#3CC997' : '#0E7C5A', Math.min(w, h) * 0.16)}</div>`
const L = { es: ['Cotiza en un minuto.<br>Sabe cuánto ganas.', 'Cotizaciones, firma, facturas y rentabilidad.'], en: ['Quote in a minute.<br>Know what you’ll make.', 'Quotes, signatures, invoices and profit.'] }
const jobs: [string, number, number, string, boolean?][] = [
  ['public/icons/icon-192.png', 192, 192, icon(192, 0.56, 0.22)], ['public/icons/icon-512.png', 512, 512, icon(512, 0.56, 0.22)], ['public/icons/maskable-512.png', 512, 512, icon(512, 0.44, 0)], ['public/icons/apple-touch-icon.png', 180, 180, icon(180, 0.54, 0)], ['public/icons/favicon-32.png', 32, 32, icon(32, 0.62, 0.22)],
  ['public/icons/og-es.png', 1200, 630, og(L.es[0], L.es[1])], ['public/icons/og-en.png', 1200, 630, og(L.en[0], L.en[1])],
  ['resources/icon.png', 1024, 1024, icon(1024, 0.54, 0)], ['resources/splash.png', 2732, 2732, splash(2732, 2732, false)], ['resources/splash-dark.png', 2732, 2732, splash(2732, 2732, true)], ['brand/play-feature.png', 1024, 500, `<div style="transform:scale(.853);transform-origin:0 0">${og(L.es[0], L.es[1])}</div>`],
]
mkdirSync('resources', { recursive: true })
const b = await chromium.launch(), p = await b.newPage()
for (const [f, w, h, html] of jobs) { await p.setViewportSize({ width: w, height: h }); await p.setContent(`<style>@font-face{font-family:H;src:url(${font});font-weight:100 900}body{margin:0;font-family:H;overflow:hidden}</style>${html}`); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: f, omitBackground: true }); console.log(f) }
await b.close()
