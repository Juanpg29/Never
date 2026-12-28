import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const S = new URL('../sitio/', import.meta.url).pathname;
const html = fs.readdirSync(S, { recursive: true }).filter(f => f.endsWith('.html'));
const leer = f => fs.readFileSync(S + f, 'utf8');

test('SEO: título, descripción y un solo h1 por página, sin repetir', () => {
  assert.equal(html.length, 13); const T = new Set(), D = new Set();
  for (const f of html) {
    const s = leer(f), t = /<title>(.*?)<\/title>/.exec(s)[1], d = /name="description" content="(.*?)"/.exec(s)[1];
    assert.ok(t.length <= 65, `${f} título ${t.length}`); assert.ok(d.length >= 40 && d.length <= 165, `${f} descripción ${d.length}`);
    assert.equal(s.split('<h1').length, 2, f); assert.ok(!/undefined|NaN|\[object/.test(s), f); T.add(t); D.add(d);
  }
  assert.equal(T.size, 13); assert.equal(D.size, 13);
});
test('todos los enlaces y archivos internos existen', () => {
  for (const f of html) for (const [, u] of leer(f).matchAll(/(?:href|src)="([^"]+)"/g)) {
    if (/^(https?:|mailto:|#)/.test(u)) continue;
    let p = u.startsWith('/') ? S + u : path.join(S, path.dirname(f), u); if (p.endsWith('/') || fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
    assert.ok(fs.existsSync(p), `${f} -> ${u}`);
  }
});
test('sitemap y robots', () => {
  const m = leer('sitemap.xml'); assert.equal(m.split('<loc>').length - 1, 12); assert.ok(!m.includes('404'));
  assert.match(leer('robots.txt'), /Sitemap: https:\/\/\S+\/sitemap\.xml/);
});
test('ninguna llave en los archivos públicos', () => {
  for (const f of fs.readdirSync(S, { recursive: true }).filter(f => /\.(js|html|txt)$/.test(f))) assert.ok(!/api\.cloudflare\.com|Bearer |api[_-]?token/i.test(leer(f)), f);
});
test('la portada no resuelve un ejercicio de la práctica', async () => {
  const { EJERCICIOS } = await import('../fuente/ejercicios.mjs'); const { mat } = await import('../fuente/estatico/js/mat.js');
  const s = leer('index.html');
  for (const e of EJERCICIOS) for (const [m] of e.p.matchAll(/~[^~]*=[^~]*~/g)) assert.ok(!s.includes(mat(m).replace(/<\/?span[^>]*>/g, '')), `ejercicio ${e.id}`);
});
