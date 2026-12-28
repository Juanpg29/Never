// Banco de ejercicios. Cada ejercicio se identifica con tipo y número (por ejemplo A01-17) y siempre es el mismo.
// Para añadir más: agrega un tipo nuevo al final de su tema. No cambies los existentes, para conservar sus números.
export const INICIO = '2026-12-28'; // día en que empezó el banco
export const BASE = 200;            // ejercicios por tipo el primer día
export const CAPACIDAD = 1000;      // máximo por tipo; cada día se añade uno por tipo

export const TEMAS_BANCO = [
  ['A', 'Álgebra', 'Ecuaciones y desigualdades'], ['B', 'Álgebra', 'Rectas y sistemas'], ['C', 'Álgebra', 'Polinomios y exponentes'], ['D', 'Álgebra', 'Funciones, razones y patrones'],
  ['E', 'Geometría', 'Ángulos y triángulos'], ['F', 'Geometría', 'Perímetro, área y volumen'], ['G', 'Geometría', 'Círculos'], ['H', 'Geometría', 'Plano cartesiano'],
].map(([id, area, n]) => ({ id, area, n }));

/* Utilidades */
const mcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
const signo = b => (b < 0 ? `- ${-b}` : `+ ${b}`);
const co = (a, v) => (a === 1 ? v : a === -1 ? '-' + v : a + v);
const lin = (a, b, v = 'x') => (a === 0 ? `${b}` : co(a, v) + (b ? ' ' + signo(b) : ''));
const pa = x => (x < 0 ? `(${x})` : `${x}`);
const mas = t => (t.startsWith('-') ? `- ${t.slice(1)}` : `+ ${t}`);
const pol = (a, b, c) => { let s = ''; for (const [k, v] of [[a, 'x^2'], [b, 'x'], [c, '']]) if (k) { const t = v ? co(k, v) : `${k}`; s += s ? ' ' + mas(t) : t; } return s || '0'; };
const frac = (a, b) => { const g = mcd(a, b) * (b < 0 ? -1 : 1); a /= g; b /= g; return b === 1 ? `${a}` : `${a < 0 ? '-' : ''}\\frac{${Math.abs(a)}}{${b}}`; };
const m = s => `~${s}~`;
const usd = x => '$' + x.toFixed(2);
const pt = (x, y) => `(${x}, ${y})`;
/** Respuesta numérica y sus distractores, sin repetir y rellenando con valores cercanos. */
const nums = (c, d, f = x => m(x)) => {
  const v = []; for (const x of [...d, c + 1, c - 1, c + 2, c - 2, c + 3, c + 5]) if (Number.isFinite(x) && Math.abs(x - c) > 1e-9 && !v.some(y => Math.abs(y - x) < 1e-9) && (c <= 0 || x > 0 || d.negativos) && Number.isInteger(x * 100) && (!Number.isInteger(c) || Number.isInteger(x))) v.push(x);
  return { c: f(c), d: v.slice(0, 3).map(f) };
};
const conSigno = d => Object.assign(d, { negativos: true });
const textos = (c, d) => ({ c, d: [...new Set(d)].filter(x => x !== c).slice(0, 3) });

const TERNAS = [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25], [20, 21, 29], [9, 40, 41], [12, 35, 37]];
const PLANES = [['Un gimnasio cobra', 'de matrícula', 'por cada clase', 'clases tomó'], ['Un servicio de entrega cobra', 'fijos', 'por cada milla', 'millas recorrió'], ['Una imprenta cobra', 'por preparar el arte', 'por cada camiseta', 'camisetas se imprimieron'], ['Un estacionamiento cobra', 'al entrar', 'por cada hora', 'horas estuvo el auto'], ['Un salón de actividades cobra', 'de limpieza', 'por cada invitado', 'invitados hubo']];
const OBJ = [['libretas', 'cuestan'], ['jugos', 'cuestan'], ['boletos', 'cuestan'], ['lápices', 'cuestan'], ['pizzas', 'cuestan'], ['camisetas', 'cuestan']];
const TRABAJO = [['voluntarios', 'pintan un salón'], ['jardineros', 'arreglan un parque'], ['impresoras', 'completan un pedido'], ['empleados', 'preparan un inventario'], ['bombas de agua', 'llenan una cisterna']];

/* Tipos: [código, nivel, nombre, parámetros(r) → arreglo o null, crear(...parámetros) → { p, c, d, s, h, env }] */
const T = [];
const tipo = (id, nivel, n, par, crear) => T.push({ id, tema: id[0], nivel, n, par, crear });

// A. Ecuaciones y desigualdades
tipo('A01', 1, 'Ecuaciones de dos pasos', r => [r.i(2, 12), r.nz(-15, 15), r.nz(-12, 12)], (a, b, x) => ({
  p: `Resuelve ${m(`${lin(a, b)} = ${a * x + b}`)}. ¿Cuál es el valor de ~x~?`, ...nums(x, conSigno([-x, a * x, (a * x + 2 * b) / a, x + b])), env: { x },
  s: [`${b < 0 ? 'Suma' : 'Resta'} ${Math.abs(b)} en ambos lados: ${m(`${co(a, 'x')} = ${a * x}`)}.`, `Divide ambos lados entre ${a}: ${m(`x = ${a * x} \\div ${a}`)}.`, `Resultado: ${m(`x = ${x}`)}.`],
  h: ['Primero quita el número que está sumando o restando junto a la x. ¿Qué operación lo deshace?', 'Haz la misma operación en ambos lados. ¿Cómo queda la ecuación?', 'Ahora la x solo está multiplicada por un número. ¿Qué operación deshace una multiplicación?'] }));
tipo('A02', 2, 'Ecuaciones con paréntesis', r => { const [a, b, d, x] = [r.i(2, 7), r.nz(-6, 6), r.i(1, 9), r.nz(-9, 9)], c = r.nz(-9, 9); return a === d || a * b + c === 0 ? null : [a, b, c, d, x]; }, (a, b, c, d, x) => {
  const e = a * (x + b) + c - d * x, k = a * b + c;
  return { p: `Si ${m(`${a}(${lin(1, b)}) ${signo(c)} = ${lin(d, e)}`)}, ¿cuál es el valor de ~x~?`, ...nums(x, conSigno([-x, (e - b - c) / (a - d), e - k, x + b])), env: { x },
    s: [`Distribuye el ${a}: ${m(`${lin(a, a * b)} ${signo(c)} = ${lin(d, e)}`)}.`, `Junta los números del lado izquierdo: ${m(`${lin(a, k)} = ${lin(d, e)}`)}.`, `Resta ${m(co(d, 'x'))} en ambos lados: ${m(`${lin(a - d, k)} = ${e}`)}.`, `Deja solo el término con ~x~: ${m(`${co(a - d, 'x')} = ${e - k}`)}.`, a - d === 1 ? `Resultado: ${m(`x = ${x}`)}.` : `Divide entre ${m(a - d)}: ${m(`x = ${x}`)}.`],
    h: ['Empieza por el paréntesis. ¿Qué pasa cuando multiplicas el número de afuera por cada término de adentro?', 'Junta los números sueltos del lado izquierdo. ¿Cómo queda ese lado?', 'Pasa los términos con x a un solo lado, con la misma operación en ambos. ¿Qué te queda?'] };
});
tipo('A03', 2, 'Variable en ambos lados', r => { const [a, c, x, b] = [r.i(2, 12), r.i(1, 11), r.nz(-12, 12), r.nz(-20, 20)]; return a <= c ? null : [a, b, c, x]; }, (a, b, c, x) => {
  const d = a * x + b - c * x;
  return { p: `¿Qué valor de ~x~ satisface ${m(`${lin(a, b)} = ${lin(c, d)}`)}?`, ...nums(x, conSigno([-x, (d - b) / (a + c), d - b, d + b])), env: { x },
    s: [`Resta ${m(co(c, 'x'))} en ambos lados: ${m(`${lin(a - c, b)} = ${d}`)}.`, `${b < 0 ? 'Suma' : 'Resta'} ${Math.abs(b)}: ${m(`${co(a - c, 'x')} = ${d - b}`)}.`, a - c === 1 ? `Resultado: ${m(`x = ${x}`)}.` : `Divide entre ${a - c}: ${m(`x = ${x}`)}.`],
    h: ['Hay x en los dos lados. ¿Qué término con x puedes restar en ambos para que quede en uno solo?', 'Ahora separa los números de los términos con x. ¿Qué operación usas?', 'Queda un número multiplicando a x. ¿Cómo lo deshaces?'] };
});
tipo('A04', 2, 'Ecuaciones con división', r => [r.i(2, 12), r.nz(-15, 15), r.nz(-12, 12)], (a, b, q) => ({
  p: `Si ${m(`\\frac{x}{${a}} ${signo(b)} = ${q + b}`)}, ¿cuál es el valor de ~x~?`, ...nums(a * q, conSigno([q, a * (q + 2 * b), a * (q + b), -a * q])), env: { x: a * q },
  s: [`${b < 0 ? 'Suma' : 'Resta'} ${Math.abs(b)} en ambos lados: ${m(`\\frac{x}{${a}} = ${q}`)}.`, `Multiplica ambos lados por ${a}: ${m(`x = ${a} \\cdot ${pa(q)}`)}.`, `Resultado: ${m(`x = ${a * q}`)}.`],
  h: ['Deja sola la fracción. ¿Qué número tienes que quitar y con qué operación?', 'La x está dividida entre un número. ¿Qué operación deshace una división?', 'Multiplica también el otro lado, no solo la fracción. ¿Qué obtienes?'] }));
