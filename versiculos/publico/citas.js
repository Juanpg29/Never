// Convierte lo que se dice o se escribe ("primera de Juan cuatro ocho") en una cita.

import { LARGOS } from './largos.js';

// id del libro, nombre, capítulos y otras formas de decirlo (sin acentos).
const L = (id, nombre, caps, ...otros) => ({ id, nombre, caps, otros });
export const LIBROS = [
  L('GEN', 'Génesis', 50), L('EXO', 'Éxodo', 40), L('LEV', 'Levítico', 27), L('NUM', 'Números', 36),
  L('DEU', 'Deuteronomio', 34), L('JOS', 'Josué', 24), L('JDG', 'Jueces', 21), L('RUT', 'Rut', 4, 'ruth'),
  L('1SA', '1 Samuel', 31), L('2SA', '2 Samuel', 24), L('1KI', '1 Reyes', 22), L('2KI', '2 Reyes', 25),
  L('1CH', '1 Crónicas', 29), L('2CH', '2 Crónicas', 36), L('EZR', 'Esdras', 10), L('NEH', 'Nehemías', 13),
  L('EST', 'Ester', 10, 'esther'), L('JOB', 'Job', 42), L('PSA', 'Salmos', 150, 'salmo'),
  L('PRO', 'Proverbios', 31, 'proverbio'), L('ECC', 'Eclesiastés', 12),
  L('SNG', 'Cantares', 8, 'cantar de los cantares', 'cantar'), L('ISA', 'Isaías', 66), L('JER', 'Jeremías', 52),
  L('LAM', 'Lamentaciones', 5, 'lamentaciones de jeremias'), L('EZK', 'Ezequiel', 48, 'exequiel', 'ecequiel'), L('DAN', 'Daniel', 12),
  L('HOS', 'Oseas', 14), L('JOL', 'Joel', 3), L('AMO', 'Amós', 9), L('OBA', 'Abdías', 1), L('JON', 'Jonás', 4),
  L('MIC', 'Miqueas', 7), L('NAM', 'Nahúm', 3), L('HAB', 'Habacuc', 3, 'habacuq', 'abacuc'), L('ZEP', 'Sofonías', 3, 'sofonia'),
  L('HAG', 'Hageo', 2, 'ageo'), L('ZEC', 'Zacarías', 14), L('MAL', 'Malaquías', 4, 'malaquia'),
  L('MAT', 'Mateo', 28), L('MRK', 'Marcos', 16), L('LUK', 'Lucas', 24), L('JHN', 'Juan', 21),
  L('ACT', 'Hechos', 28, 'hechos de los apostoles'), L('ROM', 'Romanos', 16),
  L('1CO', '1 Corintios', 16), L('2CO', '2 Corintios', 13), L('GAL', 'Gálatas', 6), L('EPH', 'Efesios', 6),
  L('PHP', 'Filipenses', 4), L('COL', 'Colosenses', 4), L('1TH', '1 Tesalonicenses', 5),
  L('2TH', '2 Tesalonicenses', 3), L('1TI', '1 Timoteo', 6), L('2TI', '2 Timoteo', 4), L('TIT', 'Tito', 3),
  L('PHM', 'Filemón', 1), L('HEB', 'Hebreos', 13), L('JAS', 'Santiago', 5), L('1PE', '1 Pedro', 5),
  L('2PE', '2 Pedro', 3), L('1JN', '1 Juan', 5), L('2JN', '2 Juan', 1), L('3JN', '3 Juan', 1),
  L('JUD', 'Judas', 1), L('REV', 'Apocalipsis', 22, 'apocalipsi', 'apocalipse', 'revelacion'),
];

const VERSO_MAXIMO = 176; // Salmo 119
const plano = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const NOMBRES = LIBROS.flatMap(libro => {
  const [, orden, nombre] = /^(?:(\d) )?(.+)$/.exec(plano(libro.nombre));
  return [nombre, ...libro.otros].map(n => ({ libro, orden: Number(orden || 0), palabras: n.split(' ') }));
}).sort((a, b) => b.palabras.length - a.palabras.length);

const UNIDADES = { un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9 };
const FIJOS = {
  diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18,
  diecinueve: 19, veinte: 20, veintiun: 21, veintiuno: 21, veintidos: 22, veintitres: 23, veinticuatro: 24,
  veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29,
  primer: 1, primero: 1, primera: 1, segundo: 2, segunda: 2, tercer: 3, tercero: 3, tercera: 3, cuarto: 4, quinto: 5,
  sexto: 6, septimo: 7, octavo: 8, noveno: 9, decimo: 10,
};
const DECENAS = { treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90 };

