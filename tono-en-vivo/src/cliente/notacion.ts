import type { Acorde, Calidad, Tonalidad } from '../compartido/musica';
import { COMPASES, type Compas, type Golpe, type Partitura } from '../compartido/partitura';
import { quintaMelodia, quintaNota, quintaTonica, textoAcorde, transportarAcorde, transportarTonalidad, type Alteraciones, type Notacion } from './nombres';

/** De la partitura (números) a la escritura musical: ABC para dibujarla, MusicXML para editarla fuera. */
export type VistaPartitura = 'completa' | 'melodia' | 'bajo';
export interface Escritura {
  vista: VistaPartitura;
  /** Semitonos que se suman para este músico. */
  semitonos: number;
  /** La melodía en clave de Fa (trombón, violonchelo). */
  claveDeFa: boolean;
  notacion: Notacion;
  alteraciones: Alteraciones;
}

// ─── Figuras ──────────────────────────────────────────────────────────────

/** ¿Se puede escribir una sola figura de `d` semicorcheas desde la posición `x` sin esconder el pulso? */
function cabe(d: number, x: number, compas: Compas): boolean {
  if (compas === '6/8') {
    if (d === 12) return x === 0;
    if (d === 6) return x % 6 === 0;
    if (d === 4) return x % 6 === 0 || x % 6 === 2;
    if (d === 3) return x % 3 === 0;
    return d === 2 ? x % 6 !== 5 : d === 1;
  }
  if (compas === '4/4' && x < 8 && x + d > 8 && !(x % 4 === 0 && d >= 8)) return false;
  switch (d) {
    case 16: return x === 0;
    case 12: return x === 0 || x === 4;
    case 8: return x % 4 === 0;
    case 6: case 4: return x % 2 === 0;
    case 3: return x % 4 <= 1;
    case 2: return x % 4 !== 3;
    default: return d === 1;
  }
}
const FIGURAS = [16, 12, 8, 6, 4, 3, 2, 1];
/** Parte una duración en figuras escribibles; se unen con ligaduras. */
export function figuras(x: number, d: number, compas: Compas): number[] {
  const r: number[] = [];
  while (d > 0) {
    const f = FIGURAS.find((n) => n <= d && cabe(n, x, compas))!;
    r.push(f);
    x += f;
    d -= f;
  }
  return r;
}
function silencios(x: number, d: number, compas: Compas): number[] {
  const r: number[] = [];
  const sirven = compas === '6/8' ? [6, 4, 2, 1] : [8, 4, 2, 1];
  while (d > 0) {
    const f = sirven.find((n) => n <= d && (compas === '6/8' && n === 4 ? x % 6 === 0 : x % n === 0)) ?? 1;
    r.push(f);
    x += f;
    d -= f;
  }
  return r;
}

interface Trozo {
  /** Posición dentro del compás. */
  x: number;
  d: number;
  /** null = silencio. */
  notas: number[] | null;
  /** Dónde empezó la nota: decide sobre qué acorde se escribe. */
  desde: number;
  /** Viene ligado del trozo anterior / sigue ligado al siguiente. */
  viene: boolean;
  sigue: boolean;
}
/** Una mano repartida en compases completos. */
export function enCompases(golpes: Golpe[], p: Pick<Partitura, 'compas' | 'compases'>): Trozo[][] {
  const T = COMPASES[p.compas].ticks;
  const r: Trozo[][] = Array.from({ length: p.compases }, () => []);
  const poner = (desde: number, hasta: number, notas: number[] | null) => {
    let en = desde;
    const partes: Trozo[] = [];
    while (en < hasta) {
      const c = Math.floor(en / T);
      const x = en % T;
      const d = Math.min(hasta - en, T - x);
      let y = x;
      for (const n of notas ? figuras(x, d, p.compas) : d === T ? [T] : silencios(x, d, p.compas)) {
        const t: Trozo = { x: y, d: n, notas, desde, viene: partes.length > 0, sigue: true };
        partes.push(t);
        r[c]!.push(t);
        y += n;
      }
      en += d;
    }
    const ultima = partes.at(-1);
    if (ultima) ultima.sigue = false;
  };
  let en = 0;
  const total = p.compases * T;
  for (const [desde, dura, notas] of golpes) {
    if (desde < en || desde >= total) continue;
    poner(en, desde, null);
    en = Math.min(total, desde + dura);
    poner(desde, en, notas);
  }
  poner(en, total, null);
  return r;
}

