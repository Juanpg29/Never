// Texto RV1960 propio: los versículos que guarda la iglesia. Nunca se sustituye por otra versión.

export const CREDITO = 'Reina-Valera 1960® © Sociedades Bíblicas en América Latina, 1960. Renovado © Sociedades Bíblicas Unidas, 1988.';

// Cuatro citas para probar las pantallas recién instalada.
const PRUEBA = {
  'GEN.1.1': 'En el principio creó Dios los cielos y la tierra.',
  'PSA.23.1': 'Jehová es mi pastor; nada me faltará.',
  'JHN.3.16': 'Porque de tal manera amó Dios al mundo, que ha dado a su Hijo unigénito, para que todo aquel que en él cree, no se pierda, mas tenga vida eterna.',
  'PHP.4.13': 'Todo lo puedo en Cristo que me fortalece.',
};

/** Texto guardado del versículo, o undefined: entonces se abre en Bible.com. */
export const leerVerso = (guardados, id) => guardados[id] || PRUEBA[id];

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