tipo('A05', 3, 'Desigualdades lineales', r => { const a = r.nz(-9, 9); return Math.abs(a) < 2 ? null : [a, r.nz(-15, 15), r.nz(-9, 9), r.i(0, 1)]; }, (a, b, v, le) => {
  const inv = a < 0, op = le ? '\\le' : '\\ge', otro = le ? '\\ge' : '\\le', f = inv ? otro : op, g = inv ? op : otro;
  return { p: `¿Cuál es el conjunto de soluciones de ${m(`${lin(a, b)} ${op} ${a * v + b}`)}?`, ...textos(m(`x ${f} ${v}`), [m(`x ${g} ${v}`), m(`x ${f} ${-v}`), m(`x ${g} ${-v}`)]), env: {},
    s: [`${b < 0 ? 'Suma' : 'Resta'} ${Math.abs(b)} en ambos lados: ${m(`${co(a, 'x')} ${op} ${a * v}`)}.`, inv ? `Divide entre ${m(a)}. Como es negativo, el signo de desigualdad se invierte.` : `Divide entre ${a}. Como es positivo, el signo de desigualdad no cambia.`, `Resultado: ${m(`x ${f} ${v}`)}.`],
    h: ['Trátala como una ecuación. ¿Qué número quitas primero para dejar solo el término con x?', 'Fíjate en el número que multiplica a x antes de dividir. ¿Es positivo o negativo?', 'Dividir entre un negativo tiene un efecto especial en una desigualdad. ¿Recuerdas cuál?'] };
});
tipo('A06', 3, 'Ecuaciones con valor absoluto', r => [r.nz(-20, 20), r.i(2, 25), r.i(0, 1)], (a, b, mayor) => {
  const c = mayor ? a + b : a - b, o = mayor ? a - b : a + b;
  return { p: `La ecuación ${m(`|${lin(1, -a)}| = ${b}`)} tiene dos soluciones. ¿Cuál es la ${mayor ? 'mayor' : 'menor'}?`, ...nums(c, conSigno([o, -c, -o, b])), env: {},
    s: [`Lo que está dentro del valor absoluto puede ser ${b} o ${m(-b)}.`, `Primer caso: ${m(`x ${signo(-a)} = ${b}`)}, así que ${m(`x = ${a + b}`)}.`, `Segundo caso: ${m(`x ${signo(-a)} = ${-b}`)}, así que ${m(`x = ${a - b}`)}.`, `La solución ${mayor ? 'mayor' : 'menor'} es ${m(c)}.`],
    h: ['El valor absoluto mide distancia a cero. ¿Qué dos valores puede tener lo que está adentro?', 'Escribe dos ecuaciones, una por cada caso. ¿Cómo quedan?', `Resuelve las dos y compáralas en la recta numérica. ¿Cuál queda más a la ${mayor ? 'derecha' : 'izquierda'}?`] };
});
tipo('A07', 3, 'Ecuaciones con raíz', r => { const [a, c, x] = [r.i(2, 9), r.i(2, 15), r.i(1, 40)], b = c * c - a * x; return b === 0 || Math.abs(b) > 90 ? null : [a, b, c, x]; }, (a, b, c, x) => ({
  p: `¿Qué valor de ~x~ satisface ${m(`\\sqrt{${lin(a, b)}} = ${c}`)}?`, ...nums(x, conSigno([(c - b) / a, (c * c + b) / a, (2 * c - b) / a, c * c - b, x + c])), env: { x },
  s: [`Eleva ambos lados al cuadrado: ${m(`${lin(a, b)} = ${c * c}`)}.`, `${b < 0 ? 'Suma' : 'Resta'} ${Math.abs(b)}: ${m(`${co(a, 'x')} = ${a * x}`)}.`, `Divide entre ${a}: ${m(`x = ${x}`)}.`, `Comprueba: ${m(`\\sqrt{${a} \\cdot ${x} ${signo(b)}} = \\sqrt{${c * c}}`)}, que es ${c}.`],
  h: ['La x está dentro de una raíz cuadrada. ¿Qué operación deshace la raíz?', 'Eleva al cuadrado los dos lados. ¿Cómo queda el lado derecho?', 'Ya no hay raíz. ¿Qué quitas primero, lo que suma o lo que multiplica a x?'] }));
tipo('A08', 1, 'Problemas con costo fijo', r => [r.i(0, 4), r.i(5, 60), r.i(2, 15), r.i(3, 30)], (k, f, u, n) => { const P = PLANES[k]; return {
  p: `${P[0]} $${f} ${P[1]} y $${u} ${P[2]}. Si el total fue de $${f + u * n}, ¿cuántas ${P[3]}?`.replace('cuántas invitados', 'cuántos invitados'), ...nums(n, [(f + u * n) / u, (2 * f + u * n) / u, u * n, n + u]), env: { n },
  s: [`Sea ~n~ la cantidad: ${m(`${f} + ${u}n = ${f + u * n}`)}.`, `Resta el cargo fijo: ${m(`${u}n = ${u * n}`)}.`, `Divide entre ${u}: ${m(`n = ${n}`)}.`],
  h: ['Hay una parte fija y otra que depende de la cantidad. ¿Cuál se paga una sola vez?', 'Quita del total la parte fija. ¿Qué representa lo que queda?', 'Sabes cuánto cuesta cada unidad y cuánto se pagó por todas. ¿Qué operación te da la cantidad?'] }; });

// B. Rectas y sistemas
tipo('B01', 1, 'Pendiente entre dos puntos', r => [r.nz(-8, 8), r.i(-8, 8), r.i(-9, 9), r.i(2, 7)], (k, x, y, d) => {
  const X = x + d, Y = y + k * d;
  return { p: `¿Cuál es la pendiente de la recta que pasa por ${m(pt(x, y))} y ${m(pt(X, Y))}?`, ...nums(k, conSigno([-k, k * d, d, k + d])), env: { m: k },
    s: [`Cambio en ~y~: ${m(`${Y} - ${pa(y)} = ${Y - y}`)}.`, `Cambio en ~x~: ${m(`${X} - ${pa(x)} = ${d}`)}.`, `Divide: ${m(`m = ${Y - y} \\div ${d} = ${k}`)}.`],
    h: ['La pendiente compara el cambio vertical con el horizontal. ¿Cuánto cambia y?', 'Resta las coordenadas x en el mismo orden. ¿Cuánto cambia x?', 'Divide el cambio en y entre el cambio en x. ¿La recta sube o baja?'] };
});
tipo('B02', 2, 'Pendiente en forma de fracción', r => { const [a, b, x, y] = [r.nz(-9, 9), r.i(2, 9), r.i(-7, 7), r.i(-7, 7)]; return mcd(a, b) > 1 || Math.abs(a) === 1 && b === 1 || Math.abs(a) === b ? null : [a, b, x, y]; }, (a, b, x, y) => ({
  p: `Una recta pasa por ${m(pt(x, y))} y ${m(pt(x + b, y + a))}. ¿Cuál es su pendiente?`, ...textos(m(frac(a, b)), [m(frac(b, a)), m(frac(-a, b)), m(frac(-b, a)), m(frac(a + b, b))]), env: { m: a / b },
  s: [`Cambio en ~y~: ${m(`${y + a} - ${pa(y)} = ${a}`)}.`, `Cambio en ~x~: ${m(`${x + b} - ${pa(x)} = ${b}`)}.`, `Pendiente: ${m(`m = ${frac(a, b)}`)}.`],
  h: ['¿Qué va arriba en la pendiente, el cambio en y o el cambio en x?', 'Resta las coordenadas de los puntos en el mismo orden. ¿Qué cambios obtienes?', 'Escribe la división como fracción y cuida el signo. ¿Se puede simplificar?'] }));
tipo('B03', 2, 'Sistemas por eliminación', r => { const [a, x, y] = [r.i(2, 7), r.nz(-9, 12), r.nz(-9, 12)]; return x === y ? null : [a, x, y]; }, (a, x, y) => ({
  p: `Si ${m(`x + y = ${x + y}`)} y ${m(`${a}x - y = ${a * x - y}`)}, ¿cuál es el valor de ~x~?`, ...nums(x, conSigno([y, (a + 1) * x, x + y, -x])), env: { x, y },
  s: [`Suma las ecuaciones para eliminar ~y~: ${m(`${a + 1}x = ${(a + 1) * x}`)}.`, `Divide entre ${a + 1}: ${m(`x = ${x}`)}.`, `Para comprobar, ${m(`y = ${x + y} - ${pa(x)}`)}, o sea, ${m(`y = ${y}`)}.`],
  h: ['Compara los signos de y en las dos ecuaciones. ¿Qué pasa si las sumas?', 'Al sumar desaparece una variable. ¿Qué ecuación te queda?', 'Queda un número multiplicando a x. ¿Qué operación usas para dejarla sola?'] }));
tipo('B04', 3, 'Sistemas con multiplicación', r => { const [a, b, d, e, x, y] = [r.i(2, 6), r.i(2, 6), r.i(1, 6), r.i(1, 6), r.nz(-7, 9), r.nz(-7, 9)]; return a * e - b * d < 1 || x + y === 0 ? null : [a, b, d, e, x, y]; }, (a, b, d, e, x, y) => {
  const c = a * x + b * y, f = d * x + e * y, D = a * e - b * d;
  return { p: `Si ${m(`${a}x + ${b}y = ${c}`)} y ${m(`${co(d, 'x')} + ${co(e, 'y')} = ${f}`)}, ¿cuál es el valor de ~x + y~?`, ...nums(x + y, conSigno([x, y, x - y, x * y, -(x + y)])), env: { x, y },
    s: [`Multiplica la primera ecuación por ${e} y la segunda por ${b}: ${m(`${a * e}x + ${b * e}y = ${c * e}`)} y ${m(`${b * d}x + ${b * e}y = ${f * b}`)}.`, `Resta para eliminar ~y~: ${m(`${co(D, 'x')} = ${D * x}`)}, así que ${m(`x = ${x}`)}.`, `Sustituye en la primera: ${m(`${b}y = ${c} - ${pa(a * x)}`)}, así que ${m(`y = ${y}`)}.`, `Suma: ${m(`x + y = ${x + y}`)}.`],
    h: ['Escoge una variable para eliminar. ¿Por qué número multiplicarías cada ecuación para que sus coeficientes sean iguales?', 'Con coeficientes iguales, resta las ecuaciones. ¿Qué variable desaparece?', 'Cuando tengas una variable, sustituye para hallar la otra. ¿Qué te pide la pregunta al final?'] };
});
tipo('B05', 1, 'Intercepto en y', r => { const [k, x, b] = [r.nz(-7, 7), r.nz(-8, 8), r.nz(-15, 15)]; return [k, x, b]; }, (k, x, b) => ({
  p: `Una recta tiene pendiente ${m(k)} y pasa por ${m(pt(x, k * x + b))}. ¿En qué valor de ~y~ cruza el eje ~y~?`, ...nums(b, conSigno([2 * k * x + b, -b, k * x + b, k + b])), env: { b, m: k },
  s: [`Usa ~y = mx + b~ con el punto dado: ${m(`${k * x + b} = ${k} \\cdot ${pa(x)} + b`)}.`, `Multiplica: ${m(`${k * x + b} = ${k * x} + b`)}.`, `Despeja: ${m(`b = ${b}`)}.`],
  h: ['La ecuación y = mx + b tiene el intercepto en una de sus letras. ¿En cuál?', 'Sustituye la pendiente y las coordenadas del punto. ¿Qué letra queda sin conocer?', 'Multiplica la pendiente por x antes de despejar. ¿Qué operación falta?'] }));
