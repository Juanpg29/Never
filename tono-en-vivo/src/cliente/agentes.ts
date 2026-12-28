import type { Parte } from '../compartido/estado';
import { esDiatonica, intervaloCorto, mod12, mismoAcorde, NOTAS_DE, type Acorde, type Tonalidad } from '../compartido/musica';
import { COMPASES, type Partitura } from '../compartido/partitura';
import { claveDe, componer, type Paso } from '../motor/hoja';
import { cifrado, grado, latina, quintaMelodia, quintaNota, textoAcorde, textoTonalidad, transportarAcorde, transportarTonalidad, type Notacion } from './nombres';

/**
 * Doce agentes con reglas de teoría musical. Corren en este navegador: no cuestan, no usan
 * internet y no tocan el reconocimiento en vivo. Cada uno relee la canción cuando cambia.
 */
export interface Informe {
  id: string;
  nombre: string;
  titular: string;
  puntos: string[];
}
export interface Material {
  id: string | null;
  titulo: string;
  tonalidad: Tonalidad | null;
  pasos: Paso[];
  partitura: Partitura | null;
  canciones: { id: string; titulo: string; tonalidad: Tonalidad | null }[];
}
type Clave = Tonalidad & { modo: 'mayor' | 'menor' };
interface Contexto extends Material {
  k: Clave;
  /** La secuencia completa, con su parte. */
  acordes: { a: Acorde; parte: Parte | null }[];
  /** La vuelta más repetida, o el comienzo. */
  vuelta: Acorde[];
  distintos: Acorde[];
  partes: Parte[];
  c: (a: Acorde) => string;
  /** Una nota con el nombre que le toca dentro de un acorde. */
  n: (clase: number, a?: Acorde) => string;
  tono: (k: Tonalidad) => string;
  notacion: Notacion;
}

const acorde = (raiz: number, calidad: Acorde['calidad'], bajo = raiz): Acorde => ({ raiz: mod12(raiz), calidad, bajo: mod12(bajo) });
const menorDe = (a: Acorde) => NOTAS_DE[a.calidad].includes(3) && !NOTAS_DE[a.calidad].includes(4);
const mayorDe = (a: Acorde) => NOTAS_DE[a.calidad].includes(4);
const dominante = (a: Acorde) => mayorDe(a) && NOTAS_DE[a.calidad].includes(10);
const disminuido = (a: Acorde) => ['dim', 'dim7', 'm7b5'].includes(a.calidad);
const enLista = (x: string[]) => (x.length < 2 ? x.join('') : `${x.slice(0, -1).join(', ')} y ${x.at(-1)}`);
const unicos = <T,>(lista: T[], clave: (x: T) => string) => [...new Map(lista.map((x) => [clave(x), x])).values()];
const idAcorde = (a: Acorde) => `${a.raiz}${a.calidad}/${a.bajo}`;
/** Pares seguidos sin repetir, en el orden en que aparecen. */
const cambios = (x: Contexto) =>
  unicos(x.acordes.slice(1).map(({ a }, i) => [x.acordes[i]!.a, a] as [Acorde, Acorde]).filter(([a, b]) => a.raiz !== b.raiz), ([a, b]) => `${idAcorde(a)}>${idAcorde(b)}`);
/** La tríada que canta o toca un grupo de tres voces. */
const triada = (a: Acorde): number[] => {
  const n = NOTAS_DE[a.calidad];
  const tercera = n.includes(4) ? 4 : n.includes(3) ? 3 : n.includes(5) ? 5 : 2;
  return [0, tercera, n.includes(7) ? 7 : n.includes(6) ? 6 : n.includes(8) ? 8 : 7].map((i) => mod12(a.raiz + i));
};