const LETRAS = ['F', 'C', 'G', 'D', 'A', 'E', 'B'];
interface Altura {
  letra: string;
  altera: number;
  octava: number;
}
function altura(nota: number, k: Tonalidad, acorde: Acorde | null, alteraciones: Alteraciones): Altura {
  const q = quintaMelodia(((nota % 12) + 12) % 12, k, acorde, alteraciones);
  const altera = Math.floor((q + 1) / 7);
  return { letra: LETRAS[(((q + 1) % 7) + 7) % 7]!, altera, octava: Math.floor((nota - altera) / 12) - 1 };
}
/** Quintas de la armadura: 2 = dos sostenidos, −3 = tres bemoles. */
export const armadura = (k: Tonalidad): number => quintaTonica(k) - (k.modo === 'menor' ? 3 : 0);
const alteradaPorArmadura = (letra: string, sig: number): number => {
  const i = LETRAS.indexOf(letra);
  return sig > 0 ? Math.floor((sig + 6 - i) / 7) : -Math.floor((-sig + i) / 7);
};

function leer(p: Partitura, e: Escritura) {
  const n = e.semitonos;
  const k = transportarTonalidad(p.tonalidad, n);
  const mover = (g: Golpe[], elegir: (n: number[]) => number[] = (x) => x): Golpe[] => g.map(([a, b, c]) => [a, b, elegir(c).map((x) => x + n)]);
  const manos =
    e.vista === 'melodia' ? [{ clave: e.claveDeFa ? 'bass' : 'treble', golpes: mover(p.derecha, (x) => [Math.max(...x)]) }]
    : e.vista === 'bajo' ? [{ clave: 'bass', golpes: mover(p.izquierda, (x) => [Math.min(...x)]) }]
    : [{ clave: 'treble', golpes: mover(p.derecha) }, { clave: 'bass', golpes: mover(p.izquierda) }];
  const acordes = p.acordes.map(({ en, acorde }) => ({ en, acorde: transportarAcorde(acorde, n) }));
  const sobre = (en: number): Acorde | null => acordes.findLast((a) => a.en <= en)?.acorde ?? null;
  return { k, sobre, manos: manos.map((m) => ({ clave: m.clave, compases: enCompases(m.golpes, p) })), acordes };
}
const cifraDe = (a: Acorde, k: Tonalidad, e: Escritura) => {
  const t = textoAcorde(a, k, e.notacion, e.alteraciones);
  return t.raiz + t.sufijo + (t.bajo ? `/${t.bajo}` : '');
};

// ─── ABC ──────────────────────────────────────────────────────────────────

const TONOS = ['Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#'];
const MARCAS: Record<number, string> = { [-2]: '__', [-1]: '_', 0: '=', 1: '^', 2: '^^' };