// Texto -> lista de palabras y números. "treinta y uno" es 31; "tres dieciséis" son 3 y 16.
export function trocear(texto) {
  const p = plano(texto)
    .replace(/(\d)\s*[-–—]\s*(?=\d)/g, '$1 al ')
    .replace(/(\d)\s*:\s*(?=\d)/g, '$1 dp ')
    .replace(/\b([123])\s*(?:ra|era|ro|ero|da|do|a|o|º|ª)(?![a-z])/g, '$1 ')
    .replace(/(\d)(?=[a-z])/g, '$1 ')
    .replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
  const salida = [];
  for (let i = 0; i < p.length; i++) {
    if (/^\d+$/.test(p[i])) { salida.push(Number(p[i])); continue; }
    let n = 0, j = i, hay = false;
    if (p[j] === 'cien' || p[j] === 'ciento') { n = 100; j++; hay = true; }
    if (Object.hasOwn(DECENAS, p[j])) {
      n += DECENAS[p[j++]]; hay = true;
      if (p[j] === 'y' && Object.hasOwn(UNIDADES, p[j + 1])) { n += UNIDADES[p[j + 1]]; j += 2; }
    } else if (Object.hasOwn(FIJOS, p[j])) { n += FIJOS[p[j++]]; hay = true; }
    else if (Object.hasOwn(UNIDADES, p[j])) { n += UNIDADES[p[j++]]; hay = true; }
    if (hay) { salida.push(n); i = j - 1; } else salida.push(p[i]);
  }
  return salida;
}

const esNum = x => typeof x === 'number';
const CAPITULO = new Set(['capitulo', 'capitulos', 'cap']);
const VERSICULO = new Set(['versiculo', 'versiculos', 'verso', 'versos', 'vers', 'v']);
const RELLENO = new Set(['el', 'en', 'del', 'de', 'la', 'los', 'desde', 'y', 'numero', 'con', 'punto', 'coma', 'dp']);
const HASTA = new Set(['al', 'a', 'hasta']);
const ENTRE = new Set(['de', 'del', 'a', 'la', 'los', 'san', 'carta', 'epistola', 'libro', 'pablo', 'apostol']);
// "Marcos 10 15 personas vinieron" no es una cita.
const COSAS = new Set(['persona', 'personas', 'segundos', 'minuto', 'minutos', 'hora', 'horas', 'dia', 'dias', 'semana', 'semanas',
  'mes', 'meses', 'ano', 'anos', 'vez', 'veces', 'peso', 'pesos', 'dolar', 'dolares', 'metros', 'kilos', 'millas', 'hombres', 'mujeres',
  'ninos', 'jovenes', 'hijos', 'familias', 'por', 'mil', 'sorteo', 'puntos']);

const largo = (libro, cap) => LARGOS[libro.id][cap - 1] || 0;
export const FINAL = Infinity; // "hasta el final del capítulo"

// El dictado a veces junta los números: "Juan 316" es Juan 3:16. Solo valen cortes que existen en la Biblia.
function separar(n, libro) {
  const s = String(n), validos = [];
  for (const corte of [s.length - 2, s.length - 1, s.length - 3]) {
    if (corte < 1 || s[corte] === '0') continue;
    const c = Number(s.slice(0, corte)), v = Number(s.slice(corte));
    if (c >= 1 && v <= largo(libro, c)) validos.push([c, v]);
  }
  return validos;
}

