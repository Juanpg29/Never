import type { NotaSonando } from '../motor/notas';

const NEGRAS = new Set([1, 3, 6, 8, 10]);
const DESDE = 21;
const HASTA = 108;
const blancas = Array.from({ length: HASTA - DESDE + 1 }, (_, i) => DESDE + i).filter((n) => !NEGRAS.has(n % 12));
const negras = Array.from({ length: HASTA - DESDE + 1 }, (_, i) => DESDE + i).filter((n) => NEGRAS.has(n % 12));
const ANCHO = 10;
const xBlanca = new Map(blancas.map((n, i) => [n, i * ANCHO]));

/** Las 88 teclas. Dibujo propio en SVG: react-piano no declara compatibilidad con React 19. */
export function Piano({ sonando, pedal, tocable, alTocar }: { sonando: NotaSonando[]; pedal: boolean; tocable: boolean; alTocar: (nota: number, abajo: boolean) => void }) {
  const estado = new Map(sonando.map((s) => [s.nota, s.pulsada ? 'pulsada' : 'sostenida']));
  const graves = sonando[0]?.nota;
  const clase = (n: number, base: string) => `${base} ${estado.get(n) ?? ''} ${n === graves ? 'grave' : ''}`;
  const gestos = (n: number) =>
    tocable
      ? {
          onPointerDown: (e: React.PointerEvent<SVGRectElement>) => { e.currentTarget.setPointerCapture(e.pointerId); alTocar(n, true); },
          onPointerUp: () => alTocar(n, false),
          onPointerCancel: () => alTocar(n, false),
        }
      : {};
  return (
    <div className="piano">
      <svg viewBox={`0 0 ${blancas.length * ANCHO} 62`} preserveAspectRatio="none" role="img" aria-label="Teclas detectadas" data-prueba="piano">
        {blancas.map((n) => <rect key={n} data-nota={n} className={clase(n, 'blanca')} x={xBlanca.get(n)! + 0.4} y={0} width={ANCHO - 0.8} height={62} rx={1} {...gestos(n)} />)}
        {negras.map((n) => <rect key={n} data-nota={n} className={clase(n, 'negra')} x={xBlanca.get(n - 1)! + ANCHO - 3} y={0} width={6} height={38} rx={0.8} {...gestos(n)} />)}
      </svg>
      <span className={`pedal ${pedal ? 'pisado' : ''}`}>{pedal ? 'Pedal pisado' : 'Pedal suelto'}</span>
    </div>
  );
}
