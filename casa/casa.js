// Cada casa se registra en CASAS con su plano, superficies, piezas fijas y distribuciones.
// `dims.casa` dice de qué casa es un diseño; sin ese dato es la primera.
const CASAS = {}, casaDe = d => CASAS[d && d.casa] || CASAS.primera, plano = d => casaDe(d).plano(d);

// Plano de la primera planta. Medidas en metros, sacadas por fotogrametría del video.
// x: 0 = pared de la escalera, W = pared del patio.  z: 0 = pared del TV, L = fondo de la cocina.
const BASE = { W: 4.6, L: 8.65, H: 2.44 };

function planoPrimera(d = BASE) {
  const X = v => v * d.W / BASE.W, Z = v => v * d.L / BASE.L, H = d.H, Y = v => v * d.H / BASE.H;
  const h = (a, b, y0, y1, k) => ({ a, b, y0: Y(y0), y1: Y(y1), k });
  const paredes = [
    { id: 'N', eje: 'x', p: -.07, a: -.14, b: d.W + .14, t: .14, mas: 'tv', out: [0, -1], hu: [h(X(.3), X(.9), .75, 2.2, 'persiana'), { ...h(X(3.62), X(4.54), 0, 2.05, 'puerta'), g: ['b', 1] }] },
    { id: 'O', eje: 'z', p: -.07, a: 0, b: Z(6.4), t: .14, mas: 'sala', out: [-1, 0], hu: [] },
    { id: 'O2', eje: 'z', p: -.07, a: Z(6.4), b: d.L, t: .14, mas: 'bano', out: [-1, 0], hu: [] },
    { id: 'E', eje: 'z', p: d.W + .07, a: 0, b: Z(6.3), t: .14, menos: 'sala', out: [1, 0], hu: [h(Z(1.1), Z(2.1), 1.05, 2.1, 'persiana'), h(Z(2.6), Z(4.3), 0, 2.15, 'corrediza')] },
    { id: 'E2', eje: 'z', p: d.W + .07, a: Z(6.3), b: d.L, t: .14, menos: 'cocina', out: [1, 0], hu: [h(Z(7.1), Z(7.85), 1.1, 2.15, 'persiana')] },
    { id: 'S', eje: 'x', p: d.L + .07, a: -.14, b: X(1.7), t: .14, menos: 'bano', out: [0, 1], hu: [h(X(.35), X(1.35), 1.65, 2.25, 'persiana')] },
    { id: 'S2', eje: 'x', p: d.L + .07, a: X(1.7), b: d.W + .14, t: .14, menos: 'cocina', out: [0, 1], hu: [] },
    { id: 'PB', eje: 'x', p: Z(6.4), a: 0, b: X(1.75), t: .1, menos: 'sala', mas: 'bano', hu: [{ ...h(X(.18), X(.9), 0, 2.03, 'puertaVidrio'), g: ['a', 1] }] },
    { id: 'PC', eje: 'z', p: X(1.7), a: Z(6.35), b: d.L, t: .1, mas: 'cocina', menos: 'bano', hu: [] },
    { id: 'CL', eje: 'x', p: Z(5.15), a: 0, b: X(.97), t: .1, mas: 'sala', menos: 'sala', hu: [h(X(.12), X(.85), 0, 2.03, 'closet')] },
  ];
  const esc = { x: X(.97), z0: Z(1.8), z1: Z(5.1), muro: Z(3.6), n: 13, alto: H + .2 };
  const zonas = [
    { id: 'sala', n: 'Sala', x0: 0, z0: 0, x1: d.W, z1: Z(3.4), lx: X(2.35), lz: Z(1.5) },
    { id: 'comedor', n: 'Comedor', x0: X(.97), z0: Z(3.4), x1: d.W, z1: Z(6.3), lx: X(3.75), lz: Z(3.85) },
    { id: 'cocina', n: 'Cocina', x0: X(1.75), z0: Z(6.3), x1: d.W, z1: d.L, lx: X(3), lz: Z(7.42) },
    { id: 'bano', n: 'Baño', x0: 0, z0: Z(6.45), x1: X(1.65), z1: d.L, lx: X(.72), lz: Z(7.0) },
    { id: 'pasillo', n: 'Pasillo', x0: 0, z0: Z(5.2), x1: X(1.75), z1: Z(6.35), lx: X(.75), lz: Z(5.78) },
  ];
  // Puntos que siempre deben poder alcanzarse caminando.
  const metas = [
    { n: 'la escalera', x: X(.5), z: Z(1.45) }, { n: 'el patio', x: d.W - .35, z: Z(3.5) },
    { n: 'la cocina', x: X(2.95), z: Z(7.45) }, { n: 'el baño', x: X(.54), z: Z(6.0) },
  ];
  const libres = [
    { n: 'la puerta de entrada', x0: X(3.62), x1: X(4.54), z0: 0, z1: .9 },
    { n: 'la puerta del patio', x0: d.W - .5, x1: d.W, z0: Z(2.75), z1: Z(4.15) },
    { n: 'la escalera', x0: 0, x1: X(.97), z0: Z(1.15), z1: Z(1.8) },
    { n: 'la puerta del baño', x0: X(.18), x1: X(.9), z0: Z(5.7), z1: Z(6.35) },
  ];
  const { W, L } = d, cz = X(1.75), bx = X(1.65), bz = Z(6.4) + .05, ls = (sur, eje, p, n, a, b, y, h, pared) => ({ sur, eje, p, n, a, b, y, h, pared, tipo: sur === 'losaBano' ? 'retro' : 'loseta' });
  const vista = (v, l) => ({ todo: [[W / 2 + 6 * l, 9.6 * l, L / 2 - 7 * l], [W / 2 - .1, .2, L / 2 - .1]], sala: [[W / 2 + .9, 3.9 * l, Z(6.4)], [W / 2, .5, Z(1.5)]], comedor: [[W + 2.6, 3.6 * l, Z(2.4)], [X(2.3), .5, Z(4.7)]], cocina: [[X(3.2), 3.1 * l, Z(4)], [X(3), .8, Z(7.5)]], bano: [[-1.4 * l, 3.6 * l, Z(6.2)], [X(.8), .5, Z(7.6)]] })[v];
  const pie = v => { const c = { todo: [3.8, 5.75, Math.PI + .28], sala: [3.45, 3.75, Math.PI + .38], comedor: [3.9, 2.4, -.35], cocina: [3.3, 5.35, .12], bano: [.45, 6.75, .5] }[v]; return [X(c[0]), Z(c[1]), c[2]]; };
  return {
    d, X, Z, H, paredes, esc, zonas, metas, libres, entrada: { x: X(4.05), z: .5 }, vista, pie, huella: [[0, 0, W, L]], borde: .25,
    vistas: [['todo', 'Toda la planta'], ['sala', 'Sala'], ['comedor', 'Comedor'], ['cocina', 'Cocina'], ['bano', 'Baño']],
    pisos: [{ k: 'sala', r: [0, 0, W, Z(6.35)] }, { k: 'cocina', r: [X(1.7), Z(6.35), W, L] }, { k: 'bano', r: [0, Z(6.4), X(1.7), L], y: .002 }],
    losetas: [ls('salp', 'x', L - .005, -1, cz, W - .86, .9, .72, 'S2'), ls('salp', 'z', cz + .005, 1, Z(6.36), L, .9, .56, 'PC'), ls('losaBano', 'x', L - .005, -1, 0, bx, 0, 1.25, 'S'), ls('losaBano', 'z', .005, 1, bz, L, 0, 1.25, 'O2'), ls('losaBano', 'z', bx - .005, -1, bz, L, 0, 1.25, 'PC'), ls('losaBano', 'x', bz + .005, 1, X(.95), bx, 0, 1.25, 'PB')],
    focos: [[2.3, 1.6], [2.6, 4.6], [3, 7.3], [.8, 7.4]].map(([x, z]) => [X(x), Z(z)]),
    cotas: [[0, -.38, W, -.38], [-.42, 0, -.42, L, 1], [X(1.75), L + .5, W, L + .5], [0, L + .5, X(1.65), L + .5]],
    puestos: { Sala: [2.7, 1.5], Comedor: [3.4, 4.6], Cocina: [3.3, 5.6], 'Decoración': [3.2, 3.6], 'Luz y aire': [2.6, 3.6], 'Baño': [.8, 7.4], otro: [3, 3.6] },
  };
}