function contexto(m: Material, notacion: Notacion): Contexto | null {
  const acordes = (m.partitura ? m.partitura.acordes.map(({ acorde: a }) => ({ a, parte: null })) : m.pasos.map((p) => ({ a: p.acorde, parte: p.parte })))
    .filter((x, i, l) => i === 0 || !mismoAcorde(x.a, l[i - 1]!.a) || x.parte !== l[i - 1]!.parte);
  const clave = m.partitura?.tonalidad ?? m.tonalidad ?? claveDe(m.pasos);
  if (!acordes.length || !clave) return null;
  const k: Clave = { tonica: clave.tonica, modo: clave.modo ?? 'mayor' };
  const lineas = componer(acordes.map(({ a, parte }) => ({ acorde: a, parte, clave: k }))).flatMap((b) => b.lineas);
  const repetida = lineas.filter((l) => l.veces > 1).sort((a, b) => b.veces * b.acordes.length - a.veces * a.acordes.length)[0];
  const nota = notacion === 'latina' ? latina : cifrado;
  const cifra = notacion === 'latina' ? 'latina' : 'cifrado';
  return {
    ...m, k, acordes, notacion,
    vuelta: repetida?.acordes ?? acordes.slice(0, 8).map((x) => x.a),
    distintos: unicos(acordes.map((x) => x.a), idAcorde),
    partes: unicos(acordes.flatMap((x) => (x.parte ? [x.parte] : [])), (x) => x),
    c: (a) => { const t = textoAcorde(a, k, cifra, 'auto'); return t.raiz + t.sufijo + (t.bajo ? `/${t.bajo}` : ''); },
    n: (clase, a) => nota(a ? quintaMelodia(clase, k, a, 'auto') : quintaNota(clase, k)),
    tono: (t) => textoTonalidad(t, notacion === 'latina' ? 'latina' : 'ambas', 'auto'),
  };
}

// ─── Lo que saben ─────────────────────────────────────────────────────────

const PRESTADOS: Record<Clave['modo'], Record<number, 'mayor' | 'menor'>> = { mayor: { 10: 'mayor', 8: 'mayor', 3: 'mayor', 5: 'menor' }, menor: { 5: 'mayor', 1: 'mayor' } };

/** Qué hace un acorde ajeno a la escala; null si es propio y '' si no tiene explicación. */
function porque(a: Acorde, sigue: Acorde | undefined, x: Contexto): string | null {
  const g = mod12(a.raiz - x.k.tonica);
  const notas = NOTAS_DE[a.calidad].map((i) => mod12(a.raiz + i));
  const sensible = mod12(x.k.tonica + 11);
  if (notas.every((n) => esDiatonica(n, x.k) || (x.k.modo === 'menor' && n === sensible && (g === 7 || g === 11)))) return null;
  if (sigue && mayorDe(a) && mod12(sigue.raiz - a.raiz) === 5) return `dominante que empuja hacia ${x.c(sigue)}`;
  if (sigue && disminuido(a) && mod12(sigue.raiz - a.raiz) === 1) return `disminuido de paso hacia ${x.c(sigue)}`;
  if (PRESTADOS[x.k.modo][g] === (mayorDe(a) ? 'mayor' : menorDe(a) && !disminuido(a) ? 'menor' : '')) return `prestado de ${x.tono({ tonica: x.k.tonica, modo: x.k.modo === 'mayor' ? 'menor' : 'mayor' })}`;
  if (dominante(a) && (g === 0 || g === 5 || g === 7)) return 'color de blues';
  if (dominante(a)) return 'dominante que no resuelve';
  return '';
}

function armonia(x: Contexto): Omit<Informe, 'id' | 'nombre'> {
  const ajenos = unicos(x.acordes.flatMap(({ a }, i) => { const p = porque(a, x.acordes[i + 1]?.a, x); return p === null ? [] : [{ a, p }]; }), ({ a, p }) => idAcorde(a) + p);
  const dudas = ajenos.filter((y) => !y.p);
  return {
    titular: dudas.length ? `${enLista(dudas.slice(0, 4).map((y) => x.c(y.a)))}: compruebe si los tocó así` : ajenos.length ? 'Todos los acordes tienen explicación' : 'Todos los acordes son propios del tono',
    puntos: [
      `Vuelta principal: ${x.vuelta.map(x.c).join(' – ')}`,
      `En grados: ${x.vuelta.map((a) => grado(a, x.k)).join(' – ')}`,
      ...ajenos.filter((y) => y.p).slice(0, 6).map((y) => `${x.c(y.a)}: ${y.p}`),
    ],
  };
}

/** Rango cómodo para cantar en grupo: La3 a Re5. */
const VOZ = [57, 74] as const;
const agudas = (p: Partitura) => p.derecha.map(([, , notas]) => Math.max(...notas));