tipo('B06', 2, 'Rectas perpendiculares', r => { const [a, b, c] = [r.nz(-9, 9), r.i(2, 9), r.nz(-12, 12)]; return mcd(a, b) > 1 || Math.abs(a) === b ? null : [a, b, c]; }, (a, b, c) => ({
  p: `¿Cuál es la pendiente de una recta perpendicular a ${m(`y = ${frac(a, b)}x ${signo(c)}`)}?`, ...textos(m(frac(-b, a)), [m(frac(b, a)), m(frac(-a, b)), m(frac(a, b))]), env: {},
  s: [`La pendiente de la recta dada es ${m(frac(a, b))}.`, 'La perpendicular tiene el recíproco con el signo opuesto.', `Voltea la fracción y cambia el signo: ${m(frac(-b, a))}.`],
  h: ['Localiza la pendiente en la ecuación dada. ¿Cuál es el número que multiplica a x?', 'Las pendientes de rectas perpendiculares son recíprocas. ¿Qué le haces a la fracción?', 'Falta un detalle además de voltear la fracción. ¿Qué pasa con el signo?'] }));
tipo('B07', 2, 'Problemas de boletos', r => { const [a, b, x, y] = [r.i(6, 20), r.i(2, 12), r.i(5, 60), r.i(5, 60)]; return a <= b || x === y ? null : [a, b, x, y]; }, (a, b, x, y) => ({
  p: `En una función se vendieron ${x + y} boletos: los de adulto a $${a} y los de estudiante a $${b}. Si se recaudaron $${a * x + b * y}, ¿cuántos boletos de adulto se vendieron?`, ...nums(x, [y, Math.round((x + y) / 2), Math.abs(x - y), x + a - b]), env: { x },
  s: [`Sea ~x~ la cantidad de boletos de adulto; los de estudiante son ${m(`${x + y} - x`)}.`, `Plantea el dinero: ${m(`${a}x + ${b}(${x + y} - x) = ${a * x + b * y}`)}.`, `Distribuye y simplifica: ${m(`${co(a - b, 'x')} + ${b * (x + y)} = ${a * x + b * y}`)}.`, `Resta: ${m(`${co(a - b, 'x')} = ${(a - b) * x}`)}, así que ${m(`x = ${x}`)}.`],
  h: ['Llama x a los boletos de adulto. ¿Cómo escribes los de estudiante usando el total de boletos?', 'Multiplica cada cantidad por su precio. ¿A qué es igual la suma?', 'Distribuye y junta los términos con x. ¿Qué ecuación te queda?'] }));

// C. Polinomios y exponentes
tipo('C01', 1, 'Leyes de exponentes', r => { const [a, b, c, k] = [r.i(2, 14), r.i(2, 14), r.i(2, 12), r.i(0, 2)]; return a + b - c < 2 || a + b === c || a * b - c === a + b - c ? null : [a, b, c, k]; }, (a, b, c, k) => { const v = 'xyn'[k]; return {
  p: `Si ${m(v)} no es cero, ¿a qué es igual ${m(`\\frac{${v}^{${a}} \\cdot ${v}^{${b}}}{${v}^{${c}}}`)}?`, ...textos(m(`${v}^{${a + b - c}}`), [m(`${v}^{${a + b + c}}`), m(`${v}^{${a * b - c > 1 ? a * b - c : a * b + c}}`), m(`${v}^{${a + b}}`), m(`${v}^{${a + b - c + 1}}`)]), env: { [v]: 1.1 },
  s: [`Al multiplicar potencias de la misma base, suma los exponentes: ${m(`${v}^{${a}} \\cdot ${v}^{${b}} = ${v}^{${a + b}}`)}.`, `Al dividir, resta los exponentes: ${m(`${a + b} - ${c} = ${a + b - c}`)}.`, `Resultado: ${m(`${v}^{${a + b - c}}`)}.`],
  h: ['Todas las potencias tienen la misma base. ¿Qué haces con los exponentes al multiplicar?', 'Simplifica primero el numerador. ¿Qué exponente queda arriba?', 'Ahora divides potencias de la misma base. ¿Sumas o restas los exponentes?'] }; });
tipo('C02', 1, 'Multiplicar binomios', r => { const [a, b] = [r.nz(-15, 15), r.nz(-15, 15)]; return a + b === 0 || a * b === a + b || Math.abs(a) === Math.abs(b) || a > b ? null : [a, b]; }, (a, b) => ({
  p: `¿Cuál expresión es equivalente a ${m(`(${lin(1, a)})(${lin(1, b)})`)}?`, ...textos(m(pol(1, a + b, a * b)), [m(pol(1, a * b, a + b)), m(pol(1, -(a + b), a * b)), m(pol(1, a + b, -a * b)), m(pol(1, 0, a * b))]), env: { x: 1.7 },
  s: [`Multiplica cada término: ${m(`(${lin(1, a)})(${lin(1, b)}) = x^2 ${mas(co(b, 'x'))} ${mas(co(a, 'x'))} ${signo(a * b)}`)}.`, `Junta los términos con ~x~: ${m(`${co(b, 'x')} ${mas(co(a, 'x'))} = ${co(a + b, 'x')}`)}.`, `Resultado: ${m(pol(1, a + b, a * b))}.`],
  h: ['Cada término del primer paréntesis multiplica a los dos del segundo. ¿Cuántos productos salen?', 'Dos de esos productos tienen x. ¿Cómo los juntas?', 'Mira los números sin x. ¿Se suman o se multiplican?'] }));
tipo('C03', 2, 'Ecuaciones cuadráticas', r => { const [a, b, k] = [r.nz(-15, 15), r.nz(-15, 15), r.i(0, 1)]; return a <= b || a + b === 0 ? null : [a, b, k]; }, (a, b, k) => { const c = k ? a : b; return {
  p: `¿Cuál es la solución ${k ? 'mayor' : 'menor'} de ${m(`${pol(1, -(a + b), a * b)} = 0`)}?`, ...nums(c, conSigno([-c, k ? b : a, k ? -b : -a, a + b])), env: {},
  s: [`Busca dos números con producto ${m(a * b)} y suma ${m(-(a + b))}: son ${m(-a)} y ${m(-b)}.`, `Factoriza: la ecuación equivale a ${m(`(${lin(1, -a)})(${lin(1, -b)}) = 0`)}.`, `Iguala cada factor a cero: las soluciones son ${m(a)} y ${m(b)}.`, `La ${k ? 'mayor' : 'menor'} es ${m(c)}.`],
  h: ['Intenta factorizar. ¿Qué dos números tienen como producto el último término y como suma el coeficiente de x?', 'Escribe los dos factores e iguala cada uno a cero. ¿Qué signo tiene cada solución?', `Compara las dos soluciones. ¿Cuál es la ${k ? 'mayor' : 'menor'}?`] }; });
tipo('C04', 3, 'Factorizar trinomios', r => { const [a, b, c] = [r.i(2, 5), r.nz(-9, 9), r.nz(-9, 9)]; return mcd(a, b) > 1 || b + a * c === 0 || b === c || b === -c ? null : [a, b, c]; }, (a, b, c) => { const f = (p, q) => m(`(${lin(a, p)})(${lin(1, q)})`); return {
  p: `¿Cuál es la factorización de ${m(pol(a, b + a * c, b * c))}?`, ...textos(f(b, c), [f(-b, -c), f(c, b), f(-c, -b), f(b, -c)].filter(o => o !== f(b, c))), env: { x: 1.7 },
  s: [`Busca dos números con producto ${m(`${a} \\cdot ${pa(b * c)} = ${a * b * c}`)} y suma ${m(b + a * c)}: son ${m(a * c)} y ${m(b)}.`, `Separa el término del medio: ${m(`${pol(a, b + a * c, b * c)} = ${co(a, 'x^2')} ${mas(co(a * c, 'x'))} ${mas(co(b, 'x'))} ${signo(b * c)}`)}.`, `Agrupa y saca el factor común: ${m(`(${lin(a, b)})(${lin(1, c)})`)}.`],
  h: ['Multiplica el primer coeficiente por el último número. ¿Qué dos números tienen ese producto y suman el coeficiente del medio?', 'Usa esos dos números para separar el término del medio. ¿Qué factor común ves en cada pareja?', 'Para comprobar, multiplica los factores que escogiste. ¿Regresas al trinomio original?'] }; });
