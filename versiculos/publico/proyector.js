// Lo que se está mostrando en las pantallas y cómo se avanza.
import { interpretar, leerCita } from './citas.js';
import { RV1909, RV1960 } from './biblia.js';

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

/**
 * `guardado(id)`: texto RV1960 de la iglesia o undefined.
 * `completa()`: { JHN: [[versículo, ...], ...] } en RV1909; null si aún carga; false si se prefiere abrir RV1960 en la web.
 */
export function crearProyector(guardado, completa, alCambiar) {
  let actual = null, pagina = 0, visible = false;

  const estado = () => {
    if (!visible) return { visible: false };
    const { libro, cap, desde, hasta, paginas, fuente } = actual;
    const nombre = `${libro.nombre} ${cap}:`;
    const base = { visible: true, cita: nombre + tramo(desde, hasta), pagina: pagina + 1 };
    if (!fuente) return {
      ...base, referencia: base.cita, version: 'RV1960', versos: [], paginas: 1,
      externo: `https://www.biblegateway.com/passage/?search=${encodeURIComponent(base.cita)}&version=RVR1960&interface=print`,
    };
    const versos = paginas[pagina];
    return { ...base, referencia: nombre + tramo(versos[0].n, versos.at(-1).n), versos, ...fuente, paginas: paginas.length };
  };

  /** El pasaje, o un texto con el motivo por el que no se puede mostrar. */
  function buscar(libro, cap, desde, hasta) {
    let fin = Math.min(hasta, desde + VERSOS_MAXIMO - 1);
    const reunir = leer => {
      const versos = [];
      for (let n = desde; n <= fin; n++) versos.push({ n, texto: leer(n) });
      return versos.every(v => v.texto) && versos;
    };
    const listo = (versos, fuente) => ({ libro, cap, desde, hasta: fin, paginas: paginar(versos), fuente });
    const propios = reunir(n => guardado(`${libro.id}.${cap}.${n}`));
    if (propios) return listo(propios, RV1960);
    const biblia = completa();
    if (biblia === false) return { libro, cap, desde, hasta: fin, paginas: [], fuente: null };
    if (!biblia) return 'La Biblia se está cargando. Repita la cita en unos segundos.';
    const capitulo = biblia[libro.id][cap - 1];
    if (desde > capitulo.length) return `${libro.nombre} ${cap} termina en el versículo ${capitulo.length}.`;
    fin = Math.min(fin, capitulo.length);
    return listo(reunir(n => capitulo[n - 1]), RV1909);
  }

  function decir(texto, opciones) {
    const p = interpretar(texto, opciones);
    if (!p) return { hecho: false };
    if (p.error) return { hecho: false, aviso: p.error };
    const mostrar = (nuevo, pag = 0) => {
      if (typeof nuevo === 'string') return { hecho: false, aviso: nuevo };
      actual = nuevo; pagina = pag; visible = true;
      alCambiar(estado());
      return { hecho: true, estado: estado() };
    };
    if (p.orden === 'limpiar') { visible = false; alCambiar(estado()); return { hecho: true, estado: estado() }; }
    if (p.orden === 'cita') return mostrar(buscar(p.libro, p.cap, p.desde, p.hasta));
    if (!actual) return { hecho: false, aviso: 'Primero diga una cita completa.' };
    const { libro, cap, desde, hasta, paginas } = actual;
    const biblia = completa();
    if (p.orden === 'verso') return mostrar(buscar(libro, cap, p.desde, p.hasta));
    if (p.orden === 'siguiente') {
      if (pagina < paginas.length - 1) return mostrar(actual, pagina + 1);
      if (!biblia || hasta < biblia[libro.id][cap - 1].length) return mostrar(buscar(libro, cap, hasta + 1, hasta + 1));
      return cap < libro.caps ? mostrar(buscar(libro, cap + 1, 1, 1)) : { hecho: false, aviso: `Aquí termina ${libro.nombre}.` };
    }
    if (pagina > 0) return mostrar(actual, pagina - 1);
    if (desde > 1) return mostrar(buscar(libro, cap, desde - 1, desde - 1));
    if (cap === 1 || !biblia) return { hecho: false, aviso: cap === 1 ? `Aquí empieza ${libro.nombre}.` : 'Es el primer versículo del capítulo.' };
    const ultimo = biblia[libro.id][cap - 2].length;
    return mostrar(buscar(libro, cap - 1, ultimo, ultimo));
  }

  /** Sigue desde lo que muestra la sala: al recargar la página o si controla otra persona. */
  function adoptar(e) {
    visible = false;
    if (!e.visible) return;
    const c = leerCita(String(e.cita));
    if (!c || c.error) return;
    const nuevo = buscar(c.libro, c.cap, c.desde, c.hasta);
    if (typeof nuevo === 'string') return;
    actual = nuevo;
    pagina = Math.min(Math.max(0, (e.pagina | 0) - 1), Math.max(0, actual.paginas.length - 1));
    visible = true;
  }
  return { estado, decir, adoptar };
}