function tonalidad(x: Contexto): Omit<Informe, 'id' | 'nombre'> {
  const relativa: Tonalidad = x.k.modo === 'mayor' ? { tonica: mod12(x.k.tonica + 9), modo: 'menor' } : { tonica: mod12(x.k.tonica + 3), modo: 'mayor' };
  const puntos = [`Mismas notas que ${x.tono(relativa)}. Si la canción descansa en ${x.n(relativa.tonica)}, ese es el tono.`];
  if (!x.partitura?.derecha.length) return { titular: x.tono(x.k), puntos: [...puntos, 'Grabe una partitura con la melodía y le digo en qué tono queda cómoda para cantar.'] };
  const notas = agudas(x.partitura);
  const [min, max] = [Math.min(...notas), Math.max(...notas)];
  const fuera = (s: number) => Math.max(0, VOZ[0] - min - s) + Math.max(0, max + s - VOZ[1]);
  const s = Array.from({ length: 12 }, (_, i) => i - 6).sort((a, b) => fuera(a) - fuera(b) || Math.abs(a) - Math.abs(b))[0]!;
  const nota = (m: number) => `${x.n(m % 12)}${Math.floor(m / 12) - 1}`;
  puntos.push(`Melodía (nota más aguda de la mano derecha): de ${nota(min)} a ${nota(max)}. Referencia para cantar en grupo: ${nota(VOZ[0])} a ${nota(VOZ[1])}.`);
  if (fuera(0) === 0) return { titular: `${x.tono(x.k)} queda cómodo para cantar`, puntos };
  if (fuera(s) > 0) puntos.push('La melodía es más amplia que ese rango: habrá que repartirla o cambiar de octava alguna frase.');
  return { titular: s === 0 ? `${x.tono(x.k)} es lo mejor para este rango` : `Pruebe en ${x.tono(transportarTonalidad(x.k, s))}: ${Math.abs(s)} ${Math.abs(s) === 1 ? 'semitono' : 'semitonos'} más ${s > 0 ? 'arriba' : 'abajo'}`, puntos };
}

const lista = (n: number[]) => enLista(n.slice(0, 6).map(String)) + (n.length > 6 ? ' y otros' : '');
const plural = (n: number[], texto: string) => `${n.length === 1 ? 'Compás' : 'Compases'} ${lista(n)}: ${texto}`;

function partitura(x: Contexto): Omit<Informe, 'id' | 'nombre'> {
  const p = x.partitura;
  if (!p) return { titular: 'Falta grabar la partitura', puntos: ['Cuando la grabe, reviso cada compás.'] };
  const T = COMPASES[p.compas].ticks;
  const golpes = [...p.derecha, ...p.izquierda];
  const compas = (en: number) => Math.floor(en / T);
  const numeros = (f: (c: number) => boolean) => Array.from({ length: p.compases }, (_, c) => c).filter(f).map((c) => c + 1);
  const vacios = numeros((c) => !golpes.some(([en, d]) => en < (c + 1) * T && en + d > c * T));
  const cortas = numeros((c) => golpes.filter(([en, d]) => compas(en) === c && d === 1).length >= 3);
  const anchos = numeros((c) => golpes.some(([en, , n]) => compas(en) === c && Math.max(...n) - Math.min(...n) > 16));
  const primero = Math.min(...golpes.map(([en]) => en));
  const puntos = [
    ...(primero > 0 && primero < T ? ['La música no entra en el primer pulso. Si no es una anacrusa, use «Mover la barra» al revisar la próxima grabación.'] : []),
    ...(cortas.length ? [plural(cortas, 'muchas semicorcheas. Suele ser un toque fuera del metrónomo; «Simplificar a corcheas» lo limpia.')] : []),
    ...(anchos.length ? [plural(anchos, 'una mano abarca más de una décima. Quizá una nota pertenece a la otra mano.')] : []),
    ...(vacios.length ? [plural(vacios, 'sin notas.')] : []),
  ];
  return { titular: puntos.length ? `${puntos.length === 1 ? 'Un punto' : `${puntos.length} puntos`} por revisar` : 'No veo nada raro', puntos: puntos.length ? puntos : [`${p.compases} compases revisados. Escúchela una vez antes de repartirla: no puedo saber qué quiso tocar.`] };
}

