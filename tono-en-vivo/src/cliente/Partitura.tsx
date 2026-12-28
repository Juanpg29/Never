import { useEffect, useRef, useState } from 'react';
import type { Partitura as Datos } from '../compartido/partitura';
import { aABC, type Escritura } from './notacion';

type Abcjs = typeof import('abcjs');
let motor: Promise<Abcjs> | null = null;
/** El grabador de partituras pesa: se descarga aparte, y con tiempo, para no depender del wifi en plena canción. */
export const prepararPartituras = (): Promise<Abcjs> => (motor ??= import('abcjs').then((m) => ('default' in m ? (m.default as Abcjs) : m)).catch((e) => { motor = null; throw e; }));

/** Dibuja la partitura al ancho disponible y resalta el compás por el que va la banda. */
export function Partitura({ p, escritura, compas = null, escala = 1, alElegir }: { p: Datos; escritura: Escritura; compas?: number | null; escala?: number; alElegir?: (compas: number) => void }) {
  const caja = useRef<HTMLDivElement>(null);
  const papel = useRef<HTMLDivElement>(null);
  const [ancho, medir] = useState(0);
  const [dibujada, contar] = useState(0);
  const [fallo, fallar] = useState(false);
  const elegir = useRef(alElegir);
  elegir.current = alElegir;
  const { vista, semitonos, claveDeFa, notacion, alteraciones } = escritura;

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => medir(Math.round(e!.contentRect.width / 8) * 8));
    ro.observe(caja.current!);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!ancho) return;
    let vivo = true;
    fallar(false);
    prepararPartituras().then((abc) => {
      if (!vivo) return;
      const util = ancho / escala;
      abc.renderAbc(papel.current!, aABC(p, { vista, semitonos, claveDeFa, notacion, alteraciones }, util), {
        afterParsing: plicasLibres, staffwidth: util - 16, responsive: 'resize', oneSvgPerLine: true, add_classes: true, foregroundColor: 'currentColor',
        paddingleft: 8, paddingright: 8, paddingtop: 2, paddingbottom: 2, selectTypes: false,
        format: { gchordfont: 'Archivo Variable 17 bold', measurefont: 'Archivo Variable 11', stretchlast: 0.6, barsperstaff: 0 } as never,
      });
      contar((n) => n + 1);
    }, () => vivo && fallar(true));
    return () => { vivo = false; };
  }, [p, vista, semitonos, claveDeFa, notacion, alteraciones, ancho, escala]);

  useEffect(() => {
    const raiz = papel.current!;
    raiz.querySelectorAll('.compas-actual').forEach((r) => r.remove());
    if (compas === null || !dibujada) return;
    const zona = zonaDe(raiz, compas);
    if (!zona) return;
    const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    r.setAttribute('class', 'compas-actual');
    r.setAttribute('data-compas', String(compas + 1));
    for (const [k, v] of Object.entries({ x: zona.x, y: zona.y, width: zona.w, height: zona.h, rx: 4 })) r.setAttribute(k, String(v));
    zona.svg.prepend(r);
    // Se ve la línea actual y las que siguen: nadie pasa la página.
    const linea = zona.svg.getBoundingClientRect();
    const c = caja.current!;
    const dy = linea.top - c.getBoundingClientRect().top;
    if (dy < 0 || dy + linea.height > c.clientHeight * 0.75) c.scrollTo({ top: c.scrollTop + dy - 8, behavior: 'smooth' });
  }, [compas, dibujada]);

  return (
    <div ref={caja} className={`partitura ${alElegir ? 'elegible' : ''}`} data-prueba="partitura">
      {fallo && <p className="error" role="alert">No se pudo cargar la partitura. Revise la conexión y vuelva a abrirla.</p>}
      <div ref={papel} onClick={(ev) => {
        if (!elegir.current) return;
        for (let c = 0; c < p.compases; c++) {
          const z = zonaDe(papel.current!, c);
          if (!z) continue;
          const m = z.svg.getScreenCTM();
          if (!m) continue;
          const q = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(m.inverse());
          if (q.x >= z.x && q.x <= z.x + z.w && q.y >= z.y && q.y <= z.y + z.h) return elegir.current(c);
        }
      }} />
    </div>
  );
}

/** La voz invisible de los acordes obligaría a dibujar todas las plicas hacia arriba. */
function plicasLibres(obra: unknown): never {
  type Voz = { el_type?: string; direction?: string }[];
  for (const l of (obra as { lines: { staff?: { voices: Voz[] }[] }[] }).lines) {
    for (const s of l.staff ?? []) for (const e of s.voices[0] ?? []) if (e.el_type === 'stem') e.direction = 'auto';
  }
  return obra as never;
}

/** Rectángulo de un compás, a partir de lo que el dibujo marcó como suyo. */
function zonaDe(raiz: HTMLElement, compas: number) {
  const partes = [...raiz.querySelectorAll<SVGGraphicsElement>(`.abcjs-mm${compas}:not(.abcjs-slur, .abcjs-tie)`)];
  const svg = partes[0]?.ownerSVGElement;
  if (!svg) return null;
  let [x0, x1] = [Infinity, -Infinity];
  for (const e of partes) {
    const b = e.getBBox();
    if (!b.width && !b.height) continue;
    x0 = Math.min(x0, b.x);
    x1 = Math.max(x1, b.x + b.width);
  }
  const alto = svg.viewBox.baseVal;
  return x1 > x0 ? { svg, x: x0 - 5, w: x1 - x0 + 7, y: alto.y + 2, h: alto.height - 4 } : null;
}
