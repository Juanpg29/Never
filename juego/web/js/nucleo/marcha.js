// Marcha procedural. El pie de apoyo retrocede respecto al cuerpo justo a la velocidad del cuerpo,
// así que en el mundo queda quieto: no patina, tampoco cuando la marcha es asimétrica.
const mezcla = (a, b, k) => a + (b - a) * k;
const lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// Duración del ciclo (s) por velocidad (m/s): caminar, trotar y correr
const CICLO = [[0, 1.4], [0.6, 1.36], [1.13, 1.23], [1.6, 0.93], [2, 0.82], [2.4, 0.74], [3.5, 0.68], [5, 0.62]];
const interpola = (T, v) => { let i = 1; while (i < T.length - 1 && T[i][0] < v) i++; const [a, b] = [T[i - 1], T[i]]; return mezcla(a[1], b[1], lim((v - a[0]) / (b[0] - a[0]))); };

export function parametrosMarcha(cap, velocidad, agachado = 0) {
  const correr = lim((velocidad - 1.75) / 2);
  const ciclo = velocidad < 0.05 ? 1 : interpola(CICLO, velocidad) * (1 - 0.22 * agachado) * (1 + 0.15 * Math.max(cap.cojeraI, cap.cojeraD));
  const apoyo = mezcla(0.635, 0.36, correr);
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
    rebote: 0.03 * correr + 0.025 * Math.max(cap.cojeraI, cap.cojeraD),
    inclinacion: 0.05 + 0.16 * correr + 0.28 * cap.encorvado + 0.25 * agachado,
    zancada: velocidad * ciclo,
  };
}

// Curvas de una marcha humana medida en laboratorio, muestreadas en apoyo y en vuelo.
// Derivadas del modelo OpenSim gait2392, sujeto 01 (Delp, Loan, Hoy, Zajac, Topp, Rosen, Thelen, Anderson y Seth; CC BY 3.0).
const GIRO_APOYO = [-0.4, -0.257, -0.136, -0.064, -0.034, -0.026, -0.021, -0.015, -0.009, 0.001, 0.012, 0.025, 0.04, 0.058, 0.082, 0.121, 0.189, 0.297, 0.475, 0.745, 1.01]; // rad, + talón arriba
const GIRO_VUELO = [1.01, 1.101, 1.108, 1.065, 1.002, 0.925, 0.841, 0.746, 0.643, 0.531, 0.401, 0.267, 0.129, -0.006, -0.142, -0.267, -0.376, -0.449, -0.474, -0.46, -0.405];
const AVANCE_VUELO = [0.0, 0.034, 0.07, 0.112, 0.158, 0.207, 0.263, 0.323, 0.387, 0.456, 0.533, 0.613, 0.695, 0.775, 0.85, 0.916, 0.969, 1.001, 1.015, 1.014, 1.0];
const ALTO_VUELO = [0.0, 0.0197, 0.0368, 0.0491, 0.0568, 0.0593, 0.0548, 0.0458, 0.0338, 0.0197, 0.004, -0.0103, -0.022, -0.0284, -0.0283, -0.0241, -0.0165, -0.0082, -0.003, -0.0003, 0.0];
const PELVIS = [-0.0138, -0.0154, -0.0151, -0.013, -0.0104, -0.0073, -0.0032, 0.0021, 0.0077, 0.0125, 0.0157, 0.0175, 0.0177, 0.0162, 0.0136, 0.0095, 0.004, -0.0021, -0.0082, -0.0127, -0.0154]; // m, medio ciclo
const leer = (T, u) => { const x = lim(u) * (T.length - 1), i = Math.min(T.length - 2, Math.floor(x)); return T[i] + (T[i + 1] - T[i]) * (x - i); };
export const PUNTA = 0.16, TALON = 0.06, TOBILLO = 0.09;
export const pelvis = (fase) => leer(PELVIS, (fase * 2) % 1);
// Tobillo cuando el pie gira sobre la punta (giro > 0) o sobre el talón (giro < 0) sin que ese punto se mueva
export function pivote(g) { const a = Math.abs(g), s = Math.sin(a), c = Math.cos(a), r = g > 0 ? PUNTA : TALON; return [(g > 0 ? 1 : -1) * (r * (1 - c) + TOBILLO * s), r * s + TOBILLO * (c - 1)]; }

// fase 0..1 del ciclo de ese pie. adelante: punto de apoyo respecto a la cadera; dx, y: tobillo respecto a ese punto y al suelo; giro: + alza el talón, - alza la punta.
export function pie(fase, apoyo, alza, velocidad, ciclo, correr = 0) {
  const f = fase - Math.floor(fase), paso = velocidad * ciclo, amp = Math.min(1, paso / 1.32) * (1 - 0.25 * correr), atras = 0.04 * amp;
  const apoya = (q) => { const giro = leer(GIRO_APOYO, q) * amp, [dx, y] = pivote(giro), adelante = paso * apoyo * (0.45 - q) - atras; return { adelante, dx, y, alto: 0, apoyado: true, giro }; };
  if (f < apoyo) return apoya(f / apoyo);
  const s = (f - apoyo) / (1 - apoyo), a = apoya(1), b = apoya(0), k = alza / 0.09, alto = leer(ALTO_VUELO, s) * Math.min(1, k) * Math.max(0.6, amp) + 0.13 * correr * Math.min(1, k) * Math.sin(Math.PI * Math.sqrt(s));
  const dx = mezcla(a.dx, b.dx, s), x = mezcla(a.adelante + a.dx, b.adelante + b.dx, leer(AVANCE_VUELO, s)); return { adelante: x - dx, dx, y: mezcla(a.y, b.y, s) + alto, alto, apoyado: false, giro: leer(GIRO_VUELO, s) * amp };
}
