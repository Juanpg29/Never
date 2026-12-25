// Marcha procedural. El pie de apoyo retrocede respecto al cuerpo justo a la velocidad del cuerpo,
// así que en el mundo queda quieto: no patina, tampoco cuando la marcha es asimétrica.
const lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export function parametrosMarcha(cap, velocidad, agachado = 0) {
  const correr = lim((velocidad - 2.4) / 2);
  const ciclo = velocidad < 0.05 ? 1 : lim(1.12 - 0.17 * velocidad, 0.52, 1.12) * (1 + 0.15 * Math.max(cap.cojeraI, cap.cojeraD));
  const apoyo = 0.62 - 0.3 * correr;
  // La pierna lesionada carga menos tiempo y la sana compensa
  const dif = cap.cojeraD - cap.cojeraI;
  const apoyoI = lim(apoyo + 0.14 * dif - 0.05 * cap.cojeraI, 0.3, 0.8);
  const apoyoD = lim(apoyo - 0.14 * dif - 0.05 * cap.cojeraD, 0.3, 0.8);
  return {
    ciclo, correr, apoyoI, apoyoD,
    desfase: 0.5 + 0.08 * dif,
    alzaI: (0.09 + 0.13 * correr) * (1 - 0.65 * cap.cojeraI),
    alzaD: (0.09 + 0.13 * correr) * (1 - 0.65 * cap.cojeraD),
    caida: 0.055 * dif,               // inclinación de la pelvis al cargar el lado lesionado
    vaiven: 0.018 + 0.035 * Math.max(cap.cojeraI, cap.cojeraD),
    rebote: 0.018 + 0.03 * correr + 0.025 * Math.max(cap.cojeraI, cap.cojeraD),
    inclinacion: 0.05 + 0.16 * correr + 0.28 * cap.encorvado + 0.25 * agachado,
    zancada: velocidad * ciclo,
  };
}

// fase 0..1 del ciclo de ese pie. adelante: metros respecto a la cadera; alto: metros sobre el suelo.
export function pie(fase, apoyo, alza, velocidad, ciclo) {
  const f = fase - Math.floor(fase), largo = velocidad * ciclo * apoyo;
  if (f < apoyo) return { adelante: largo / 2 - velocidad * ciclo * f, alto: 0, apoyado: true, giro: 0.85 * lim((f / apoyo - 0.5) / 0.5) ** 1.5 };
  const s = (f - apoyo) / (1 - apoyo), e = s * s * (3 - 2 * s);
  return { adelante: -largo / 2 + largo * e, alto: alza * Math.sin(Math.PI * s), apoyado: false, giro: 0.85 * (1 - s) * (1 - s) - 0.18 * Math.sin(Math.PI * s) * s };
}
