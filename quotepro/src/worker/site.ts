import { Hono } from 'hono'
import { html, raw } from 'hono/html'
import { all, C, Env, getPlans, later, now, one, q, S, uid, Vars, EMAIL, limit, body } from './core.ts'
import { legal } from './legal.ts'
import { fmtMoney } from '../shared/money.ts'
import { TERMS_VERSION } from './auth.ts'

type H = ReturnType<typeof html>
const r = new Hono<{ Bindings: Env; Variables: Vars }>()
const LANGS = ['es', 'en'] as const
type L = (typeof LANGS)[number]
const P = {
  features: { es: 'funciones', en: 'features' }, industries: { es: 'industrias', en: 'industries' }, pricing: { es: 'precios', en: 'pricing' }, tools: { es: 'herramientas', en: 'tools' }, help: { es: 'ayuda', en: 'help' },
  contact: { es: 'contacto', en: 'contact' }, privacy: { es: 'privacidad', en: 'privacy' }, terms: { es: 'terminos', en: 'terms' }, cancel: { es: 'cancelacion', en: 'cancellation' }, blog: { es: 'blog', en: 'blog' },
} as const
const u = (l: L, k?: keyof typeof P, s = '') => `/${l}${k ? '/' + P[k][l] : ''}${s ? '/' + s : ''}`

let cache: { at: number; cfg: any; inds: any[] } | null = null
async function data(c: C) {
  if (!cache || now() - cache.at > 60_000) {
    const [cfg, inds] = await Promise.all([all(c, 'SELECT * FROM config'), all(c, 'SELECT * FROM industries WHERE active=1 ORDER BY sort')])
    cache = { at: now(), cfg: Object.fromEntries(cfg.map((x) => [x.key, JSON.parse(x.value)])), inds: inds.map((i) => ({ id: i.id, ...JSON.parse(i.data) })) }
  }
  return cache
}
const LOGO = raw('<svg class="mark" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3a13 13 0 1 0 7.6 23.5" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M28.6 13A13 13 0 0 0 16 3" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M11 16.5l5 5L29 9.5" fill="none" stroke="var(--brand)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" transform="translate(0 3)"/></svg>')

interface Page { lang: L; title: string; desc: string; alt?: { es: string; en: string }; body: H; ld?: object[]; type?: string; cta?: boolean; noindex?: boolean }
async function page(c: C, p: Page, status: 200 | 404 = 200) {
  const d = await data(c), l = p.lang, es = l === 'es', o = new URL(c.req.url).origin, path = new URL(c.req.url).pathname, banner = d.cfg.site?.banner?.[l]
  const nav: [string, string][] = [[u(l, 'features'), es ? 'Funciones' : 'Features'], [u(l, 'industries'), es ? 'Industrias' : 'Industries'], [u(l, 'tools'), es ? 'Herramientas gratis' : 'Free tools'], [u(l, 'pricing'), es ? 'Precios' : 'Pricing'], [u(l, 'help'), es ? 'Ayuda' : 'Help']]
  const ref = c.req.header('referer')
  if (status === 200 && !/bot|crawl|spider|slurp|preview|headlesschrome-lighthouse/i.test(c.req.header('user-agent') ?? '')) {
    let src = c.req.query('utm_source')?.slice(0, 40).toLowerCase().replace(/[^\w.-]/g, '') ?? ''
    if (!src && ref) try { const h = new URL(ref).hostname; if (h !== new URL(o).hostname) src = h.slice(0, 60) } catch {}
    later(c, q(c, 'INSERT INTO pageviews (day,path,source,country,n) VALUES (?,?,?,?,1) ON CONFLICT DO UPDATE SET n=n+1', new Date().toISOString().slice(0, 10), path.slice(0, 120), src, (c.req.raw as any).cf?.country ?? ''))
  }
  const ld = [{ '@context': 'https://schema.org', '@type': 'Organization', name: 'QuotePro', url: o, logo: `${o}/icons/icon-512.png` }, ...(p.ld ?? [])]
  c.header('cache-control', 'public, max-age=300')
  return c.html(html`<!doctype html><html lang="${l}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${p.title}</title><meta name="description" content="${p.desc}"><link rel="canonical" href="${o}${path}">
${p.noindex ? html`<meta name="robots" content="noindex">` : ''}${p.alt ? html`<link rel="alternate" hreflang="es" href="${o}${p.alt.es}"><link rel="alternate" hreflang="en" href="${o}${p.alt.en}"><link rel="alternate" hreflang="x-default" href="${o}${p.alt.en}">` : ''}
${d.cfg.google?.verification ? html`<meta name="google-site-verification" content="${d.cfg.google.verification}">` : ''}
<meta property="og:title" content="${p.title}"><meta property="og:description" content="${p.desc}"><meta property="og:type" content="${p.type ?? 'website'}"><meta property="og:url" content="${o}${path}"><meta property="og:image" content="${o}/icons/og-${l}.png"><meta property="og:site_name" content="QuotePro"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/icons/favicon.svg" type="image/svg+xml"><link rel="icon" href="/icons/favicon-32.png" sizes="32x32"><link rel="apple-touch-icon" href="/icons/apple-touch-icon.png"><link rel="manifest" href="/manifest.webmanifest">
<meta name="theme-color" content="#F7F8F5" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#0E1714" media="(prefers-color-scheme: dark)">
<link rel="preload" href="/fonts/hanken.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/assets/site.css"><script type="module" src="/assets/site.js"></script>
<script type="application/ld+json">${raw(JSON.stringify(ld).replace(/</g, '\\u003c'))}</script></head>
<body><a class="skip" href="#main">${es ? 'Ir al contenido' : 'Skip to content'}</a>${banner ? html`<div class="banner">${banner}</div>` : ''}
<header class="top"><div class="wrap"><a class="logo" href="${u(l)}">${LOGO}QuotePro</a><nav aria-label="${es ? 'Principal' : 'Main'}">${nav.map(([h, t]) => html`<a href="${h}"${path.startsWith(h) ? raw(' aria-current="page"') : ''}>${t}</a>`)}</nav>
<div class="acts"><a class="lang" href="${p.alt ? p.alt[es ? 'en' : 'es'] : u(es ? 'en' : 'es')}" hreflang="${es ? 'en' : 'es'}" lang="${es ? 'en' : 'es'}">${es ? 'English' : 'Español'}</a><a class="in" href="/app/login">${es ? 'Entrar' : 'Log in'}</a><a class="btn" href="/app/register?lang=${l}">${es ? 'Crear cuenta gratis' : 'Start free'}</a>
<details class="menu"><summary aria-label="${es ? 'Menú' : 'Menu'}"><svg width="24" height="24" viewBox="0 0 24 24"><path d="M4 8h16M4 16h16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></summary><div>${nav.map(([h, t]) => html`<a href="${h}">${t}</a>`)}<a href="/app/login">${es ? 'Entrar' : 'Log in'}</a><a href="${p.alt ? p.alt[es ? 'en' : 'es'] : u(es ? 'en' : 'es')}">${es ? 'English' : 'Español'}</a></div></details></div></div></header>
<main id="main">${p.body}</main>
${p.cta === false ? '' : html`<section class="cta"><div class="wrap"><h2>${es ? 'Tu próxima cotización puede salir hoy.' : 'Your next quote can go out today.'}</h2><p>${es ? 'Cinco cotizaciones al mes gratis. Sin tarjeta.' : 'Five quotes a month, free. No card needed.'}</p><a class="btn big" href="/app/register?lang=${l}">${es ? 'Crear cuenta gratis' : 'Start free'}</a></div></section>`}
<footer><div class="wrap fcols"><div><a class="logo" href="${u(l)}">${LOGO}QuotePro</a><p>${es ? 'Cotizaciones profesionales para negocios que prefieren trabajar a hacer papeleo.' : 'Professional quotes for businesses that would rather be working than doing paperwork.'}</p>${d.cfg.stores?.ios ? html`<a href="${d.cfg.stores.ios}">App Store</a>` : ''} ${d.cfg.stores?.android ? html`<a href="${d.cfg.stores.android}">Google Play</a>` : ''}</div>
<div><h2>${es ? 'Producto' : 'Product'}</h2>${nav.slice(0, 4).map(([h, t]) => html`<a href="${h}">${t}</a>`)}</div>
<div><h2>${es ? 'Recursos' : 'Resources'}</h2><a href="${u(l, 'blog')}">Blog</a><a href="${u(l, 'help')}">${es ? 'Centro de ayuda' : 'Help center'}</a><a href="${u(l, 'contact')}">${es ? 'Contacto' : 'Contact'}</a></div>
<div><h2>Legal</h2><a href="${u(l, 'privacy')}">${es ? 'Privacidad' : 'Privacy'}</a><a href="${u(l, 'terms')}">${es ? 'Términos' : 'Terms'}</a><a href="${u(l, 'cancel')}">${es ? 'Cancelación' : 'Cancellation'}</a></div></div></footer></body></html>`, status)
}
const alt = (k?: keyof typeof P, s?: { es: string; en: string }) => ({ es: u('es', k, s?.es), en: u('en', k, s?.en) })
const head = (t: string, d: string) => html`<section class="phead"><div class="wrap"><h1>${t}</h1><p class="lead">${d}</p></div></section>`

