import type { EstadoMusical, Parte } from '../compartido/estado';
import { mismoAcorde, type Acorde, type Tonalidad } from '../compartido/musica';

export interface Paso {
  acorde: Acorde;
  parte: Parte | null;
  clave: Tonalidad | null;
}
export interface Linea {
  acordes: Acorde[];
  veces: number;
}
export interface Bloque {
  parte: Parte | null;
  lineas: Linea[];
}

/** Un acorde más corto que esto es un tropiezo o un paso, no parte de la hoja. */
const MINIMO_MS = 350;
const MAXIMO = 2000;

/** Escribe la hoja de acordes mientras se toca. No conoce el compás: solo el orden y las partes. */
export class Escriba {
  pasos: Paso[] = [];
  private desde = 0;

  /** Devuelve true si la hoja cambió. */
  anotar(e: EstadoMusical, t: number): boolean {
    if (!e.acorde?.vigente || e.pausado) return false;
    const { raiz, calidad, bajo } = e.acorde;
    const paso: Paso = { acorde: { raiz, calidad, bajo }, parte: e.parte, clave: e.tonalidad && { tonica: e.tonalidad.tonica, modo: e.tonalidad.modo } };
    let ultimo = this.pasos.at(-1);
    if (ultimo && mismoAcorde(ultimo.acorde, paso.acorde) && ultimo.parte === paso.parte) {
      ultimo.clave = paso.clave;
      return false;
    }
    if (ultimo && t - this.desde < MINIMO_MS) {
      this.pasos.pop();
      ultimo = this.pasos.at(-1);
    }
    this.desde = t;
    if (ultimo && mismoAcorde(ultimo.acorde, paso.acorde) && ultimo.parte === paso.parte) return true;
    if (this.pasos.length < MAXIMO) this.pasos.push(paso);
    return true;
  }
  reiniciar(pasos: Paso[] = []): void {
    this.pasos = pasos;
    this.desde = 0;
  }
}

/** La tonalidad en la que estuvo la mayor parte de la hoja. */
export function claveDe(pasos: Paso[]): Tonalidad | null {
  const cuenta = new Map<string, { k: Tonalidad; n: number }>();
  for (const { clave } of pasos) {
    if (!clave) continue;
    const id = `${clave.tonica}${clave.modo}`;
    const c = cuenta.get(id) ?? { k: clave, n: 0 };
    c.n++;
    cuenta.set(id, c);
  }
  return [...cuenta.values()].sort((a, b) => b.n - a.n)[0]?.k ?? null;
}

/** Agrupa por partes y pliega las vueltas: C F G C F G → «C F G» dos veces. */
export function componer(pasos: Paso[]): Bloque[] {
  const bloques: { parte: Parte | null; acordes: Acorde[] }[] = [];
  for (const p of pasos) {
    const b = bloques.at(-1);
    if (b && b.parte === p.parte) b.acordes.push(p.acorde);
    else bloques.push({ parte: p.parte, acordes: [p.acorde] });
  }
  return bloques.map(({ parte, acordes }) => ({ parte, lineas: plegar(acordes) }));
}

function plegar(a: Acorde[]): Linea[] {
  const lineas: Linea[] = [];
  let suelta: Acorde[] = [];
  const cerrar = () => {
    if (suelta.length) lineas.push({ acordes: suelta, veces: 1 });
    suelta = [];
  };
  for (let i = 0; i < a.length; ) {
    let mejor = { largo: 0, veces: 1 };
    for (let largo = 2; largo <= 8; largo++) {
      let veces = 1;
      while (i + (veces + 1) * largo <= a.length && a.slice(i, i + largo).every((x, j) => mismoAcorde(x, a[i + veces * largo + j]!))) veces++;
      if (veces > 1 && veces * largo > mejor.largo * mejor.veces) mejor = { largo, veces };
    }
    if (mejor.largo) {
      cerrar();
      lineas.push({ acordes: a.slice(i, i + mejor.largo), veces: mejor.veces });
      i += mejor.largo * mejor.veces;
    } else {
      suelta.push(a[i++]!);
      if (suelta.length === 4) cerrar();
    }
  }
  cerrar();
  return lineas;
}
