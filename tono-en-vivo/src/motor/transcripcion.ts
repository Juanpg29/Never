import type { EstadoMusical } from '../compartido/estado';
import { mismoAcorde, mod12, type Acorde, type Tonalidad } from '../compartido/musica';
import { COMPASES, MAX_COMPASES, type Compas, type Golpe, type Partitura } from '../compartido/partitura';
import type { NotaSonando } from './notas';

/** Lo que se tocó, en milisegundos desde el primer tiempo del primer compás. */
export interface Toma {
  bpm: number;
  compas: Compas;
  notas: { nota: number; desde: number; hasta: number }[];
  acordes: { t: number; acorde: Acorde; clave: Tonalidad | null }[];
}

const REBOTE_MS = 25;

export class Grabadora {
  private abiertas = new Map<number, { nota: number; desde: number; hasta: number }>();
  readonly toma: Toma;
  constructor(private readonly inicio: number, bpm: number, compas: Compas) {
    this.toma = { bpm, compas, notas: [], acordes: [] };
  }

  /** Compara lo que suena ahora con lo que sonaba. El pedal cuenta como sonido. */
  anotar(sonando: NotaSonando[], t: number): void {
    const ahora = new Map(sonando.map((n) => [n.nota, n.ataque - this.inicio]));
    for (const [nota, n] of this.abiertas) {
      const ataque = ahora.get(nota);
      if (ataque !== undefined && ataque - n.desde < REBOTE_MS) continue;
      n.hasta = ataque ?? t - this.inicio;
      this.abiertas.delete(nota);
    }
    for (const [nota, desde] of ahora) {
      if (this.abiertas.has(nota)) continue;
      const n = { nota, desde, hasta: desde };
      this.abiertas.set(nota, n);
      this.toma.notas.push(n);
    }
  }
  anotarEstado(e: EstadoMusical, t: number): void {
    if (!e.acorde?.vigente) return;
    const { raiz, calidad, bajo } = e.acorde;
    const ultimo = this.toma.acordes.at(-1);
    const clave = e.tonalidad && { tonica: e.tonalidad.tonica, modo: e.tonalidad.modo };
    if (ultimo && mismoAcorde(ultimo.acorde, e.acorde)) ultimo.clave = clave;
    else this.toma.acordes.push({ t: t - this.inicio, acorde: { raiz, calidad, bajo }, clave });
  }
  terminar(t: number): Toma {
    this.anotar([], t);
    return this.toma;
  }
}

export interface AjustesPartitura {
  /** Figura más corta: 1 = semicorchea, 2 = corchea. */
  minima: 1 | 2;
  /** Pulsos que se corre todo, si la barra quedó en mal lugar. */
  mover: number;
  tonalidad: Tonalidad | null;
}
export const AJUSTES_PARTITURA: AjustesPartitura = { minima: 1, mover: 0, tonalidad: null };

/** Tonalidad en la que sonaron más acordes. */
export function tonalidadDe(toma: Toma): Tonalidad {
  const cuenta = new Map<string, { k: Tonalidad; n: number }>();
  for (const { clave: k } of toma.acordes) {
    if (!k?.modo) continue;
    const id = `${k.tonica}${k.modo}`;
    cuenta.set(id, { k, n: (cuenta.get(id)?.n ?? 0) + 1 });
  }
  return [...cuenta.values()].sort((a, b) => b.n - a.n)[0]?.k ?? { tonica: 0, modo: 'mayor' };
}

