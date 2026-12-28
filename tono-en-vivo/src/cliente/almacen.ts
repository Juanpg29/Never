/** localStorage tolerante: en modo privado o lleno, la app sigue funcionando sin recordar. */
export function leer<T>(clave: string, porDefecto: T): T {
  try {
    const s = localStorage.getItem(`tono.${clave}`);
    return s === null ? porDefecto : (JSON.parse(s) as T);
  } catch {
    return porDefecto;
  }
}
/** Devuelve false si no se pudo guardar. */
export function guardar(clave: string, valor: unknown): boolean {
  try {
    if (valor === null || valor === undefined) localStorage.removeItem(`tono.${clave}`);
    else localStorage.setItem(`tono.${clave}`, JSON.stringify(valor));
    return true;
  } catch {
    return false;
  }
}

/** Estado observable mínimo, compatible con useSyncExternalStore. */
export class Observable<T extends object> {
  private oyentes = new Set<() => void>();
  constructor(protected valor: T) {}
  leer = (): T => this.valor;
  suscribir = (fn: () => void): (() => void) => {
    this.oyentes.add(fn);
    return () => this.oyentes.delete(fn);
  };
  protected poner(cambios: Partial<T>): void {
    this.valor = { ...this.valor, ...cambios };
    for (const fn of this.oyentes) fn();
  }
}

/** Marcas de latencia: solo existen si la prueba de medición crea el arreglo. */
export function marca(etapa: 'midi' | 'acorde' | 'recibido' | 'pintado', dato: unknown): void {
  const w = window as unknown as { __medicion?: { etapa: string; dato: unknown; t: number }[] };
  w.__medicion?.push({ etapa, dato, t: performance.timeOrigin + performance.now() });
}
