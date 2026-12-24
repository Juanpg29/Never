// Solo guarda el cascarón y los archivos públicos con versión. Nunca /api ni /p: los datos privados viven en IndexedDB y se borran al salir.
const V = 'qp-v1'
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then(async (c) => {
  const r = await fetch('/app', { cache: 'no-store' }), html = await r.clone().text()
  await c.put('/app', r)
  await c.addAll([...new Set([...html.matchAll(/(?:src|href)="(\/(?:assets|icons)\/[^"]+)"/g)].map((m) => m[1]).concat('/fonts/hanken.woff2'))])
}).then(() => self.skipWaiting())))
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())))
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin) return
  if (/^\/(assets|icons|fonts)\//.test(u.pathname)) {
    e.respondWith(caches.match(u.pathname).then((h) => h ?? fetch(e.request).then((r) => { if (r.ok && !/site\.(js|css)$/.test(u.pathname)) { const c = r.clone(); caches.open(V).then((x) => x.put(u.pathname, c)) } return r })))
  } else if (e.request.mode === 'navigate' && (u.pathname === '/app' || u.pathname.startsWith('/app/'))) {
    // red primero: cada versión publicada llega sin pasos manuales
    e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); caches.open(V).then((x) => x.put('/app', c)) } return r }).catch(() => caches.match('/app')))
  }
})
// tras cargar, la página pide guardar los módulos que aún no usó, para que el editor abra sin conexión
self.addEventListener('message', (e) => { if (Array.isArray(e.data?.cache)) e.waitUntil(caches.open(V).then((c) => Promise.all(e.data.cache.filter((u) => /^\/assets\/[\w.-]+$/.test(u)).map((u) => c.match(u).then((h) => h || c.add(u)).catch(() => {}))).then(async () => { for (const k of await c.keys()) { const p = new URL(k.url).pathname; if (p.startsWith('/assets/') && !e.data.cache.includes(p)) await c.delete(k) } }))) })