function arreglos(x: Contexto): Omit<Informe, 'id' | 'nombre'> {
  const t = x.k.tonica;
  const M = x.k.modo === 'mayor';
  const coro = x.acordes.filter((y) => y.parte === 'coro').map((y) => y.a);
  const base = coro.length >= 3 ? coro : x.vuelta;
  const V = acorde(t + 7, '7');
  const I = acorde(t, M ? 'M' : 'm');
  const puente = M ? [acorde(t + 9, 'm'), acorde(t + 5, 'M'), I, acorde(t + 7, 'M')] : [acorde(t + 8, 'M'), acorde(t + 10, 'M'), acorde(t + 3, 'M'), V];
  const cola = M ? [acorde(t + 5, 'M'), acorde(t + 5, 'm6'), acorde(t, 'add9')] : [acorde(t + 5, 'm'), V, acorde(t, 'M')];
  const arriba = transportarTonalidad(x.k, 2);
  const s = (l: Acorde[]) => l.map(x.c).join(' – ');
  return {
    titular: x.partes.length ? `Tiene marcadas ${x.partes.length} de 5 partes` : 'Ideas de entrada, puente y final',
    puntos: [
      `Intro: ${s([...base.slice(0, 3), ...(base[Math.min(2, base.length - 1)]!.raiz === V.raiz ? [] : [V])])}, tomada ${coro.length >= 3 ? 'del coro' : 'de la vuelta principal'}`,
      `Puente que contrasta: ${s(puente)}`,
      `Final: ${s(cola)}, cada vez más lento`,
      `Último coro un tono arriba (${x.tono(arriba)}): prepárelo con ${x.c(acorde(t + 9, '7'))}`,
    ],
  };
}

function rearmonizar(x: Contexto): Omit<Informe, 'id' | 'nombre'> {
  const ideas: { para: string; texto: string }[] = [];
  const propone = (para: string, de: Acorde[], a: Acorde[], color: string) => ideas.push({ para, texto: `${de.map(x.c).join(' – ')} → ${a.map(x.c).join(' – ')} (${color})` });
  const t = x.k.tonica;
  for (const [a, b] of cambios(x)) {
    const ga = mod12(a.raiz - t), gb = mod12(b.raiz - t);
    if (gb === 0 && ga === 5 && mayorDe(a) && !dominante(a)) propone('iv', [a, b], [a, acorde(a.raiz, 'm6'), b], 'cuarto menor');
    else if (gb === 0 && ga === 7 && mayorDe(a)) propone('V', [a, b], [acorde(a.raiz, '9sus4'), acorde(a.raiz, x.k.modo === 'mayor' ? '13' : '7b9'), b], 'góspel');
    else if (ga === 0 && gb === 5 && !dominante(a)) propone('I7', [a, b], [a, acorde(a.raiz, '9'), b], 'empuja hacia el cuarto');
    else if ([2, 4, 9].includes(gb) && menorDe(b) && !disminuido(b) && mod12(b.raiz - a.raiz) !== 5) propone(`V/${gb}`, [a, b], [a, acorde(b.raiz + 7, '7b9'), b], 'dominante secundaria');
    else if (mod12(b.raiz - a.raiz) === 2 && mayorDe(a) && !dominante(a)) propone('paso', [a, b], [a, acorde(a.raiz + 1, 'dim7'), b], 'disminuido de paso');
  }
  const elegidas = unicos(ideas, (i) => i.para).slice(0, 5);
  if (!elegidas.length) elegidas.push({ para: 'color', texto: `${x.c(acorde(t, x.k.modo === 'mayor' ? 'M' : 'm'))} → ${x.c(acorde(t, x.k.modo === 'mayor' ? 'add9' : 'm9'))} (color sin cambiar la función)` });
  return { titular: `${elegidas.length} ${elegidas.length === 1 ? 'cambio' : 'cambios'} para probar`, puntos: [...elegidas.map((i) => i.texto), 'Pruébelos con la melodía: si la nota cantada choca, deje el acorde original.'] };
}