tipo('C05', 2, 'Potencia de un producto', r => { const [a, p, q, n] = [r.i(2, 9), r.i(2, 12), r.i(1, 12), r.i(2, 3)]; return p * n === p + n || a * n === a ** n ? null : [a, p, q, n]; }, (a, p, q, n) => { const f = (k, i, j) => m(`${k}x^{${i}}y^{${j}}`); return {
  p: `¿A qué es igual ${m(`(${a}x^{${p}}y^{${q}})^{${n}}`)}?`.replaceAll('y^{1}', 'y'), ...textos(f(a ** n, p * n, q * n), [f(a * n, p * n, q * n), f(a ** n, p + n, q + n), f(a, p * n, q * n), f(a * n, p + n, q + n)]), env: { x: 1.05, y: 1.1 },
  s: [`El exponente de afuera afecta a cada factor. Primero el número: ${m(`${a}^{${n}} = ${a ** n}`)}.`, `Multiplica los exponentes de ~x~: ${m(`${p} \\cdot ${n} = ${p * n}`)}.`, `Multiplica los de ~y~: ${m(`${q} \\cdot ${n} = ${q * n}`)}.`, `Resultado: ${f(a ** n, p * n, q * n)}.`],
  h: ['El exponente de afuera afecta a todo lo que está en el paréntesis. ¿También al número?', 'Eleva el coeficiente a esa potencia. ¿Es lo mismo que multiplicarlo por el exponente?', 'Para elevar una potencia a otra, ¿sumas o multiplicas los exponentes?'] }; });
tipo('C06', 3, 'Discriminante', r => { const [a, b, c] = [r.i(1, 6), r.nz(-12, 12), r.nz(-9, 9)]; return [a, b, c]; }, (a, b, c) => { const D = b * b - 4 * a * c; return {
  p: `¿Cuál es el valor del discriminante de ${m(`${pol(a, b, c)} = 0`)}?`, ...nums(D, conSigno([b * b + 4 * a * c, -b * b - 4 * a * c, b * b - a * c, 2 * b - 4 * a * c])), env: {},
  s: [`El discriminante es ~b^2 - 4ac~, con ${m(`a = ${a}`)}, ${m(`b = ${b}`)} y ${m(`c = ${c}`)}.`.replace(/~a = (-?\d+)~, ~b = (-?\d+)~ y ~c = (-?\d+)~/, 'los coeficientes ~$1~, ~$2~ y ~$3~'), `Sustituye: ${m(`${pa(b)}^2 - 4 \\cdot ${a} \\cdot ${pa(c)}`)}.`, `Calcula: ${m(`${b * b} - ${pa(4 * a * c)} = ${D}`)}.`],
  h: ['El discriminante es la parte de la fórmula cuadrática que está dentro de la raíz. ¿Recuerdas la expresión?', 'Identifica los tres coeficientes con sus signos. ¿Cuál es cada uno?', 'Calcula por separado el cuadrado y el producto. ¿Qué signo tiene ese producto?'] }; });
tipo('C07', 2, 'Restar polinomios', r => { const v = [r.i(2, 9), r.nz(-9, 9), r.nz(-9, 9), r.i(1, 8), r.nz(-9, 9), r.nz(-9, 9)]; return v[0] <= v[3] || v[1] === v[4] || v[2] === v[5] ? null : v; }, (a, b, c, d, e, f) => ({
  p: `¿A qué es igual ${m(`(${pol(a, b, c)}) - (${pol(d, e, f)})`)}?`, ...textos(m(pol(a - d, b - e, c - f)), [m(pol(a - d, b + e, c + f)), m(pol(a + d, b + e, c + f)), m(pol(a - d, b - e, c + f)), m(pol(a - d, b + e, c - f))]), env: { x: 1.7 },
  s: ['Reparte el signo menos a cada término del segundo paréntesis.', `Términos con ~x^2~: ${m(`${a} - ${d} = ${a - d}`)}.`, `Términos con ~x~: ${m(`${b} - ${pa(e)} = ${b - e}`)}.`, `Números: ${m(`${c} - ${pa(f)} = ${c - f}`)}.`, `Resultado: ${m(pol(a - d, b - e, c - f))}.`],
  h: ['El signo menos afecta a todo el segundo paréntesis. ¿Qué le pasa al signo de cada término?', 'Junta solo los términos semejantes. ¿Cuáles tienen x al cuadrado?', 'Repite con los términos que tienen x y con los números solos. ¿Qué signo lleva cada uno?'] }));

// D. Funciones, razones y patrones
tipo('D01', 1, 'Evaluar funciones', r => { const v = [r.i(1, 5), r.nz(-9, 9), r.nz(-12, 12), r.nz(-6, 6)]; return v; }, (a, b, c, k) => { const R = a * k * k + b * k + c; return {
  p: `Si ${m(`f(x) = ${pol(a, b, c)}`)}, ¿cuánto es ${m(`f(${k})`)}?`, ...nums(R, conSigno([-a * k * k + b * k + c, a * k * k - b * k + c, 2 * a * k + b * k + c, a * k * k + b * k - c])), env: {},
  s: [`Sustituye ~x~ por ${m(k)}: ${m(`${a === 1 ? '' : a + ' \\cdot '}${pa(k)}^2 ${signo(b)} \\cdot ${pa(k)} ${signo(c)}`)}.`, `Calcula cada término: ${m(`${a} \\cdot ${pa(k)}^2 = ${a * k * k}`)} y ${m(`${b} \\cdot ${pa(k)} = ${b * k}`)}.`, `Suma: ${m(`${a * k * k} ${signo(b * k)} ${signo(c)} = ${R}`)}.`],
  h: ['Cambia cada x por el valor dado y ponlo entre paréntesis. ¿Cómo queda la expresión?', 'Resuelve primero el exponente. ¿Qué signo tiene el resultado?', 'Calcula los demás términos cuidando los signos. ¿Qué obtienes al sumarlos?'] }; });
tipo('D02', 2, 'Composición de funciones', r => { const v = [r.i(2, 7), r.nz(-9, 9), r.i(2, 7), r.nz(-9, 9), r.nz(-6, 6)]; return v[2] * v[4] + v[3] === 0 || v[2] * v[4] + v[3] === v[4] ? null : v; }, (a, b, c, d, k) => { const g = c * k + d, R = a * g + b; return {
  p: `Si ${m(`f(x) = ${lin(a, b)}`)} y ${m(`g(x) = ${lin(c, d)}`)}, ¿cuánto es ${m(`f(g(${k}))`)}?`, ...nums(R, conSigno([c * (a * k + b) + d, (a * k + b) * g, a * k + b + g, g])), env: {},
  s: [`Empieza por la función de adentro: ${m(`${c} \\cdot ${pa(k)} ${signo(d)} = ${g}`)}.`, `Usa ese resultado en ~f~: ${m(`${a} \\cdot ${pa(g)} ${signo(b)} = ${R}`)}.`, `Por lo tanto, el valor es ${m(R)}.`],
  h: ['En una composición se trabaja de adentro hacia afuera. ¿Qué función va primero?', 'Evalúa la función de adentro con el valor dado. ¿Qué obtienes?', 'Ese resultado entra ahora en la función f. ¿Dónde lo sustituyes?'] }; });
tipo('D03', 1, 'Secuencias aritméticas', r => [r.i(-20, 40), r.nz(-9, 12), r.i(10, 60)], (a, d, n) => ({
  p: `En la secuencia aritmética ${m(`${a}, ${a + d}, ${a + 2 * d}, ${a + 3 * d}`)}, …, ¿cuál es el término número ${n}?`, ...nums(a + (n - 1) * d, conSigno([a + n * d, a + (n - 2) * d, n * d, a * n + d])), env: {},
  s: [`La diferencia común es ${m(`${a + d} - ${pa(a)} = ${d}`)}.`, `Para llegar al término ${n} se suma esa diferencia ${n - 1} veces.`, `Calcula: ${m(`${a} + ${n - 1} \\cdot ${pa(d)} = ${a + (n - 1) * d}`)}.`],
  h: ['Compara cada término con el siguiente. ¿Cuánto cambia cada vez?', 'Para llegar al segundo término haces un solo cambio. ¿Cuántos cambios hacen falta para el que te piden?', 'Parte del primer término y añade todos esos cambios. ¿Qué expresión lo calcula?'] }));
tipo('D04', 2, 'Secuencias geométricas', r => { const [a, q, n] = [r.i(1, 60), r.i(2, 5), r.i(5, 8)]; return a * q ** (n - 1) > 100000 ? null : [a, q, n]; }, (a, q, n) => ({
  p: `En la secuencia geométrica ${m(`${a}, ${a * q}, ${a * q * q}`)}, …, ¿cuál es el término número ${n}?`, ...nums(a * q ** (n - 1), [a * q ** n, a * q ** (n - 2), a + (n - 1) * (a * q - a), a * q * (n - 1)]), env: {},
  s: [`La razón común es ${m(`${a * q} \\div ${a} = ${q}`)}.`, `Para llegar al término ${n} se multiplica por ${q} un total de ${n - 1} veces.`, `Calcula: ${m(`${a} \\cdot ${q}^{${n - 1}} = ${a * q ** (n - 1)}`)}.`],
  h: ['Divide un término entre el anterior. ¿Por qué número se multiplica cada vez?', '¿Cuántas veces multiplicas para ir del primer término al que te piden?', 'Una multiplicación repetida se escribe con un exponente. ¿Qué expresión te da el término?'] }));
tipo('D05', 1, 'Porcentaje de una cantidad', r => { const [p, n] = [r.i(1, 19) * 5, r.i(2, 60) * 20]; return p * n / 100 === p || p * n / 100 === n ? null : [p, n]; }, (p, n) => ({
  p: `¿Cuánto es el ${p}% de ${n}?`, ...nums(p * n / 100, [n - p * n / 100, p * n / 1000, n - p, p * n / 10]), env: {},
  s: [`Escribe ${p}% como decimal: ${m(`${p} \\div 100 = ${p / 100}`)}.`, `Multiplica por la cantidad: ${m(`${p / 100} \\cdot ${n} = ${p * n / 100}`)}.`, `Resultado: ${m(p * n / 100)}.`],
  h: ['Por ciento significa «de cada cien». ¿Cómo escribes ese porcentaje como decimal?', 'La palabra «de» indica una operación entre el decimal y la cantidad. ¿Cuál?', 'Estima para comprobar. ¿El resultado debe ser mayor o menor que la mitad de la cantidad?'] }));