r.get('/', (c) => { const al = (c.req.header('accept-language') ?? '').toLowerCase(); c.header('vary', 'accept-language'); return c.redirect(/^es|[,;]\s*es/.test(al) && !/^en/.test(al) ? '/es' : '/en', 302) })
r.get('/r/:code', (c) => c.redirect(`/app/register?ref=${encodeURIComponent(c.req.param('code').slice(0, 16))}`, 302))

const FAQ = (es: boolean): [string, string][] => es ? [
  ['¿Mi cliente necesita una cuenta?', 'No. Recibe un enlace privado, lo abre en cualquier navegador y ahí mismo revisa, elige opciones, pregunta, firma o descarga el PDF.'],
  ['¿El plan gratis caduca?', 'No. Incluye cinco cotizaciones cada mes y no pide tarjeta. Las cotizaciones llevan una marca discreta de QuotePro.'],
  ['¿Qué pasa si edito una cotización que ya envié?', 'Tu cliente sigue viendo la versión enviada hasta que tú publiques la actualización. Las versiones anteriores se conservan y una cotización aceptada ya no puede modificarse.'],
  ['¿Funciona sin internet?', 'Puedes seguir editando y creando borradores en el dispositivo. Se sincronizan al volver la conexión y, si hubo un cambio en otro equipo, te preguntamos cuál conservar.'],
  ['¿La firma tiene validez?', 'Se guarda nombre, firma, fecha, consentimiento, versión y una huella del documento. Es una firma electrónica simple, aceptada para acuerdos comerciales en muchos países. Algunos documentos exigen otra; consúltalo para tu caso.'],
  ['¿Puedo llevarme mis datos?', 'Sí. Exporta clientes, catálogo y contabilidad en CSV, o todo en un archivo JSON. También puedes eliminar tu cuenta desde Ajustes.'],
] : [
  ['Does my client need an account?', 'No. They get a private link, open it in any browser and review, choose options, ask questions, sign or download the PDF right there.'],
  ['Does the free plan expire?', 'No. It includes five quotes every month and no card is needed. Quotes carry a discreet QuotePro mark.'],
  ['What happens if I edit a quote I already sent?', 'Your client keeps seeing the version you sent until you publish the update. Earlier versions are kept, and an accepted quote can no longer be changed.'],
  ['Does it work offline?', 'You can keep editing and creating drafts on your device. They sync when you are back online, and if there was a change on another device we ask which one to keep.'],
  ['Is the signature valid?', 'We store name, signature, date, consent, version and a document fingerprint. It is a simple electronic signature, accepted for commercial agreements in many countries. Some documents require another type; check your case.'],
  ['Can I take my data with me?', 'Yes. Export clients, catalog and accounting as CSV, or everything as a JSON file. You can also delete your account from Settings.'],
]
const faqBlock = (es: boolean) => html`<div class="faq">${FAQ(es).map(([a, b]) => html`<details><summary>${a}</summary><p>${b}</p></details>`)}</div>`
const faqLd = (es: boolean) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ(es).map(([a, b]) => ({ '@type': 'Question', name: a, acceptedAnswer: { '@type': 'Answer', text: b } })) })

const demo = (es: boolean) => html`<div class="paper" data-demo="${es ? 'es' : 'en'}" aria-label="${es ? 'Demostración de una cotización' : 'Quote demo'}">
<div class="ph"><div><b>${es ? 'Pintura de sala y comedor' : 'Living and dining room painting'}</b><span>${es ? 'Ejemplo · así lo ve tu cliente' : 'Example · what your client sees'}</span></div><span class="pill">${es ? 'Pendiente' : 'Pending'}</span></div>
<fieldset class="pk"><legend>${es ? 'Elige una propuesta' : 'Choose a proposal'}</legend>${[['b', es ? 'Básica' : 'Basic'], ['m', es ? 'Estándar' : 'Standard'], ['p', 'Premium']].map(([v, t]) => html`<label><input type="radio" name="pk" value="${v}"${v === 'm' ? raw(' checked') : ''}><span>${t}</span></label>`)}</fieldset>
<div class="rows" data-rows></div><label class="opt"><input type="checkbox" data-opt><span>${es ? 'Pintar también el techo' : 'Paint the ceiling too'}</span><b data-optp></b></label>
<dl><div><dt>Subtotal</dt><dd data-sub></dd></div><div><dt>${es ? 'Impuesto 8 %' : 'Tax 8%'}</dt><dd data-tax></dd></div><div class="tot"><dt>Total</dt><dd data-tot aria-live="polite"></dd></div></dl>
<button class="btn full" data-ok data-done="${es ? 'Aceptada. Así te avisaría QuotePro.' : 'Accepted. QuotePro would notify you.'}">${es ? 'Aceptar propuesta' : 'Accept proposal'}</button></div>`

