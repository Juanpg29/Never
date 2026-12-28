// Texto RV1960: versículos guardados por la iglesia o un servicio autorizado con su clave.
// Nunca se sustituye por otra versión: si la cuenta no tiene RV1960, se avisa.

export const CREDITO = 'Reina-Valera 1960® © Sociedades Bíblicas en América Latina, 1960. Renovado © Sociedades Bíblicas Unidas, 1988.';

// Cuatro citas para probar las pantallas recién instalada.
const PRUEBA = {
  'GEN.1.1': 'En el principio creó Dios los cielos y la tierra.',
  'PSA.23.1': 'Jehová es mi pastor; nada me faltará.',
  'JHN.3.16': 'Porque de tal manera amó Dios al mundo, que ha dado a su Hijo unigénito, para que todo aquel que en él cree, no se pierda, mas tenga vida eterna.',
  'PHP.4.13': 'Todo lo puedo en Cristo que me fortalece.',
};

export class Aviso extends Error {}
/** No hay texto propio: la ventana del proyector lo abre en Bible.com. */
export class SinTexto extends Error {}

const SERVICIOS = {
  youversion: {
    base: 'https://api.youversion.com/v1',
    cabecera: 'X-YVP-App-Key',
    lista: '/bibles?language_ranges[]=es&page_size=99',
    verso: (biblia, id) => `/bibles/${biblia}/passages/${id}?format=text`,
    texto: r => r.content,
  },
  apibible: {
    base: 'https://rest.api.bible/v1',
    cabecera: 'api-key',
    lista: '/bibles?language=spa',
    verso: (biblia, id) => `/bibles/${biblia}/verses/${id}?content-type=text&include-verse-numbers=false&include-titles=false&include-notes=false`,
    texto: r => r.data?.content,
  },
};
export const esServicio = s => Object.hasOwn(SERVICIOS, s);

async function pedir(servicio, clave, ruta, buscar) {
  const s = SERVICIOS[servicio];
  let r;
  try {
    r = await buscar(s.base + ruta, { headers: { [s.cabecera]: clave, accept: 'application/json' }, signal: AbortSignal.timeout(10_000) });
  } catch {
    throw new Aviso('No hay conexión con el servicio de la Biblia. Revise internet.');
  }
  if (r.status === 404) return null;
  if (r.status === 401 || r.status === 403) throw new Aviso('El servicio no aceptó la clave, o la cuenta no tiene permiso para RV1960.');
  if (r.status === 429) throw new Aviso('Se alcanzó el límite de consultas del servicio. Espere un momento.');
  if (!r.ok) throw new Aviso(`El servicio de la Biblia falló (${r.status}).`);
  return { dato: await r.json(), segundos: duracion(r) };
}

// Los servicios fijan cuánto se puede guardar una respuesta; sin permiso expreso, no se guarda.
function duracion(r) {
  const c = r.headers.get('cache-control') || '';
  if (/no-store|no-cache|private/i.test(c)) return 0;
  return Math.max(0, Number(/max-age=(\d+)/i.exec(c)?.[1] || 0) - Number(r.headers.get('age') || 0));
}

const es1960 = b => /1960|rvr?60\b/i.test([b.abbreviation, b.abbreviationLocal, b.localized_abbreviation, b.name, b.nameLocal, b.title, b.localized_title].join(' '));

/** Comprueba la clave y devuelve el id y el crédito oficial de RV1960 en esa cuenta. */
export async function conectar(servicio, clave, buscar = fetch) {
  const lista = await pedir(servicio, clave, SERVICIOS[servicio].lista, buscar);
  const biblia = (lista?.dato.data || []).find(es1960);
  if (!biblia) throw new Aviso('La clave funciona, pero la cuenta no tiene Reina-Valera 1960. Actívela en la página del servicio y vuelva a intentarlo.');
  const id = String(biblia.id);
  const r = await pedir(servicio, clave, `/bibles/${encodeURIComponent(id)}`, buscar);
  const ficha = r?.dato.data || r?.dato || {};
  const credito = String(ficha.copyright || ficha.promotional_content || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  return { biblia: id, credito: credito || CREDITO };
}

export function crearBiblia(leerConfig, guardados, buscar = fetch) {
  const memoria = new Map();
  /** Texto del versículo, o null si no existe. */
  return async function verso(libro, cap, n) {
    const id = `${libro}.${cap}.${n}`;
    const c = leerConfig();
    const propio = guardados.get(id) || PRUEBA[id];
    if (propio) return propio;
    if (!c.clave) throw new SinTexto();
    const llave = `${c.servicio}/${c.biblia}/${id}`;
    const guardado = memoria.get(llave);
    if (guardado?.hasta > Date.now()) return guardado.texto;
    const r = await pedir(c.servicio, c.clave, SERVICIOS[c.servicio].verso(encodeURIComponent(c.biblia), id), buscar);
    const texto = r && String(SERVICIOS[c.servicio].texto(r.dato) || '').replace(/¶/g, '').replace(/\s+/g, ' ').trim();
    if (!texto) return null;
    if (memoria.size > 500) memoria.delete(memoria.keys().next().value);
    if (r.segundos) memoria.set(llave, { texto, hasta: Date.now() + r.segundos * 1000 });
    return texto;
  };
}

/** Separa un pasaje pegado en versículos. Los rangos necesitan los números: "4 El amor... 5 no hace..." */
export function separarPasaje(texto, desde, hasta) {
  const t = texto.replace(/\s+/g, ' ').trim();
  if (desde === hasta) {
    const solo = t.replace(new RegExp(`^${desde}(?!\\d)[.\\s]*`), '').trim();
    return solo ? [solo] : null;
  }
  const inicios = [];
  let i = 0;
  for (let n = desde; n <= hasta; n++) {
    const m = new RegExp(`(?<!\\d)${n}(?!\\d)[.\\s]*`).exec(t.slice(i));
    if (!m) return null;
    inicios.push([i + m.index, i + m.index + m[0].length]);
    i += m.index + m[0].length;
  }
  const partes = inicios.map(([, a], k) => t.slice(a, inicios[k + 1]?.[0]).trim());
  return partes.every(Boolean) ? partes : null;
}