tipo('D06', 2, 'Precio original con descuento', r => { const [d, p] = [r.i(1, 14) * 5, r.i(2, 50) * 5]; const f = p * (100 - d) / 100; return Number.isInteger(f * 100) && Number.isInteger(f * (100 + d)) ? [d, p] : null; }, (d, p) => { const f = p * (100 - d) / 100; return {
  p: `Después de un descuento de ${d}%, un artículo cuesta ${usd(f)}, sin incluir impuestos. ¿Cuál era el precio original?`, ...nums(p, [f * (100 + d) / 100, f + d, p + 5, p - 5, p + 10], usd), env: { p },
  s: [`Tras el descuento queda el ${m(`100 - ${d} = ${100 - d}`)} por ciento del precio.`, `Si ~p~ es el precio original, ${m(`${(100 - d) / 100}p = ${f.toFixed(2)}`)}.`, `Divide: ${m(`p = ${f.toFixed(2)} \\div ${(100 - d) / 100}`)}, o sea, ${usd(p)}.`],
  h: ['El precio rebajado no es el descuento. ¿Qué por ciento del precio original se paga?', 'Escribe ese por ciento como decimal y multiplícalo por el precio original p. ¿A qué es igual?', 'Para hallar el precio original, deshaz esa multiplicación. ¿Qué operación usas?'] }; });
tipo('D07', 2, 'Porcentaje de cambio', r => { const [p, a, k] = [r.i(1, 19) * 5, r.i(2, 60) * 10, r.i(0, 1)]; return Number.isInteger(a * p / 100) ? [p, a, k] : null; }, (p, a, k) => { const q = a * p / 100, b = k ? a + q : a - q, [que, sube, baja] = [['La matrícula de un club', 'subió', 'bajó'], ['La asistencia a un taller', 'aumentó', 'disminuyó'], ['La venta diaria de una tienda', 'aumentó', 'disminuyó']][a / 10 % 3]; return {
  p: `${que} ${k ? sube : baja} de ${a} a ${b}. ¿Cuál fue el porcentaje de ${k ? 'aumento' : 'disminución'}?`, ...nums(p, [Math.round(q / b * 100), q, 100 - p, p + 5, p - 5, p + 10].filter(x => x !== p), x => m(x + '\\%').replace('\\%', '%')), env: {},
  s: [`Halla el cambio: ${m(k ? `${b} - ${a} = ${q}` : `${a} - ${b} = ${q}`)}.`, `Divide entre la cantidad inicial: ${m(`${q} \\div ${a} = ${p / 100}`)}.`, `Multiplica por 100: el porcentaje es ${p}%.`],
  h: ['Halla cuánto cambió la cantidad. ¿Qué operación usas?', 'El cambio se compara con una de las dos cantidades. ¿Con la inicial o con la final?', 'Divide y convierte el decimal a porcentaje. ¿Por cuánto multiplicas?'] }; });
tipo('D08', 1, 'Proporción directa', r => { const [k, a, u, c] = [r.i(0, 5), r.i(2, 9), r.i(2, 15), r.i(3, 25)]; return a === c ? null : [k, a, u, c]; }, (k, a, u, c) => ({
  p: `Si ${a} ${OBJ[k][0]} ${OBJ[k][1]} $${a * u}, ¿cuánto ${OBJ[k][1]} ${c} ${OBJ[k][0]} al mismo precio?`, ...nums(u * c, [a * u + c - a, a * u + c, a * c, u * c + u].filter(x => x > 0), x => '$' + x), env: {},
  s: [`Halla el precio de cada unidad: ${m(`${a * u} \\div ${a} = ${u}`)} dólares.`, `Multiplica por ${c}: ${m(`${u} \\cdot ${c} = ${u * c}`)}.`, `El costo es $${u * c}.`],
  h: ['Si supieras el costo de una sola unidad, sería más fácil. ¿Cómo lo hallas?', 'Divide el costo entre la cantidad de unidades. ¿Qué representa ese número?', 'Con el costo de una unidad, ¿qué operación te da el costo de la nueva cantidad?'] }));
tipo('D09', 2, 'Proporción inversa', r => { const [k, a, d, c] = [r.i(0, 4), r.i(2, 12), r.i(3, 24), r.i(2, 15)]; return a === c || a * d % c || a * d / c < 2 || a * d / c === c || a * d / c === a ? null : [k, a, d, c]; }, (k, a, d, c) => ({
  p: `Trabajando al mismo ritmo, ${a} ${TRABAJO[k][0]} ${TRABAJO[k][1]} en ${d} horas. ¿Cuántas horas tardarían ${c} ${TRABAJO[k][0]}?`, ...nums(a * d / c, [d * c / a, Math.abs(d - (c - a)), d + c - a, a * d / c + c]), env: {},
  s: [`Con ${c > a ? 'más' : 'menos'} ${TRABAJO[k][0]} se tarda ${c > a ? 'menos' : 'más'}: la relación es inversa.`, `El trabajo total es ${m(`${a} \\cdot ${d} = ${a * d}`)} horas de trabajo.`, `Reparte ese total: ${m(`${a * d} \\div ${c} = ${a * d / c}`)} horas.`],
  h: ['Piensa si se tardará más o menos tiempo que antes. ¿Por qué?', 'Calcula el trabajo total, contando las horas de todos juntos. ¿Qué operación usas?', 'Reparte ese trabajo total entre la nueva cantidad. ¿Qué operación hace falta?'] }));
tipo('D10', 3, 'Promedio con dato desconocido', r => { const v = [r.i(60, 100), r.i(60, 100), r.i(60, 100), r.i(70, 95)], x = 4 * v[3] - v[0] - v[1] - v[2]; return x < 50 || x > 100 || v.includes(x) ? null : v; }, (a, b, c, q) => { const x = 4 * q - a - b - c, s = a + b + c; return {
  p: `Una estudiante sacó ${a}, ${b} y ${c} en tres pruebas. ¿Qué nota necesita en la cuarta para que su promedio sea ${q}?`, ...nums(x, [q, Math.round(s / 3), 4 * q - s + 4, x - 5, Math.round((s + q) / 4)]), env: { x },
  s: [`Para un promedio de ${q} en 4 pruebas, el total debe ser ${m(`4 \\cdot ${q} = ${4 * q}`)}.`, `Suma lo que ya tiene: ${m(`${a} + ${b} + ${c} = ${s}`)}.`, `Resta: ${m(`x = ${4 * q} - ${s}`)}, así que necesita ${m(x)}.`],
  h: ['El promedio sale de dividir una suma entre la cantidad de pruebas. ¿Cuántos puntos en total hacen falta para ese promedio?', 'Suma las notas que ya tiene. ¿Cuánto llevas acumulado?', 'Compara el total que hace falta con lo acumulado. ¿Qué operación te da la nota que falta?'] }; });

// E. Ángulos y triángulos
tipo('E01', 1, 'Tercer ángulo de un triángulo', r => { const [a, b] = [r.i(15, 110), r.i(15, 110)], c = 180 - a - b; return a < b || c < 12 || c === a || c === b ? null : [a, b]; }, (a, b) => { const c = 180 - a - b; return {
  p: `Dos ángulos de un triángulo miden ${a}° y ${b}°. ¿Cuánto mide el tercero?`, ...nums(c, [180 - a, 180 - b, a + b, c + 10, c - 10], x => m(x + '°')), env: {},
  s: ['Los ángulos interiores de un triángulo suman 180°.', `Suma los conocidos: ${m(`${a} + ${b} = ${a + b}`)}.`, `Resta: ${m(`180 - ${a + b} = ${c}`)}. El tercer ángulo mide ${c}°.`],
  h: ['Los tres ángulos interiores de un triángulo tienen una suma fija. ¿Cuál es?', 'Suma los dos ángulos que conoces. ¿Cuánto llevas?', 'Compara esa suma con el total de un triángulo. ¿Qué operación te da lo que falta?'] }; });
tipo('E02', 2, 'Ángulos con expresiones', r => { const [a, b, x] = [r.i(5, 70), r.i(5, 70), 0]; const s = 180 - a - b; return a >= b || s % 3 || s / 3 < 15 || [a, b].includes(s / 3) ? null : [a, b, s / 3]; }, (a, b, x) => ({
  p: `Los ángulos de un triángulo miden ~x~, ${m(`x + ${a}`)} y ${m(`x + ${b}`)} grados. ¿Cuánto mide el ángulo mayor?`, ...nums(x + b, [x, x + a, 60 + b, 180 - x - b, x + a + b], v => m(v + '°')), env: { x },
  s: [`Los ángulos suman 180°: ${m(`3x + ${a + b} = 180`)}.`, `Resta ${a + b}: ${m(`3x = ${3 * x}`)}, así que ${m(`x = ${x}`)}.`, `El ángulo mayor es ${m(`x + ${b} = ${x + b}`)}, o sea, ${x + b}°.`],
  h: ['Suma las tres expresiones. ¿A cuánto debe ser igual esa suma en un triángulo?', 'Junta las x y los números, y despeja. ¿Qué operación va primero?', 'Hallar x todavía no contesta la pregunta. ¿Cuál de las tres expresiones es la mayor?'] }));
