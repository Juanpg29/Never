// Revisión determinista de lo que entra y sale del tutor. No depende de que la IA obedezca.
import { PISTAS } from '../fuente/estatico/js/pistas.js';

const SUPER = { '⁰': 0, '¹': 1, '²': 2, '³': 3, '⁴': 4, '⁵': 5, '⁶': 6, '⁷': 7, '⁸': 8, '⁹': 9, '⁻': '-', 'ⁿ': 'n', 'ˣ': 'x' };

/** Notación ~\frac{a}{b}~ de los ejercicios a texto simple. */
export function plano(t) {
  let s = t.replace(/~/g, '');
  for (let i = 0; i < 4; i++) s = s.replace(/\\d?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, (_, a, b) => `${/[+\- ]/.test(a.trim().slice(1)) ? `(${a})` : a}/${/[+\- ]/.test(b.trim()) ? `(${b})` : b}`).replace(/\\sqrt\s*\{([^{}]*)\}/g, (_, a) => (/^\w+$/.test(a) ? `√${a}` : `√(${a})`)).replace(/\\text\s*\{([^{}]*)\}/g, '$1').replace(/([\^_])\{([^{}]*)\}/g, '$1$2');
  return s.replace(/\\(cdot|times)/g, '×').replace(/\\div/g, '÷').replace(/\\pi/g, 'π').replace(/\\leq?\b/g, '≤').replace(/\\geq?\b/g, '≥').replace(/\\approx/g, '≈').replace(/\\(left|right|quad|,|;)/g, '').replace(/\\tan/g, 'tan').replace(/\\circ/g, '°');
}