// Lo que sigue al primer versículo: "al 18", "y 17", "en adelante", "al 4:2".
function leerFin(t, i, libro, cap, desde) {
  const solo = { capFin: cap, hasta: desde, sig: i };
  let j = i;
  if (t[j] === 'en' && t[j + 1] === 'adelante') return { capFin: cap, hasta: FINAL, sig: j + 2 };
  if (t[j] === desde + 1) return { capFin: cap, hasta: t[j], sig: j + 1 };
  if (t[j] === 'y') {
    j++;
    while (t[j] === 'el' || VERSICULO.has(t[j])) j++;
    return t[j] === desde + 1 ? { capFin: cap, hasta: t[j], sig: j + 1 } : solo;
  }
  if (!HASTA.has(t[j])) return solo;
  j++;
  let dijoCap = false;
  while (t[j] === 'el' || VERSICULO.has(t[j]) || CAPITULO.has(t[j])) dijoCap = CAPITULO.has(t[j++]) || dijoCap;
  if (t[j] === 'final' || t[j] === 'fin') return { capFin: cap, hasta: FINAL, sig: j + 1 };
  if (!esNum(t[j])) return solo;
  const x = t[j];
  let k = j + 1, separado = false;
  while (t[k] === 'dp' || VERSICULO.has(t[k]) || (t[k] === 'el' && VERSICULO.has(t[k + 1]))) { separado = true; k++; }
  const otro = x > cap && x <= libro.caps;
  if (otro && esNum(t[k]) && (dijoCap || separado || x <= desde)) return { capFin: x, hasta: t[k], sig: k + 1 };
  if (otro && dijoCap) return { capFin: x, hasta: FINAL, sig: j + 1 };
  return x > desde ? { capFin: cap, hasta: x, sig: j + 1 } : solo;
}

function leerDesde(t, i, libro, capAntes) {
  let cap = capAntes, verso = null, tipo = null, dijo = Boolean(capAntes), duda = false, sig = i;
  for (; i < t.length; i++) {
    const x = t[i];
    if (CAPITULO.has(x)) { tipo = 'c'; dijo = true; continue; }
    if (VERSICULO.has(x)) { tipo = 'v'; dijo = true; continue; }
    if (RELLENO.has(x)) continue;
    if (!esNum(x)) break;
    if (tipo !== 'v' && cap === null) {
      if (x >= 1 && x <= libro.caps) { cap = x; tipo = null; sig = i + 1; continue; }
      // Libros de un capítulo: "Judas 24" y también "Judas 1:24".
      if (libro.caps === 1 && tipo !== 'c' && x <= VERSO_MAXIMO) { cap = 1; verso = x; break; }
      const pares = tipo === 'c' ? [] : separar(x, libro);
      if (!pares.length) return { error: `${libro.nombre} tiene ${libro.caps} ${libro.caps === 1 ? 'capítulo' : 'capítulos'}` };
      [cap, verso] = pares[0];
      duda = pares.length > 1;
      break;
    }
    if (cap === null) { if (libro.caps !== 1) return null; cap = 1; }
    verso = x;
    break;
  }
  if (cap === null) return null;
  if (verso === null) return { libro, cap, desde: 1, capFin: cap, hasta: FINAL, soloCapitulo: true, dijo, sig };
  if (verso < 1 || verso > VERSO_MAXIMO) return null;
  const fin = leerFin(t, i + 1, libro, cap, verso);
  // "Santiago uno dos tres" suele ser una prueba de sonido.
  if (!dijo && verso === cap + 1 && fin.hasta === verso + 1 && !HASTA.has(t[i + 1]) && t[i + 1] !== 'y') duda = true;
  return { libro, cap, desde: verso, ...fin, soloCapitulo: false, dijo, duda };
}

/** Última cita dicha en el texto; {error} si es imposible; null si no hay ninguna. */
export function leerCita(texto) {
  const t = trocear(texto);
  let ultima = null;
  for (let i = 0; i < t.length; i++) {
    const hallados = NOMBRES.filter(n => n.palabras.every((p, k) => t[i + k] === p));
    if (!hallados.length) continue;
    const palabras = hallados[0].palabras.length;

    let k = i - 1;
    while (k >= 0 && ENTRE.has(t[k])) k--;
    let orden = 0, capAntes = null, versoAntes = null;
    if (esNum(t[k])) {
      if (CAPITULO.has(t[k - 1])) {
        capAntes = t[k];
        // "versículo 16 del capítulo 3 de Juan"
        let m = k - 2;
        while (RELLENO.has(t[m])) m--;
        if (esNum(t[m]) && VERSICULO.has(t[m - 1])) versoAntes = t[m];
      } else if (!VERSICULO.has(t[k - 1])) orden = t[k];
    }
    const elegido = hallados.find(n => n.orden === orden) || hallados.find(n => n.orden === 0);
    if (!elegido) { // "Corintios 13:4" sin decir primera o segunda: se ofrecen las que existan
      const nombre = hallados[0].libro.nombre.slice(2);
      const opciones = hallados.map(n => leerDesde(t, i + palabras, n.libro, capAntes)).filter(c => c && !c.error && c.desde <= largo(c.libro, c.cap));
      if (opciones.length) ultima = { error: `¿Primera o segunda de ${nombre}?`, opciones };
      continue;
    }
    const { libro } = elegido;
    if (capAntes > libro.caps) { ultima = { error: `${libro.nombre} tiene ${libro.caps} capítulos` }; continue; }
    let cita = leerDesde(t, i + palabras, libro, capAntes);
    if (versoAntes && cita?.soloCapitulo) cita = { ...cita, desde: versoAntes, hasta: versoAntes, soloCapitulo: false };
    if (cita && !cita.error) {
      if (COSAS.has(t[cita.sig]) || t[cita.sig + 1] === 'mas') cita = cita.soloCapitulo && !cita.dijo ? null : { ...cita, duda: true };
      else if (libro.id === 'NUM' && t[i - 1] === 'los' && !cita.dijo) cita.duda = true;
    }
    if (cita) ultima = cita;
    i += palabras - 1;
  }
  return ultima;
}