r.get('/:l{es|en}', async (c) => {
  const l = c.req.param('l') as L, es = l === 'es', d = await data(c)
  const blocks: [string, string, string][] = es ? [
    ['Escribe menos', 'Guarda tus servicios una vez y añádelos con un toque. Las plantillas por industria te dan un punto de partida, y el borrador se guarda solo.', 'catalog'],
    ['Que se vea tuya', 'Pon tu logotipo, tu color y tu estilo. Tu cliente ve tu marca en el enlace y en el PDF. Disponible desde Professional.', 'brand'],
    ['Sabe si vas a ganar', 'Mientras cotizas ves costo, margen y precio mínimo. Si un descuento te lleva a pérdida, lo sabrás antes de enviar.', 'profit'],
    ['Deja que elijan', 'Propuesta básica, estándar o premium, con extras opcionales. El total cambia al momento y tu cliente decide sin otra llamada.', 'choose'],
    ['Cierra ahí mismo', 'Tu cliente pregunta, pide cambios o firma desde el teléfono. Tú recibes el aviso y conviertes la cotización en factura.', 'sign'],
  ] : [
    ['Type less', 'Save your services once and add them with a tap. Industry templates give you a head start, and drafts save themselves.', 'catalog'],
    ['Make it yours', 'Add your logo, your color and your style. Your client sees your brand on the link and the PDF. Available from Professional.', 'brand'],
    ['Know if you will profit', 'See cost, margin and minimum price while you quote. If a discount puts you at a loss, you will know before sending.', 'profit'],
    ['Let them choose', 'Basic, standard or premium, with optional extras. The total updates instantly and your client decides without another call.', 'choose'],
    ['Close it right there', 'Your client asks, requests changes or signs from their phone. You get notified and turn the quote into an invoice.', 'sign'],
  ]
  const vis: Record<string, H> = {
    brand: html`<div class="v-brand"><div class="doc"><b>${es ? 'Tu logotipo' : 'Your logo'}</b><i></i><i></i><i></i></div><p><span></span><span></span><span></span><span></span></p></div>`,
    catalog: html`<ul class="v-list"><li><span>${es ? 'Instalación de luminaria' : 'Light fixture installation'}</span><i>+</i></li><li><span>${es ? 'Cable y canalización' : 'Cable and conduit'}</span><i>+</i></li><li class="on"><span>${es ? 'Pruebas y puesta en marcha' : 'Testing and commissioning'}</span><i>✓</i></li></ul>`,
    profit: html`<div class="v-profit"><div class="bar"><span style="width:58%"></span><span style="width:14%"></span><span style="width:28%"></span></div><p><i class="k1"></i>${es ? 'Costos' : 'Costs'} <i class="k2"></i>${es ? 'Indirectos' : 'Overhead'} <i class="k3"></i>${es ? 'Ganancia' : 'Profit'}</p></div>`,
    choose: html`<div class="v-pk"><span>${es ? 'Básica' : 'Basic'}</span><span class="on">${es ? 'Estándar' : 'Standard'}</span><span>Premium</span></div>`,
    sign: html`<svg class="v-sign" viewBox="0 0 240 70" aria-hidden="true"><path d="M12 48c14-34 26-38 24-18s-14 26-4 20 14-26 22-24-4 24 6 20 12-20 20-18-2 18 8 16 16-14 24-14 4 14 16 12 26-12 40-10" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M12 62h216" stroke="var(--line)" stroke-width="2"/></svg>`,
  }
  return page(c, {
    lang: l, alt: alt(), title: es ? 'QuotePro: cotizaciones profesionales que se aceptan en línea' : 'QuotePro: professional quotes your clients accept online',
    desc: es ? 'Crea cotizaciones claras, envíalas por enlace y recibe la firma de tu cliente. Calcula tu ganancia antes de enviar. Gratis para empezar.' : 'Create clear quotes, send them as a link and get your client’s signature. See your profit before you send. Free to start.',
    ld: [{ '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'QuotePro', applicationCategory: 'BusinessApplication', operatingSystem: 'Web', inLanguage: ['es', 'en'], offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } }, faqLd(es)],
    body: html`<section class="hero"><div class="wrap"><div><h1>${es ? 'Cotiza mejor, ahorra tiempo y cierra más ventas.' : 'Quote better, save time and close more sales.'}</h1>
<p class="lead">${es ? 'Prepara una cotización profesional desde el teléfono, envíala con un enlace y deja que tu cliente la firme sin instalar nada.' : 'Prepare a professional quote from your phone, send it as a link and let your client sign it without installing anything.'}</p>
<div class="row"><a class="btn big" href="/app/register?lang=${l}">${es ? 'Crear mi primera cotización' : 'Create my first quote'}</a><a class="btn big ghost" href="${u(l, 'tools', es ? 'generador-de-cotizaciones' : 'quote-generator')}">${es ? 'Probar sin cuenta' : 'Try without an account'}</a></div><p class="note">${es ? 'Cinco cotizaciones al mes gratis. Sin tarjeta.' : 'Five quotes a month, free. No card needed.'}</p></div>${demo(es)}</div></section>
<section class="steps"><div class="wrap">${blocks.map(([t, p, v]) => html`<article><div class="vis">${vis[v]}</div><div><h2>${t}</h2><p>${p}</p></div></article>`)}</div></section>
<section class="inds"><div class="wrap"><h2>${es ? 'Hecho para tu oficio' : 'Made for your trade'}</h2><p class="lead">${es ? 'Cada industria trae partidas, garantía y condiciones para empezar.' : 'Every industry comes with line items, warranty and terms to start from.'}</p><div class="chips">${d.inds.map((i) => html`<a href="${u(l, 'industries', i.slug[l])}"><span aria-hidden="true">${i.icon}</span>${i.name[l]}</a>`)}</div></div></section>
<section><div class="wrap narrow"><h2>${es ? 'Preguntas frecuentes' : 'Frequently asked questions'}</h2>${faqBlock(es)}</div></section>`,
  })
})

r.get('/:l{es|en}/:p{funciones|features}', async (c) => {
  const l = c.req.param('l') as L, es = l === 'es'
  const g: [string, [string, string][]][] = es ? [
    ['Cotizar', [['Paquetes y opcionales', 'Hasta seis propuestas en un mismo documento y extras que el cliente activa.'], ['Secciones, fotos y adjuntos', 'Ordena el trabajo por etapas y muestra lo que explicas.'], ['Catálogo', 'Servicios, materiales y mano de obra con costo y precio. Importa desde Excel o CSV.'], ['Versiones', 'Cada envío queda guardado. Compara o recupera una versión anterior.']]],
    ['Ganar dinero', [['Margen y markup, bien calculados', 'Aritmética decimal exacta, sin errores de redondeo.'], ['Precio mínimo y descuento máximo', 'El límite aparece antes de que lo cruces.'], ['Escenarios', 'Prueba otro descuento o costo sin tocar la cotización.'], ['Avisos explicados', 'Cada recomendación muestra los números que usa.']]],
    ['Cerrar', [['Portal con tu marca', 'Tu logotipo y tus colores, en español o inglés.'], ['Firma electrónica con evidencia', 'Nombre, fecha, consentimiento, versión y huella del documento.'], ['Preguntas y cambios', 'La conversación queda junto a la cotización.'], ['PDF', 'Tres estilos, numeración de páginas, código QR y documentos largos.']]],
    ['Cobrar y crecer', [['Factura en un paso', 'Desde la cotización aceptada, sin volver a escribir.'], ['Depósitos y pagos parciales', 'Saldo, recibos y estado de cuenta por cliente.'], ['Seguimiento', 'Avisos de cotizaciones sin respuesta, por vencer y facturas atrasadas.'], ['Equipo', 'Roles, permisos y sucursales con acceso controlado en el servidor.']]],
  ] : [
    ['Quote', [['Packages and options', 'Up to six proposals in one document, plus extras the client can switch on.'], ['Sections, photos and attachments', 'Organize work in stages and show what you mean.'], ['Catalog', 'Services, materials and labor with cost and price. Import from Excel or CSV.'], ['Versions', 'Every send is saved. Review or restore an earlier version.']]],
    ['Make money', [['Margin and markup done right', 'Exact decimal arithmetic, no rounding errors.'], ['Minimum price and maximum discount', 'The limit shows before you cross it.'], ['Scenarios', 'Try another discount or cost without touching the quote.'], ['Explained alerts', 'Every recommendation shows the numbers behind it.']]],
    ['Close', [['A portal with your brand', 'Your logo and colors, in Spanish or English.'], ['Electronic signature with evidence', 'Name, date, consent, version and document fingerprint.'], ['Questions and changes', 'The conversation stays with the quote.'], ['PDF', 'Three styles, page numbers, QR code and long documents.']]],
    ['Collect and grow', [['One-step invoice', 'From the accepted quote, with no retyping.'], ['Deposits and partial payments', 'Balance, receipts and a statement per client.'], ['Follow-up', 'Alerts for unanswered or expiring quotes and overdue invoices.'], ['Team', 'Roles, permissions and branches enforced on the server.']]],
  ]
  return page(c, { lang: l, alt: alt('features'), title: es ? 'Funciones de QuotePro: cotizar, calcular ganancia, firmar y cobrar' : 'QuotePro features: quote, price for profit, sign and collect', desc: es ? 'Paquetes, catálogo, cálculo de margen, portal con tu marca, firma electrónica, PDF, facturas y pagos parciales.' : 'Packages, catalog, margin calculation, branded portal, e-signature, PDF, invoices and partial payments.',
    body: html`${head(es ? 'Del primer precio al último pago.' : 'From first price to final payment.', es ? 'Todo lo que pasa entre «¿cuánto me cobras?» y «ya te transferí», en un solo lugar.' : 'Everything between “how much would it be?” and “I just paid you”, in one place.')}${g.map(([t, x]) => html`<section class="fgroup"><div class="wrap"><h2>${t}</h2><dl>${x.map(([a, b]) => html`<div><dt>${a}</dt><dd>${b}</dd></div>`)}</dl></div></section>`)}` })
})

r.get('/:l{es|en}/:p{precios|pricing}', async (c) => {
  const l = c.req.param('l') as L, es = l === 'es', plans = (await getPlans(c)).filter((p) => p.active), usd = (n: number) => fmtMoney(n, 'USD', l)
  const has = (f: string) => plans.map((p) => (p.features.includes(f as any) ? true : false)), num = (n: number) => n.toLocaleString(es ? 'es-US' : 'en-US')
  const who: Record<string, [string, string]> = { free: ['Para empezar', 'To get started'], professional: ['Para quien trabaja por su cuenta', 'For working on your own'], business: ['Para equipos', 'For teams'], enterprise: ['Para varias sucursales', 'For multiple branches'] }
  const rows: [string, (string | boolean)[]][] = [
    [es ? 'Cotizaciones al mes' : 'Quotes per month', plans.map((p) => (p.id === 'free' ? num(p.limits.quotes) : es ? `Ilimitadas*` : 'Unlimited*'))], [es ? 'Usuarios' : 'Users', plans.map((p) => num(p.limits.users))], [es ? 'Productos en catálogo' : 'Catalog items', plans.map((p) => num(p.limits.catalog))], [es ? 'Espacio para archivos' : 'File storage', plans.map((p) => `${p.limits.storage_mb} MB`)],
    [es ? 'PDF y portal del cliente' : 'PDF and client portal', plans.map(() => true)], [es ? 'Logotipo propio' : 'Your logo', has('branding')], [es ? 'Sin marca QuotePro' : 'No QuotePro mark', has('no_brand')], [es ? 'Plantillas profesionales' : 'Professional templates', has('pro_templates')], [es ? 'Cálculo de rentabilidad' : 'Profit calculator', has('finance')], [es ? 'Firma electrónica dibujada' : 'Drawn e-signature', has('esign')], [es ? 'Facturas y pagos' : 'Invoices and payments', has('invoicing')], [es ? 'CRM completo' : 'Full CRM', has('crm')],
    [es ? 'Equipo y roles' : 'Team and roles', has('team')], [es ? 'Automatizaciones' : 'Automations', has('automations')], [es ? 'Estadísticas avanzadas' : 'Advanced analytics', has('stats')], [es ? 'Importar catálogo' : 'Catalog import', has('catalog_pro')], [es ? 'Sucursales' : 'Branches', has('branches')], [es ? 'Permisos por persona' : 'Per-person permissions', has('permissions')], [es ? 'Informes por sucursal' : 'Branch reports', has('reports')],
  ]
  return page(c, { lang: l, alt: alt('pricing'), title: es ? 'Precios de QuotePro: gratis para empezar' : 'QuotePro pricing: free to start', desc: es ? 'Plan gratis con cinco cotizaciones al mes. Planes de pago para quitar la marca, firmar, facturar y trabajar en equipo.' : 'Free plan with five quotes a month. Paid plans to remove the mark, sign, invoice and work as a team.',
    body: html`${head(es ? 'Empieza gratis. Paga cuando te haga falta.' : 'Start free. Pay when you need more.', es ? 'Precio por empresa, no por documento. Cancela cuando quieras.' : 'Priced per business, not per document. Cancel any time.')}
<section><div class="wrap"><div class="plans">${plans.map((p) => html`<article class="plan${p.id === 'professional' ? ' hot' : ''}"><h2>${p.name}</h2><p>${who[p.id]?.[es ? 0 : 1] ?? ''}</p><div class="price"><b>${usd(p.price_month)}</b><span>${es ? 'al mes' : 'per month'}</span></div><p class="yr">${p.price_year ? (es ? `o ${usd(p.price_year)} al año` : `or ${usd(p.price_year)} per year`) : es ? 'sin tarjeta' : 'no card'}</p><a class="btn full${p.id === 'professional' ? '' : ' ghost'}" href="/app/register?lang=${l}&plan=${p.id}">${p.id === 'free' ? (es ? 'Crear cuenta' : 'Create account') : es ? `Elegir ${p.name}` : `Choose ${p.name}`}</a></article>`)}</div>
<div class="tablewrap" tabindex="0" role="region" aria-label="${es ? 'Comparación de planes' : 'Plan comparison'}"><table class="cmp"><thead><tr><th scope="col">${es ? 'Incluye' : 'Includes'}</th>${plans.map((p) => html`<th scope="col">${p.name}</th>`)}</tr></thead><tbody>${rows.map(([t, v]) => html`<tr><th scope="row">${t}</th>${v.map((x) => html`<td>${x === true ? html`<span class="yes" role="img" aria-label="${es ? 'Sí' : 'Yes'}">✓</span>` : x === false ? html`<span class="no" role="img" aria-label="No">–</span>` : x}</td>`)}</tr>`)}</tbody></table></div>
<p class="note">${es ? '* Uso razonable. Tope técnico mensual: ' : '* Fair use. Monthly technical cap: '}${plans.filter((p) => p.id !== 'free').map((p) => `${p.name} ${num(p.limits.quotes)}`).join(', ')}. ${es ? 'Precios en dólares estadounidenses; pueden sumarse impuestos según tu país.' : 'Prices in US dollars; taxes may apply depending on your country.'}</p></div></section>` })
})

r.get('/:l{es|en}/:p{industrias|industries}', async (c) => {
  const l = c.req.param('l') as L, es = l === 'es', d = await data(c)
  return page(c, { lang: l, alt: alt('industries'), title: es ? 'Plantillas de cotización por industria' : 'Quote templates by industry', desc: es ? 'Partidas, garantías y condiciones para cotizar en construcción, electricidad, limpieza, diseño y más.' : 'Line items, warranties and terms for quoting in construction, electrical, cleaning, design and more.',
    body: html`${head(es ? 'Una cotización que habla el idioma de tu trabajo.' : 'A quote that speaks your trade’s language.', es ? 'Elige tu industria para ver qué incluir, qué evitar y una plantilla lista para usar.' : 'Pick your industry to see what to include, what to avoid and a ready-to-use template.')}<section><div class="wrap igrid">${d.inds.map((i) => html`<a href="${u(l, 'industries', i.slug[l])}"><span aria-hidden="true">${i.icon}</span><b>${i.name[l]}</b></a>`)}</div></section>` })
})
r.get('/:l{es|en}/:p{industrias|industries}/:slug', async (c) => {
  const l = c.req.param('l') as L, es = l === 'es', d = await data(c), i = d.inds.find((x) => x.slug[l] === c.req.param('slug'))
  if (!i) return missing(c, l)
  const n = i.name[l], kinds: any = { service: es ? 'Servicio' : 'Service', material: 'Material', labor: es ? 'Mano de obra' : 'Labor', other: es ? 'Otro' : 'Other' }
  return page(c, { lang: l, alt: alt('industries', i.slug), title: es ? `Cotizaciones de ${n.toLowerCase()}: plantilla y guía` : `${n} quotes: template and guide`, desc: i.intro[l].slice(0, 155),
    ld: [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: es ? 'Industrias' : 'Industries', item: new URL(u(l, 'industries'), c.req.url).href }, { '@type': 'ListItem', position: 2, name: n }] }],
    body: html`<section class="phead"><div class="wrap"><nav class="crumb"><a href="${u(l, 'industries')}">${es ? 'Industrias' : 'Industries'}</a></nav><h1>${es ? `Cotizaciones de ${n.toLowerCase()}` : `${n} quotes`}</h1><p class="lead">${i.intro[l]}</p><a class="btn big" href="/app/register?lang=${l}&industry=${i.id}">${es ? 'Usar esta plantilla gratis' : 'Use this template free'}</a></div></section>
<section><div class="wrap two"><div><h2>${es ? 'Qué conviene incluir' : 'What to include'}</h2><ul class="ticks">${i.include.map((x: any) => html`<li>${x[l]}</li>`)}</ul></div><div><h2>${es ? 'Errores que salen caros' : 'Mistakes that cost you'}</h2><ul class="cross">${i.mistakes.map((x: any) => html`<li>${x[l]}</li>`)}</ul></div></div></section>
<section class="tint"><div class="wrap"><h2>${es ? 'Partidas de la plantilla' : 'Template line items'}</h2><p>${es ? 'Los precios los pones tú: dependen de tu mercado y tus costos.' : 'You set the prices: they depend on your market and your costs.'}</p><div class="tablewrap" tabindex="0" role="region" aria-label="${es ? 'Partidas' : 'Line items'}"><table class="cmp left"><thead><tr><th scope="col">${es ? 'Partida' : 'Item'}</th><th scope="col">${es ? 'Tipo' : 'Type'}</th><th scope="col">${es ? 'Unidad' : 'Unit'}</th></tr></thead><tbody>${i.items.map((x: any) => html`<tr><th scope="row">${x.name[l]}</th><td>${kinds[x.kind]}</td><td>${l === 'en' ? x.unit_en ?? x.unit : x.unit}</td></tr>`)}</tbody></table></div>
<div class="two"><div><h3>${es ? 'Garantía sugerida' : 'Suggested warranty'}</h3><p>${i.warranty[l]}</p></div><div><h3>${es ? 'Condición sugerida' : 'Suggested term'}</h3><p>${i.terms[l]}</p></div></div><p class="note">${es ? 'Ajusta estos textos a la ley de tu país y a tu forma de trabajar.' : 'Adapt these texts to your local law and the way you work.'}</p></div></section>` })
})