/** La nota de la escala que lleva a la siguiente fundamental, desde el lado más cercano. */
function aproximacion(a: Acorde, b: Acorde, k: Clave): number {
  // Si el acorde trae la sensible de lo que viene, es la mejor entrada: Do♯ sobre La7 hacia Re.
  if (mayorDe(a) && mod12(b.bajo - a.raiz) === 5) return mod12(b.bajo - 1);
  const lado = intervaloCorto(a.bajo, b.bajo) > 0 ? -1 : 1;
  const uno = mod12(b.bajo + lado), dos = mod12(b.bajo + 2 * lado);
  return esDiatonica(uno, k) || !esDiatonica(dos, k) ? uno : dos;
}
function bajo(x: Contexto): Omit<Informe, 'id' | 'nombre'> {
  const invertidos = x.distintos.filter((a) => a.bajo !== a.raiz);
  return {
    titular: `Línea: ${x.vuelta.map((a) => x.n(a.bajo, a)).join(' – ')}`,
    puntos: [
      ...cambios(x).filter(([a, b]) => ![1, 2, 10, 11].includes(mod12(b.bajo - a.bajo)) && a.bajo !== b.bajo).slice(0, 6).map(([a, b]) => `De ${x.c(a)} a ${x.c(b)}: ${x.n(a.bajo, a)}, y ${x.n(aproximacion(a, b, x.k), mayorDe(a) ? a : undefined)} justo antes de ${x.n(b.bajo, b)}`),
      ...(invertidos.length ? [`No toque la fundamental en ${enLista(invertidos.slice(0, 5).map((a) => `${x.c(a)} (va ${x.n(a.bajo, a)})`))}`] : []),
    ],
  };
}

const ABIERTAS = new Map<number, string>([[0, 'M'], [2, 'Mm'], [4, 'Mm'], [7, 'M'], [9, 'Mm']]);
function guitarra(x: Contexto): Omit<Informe, 'id' | 'nombre'> {
  const facil = (a: Acorde) => (menorDe(a) ? ABIERTAS.get(a.raiz)?.includes('m') : mayorDe(a) || a.calidad.includes('sus') ? ABIERTAS.get(a.raiz)?.includes('M') || (a.raiz === 11 && dominante(a)) : false) ?? false;
  const opciones = Array.from({ length: 8 }, (_, traste) => ({ traste, n: x.distintos.filter((a) => facil(transportarAcorde(a, -traste))).length }));
  const mejor = opciones.sort((a, b) => b.n - a.n || a.traste - b.traste)[0]!;
  const y = contexto({ ...x, tonalidad: transportarTonalidad(x.k, -mejor.traste), partitura: null, pasos: x.acordes.map(({ a, parte }) => ({ acorde: transportarAcorde(a, -mejor.traste), parte, clave: null })) }, x.notacion)!;
  const dificiles = y.distintos.filter((a) => !facil(a));
  return {
    titular: mejor.traste ? `Cejilla en el traste ${mejor.traste}` : 'Sin cejilla',
    puntos: [
      `Posiciones: ${y.distintos.slice(0, 10).map(y.c).join(', ')}`,
      dificiles.length ? `Piden ceja o digitación propia: ${dificiles.slice(0, 6).map(y.c).join(', ')}` : 'Todas salen al aire.',
      ...(mejor.traste ? [`El guitarrista entra como «Guitarra con cejilla» y pone ${mejor.traste} en «Mi vista».`] : []),
    ],
  };
}

/** Enlaza notas de cada acorde moviendo lo menos posible cada voz. */
function enlazar(acordes: Acorde[], notas: (a: Acorde) => number[], centro: number): number[][] {
  let previas: number[] | null = null;
  return acordes.map((a) => {
    const clases = notas(a);
    const opciones: number[][] = [];
    for (let base = centro - 9; base <= centro + 9; base++) {
      const i = clases.indexOf(mod12(base));
      if (i < 0) continue;
      const v = [base];
      for (let j = 1; j < clases.length; j++) { const c = clases[(i + j) % clases.length]!; v.push(v[j - 1]! + (mod12(c - v[j - 1]!) || 12)); }
      opciones.push(v);
    }
    const costo = (v: number[]) => v.reduce((s, n, j) => s + (previas ? Math.abs(n - previas[j]!) : 0), 0) + Math.abs(v.reduce((s, n) => s + n, 0) / v.length - centro) * 0.3;
    previas = opciones.sort((p, q) => costo(p) - costo(q))[0]!;
    return previas;
  });
}

