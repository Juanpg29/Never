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
  // El "no" debe estar ANTES del hallazgo: "no quiere vivir" no se niega a sí mismo.
  const antes = clausula.trim().split(/\s+/).slice(-4).join(' ') + ' ';
  const m = NO.exec(antes + norm.slice(pos, pos + 12));
  return !!m && m.index < antes.length;
}

const NEUTRAS = 'tiene|tenido|tener|ha|han|hay|hubo|existe|existen|se|observa|observan|evidencia|detecta|refiere|reporta|presenta|expresa|admite|manifiesta|indica|describe|informa|ideas?|ideacion|pensamientos?|intencion|intenciones|plan|planes|intentos?|historial|antecedentes|deseos?|conductas?|signos?|senales|riesgo|actual|actuales|activ[oa]s?|pasiv[oa]s?|previ[oa]s?|ningun|ninguna|de|del|ni|o|y|en|el|la|los|las|un|una|este|momento';
const NIEGA_DIRECTO = new RegExp(`\\b(?:no|sin|tampoco|nunca|ni|ausencia de|descarta|descartad[oa])(?:[\\s,]+(?:${NEUTRAS}))*[\\s,]*$`);
const NIEGA_LISTA = /\b(?:niega|nego)\b(?!.*\b(?:pero|aunque|sin embargo|sino|excepto|salvo|refiere|reporta|presenta|expresa|admite|reconoce|manifiesta|indica|describe|informa|tiene|piensa|quiere|dice|siente|verbaliza|ayer|hoy)\b)/;

/** Versión estricta para riesgos: ante la duda NO se da por negado. */
export function riesgoNegado(norm, pos) {
  const inicio = Math.max(...['.', ';', '\n', '?', '!', ':'].map((s) => norm.lastIndexOf(s, pos - 1))) + 1;
  const previo = norm.slice(inicio, pos);
  return NIEGA_DIRECTO.test(previo) || NIEGA_LISTA.test(previo);
}

export function buscar(norm, expresion, negado = estaNegado) {
  const re = new RegExp(`(?<![a-z0-9])(?:${expresion})`, 'g');
  return [...norm.matchAll(re)].map((m) => ({ pos: m.index, fin: m.index + m[0].length, negado: negado(norm, m.index) }));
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

const NIEGA = /\b(?:no|sin|nunca|falta de|incapacidad|incapaz)\b/;
/** Convierte "Dolores de cabeza frecuentes" en algo que se pueda buscar en una nota. */
export function raicesFrase(frase) {
  const n = normalizar(frase.replace(/\([^)]*\)/g, ' '));
  const raices = [...new Set((n.match(/[a-z]{4,}/g) || []).filter((p) => !VACIAS.has(p)).map((p) => p.slice(0, 6)))];
  if (!raices.length || raices.length > 6 || (raices.length === 1 && raices[0].length < 6)) return null;
  return { raices, niega: NIEGA.test(n) };
}
/** Primera oración (sin negar) que contiene todas las raíces. */
export function buscarFrase(norm, { raices, niega }) {
  for (const m of norm.matchAll(/[^.;\n?!]+/g)) {
    const pos = raices.map((r) => m[0].search(new RegExp(`(?<![a-z0-9])${r}`)));
    if (pos.includes(-1)) continue;
    // Si la señal misma es una ausencia ("falta de X"), la oración también debe expresarla.
    if (niega ? !NIEGA.test(m[0]) : pos.some((p) => estaNegado(norm, m.index + p))) continue;
    return { pos: m.index + Math.min(...pos), fin: m.index + Math.max(...pos) + 6 };
  }
  return null;
}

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
