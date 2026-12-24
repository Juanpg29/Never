// node construccion/pruebas/calculo.cjs
const a = require("assert"), lee = f => require("fs").readFileSync(__dirname + "/../app/" + f, "utf8"), C = new Function(lee("calculo.js") + ";return Calc")(), EJ = new Function("Calc", lee("ejemplo.js") + ";return EJEMPLO()")(C), hoy = C.iso();
a.equal(C.dias('2026-12-31', '2027-01-02'), 2); a.equal(C.mas('2026-03-07', 2), '2026-03-09');
let f = C.factura({ m: 1000, ret: 10, vence: '2026-01-01', pagos: [{ m: 400 }] }, '2026-01-11'); a.deepEqual(f, { retenido: 100, aPagar: 900, pagado: 400, debe: 500, tarde: 10 });
a.equal(C.factura({ m: 100, vence: '2026-01-01', pagos: [] }, '2026-01-01').tarde, 0);
let q = C.cotizacion({ ind: 0, gan: 20, imp: 0, lineas: [{ cant: 1, mat: 600, mo: 400 }] }); a.equal(q.precio, 1250); a.equal(q.ganancia, 250);
const L = { ind: 7, gan: 17, lineas: [1, 2, 3].map(i => ({ cant: i, mat: 33.33, mo: 11.11 })) }; a.equal(C.c2(C.suma(C.lineasPrecio(L), x => x.precio)), C.cotizacion(L).precio);
a.equal(C.cotizacion({ lineas: [] }).total, 0);
const o = { contrato: 1000, partidas: [{ id: 'a', pres: 400, av: 50 }, { id: 'b', pres: 200, av: 0 }], cambios: [{ est: 'ok', m: 100 }, { est: 'pend', m: 70 }], facturas: [], horas: [{ par: 'a', h: 10, tar: 10, carga: 20 }], gastos: [{ par: 'a', m: 180 }, { par: 'x', m: 50 }] }, r = C.obra(o, hoy);
a.equal(r.contrato, 1100); a.equal(r.pendiente, 70); a.equal(r.partidas[0].real, 300); a.equal(r.partidas[0].proy, 600); a.equal(r.proyectado, 850); a.equal(r.ganancia, 250); a.equal(r.gastado, 350);
for (const x of EJ.obras) { const r = C.obra(x, hoy); console.log(x.n, '| avance', r.avance.toFixed(0), '| contrato', r.contrato, '| gastado', r.gastado, '| proyectado', r.proyectado, '| ganancia', r.ganancia, r.margen.toFixed(0) + '%', r.salud, '| debe', r.debe); }
console.log(C.avisos(EJ.obras, EJ.cots, EJ.emp, hoy).map(x => `${x.t} ${x.n || ''} ${x.m || ''} ${x.dias ?? ''}`).join('\n')); console.log('Todo bien');
