// Partida de la campaña, separada del catálogo y de los desafíos.
export const AJUSTES = { nivel: 1, precision: false, sinTiempo: false, dosPulsos: false, quieta: false, vibra: true, sens: 1 };
const LLAVE = 'david-campana-v1';
export function crearProgreso(tienda = localStorage) {
  let d; try { d = JSON.parse(tienda.getItem(LLAVE)) ?? {}; } catch { d = {}; }
  const ent = (v, a, b) => (Number.isInteger(v) ? Math.max(a, Math.min(b, v)) : a);
  const g = { hechas: ent(d.hechas, 0, 50), paso: ent(d.paso, 0, 999), ajustes: { ...AJUSTES, ...d.ajustes } }; const guarda = () => { try { tienda.setItem(LLAVE, JSON.stringify(g)); } catch { /* sin almacenamiento se juega igual */ } };
  return { get hechas() { return g.hechas; }, get paso() { return g.paso; }, ajustes: g.ajustes, guarda, get actual() { return Math.min(50, g.hechas + 1); }, get terminada() { return g.hechas === 50; }, abierta: (n) => Number.isInteger(n) && n >= 1 && n <= 50 && n <= g.hechas + 1, hecha: (n) => n <= g.hechas,
    /** Solo la misión en curso mueve el punto de control: repetir otra no toca el avance. */
    punto(n, paso) { if (n === g.hechas + 1) { g.paso = paso; guarda(); } }, completa(n) { if (n <= 50 && n === g.hechas + 1) { g.hechas = n; g.paso = 0; guarda(); return true; } return false; } };
}
