// Capas dinámicas sobre piel y ropa: sudor, agua, barro, polvo y rubor. Cambian con lo que el personaje hace y pisa. Sin dependencias.
const lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), hacia = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const nuevas = () => ({ sudor: 0, agua: 0, barro: 0, barroAlto: 0.12, polvo: 0.06, rubor: 0.15, marca: 0, aliento: 0, calor: 0.35 });
// Temperatura simulada: 0 frío, 1 calor. Depende de la hora, la lluvia, el viento y el esfuerzo
export const temperatura = ({ lluvia = 0, noche = 0, viento = 0.3, dentro = false, esfuerzo = 0, mojado = 0 }) => lim(0.62 - 0.22 * noche - 0.2 * lluvia * (dentro ? 0.4 : 1) - 0.12 * viento * (dentro ? 0 : 1) - 0.14 * mojado + 0.4 * esfuerzo);
// e: { lluvia, noche, viento, dentro, suelo: 'arena'|'tierra'|'agua'|..., hondo (m), v (m/s), agachado, tumbado, fatiga, corriendo, dano 0..1 }
export function paso(c, e, dt) {
  const esfuerzo = Math.max(e.fatiga || 0, e.corriendo ? 0.55 : 0), llueve = e.dentro ? 0 : e.lluvia || 0; c.calor = hacia(c.calor, temperatura({ ...e, esfuerzo, mojado: c.agua }), 0.25, dt);
  // Sudar tarda; secarse tarda más
  const s = lim((c.calor - 0.62) * 2.4) * (1 - 0.5 * c.agua) + 0.55 * lim((esfuerzo - 0.45) * 1.8); c.sudor = hacia(c.sudor, lim(s), s > c.sudor ? 0.1 : 0.022, dt);
  const cala = lim((e.hondo || 0) / 0.9); c.agua = Math.max(cala, llueve > c.agua ? hacia(c.agua, llueve, 0.12, dt) : hacia(c.agua, llueve, 0.014 + 0.02 * (e.viento || 0), dt));
  const blando = e.suelo === 'tierra' || e.suelo === 'arena', humedo = blando && (llueve > 0.25 || c.agua > 0.5); let alto = 0; if (humedo) { alto = e.tumbado ? 1.6 : e.agachado ? 0.55 : 0.16 + 0.05 * (e.v || 0); const k = e.tumbado ? 0.5 : (e.agachado ? 0.1 : 0.03) * lim(0.2 + (e.v || 0) / 2.5); c.barro = Math.min(1, c.barro + k * dt); if (c.barro > 0.02) c.barroAlto = Math.max(c.barroAlto, Math.min(alto, c.barroAlto + (e.tumbado ? 1.4 : 0.05) * dt)); }
  // El agua lava: despacio la lluvia, deprisa el mar
  c.barro = Math.max(0, c.barro - (0.0035 * llueve * (humedo ? 0 : 1) + 0.35 * cala) * dt); if (c.barro < 0.01) c.barroAlto = 0.12;
  if (blando && !humedo) c.polvo = Math.min(1, c.polvo + (e.tumbado ? 0.25 : 0.006 * (e.v || 0) + (e.agachado ? 0.01 : 0)) * dt); c.polvo = Math.max(0, c.polvo - 0.09 * c.agua * dt);
  c.rubor = hacia(c.rubor, lim(0.12 + 0.75 * esfuerzo + 0.25 * lim((0.3 - c.calor) * 3)), 0.12, dt); c.marca = hacia(c.marca, lim(e.dano || 0), 1.2, dt); c.aliento = lim((0.42 - c.calor) * 3); return c;
}