// Superficies que se pueden cambiar.
const SUPERFICIES = [
  ['tv', 'Pared del TV'], ['sala', 'Paredes de sala, comedor y pasillo'], ['cocina', 'Paredes de la cocina'], ['bano', 'Paredes del baño'], ['techo', 'Techo'],
  ['gab', 'Gabinetes'], ['marco', 'Marco de gabinetes'], ['tope', 'Tope de cocina'], ['salp', 'Losetas sobre el tope'], ['losaBano', 'Losetas del baño'],
  ['puerta', 'Puerta de entrada'], ['escalera', 'Escalera y pasamanos'], ['baranda', 'Barandas'],
];
const PISOS = { mosaico: 'Mosaico criollo', porcelana: 'Porcelanato', madera: 'Tablones', espiga: 'Espiga', cemento: 'Microcemento', terrazo: 'Terrazo', marmol: 'Mármol', barro: 'Barro', loseta: 'Loseta pequeña' };
const PISO_COLOR = { mosaico: '#d9cdb8', porcelana: '#e6e0d4', madera: '#b98e62', espiga: '#c39c6d', cemento: '#b7b3ab', terrazo: '#e8e4dc', marmol: '#f0eeea', barro: '#b5684a', loseta: '#f1f0ec' };

const SUR_BASE = {
  tv: '#8f9399', sala: '#d9d8d5', cocina: '#e0dfdc', bano: '#e3d2c8', techo: '#f3f2ef', gab: '#ece6d4', marco: '#3b2622', tope: '#eae6dd', salp: '#f4f3f0', losaBano: '#c98a22',
  puerta: '#cfac85', escalera: '#4a322d', baranda: '#d9bf9b', estiloLosaBano: 'retro', estiloBaranda: 'hierro',
  pisos: { sala: { m: 'mosaico', c: '#d9cdb8' }, cocina: { m: 'mosaico', c: '#d9cdb8' }, bano: { m: 'porcelana', c: '#efeeea' } },
};