tipo('E03', 2, 'Teorema de Pitágoras', r => { const [i, k, q] = [r.i(0, 6), r.i(1, 25), r.i(0, 2)]; return TERNAS[i][2] * k > 260 ? null : [...TERNAS[i].map(x => x * k), q]; }, (a, b, c, q) => {
  const [p, o, u, v] = q === 0 ? [`Los catetos de un triángulo rectángulo miden ${a} cm y ${b} cm. ¿Cuánto mide la hipotenusa?`, c, a, b] : q === 1 ? [`La hipotenusa de un triángulo rectángulo mide ${c} cm y un cateto mide ${a} cm. ¿Cuánto mide el otro cateto?`, b, c, a] : [`Una rampa de ${c} pies cubre una distancia horizontal de ${b} pies. ¿Qué altura alcanza?`, a, c, b];
  const op = q ? '-' : '+', un = q === 2 ? 'pies' : 'cm';
  return { p, ...nums(o, [q ? u - v : u + v, Math.round(Math.sqrt(q ? u * u + v * v : Math.abs(u * u - v * v))), o + 2, o - 1, o + 4], x => `${m(x)} ${un}`), env: { x: o },
    s: [q ? 'La hipotenusa es conocida, así que se restan los cuadrados.' : 'La hipotenusa al cuadrado es la suma de los cuadrados de los catetos.', `Plantea: ${m(`x^2 = ${u}^2 ${op} ${v}^2`)}.`, `Calcula: ${m(`x^2 = ${u * u} ${op} ${v * v}`)}, así que ${m(`x^2 = ${o * o}`)}.`, `Saca la raíz positiva: ${m(`x = ${o}`)} ${un}.`],
    h: ['Haz un dibujo y marca el ángulo recto. ¿Qué lado es la hipotenusa?', 'Escribe el teorema de Pitágoras con los datos. ¿Se suman o se restan los cuadrados que conoces?', 'Ya tienes el cuadrado del lado que buscas. ¿Qué operación falta?'] };
});
tipo('E04', 1, 'Ángulos suplementarios', r => { const [a, b, c, d, k] = [r.i(1, 7), r.i(2, 40), r.i(1, 7), r.i(2, 40), r.i(0, 1)], s = 180 - b - d; return s % (a + c) || s / (a + c) < 5 || a + c < 2 ? null : [a, b, c, d, k]; }, (a, b, c, d, k) => { const x = (180 - b - d) / (a + c); return {
  p: `${k ? 'Dos ángulos forman una línea recta' : 'Dos ángulos son suplementarios'}. Miden ${m(`${lin(a, b)}`)} y ${m(`${lin(c, d)}`)} grados. ¿Cuál es el valor de ~x~?`, ...nums(x, [a !== c ? (d - b) / (a - c) : NaN, 180 / (a + c), (90 - b - d) / (a + c), a * x + b, x + 5, x - 3]), env: { x },
  s: [`Los ángulos suplementarios suman 180°: ${m(`${lin(a, b)} + ${lin(c, d)} = 180`)}.`, `Simplifica: ${m(`${a + c}x + ${b + d} = 180`)}.`, `Resta ${b + d}: ${m(`${a + c}x = ${(a + c) * x}`)}.`, `Divide entre ${a + c}: ${m(`x = ${x}`)}.`],
  h: ['Juntos forman un ángulo llano. ¿Cuántos grados suman?', 'Suma las dos expresiones e iguálalas a ese total. ¿Cómo queda al juntar términos semejantes?', 'Despeja la x en dos pasos. ¿Qué quitas primero?'] }; });
tipo('E05', 2, 'Triángulos semejantes', r => { const [a, b, p, q] = [r.i(3, 15), r.i(3, 15), r.i(1, 5), r.i(1, 5)]; return a >= b || p === q || mcd(p, q) > 1 || a * p % q || b * p % q || a * p / q < 2 ? null : [a, b, p, q]; }, (a, b, p, q) => { const A = a * p / q, B = b * p / q; return {
  p: `Dos triángulos son semejantes. Los lados del primero miden ${a} y ${b}. En el segundo, el lado que corresponde al de ${a} mide ${A}. ¿Cuánto mide el lado que corresponde al de ${b}?`, ...nums(B, [b + A - a, a * b / A, A + b, B + 2, B - 1].filter(x => x > 0)), env: { x: B },
  s: [`Los lados correspondientes son proporcionales: ${m(`\\frac{${a}}{${A}} = \\frac{${b}}{x}`)}.`, `Multiplica en cruz: ${m(`${a}x = ${A * b}`)}.`, `Divide entre ${a}: ${m(`x = ${B}`)}.`],
  h: ['En triángulos semejantes los lados correspondientes son proporcionales. ¿Qué parejas de lados se corresponden?', 'Escribe una razón por cada pareja, en el mismo orden. ¿Cómo queda la proporción?', 'Multiplica en cruz. ¿Qué ecuación resulta?'] }; });
tipo('E06', 3, 'Triángulos especiales', r => [r.i(2, 160), r.i(0, 3)], (k, q) => {
  const R = `${k}\\sqrt{${q < 2 ? 3 : 2}}`;
  const [p, s2] = [[`En un triángulo de 30°, 60° y 90°, la hipotenusa mide ${2 * k}. ¿Cuánto mide el lado opuesto al ángulo de 60°?`, `El lado opuesto a 30° es la mitad de la hipotenusa: ${m(`${2 * k} \\div 2 = ${k}`)}.`], [`En un triángulo de 30°, 60° y 90°, el lado opuesto al ángulo de 30° mide ${k}. ¿Cuánto mide el lado opuesto al de 60°?`, `El lado corto es ${k}.`], [`Los catetos de un triángulo de 45°, 45° y 90° miden ${k} cada uno. ¿Cuánto mide la hipotenusa?`, `El cateto es ${k}.`], [`Un cuadrado tiene lados de ${k} cm. ¿Cuántos centímetros mide su diagonal?`, `La diagonal forma dos triángulos de 45°, 45° y 90° con catetos de ${k}.`]][q];
  return { p, ...textos(m(R), [m(`${k}\\sqrt{${q < 2 ? 2 : 3}}`), m(`${2 * k}\\sqrt{${q < 2 ? 3 : 2}}`), m(`${k * 2}${q === 0 ? '\\sqrt{2}' : ''}`), m(`${3 * k}`)]), env: {},
    s: [q < 2 ? 'Los lados están en razón ~1 : \\sqrt{3} : 2~.' : 'Los lados están en razón ~1 : 1 : \\sqrt{2}~.', s2, `Multiplica por ${m(`\\sqrt{${q < 2 ? 3 : 2}}`)}: ${m(R)}.`],
    h: ['Este triángulo tiene una razón fija entre sus lados. ¿La recuerdas?', q === 0 ? 'Halla primero el lado más corto. ¿Qué relación tiene con la hipotenusa?' : 'Identifica qué lado te dieron. ¿Qué lugar ocupa en esa razón?', 'Para llegar al lado que piden se multiplica por una raíz. ¿Cuál corresponde a este triángulo?'] };
});
tipo('E07', 1, 'Ángulo exterior', r => { const [a, b] = [r.i(20, 90), r.i(20, 85)]; return a === b || a + b > 165 || a + b === 90 ? null : [a, b]; }, (a, b) => ({
  p: `Un ángulo exterior de un triángulo mide ${a + b}°. Uno de los ángulos interiores no adyacentes mide ${a}°. ¿Cuánto mide el otro interior no adyacente?`, ...nums(b, [180 - a - b, 180 - a, a + b, b + 10, b - 5], x => m(x + '°')), env: { x: b },
  s: ['El ángulo exterior es igual a la suma de los dos interiores no adyacentes.', `Plantea: ${m(`${a} + x = ${a + b}`)}.`, `Resta: ${m(`x = ${a + b} - ${a}`)}, así que mide ${b}°.`],
  h: ['El ángulo exterior se relaciona con los dos interiores que no lo tocan. ¿Cuál es la relación?', 'Escribe esa relación con una letra para el ángulo que falta. ¿Qué ecuación obtienes?', 'Despeja la letra. ¿Qué operación usas?'] }));

// F. Perímetro, área y volumen
tipo('F01', 2, 'Del perímetro al área', r => { const [a, b] = [r.i(3, 40), r.i(2, 30)]; return a <= b ? null : [a, b]; }, (a, b) => ({
  p: `Un rectángulo tiene un perímetro de ${2 * (a + b)} cm y un largo de ${a} cm. ¿Cuál es su área?`, ...nums(a * b, [a * (2 * (a + b) - a), a * (a + b), 2 * (a + b) * a, a * b + a, a * b - b], x => `${m(x)} cm²`), env: { w: b },
  s: [`La mitad del perímetro es largo más ancho: ${m(`${2 * (a + b)} \\div 2 = ${a + b}`)}.`, `Resta el largo: ${m(`w = ${a + b} - ${a}`)}, así que el ancho es ${b} cm.`, `Área: ${m(`${a} \\cdot ${b} = ${a * b}`)} cm².`],
  h: ['El perímetro suma los cuatro lados. ¿Cuánto suman solo un largo y un ancho?', 'Con esa suma y el largo puedes hallar el ancho. ¿Qué operación usas?', 'Ya tienes las dos medidas. ¿Cómo se calcula el área de un rectángulo?'] }));
tipo('F02', 1, 'Área de triángulos', r => { const [b, h] = [r.i(4, 40), r.i(3, 40)]; return b * h % 2 || b === h ? null : [b, h]; }, (b, h) => ({
  p: `¿Cuál es el área de un triángulo con base de ${b} cm y altura de ${h} cm?`, ...nums(b * h / 2, [b * h, b + h, 2 * (b + h), b * h / 2 + b, b * h / 2 - h], x => `${m(x)} cm²`), env: {},
  s: ['El área de un triángulo es la mitad de base por altura.', `Multiplica: ${m(`${b} \\cdot ${h} = ${b * h}`)}.`, `Divide entre 2: ${m(`${b * h} \\div 2 = ${b * h / 2}`)} cm².`],
  h: ['Un triángulo es la mitad de un rectángulo con la misma base y altura. ¿Qué área tendría ese rectángulo?', '¿Qué operación haces con la base y la altura?', 'No olvides el último paso para pasar del rectángulo al triángulo. ¿Cuál es?'] }));
tipo('F03', 2, 'Altura de un prisma', r => { const [a, b, h] = [r.i(3, 15), r.i(2, 12), r.i(2, 20)]; return a <= b || h === a || h === b ? null : [a, b, h]; }, (a, b, h) => ({
  p: `Una caja rectangular tiene un volumen de ${a * b * h} cm³. Su base mide ${a} cm por ${b} cm. ¿Cuál es su altura?`, ...nums(h, [b * h, a * h, a * b, h + 2, h + a], x => `${m(x)} cm`), env: { h },
  s: [`Área de la base: ${m(`${a} \\cdot ${b} = ${a * b}`)} cm².`, `El volumen es área de la base por altura: ${m(`${a * b}h = ${a * b * h}`)}.`, `Divide: ${m(`h = ${h}`)} cm.`],
  h: ['El volumen de una caja es el área de la base por la altura. ¿Cuál es el área de la base?', 'Escribe la fórmula con una letra para la altura. ¿Qué ecuación obtienes?', 'Deshaz la multiplicación. ¿Qué operación usas?'] }));