function voces(x: Contexto): Omit<Informe, 'id' | 'nombre'> {
  const v = enlazar(x.vuelta, triada, 65);
  const linea = (i: number) => x.vuelta.map((a, j) => x.n(mod12(v[j]![i]!), a)).join(' – ');
  return {
    titular: 'Tres voces que casi no saltan',
    puntos: [`Acordes: ${x.vuelta.map(x.c).join(' – ')}`, `Voz alta: ${linea(2)}`, `Voz media: ${linea(1)}`, `Voz baja: ${linea(0)}`, 'Es un colchón de «oh» sobre los acordes, no la segunda voz de la melodía.'],
  };
}

const RITMO = { '4/4': 'bombo en 1 y 3, caja en 2 y 4', '3/4': 'bombo en 1, caja o aro en 2 y 3', '2/4': 'bombo en 1, caja en 2', '6/8': 'seis corcheas en el platillo, bombo en 1 y caja en 4' } as const;
const FUERZA: Record<Parte, string> = { intro: 'solo platillos', verso: 'aro y platillo cerrado', coro: 'caja llena y platillo abierto', puente: 'toms, creciendo hacia el final', final: 'baja hasta quedar en platillos' };
function bateria(x: Contexto): Omit<Informe, 'id' | 'nombre'> {
  const p = x.partitura;
  const partes = x.partes.map((q) => `${{ intro: 'Intro', verso: 'Verso', coro: 'Coro', puente: 'Puente', final: 'Final' }[q]}: ${FUERZA[q]}`);
  if (!p) return { titular: 'Falta el tempo', puntos: ['Grabe una partitura y uso su compás y su velocidad.', ...partes] };
  const s = Math.round((p.compases * COMPASES[p.compas].ticks * 60) / (COMPASES[p.compas].pulso * p.bpm));
  return {
    titular: `${p.compas} a ${p.bpm} por minuto`,
    puntos: [`Base: ${RITMO[p.compas]}`, `Duración: ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} en ${p.compases} compases`,
      p.compases >= 8 ? `Remates en los compases ${lista(Array.from({ length: Math.floor(p.compases / 8) }, (_, i) => (i + 1) * 8))}` : 'Un solo remate, en el último compás', ...partes],
  };
}

function vientos(x: Contexto): Omit<Informe, 'id' | 'nombre'> {
  // Notas guía: la tercera y la séptima dicen el acorde; sin séptima, la fundamental.
  const guias = (a: Acorde) => { const n = NOTAS_DE[a.calidad]; const s = n.includes(10) ? 10 : n.includes(11) ? 11 : 0; return [mod12(triada(a)[1]!), mod12(a.raiz + s)]; };
  const v = enlazar(x.vuelta, guias, 68);
  const para = (nombre: string, tr: number, i: number) => {
    const y = transportarTonalidad(x.k, tr);
    const nota = x.notacion === 'latina' ? latina : cifrado;
    return `${nombre} (como lo lee): ${x.vuelta.map((a, j) => nota(quintaMelodia(mod12(v[j]![i]! + tr), y, transportarAcorde(a, tr), 'auto'))).join(' – ')}`;
  };
  return {
    titular: 'Notas largas para acompañar',
    puntos: [`Acordes de concierto: ${x.vuelta.map(x.c).join(' – ')}`, para('Trompeta', 2, 1), para('Saxo alto', 9, 0), para('Saxo tenor', 2, 0), 'Una nota por acorde, suave. En el coro, con acento al cambiar.'],
  };
}

function ensayo(x: Contexto): Omit<Informe, 'id' | 'nombre'> {
  const dificil = ([a, b]: [Acorde, Acorde]) => [...new Set(NOTAS_DE[b.calidad].map((i) => mod12(b.raiz + i)))].filter((n) => !esDiatonica(n, x.k)).length * 2 + (NOTAS_DE[b.calidad].length > 4 ? 1 : 0) + (b.bajo !== b.raiz ? 1 : 0) + NOTAS_DE[a.calidad].filter((i) => !esDiatonica(a.raiz + i, x.k)).length;
  const duros = cambios(x).map((c) => ({ c, d: dificil(c) })).filter((y) => y.d > 1).sort((p, q) => q.d - p.d).slice(0, 3);
  const p = x.partitura;
  const puntos = [`5 min: la vuelta principal en bucle, ${x.vuelta.map(x.c).join(' – ')}`];
  if (duros.length) puntos.push(`5 min: ${enLista(duros.map(({ c }) => `${x.c(c[0])} → ${x.c(c[1])}`))}, sin ritmo y luego con ritmo`);
  if (p) {
    const T = COMPASES[p.compas].ticks;
    const densos = Array.from({ length: p.compases }, (_, c) => ({ c: c + 1, n: [...p.derecha, ...p.izquierda].filter(([en]) => Math.floor(en / T) === c).length })).sort((a, b) => b.n - a.n);
    puntos.push(`5 min: ${densos[0]!.n > 2 * (densos.at(-1)!.n || 1) ? `los compases más cargados, ${lista(densos.slice(0, 3).map((d) => d.c).sort((a, b) => a - b))}` : 'toda la canción'}, a ${Math.round(p.bpm * 0.7)} por minuto`);
    puntos.push(`5 min: completa con «Tocar juntos» a ${p.bpm}`);
  } else puntos.push('5 min: completa, con las señales de cada parte');
  return { titular: duros.length ? `Empiece por ${x.c(duros[0]!.c[0])} → ${x.c(duros[0]!.c[1])}` : 'Canción sin cambios difíciles', puntos };
}

