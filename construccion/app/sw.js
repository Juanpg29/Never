// Deja abrir la aplicación sin señal. Nunca guarda datos ni fotos de la empresa.
const C = 'obra-2', F = ['/', 'estilos.css', 'config.js', 'parche.js', 'calculo.js', 'ejemplo.js', 'documentos.js', 'cuenta.js', 'cerebro.js', 'consulta.js', 'app.js', 'jspdf.umd.min.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(F)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return; e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(C).then(c => c.put(e.request, k))); } return r; }, () => caches.match(e.request).then(r => r || Response.error()))); });