/* ───────── Herramientas gratuitas ───────── */
type Tool = { id: string; slug: { es: string; en: string }; t: { es: string; en: string }; d: { es: string; en: string }; how: { es: string[]; en: string[] } }
const TOOLS: Tool[] = [
  { id: 'quote', slug: { es: 'generador-de-cotizaciones', en: 'quote-generator' }, t: { es: 'Generador de cotizaciones', en: 'Quote generator' }, d: { es: 'Escribe tus partidas y descarga una cotización en PDF. Sin registro.', en: 'Enter your items and download a quote as PDF. No sign-up.' }, how: { es: ['Todo ocurre en tu navegador: no guardamos lo que escribes.', 'Para enviarla por enlace, recibir firma o reutilizar partidas necesitas una cuenta gratis.'], en: ['Everything happens in your browser: we do not store what you type.', 'To send it as a link, get a signature or reuse items you need a free account.'] } },
  { id: 'invoice', slug: { es: 'generador-de-facturas', en: 'invoice-generator' }, t: { es: 'Generador de facturas', en: 'Invoice generator' }, d: { es: 'Una factura comercial sencilla en PDF, lista en un minuto.', en: 'A simple commercial invoice as PDF, ready in a minute.' }, how: { es: ['Es una factura comercial. Si tu país exige factura electrónica oficial, úsala además de esta.', 'Pon un número consecutivo y conserva una copia de cada factura.'], en: ['This is a commercial invoice. If your country requires official e-invoicing, issue that as well.', 'Use consecutive numbers and keep a copy of every invoice.'] } },
  { id: 'margin', slug: { es: 'calculadora-de-margen', en: 'margin-calculator' }, t: { es: 'Calculadora de margen de ganancia', en: 'Profit margin calculator' }, d: { es: 'Averigua tu margen real o el precio que necesitas para lograrlo.', en: 'Find your real margin, or the price you need to reach it.' }, how: { es: ['Margen = (precio − costo) ÷ precio.', 'Precio para un margen deseado = costo ÷ (1 − margen).', 'Con costo de $70 y precio de $100, el margen es 30 % y el markup 42.86 %.'], en: ['Margin = (price − cost) ÷ price.', 'Price for a target margin = cost ÷ (1 − margin).', 'With a $70 cost and a $100 price, margin is 30% and markup 42.86%.'] } },
  { id: 'markup', slug: { es: 'calculadora-de-markup', en: 'markup-calculator' }, t: { es: 'Calculadora de markup', en: 'Markup calculator' }, d: { es: 'Calcula el precio a partir del costo y mira a qué margen equivale.', en: 'Price from cost and see the equivalent margin.' }, how: { es: ['Precio = costo × (1 + markup).', 'El markup siempre es mayor que el margen equivalente: 50 % de markup son 33.33 % de margen.'], en: ['Price = cost × (1 + markup).', 'Markup is always higher than the equivalent margin: 50% markup is a 33.33% margin.'] } },
  { id: 'discount', slug: { es: 'calculadora-de-descuentos', en: 'discount-calculator' }, t: { es: 'Calculadora de descuentos', en: 'Discount calculator' }, d: { es: 'Mira cuánto margen pierdes y cuánto más tendrías que vender para compensarlo.', en: 'See how much margin you give up and how much more you would need to sell.' }, how: { es: ['Un descuento sale completo de tu ganancia, porque tus costos no bajan.', 'Con 30 % de margen, un 10 % de descuento obliga a vender un 50 % más para ganar lo mismo.'], en: ['A discount comes entirely out of your profit, because your costs do not drop.', 'At a 30% margin, a 10% discount means selling 50% more to earn the same.'] } },
  { id: 'labor', slug: { es: 'calculadora-de-mano-de-obra', en: 'labor-cost-calculator' }, t: { es: 'Calculadora de mano de obra', en: 'Labor cost calculator' }, d: { es: 'Lo que cuesta de verdad una hora de trabajo, con cargas y tiempo no facturable.', en: 'What an hour of work really costs, with burden and unbillable time.' }, how: { es: ['Costo real por hora = salario × (1 + cargas) ÷ % de horas facturables.', 'Las cargas incluyen seguros, contribuciones y vacaciones. Consulta los porcentajes de tu país con tu contable.'], en: ['True hourly cost = wage × (1 + burden) ÷ % billable hours.', 'Burden includes insurance, contributions and holidays. Check local percentages with your accountant.'] } },
  { id: 'materials', slug: { es: 'calculadora-de-materiales', en: 'material-calculator' }, t: { es: 'Calculadora de materiales', en: 'Material calculator' }, d: { es: 'Cuántas unidades comprar según el área, el rendimiento y el desperdicio.', en: 'How many units to buy from area, coverage and waste.' }, how: { es: ['Unidades = área × capas × (1 + desperdicio) ÷ rendimiento, redondeado hacia arriba.', 'El rendimiento aparece en la ficha técnica del producto.'], en: ['Units = area × coats × (1 + waste) ÷ coverage, rounded up.', 'Coverage is on the product data sheet.'] } },
  { id: 'tax', slug: { es: 'calculadora-de-impuestos', en: 'sales-tax-calculator' }, t: { es: 'Calculadora de impuestos sobre ventas', en: 'Sales tax calculator' }, d: { es: 'Añade o extrae IVA, IVU, ITBIS o sales tax de un importe.', en: 'Add or extract sales tax or VAT from an amount.' }, how: { es: ['Para añadir: importe × (1 + tasa). Para extraer: importe ÷ (1 + tasa).', 'Restar el porcentaje al total no da la base correcta: es el error más común.'], en: ['To add: amount × (1 + rate). To extract: amount ÷ (1 + rate).', 'Subtracting the percentage from the total does not give the right base: it is the most common mistake.'] } },
  { id: 'breakeven', slug: { es: 'calculadora-punto-de-equilibrio', en: 'break-even-calculator' }, t: { es: 'Calculadora de punto de equilibrio', en: 'Break-even calculator' }, d: { es: 'Cuántos trabajos necesitas al mes para cubrir tus gastos.', en: 'How many jobs a month you need to cover your costs.' }, how: { es: ['Trabajos = costos fijos ÷ (precio medio − costo variable medio).', 'Incluye tu propio sueldo en los costos fijos.'], en: ['Jobs = fixed costs ÷ (average price − average variable cost).', 'Include your own pay in fixed costs.'] } },
]
export const TOOL_IDS = TOOLS.map((t) => t.id)
r.get('/:l{es|en}/:p{herramientas|tools}', async (c) => {
  const l = c.req.param('l') as L, es = l === 'es', d = await data(c)
  return page(c, { lang: l, alt: alt('tools'), title: es ? 'Herramientas gratis para cotizar y calcular precios' : 'Free tools to quote and price your work', desc: es ? 'Generador de cotizaciones y facturas, y calculadoras de margen, markup, descuento, mano de obra y más. Sin registro.' : 'Quote and invoice generators plus margin, markup, discount and labor calculators. No sign-up.',
    body: html`${head(es ? 'Herramientas que resuelven algo hoy.' : 'Tools that solve something today.', es ? 'Gratis, sin registro, y tus datos no salen del navegador.' : 'Free, no sign-up, and your data never leaves the browser.')}<section><div class="wrap tgrid">${TOOLS.map((t) => html`<a href="${u(l, 'tools', t.slug[l])}"><b>${t.t[l]}</b><span>${t.d[l]}</span></a>`)}</div></section><section><div class="wrap narrow"><h2>${es ? 'Plantillas gratis por industria' : 'Free templates by industry'}</h2><div class="chips">${d.inds.map((i) => html`<a href="${u(l, 'industries', i.slug[l])}">${i.name[l]}</a>`)}</div></div></section>` })
})
r.get('/:l{es|en}/:p{herramientas|tools}/:slug', async (c) => {
  const l = c.req.param('l') as L, es = l === 'es', t = TOOLS.find((x) => x.slug[l] === c.req.param('slug'))
  if (!t) return missing(c, l)
  return page(c, { lang: l, alt: alt('tools', t.slug), title: `${t.t[l]} ${es ? 'gratis' : '(free)'} | QuotePro`, desc: t.d[l], ld: [{ '@context': 'https://schema.org', '@type': 'WebApplication', name: t.t[l], applicationCategory: 'BusinessApplication', operatingSystem: 'Web', offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } }],
    body: html`<section class="phead tight"><div class="wrap narrow"><nav class="crumb"><a href="${u(l, 'tools')}">${es ? 'Herramientas' : 'Tools'}</a></nav><h1>${t.t[l]}</h1><p class="lead">${t.d[l]}</p></div></section><section class="flush"><div class="wrap narrow"><div class="tool" data-tool="${t.id}" data-lang="${l}"><noscript>${es ? 'Activa JavaScript para usar la herramienta.' : 'Enable JavaScript to use this tool.'}</noscript></div><h2>${es ? 'Cómo funciona' : 'How it works'}</h2><ul class="ticks">${t.how[l].map((x) => html`<li>${x}</li>`)}</ul></div></section>` })
})

