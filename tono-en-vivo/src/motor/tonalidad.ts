import { esDiatonica, mismaTonalidad, mod12, type Acorde, type Modo, type Tonalidad } from '../compartido/musica';
import { alturasDe } from './acordes';

/** Perfiles de Krumhansl-Schmuckler (Krumhansl y Kessler, 1982). */
const PERFIL: Record<Modo, readonly number[]> = {
  mayor: [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88],
  menor: [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17],
};

/** Umbrales calibrados con las progresiones sintéticas de pruebas/motor/tonalidad.test.ts. */
export const UMBRALES = {
  /** Vida media de cada histograma, en segundos de música (el silencio no cuenta). */
  vidaCorta: 7,
  vidaLarga: 14,
  pesoCorta: 0.6,
  /** Cuánto conserva cada acorde por cada uno que llega después. */
  memoria: 0.82,
  memoriaCadencia: 0.85,
  /** Pesos de la evidencia armónica frente a la correlación (−1 a 1). */
  pesoDiatonico: 0.8,
  pesoTonica: 0.45,
  pesoCadencia: 0.4,
  /** Diferencia mínima con la segunda candidata. */
  margenProbable: 0.15,
  margenEstable: 0.22,
  acordesProbable: 3,
  acordesEstable: 4,
  /**
   * Suma acumulada (CUSUM) de la ventaja de cada retadora sobre la vigente: cada acorde
   * aporta su ventaja menos `deriva`, con tope, y la suma nunca baja de cero.
   */
  deriva: 0.05,
  aporteMaximo: 0.4,
  sumaCambio: 1,
  sumaCorreccion: 0.5,
} as const;

export type EstadoClave = 'escuchando' | 'probable' | 'estable';
export interface CandidataClave extends Tonalidad {
  modo: Modo;
  puntaje: number;
}
interface AcordeOido extends Acorde {
  t: number;
  dur: number;
}

const TODAS: { tonica: number; modo: Modo }[] = Array.from({ length: 24 }, (_, i) => ({
  tonica: i % 12,
  modo: i < 12 ? 'mayor' : 'menor',
}));

function correlacion(hist: readonly number[], perfil: readonly number[], tonica: number): number {
  const mh = hist.reduce((a, b) => a + b, 0) / 12;
  const mp = perfil.reduce((a, b) => a + b, 0) / 12;
  let xy = 0;
  let xx = 0;
  let yy = 0;
  for (let i = 0; i < 12; i++) {
    const x = hist[(i + tonica) % 12]! - mh;
    const y = perfil[i]! - mp;
    xy += x * y;
    xx += x * x;
    yy += y * y;
  }
  return xx === 0 ? 0 : xy / Math.sqrt(xx * yy);
}

const esMayor = (a: Acorde) => alturasDe(a).has(mod12(a.raiz + 4));
const esMenor = (a: Acorde) => !esMayor(a) && alturasDe(a).has(mod12(a.raiz + 3));
const esTonica = (a: Acorde, k: { tonica: number; modo: Modo }) =>
  a.raiz === k.tonica && (k.modo === 'mayor' ? esMayor(a) && !alturasDe(a).has(mod12(a.raiz + 10)) : esMenor(a) && a.calidad !== 'dim' && a.calidad !== 'm7b5');

/** 1 = dominante con séptima → tónica; 0,8 = V → I o vii° → I; 0,35 = IV → I. */
function fuerzaCadencia(a: Acorde, b: Acorde, k: { tonica: number; modo: Modo }): number {
  if (!esTonica(b, k)) return 0;
  const grado = mod12(a.raiz - k.tonica);
  const alturas = alturasDe(a);
  const conSensible = alturas.has(mod12(k.tonica + 11));
  if (grado === 7 && conSensible) return alturas.has(mod12(k.tonica + 5)) ? 1 : 0.8;
  if (grado === 7 && (a.calidad === 'sus4' || a.calidad === '7sus4' || a.calidad === '9sus4')) return 0.5;
  if (grado === 11 && conSensible && (a.calidad === 'dim' || a.calidad === 'dim7' || a.calidad === 'm7b5')) return 0.8;
  if (grado === 5) return 0.35;
  return 0;
}