tipo('F04', 3, 'Volumen de cilindros', r => [r.i(2, 20), r.i(3, 40), r.i(0, 1)], (r, h, dm) => ({
  p: `¿Cuál es el volumen de un cilindro de ${dm ? `${2 * r} cm de diámetro` : `${r} cm de radio`} y ${h} cm de altura?`, ...textos(m(`${r * r * h}\\pi`) + ' cm³', [2 * r * h, 4 * r * r * h, r * h, r * h * h, r * r * h + r].filter(x => x !== r * r * h).map(x => m(`${x}\\pi`) + ' cm³')), env: {},
  s: [dm ? `El radio es la mitad del diámetro: ${m(`${2 * r} \\div 2 = ${r}`)} cm.` : `El radio es ${r} cm.`, `Área de la base: ${m(`\\pi \\cdot ${r}^2 = ${r * r}\\pi`)} cm².`, `Multiplica por la altura: ${m(`${r * r}\\pi \\cdot ${h} = ${r * r * h}\\pi`)} cm³.`],
  h: [dm ? 'La fórmula usa el radio, pero te dieron el diámetro. ¿Cómo pasas de uno al otro?' : 'La base es un círculo. ¿Qué fórmula da su área?', 'Halla el área de la base circular. ¿Qué haces con el radio antes de multiplicar por π?', 'El volumen es el área de la base por otra medida. ¿Cuál?'] }));
tipo('F05', 2, 'Área de trapecios', r => { const [a, b, h] = [r.i(5, 25), r.i(3, 20), r.i(2, 16)]; return a <= b || (a + b) * h % 2 ? null : [a, b, h]; }, (a, b, h) => { const A = (a + b) * h / 2; return {
  p: `Un trapecio tiene bases de ${a} cm y ${b} cm y una altura de ${h} cm. ¿Cuál es su área?`, ...nums(A, [(a + b) * h, a * h, a * b * h / 2, a + b + h, A + h], x => `${m(x)} cm²`), env: {},
  s: [`Suma las bases: ${m(`${a} + ${b} = ${a + b}`)}.`, `Multiplica por la altura: ${m(`${a + b} \\cdot ${h} = ${(a + b) * h}`)}.`, `Divide entre 2: ${m(`${(a + b) * h} \\div 2 = ${A}`)} cm².`],
  h: ['La fórmula usa el promedio de las dos bases. ¿Qué haces primero con ellas?', 'Multiplica la suma de las bases por otra medida. ¿Cuál?', 'Falta una división para completar la fórmula. ¿Entre qué número?'] }; });
tipo('F06', 3, 'Área de regiones compuestas', r => { const v = [r.i(10, 40), r.i(8, 30), r.i(2, 15), r.i(2, 12), r.i(0, 2)]; return v[0] <= v[1] || v[2] >= v[0] - 2 || v[3] >= v[1] - 2 || v[2] === v[3] ? null : v; }, (a, b, c, d, q) => { const R = a * b - c * d; return {
  p: [`Un patio rectangular mide ${a} m por ${b} m. Adentro hay una piscina rectangular de ${c} m por ${d} m. ¿Cuál es el área del patio sin la piscina?`, `A una cartulina de ${a} m por ${b} m se le recorta un rectángulo de ${c} m por ${d} m. ¿Qué área queda?`, `Una pared de ${a} m por ${b} m tiene una ventana de ${c} m por ${d} m. ¿Qué área hay que pintar si la ventana no se pinta?`][q], ...nums(R, [a * b + c * d, (a - c) * (b - d), a * b, R + c, 2 * (a + b) - 2 * (c + d)], x => `${m(x)} m²`), env: {},
  s: [`Área completa: ${m(`${a} \\cdot ${b} = ${a * b}`)} m².`, `Área que se quita: ${m(`${c} \\cdot ${d} = ${c * d}`)} m².`, `Resta: ${m(`${a * b} - ${c * d} = ${R}`)} m².`],
  h: ['Piensa en la figura completa y en la parte que no cuenta. ¿Qué dos áreas necesitas?', 'Halla cada área por separado. ¿Qué operación usas en un rectángulo?', 'Ya tienes las dos áreas. ¿Cómo las combinas para saber lo que queda?'] }; });

// G. Círculos
tipo('G01', 1, 'Circunferencia y área', r => [r.i(3, 120), r.i(0, 2)], (r, q) => { const [p, c, d, u, s, h] = [
  [`¿Cuál es la circunferencia de un círculo de ${2 * r} cm de diámetro?`, 2 * r, [4 * r, r, r * r, 2 * r + 2], 'cm', ['La circunferencia es ~2\\pi r~, o sea, ~\\pi~ por el diámetro.', `El radio es la mitad del diámetro: ${m(`${2 * r} \\div 2 = ${r}`)} cm.`, `Calcula: ${m(`2\\pi \\cdot ${r} = ${2 * r}\\pi`)} cm.`], ['La circunferencia es la distancia alrededor del círculo. ¿Qué fórmula la calcula?', 'Fíjate si te dieron el radio o el diámetro. ¿Cuál usa tu fórmula?', 'Sustituye la medida y deja π en el resultado. ¿Qué número lo acompaña?']],
  [`¿Cuál es el área de un círculo de ${2 * r} cm de diámetro?`, r * r, [4 * r * r, 2 * r, r, r * r + r], 'cm²', [`El radio es la mitad del diámetro: ${m(`${2 * r} \\div 2 = ${r}`)} cm.`, 'El área es ~\\pi r^2~.', `Calcula: ${m(`\\pi \\cdot ${r}^2 = ${r * r}\\pi`)} cm².`], ['El área usa el radio, no el diámetro. ¿Cómo hallas el radio?', '¿Qué fórmula da el área de un círculo?', 'Eleva el radio al cuadrado, no lo dupliques. ¿Qué número acompaña a π?']],
  [`El área de un círculo es ${m(`${r * r}\\pi`)} cm². ¿Cuál es su circunferencia?`, 2 * r, [r, 4 * r, 2 * r * r, r + 2], 'cm', [`Usa el área para hallar el radio: ${m(`r^2 = ${r * r}`)}, así que ${m(`r = ${r}`)} cm.`, 'La circunferencia es ~2\\pi r~.', `Calcula: ${m(`2\\pi \\cdot ${r} = ${2 * r}\\pi`)} cm.`], ['Con el área puedes hallar el radio. ¿Qué fórmula los relaciona?', 'Cancela π en ambos lados. ¿Qué operación te da el radio?', 'Con el radio, ¿qué fórmula da la circunferencia?']]][q];
  return { p, ...textos(m(`${c}\\pi`) + ' ' + u, d.filter(x => x !== c).map(x => m(`${x}\\pi`) + ' ' + u)), env: { r }, s, h }; });
const ANG = [30, 36, 40, 45, 60, 72, 90, 120, 135, 144, 150, 240, 270];
tipo('G02', 3, 'Área de sectores', r => { const [a, R] = [r.de(ANG), r.i(3, 90)]; return a * R * R % 360 || a * R % 180 === 0 && a * R / 180 === a * R * R / 360 ? null : [a, R]; }, (a, r) => { const A = a * r * r / 360; return {
  p: `¿Cuál es el área de un sector de ${a}° en un círculo de ${r} cm de radio?`, ...textos(m(`${A}\\pi`) + ' cm²', [a * r % 180 ? 2 * A : a * r / 180, r * r, 2 * A, 2 * r, A + r].filter(x => x !== A).map(x => m(`${x}\\pi`) + ' cm²')), env: {},
  s: [`El sector es ${m(`\\frac{${a}}{360} = ${frac(a, 360)}`)} del círculo.`, `Área del círculo completo: ${m(`\\pi \\cdot ${r}^2 = ${r * r}\\pi`)} cm².`, `Multiplica: ${m(`${frac(a, 360)} \\cdot ${r * r}\\pi = ${A}\\pi`)} cm².`],
  h: ['Un sector es una parte del círculo completo. ¿Qué fracción de la vuelta representa el ángulo?', 'Halla el área del círculo completo. ¿Qué fórmula usas?', 'Ya tienes la fracción y el área completa. ¿Qué operación las une?'] }; });
tipo('G03', 3, 'Longitud de arco', r => { const [a, R] = [r.de(ANG), r.i(3, 120)]; return a * R % 180 || a * R / 180 === R ? null : [a, R]; }, (a, r) => { const L = a * r / 180; return {
  p: `En un círculo de ${r} cm de radio, ¿cuánto mide el arco que corresponde a un ángulo central de ${a}°?`, ...textos(m(`${L}\\pi`) + ' cm', [2 * r, a * r * r % 360 ? 2 * L : a * r * r / 360, 2 * L, r, L + r].filter(x => x !== L).map(x => m(`${x}\\pi`) + ' cm')), env: {},
  s: [`El arco es ${m(`\\frac{${a}}{360} = ${frac(a, 360)}`)} de la circunferencia.`, `Circunferencia completa: ${m(`2\\pi \\cdot ${r} = ${2 * r}\\pi`)} cm.`, `Multiplica: ${m(`${frac(a, 360)} \\cdot ${2 * r}\\pi = ${L}\\pi`)} cm.`],
  h: ['Un arco es una parte de la circunferencia. ¿Qué fracción de la vuelta representa el ángulo?', 'Halla la circunferencia completa. ¿Qué fórmula usas con el radio?', 'Ya tienes la fracción y la circunferencia. ¿Qué operación las une?'] }; });
