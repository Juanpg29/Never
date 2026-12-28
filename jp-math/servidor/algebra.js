// Comprueba con álgebra los pasos que escribe el estudiante, para no depender del juicio de la IA.
// Solo opina cuando está seguro: ecuaciones lineales en una variable y cálculos con números.
import { normal, plano } from './guardia.js';

/** Lee una expresión lineal y devuelve [coeficiente, constante, variable], o null si no puede. */
function lineal(t) {
  if (/[\d.)a-z]\s+[\d.]/.test(t) || /\/\s*\d+(\.\d+)?\s*[a-z(]/.test(t)) return null; // «5 3x» o «1/2x» son ambiguos
  const s = t.replace(/\s+/g, ''); let i = 0, v = null, mal = false;
  const base = () => {
    if (s[i] === '(') { i++; const r = suma(); if (s[i++] !== ')') mal = true; return r; }
    const n = /^\d+(\.\d+)?|^\.\d+/.exec(s.slice(i)); if (n) { i += n[0].length; return [0, Number(n[0])]; }
    if (/[a-z]/.test(s[i] || '')) { if (v && v !== s[i]) mal = true; v = s[i++]; return [1, 0]; }
    mal = true; i++; return [0, 0];
  };
  const por = (a, b) => { if (a[0] && b[0]) mal = true; return [a[0] * b[1] + b[0] * a[1], a[1] * b[1]]; };
  const signo = () => { if (s[i] === '-') { i++; const r = base(); return [-r[0], -r[1]]; } if (s[i] === '+') i++; return base(); };
  const prod = () => { let r = signo(); while (i < s.length && !mal) { if (s[i] === '*') { i++; r = por(r, signo()); } else if (s[i] === '/') { i++; const d = signo(); if (d[0] || !d[1]) mal = true; r = [r[0] / d[1], r[1] / d[1]]; } else if (/[\da-z(.]/.test(s[i])) r = por(r, base()); else break; } return r; };
  const suma = () => { let r = prod(); while (i < s.length && !mal && /[-+]/.test(s[i])) { const g = s[i++] === '-' ? -1 : 1, b = prod(); r = [r[0] + g * b[0], r[1] + g * b[1]]; } return r; };
  if (!s) return null;
  const r = suma(); return mal || i < s.length ? null : [...r, v];
}

/** Ecuaciones de un texto, en orden: { t, v, raiz, trivial } o { t, falso } si es un cálculo con números. */
export function ecuaciones(texto) {
  let s = normal(texto).normalize('NFD').replace(/\p{M}/gu, '');
  if (/[√^|≤≥<>π≈%°]|\d,\d|\braiz|cuadrado|por ?ciento/.test(s)) return [];
  s = s.replace(/(\d)\s*x\s*(?=\d)/g, '$1*').replace(/(^|[\s,;])[yaeo](?=\s+[a-z\d(¿-])/g, '$1;');
  const L = String.raw`(?:[-+*/(). \d]|(?<![a-z])[a-z](?![a-z]))+`, salida = [];
  for (const m of s.matchAll(new RegExp(`${L}=${L}(=?)`, 'g'))) {
    const antes = s.slice(0, m.index).trim().split(' ').pop();
    if (m[1] || s[m.index - 1] === '=' || /^(un|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|mas|menos|por|entre|doble|triple|mitad|veces|de)$/.test(antes)) continue;
    const t = m[0].trim().replace(/[.\s]+$/, ''), [a, b] = t.split('=').map(lineal);
    if (!a || !b || a[2] && b[2] && a[2] !== b[2]) continue;
    const k = a[0] - b[0], c = b[1] - a[1], v = a[2] || b[2];
    if (!v) { const d = Math.abs(c), redondeado = /\.\d/.test(t) || /\//.test(t); if (d > (redondeado ? 0.02 * Math.max(1, Math.abs(a[1])) : 1e-9)) salida.push({ t, falso: true }); continue; }
    if (Math.abs(k) < 1e-12) continue;
    salida.push({ t, v, raiz: c / k, trivial: /^[a-z]=/.test(t.replace(/\s/g, '')) });
  }
  return salida;
}

/**
 * Revisa el mensaje. Devuelve { mal: 'explicación' }, { bien: true } o null si no puede asegurar nada.
 * Compara cada ecuación con la anterior: si no tienen la misma solución, el error está entre las dos.
 */
export function revisar({ mensaje, ej, historial }) {
  const suyas = ecuaciones(mensaje);
  const calculo = suyas.find(e => e.falso);
  if (calculo) return { mal: `Revisa este cálculo: ${calculo.t}. ¿Qué te da si lo repites con calma?` };
  if (!suyas.length || !/\b(sum|rest|divid|multipl|distribu|pas[eé]|quit|junt|hice|saqu|obtuv|voy bien|est[aá] bien|qued|me d[aió]+|lleg|entonces|correcto)/.test(normal(mensaje))) return null;
  const linea = [];
  if (ej) {
    const base = ecuaciones(plano(ej.p)).filter(e => !e.falso);
    if (base.length !== 1 || base[0].trivial) return null;
    linea.push(base[0]);
  } else if (suyas.length === 1) {
    const previa = historial.filter(h => h.de === 'estudiante').flatMap(h => ecuaciones(h.texto)).filter(e => !e.falso).pop();
    if (previa) linea.push(previa);
  }
  linea.push(...suyas);
  if (linea.length < 2 || linea[0].trivial || linea.some(e => e.v !== linea[0].v)) return null;
  for (let i = 1; i < linea.length; i++) if (Math.abs(linea[i].raiz - linea[i - 1].raiz) > 0.011 * Math.max(1, Math.abs(linea[i].raiz)))
    return { mal: `Hay un error al pasar de ${linea[i - 1].t} a ${linea[i].t}. Haz la misma operación en los dos lados. ¿Qué obtienes al repetir ese paso?` };
  return { bien: true };
}
