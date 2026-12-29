// Lo que se está mostrando en las pantallas y cómo se avanza.
import { FINAL, interpretar, leerCita } from './citas.js';
import { RV1909, RV1960, modernizar } from './biblia.js';
import { LARGOS } from './largos.js';

const VERSOS_MAXIMO = 200;

function paginar(versos, letras) {
  const paginas = [];
  let largo = Infinity;
  for (const v of versos) {
    if (largo + v.texto.length > letras) { paginas.push([]); largo = 0; }
    paginas.at(-1).push(v);
    largo += v.texto.length;
  }
  return paginas;
}

/** "Juan 3:16", "Juan 3:16-18" o "Juan 3:16-4:2" */
function escribir(libro, a, b) {
  const fin = b.cap !== a.cap ? `-${b.cap}:${b.n}` : b.n > a.n ? `-${b.n}` : '';
  return `${libro.nombre} ${a.cap}:${a.n}${fin}`;
}

/**
 * `guardado(id)`: texto RV1960 de la iglesia o undefined.
 * `biblia()`: { JHN: [[versículo, ...], ...] } en RV1909, o null si aún carga.
 * `ajustes()`: { web, antiguo, letras }: abrir lo no guardado en la web, dejar la ortografía de 1909, letras por parte.
 */
export function crearProyector(guardado, biblia, ajustes, alCambiar) {
  let actual = null, pagina = 0, visible = false;

  const estado = () => {
    if (!visible) return { visible: false };
    const { libro, puntos, paginas, fuente } = actual;
    const cita = escribir(libro, puntos[0], puntos.at(-1));
    const base = { visible: true, cita, pagina: pagina + 1 };
    if (!fuente) return {
      ...base, referencia: cita, version: 'RV1960', versos: [], paginas: 1,
      externo: `https://www.biblegateway.com/passage/?search=${encodeURIComponent(cita)}&version=RVR1960&interface=print`,
    };
    const versos = paginas[pagina];
    return { ...base, referencia: escribir(libro, versos[0], versos.at(-1)), versos, ...fuente, paginas: paginas.length };
  };

  /** El pasaje, o un texto con el motivo por el que no se puede mostrar. */
  function buscar(libro, cap, desde, capFin = cap, hasta = desde) {
    const largos = LARGOS[libro.id];
    if (desde > largos[cap - 1]) return `${libro.nombre} ${cap} termina en el versículo ${largos[cap - 1]}.`;
    const puntos = [];
    for (let c = cap; c <= capFin; c++) {
      const fin = Math.min(largos[c - 1], c === capFin ? hasta : FINAL);
      for (let n = c === cap ? desde : 1; n <= fin && puntos.length < VERSOS_MAXIMO; n++) puntos.push({ cap: c, n });
    }
    const { web, antiguo, letras } = ajustes();
    const listo = (leer, fuente) => {
      // Al cambiar de capítulo, el número lo dice: 4:1.
      const versos = puntos.map((p, i) => ({ ...p, num: i && p.cap !== puntos[i - 1].cap ? `${p.cap}:${p.n}` : String(p.n), texto: leer(p) }));
      return versos.every(v => v.texto) && { libro, puntos, paginas: paginar(versos, letras), fuente };
    };
    const propio = listo(p => guardado(`${libro.id}.${p.cap}.${p.n}`), RV1960);
    if (propio) return propio;
    if (web) return { libro, puntos, paginas: [], fuente: null };
    const b = biblia();
    if (!b) return 'La Biblia se está cargando. Repita la cita en unos segundos.';
    return listo(p => { const t = b[libro.id][p.cap - 1][p.n - 1]; return antiguo ? t : modernizar(t); }, RV1909);
  }

  const citaDe = c => {
    const fin = Math.min(c.hasta, LARGOS[c.libro.id][c.capFin - 1]);
    return c.soloCapitulo ? `${c.libro.nombre} ${c.cap}` : escribir(c.libro, { cap: c.cap, n: c.desde }, { cap: c.capFin, n: fin });
  };

  /**
   * {hecho, estado} si cambió la pantalla; {aviso} si no se pudo;
   * {sugerencias} con citas para confirmar si hay duda o si se pide confirmar siempre.
   */
  function decir(texto, { voz = false, confirmar = false } = {}) {
    const p = interpretar(texto, { voz });
    if (!p) return { hecho: false };
    if (p.opciones) return { hecho: false, aviso: p.error, sugerencias: p.opciones.map(citaDe) };
    if (p.error) return { hecho: false, aviso: p.error };
    const mostrar = (nuevo, pag = 0) => {
      if (typeof nuevo === 'string') return { hecho: false, aviso: nuevo };
      actual = nuevo; pagina = pag; visible = true;
      alCambiar(estado());
      return { hecho: true, estado: estado() };
    };
    if (p.orden === 'limpiar') { visible = false; alCambiar(estado()); return { hecho: true, estado: estado() }; }
    if (p.orden === 'cita') {
      const nuevo = buscar(p.libro, p.cap, p.desde, p.capFin, p.hasta);
      if (voz && (p.duda || confirmar) && typeof nuevo !== 'string') return { hecho: false, sugerencias: [citaDe(p)] };
      // Una frase dudosa que además no existe no merece un aviso.
      if (voz && p.duda) return { hecho: false };
      return mostrar(nuevo);
    }
    if (!actual) return voz ? { hecho: false } : { hecho: false, aviso: 'Primero diga una cita completa.' };
    const { libro, puntos, paginas } = actual;
    const a = puntos[0], z = puntos.at(-1), largos = LARGOS[libro.id];
    if (p.orden === 'verso') {
      // "Versículo 18" se refiere al capítulo que se está viendo.
      const cap = (paginas[pagina] || puntos)[0].cap;
      if (voz && (p.duda || confirmar)) return p.desde > largos[cap - 1] ? { hecho: false } : { hecho: false, sugerencias: [escribir(libro, { cap, n: p.desde }, { cap, n: Math.min(p.hasta, largos[cap - 1]) })] };
      return mostrar(buscar(libro, cap, p.desde, cap, p.hasta));
    }
    if (p.orden === 'siguiente') {
      if (pagina < paginas.length - 1) return mostrar(actual, pagina + 1);
      if (z.n < largos[z.cap - 1]) return mostrar(buscar(libro, z.cap, z.n + 1));
      return z.cap < libro.caps ? mostrar(buscar(libro, z.cap + 1, 1)) : { hecho: false, aviso: `Aquí termina ${libro.nombre}.` };
    }
    if (pagina > 0) return mostrar(actual, pagina - 1);
    if (a.n > 1) return mostrar(buscar(libro, a.cap, a.n - 1));
    return a.cap > 1 ? mostrar(buscar(libro, a.cap - 1, largos[a.cap - 2])) : { hecho: false, aviso: `Aquí empieza ${libro.nombre}.` };
  }

  /** Sigue desde lo que muestra la sala: al recargar la página o si controla otra persona. */
  function adoptar(e) {
    visible = false;
    if (!e.visible) return;
    const c = leerCita(String(e.cita));
    if (!c || c.error) return;
    const nuevo = buscar(c.libro, c.cap, c.desde, c.capFin, c.hasta);
    if (typeof nuevo === 'string') return;
    actual = nuevo;
    pagina = Math.min(Math.max(0, (e.pagina | 0) - 1), Math.max(0, actual.paginas.length - 1));
    visible = true;
  }
  return { estado, decir, adoptar };
}