/**
 * Estimador continuo y separado del de acordes. Solo mira el pasado y prefiere
 * callar («escuchando») antes que adivinar.
 */
export class EstimadorTonalidad {
  private corta = new Array<number>(12).fill(0);
  private larga = new Array<number>(12).fill(0);
  private acordes: AcordeOido[] = [];
  /** Ventaja acumulada de cada tonalidad sobre la vigente. */
  private ventajas = new Map<string, number>();

  actual: Tonalidad | null = null;
  estado: EstadoClave = 'escuchando';
  candidatas: CandidataClave[] = [];

  reiniciar(): void {
    this.corta.fill(0);
    this.larga.fill(0);
    this.acordes = [];
    this.ventajas.clear();
    this.actual = null;
    this.estado = 'escuchando';
    this.candidatas = [];
  }

  /** Parte de una tonalidad conocida (recuperar la sala o volver de «Fijada»). Exige evidencia para cambiarla. */
  sembrar(k: Tonalidad, estado: EstadoClave = 'estable'): void {
    this.reiniciar();
    if (!k.modo) return;
    this.actual = { ...k };
    this.estado = estado;
  }

  /**
   * Suma el tiempo que sonó cada clase de altura. `pesos` ya llega con las octavas
   * duplicadas y las notas largas limitadas; `dt` va en segundos.
   */
  sumar(pesos: readonly number[], dt: number): void {
    const paso = Math.min(dt, 2);
    if (paso <= 0 || pesos.every((p) => p === 0)) return;
    const dc = 0.5 ** (paso / UMBRALES.vidaCorta);
    const dl = 0.5 ** (paso / UMBRALES.vidaLarga);
    for (let i = 0; i < 12; i++) {
      this.corta[i] = this.corta[i]! * dc + pesos[i]! * paso;
      this.larga[i] = this.larga[i]! * dl + pesos[i]! * paso;
    }
  }

  /** Un acorde confirmado nuevo. `t` en segundos. */
  acorde(a: Acorde, t: number): void {
    const ultimo = this.acordes[this.acordes.length - 1];
    if (ultimo) ultimo.dur = Math.min(4, t - ultimo.t);
    if (ultimo && ultimo.raiz === a.raiz && ultimo.calidad === a.calidad) return; // Solo cambió el bajo.
    this.acordes.push({ ...a, t, dur: 1 });
    if (this.acordes.length > 16) this.acordes.shift();
    // El acorde recién tocado aún no aportó duración: cuenta como un segundo ligero.
    const pesos = new Array<number>(12).fill(0);
    for (const x of alturasDe(a)) pesos[x] = 0.5;
    pesos[a.raiz]! += 0.25;
    this.sumar(pesos, 0.5);
    this.decidir();
  }

