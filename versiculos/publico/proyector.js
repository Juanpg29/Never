// Lo que se está mostrando en las pantallas y cómo se avanza.
import { interpretar, leerCita } from './citas.js';
import { CREDITO } from './biblia.js';

const VERSOS_MAXIMO = 30;
const LETRAS_POR_PAGINA = 380;

function paginar(versos) {
  const paginas = [];
  let largo = Infinity;
  for (const v of versos) {
    if (largo + v.texto.length > LETRAS_POR_PAGINA) { paginas.push([]); largo = 0; }
    paginas.at(-1).push(v);
    largo += v.texto.length;
  }
  return paginas;
}

const tramo = (a, b) => `${a}${b > a ? `-${b}` : ''}`;

/** `verso(id)` devuelve el texto guardado o undefined. */
export function crearProyector(verso, alCambiar) {
  let actual = null, pagina = 0, visible = false;

  const estado = () => {
    if (!visible) return { visible: false };
    const { libro, cap, desde, hasta, paginas } = actual;
    const nombre = `${libro.nombre} ${cap}:`;
    const base = { visible: true, cita: nombre + tramo(desde, hasta), pagina: pagina + 1 };
    if (!paginas.length) return {
      ...base, referencia: base.cita, versos: [], paginas: 1,
      externo: `https://www.bible.com/es/bible/149/${libro.id}.${cap}.${tramo(desde, hasta)}.RVR1960`,
    };
    const versos = paginas[pagina];
    return { ...base, referencia: nombre + tramo(versos[0].n, versos.at(-1).n), versos, credito: CREDITO, paginas: paginas.length };
  };

  function buscar(libro, cap, desde, hasta) {
    const fin = Math.min(hasta, desde + VERSOS_MAXIMO - 1);
    const versos = [];
    for (let n = desde; n <= fin; n++) versos.push({ n, texto: verso(`${libro.id}.${cap}.${n}`) });
    return { libro, cap, desde, hasta: fin, paginas: versos.every(v => v.texto) ? paginar(versos) : [] };
  }

  function decir(texto, opciones) {
    const p = interpretar(texto, opciones);
    if (!p) return { hecho: false };
    if (p.error) return { hecho: false, aviso: p.error };
    const mostrar = (nuevo, pag = 0) => {
      actual = nuevo; pagina = pag; visible = true;
      alCambiar(estado());
      return { hecho: true, estado: estado() };
    };
    if (p.orden === 'limpiar') { visible = false; alCambiar(estado()); return { hecho: true, estado: estado() }; }
    if (p.orden === 'cita') return mostrar(buscar(p.libro, p.cap, p.desde, p.hasta));
    if (!actual) return { hecho: false, aviso: 'Primero diga una cita completa.' };
    const { libro, cap, desde, hasta, paginas } = actual;
    if (p.orden === 'verso') return mostrar(buscar(libro, cap, p.desde, p.hasta));
    if (p.orden === 'siguiente') return pagina < paginas.length - 1 ? mostrar(actual, pagina + 1) : mostrar(buscar(libro, cap, hasta + 1, hasta + 1));
    if (pagina > 0) return mostrar(actual, pagina - 1);
    if (desde === 1) return { hecho: false, aviso: 'Es el primer versículo del capítulo.' };
    return mostrar(buscar(libro, cap, desde - 1, desde - 1));
  }

  /** Sigue desde lo que muestra la sala: al recargar la página o si controla otra persona. */
  function adoptar(e) {
    visible = false;
    if (!e.visible) return;
    const c = leerCita(String(e.cita));
    if (!c || c.error) return;
    actual = buscar(c.libro, c.cap, c.desde, c.hasta);
    pagina = Math.min(Math.max(0, (e.pagina | 0) - 1), Math.max(0, actual.paginas.length - 1));
    visible = true;
  }
  return { estado, decir, adoptar };
}