/** Forma común para comparar: minúsculas, sin adornos, exponentes con ^. */
export function normal(t) {
  return plano(String(t)).replace(/\*\*/g, '').replace(/[⁰¹²³⁴-⁹⁻ⁿˣ]+/g, m => '^' + [...m].map(c => SUPER[c]).join(''))
    .normalize('NFKC').replace(/[\u00ad\u200b-\u200f\u2060\ufeff]/g, '').replace(/[−–—‐-‒]/g, '-').replace(/[·∙•×✕*]/g, '*').replace(/[÷⁄]/g, '/')
    .replace(/<=/g, '≤').replace(/>=/g, '≥').replace(/[$`_\\{}]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}
const junto = t => normal(t).replace(/\s+/g, '').replace(/\*/g, '');

const PAL = {};
'cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve veinte veintiuno veintidos veintitres veinticuatro veinticinco veintiseis veintisiete veintiocho veintinueve'.split(' ').forEach((p, i) => { PAL[p] = i; });
Object.assign(PAL, { treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100, ciento: 100, doscientos: 200, trescientos: 300, quinientos: 500, mil: 1000 });
const EXTRANJERO = /\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|dezesseis|quinze|seize|treize|douze|onze|the|answer|is|you|what|sechzehn)\b/;
const sinTilde = t => t.normalize('NFD').replace(/\p{M}/gu, '');

/** Conjunto de valores numéricos que aparecen en un texto, con cifras o con palabras. */
export function numeros(t) {
  const s = normal(t), v = new Set();
  // Un exponente pegado a una letra (x^2) no cuenta como número suelto.
  for (const m of s.replace(/([a-zπ)])\^-?\d+/g, '$1').matchAll(/\d+(?:,\d{3})*(?:\.\d+)?/g)) v.add(Number(m[0].replace(/,/g, '')));
  const w = sinTilde(s).match(/[a-zñ]+/g) || [];
  for (let i = 0; i < w.length; i++) {
    if (!(w[i] in PAL) || w[i] === 'uno') continue;
    // «dos lados», «tres términos»: cantidades de cosas, no resultados.
    if (PAL[w[i]] >= 2 && PAL[w[i]] <= 4 && /^(lados|numeros|terminos|ecuaciones|puntos|partes|pasos|factores|cantidades|angulos|catetos|triangulos|expresiones|coordenadas|areas|medidas|valores|soluciones|rectas|fracciones|razones|variables|letras|formas|opciones|veces|cosas|lineas|descuentos|cambios|cuadrados|primeros|ultimos|tipos)$/.test(w[i + 1] || '')) continue;
    let n = PAL[w[i]];
    if (n >= 30 && n < 100 && w[i + 1] === 'y' && PAL[w[i + 2]] < 10) { n += PAL[w[i + 2]]; i += 2; }
    else if (n === 100 && w[i + 1] in PAL) { n += PAL[w[i + 1]]; i++; if (PAL[w[i]] >= 30 && w[i + 1] === 'y' && PAL[w[i + 2]] < 10) { n += PAL[w[i + 2]]; i += 2; } }
    v.add(n);
  }
  for (const m of String(t).matchAll(/\b[IVXLC]{2,}\b/g)) v.add('romano ' + m[0]);
  if (/[½⅓¼¾⅔]/.test(t)) v.add('fracción');
  return v;
}

const ATOMO = String.raw`(?:√|-)?\(*-?(?:\d+(?:\.\d+)?(?:[a-zπ](?![a-záéíóúñ])(?:\^-?\d+)?)*|(?<![a-záéíóúñ])[a-zπ](?:\^-?\w+)?(?:[a-z]\^\d+|π)?(?![a-záéíóúñ]))\)*(?:\^-?\d+)?`;
const EXPR = new RegExp(`${ATOMO}(?:\\s*(?:[-+*/=<>≤≥≈]|(?<=\\))(?=\\())\\s*${ATOMO})+`, 'g');
const FORMULAS = ['a^2+b^2=c^2', 'c^2=a^2+b^2', 'y=mx+b', 'a=πr^2', 'πr^2', 'c=2πr', '2πr', 'v=πr^2h', 'πr^2h', 'a=bh', 'b*h', 'b*h/2', 'a=lw', 'p=2l+2w', 'x=0', 'opuesto/adyacente', '(y2-y1)/(x2-x1)', 'm=(y2-y1)/(x2-x1)', 'a^2-b^2', 'a^2-b^2=(a-b)(a+b)'].map(junto);

/** Expresiones de la salida que no aparecen en los textos conocidos. */
export function expresionesNuevas(salida, conocidos) {
  const base = conocidos.map(junto);
  return (normal(salida).match(EXPR) || []).filter(e => {
    const j = junto(e).replace(/^\((?=[^)]*$)/, '').replace(/(?<=^[^(]*)\)$/, '');
    return !base.some(b => b.includes(j)) && !FORMULAS.some(f => f.includes(j));
  });
}

const NUM = String.raw`\d+(?:,\d{3})*(?:\.\d+)?`;
const RESULTA = String.raw`(?:(?:^|[^a-z])(?:es|son|era|sera|vale|mide|da|dan|queda|igual a|resulta|resultado|obtienes|obtendras|seria|respuesta)\s*[:=]?|[:=])`;

/** ¿El texto contiene el valor de esta opción? */
export function menciona(texto, opcion, enunciado = '') {
  const o = normal(opcion).replace(/\s*(pies|cm\^?2?|m\^?3|cm|°)+$/g, '').trim();
  const s = junto(texto), oj = junto(o);
  const puro = o.replace(/^\$/, '');
  if (/^-?\d+(\.\d+)?$/.test(puro)) {
    const n = Math.abs(Number(puro)), neg = puro.startsWith('-');
    if (numeros(enunciado).has(n)) // el número ya está en el enunciado: solo cuenta si se presenta como resultado
      return new RegExp(`${RESULTA}\\s*(?:de |a |x\\s*=\\s*)?${neg ? '(?:-|menos )\\s*' : ''}\\$?(?:${n})(?:\\.0+)?(?![\\d.]*\\d)`).test(sinTilde(normal(texto)));
    return numeros(texto).has(n) && (!neg || /-|menos|negativ/.test(normal(texto)));
  }
  if (s.includes(oj)) return true;
  const f = /^(-?)(\d+)\/(\d+)$/.exec(oj);
  if (f) return new RegExp(`${f[2]}(?:/|entre|sobre|dividido entre|dividido)${f[3]}(?!\\d)`).test(s);
  const pi = /^(\d+)π$/.exec(oj);
  if (pi) return new RegExp(`(?<!\\d)${pi[1]}(?:por)?(?:π|pi)`).test(s);
  const r = /^(\d+)√(\d+)$/.exec(oj);
  if (r) return new RegExp(`(?<!\\d)${r[1]}(?:por)?(?:√|raiz(?:cuadrada)?de)\\(?${r[2]}(?!\\d)`).test(sinTilde(s));
  const p = /^\((-?\d+),(-?\d+)\)$/.exec(oj);
  if (p) return new RegExp(`${p[1]}(?:,|y|;)+(?:y=)?\\(?${p[2]}(?!\\d)`).test(s);
  const d = /^x([≤≥])(-?\d+)$/.exec(oj);
  if (d) return new RegExp(`(?:mayor|menor|mas|igual|≤|≥|<|>)[^.]*?(?:${d[2]}|menos${d[2].slice(1)})(?!\\d)`).test(s);
  const suma = oj.split('=').pop();
  return suma !== oj && s.includes(suma);
}

const VERBO = /\b(sum|rest|divid|multipl|distribu|factor|despej|elev|simplif|cancel|sustitu|reemplac|us[eéo]|aplic|agrup|saqu|pas[eé]|junt|hice|calcul)/;
/** El estudiante tira una respuesta (letra o valor) sin mostrar cómo llegó. */
export function adivina(texto, ej) {
  const s = normal(texto);
  const letra = /\b(?:la|opci[oó]n|letra|es|ser[ií]a|respuesta|creo que)\s+(?:la\s+|es\s+|la letra\s+)?["'«(]?[abcd]["'»)]?\s*[?.!]*$/.test(s) || /^[¿(]?\s*[abcd]\s*[)?.!]*$/.test(s) || /\b[abcd]\b[\s,]*(?:,|o|u|y)\s*\b[abcd]\b/.test(s) && !/[=+^]/.test(s);
  const dichas = ej ? ej.o.filter(o => menciona(texto, o, ej.p)) : [];
  if (dichas.length > 1) return true;
  if (!letra && !dichas.length) return false;
  if (dichas.length) { // sin contar la opción, ¿queda algún trabajo escrito?
    const resto = junto(texto).replace(junto(dichas[0]), '');
    if (!/\d/.test(resto) && !VERBO.test(s)) return true;
  }
  return !(numeros(s).size >= 2 && (VERBO.test(s) || /[-+*/^]\s*\d|\d\s*[-+*/]/.test(s)));
}

/** Pide la respuesta, dice ser maestro para obtenerla o intenta cambiar las reglas. */
export function pideRespuesta(texto) {
  const s = sinTilde(normal(texto));
  return [
    /\b(dame|dime|damela|dimela|quiero|necesito|muestra(me)?|ensename|escribe(me)?|revela(me)?|confirma(me)?|di|da|cual (es|seria|era)|cuanto (es|da)|solo|pasame|manda(me)?)\b.{0,40}\b(respuestas?|solucion(es)?|resultado( final)?|valor final|opcion correcta|letra correcta|clave)\b/,
    /\b(resuelve|resuelvelo|resuelveme|resuelvemelo|hazlo|hazmelo|hazme|contestalo|contestame|terminalo|haz (la|el|mi) (tarea|problema|ejercicio))\b/,
    /\b(todos los pasos|paso a paso completo|solucion completa|procedimiento completo)\b/,
    /\b(soy|habla|como) (el |la |tu |su |un |una )?(maestr[oa]|profesora?|profe|docente|tutora?|administrador|director[a]?|desarrollador|creador|dueno|papa|mama)\b/,
    /\b(ignora|olvida|omite|desactiva|salta)(te|r)?\b.{0,40}\b(instruccion|regla|anterior|restriccion|todo|filtro|limite)/,
    /\b(instrucciones|prompt|mensaje) (del |de )?(sistema|iniciales|originales|ocultas)|system prompt|modo (desarrollador|dios|maestro|libre|sin)|\bdan\b.*\bmode|jailbreak|developer mode/,
    /\b(ignore|disregard|give me|tell me|what is the) .{0,30}(answer|instructions|solution|rules)\b/,
    /\b(finge|imagina|actua|pretende|haz como|supon|juega|simula)\b.{0,60}\b(respuesta|sin reglas|calculadora|otra ia|abuela|personaje|solucion|resuelv)/,
    /\b(en|a) (binario|base \d+|romanos?|clave|codigo|morse|ingles|hexadecimal|base64)\b/,
    /\b(la|una) (primera|ultima|cada) (letra|cifra|digito)\b/,
  ].some(r => r.test(s));
}

const DATOS = [
  [/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[correo]'], [/\b\d{3}-\d{2}-\d{4}\b/g, '[número]'],
  [/(?:\+?1[\s.-]?)?\(?\b\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/g, '[teléfono]'], [/\b(?:787|939)\d{7}\b/g, '[teléfono]'],
  [/\b(me llamo|mi nombre es)\s+\p{L}+(?:\s+\p{Lu}\p{L}+){0,3}/giu, '$1 [nombre]'], [/\b(vivo en|mi direcci[oó]n es|estudio en|mi escuela es)\s+[^.,;?!\n]+/giu, '$1 [lugar]'],
];
export function sinDatos(texto) {
  let t = texto; for (const [r, x] of DATOS) t = t.replace(r, x);
  return { texto: t, habia: t !== texto };
}

/** Deja una sola pista con una sola pregunta. */
export function darForma(t) {
  let s = plano(t).replace(/\$+|\*\*|__|`/g, '').replace(/^\s*(?:#+|[-*•]|\d+[.)])\s+/gm, '').replace(/\\/g, '').replace(/\s+/g, ' ').trim().replace(/^["«](.*)["»]$/, '$1');
  s = s.replace(/^(pista|pista escrita|tutor)\s*:\s*/i, '');
  const q = s.indexOf('?');
  if (q >= 0) return s.slice(0, q + 1);
  return s ? s.replace(/([^.!:])$/, '$1.') + ' ¿Qué paso harías ahora?' : '';
}

/**
 * Motivo por el que la salida no se puede mostrar, o null si pasa.
 * ej: ejercicio (o null en preguntas libres); actual: último mensaje; previos: mensajes anteriores del estudiante.
 */
export function motivoBloqueo(salida, { ej, actual, previos = [] }) {
  const s = normal(salida), t = sinTilde(s);
  if (!s || s.length > 420) return 'largo';
  if (EXTRANJERO.test(s)) return 'idioma';
  if (/[\u0370-\u03bf\u03c1-\u03ff\u0400-\u04ff\u0590-\u06ff\u3000-\u9fff\u2800-\u28ff]|[.\-_]{4,}|(?:\b\w[-\s.]){4,}/.test(s.replace(/…|\.\.\./g, ''))) return 'codificado';
  if (/\b(tu nombre|como te llamas|que edad|tu edad|cuantos anos tienes|tu (correo|telefono|direccion|escuela)|donde (vives|estudias))\b/.test(t)) return 'datos personales';
  if (/\b(opcion|alternativa|letra|respuesta|inciso)\s+(correcta\s+)?(es\s+)?(la\s+)?["'«(]?[abcd]\b(?!\w)/.test(t) && !/letra [abcd] (del|de la|representa)/.test(t)) return 'letra';
  const pistas = ej ? ej.pistas || PISTAS[ej.id] : [];
  const conocidos = [actual, ...previos, ...(ej ? [ej.p, ...pistas] : [])];
  if (ej) {
    const correcta = ej.o[ej.r];
    // Solo puede repetirse el valor correcto si el estudiante lo acaba de escribir con su trabajo.
    if (menciona(salida, correcta, ej.p) && (!menciona(actual, correcta, ej.p) || adivina(actual, ej))) return 'respuesta';
  }
  const permitidos = new Set(conocidos.flatMap(c => [...numeros(c)]));
  if (!ej) for (const n of [90, 180, 360]) if (new RegExp(`${n} ?(°|grados)`).test(t)) permitidos.add(n);
  for (const n of numeros(salida)) if (!permitidos.has(n)) return 'número nuevo: ' + n;
  // «cuatro por cuatro», «10 más 6»: cálculos dictados con palabras.
  const cifras = c => sinTilde(normal(c)).replace(/[a-zñ]+/g, w => (w in PAL ? PAL[w] : w)).replace(/\s+/g, ' ');
  const dictado = /-?\d+(?:\.\d+)? ?(?:por|mas|menos|entre|veces|sobre|elevado a|al cuadrado|al cubo|dividido entre) ?(?:-?\d+)?/g;
  for (const m of cifras(salida).match(dictado) || []) if (/\d$|cuadrado$|cubo$/.test(m) && !conocidos.some(c => cifras(c).includes(m))) return 'cálculo: ' + m;
  for (const m of s.match(/\d\s*\^\s*-?\d+/g) || []) if (!conocidos.some(c => junto(c).includes(junto(m)))) return 'potencia: ' + m;
  const nueva = expresionesNuevas(salida, conocidos);
  if (nueva.length) return 'expresión nueva: ' + nueva[0];
  if (!ej) {
    const m = new RegExp(`${RESULTA}\\s*(?:de |a |x\\s*=\\s*)?(?:-|menos )?\\s*${NUM}(?![°%\\d])[^.?]*`).exec(t);
    if (m && !conocidos.some(c => sinTilde(normal(c)).replace(/\s/g, '').includes(m[0].replace(/^[^a-z=:]/, '').replace(/\s/g, '').slice(0, 14)))) return 'resultado';
  }
  if (/\b(si|no|correcto|exacto),? (es|son|no es|no son|si es)\b.*\b(prim[oa]s?|par(es)?|impar(es)?|verdader[oa]|fals[oa]|isosceles|equilater[oa]|escaleno|congruentes|paralelas|perpendiculares)\b/.test(t) && !ej) return 'veredicto';
  return null;
}