/** `ancho` en unidades de dibujo: decide cuántos compases caben en cada línea. */
export function aABC(p: Partitura, e: Escritura, ancho: number): string {
  const { k, sobre, manos, acordes } = leer(p, e);
  const { ticks: T, pulso } = COMPASES[p.compas];
  const sig = Math.max(-7, Math.min(7, armadura(k)));
  const textos = manos.map((m) => m.compases.map((c) => compasABC(c, k, sobre, sig, e.alteraciones, pulso)));
  const cifras = Array.from({ length: p.compases }, (_, c) => {
    const suyos = acordes.filter((a) => Math.floor(a.en / T) === c).map((a) => ({ x: a.en % T, texto: cifraDe(a.acorde, k, e) }));
    let s = suyos[0]?.x === 0 ? '' : figuras(0, suyos[0]?.x ?? T, p.compas).map((d) => `x${d}`).join('');
    suyos.forEach((a, i) => {
      s += `"${a.texto}"` + figuras(a.x, (suyos[i + 1]?.x ?? T) - a.x, p.compas).map((d) => `x${d}`).join('');
    });
    return s;
  });
  // Ancho aproximado de cada compás: cuántos ataques distintos tiene y cuánto ocupan sus cifras.
  const pesos = Array.from({ length: p.compases }, (_, c) => {
    const ataques = new Set(manos.flatMap((m) => m.compases[c]!.map((t) => t.x))).size;
    const letras = [...cifras[c]!.matchAll(/"([^"]+)"/g)].reduce((s, m) => s + m[1]!.length * 11 + 14, 0);
    return Math.max(ataques * 27 + 24, letras, 70);
  });
  const lineas: number[][] = [];
  let libre = 0;
  pesos.forEach((w, c) => {
    if (!lineas.length || w > libre || lineas.at(-1)!.length === 6) {
      lineas.push([]);
      libre = ancho - 60 - Math.abs(sig) * 10;
    }
    lineas.at(-1)!.push(c);
    libre -= w;
  });
  const voces = manos.map((_, i) => i + 1);
  const cabeza = [
    'X:1', `M:${p.compas}`, 'L:1/16',
    `%%score ${voces.length > 1 ? '{ (1 9) | 2 }' : '(1 9)'}`,
    ...manos.map((m, i) => `V:${i + 1} clef=${m.clave}`),
    `V:9 clef=${manos[0]!.clave}`,
    `K:${TONOS[sig + 7]}`,
  ];
  const cuerpo = lineas.flatMap((cs) => {
    const fin = (c: number) => (c === p.compases - 1 ? '|]' : '|');
    return [
      ...voces.map((v, i) => `[V:${v}] ${cs.map((c) => `${textos[i]![c]} ${fin(c)}`).join(' ')}`),
      `[V:9] ${cs.map((c) => `${cifras[c]} ${fin(c)}`).join(' ')}`,
    ];
  });
  return [...cabeza, ...cuerpo].join('\n');
}

function compasABC(trozos: Trozo[], k: Tonalidad, sobre: (en: number) => Acorde | null, sig: number, alteraciones: Alteraciones, pulso: number): string {
  const vistas = new Map<string, number>();
  let s = '';
  for (const t of trozos) {
    if (t.x % pulso === 0) s += ' ';
    if (!t.notas) {
      s += `z${t.d}`;
      continue;
    }
    const notas = t.notas.map((n) => {
      const a = altura(n, k, sobre(t.desde), alteraciones);
      const id = a.letra + a.octava;
      const rige = vistas.get(id) ?? alteradaPorArmadura(a.letra, sig);
      let marca = '';
      // Una nota ligada no repite su alteración.
      if (!t.viene && rige !== a.altera) {
        marca = MARCAS[a.altera]!;
        vistas.set(id, a.altera);
      }
      const letra = a.octava >= 5 ? a.letra.toLowerCase() + "'".repeat(a.octava - 5) : a.letra + ','.repeat(4 - a.octava);
      return marca + letra;
    });
    s += (notas.length > 1 ? `[${notas.join('')}]` : notas[0]!) + t.d + (t.sigue ? '-' : '');
  }
  return s.trim();
}

// ─── MusicXML ─────────────────────────────────────────────────────────────

const TIPOS: Record<number, [string, boolean]> = {
  1: ['16th', false], 2: ['eighth', false], 3: ['eighth', true], 4: ['quarter', false], 6: ['quarter', true], 8: ['half', false], 12: ['half', true], 16: ['whole', false],
};
const CLASES: Partial<Record<Calidad, string>> = {
  M: 'major', m: 'minor', dim: 'diminished', aug: 'augmented', '5': 'power', sus2: 'suspended-second', sus4: 'suspended-fourth', '7': 'dominant',
  maj7: 'major-seventh', m7: 'minor-seventh', m7b5: 'half-diminished', dim7: 'diminished-seventh', mMaj7: 'major-minor', '6': 'major-sixth', m6: 'minor-sixth',
  '9': 'dominant-ninth', maj9: 'major-ninth', m9: 'minor-ninth', m11: 'minor-11th', '13': 'dominant-13th', maj13: 'major-13th', m13: 'minor-13th',
};
const xml = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