// Cocina y baño tal como están; son piezas fijas (con candado) que también se pueden quitar.
const FIJOS = [
  ['nevera', 4.12, 8.29, 180, { c1: '#a9abad' }], ['torre', 3.43, 8.34, 180], ['estufa', 2.76, 8.32, 180], ['base', 2.06, 8.34, 180, { w: .62 }],
  ['alto', 4.12, 8.48, 180, { w: .76, h: .38, y: 1.8 }], ['alto', 2.76, 8.48, 180, { w: .76, h: .45, y: 1.73 }], ['alto', 2.07, 8.48, 180, { w: .62, h: .72, y: 1.46 }], ['campana', 2.76, 8.42, 180],
  ['fregadero', 2.06, 7.47, 90, { w: 1.12 }], ['alto', 1.92, 7.42, 90, { w: 1.76, h: .72, y: 1.46 }], ['peninsula', 2.68, 6.6, 180, { w: 1.85 }],
  ['inodoro', 1.32, 8.15, -90], ['lavamanos', 1.4, 7.25, -90], ['espejo', 1.63, 7.25, -90, { w: .95, h: .8, y: 1.25, c1: '#f2f2f0' }], ['ducha', .36, 8.24, 90, { w: .8, d: .72, h: .1 }],
  ['plafon', 2.6, 4.5, 0], ['plafon', 3, 7.3, 0],
];
const ACTUAL = [
  ['sofa3', 2.2, 2.78, 180, { w: 2.05, c1: '#5a5553' }], ['sofa2', 4.13, 1.78, -90, { w: 1.55, c1: '#5a5553' }], ['mesitaMetal', 4.28, 2.8, 0], 
  ['muebleTv', 2.05, .28, 0, { w: 1.3, c1: '#2a2020' }], ['tv', 2.05, .26, 0, { w: 1.3, h: .75, y: .56 }], ['florero', 3.15, .3, 0, { c1: '#8fb0a6' }], ['puff', .45, .5, 0, { c1: '#33292a' }],
  ['mesaCristal', 2.45, 4.6, 0], ['sillaTap', 1.75, 4.6, 90, { c1: '#a7a7a9' }], ['sillaTap', 2.45, 5.3, 180, { c1: '#a7a7a9' }], ['sillaTap', 2.45, 3.9, 0, { c1: '#a7a7a9' }], ['sillaTap', 3.15, 4.6, -90, { c1: '#8c1338' }],
  ['banqueta', 2.1, 6.08, 0, { c1: '#4a2c29' }], ['banqueta', 2.65, 6.08, 0, { c1: '#4a2c29' }], ['banqueta', 3.2, 6.08, 0, { c1: '#4a2c29' }],
  ['congelador', 4.27, 5.72, -90, { w: 1.05 }], ['lamparaPiso', 1.25, 3.72, 90, { c1: '#1f1f20', c2: '#f3f1ec' }],
  ['cortina', 4.55, 1.6, -90, { w: 1.2, h: 1.35, y: .95, c1: '#8c1338' }], ['cortina', 4.55, 3.45, -90, { w: 2.1, h: 2.3, y: .05, c1: '#7f868c' }],
  ['cuadro', 4.58, 2.36, -90, { w: .38, h: .5, y: 1.35 }], ['espejo', 4.58, 4.95, -90, { w: .6, h: .95, y: 1.05, c1: '#2c2523' }], ['reloj', 1.03, 4.35, 90, { y: 1.55 }], ['repisa', .13, 5.75, 90, { w: .8, y: 1.6 }],
];
const EN_L = [
  ['sofaL', 2.2, 2.5, 180, { w: 2.3 }], ['alfombra', 2.25, 1.75, 0, { w: 2.4, d: 1.7 }], ['mesaCentroR', 2.55, 1.57, 0, { w: .75, d: .75 }], ['lamparaPiso', 1.22, 3.42, 90, { w: .34, d: .34 }],
  ['muebleTv', 2.05, .24, 0, { w: 1.8 }], ['tv', 2.05, .2, 0, { w: 1.3, h: .75, y: .62 }], ['planta', .42, .5, 0],
  ['mesaRedonda', 2.43, 4.65, 0, { w: 1, d: 1 }], ['silla', 1.91, 4.65, 90], ['silla', 2.95, 4.65, -90], ['silla', 2.43, 4.13, 0], ['colgante', 2.43, 4.65, 0],
  ['banqueta', 2.75, 6.16, 0], ['banqueta', 3.2, 6.16, 0], ['aparador', 4.4, 4.98, -90, { w: 1.2, d: .36 }], ['espejo', 4.58, 4.98, -90, { w: .8, h: .8, y: 1.15 }], ['plantita', 4.4, 4.6, 0, { y: .8 }],
  ['cortina', 4.55, 1.6, -90, { w: 1.3 }], ['cortina', 4.55, 3.45, -90, { w: 2.1 }], ['cuadros3', 1.03, 4.5, 90, { w: 1.1, h: .45, y: 1.2 }],
];
const VISITAS = [
  ['sofa3', 2.05, 2.75, 180, { w: 2.1 }], ['butaca', 3.2, 1.6, -90], ['alfombra', 2.1, 1.7, 0, { w: 2.3, d: 1.6 }], ['mesaCentro', 1.95, 1.58, 0, { w: .9, d: .55 }], ['lamparaPiso', 1.2, 3.45, 90],
  ['muebleTv', 2.05, .24, 0, { w: 1.6 }], ['tv', 2.05, .2, 0, { w: 1.3, h: .75, y: .62 }], ['planta', .42, .5, 0],
  ['mesaRect', 2.4, 4.8, 90, { w: 1.4, d: .85 }], ['silla', 1.9, 4.45, 90], ['silla', 1.9, 5.12, 90], ['silla', 2.9, 4.45, -90], ['silla', 2.9, 5.12, -90], ['colgante', 2.4, 4.8, 0, { w: .5, d: .5 }],
  ['aparador', 4.4, 4.98, -90, { w: 1.2, d: .36 }], ['cuadro', 4.58, 4.98, -90, { w: .8, h: .6, y: 1.25 }],
  ['cortina', 4.55, 1.6, -90, { w: 1.3 }], ['cortina', 4.55, 3.45, -90, { w: 2.1 }], ['reloj', 1.03, 4.35, 90, { y: 1.55 }],
];
const DISTRIBUCIONES = { actual: ['Como la tienes hoy', ACTUAL], enL: ['Sofá en L', EN_L], visitas: ['Para recibir visitas', VISITAS] };