const CORTESIA = /^(?:(?:y|pues|bueno|ok|okey|entonces|ahora|hermano|hermana) )+|(?: (?:por favor|porfa|gracias|ahora|hermano|hermana|amen))+$/g;
const MOVER = '(?:(?:pasa|pasar|pase|pasemos|ve|vamos|vaya|avanza|avancemos|pon|muestra|lee|leamos) )?(?:(?:a|al|a el|el|la|a la) )?';
const VOLVER = '(?:(?:regresa|regresar|regrese|regresemos|vuelve|volver|vuelva|volvamos|ve|vamos|pon|muestra|lee) )?(?:(?:a|al|el|la|a la) )?';
const COSA = '(?:versiculo|verso|parte|pagina)';
const ORDENES = [
  ['siguiente', new RegExp(`^${MOVER}(?:siguiente|proximo|proxima)(?: ${COSA})?$|^${MOVER}${COSA} siguiente$|^(?:sigue|siga|sigamos|avanza|adelante)$`)],
  ['anterior', new RegExp(`^${VOLVER}anterior(?: ${COSA})?$|^${VOLVER}${COSA} anterior$|^(?:para |hacia )?atras$|^(?:regresa|regresar|vuelve|volver)$`)],
  ['limpiar', /^(?:limpiar|limpia|limpie|borrar|borra|borre|quitar|quita|quite|apagar|apaga|apague) (?:la |las |el |los )?(?:pantallas?|versiculos?|versos?|textos?)$|^(?:limpiar|borrar|quitar|limpiala|borralo|quitalo|quitarlo|apagala|apagar)$|^pantalla (?:en )?(?:negro|negra|blanco)$/],
];

/** Interpreta una frase. Las órdenes solo valen si son la frase completa, para no saltar en plena predicación. */
export function interpretar(texto, { voz = false } = {}) {
  const frase = trocear(texto).join(' ').replace(CORTESIA, '').replace(CORTESIA, '');
  for (const [orden, patron] of ORDENES) if (patron.test(frase)) return { orden };

  // "versículo 18", "lee el versículo 18 al 20", "el 18"
  const m = new RegExp(`^${MOVER}(${COSA}s? )?(\\d+)(?: (?:al|a|hasta|y)(?: el)? (\\d+))?$`).exec(frase);
  if (m && (m[1] || !voz || /^el /.test(frase))) {
    const desde = Number(m[2]), hasta = Number(m[3] || desde);
    if (desde >= 1 && hasta >= desde && hasta <= VERSO_MAXIMO) return { orden: 'verso', desde, hasta, duda: !m[1] };
  }

  const cita = leerCita(texto);
  if (!cita || cita.error) return cita;
  // Al hablar, "Marcos 2..." puede ser cualquier cosa: sin "capítulo", o si no es un salmo, solo se sugiere.
  const duda = Boolean(cita.duda || (cita.soloCapitulo && !cita.dijo && cita.libro.id !== 'PSA'));
  return { orden: 'cita', ...cita, duda };
}

/** ¿Continúa la frase anterior? "Juan tres" ... "dieciséis" */
export function esContinuacion(texto) {
  const t = trocear(texto).filter(x => x !== 'el' && x !== 'y');
  return esNum(t[0]) || (VERSICULO.has(t[0]) && esNum(t[1]));
}