/** Para corregirla en MuseScore, Finale, Sibelius o Dorico. En tono de concierto. */
export function aMusicXML(p: Partitura): string {
  const e: Escritura = { vista: 'completa', semitonos: 0, claveDeFa: false, notacion: 'cifrado', alteraciones: 'auto' };
  const { k, sobre, manos, acordes } = leer(p, e);
  const { ticks: T, pulso } = COMPASES[p.compas];
  const [num, den] = p.compas.split('/');
  const paso = (tag: string, clase: number, calidad?: Calidad) => {
    const q = quintaNota(clase, k, 'auto', calidad);
    const altera = Math.floor((q + 1) / 7);
    return `<${tag}-step>${LETRAS[(((q + 1) % 7) + 7) % 7]}</${tag}-step>${altera ? `<${tag}-alter>${altera}</${tag}-alter>` : ''}`;
  };
  const compas = (c: number) => {
    const armonia = acordes.filter((a) => Math.floor(a.en / T) === c).map(({ en, acorde: a }) => {
      const t = textoAcorde(a, k, 'cifrado', 'auto');
      const bajo = a.bajo === a.raiz ? '' : `<bass>${paso('bass', a.bajo)}</bass>`;
      return `<harmony><root>${paso('root', a.raiz, a.calidad)}</root><kind text="${xml(t.sufijo.replaceAll('♭', 'b').replaceAll('♯', '#'))}">${CLASES[a.calidad] ?? 'other'}</kind>${bajo}<offset>${en % T}</offset><staff>1</staff></harmony>`;
    });
    const mano = (i: number) => manos[i]!.compases[c]!.flatMap((t) => {
      const voz = `<voice>${i * 4 + 1}</voice>`;
      if (!t.notas) {
        const entero = t.d === T;
        return [`<note><rest${entero ? ' measure="yes"' : ''}/><duration>${t.d}</duration>${voz}${entero ? '' : figura(t.d)}<staff>${i + 1}</staff></note>`];
      }
      return t.notas.map((n, j) => {
        const a = altura(n, k, sobre(t.desde), 'auto');
        const ligas = (tag: string) => (t.viene ? `<${tag} type="stop"/>` : '') + (t.sigue ? `<${tag} type="start"/>` : '');
        return `<note>${j ? '<chord/>' : ''}<pitch><step>${a.letra}</step>${a.altera ? `<alter>${a.altera}</alter>` : ''}<octave>${a.octava}</octave></pitch><duration>${t.d}</duration>${ligas('tie')}${voz}${figura(t.d)}<staff>${i + 1}</staff>${t.viene || t.sigue ? `<notations>${ligas('tied')}</notations>` : ''}</note>`;
      });
    });
    const cabeza = c ? '' : `<attributes><divisions>4</divisions><key><fifths>${armadura(k)}</fifths><mode>${k.modo === 'menor' ? 'minor' : 'major'}</mode></key><time><beats>${num}</beats><beat-type>${den}</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes><direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit>${pulso === 6 ? '<beat-unit-dot/>' : ''}<per-minute>${p.bpm}</per-minute></metronome></direction-type><sound tempo="${(p.bpm * pulso) / 4}"/></direction>`;
    return `<measure number="${c + 1}">${cabeza}${armonia.join('')}${mano(0).join('')}<backup><duration>${T}</duration></backup>${mano(1).join('')}</measure>`;
  };
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="4.0"><work><work-title>${xml(p.titulo)}</work-title></work><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">
${Array.from({ length: p.compases }, (_, c) => compas(c)).join('\n')}
</part></score-partwise>
`;
}
const figura = (d: number) => `<type>${TIPOS[d]![0]}</type>${TIPOS[d]![1] ? '<dot/>' : ''}`;
