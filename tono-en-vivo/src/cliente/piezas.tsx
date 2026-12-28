import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { Observable } from './almacen';
import { guardar, leer } from './almacen';

export const useVista = <T extends object>(o: Observable<T>): T => useSyncExternalStore(o.suscribir, o.leer);

export function useGuardado<T>(clave: string, inicial: T): [T, (v: T) => void] {
  const [valor, poner] = useState<T>(() => leer(clave, inicial));
  return [valor, (v) => { poner(v); guardar(clave, v); }];
}

/** ♯ y ♭ dibujados: muchas fuentes de celular no los traen o los muestran como emoji. */
const SOSTENIDO = <svg className="alt" viewBox="0 0 60 100" aria-hidden="true"><path d="M17 12v80M41 6v80" strokeWidth="8" /><path d="M5 41 54 28M5 73 54 60" strokeWidth="14" /></svg>;
const BEMOL = <svg className="alt" viewBox="0 0 52 100" aria-hidden="true"><path d="M10 4v84" strokeWidth="8" /><path d="M10 54c10-14 34-14 32 4-1 13-18 24-32 31" strokeWidth="10" /></svg>;
/** Texto con alteraciones dibujadas y legible para lectores de pantalla. */
export function Mus({ children }: { children: string }): ReactNode {
  if (!/[♯♭]/.test(children)) return children;
  const partes = children.split(/([♯♭])/);
  return (
    <span className="mus">
      <span className="oculto">{children.replaceAll('♯', ' sostenido').replaceAll('♭', ' bemol')}</span>
      <span aria-hidden="true">{partes.map((p, i) => (p === '♯' ? <i key={i}>{SOSTENIDO}</i> : p === '♭' ? <i key={i}>{BEMOL}</i> : p))}</span>
    </span>
  );
}

const ANCHOS = [118, 100, 85, 72, 62];
/**
 * Ajusta el texto al espacio disponible, sin cortes ni desplazamiento. Cuando el ancho
 * manda, estrecha la letra (eje «wdth» de Archivo) antes que reducirla: así Cmaj7♯11/F♯
 * se lee casi tan grande como C.
 */
export function Ajustado({ children, medida, maximo = 1000, className = '' }: { children: ReactNode; medida: string; maximo?: number; className?: string }) {
  const caja = useRef<HTMLDivElement>(null);
  const texto = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const c = caja.current!;
    const t = texto.current!;
    const ajustar = () => {
      const { clientWidth: w, clientHeight: h } = c;
      if (!w || !h) return;
      t.style.fontSize = '100px';
      let mejor = { talla: 0, ancho: 100 };
      for (const ancho of ANCHOS) {
        t.style.fontStretch = `${ancho}%`;
        const talla = Math.min(maximo, ((w * 0.985) / t.offsetWidth) * 100, (h / t.offsetHeight) * 100);
        if (talla > mejor.talla * 1.02) mejor = { talla, ancho };
      }
      t.style.fontStretch = `${mejor.ancho}%`;
      t.style.fontSize = `${Math.floor(mejor.talla * 10) / 10}px`;
    };
    ajustar();
    const ro = new ResizeObserver(ajustar);
    ro.observe(c);
    void document.fonts?.ready.then(ajustar);
    return () => ro.disconnect();
  }, [medida, maximo]);
  return (
    <div ref={caja} className={`ajustado ${className}`}>
      <span ref={texto}>{children}</span>
    </div>
  );
}

export type EstadoPantalla = 'encendida' | 'libre' | 'no_disponible';
/** Pide mantener la pantalla encendida y lo vuelve a pedir al regresar a la pestaña. */
export function usePantallaEncendida(): [EstadoPantalla, () => void] {
  const soporta = 'wakeLock' in navigator;
  const [estado, poner] = useState<EstadoPantalla>(soporta ? 'libre' : 'no_disponible');
  const bloqueo = useRef<WakeLockSentinel | null>(null);
  const pedir = useRef(async () => {
    if (!soporta || document.visibilityState !== 'visible' || (bloqueo.current && !bloqueo.current.released)) return;
    try {
      const b = await navigator.wakeLock.request('screen');
      bloqueo.current = b;
      poner('encendida');
      b.addEventListener('release', () => {
        if (bloqueo.current === b) poner('libre');
      });
    } catch {
      poner('libre'); // Batería baja o falta un toque: se reintenta con el próximo toque.
    }
  }).current;
  useEffect(() => {
    void pedir();
    const volver = () => void pedir();
    document.addEventListener('visibilitychange', volver);
    document.addEventListener('pointerdown', volver);
    return () => {
      document.removeEventListener('visibilitychange', volver);
      document.removeEventListener('pointerdown', volver);
      void bloqueo.current?.release().catch(() => {});
    };
  }, [pedir]);
  return [estado, () => void pedir()];
}

export function usePantallaCompleta(): { disponible: boolean; activa: boolean; alternar: () => void } {
  const [activa, poner] = useState(false);
  useEffect(() => {
    const f = () => poner(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', f);
    return () => document.removeEventListener('fullscreenchange', f);
  }, []);
  return {
    disponible: document.fullscreenEnabled ?? false,
    activa,
    alternar: () => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' })).catch(() => {}),
  };
}

export function Opciones<T extends string | number>({ nombre, valor, opciones, alElegir }: { nombre: string; valor: T; opciones: [T, string][]; alElegir: (v: T) => void }) {
  return (
    <fieldset className="opciones">
      <legend>{nombre}</legend>
      <div>
        {opciones.map(([v, texto]) => (
          <label key={v} className={v === valor ? 'elegida' : ''}>
            <input type="radio" name={nombre} checked={v === valor} onChange={() => alElegir(v)} />
            <Mus>{texto}</Mus>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Interruptor({ texto, valor, alCambiar }: { texto: string; valor: boolean; alCambiar: (v: boolean) => void }) {
  return (
    <label className="interruptor">
      <span>{texto}</span>
      <input type="checkbox" role="switch" checked={valor} onChange={(e) => alCambiar(e.target.checked)} />
    </label>
  );
}

/** Diálogo nativo: atrapa el foco y se cierra con Escape. */
export function Dialogo({ titulo, abierto, alCerrar, children, grande = false }: { titulo: string; grande?: boolean; abierto: boolean; alCerrar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (abierto && !d.open) d.showModal();
    if (!abierto && d.open) d.close();
  }, [abierto]);
  return (
    <dialog ref={ref} className={grande ? 'grande' : ''} onClose={alCerrar} aria-label={titulo} onClick={(e) => e.target === ref.current && alCerrar()}>
      {abierto && (
        <div className="dialogo">
          <header>
            <h2>{titulo}</h2>
            <button type="button" className="suave" onClick={alCerrar}>Cerrar</button>
          </header>
          {children}
        </div>
      )}
    </dialog>
  );
}