  private puntuar(): CandidataClave[] {
    const n = this.acordes.length;
    const pesos = this.acordes.map((a, i) => UMBRALES.memoria ** (n - 1 - i) * (0.6 + 0.4 * Math.min(1, a.dur / 2)));
    const total = pesos.reduce((x, y) => x + y, 0) || 1;
    return TODAS.map((k) => {
      const ks =
        UMBRALES.pesoCorta * correlacion(this.corta, PERFIL[k.modo], k.tonica) +
        (1 - UMBRALES.pesoCorta) * correlacion(this.larga, PERFIL[k.modo], k.tonica);
      let diatonico = 0;
      let tonica = 0;
      let cadencia = 0;
      this.acordes.forEach((a, i) => {
        const w = pesos[i]! / total;
        const alturas = [...alturasDe(a)];
        // En menor, la sensible es propia: el V mayor no es ajeno.
        const dentro = alturas.filter((x) => esDiatonica(x, k) || (k.modo === 'menor' && x === mod12(k.tonica + 11))).length;
        diatonico += w * (dentro === alturas.length ? 1 : Math.max(0, dentro / alturas.length - 0.5));
        if (esTonica(a, k)) tonica += w;
        if (i === 0) return;
        cadencia *= UMBRALES.memoriaCadencia;
        const f = fuerzaCadencia(this.acordes[i - 1]!, a, k);
        if (f) cadencia = Math.max(cadencia, f + cadencia * 0.4);
      });
      const primero = this.acordes[0];
      const inicio = primero && n <= 8 && esTonica(primero, k) ? 0.08 : 0;
      const puntaje =
        ks +
        UMBRALES.pesoDiatonico * diatonico +
        UMBRALES.pesoTonica * Math.min(1, tonica * 2) +
        UMBRALES.pesoCadencia * Math.min(1.2, cadencia) +
        inicio;
      return { ...k, puntaje };
    }).sort((a, b) => b.puntaje - a.puntaje);
  }

  /** ¿Hay algo que la tonalidad vigente no explique, o una cadencia en la nueva? */
  private evidenciaNueva(nueva: { tonica: number; modo: Modo }, vigente: Tonalidad): boolean {
    const rec = this.acordes.slice(-6);
    const cadencias = rec.filter((a, i) => i > 0 && fuerzaCadencia(rec[i - 1]!, a, nueva) >= 0.8).length;
    const ajenos = rec.filter((a) => [...alturasDe(a)].some((x) => !esDiatonica(x, vigente))).length;
    const tonica = rec.some((a) => esTonica(a, nueva));
    return tonica && ((cadencias >= 1 && ajenos >= 1) || cadencias >= 2 || ajenos >= 3);
  }

  private decidir(): void {
    this.candidatas = this.puntuar();
    const [mejor, segunda] = this.candidatas as [CandidataClave, CandidataClave];
    const n = this.acordes.length;
    const margen = mejor.puntaje - segunda.puntaje;

    if (!this.actual) {
      const distintos = new Set(this.acordes.map((a) => a.raiz)).size;
      if (n >= UMBRALES.acordesProbable && distintos >= 3 && margen >= UMBRALES.margenProbable) {
        this.actual = { tonica: mejor.tonica, modo: mejor.modo };
        this.estado = margen >= UMBRALES.margenEstable && n >= UMBRALES.acordesEstable ? 'estable' : 'probable';
      }
      return;
    }

    const estable = this.estado === 'estable';
    const vigente = this.candidatas.find((c) => mismaTonalidad(c, this.actual))!;
    // Vecinas como Sol y Re se turnan el primer lugar al modular: cada una lleva su propia cuenta.
    for (const c of this.candidatas) {
      const id = `${c.tonica}${c.modo}`;
      const paso = Math.min(UMBRALES.aporteMaximo, c.puntaje - vigente.puntaje - UMBRALES.deriva);
      this.ventajas.set(id, Math.max(0, (this.ventajas.get(id) ?? 0) + paso));
    }
    if (mismaTonalidad(this.actual, mejor)) {
      if (!estable && n >= UMBRALES.acordesEstable && margen >= UMBRALES.margenEstable) this.estado = 'estable';
      return;
    }
    const suma = this.ventajas.get(`${mejor.tonica}${mejor.modo}`) ?? 0;
    const cambia = estable
      ? suma >= UMBRALES.sumaCambio && margen >= UMBRALES.margenProbable && this.evidenciaNueva(mejor, this.actual)
      : suma >= UMBRALES.sumaCorreccion;
    if (cambia) {
      this.actual = { tonica: mejor.tonica, modo: mejor.modo };
      this.estado = estable || margen >= UMBRALES.margenEstable ? 'estable' : 'probable';
      this.ventajas.clear();
    }
  }
}