/** Pasos en el círculo de quintas entre dos tonos, contando cada menor como su relativo mayor. */
const lejos = (a: Tonalidad, b: Tonalidad) => { const p = (k: Tonalidad) => mod12((k.tonica + (k.modo === 'menor' ? 3 : 0)) * 7); return Math.abs(intervaloCorto(p(a), p(b))); };
function repertorio(x: Contexto): Omit<Informe, 'id' | 'nombre'> {
  const quedan = x.canciones.filter((c) => c.tonalidad && c.id !== x.id);
  if (!quedan.length) return { titular: 'Guarde más canciones con su tono', puntos: ['Con dos o más, las ordeno para pasar de una a otra sin saltos bruscos.'] };
  const total = quedan.length;
  let k: Tonalidad = x.k;
  const puntos: string[] = [];
  while (quedan.length && puntos.length < 12) {
    quedan.sort((a, b) => lejos(k, a.tonalidad!) - lejos(k, b.tonalidad!));
    const s = quedan.shift()!;
    const d = lejos(k, s.tonalidad!);
    puntos.push(`${s.titulo}, ${x.tono(s.tonalidad!)}: ${d === 0 ? 'enlaza directo' : `${d <= 2 ? 'tono cercano' : 'cambio notorio'}, prepárelo con ${textoAcordeSuelto(acorde(s.tonalidad!.tonica + 7, '7'), s.tonalidad!, x.notacion)}`}`);
    k = s.tonalidad!;
  }
  return { titular: `Orden para ${total === 1 ? 'la siguiente canción' : `las ${total} siguientes`}`, puntos };
}
const textoAcordeSuelto = (a: Acorde, k: Tonalidad, n: Notacion) => { const t = textoAcorde(a, k, n === 'latina' ? 'latina' : 'cifrado', 'auto'); return t.raiz + t.sufijo; };

// ─── Los doce ─────────────────────────────────────────────────────────────

export const AGENTES: readonly { id: string; nombre: string; trabajo: (x: Contexto) => Omit<Informe, 'id' | 'nombre'> }[] = [
  { id: 'armonia', nombre: 'Armonía', trabajo: armonia },
  { id: 'tonalidad', nombre: 'Tonalidad', trabajo: tonalidad },
  { id: 'partitura', nombre: 'Partitura', trabajo: partitura },
  { id: 'arreglos', nombre: 'Arreglos', trabajo: arreglos },
  { id: 'rearmonizacion', nombre: 'Rearmonización', trabajo: rearmonizar },
  { id: 'bajo', nombre: 'Bajo', trabajo: bajo },
  { id: 'guitarra', nombre: 'Guitarra', trabajo: guitarra },
  { id: 'voces', nombre: 'Voces', trabajo: voces },
  { id: 'bateria', nombre: 'Batería', trabajo: bateria },
  { id: 'vientos', nombre: 'Vientos', trabajo: vientos },
  { id: 'ensayo', nombre: 'Ensayo', trabajo: ensayo },
  { id: 'repertorio', nombre: 'Repertorio', trabajo: repertorio },
];

/** null si todavía no hay acordes o tono con qué trabajar. */
export function consultar(m: Material, notacion: Notacion): Informe[] | null {
  const x = contexto(m, notacion);
  return x && AGENTES.map(({ id, nombre, trabajo }) => ({ id, nombre, ...trabajo(x) }));
}