/* ───────── Blog, ayuda, contacto y legales ───────── */
const md = (s: string) => { // Markdown mínimo; escapa todo antes de dar formato
  const esc = (x: string) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  const inl = (x: string) => esc(x).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\[([^\]]+)\]\((\/[^\s)]*|https:\/\/[^\s)]+)\)/g, '<a href="$2">$1</a>')
  return raw(s.split(/\n{2,}/).map((b) => (b.startsWith('## ') ? `<h2>${inl(b.slice(3))}</h2>` : /^- /m.test(b) && b.split('\n').every((x) => x.startsWith('- ')) ? `<ul>${b.split('\n').map((x) => `<li>${inl(x.slice(2))}</li>`).join('')}</ul>` : `<p>${inl(b).replace(/\n/g, '<br>')}</p>`)).join(''))
}
r.get('/:l{es|en}/blog', async (c) => {
  const l = c.req.param('l') as L, es = l === 'es', ps = await all(c, 'SELECT slug,title,descr,created_at FROM posts WHERE lang=? AND published=1 ORDER BY created_at DESC, title LIMIT 100', l)
  return page(c, { lang: l, alt: alt('blog'), title: es ? 'Blog: cotizar, poner precios y cobrar mejor' : 'Blog: quoting, pricing and getting paid', desc: es ? 'Guías prácticas sobre precios, cotizaciones y seguimiento para negocios de servicios.' : 'Practical guides on pricing, quotes and follow-up for service businesses.', body: html`${head(es ? 'Cobrar bien también se aprende.' : 'Pricing well can be learned.', es ? 'Guías cortas para poner precios, cotizar y dar seguimiento.' : 'Short guides on pricing, quoting and following up.')}<section><div class="wrap narrow posts">${ps.map((p) => html`<a href="${u(l, 'blog', p.slug)}"><h2>${p.title}</h2><p>${p.descr}</p></a>`)}</div></section>` })
})
r.get('/:l{es|en}/blog/:slug', async (c) => {
  const l = c.req.param('l') as L, p = await one(c, 'SELECT p.*,a.slug alt,a.published ap FROM posts p LEFT JOIN posts a ON a.id=p.alt_id WHERE p.lang=? AND p.slug=? AND p.published=1', l, c.req.param('slug'))
  if (!p) return missing(c, l)
  const date = new Date(p.created_at)
  return page(c, { lang: l, title: `${p.title} | QuotePro`, desc: p.descr, type: 'article', alt: p.alt && p.ap ? alt('blog', l === 'es' ? { es: p.slug, en: p.alt } : { es: p.alt, en: p.slug }) : undefined, ld: [{ '@context': 'https://schema.org', '@type': 'Article', headline: p.title, description: p.descr, inLanguage: l, datePublished: date.toISOString(), dateModified: new Date(p.updated_at).toISOString(), author: { '@type': 'Organization', name: 'QuotePro' } }],
    body: html`<article class="wrap narrow post"><nav class="crumb"><a href="${u(l, 'blog')}">Blog</a></nav><h1>${p.title}</h1><p class="note"><time datetime="${date.toISOString().slice(0, 10)}">${date.toLocaleDateString(l, { dateStyle: 'long', timeZone: 'UTC' })}</time></p>${md(p.body)}</article>` })
})
r.get('/:l{es|en}/:p{ayuda|help}', async (c) => {
  const l = c.req.param('l') as L, es = l === 'es'
  const g: [string, string[]][] = es ? [
    ['Crear y enviar tu primera cotización', ['Pulsa «Nueva cotización». Elige un cliente o escribe su nombre para crearlo.', 'Añade partidas a mano, desde tu catálogo o con la plantilla de tu industria.', 'Pulsa «Enviar». Obtienes un enlace privado para compartir por WhatsApp, correo o mensaje.']],
    ['Ofrecer varias opciones', ['En el editor, abre «Paquetes» y crea, por ejemplo, Básico, Estándar y Premium.', 'En cada partida indica a qué paquetes pertenece. Si no marcas ninguno, aparece en todos.', 'Marca una partida como opcional para que el cliente decida si la quiere.']],
    ['Cambiar una cotización enviada', ['Edítala con normalidad. Tu cliente sigue viendo la versión anterior.', 'Pulsa «Enviar actualización» para publicar los cambios en el mismo enlace.', 'Si ya fue aceptada, duplícala: la original queda bloqueada como evidencia.']],
    ['Ver tu ganancia', ['Escribe el costo de cada partida y tus gastos indirectos.', 'El panel de rentabilidad muestra margen, markup, precio mínimo y descuento máximo.', 'Usa «Probar escenario» para simular cambios sin modificar la cotización.']],
    ['Facturar y registrar pagos', ['Desde una cotización aceptada pulsa «Crear factura».', 'Emítela para bloquear su contenido y obtener el enlace.', 'Registra depósitos y pagos parciales; cada uno genera un recibo.']],
    ['Recuperar el acceso', ['Al registrarte recibiste un código de recuperación. Escríbelo en «Olvidé mi contraseña».', 'Al usarlo se cierran las demás sesiones y recibes un código nuevo.', 'Puedes generar otro en Ajustes, Seguridad mientras tengas la sesión abierta.']],
    ['Instalar la aplicación', ['iPhone o iPad: abre QuotePro en Safari, pulsa Compartir y luego «Añadir a pantalla de inicio».', 'Android: menú de Chrome, «Instalar aplicación».', 'Computadora: icono de instalar en la barra de direcciones de Chrome o Edge.']],
  ] : [
    ['Create and send your first quote', ['Press “New quote”. Pick a client or type a name to create one.', 'Add items by hand, from your catalog or from your industry template.', 'Press “Send”. You get a private link to share by WhatsApp, email or text.']],
    ['Offer several options', ['In the editor, open “Packages” and create, for example, Basic, Standard and Premium.', 'On each item, choose which packages it belongs to. If you pick none, it appears in all.', 'Mark an item as optional so the client decides whether to include it.']],
    ['Change a quote you already sent', ['Edit it as usual. Your client keeps seeing the previous version.', 'Press “Send update” to publish the changes on the same link.', 'If it was already accepted, duplicate it: the original stays locked as evidence.']],
    ['See your profit', ['Enter the cost of each item and your overhead.', 'The profit panel shows margin, markup, minimum price and maximum discount.', 'Use “Try a scenario” to simulate changes without editing the quote.']],
    ['Invoice and record payments', ['From an accepted quote, press “Create invoice”.', 'Issue it to lock its content and get the link.', 'Record deposits and partial payments; each one produces a receipt.']],
    ['Recover access', ['You received a recovery code when you signed up. Enter it under “Forgot password”.', 'Using it closes other sessions and gives you a new code.', 'You can generate another in Settings, Security while you are signed in.']],
    ['Install the app', ['iPhone or iPad: open QuotePro in Safari, tap Share, then “Add to Home Screen”.', 'Android: Chrome menu, “Install app”.', 'Computer: the install icon in the Chrome or Edge address bar.']],
  ]
  return page(c, { lang: l, alt: alt('help'), title: es ? 'Centro de ayuda de QuotePro' : 'QuotePro help center', desc: es ? 'Pasos cortos para crear, enviar, cambiar y cobrar una cotización.' : 'Short steps to create, send, change and collect on a quote.', ld: [faqLd(es)],
    body: html`${head(es ? '¿En qué te ayudamos?' : 'How can we help?', es ? 'Pasos cortos para lo más habitual.' : 'Short steps for the most common tasks.')}<section><div class="wrap narrow">${g.map(([t, s]) => html`<details class="how"><summary>${t}</summary><ol>${s.map((x) => html`<li>${x}</li>`)}</ol></details>`)}<h2>${es ? 'Preguntas frecuentes' : 'Frequently asked questions'}</h2>${faqBlock(es)}<p><a href="${u(l, 'contact')}">${es ? '¿No está aquí? Escríbenos.' : 'Not here? Write to us.'}</a></p></div></section>` })
})
r.get('/:l{es|en}/:p{contacto|contact}', async (c) => {
  const l = c.req.param('l') as L, es = l === 'es', d = await data(c), ok = c.req.query('ok')
  return page(c, { lang: l, cta: false, alt: alt('contact'), title: es ? 'Contacto | QuotePro' : 'Contact | QuotePro', desc: es ? 'Escríbenos con tu duda, idea o problema.' : 'Write to us with a question, idea or problem.',
    body: html`${head(es ? 'Escríbenos.' : 'Write to us.', es ? 'Lee tu mensaje una persona, no un robot.' : 'A person reads your message, not a bot.')}<section class="flush"><div class="wrap narrow">${ok ? html`<p class="okmsg" role="status">${es ? 'Recibido. Te responderemos al correo que indicaste.' : 'Received. We will reply to the email you gave.'}</p>` : html`<form class="form" method="post" data-contact data-ok="${c.req.path}?ok=1"><label>${es ? 'Nombre' : 'Name'}<input name="name" required maxlength="100" autocomplete="name"></label><label>${es ? 'Correo' : 'Email'}<input name="email" type="email" required maxlength="254" autocomplete="email"></label><label class="hp" aria-hidden="true">Web<input name="web" tabindex="-1" autocomplete="off"></label><label>${es ? 'Mensaje' : 'Message'}<textarea name="body" required maxlength="5000" rows="6"></textarea></label><button class="btn big">${es ? 'Enviar mensaje' : 'Send message'}</button><p class="err" role="alert" hidden>${es ? 'No se pudo enviar. Revisa los datos e inténtalo otra vez.' : 'Could not send. Check the details and try again.'}</p></form>`}${d.cfg.contact?.email ? html`<p><a href="mailto:${d.cfg.contact.email}">${d.cfg.contact.email}</a></p>` : ''}</div></section>` })
})
for (const k of ['privacy', 'terms', 'cancel'] as const) r.get(`/:l{es|en}/:p{${P[k].es}|${P[k].en}}`, async (c) => {
  const l = c.req.param('l') as L, es = l === 'es', d = await data(c), T = { privacy: ['Política de privacidad', 'Privacy policy'], terms: ['Términos y condiciones', 'Terms and conditions'], cancel: ['Política de cancelación', 'Cancellation policy'] }[k][es ? 0 : 1]
  return page(c, { lang: l, cta: false, alt: alt(k), title: `${T} | QuotePro`, desc: `${T}. QuotePro.`, body: html`<article class="wrap narrow post"><h1>${T}</h1><p class="note">${es ? 'Versión' : 'Version'} ${TERMS_VERSION}</p>${legal(k, l, d.cfg.contact ?? {}).map(([t, p]) => html`<h2>${t}</h2><p>${p}</p>`)}</article>` })
})
export async function contact(c: C) {
  await limit(c, 'contact', 5, 3600)
  const b = await body(c)
  if (b.web) return c.json({ ok: true }) // trampa para robots
  const email = EMAIL(b.email)!
  await q(c, "INSERT INTO support (id,email,name,kind,body,created_at,updated_at) VALUES (?,?,?,'contact',?,?,?)", uid(), email, S(b.name, 100, 'name', true), S(b.body, 5000, 'body', true), now(), now()).run()
  return c.json({ ok: true })
}
r.get('/robots.txt', (c) => c.text(`User-agent: *\nAllow: /\nDisallow: /app\nDisallow: /p/\nDisallow: /api/\nDisallow: /r/\n\nSitemap: ${new URL(c.req.url).origin}/sitemap.xml\n`))
r.get('/sitemap.xml', async (c) => {
  const d = await data(c), o = new URL(c.req.url).origin, ps = await all(c, 'SELECT p.lang,p.slug,p.updated_at,a.slug alt,a.published ap FROM posts p LEFT JOIN posts a ON a.id=p.alt_id WHERE p.published=1')
  const pairs = [alt(), ...(['features', 'industries', 'pricing', 'tools', 'help', 'contact', 'blog', 'privacy', 'terms', 'cancel'] as const).map((k) => alt(k)), ...d.inds.map((i) => alt('industries', i.slug)), ...TOOLS.map((t) => alt('tools', t.slug))]
  const x = (loc: string, a?: { es: string; en: string }, mod?: number) => `<url><loc>${o}${loc}</loc>${mod ? `<lastmod>${new Date(mod).toISOString().slice(0, 10)}</lastmod>` : ''}${a ? LANGS.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${o}${a[l]}"/>`).join('') : ''}</url>`
  return c.body(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${pairs.flatMap((a) => LANGS.map((l) => x(a[l], a))).join('')}${ps.map((p) => x(u(p.lang, 'blog', p.slug), p.alt && p.ap ? alt('blog', p.lang === 'es' ? { es: p.slug, en: p.alt } : { es: p.alt, en: p.slug }) : undefined, p.updated_at)).join('')}</urlset>`, 200, { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' })
})
export function missing(c: C, l: L) {
  const es = l === 'es'
  return page(c, { lang: l, cta: false, noindex: true, title: es ? 'Página no encontrada | QuotePro' : 'Page not found | QuotePro', desc: '', body: html`${head(es ? 'Esta página no existe.' : 'This page does not exist.', es ? 'Puede que el enlace haya cambiado.' : 'The link may have changed.')}<section class="flush"><div class="wrap"><a class="btn" href="${u(l)}">${es ? 'Ir al inicio' : 'Go to home page'}</a></div></section>` }, 404)
}
export default r
