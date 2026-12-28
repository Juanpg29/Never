import { esDiatonica, mismaTonalidad, mod12, type Acorde, type Calidad, type Modo, type Tonalidad } from '../compartido/musica';
import { alturasDe } from './acordes';
import { CLAVES, relaciones } from './atlas';

/** Perfiles de Krumhansl-Schmuckler (Krumhansl y Kessler, 1982). */
const PERFIL: Record<Modo, readonly number[]> = {
  mayor: [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88],
  menor: [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17],
};

/** Umbrales calibrados con las progresiones sintéticas de pruebas/motor/banco.ts. */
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
  /** Las canciones suelen empezar en la tónica: ventaja del primer acorde mientras hay pocos. */
  pesoInicio: 0.08,
  /** Diferencia mínima con la segunda candidata. */
  margenProbable: 0.15,
  margenEstable: 0.22,
  /** Ventaja que necesita otra tonalidad para reemplazar a una que aún es «probable». */
  margenCorreccion: 0.4,
  /** La misma ventaja, cuando acaba de sonar la cadencia V7 → I de la nueva. */
  margenConCadencia: 0.3,
  acordesEstable: 7,
  /** Encaje de una dominante secundaria que resuelve en un acorde propio: Mi7 → La menor en Do. */
  secundaria: 0.8,
  /** Hacia el V vale menos: Re7 → Sol en Do suena igual que V7 → I en Sol. */
  secundariaAlV: 0.5,
  /**
   * Suma acumulada (CUSUM) de la ventaja de cada retadora sobre la vigente: cada acorde
   * aporta su ventaja menos `deriva`, con tope, y la suma nunca baja de cero.
   */
  deriva: 0.05,
  aporteMaximo: 0.4,
  sumaCambio: 0.5,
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

const esTonica = (a: Acorde, k: { tonica: number; modo: Modo }) => relaciones(a)[k.tonica + (k.modo === 'menor' ? 12 : 0)]!.tonica;

const DOMINANTES = new Set<Calidad>(['7', '9', '13', '7b9', '7#9', '7#5', '7b5', '7#11', '9#5', '7#5b9', '7#5#9', '7b13', '13b9', '9#11']);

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
 * Estimador continuo y separado del de acordes. Solo mira el pasado. Desde el primer acorde
 * propone una tonalidad «probable» y la corrige al instante mientras no sea «estable».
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
    let ultimo = this.acordes[this.acordes.length - 1];
    // El acorde se completó al rodarlo (Re menor → Re menor 7): es uno solo, no dos.
    if (ultimo && ultimo.raiz === a.raiz && t - ultimo.t < 0.25) {
      this.acordes.pop();
      ultimo = this.acordes[this.acordes.length - 1];
    }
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
    const dominante = (a: Acorde) => DOMINANTES.has(a.calidad);
    return CLAVES.map((k, ik) => {
      const grado = (a: Acorde) => mod12(a.raiz - k.tonica);
      // Blues: I7 y IV7 son estables, y se delatan porque el IV7 vuelve al I7.
      const blues = k.modo === 'mayor' && this.acordes.some((a, i) => i > 0 && dominante(a) && grado(a) === 0 && dominante(this.acordes[i - 1]!) && grado(this.acordes[i - 1]!) === 5);
      const ks =
        UMBRALES.pesoCorta * correlacion(this.corta, PERFIL[k.modo], k.tonica) +
        (1 - UMBRALES.pesoCorta) * correlacion(this.larga, PERFIL[k.modo], k.tonica);
      let diatonico = 0;
      let tonica = 0;
      let cadencia = 0;
      this.acordes.forEach((a, i) => {
        const w = pesos[i]! / total;
        const r = relaciones(a)[ik]!;
        const sigue = this.acordes[i + 1];
        const secundaria = (dominante(a) || a.calidad === 'M') && sigue && mod12(sigue.raiz - a.raiz) === 5 && relaciones(sigue)[ik]!.encaje === 1;
        const deBlues = blues && dominante(a) && (grado(a) === 0 || grado(a) === 5);
        diatonico += w * (deBlues ? 1 : secundaria ? Math.max(grado(sigue) === 7 ? UMBRALES.secundariaAlV : UMBRALES.secundaria, r.encaje) : r.encaje);
        if (r.tonica || (deBlues && grado(a) === 0)) tonica += w;
        if (i === 0) return;
        cadencia *= UMBRALES.memoriaCadencia;
        // I–♭VII–IV–I (Sol Fa Do Sol): la canción vuelve a casa sin pasar por el V.
        const vuelta = k.modo === 'mayor' && i >= 3 && r.tonica && esTonica(this.acordes[0]!, k) && [0, 10, 5].every((g, j) => grado(this.acordes[i - 3 + j]!) === g);
        const f = vuelta ? 0.9 : fuerzaCadencia(this.acordes[i - 1]!, a, k);
        if (f) cadencia = Math.max(cadencia, f + cadencia * 0.4);
      });
      const primero = this.acordes[0];
      const inicio = primero && n <= 8 && esTonica(primero, k) ? UMBRALES.pesoInicio : 0;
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

    const firme = n >= UMBRALES.acordesEstable && margen >= UMBRALES.margenEstable;
    if (!this.actual || this.estado !== 'estable') {
      const previa = this.actual && this.candidatas.find((c) => mismaTonalidad(c, this.actual));
      const [penultimo, ultimo] = this.acordes.slice(-2);
      const resuelve = !!ultimo && fuerzaCadencia(penultimo!, ultimo, mejor) === 1;
      const cede = !previa || mejor.puntaje - previa.puntaje >= (resuelve ? UMBRALES.margenConCadencia : UMBRALES.margenCorreccion);
      if (cede) this.actual = { tonica: mejor.tonica, modo: mejor.modo };
      this.estado = firme && mismaTonalidad(this.actual, mejor) ? 'estable' : 'probable';
      return;
    }

    const vigente = this.candidatas.find((c) => mismaTonalidad(c, this.actual))!;
    // Vecinas como Sol y Re se turnan el primer lugar al modular: cada una lleva su propia cuenta.
    for (const c of this.candidatas) {
      const id = `${c.tonica}${c.modo}`;
      const paso = Math.min(UMBRALES.aporteMaximo, c.puntaje - vigente.puntaje - UMBRALES.deriva);
      this.ventajas.set(id, Math.max(0, (this.ventajas.get(id) ?? 0) + paso));
    }
    if (mismaTonalidad(this.actual, mejor)) return;
    const suma = this.ventajas.get(`${mejor.tonica}${mejor.modo}`) ?? 0;
    if (suma >= UMBRALES.sumaCambio && margen >= UMBRALES.margenProbable && this.evidenciaNueva(mejor, this.actual)) {
      this.actual = { tonica: mejor.tonica, modo: mejor.modo };
      this.ventajas.clear();
    }
  }
}
