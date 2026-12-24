// Empresa inventada para probar la aplicación. Las fechas se calculan desde hoy.
function EJEMPLO() {
  const h = Calc.iso(), d = n => Calc.mas(h, n); let n = 0; const id = () => 'ej' + (++n);
  const par = (nom, pres, av) => ({ id: id(), n: nom, pres, av }), gente = [['Luis Ortega', 'Maestro de obra', 24], ['Kevin Rosado', 'Albañil', 18], ['Ana Vélez', 'Electricista', 26], ['Joel Báez', 'Ayudante', 13]].map(([a, b, t]) => ({ id: id(), n: a, of: b, tar: t }));
  const horas = (p, g, hs, dd) => ({ id: id(), f: d(dd), p: g.id, pn: g.n, h: hs, tar: g.tar, carga: 14, par: p.id });
  const gasto = (p, prov, de, m, dd) => ({ id: id(), f: d(dd), prov, d: de, m, par: p.id });
  const b = [par('Demolición', 1400, 100), par('Plomería', 2600, 100), par('Losetas y pisos', 4200, 60), par('Electricidad', 1500, 80), par('Terminaciones', 2100, 10)];
  const c = [par('Zapata y columnas', 9800, 100), par('Paredes de bloque', 8600, 70), par('Techo en hormigón', 14500, 0), par('Puertas y ventanas', 6200, 0), par('Empañetado', 5400, 0)];
  const t = [par('Limpieza a presión', 700, 100), par('Reparar grietas', 900, 100), par('Membrana', 3900, 100)];
  const base = { ret: 0, cambios: [], facturas: [], gastos: [], horas: [], diario: [], est: 'activa', mod: 1 };
  const obras = [
    { ...base, id: id(), n: 'Baños casa Rivera', cliente: 'Marta Rivera', tel: '787-555-0142', dir: 'Bayamón', contrato: 16800, ini: d(-32), fin: d(9), partidas: b,
      cambios: [{ id: id(), num: 1, f: d(-20), d: 'Mover la ducha a la pared del fondo', m: 950, dias: 2, est: 'ok', quien: 'Marta Rivera', ff: d(-19) }, { id: id(), num: 2, f: d(-4), d: 'Nicho en loseta y puerta de cristal', m: 1280, dias: 1, est: 'pend' }],
      facturas: [{ id: id(), num: 1, f: d(-32), vence: d(-30), d: 'Depósito 30 %', m: 5040, ret: 0, pagos: [{ f: d(-31), m: 5040 }] }, { id: id(), num: 2, f: d(-21), vence: d(-11), d: 'Plomería terminada', m: 4200, ret: 0, pagos: [] }],
      gastos: [gasto(b[0], 'Vertedero', 'Acarreo de escombros', 380, -30), gasto(b[1], 'Ferretería', 'Tubería y válvulas', 1120, -24), gasto(b[2], 'Tienda de losetas', 'Loseta 24×24 y pega', 2350, -12), gasto(b[3], 'Ferretería', 'Cable, cajas y luces', 540, -10)],
      horas: [horas(b[0], gente[3], 32, -30), horas(b[0], gente[0], 16, -29), horas(b[1], gente[0], 38, -23), horas(b[2], gente[1], 40, -9), horas(b[3], gente[2], 18, -8), horas(b[2], gente[1], 8, 0)],
      diario: [{ id: id(), f: d(-1), clima: 'Lluvia', gente: 3, d: 'Se instaló loseta en el baño principal. La clienta pidió el nicho; quedó pendiente que firme el cambio.', fotos: [] }, { id: id(), f: d(-2), clima: 'Sol', gente: 2, d: 'Llegó la loseta que faltaba. Dos cajas rotas: se pidió reemplazo al suplidor.', fotos: [] }] },
    { ...base, id: id(), n: 'Ampliación Los Prados', cliente: 'Héctor Colón', tel: '787-555-0178', dir: 'Caguas', contrato: 58500, ret: 10, ini: d(-40), fin: d(75), partidas: c,
      facturas: [{ id: id(), num: 1, f: d(-24), vence: d(6), d: 'Zapata y columnas', m: 12800, ret: 10, pagos: [{ f: d(-9), m: 6000 }] }],
      gastos: [gasto(c[0], 'Hormigonera', 'Hormigón 3,000 psi', 4900, -34), gasto(c[0], 'Ferretería', 'Varillas y alambre', 2150, -36), gasto(c[1], 'Bloquera', 'Bloques de 6 pulgadas', 2900, -15)],
      horas: [horas(c[0], gente[0], 60, -33), horas(c[0], gente[3], 72, -33), horas(c[1], gente[1], 76, -10), horas(c[1], gente[3], 60, -10), horas(c[1], gente[0], 8, 0), horas(c[1], gente[3], 8, 0)] },
    { ...base, id: id(), n: 'Techo Farmacia Central', cliente: 'Farmacia Central', tel: '787-555-0121', dir: 'Arecibo', contrato: 8200, ini: d(-26), fin: d(-3), partidas: t,
      facturas: [{ id: id(), num: 1, f: d(-25), vence: d(-25), d: 'Depósito 50 %', m: 4100, ret: 0, pagos: [{ f: d(-25), m: 4100 }] }, { id: id(), num: 2, f: d(-3), vence: d(12), d: 'Trabajo terminado', m: 4100, ret: 0, pagos: [] }],
      gastos: [gasto(t[1], 'Ferretería', 'Sellador de grietas', 310, -20), gasto(t[2], 'Suplidor de techos', 'Membrana y primer', 2050, -18)],
      horas: [horas(t[0], gente[3], 20, -24), horas(t[1], gente[1], 24, -20), horas(t[2], gente[0], 40, -12)] },
  ];
  const l = (nom, cant, u, mat, mo) => ({ id: id(), n: nom, cant, u, mat, mo });
  const cots = [{ id: id(), n: 'Terraza con techo', cliente: 'Iris Medina', tel: '787-555-0166', f: d(-7), est: 'enviada', ind: 10, gan: 20, imp: 0, notas: 'Incluye limpieza final. No incluye permisos.', mod: 1,
    lineas: [l('Losa de piso', 240, 'pie²', 4.2, 3.1), l('Columnas', 4, 'unidad', 145, 180), l('Techo en aluminio', 240, 'pie²', 9.5, 4.5), l('Pintura', 1, 'global', 260, 420)] }];
  const emp = { id: 'empresa', n: 'Constructora Boricua', tel: '787-555-0100', email: '', reg: '', carga: 14, gente, papeles: [['Seguro de responsabilidad pública', d(12)], ['Póliza del Fondo del Seguro del Estado', d(96)], ['Registro de contratista en DACO', d(-5)], ['Fianza', d(160)]].map(([a, v]) => ({ id: id(), n: a, vence: v })), mod: 1 };
  return { obras, cots, emp };
}
