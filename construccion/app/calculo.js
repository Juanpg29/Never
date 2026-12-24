// Cuentas de la aplicación. Sin pantalla: se prueban con `node construccion/pruebas/calculo.cjs`.
const Calc = (() => {
  const DIA = 864e5, c2 = n => Math.round((n + Number.EPSILON) * 100) / 100, suma = (l, f) => l.reduce((s, x) => s + (+f(x) || 0), 0);
  // Las fechas son textos AAAA-MM-DD en hora local.
  const iso = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const fecha = s => { const [a, m, d] = String(s).split('-').map(Number); return new Date(a, m - 1, d); };
  const mas = (s, n) => { const d = fecha(s); d.setDate(d.getDate() + n); return iso(d); };
  const dias = (a, b) => Math.round((fecha(b) - fecha(a)) / DIA);

  // Factura: `m` es el trabajo facturado; `ret` el % que el cliente retiene hasta el final.
  function factura(f, hoy) {
    const retenido = c2(f.m * (f.ret || 0) / 100), aPagar = c2(f.m - retenido), pagado = c2(suma(f.pagos || [], p => p.m));
    const debe = Math.max(0, c2(aPagar - pagado)), tarde = debe > 0 && f.vence < hoy ? dias(f.vence, hoy) : 0;
    return { retenido, aPagar, pagado, debe, tarde };
  }
  const costoHoras = h => c2(h.h * h.tar * (1 + (h.carga || 0) / 100));

  function obra(o, hoy) {
    const ok = o.cambios.filter(c => c.est === 'ok'), pend = o.cambios.filter(c => c.est === 'pend');
    const contrato = c2(o.contrato + suma(ok, c => c.m)), pendiente = c2(suma(pend, c => c.m));
    const real = id => c2(suma(o.gastos.filter(g => (g.par || '') === id), g => g.m) + suma(o.horas.filter(h => (h.par || '') === id), costoHoras));
    const partidas = o.partidas.map(p => {
      const r = real(p.id), av = Math.min(100, Math.max(0, p.av || 0));
      // Con poco avance el ritmo todavía no dice nada: se usa el presupuesto.
      const proy = c2(av >= 100 ? r : av >= 15 ? Math.max(r, r / (av / 100)) : Math.max(p.pres, r));
      return { ...p, av, real: r, proy, exceso: c2(proy - p.pres) };
    });
    const ids = new Set(o.partidas.map(p => p.id));
    const suelto = c2(suma(o.gastos.filter(g => !ids.has(g.par)), g => g.m) + suma(o.horas.filter(h => !ids.has(h.par)), costoHoras));
    const pres = c2(suma(partidas, p => p.pres)), gastado = c2(suma(partidas, p => p.real) + suelto), proyectado = c2(suma(partidas, p => p.proy) + suelto);
    const avance = pres ? suma(partidas, p => p.pres * p.av) / pres : partidas.length ? suma(partidas, p => p.av) / partidas.length : 0;
    const fs = o.facturas.map(f => ({ ...f, ...factura(f, hoy) }));
    const facturado = c2(suma(fs, f => f.m)), cobrado = c2(suma(fs, f => f.pagado)), debe = c2(suma(fs, f => f.debe)), vencido = c2(suma(fs.filter(f => f.tarde), f => f.debe)), retenido = c2(suma(fs, f => f.retenido));
    const ganancia = c2(contrato - proyectado), margen = contrato ? ganancia / contrato * 100 : 0;
    return { contrato, pendiente, partidas, suelto, pres, gastado, proyectado, avance, facturas: fs, facturado, cobrado, debe, vencido, retenido, ganancia, margen,
      caja: c2(cobrado - gastado), porFacturar: Math.max(0, c2(contrato * avance / 100 - facturado)), nPend: o.cambios.filter(c => c.est === 'pend' || c.est === 'sinp').length,
      salud: ganancia < 0 ? 'mal' : vencido || partidas.some(p => p.exceso > p.pres * .05 && p.exceso > 50) || pend.length ? 'ojo' : 'bien' };
  }

  // Ganancia como parte del precio (no del costo): 20 % de $1,000 de costo da $1,250, no $1,200.
  function cotizacion(q) {
    const mat = c2(suma(q.lineas, l => l.cant * l.mat)), mo = c2(suma(q.lineas, l => l.cant * l.mo)), costo = c2(mat + mo), ind = c2(costo * (q.ind || 0) / 100);
    const g = Math.min(90, Math.max(0, q.gan || 0)), precio = c2((costo + ind) / (1 - g / 100)), ganancia = c2(precio - costo - ind), k = costo ? precio / costo : 1, imp = c2(precio * (q.imp || 0) / 100);
    return { mat, mo, costo, ind, precio, ganancia, k, imp, total: c2(precio + imp), sinCosto: q.lineas.filter(l => !(l.mat + l.mo)).length };
  }
  // Reparte el precio entre las líneas sin que la suma se descuadre por centavos.
  function lineasPrecio(q) { const t = cotizacion(q); let r = t.precio; return q.lineas.map((l, i) => { const p = i === q.lineas.length - 1 ? c2(r) : c2(l.cant * (l.mat + l.mo) * t.k); r -= p; return { ...l, precio: p }; }); }

  function avisos(obras, cots, emp, hoy) {
    const a = [];
    for (const o of obras) {
      const r = obra(o, hoy);
      for (const f of r.facturas) if (f.tarde) a.push({ t: 'cobro', peso: 1e6 + f.debe, obra: o.id, id: f.id, m: f.debe, dias: f.tarde, num: f.num });
      if (o.est !== 'activa') continue;
      for (const c of o.cambios) if (c.est === 'pend') a.push({ t: 'cambio', peso: 8e5 + c.m, obra: o.id, id: c.id, m: c.m, d: c.d, dias: dias(c.f, hoy) });
      for (const c of o.cambios) if (c.est === 'sinp') a.push({ t: 'precio', peso: 9e5, obra: o.id, id: c.id, d: c.d });
      if (r.ganancia < 0) a.push({ t: 'perdida', peso: 2e6 - r.ganancia, obra: o.id, m: -r.ganancia });
      for (const p of r.partidas) if (p.exceso > p.pres * .05 && p.exceso > 50) a.push({ t: 'exceso', peso: 6e5 + p.exceso, obra: o.id, id: p.id, m: p.exceso, n: p.n });
      if (r.porFacturar > r.contrato * .1) a.push({ t: 'facturar', peso: 5e5 + r.porFacturar, obra: o.id, m: r.porFacturar });
      if (o.fin && o.fin < hoy && r.avance < 100) a.push({ t: 'atraso', peso: 4e5, obra: o.id, dias: dias(o.fin, hoy) });
    }
    for (const p of emp.papeles) { const d = p.vence ? dias(hoy, p.vence) : 999; if (d <= 30) a.push({ t: 'papel', peso: d < 0 ? 15e5 : 7e5 - d * 1e3, id: p.id, n: p.n, dias: d }); }
    for (const q of cots) if (q.est === 'enviada' && dias(q.f, hoy) >= 5) a.push({ t: 'seguir', peso: 3e5, id: q.id, n: q.n, dias: dias(q.f, hoy), m: cotizacion(q).total });
    return a.sort((x, y) => y.peso - x.peso);
  }
  return { c2, suma, iso, fecha, mas, dias, factura, costoHoras, obra, cotizacion, lineasPrecio, avisos };
})();
