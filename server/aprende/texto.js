// Normalización de texto clínico en español y detección de negaciones.

// Conserva la longitud (salvo diacríticos) para poder citar el fragmento original.
export function normalizar(texto) {
  return texto.normalize('NFC').replace(/[^\x00-\x7f]/g, (c) => {
    const base = c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    return base.length === 1 ? base : ' '.repeat(c.length);
  }).toLowerCase();
}

const REINICIO = /\b(pero|aunque|sin embargo|sino|excepto|salvo|refiere|reporta|presenta|expresa|admite|reconoce|manifiesta|indica|describe|informa)\b/g;
const NEGADOR_LISTA = /\b(niega|nego|descarta|descartado|se descarta|antecedentes? familiares? de|historial familiar de)\b/;
const NEGADOR_CORTO = /\b(sin|ausencia de|tampoco|nunca|ni)\b/;
const NO = /\bno\b(?! (?:puede|logra|consigue) (?:evitar|dejar|parar|controlar)| deja de| para de| solo| solamente)/;

/** ¿Lo que empieza en `pos` está negado en su oración? */
export function estaNegado(norm, pos) {
  const inicio = Math.max(...['.', ';', '\n', '?', '!', ':'].map((s) => norm.lastIndexOf(s, pos - 1))) + 1;
  let previo = norm.slice(inicio, pos);
  let corte = 0;
  for (const m of previo.matchAll(REINICIO)) {
    // "no refiere X" sí niega X
    if (/\b(no|tampoco)\s+$/.test(previo.slice(0, m.index))) { if (m.index > corte) corte = Math.max(corte, m.index - 11); continue; }
    corte = m.index + m[0].length;
  }
  previo = previo.slice(corte);
  if (NEGADOR_LISTA.test(previo) || /\b(no|tampoco) (refiere|reporta|presenta|expresa|admite|manifiesta|indica|describe|informa)\b/.test(previo)) return true;
  const clausula = previo.slice(previo.lastIndexOf(',') + 1);
  if (NEGADOR_CORTO.test(clausula.split(/\s+/).slice(-6).join(' '))) return true;
  return NO.test(clausula.trim().split(/\s+/).slice(-4).join(' ') + ' ' + norm.slice(pos, pos + 12));
}

export function buscar(norm, expresion) {
  const re = new RegExp(`(?<![a-z0-9])(?:${expresion})`, 'g');
  return [...norm.matchAll(re)].map((m) => ({ pos: m.index, fin: m.index + m[0].length, negado: estaNegado(norm, m.index) }));
}

/** Fragmento original alrededor de un hallazgo. */
export function citar(original, pos, fin) {
  let a = Math.max(0, pos - 45); let b = Math.min(original.length, fin + 45);
  while (a > 0 && /\S/.test(original[a - 1])) a--;
  while (b < original.length && /\S/.test(original[b])) b++;
  return (a > 0 ? '…' : '') + original.slice(a, b).replace(/\s+/g, ' ').trim() + (b < original.length ? '…' : '');
}

const VACIAS = new Set(`a al algo algun alguna algunas alguno algunos ante antes aquel asi aun bajo bien cada casi como con contra cual cuando cuanto de del desde donde dos durante e el ella ellas ellos en entre era es esa ese eso esta estaba este esto estos fue ha habia han hace hacia hasta hay incluso la las le les lo los luego mas me mi mientras muy nada ni no nos o otra otro para pero poco por porque pues que quien se sea segun ser si sido sin sobre solo son su sus tal tambien tan tanto te tiene todo toda todos todas tras tu un una uno unos unas vez y ya
paciente sesion cliente refiere reporta presenta indica expresa menciona comenta describe manifiesta informa trabaja trabajo semana semanas mes meses dia dias ano anos hoy ayer proxima cita terapia tratamiento plan observa`.split(/\s+/));

/** Raíces de palabras (con marca si están negadas) y la palabra que las originó. */
export function terminos(original) {
  const norm = normalizar(original);
  const salida = new Map();
  for (const m of norm.matchAll(/[a-z]{4,}/g)) {
    if (VACIAS.has(m[0])) continue;
    const negado = estaNegado(norm, m.index);
    const raiz = (negado ? '¬' : '') + m[0].slice(0, 6);
    const previo = salida.get(raiz);
    if (previo) previo.n++;
    else salida.set(raiz, { n: 1, palabra: (negado ? 'no: ' : '') + original.slice(m.index, m.index + m[0].length).toLowerCase() });
  }
  return salida;
}
