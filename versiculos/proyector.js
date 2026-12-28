// Lo que se está mostrando en las pantallas y cómo se avanza.
import { interpretar } from './citas.js';
import { Aviso, SinTexto } from './biblia.js';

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

export function crearProyector(verso, leerCredito, alCambiar) {
  let actual = null, pagina = 0, visible = false, turno = 0;

  const estado = () => {
    if (!visible) return { visible: false };
    if (actual.externo) {
      const { libro, cap, desde: d, hasta: h } = actual;
      const tramo = `${d}${h > d ? `-${h}` : ''}`;
      return {
        visible: true, referencia: `${libro.nombre} ${cap}:${tramo}`, versos: [], pagina: 1, paginas: 1,
        externo: `https://www.bible.com/es/bible/149/${libro.id}.${cap}.${tramo}.RVR1960`,
      };
    }
    const versos = actual.paginas[pagina];
    const a = versos[0].n, b = versos.at(-1).n;
    return {
      visible: true,
      referencia: `${actual.libro.nombre} ${actual.cap}:${a}${b > a ? `-${b}` : ''}`,
      versos, credito: leerCredito(), pagina: pagina + 1, paginas: actual.paginas.length,
    };
  };
  const publicar = () => { alCambiar(estado()); return { hecho: true, estado: estado() }; };

  async function buscar(libro, cap, desde, hasta) {
    const fin = Math.min(hasta, desde + VERSOS_MAXIMO - 1);
    let textos;
    try {
      textos = await Promise.all(Array.from({ length: fin - desde + 1 }, (_, i) => verso(libro.id, cap, desde + i)));
    } catch (e) {
      if (e instanceof SinTexto) return { libro, cap, desde, hasta: fin, paginas: [], externo: true };
      throw e;
    }
    const versos = [];
    for (const [i, texto] of textos.entries()) {
      if (!texto) break;
      versos.push({ n: desde + i, texto });
    }
    return versos.length ? { libro, cap, desde, hasta: versos.at(-1).n, paginas: paginar(versos) } : null;
  }

  async function decir(texto, opciones) {
    const p = interpretar(texto, opciones);
    if (!p) return { hecho: false };
    if (p.error) return { hecho: false, aviso: p.error };
    // Si llega otra petición mientras se busca el texto, gana la última.
    const mio = ++turno;
    if (p.orden === 'limpiar') { visible = false; return publicar(); }

    if (p.orden !== 'cita' && !actual) return { hecho: false, aviso: 'Primero diga una cita completa.' };
    if (p.orden === 'siguiente' && pagina < actual.paginas.length - 1) { pagina++; visible = true; return publicar(); }
    if (p.orden === 'anterior' && pagina > 0) { pagina--; visible = true; return publicar(); }

    try {
      let nuevo;
      if (p.orden === 'cita') nuevo = await buscar(p.libro, p.cap, p.desde, p.hasta);
      else if (p.orden === 'verso') nuevo = await buscar(actual.libro, actual.cap, p.desde, p.hasta);
      else if (p.orden === 'siguiente') {
        const { libro, cap, hasta } = actual;
        nuevo = await buscar(libro, cap, hasta + 1, hasta + 1);
        if (!nuevo && cap < libro.caps) nuevo = await buscar(libro, cap + 1, 1, 1);
      } else {
        const { libro, cap, desde } = actual;
        if (desde === 1) return { hecho: false, aviso: 'Es el primer versículo del capítulo.' };
        nuevo = await buscar(libro, cap, desde - 1, desde - 1);
      }
      if (mio !== turno) return { hecho: false };
      if (!nuevo) {
        const donde = p.orden === 'cita' ? `${p.libro.nombre} ${p.cap}:${p.desde}` : 'ese versículo';
        return { hecho: false, aviso: `No existe ${donde}.` };
      }
      actual = nuevo; pagina = 0; visible = true;
      return publicar();
    } catch (e) {
      if (e instanceof Aviso) return { hecho: false, aviso: e.message };
      throw e;
    }
  }
  return { estado, decir };
}
