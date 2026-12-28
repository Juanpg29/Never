import type { Reloj } from '../motor/reloj';
import RelojWorker from './reloj.worker?worker';

/** Reloj del líder: puntual aunque el pianista tenga otro programa delante. */
export class RelojNavegador implements Reloj {
  private worker: Worker | null = null;
  private pendientes = new Map<number, () => void>();
  private siguiente = 1;

  constructor() {
    try {
      this.worker = new RelojWorker();
      this.worker.onmessage = (e: MessageEvent<number>) => this.disparar(e.data);
      this.worker.onerror = () => {
        this.worker = null;
        for (const id of [...this.pendientes.keys()]) this.disparar(id);
      };
    } catch {
      this.worker = null;
    }
  }
  private disparar(id: number) {
    const fn = this.pendientes.get(id);
    this.pendientes.delete(id);
    fn?.();
  }
  ahora(): number {
    return performance.now();
  }
  en(ms: number, fn: () => void): () => void {
    if (!this.worker) {
      const h = setTimeout(fn, ms);
      return () => clearTimeout(h);
    }
    const id = this.siguiente++;
    this.pendientes.set(id, fn);
    this.worker.postMessage({ id, ms });
    return () => {
      if (this.pendientes.delete(id)) this.worker?.postMessage({ id });
    };
  }
}
