// Genera el sitio estático en ./sitio. Uso: node construir.mjs [--publicar]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PAGINAS } from './fuente/paginas.mjs';
import { horizontal, icono, favicon, AZUL } from './fuente/logo.mjs';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(fs.readFileSync(path.join(aqui, 'config.json'), 'utf8'));
const salida = path.join(aqui, 'sitio');
const publicar = process.argv.includes('--publicar');

const { cliente, espacios } = config.adsense, { cloudflare, google } = config.analiticas;
const reglas = [
  [config.correo, /^[^\s@"<>&?]+@[^\s@"<>&?]+\.[a-z]{2,}$/i, 'correo'],
  [config.dominio, /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}$/, 'dominio (ejemplo: https://midominio.com, sin barra final)'],
  [cliente, /^ca-pub-\d{10,20}$/, 'adsense.cliente (ejemplo: ca-pub-1234567890123456)'],
  [espacios.contenido, /^\d+$/, 'adsense.espacios.contenido'], [espacios.practica, /^\d+$/, 'adsense.espacios.practica'],
  [cloudflare, /^[a-f0-9]{32}$/, 'analiticas.cloudflare'], [google, /^G-[A-Z0-9]+$/, 'analiticas.google'],
];
const errores = reglas.filter(([v, r]) => v && !r.test(v)).map(x => 'Formato inválido en ' + x[2]);
if (publicar) for (const k of ['correo', 'dominio']) if (!config[k]) errores.push(`Falta "${k}" en config.json`);
if (errores.length) { console.error(errores.join('\n')); process.exit(1); }

fs.rmSync(salida, { recursive: true, force: true });
fs.cpSync(path.join(aqui, 'fuente/estatico'), salida, { recursive: true });
const escribir = (f, s) => { const p = path.join(salida, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
const at = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const base = config.dominio;

for (const p of PAGINAS) {
  const es404 = p.ruta === '404.html';
  const raiz = es404 ? '/' : '../'.repeat(p.ruta.split('/').length - 1) || './';
  // Los anuncios solo aparecen cuando config.json tiene cliente y espacio de AdSense.
  let hayAnuncio = false;
  const anuncio = n => {
    if (!cliente || !espacios[n]) return `<!-- Espacio para AdSense: ${n} -->`;
    hayAnuncio = true;
    return `<aside class="anuncio" aria-label="Publicidad"><small>Publicidad</small><ins class="adsbygoogle" data-ad-client="${cliente}" data-ad-slot="${espacios[n]}" data-ad-format="auto" data-full-width-responsive="true"></ins><script>(adsbygoogle=window.adsbygoogle||[]).push({})</script></aside>`;
  };
  const cuerpo = p.html({ raiz, config, anuncio });
  const enlace = (r, t, cl = '') => `<a href="${raiz}${r}/"${cl}${p.nav === r ? ' aria-current="page"' : ''}>${t}</a>`;
  const url = base + '/' + p.ruta;
  escribir(es404 ? '404.html' : p.ruta + 'index.html', `<!DOCTYPE html>
<html lang="es-PR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${at(p.titulo)}</title>
<meta name="description" content="${at(p.desc)}">
${es404 ? '<meta name="robots" content="noindex">' : base ? `<link rel="canonical" href="${url}">\n<meta property="og:url" content="${url}">\n<meta property="og:image" content="${base}/img/compartir.png">` : ''}
<meta property="og:type" content="website"><meta property="og:site_name" content="JP Math"><meta property="og:locale" content="es_PR">
<meta property="og:title" content="${at(p.titulo)}"><meta property="og:description" content="${at(p.desc)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#ffffff">
<link rel="icon" href="${raiz}favicon.ico" sizes="32x32"><link rel="icon" href="${raiz}favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="${raiz}img/apple-touch-icon.png">
<link rel="stylesheet" href="${raiz}estilos.css">
${p.js ? `<script type="module" src="${raiz}js/${p.js}"></script>` : ''}
${cliente ? `<meta name="google-adsense-account" content="${cliente}">` : ''}
${cliente && !es404 ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${cliente}" crossorigin="anonymous"></script>` : ''}
${cloudflare ? `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "${cloudflare}"}'></script>` : ''}
${google ? `<script async src="https://www.googletagmanager.com/gtag/js?id=${google}"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${google}')</script>` : ''}
</head>
<body>
<a class="salto" href="#contenido">Saltar al contenido</a>
<header class="nav"><div class="caja"><a class="logo" href="${raiz}" aria-label="JP Math, inicio">${horizontal(AZUL, ' width="100" height="28"')}</a><nav aria-label="Principal">${enlace('calculadoras', 'Calculadoras')}${enlace('practica', 'Práctica')}${enlace('preguntas', 'Preguntas')}${enlace('sobre-nosotros', 'Sobre nosotros', ' class="sec"')}${enlace('contacto', 'Contacto', ' class="sec"')}</nav></div></header>
<main id="contenido">${cuerpo}</main>
<footer><div class="caja"><nav aria-label="Pie de página">${enlace('calculadoras', 'Calculadoras')}${enlace('practica', 'Práctica')}${enlace('preguntas', 'Preguntas')}${enlace('sobre-nosotros', 'Sobre nosotros')}${enlace('contacto', 'Contacto')}${enlace('privacidad', 'Privacidad')}</nav>
<p>JP Math es un sitio educativo independiente. No está afiliado a College Board ni cuenta con su respaldo; College Board es una marca registrada de su titular.</p><p>© ${config.actualizado.slice(0, 4)} JP Math</p></div></footer>
</body>
</html>
`.replace(/\n{2,}/g, '\n'));
}

escribir('img/logo-horizontal.svg', horizontal());
escribir('img/logo-horizontal-blanco.svg', horizontal('#FFFFFF'));
escribir('img/icono.svg', icono());
escribir('favicon.svg', favicon());
const dom = base || 'https://DOMINIO-PENDIENTE';
escribir('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${PAGINAS.filter(p => p.ruta !== '404.html').map(p => `  <url><loc>${dom}/${p.ruta}</loc><lastmod>${config.actualizado}</lastmod></url>`).join('\n')}\n</urlset>\n`);
escribir('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${dom}/sitemap.xml\n`);
escribir('_headers', '/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Frame-Options: SAMEORIGIN\n');
if (cliente) escribir('ads.txt', `google.com, ${cliente.replace('ca-', '')}, DIRECT, f08c47fec0942fa0\n`);
if (!config.correo || !base) console.warn('Pendiente antes de publicar: ' + [!config.correo && 'correo', !base && 'dominio'].filter(Boolean).join(' y '));
console.log(`Listo: ${PAGINAS.length} páginas en sitio/`);
