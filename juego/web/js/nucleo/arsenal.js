// Equipo ficticio: reglas de juego equilibradas y aspecto. Nada aquí describe un objeto real.
// La personalización vive aparte (ASPECTO) y ninguna regla la lee: no da ventajas.
export const ARMAS = {
  pl7: { nombre: 'PL-7', clase: 'Carabina', ranura: 0, manos: 2, dano: 25, cadencia: 0.105, automatica: true, capacidad: 30, reserva: 90, recarga: 2.1, por: 'cargador', apuntada: 0.0025, cadera: 0.017, abre: 0.16, retroceso: 1, bolas: 1, caida: null, equipar: 0.75, mira: 0.124, ruido: 48 },
  e4: { nombre: 'E-4', clase: 'Escopeta', ranura: 0, manos: 2, dano: 11, cadencia: 0.86, automatica: false, capacidad: 6, reserva: 24, recarga: 0.58, por: 'cartucho', apuntada: 0.034, cadera: 0.045, abre: 0.3, retroceso: 3.4, bolas: 8, caida: [7, 22, 0.25], equipar: 0.85, mira: 0.0735, ruido: 60 },
  s2: { nombre: 'S-2 Brizna', clase: 'Pistola', ranura: 1, manos: 1, dano: 20, cadencia: 0.17, automatica: false, capacidad: 14, reserva: 42, recarga: 1.5, por: 'cargador', apuntada: 0.005, cadera: 0.02, abre: 0.26, retroceso: 1.25, bolas: 1, caida: [18, 45, 0.6], equipar: 0.45, mira: 0.0515, ruido: 40 },
  r6: { nombre: 'R-6 Faro', clase: 'Revólver', ranura: 1, manos: 1, dano: 46, cadencia: 0.46, automatica: false, capacidad: 6, reserva: 24, recarga: 2.6, por: 'tambor', apuntada: 0.004, cadera: 0.024, abre: 0.5, retroceso: 2.8, bolas: 1, caida: [25, 60, 0.7], equipar: 0.55, mira: 0.0645, ruido: 55 },
};
export const PRINCIPALES = ['pl7', 'e4'], SECUNDARIAS = ['s2', 'r6'];
const lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
// Fuerza de cada impacto según la distancia
export const alcance = (a, d) => (!a.caida ? 1 : 1 + (a.caida[2] - 1) * lim((d - a.caida[0]) / (a.caida[1] - a.caida[0])));
// Lo que el cuerpo permite hacer con cada equipo. Una mano incapacitada pesa más en el equipo de dos manos
export function manejo(a, c) {
  const una = c.manosUtiles === 1, larga = a.manos === 2 && una;
  return {
    puede: c.manosUtiles > 0, una,
    cadencia: a.cadencia * (larga && a.por === 'cartucho' ? 2.2 : 1), recarga: (a.recarga / c.manejo) * (larga ? 1.35 : una ? 1.15 : 1), cambio: a.equipar / (0.4 + 0.6 * c.manejo),
    dispersion: 0.03 * c.temblor + (larga ? 0.015 : una ? 0.004 : 0), retroceso: a.retroceso * (1 + 1.3 * Math.max(c.brazoI, c.brazoD) + (larga ? 0.8 : una ? 0.25 : 0)), apuntar: 0.5 + 0.5 * c.manejo,
    aviso: larga ? 'Con una mano, el equipo secundario responde mejor' : '',
  };
}

// ---------- aspecto: solo cosmético
export const COLORES = { carbon: [0x24262a, 'Carbón'], oliva: [0x4d5140, 'Oliva'], arena: [0xa08c68, 'Arena'], niebla: [0x7c8486, 'Niebla'], marea: [0x1f5a60, 'Marea'], oxido: [0x7a3a22, 'Óxido'], hueso: [0xd2c8b2, 'Hueso'], noche: [0x1b2436, 'Noche'], musgo: [0x33402a, 'Musgo'], ciruela: [0x4a2a3a, 'Ciruela'] };
export const METALES = { pavonado: [0x1b1d21, 0.36, 'Pavonado'], acero: [0x9a9c9e, 0.3, 'Acero cepillado'], titanio: [0x7d766c, 0.42, 'Titanio'], bronce: [0x8a6238, 0.34, 'Bronce'], cobalto: [0x243a66, 0.26, 'Cobalto anodizado'], laton: [0xb08d46, 0.28, 'Latón'] };
export const ACABADOS = { mate: [0.74, 0, 'Mate'], satinado: [0.46, 0, 'Satinado'], ceramico: [0.3, 0.25, 'Cerámico'], metalizado: [0.36, 0.85, 'Metalizado'] };
export const PATRONES = { liso: [0, 'Liso'], manchas: [1, 'Manchas'], franjas: [2, 'Franjas'], hexagonos: [3, 'Hexágonos'], relieve: [4, 'Curvas de nivel'], degradado: [5, 'Degradado'] };
export const ACENTOS = { senal: [0xff5a36, 'Señal'], mar: [0x1fa39a, 'Mar'], hueso: [0xe9e2d0, 'Hueso'], ambar: [0xe0a030, 'Ámbar'], lila: [0x8a6ad0, 'Lila'], negro: [0x16181a, 'Negro'] };
export const MIRAS = { pl7: ['ventana', 'tubo'], e4: ['ninguna', 'ventana', 'tubo'], s2: ['ninguna'], r6: ['ninguna'] };
export const NOMBRE_MIRA = { ninguna: 'Punto de mira', ventana: 'Ventana', tubo: 'Tubo' };
export const BASE = { color: 'oliva', color2: 'carbon', metal: 'pavonado', acabado: 'mate', patron: 'liso', acento: 'mar', mira: 'ventana', linterna: true, empunadura: false, grabado: '', desgaste: 0.3, suciedad: 0.2 };
const PROPIO = { pl7: {}, e4: { color: 'carbon', acento: 'senal', mira: 'ninguna' }, s2: { color: 'carbon', metal: 'titanio', mira: 'ninguna', linterna: false }, r6: { color: 'oxido', metal: 'acero', acento: 'ambar', mira: 'ninguna', linterna: false } };
const T = { color: COLORES, color2: COLORES, metal: METALES, acabado: ACABADOS, patron: PATRONES, acento: ACENTOS };
// Devuelve siempre un aspecto válido, aunque lo guardado esté dañado o sea de otra versión
export function aspecto(id, g = {}) {
  const o = { ...BASE, ...PROPIO[id] }; for (const k in T) if (Object.hasOwn(T[k], g?.[k] ?? '')) o[k] = g[k]; if (MIRAS[id].includes(g?.mira)) o.mira = g.mira; if (!MIRAS[id].includes(o.mira)) o.mira = MIRAS[id][0];
  for (const k of ['desgaste', 'suciedad']) if (Number.isFinite(g?.[k])) o[k] = lim(g[k]); for (const k of ['linterna', 'empunadura']) if (typeof g?.[k] === 'boolean') o[k] = g[k]; if (ARMAS[id].ranura || id === 'e4') o.empunadura = false; if (ARMAS[id].ranura) o.linterna = false;
  o.grabado = String(g?.grabado ?? '').toUpperCase().replace(/[^A-ZÁÉÍÓÚÑ0-9 .\-]/g, '').slice(0, 14); return o;
}
// El uso envejece el acabado; es visual y tiene tope
export const envejecer = (disparos) => Math.min(0.45, disparos / 4000);
export const equipoValido = (g) => ({ principal: PRINCIPALES.includes(g?.principal) ? g.principal : 'pl7', secundaria: SECUNDARIAS.includes(g?.secundaria) ? g.secundaria : 's2' });
