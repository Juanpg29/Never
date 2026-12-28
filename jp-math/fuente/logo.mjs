// Logo original: las letras JP bajo un radical. Todo son trazos; no depende de ninguna fuente.
export const AZUL = '#0A2342', ACENTO = '#FF6B57';
const RAIZ = 'M4 52L13 48L27 82L45 12H128';
const JP = 'M74 30V67a12 12 0 0 1-24 0M95 79V30h13a14.5 14.5 0 0 1 0 29H95';
const MATH = 'M150 79V30L172 63L194 30V79M239 47V79M239 63a16 16 0 1 1-32 0a16 16 0 1 1 32 0M262 33V67a12 12 0 0 0 12 12M252 48H274M291 28V79M291 63a14 14 0 0 1 28 0V79';
const g = (d, c, w) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

export const horizontal = (letra = AZUL, extra = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 328 92" role="img" aria-label="JP Math"${extra}>${g(RAIZ, ACENTO, 8)}${g(JP + MATH, letra, 9)}</svg>`;
export const icono = (radio = 28) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" role="img" aria-label="JP Math"><rect width="128" height="128" rx="${radio}" fill="${AZUL}"/><g transform="translate(10.5 25) scale(.81 .85)">${g(RAIZ, ACENTO, 9)}${g(JP, '#fff', 10.5)}</g></svg>`;
// En tamaños de 16 a 32 px: trazos más gruesos y radical simplificado.
export const favicon = () =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${AZUL}"/>${g('M6 32L11 48L18 13H57', ACENTO, 5)}${g('M33 24V43a6.5 6.5 0 0 1-12 3M42 50V24h5a7 7 0 0 1 0 14h-5', '#fff', 6)}</svg>`;
