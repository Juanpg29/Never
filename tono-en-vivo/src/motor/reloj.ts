/** Reloj inyectable: el motor nunca llama a setTimeout, así se prueba sin esperas. */
export interface Reloj {
  ahora(): number;
  /** Programa una función y devuelve cómo cancelarla. */
  en(ms: number, fn: () => void): () => void;
}

/** Reloj determinista para pruebas y simulaciones. */
export class RelojManual implements Reloj {
  private t = 0;
  private siguiente = 1;
  private cola: { id: number; cuando: number; fn: () => void }[] = [];

  ahora(): number {
    return this.t;
  }

  en(ms: number, fn: () => void): () => void {
    const id = this.siguiente++;
    this.cola.push({ id, cuando: this.t + Math.max(0, ms), fn });
    return () => {
      this.cola = this.cola.filter((x) => x.id !== id);
    };
  }

  avanzar(ms: number): void {
    const fin = this.t + ms;
    for (;;) {
      let prox: (typeof this.cola)[number] | undefined;
      for (const x of this.cola) {
        if (x.cuando <= fin && (!prox || x.cuando < prox.cuando || (x.cuando === prox.cuando && x.id < prox.id))) prox = x;
      }
      if (!prox) break;
      const elegido = prox;
      this.cola = this.cola.filter((x) => x.id !== elegido.id);
      this.t = Math.max(this.t, elegido.cuando);
      elegido.fn();
    }
    this.t = fin;
  }
}