tipo('G04', 2, 'Área de un anillo', r => { const [R, q] = [r.i(4, 40), r.i(2, 30)]; return R <= q ? null : [R, q]; }, (R, q) => { const A = R * R - q * q; return {
  p: `Dos círculos tienen el mismo centro y radios de ${R} cm y ${q} cm. ¿Cuál es el área de la región entre los dos?`, ...textos(m(`${A}\\pi`) + ' cm²', [(R - q) ** 2, R * R + q * q, 2 * (R - q), A + q, A + R].filter(x => x !== A).map(x => m(`${x}\\pi`) + ' cm²')), env: {},
  s: [`Área del círculo grande: ${m(`\\pi \\cdot ${R}^2 = ${R * R}\\pi`)} cm².`, `Área del círculo pequeño: ${m(`\\pi \\cdot ${q}^2 = ${q * q}\\pi`)} cm².`, `Resta: ${m(`${R * R}\\pi - ${q * q}\\pi = ${A}\\pi`)} cm².`],
  h: ['La región tiene forma de anillo. ¿Qué dos áreas necesitas?', 'Halla el área de cada círculo por separado. ¿Se elevan los radios al cuadrado antes o después de restar?', 'Ya tienes las dos áreas. ¿Cómo las combinas?'] }; });

// H. Plano cartesiano
tipo('H01', 2, 'Distancia entre puntos', r => { const [i, k, x, y, s, t] = [r.i(0, 3), r.i(1, 3), r.i(-9, 9), r.i(-9, 9), r.de([1, -1]), r.i(0, 1)]; const [a, b, c] = TERNAS[i].map(v => v * k); return c > 30 ? null : t ? [x, y, a, s * b, c] : [x, y, b, s * a, c]; }, (x, y, dx, dy, c) => ({
  p: `¿Cuál es la distancia entre ${m(pt(x, y))} y ${m(pt(x + dx, y + dy))}?`, ...nums(c, [Math.abs(dx) + Math.abs(dy), Math.abs(Math.abs(dx) - Math.abs(dy)), c * c, c + 2, c - 1]), env: { d: c },
  s: [`Cambio en ~x~: ${m(`${x + dx} - ${pa(x)} = ${dx}`)}. Cambio en ~y~: ${m(`${y + dy} - ${pa(y)} = ${dy}`)}.`, `Usa el teorema de Pitágoras: ${m(`d = \\sqrt{${pa(dx)}^2 + ${pa(dy)}^2}`)}.`, `Suma los cuadrados: ${m(`${dx * dx} + ${dy * dy} = ${c * c}`)}.`, `Saca la raíz: ${m(`d = ${c}`)}.`],
  h: ['Imagina un triángulo rectángulo entre los puntos. ¿Cuánto cambia x de uno al otro?', 'Halla también el cambio en y. ¿Qué teorema une esos cambios con la distancia?', 'Eleva al cuadrado los dos cambios y súmalos. ¿Qué operación falta?'] }));
tipo('H02', 1, 'Punto medio', r => { const [a, b, x, y] = [r.i(-9, 9), r.i(-9, 9), r.i(-9, 9), r.i(-9, 9)]; return Math.abs(a - x) < 2 || Math.abs(b - y) < 2 || a === b || x === y || a + b === x + y ? null : [a, b, 2 * x - a, 2 * y - b]; }, (a, b, c, d) => { const x = (a + c) / 2, y = (b + d) / 2; return {
  p: `¿Cuál es el punto medio entre ${m(pt(a, b))} y ${m(pt(c, d))}?`, ...textos(m(pt(x, y)), [m(pt((c - a) / 2, (d - b) / 2)), m(pt(a + c, b + d)), m(pt(y, x)), m(pt(x + 1, y - 1)), m(pt(x - 1, y + 1))]), env: {},
  s: [`Promedia las coordenadas ~x~: ${m(`\\frac{${a} + ${pa(c)}}{2} = ${x}`)}.`, `Promedia las coordenadas ~y~: ${m(`\\frac{${b} + ${pa(d)}}{2} = ${y}`)}.`, `El punto medio es ${m(pt(x, y))}.`],
  h: ['El punto medio queda a mitad de camino. ¿Qué operación halla el valor del medio entre dos números?', 'Trabaja solo con las coordenadas x. ¿Se suman o se restan antes de dividir?', 'Repite lo mismo con las coordenadas y. ¿Qué par ordenado formas?'] }; });
tipo('H03', 2, 'Extremo de un segmento', r => { const v = [r.i(-9, 9), r.i(-9, 9), r.i(-7, 7), r.i(-7, 7)]; const [a, b, x, y] = v; return a === x || b === y || 2 * x - a === 2 * y - b || a + x === 2 * a ? null : v; }, (a, b, x, y) => { const c = 2 * x - a, d = 2 * y - b; return {
  p: `${m(`M${pt(x, y)}`)} es el punto medio del segmento ~AB~. Si ~A~ está en ${m(pt(a, b))}, ¿dónde está ~B~?`, ...textos(m(pt(c, d)), [m(pt(2 * a - x, 2 * b - y)), m(pt(x + a, y + b)), m(pt(x - a, y - b)), m(pt(d, c)), m(pt(c + 1, d - 1))]), env: {},
  s: [`De ~A~ a ~M~, ~x~ cambia ${m(`${x} - ${pa(a)} = ${x - a}`)}. De ~M~ a ~B~ cambia lo mismo: ${m(`${x} + ${pa(x - a)} = ${c}`)}.`, `Haz lo mismo con ~y~: ${m(`${y} - ${pa(b)} = ${y - b}`)} y ${m(`${y} + ${pa(y - b)} = ${d}`)}.`, `~B~ está en ${m(pt(c, d))}.`],
  h: ['El punto medio está a la misma distancia de los dos extremos. ¿Cuánto cambia x al ir de A a M?', 'Repite ese mismo cambio partiendo de M. ¿A qué valor de x llegas?', 'Haz lo mismo con las coordenadas y. ¿Cuánto cambia y de A a M?'] }; });
tipo('H04', 3, 'Transformaciones de puntos', r => { const v = [r.nz(-9, 9), r.nz(-9, 9), r.nz(-8, 8), r.nz(-8, 8), r.i(0, 1)]; const [a, b, h, k, q] = v, R = q ? [-a + h, b + k] : [a + h, -b + k]; return R[0] === R[1] ? null : v; }, (a, b, h, k, q) => {
  const R = q ? [-a + h, b + k] : [a + h, -b + k], eje = q ? 'y' : 'x', ref = q ? [-a, b] : [a, -b];
  const mov = `${Math.abs(h)} ${Math.abs(h) === 1 ? 'unidad' : 'unidades'} a la ${h > 0 ? 'derecha' : 'izquierda'} y ${Math.abs(k)} hacia ${k > 0 ? 'arriba' : 'abajo'}`;
  return { p: `El punto ${m(pt(a, b))} se refleja sobre el eje ${m(eje)} y luego se mueve ${mov}. ¿Dónde queda?`, ...textos(m(pt(...R)), [m(q ? pt(a + h, -b + k) : pt(-a + h, b + k)), m(pt(a + h, b + k)), m(pt(ref[0] - h, ref[1] - k)), m(pt(R[1], R[0]))]), env: {},
    s: [`Al reflejar sobre el eje ${m(eje)} cambia el signo de la coordenada ${m(q ? 'x' : 'y')}: queda ${m(pt(...ref))}.`, `Movimiento horizontal: ${m(`${ref[0]} ${signo(h)} = ${R[0]}`)}.`, `Movimiento vertical: ${m(`${ref[1]} ${signo(k)} = ${R[1]}`)}.`, `Queda en ${m(pt(...R))}.`],
    h: ['Haz las transformaciones en orden. ¿Qué coordenada cambia de signo al reflejar sobre ese eje?', 'Ahora mueve el punto reflejado hacia los lados. ¿Qué coordenada cambia?', 'Falta el movimiento vertical. ¿Se suma o se resta en la coordenada y?'] };
});

export const TIPOS = T;

/* Generación determinista */
function azar(semilla) {
  let h = 2166136261; for (const c of semilla) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const f = () => { h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const r = { i: (a, b) => a + Math.floor(f() * (b - a + 1)), de: l => l[r.i(0, l.length - 1)], nz: (a, b) => { let v; do v = r.i(a, b); while (!v); return v; } };
  return r;
}
const memoria = new Map();
/** Primeros k+1 juegos de parámetros de un tipo, sin repetir. El orden nunca cambia. */
function parametros(t, k) {
  let g = memoria.get(t.id);
  if (!g) memoria.set(t.id, g = { r: azar('jpmath-' + t.id), v: new Set(), l: [], fin: false });
  for (let vacias = 0; g.l.length <= k && !g.fin;) {
    const p = t.par(g.r), c = p && p.join();
    if (p && !g.v.has(c)) { g.v.add(c); g.l.push(p); vacias = 0; } else if (++vacias > 20000) g.fin = true;
  }
  return g.l[k];
}

/** Ejercicio por su identificador, o null si no existe. */
export function ejercicio(id) {
  const x = /^([A-H]\d\d)-(\d{1,4})$/.exec(id), t = x && T.find(q => q.id === x[1]), k = x && Number(x[2]) - 1;
  if (!t || k < 0 || k >= CAPACIDAD || String(k + 1) !== x[2]) return null;
  const p = parametros(t, k); if (!p) return null;
  const e = t.crear(...p), r = azar(id), o = [e.c, ...e.d];
  for (let i = o.length - 1; i > 0; i--) { const j = r.i(0, i); [o[i], o[j]] = [o[j], o[i]]; }
  return { id, tipo: t.id, tema: t.tema, nivel: t.nivel, nombre: t.n, p: e.p, o, r: o.indexOf(e.c), s: e.s, pistas: e.h, env: e.env, params: p };
}
const topes = new Map();
/** Cuántos ejercicios de un tipo están publicados en una fecha. Aumenta uno por día. */
export function disponibles(t, fecha = new Date()) {
  const dias = Math.max(0, Math.floor((fecha - Date.parse(INICIO)) / 864e5)), n = Math.min(CAPACIDAD, BASE + dias);
  if (!topes.has(t.id) || topes.get(t.id) < n) topes.set(t.id, parametros(t, n - 1) ? n : memoria.get(t.id).l.length);
  return Math.min(n, topes.get(t.id));
}
export const total = fecha => T.reduce((s, t) => s + disponibles(t, fecha), 0);