CASAS.primera = {
  n: 'Mi primera planta', lim: { W: [3.4, 7], L: [6.5, 13], H: [2.1, 3.6] }, base: BASE, plano: planoPrimera, sur: SUR_BASE, superficies: SUPERFICIES, fijos: FIJOS, dist: DISTRIBUCIONES, inicial: 'actual', hoy: 'actual', sigue: {},
  pisosN: [['sala', 'Piso de sala, comedor y pasillo'], ['cocina', 'Piso de la cocina'], ['bano', 'Piso del baño']], quieto: [],
  hoyTxt: 'Tu primera planta ordenada, sin los regueros. Vuelve a tu diseño para seguir cambiando cosas.', distTxt: 'Cambia sala y comedor. La cocina, el baño y los muebles que añadiste con foto se quedan.',
  medTxt: 'Salieron del video y pueden variar entre 5 y 10 %. Mide con cinta y corrígelas aquí: el plano y los muebles se ajustan.', medPie: 'Ancho: de la pared de la escalera a la del patio. Largo: de la pared del TV al fondo de la cocina.', medidas: [['W', 'Ancho'], ['L', 'Largo'], ['H', 'Techo']],
  guia: (p, cm) => `Modifica esta primera planta según el pedido. Coordenadas en cm: x de 0 (pared de la escalera) a ${cm(p.d.W)} (pared del patio); z de 0 (pared del TV y puerta de entrada) a ${cm(p.d.L)} (fondo de la cocina). x,z es el centro de la pieza. r en grados: 0 mira hacia z+, 180 mira hacia el TV (z=0), 90 mira hacia x+, -90 mira hacia x=0.
Zonas: sala z 0-${cm(p.Z(3.4))}; comedor z ${cm(p.Z(3.4))}-${cm(p.Z(6.2))}; cocina z>${cm(p.Z(6.3))}. Prohibido ocupar: escalera (x<${cm(p.esc.x + .1)}, z ${cm(p.Z(1.15))}-${cm(p.Z(5.2))}); puerta de entrada (x ${cm(p.X(3.62))}-${cm(p.X(4.54))}, z<90); puerta del patio (x>${cm(p.d.W - .5)}, z ${cm(p.Z(2.75))}-${cm(p.Z(4.15))}). Deja un paso de 90 cm por el lado del patio (x>${cm(p.X(3.6))}) desde la entrada hasta la cocina, 35-45 cm entre sofá y mesa de centro y 90 cm alrededor del comedor.`,
};

