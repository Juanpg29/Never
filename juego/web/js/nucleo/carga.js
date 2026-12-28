// Peso virtual de lo que se lleva encima. Valores de juego, en kilos aproximados.
// El equipo de partida da 1: ni ventaja ni castigo por llevar lo normal.
const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ARMA = { pl7: 3.6, e4: 3.9, s2: 0.9, r6: 1.2 }, TIRO = { pl7: 0.012, e4: 0.045, s2: 0.012, r6: 0.019 }, FIJO = 9, NORMAL = 15;
export const kilos = ({ armas = [], botiquines = 0, humos = 0, traslada = false } = {}) => FIJO + armas.reduce((s, a) => s + (ARMA[a.id] || 0) + (TIRO[a.id] || 0) * (a.tiros || 0), 0) + botiquines * 0.35 + humos * 0.5 + (traslada ? 38 : 0);
// peso 0..1: cuánto se nota sobre lo normal. cansa: multiplicador de la fatiga. encorva: rad. cadencia: pasos más cortos.
export function efecto(kg) { const p = lim((kg - NORMAL) / 40); return { peso: p, cansa: lim(1 + (kg - NORMAL) * 0.02, 0.92, 1.7), encorva: 0.2 * p, cadencia: 1 + 0.08 * p, hunde: 0.045 * p }; }