export function transcribir(toma: Toma, titulo: string, id: string, ajustes: Partial<AjustesPartitura> = {}): Partitura {
  const { minima, mover, tonalidad } = { ...AJUSTES_PARTITURA, ...ajustes };
  const { ticks, pulso } = COMPASES[toma.compas];
  const msTick = 60_000 / toma.bpm / pulso;
  const retraso = retrasoDe(toma.notas.map((n) => n.desde), msTick);
  const cuadrar = (t: number) => ajustarA((t - retraso) / msTick, minima);

  // 1. Notas que caen en la misma semicorchea se escriben juntas.
  const grupos = new Map<number, Map<number, number>>();
  for (const n of toma.notas) {
    const en = cuadrar(n.desde);
    // Un compás de entrada como mucho: antes de eso, el pianista todavía probaba el teclado.
    if (en < -ticks) continue;
    const g = grupos.get(en) ?? new Map<number, number>();
    g.set(n.nota, Math.max(g.get(n.nota) ?? -Infinity, (n.hasta - retraso) / msTick));
    grupos.set(en, g);
  }
  const orden = [...grupos.entries()].sort((a, b) => a[0] - b[0]);
  // 2. La anacrusa ocupa un compás propio; los compases vacíos del principio sobran.
  const primero = orden[0]?.[0] ?? 0;
  const corrido = -Math.floor((primero + mover * pulso) / ticks) * ticks + mover * pulso;

  const manos = repartir(orden.map(([en, g]) => ({ en: en + corrido, notas: [...g].map(([nota, fin]) => ({ nota, fin: fin + corrido })) })));
  const derecha = duraciones(manos.derecha, ticks, pulso, minima);
  const izquierda = duraciones(manos.izquierda, ticks, pulso, minima);
  const fin = Math.max(1, ...[derecha.at(-1), izquierda.at(-1)].map((g) => (g ? g[0] + g[1] : 0)));
  const compases = Math.min(MAX_COMPASES, Math.ceil(fin / ticks));
  const dentro = (g: Golpe) => g[0] < compases * ticks;
  return {
    id, titulo, bpm: toma.bpm, compas: toma.compas, tonalidad: tonalidad ?? tonalidadDe(toma), compases,
    derecha: derecha.filter(dentro), izquierda: izquierda.filter(dentro),
    acordes: ubicarAcordes(toma, (t) => cuadrar(t) + corrido, pulso).filter((a) => a.en >= 0 && a.en < compases * ticks),
  };
}

/** Una semicorchea a contratiempo tiene que ganársela: ante la duda se escribe la figura más simple. */
function ajustarA(x: number, minima: 1 | 2): number {
  const par = Math.round(x / 2) * 2;
  return minima === 2 || Math.abs(x - par) <= 0.62 ? par : Math.round(x);
}

/** El altavoz y la mano tienen un retraso constante respecto al metrónomo: se mide y se resta. */
function retrasoDe(ataques: number[], msTick: number): number {
  if (!ataques.length) return 0;
  const limite = Math.min(160, msTick * 0.8);
  let mejor = { costo: Infinity, r: 0 };
  for (let r = -limite * 0.6; r <= limite; r += 4) {
    let error = 0;
    for (const t of ataques) {
      const x = (t - r) / msTick;
      error += Math.abs(x - Math.round(x / 2) * 2);
    }
    const costo = error / ataques.length + (Math.abs(r) / msTick) * 0.12;
    if (costo < mejor.costo) mejor = { costo, r };
  }
  return mejor.r;
}

interface Grupo {
  en: number;
  notas: { nota: number; fin: number }[];
}
const media = (n: Grupo['notas']) => n.reduce((s, x) => s + x.nota, 0) / n.length;

/** Reparte cada golpe entre las dos manos: registro, alcance y dónde estaba cada mano. */
function repartir(grupos: Grupo[]): { derecha: Grupo[]; izquierda: Grupo[] } {
  const derecha: Grupo[] = [];
  const izquierda: Grupo[] = [];
  let [ci, cd] = [46, 67];
  for (const { en, notas } of grupos) {
    const n = notas.toSorted((a, b) => a.nota - b.nota);
    let mejor = { costo: Infinity, corte: 0 };
    for (let corte = 0; corte <= n.length; corte++) {
      const i = n.slice(0, corte);
      const d = n.slice(corte);
      let costo = 0;
      for (const x of i) costo += Math.max(0, x.nota - 62) * 0.7;
      for (const x of d) costo += Math.max(0, 55 - x.nota) * 0.7;
      for (const m of [i, d]) if (m.length) costo += Math.max(0, m.at(-1)!.nota - m[0]!.nota - 14) * 3 + Math.max(0, m.length - 5) * 8;
      if (i.length) costo += Math.abs(media(i) - ci) * 0.35;
      if (d.length) costo += Math.abs(media(d) - cd) * 0.35;
      if (i.length && d.length) costo -= Math.min(12, d[0]!.nota - i.at(-1)!.nota) * 0.3;
      if (costo < mejor.costo) mejor = { costo, corte };
    }
    const i = n.slice(0, mejor.corte);
    const d = n.slice(mejor.corte);
    if (i.length) {
      izquierda.push({ en, notas: i });
      ci = (ci + media(i)) / 2;
    }
    if (d.length) {
      derecha.push({ en, notas: d });
      cd = (cd + media(d)) / 2;
    }
  }
  return { derecha, izquierda };
}