// Paletas por estilo: p = 60 / 30 / 10.
const ESTILOS = [
  { id: 'japandi', n: 'Japandi', t: 'Líneas limpias, madera clara y calma', p: ['#ebe5da', '#b99a74', '#4d5145'],
    s: { tv: '#cfc3b0', sala: '#ebe5da', cocina: '#ebe5da', bano: '#e6dfd3', gab: '#c9ab83', marco: '#c9ab83', tope: '#efece5', salp: '#e9e3d8', losaBano: '#d5cab8', puerta: '#a98660', escalera: '#8d6c4b', baranda: '#3a3833', b: 'madera' }, piso: ['madera', '#cdb08a'], m: { tapiz: '#d8cfbf', acento: '#5f6555', madera: '#b99a74', metal: '#2f2d2a', textil: '#d9cfbd', cortina: '#ede7dc' } },
  { id: 'nordico', n: 'Escandinavo', t: 'Blanco, luz y textiles acogedores', p: ['#f4f4f1', '#cdb38f', '#5d7d92'],
    s: { tv: '#dfe4e5', sala: '#f4f4f1', cocina: '#f4f4f1', bano: '#eef0ef', gab: '#fafaf8', marco: '#fafaf8', tope: '#d3b78f', salp: '#ffffff', losaBano: '#f5f6f5', puerta: '#5d7d92', escalera: '#d3b78f', baranda: '#fafaf8', b: 'madera' }, piso: ['madera', '#dcc6a3'], m: { tapiz: '#b9bfc2', acento: '#5d7d92', madera: '#d3b78f', metal: '#f2f2f0', textil: '#e9e8e3', cortina: '#fbfbf9' } },
  { id: 'calido', n: 'Moderno cálido', t: 'Tierra, ocre y curvas suaves', p: ['#eadfce', '#a4694a', '#c8923a'],
    s: { tv: '#b98466', sala: '#efe6d8', cocina: '#efe6d8', bano: '#e6d3c1', gab: '#8b6248', marco: '#8b6248', tope: '#f1ece3', salp: '#e8dac6', losaBano: '#b9714f', puerta: '#7a4e37', escalera: '#6d4732', baranda: '#2e2420', b: 'hierro' }, piso: ['porcelana', '#e2d5c1'], m: { tapiz: '#e9decb', acento: '#b0643f', madera: '#7f5a41', metal: '#a9834a', textil: '#d9b48f', cortina: '#e8d9c3' } },
  { id: 'costero', n: 'Costero caribeño', t: 'Aire de playa sin caer en lo temático', p: ['#f7f5ef', '#d9c29d', '#1f7a8c'],
    s: { tv: '#a9cdd0', sala: '#f7f5ef', cocina: '#f7f5ef', bano: '#e4f0ef', gab: '#f8f7f3', marco: '#f8f7f3', tope: '#efe9dc', salp: '#bfdcdc', losaBano: '#7fb8bd', puerta: '#1f7a8c', escalera: '#c9a87a', baranda: '#ffffff', b: 'madera' }, piso: ['porcelana', '#eee5d3'], m: { tapiz: '#f1ece1', acento: '#1f7a8c', madera: '#cbab7e', metal: '#d9d4c8', textil: '#cfe0df', cortina: '#fdfcf8' } },
  { id: 'medit', n: 'Mediterráneo', t: 'Cal, barro y azul profundo', p: ['#f8f3e8', '#b5684a', '#24548f'],
    s: { tv: '#f0e4cd', sala: '#f8f3e8', cocina: '#f8f3e8', bano: '#f5ecdc', gab: '#24548f', marco: '#24548f', tope: '#f4eee2', salp: '#f2e6cf', losaBano: '#2f66a6', puerta: '#24548f', escalera: '#8a5637', baranda: '#22242a', b: 'hierro' }, piso: ['barro', '#b8704f'], m: { tapiz: '#f3ead9', acento: '#24548f', madera: '#94603f', metal: '#26272b', textil: '#d99b6c', cortina: '#fbf6ea' } },
  { id: 'industrial', n: 'Industrial', t: 'Cemento, metal negro y cuero', p: ['#c9c7c2', '#54504c', '#a5562f'],
    s: { tv: '#6f6b67', sala: '#d3d1cc', cocina: '#cbc9c4', bano: '#c9c7c2', gab: '#38393b', marco: '#38393b', tope: '#8f6a48', salp: '#e9e8e5', losaBano: '#e4e3e0', puerta: '#2d2e30', escalera: '#252628', baranda: '#252628', b: 'hierro' }, piso: ['cemento', '#aaa69f'], m: { tapiz: '#8a5236', acento: '#3f4144', madera: '#7a5639', metal: '#222325', textil: '#8c8a86', cortina: '#8d8f92' } },
  { id: 'elegante', n: 'Contemporáneo elegante', t: 'Contraste, mármol y dorado', p: ['#efedea', '#2f3a40', '#b8924e'],
    s: { tv: '#2f3a40', sala: '#efedea', cocina: '#efedea', bano: '#e9e6e2', gab: '#2f3a40', marco: '#2f3a40', tope: '#f6f5f3', salp: '#f6f5f3', losaBano: '#f1efec', puerta: '#2f3a40', escalera: '#2b2f33', baranda: '#b8924e', b: 'cristal' }, piso: ['marmol', '#f0eeea'], m: { tapiz: '#d9d6d1', acento: '#2f5a50', madera: '#4a3a30', metal: '#b8924e', textil: '#e3e0da', cortina: '#c9c6c0' } },
  { id: 'boho', n: 'Bohemio tropical', t: 'Plantas, ratán y color', p: ['#f6efe2', '#c99b5f', '#3f7a55'],
    s: { tv: '#3f7a55', sala: '#f6efe2', cocina: '#f6efe2', bano: '#f0ddcf', gab: '#f3ead9', marco: '#c99b5f', tope: '#d1a973', salp: '#cfe0cf', losaBano: '#4f8d68', puerta: '#c2603f', escalera: '#a97a47', baranda: '#a97a47', b: 'madera' }, piso: ['mosaico', '#d9cdb8'], m: { tapiz: '#efe4cf', acento: '#c2603f', madera: '#c99b5f', metal: '#c99b5f', textil: '#d88f63', cortina: '#faf4e6' } },
];
