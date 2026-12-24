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
  const cerrado = (dd, preg, area, mat, res, costo, dias, obs) => ({ id: id(), obra: '', f: d(dd), preg, area, medidas: '', fotos: [], mat, res, costo, dias, cond: '', obs, fres: d(dd + 30), mod: 1 });
  const casos = [
    cerrado(-300, 'Filtración en techo de concreto alrededor de un desagüe', 'techo', 'Membrana líquida con malla', 'si', 1450, 3, 'Seco después de la temporada de lluvia'),
    cerrado(-210, 'Techo de concreto con filtración en una esquina', 'techo', 'Membrana líquida con malla', 'volvio', 980, 2, 'Se aplicó con el techo húmedo'),
    cerrado(-120, 'Filtración en techo plano junto a la cisterna', 'techo', 'Membrana líquida con malla', 'si', 1620, 4, ''),
    cerrado(-90, 'Pintura con burbujas en pared exterior', 'pintura', 'Sellador y pintura elastomérica', 'si', 700, 2, ''),
    { id: id(), obra: '', f: d(-16), preg: 'Mancha de humedad en el plafón de la sala después de llover', medidas: 'Mancha de 3 x 2 pies', fotos: [], area: 'techo', res: '', mod: 1, resp: {
      titulo: 'Posible filtración desde el techo', observado: ['Mancha amarillenta en el plafón, según tu descripción'], causas: [{ causa: 'Grieta o junta abierta en el techo sobre la mancha', probabilidad: 'media', porque: 'Aparece después de llover.', confirmar: 'Subir y revisar esa zona con el techo seco, luego probar con agua.', citas: ['E1'] }, { causa: 'Tubería con salidero', probabilidad: 'baja', porque: 'También puede manchar, pero no dependería de la lluvia.', confirmar: 'Cerrar el agua y mirar si el contador se mueve.', citas: [] }],
      falta: ['Fotos del techo sobre la mancha', 'Si crece solo cuando llueve'], primero: ['Desagües y juntas del techo', 'Contador de agua con todo cerrado'], alternativas: [{ nombre: 'Reparar la grieta y sellar la zona', pasos: ['Confirmar el punto de entrada', 'Limpiar y dejar secar', 'Reparar la grieta', 'Aplicar membrana con malla', 'Probar con agua'], ventaja: 'Atiende la entrada de agua.', desventaja: 'Falla si el techo está húmedo al aplicar.', materiales: ['Membrana líquida', 'Malla de refuerzo'], costo: { min: 980, max: 1620, base: 'historial' }, citas: ['E1'] }], recomendada: 1, porque: 'Dos de tus tres trabajos parecidos se resolvieron. El que volvió se aplicó húmedo.',
      herramientas: ['Escalera', 'Medidor de humedad', 'Rodillo'], errores: ['Pintar el plafón antes de corregir la entrada de agua'], riesgos: ['Caída desde el techo'], incertidumbre: { nivel: 'alta', porque: 'No hay fotos del techo.' }, profesional: { requerido: true, quien: 'Persona capacitada en protección contra caídas', porque: 'Hay que trabajar sobre el techo.' }, contradicciones: [], alertas: [], urgente: '', agentes: ['Director de construcción', 'Especialista en sellado de techos', 'Supervisor de calidad'], sinOpinion: [], refs: {} } }];
  Object.assign(casos[4].resp.refs, { E1: { tipo: 'caso', id: casos[0].id, t: casos[0].preg } });
  return { obras, cots, casos, sab: [], emp };
}