/** Una voz por mano: cada golpe dura hasta que se suelta o hasta el siguiente. */
function duraciones(grupos: Grupo[], ticks: number, pulso: number, minima: number): Golpe[] {
  return grupos.map(({ en, notas }, i) => {
    const real = Math.max(...notas.map((n) => n.fin)) - en;
    // La última nota llega hasta la barra donde de verdad se apaga; nadie escribe un pedal olvidado.
    const barra = Math.ceil((en + Math.max(1, Math.min(real - 1, ticks * 4))) / ticks) * ticks;
    const hueco = (grupos[i + 1]?.en ?? barra) - en;
    // Nadie suelta la tecla justo a tiempo: un silencio solo se escribe si de verdad se oye.
    const llena = hueco - real < 2 || (hueco <= pulso && real >= hueco * 0.4);
    const dura = llena ? hueco : Math.max(minima, Math.round(real / minima) * minima);
    return [en, Math.min(dura, hueco), notas.map((n) => n.nota).sort((a, b) => a - b).slice(0, 20)];
  });
}

/**
 * El motor sigue cada nota de la melodía; la partitura solo quiere la armonía. Todo lo que
 * ocurre sobre un mismo bajo es un solo acorde: el que más tiempo sonó.
 */
function ubicarAcordes(toma: Toma, cuadrar: (t: number) => number, pulso: number): Partitura['acordes'] {
  const ataques = toma.notas.toSorted((a, b) => a.desde - b.desde);
  const msPulso = 60_000 / toma.bpm;
  const fin = Math.max(0, ...ataques.map((n) => n.hasta));
  const tramos: { ancla: number; votos: { acorde: Acorde; ms: number }[] }[] = [];
  toma.acordes.forEach(({ t, acorde }, i) => {
    const previa = tramos.at(-1)?.ancla ?? -Infinity;
    const recientes = ataques.filter((n) => n.desde <= t && n.desde >= Math.max(previa, t - msPulso * 2));
    // Un bloque nuevo sobre un bajo que sigue sonando también es un cambio de acorde.
    const bloque = recientes.filter((n) => n.desde > t - 260 && n.desde > previa + 60);
    const bajos = recientes.filter((n) => mod12(n.nota) === acorde.bajo && n.nota < 60);
    const grave = Math.min(...bajos.map((n) => n.nota));
    const bajo = bajos.findLast((n) => n.nota === grave)?.desde;
    const ancla = bajo !== undefined && bajo > previa ? bajo : bloque.length >= 3 ? bloque[0]!.desde : previa === -Infinity ? recientes[0]?.desde : previa;
    if (ancla === undefined) return;
    if (ancla > previa) tramos.push({ ancla, votos: [] });
    const { votos } = tramos.at(-1)!;
    const ms = Math.max(1, (toma.acordes[i + 1]?.t ?? fin) - t);
    const voto = votos.find((v) => mismoAcorde(v.acorde, acorde));
    if (voto) voto.ms += ms;
    else votos.push({ acorde, ms });
  });
  let lista: Partitura['acordes'] = [];
  for (const { ancla, votos } of tramos) {
    const en = cuadrar(ancla);
    if (lista.at(-1)?.en === en) lista.pop();
    lista.push({ en, acorde: votos.reduce((a, b) => (b.ms > a.ms ? b : a)).acorde });
  }
  // Los acordes de paso entre pulsos ensucian la lectura.
  lista = lista.filter((a, i) => {
    const dura = (lista[i + 1]?.en ?? Infinity) - a.en;
    return dura >= pulso || (a.en % pulso === 0 && dura >= 2);
  });
  return lista.filter((a, i) => i === 0 || !mismoAcorde(lista[i - 1]!.acorde, a.acorde));
}
