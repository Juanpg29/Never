import test from 'node:test'; import as from 'node:assert/strict'; import fs from 'node:fs';
import { convierte, base } from '../convierte.js';
const src = ['casa.js', 'muebles.js'].map(f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8')).join('\n');
const { CATALOGO, CASAS, plano } = new Function('THREE', src + ';return { CATALOGO, CASAS, plano }')({});
test('las casas anteriores conservan sus muebles y las lámparas quedan en el techo', () => {
  for (const c in CASAS) {
    const b = base(c, CASAS, CATALOGO), d = convierte(b, 'x', { plano, catalogo: CATALOGO }), m = Object.values(d.ents).filter(e => e.t === 'mueble'), H = d.niveles[0].h;
    as.equal(m.length, b.items.length);
    for (const e of m) if (CATALOGO[e.c].techo) as.ok(Math.abs(e.z + e.h - H) < 1, `${e.c} a ${e.z}`);
  }
});
