import { describe, expect, it } from 'vitest';
import { COMPASES, type Compas, type Partitura } from '../../src/compartido/partitura';
import { EsquemaPartitura } from '../../src/compartido/protocolo';
import { aABC, aMusicXML, enCompases, figuras, type Escritura } from '../../src/cliente/notacion';
import { Grabadora, transcribir, type AjustesPartitura } from '../../src/motor/transcripcion';
import { RelojManual } from '../../src/motor/reloj';
import { Motor } from '../../src/motor/motor';
import { leerMidi } from '../../src/motor/midi';
import { cifra } from './teclado';

const E: Escritura = { vista: 'completa', semitonos: 0, claveDeFa: false, notacion: 'cifrado', alteraciones: 'auto' };
type Nota = [en: number, dura: number, ...notas: number[]];

/** Toca en semicorcheas sobre un metrónomo, con el pulso humano que se le pida. */
function grabar(notas: Nota[], { bpm = 90, compas = '4/4' as Compas, temblor = 0, retraso = 0, pedal = false, ajustes = {} as Partial<AjustesPartitura> } = {}): Partitura {
  const reloj = new RelojManual();
  const INICIO = 4000;
  const g = new Grabadora(INICIO, bpm, compas);
  const motor: Motor = new Motor(reloj, {}, (e) => g.anotarEstado(e, reloj.ahora()));
  motor.teclado(true);
  const ms = 60_000 / bpm / COMPASES[compas].pulso;
  let semilla = 7;
  const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647 - 0.5) * 2 * temblor;
  const ev: { t: number; b: number[] }[] = [];
  for (const [en, dura, ...ns] of notas) for (const n of ns) {
    ev.push({ t: INICIO + retraso + en * ms + azar(), b: [0x90, n, 80] }, { t: INICIO + retraso + (en + dura) * ms * 1 - 25 + azar() * 0.5, b: [0x80, n, 0] });
  }
  if (pedal) for (const en of new Set(notas.map((n) => n[0]))) ev.push({ t: INICIO + retraso + en * ms - 30, b: [0xb0, 64, 0] }, { t: INICIO + retraso + en * ms + 60, b: [0xb0, 64, 127] });
  ev.sort((a, b) => a.t - b.t);
  for (const { t, b } of ev) {
    reloj.avanzar(Math.max(0, t - reloj.ahora()));
    motor.midi(leerMidi(b, 'x')!);
    g.anotar(motor.monitor().sonando, reloj.ahora());
  }
  reloj.avanzar(300);
  return transcribir(g.terminar(reloj.ahora()), 'Prueba', 'p1', ajustes);
}
const acordes = (p: Partitura) => p.acordes.map((a) => `${a.en}:${cifra(a.acorde)}`);

/** C | F | G | C con melodía de negras y corcheas. */
const CANCION: Nota[] = [
  [0, 16, 36, 43], [0, 4, 64, 67, 72], [4, 4, 74], [8, 8, 76],
  [16, 16, 41, 48], [16, 4, 65, 69, 72], [20, 2, 74], [22, 2, 72], [24, 8, 69],
  [32, 16, 43, 50], [32, 6, 67, 71, 74], [38, 2, 72], [40, 8, 71],
  [48, 16, 36, 43], [48, 16, 64, 67, 72],
];

describe('transcripción', () => {
  it('escribe manos, figuras y acordes', () => {
    const p = grabar(CANCION);
    expect(p.compases).toBe(4);
    expect(p.tonalidad).toEqual({ tonica: 0, modo: 'mayor' });
    expect(p.izquierda).toEqual([[0, 16, [36, 43]], [16, 16, [41, 48]], [32, 16, [43, 50]], [48, 16, [36, 43]]]);
    expect(p.derecha.map((g) => g.slice(0, 2))).toEqual([[0, 4], [4, 4], [8, 8], [16, 4], [20, 2], [22, 2], [24, 8], [32, 6], [38, 2], [40, 8], [48, 16]]);
    expect(acordes(p)).toEqual(['0:C', '16:F', '32:G', '48:C']);
  });
  it.each([[25, 0], [35, 0], [20, 70], [20, -40]])('aguanta ±%i ms de pulso humano y %i ms de retraso', (temblor, retraso) => {
    const limpia = grabar(CANCION);
    const p = grabar(CANCION, { temblor, retraso });
    expect(p.derecha).toEqual(limpia.derecha);
    expect(p.izquierda.map((g) => g[0])).toEqual([0, 16, 32, 48]);
    expect(acordes(p)).toEqual(acordes(limpia));
  });
  it('una anacrusa ocupa su propio compás', () => {
    const p = grabar([[-4, 4, 67], ...CANCION]);
    expect(p.compases).toBe(5);
    expect(p.derecha[0]).toEqual([12, 4, [67]]);
    expect(p.izquierda[0]![0]).toBe(16);
  });
  it('los compases vacíos del principio no se escriben, y se puede mover la barra', () => {
    const tarde = CANCION.map(([en, ...r]) => [en + 32, ...r] as Nota);
    expect(grabar(tarde).derecha[0]![0]).toBe(0);
    expect(grabar(CANCION, { ajustes: { mover: 1 } }).derecha[0]![0]).toBe(4);
    expect(grabar(CANCION, { ajustes: { mover: -1 } }).derecha[0]![0]).toBe(12);
  });
  it('arpegio con pedal: el acorde queda donde entró el bajo', () => {
    const arpegio = (en: number, ...n: number[]): Nota[] => n.map((x, i) => [en + i * 2, 2, x]);
    const p = grabar([...arpegio(0, 36, 55, 60, 64, 67, 64, 60, 55), ...arpegio(16, 45, 57, 60, 64, 69, 64, 60, 57), ...arpegio(32, 41, 53, 57, 60, 65, 60, 57, 53)], { pedal: true });
    expect(acordes(p)).toEqual(['0:C', '16:Am', '32:F']);
  });
  it('un acorde nuevo sobre el mismo bajo también se escribe', () => {
    const p = grabar([[0, 32, 36], [0, 8, 60, 64, 67], [8, 8, 60, 65, 69], [16, 16, 60, 64, 67]]);
    expect(acordes(p)).toEqual(['0:C', '8:F/C', '16:C']);
  });
  it('todo lo que se escribe cabe en el protocolo, incluso una nota de tres compases', () => {
    const p = grabar([[0, 48, 36, 43], [0, 48, 60, 64, 67], [48, 4, 60]]);
    expect(p.izquierda[0]![1]).toBe(48);
    expect(EsquemaPartitura.safeParse(p).success).toBe(true);
    expect(EsquemaPartitura.safeParse(grabar(CANCION, { temblor: 90 })).success).toBe(true);
  });
  it('6/8 y semicorcheas', () => {
    const p = grabar([[0, 12, 48], [0, 2, 64, 67], [2, 2, 67], [4, 2, 72], [6, 6, 76], [12, 12, 43], [12, 1, 71], [13, 1, 72], [14, 4, 74], [18, 6, 71]], { compas: '6/8', bpm: 60 });
    expect(p.compases).toBe(2);
    expect(p.derecha.map((g) => g.slice(0, 2))).toEqual([[0, 2], [2, 2], [4, 2], [6, 6], [12, 1], [13, 1], [14, 4], [18, 6]]);
  });
});

describe('escritura', () => {
  it('cada compás suma exacto y toda figura existe', () => {
    for (const compas of Object.keys(COMPASES) as Compas[]) {
      const T = COMPASES[compas].ticks;
      for (let x = 0; x < T; x++) for (let d = 1; x + d <= T; d++) expect(figuras(x, d, compas).reduce((a, b) => a + b, 0)).toBe(d);
      for (let x = 0; x < T; x++) for (let d = 1; d <= T; d++) {
        for (const c of enCompases([[x, d, [60]]], { compas, compases: 2 })) expect(c.reduce((a, t) => a + t.d, 0)).toBe(T);
      }
    }
  });
  const nota = (tonica: number, ...ns: number[]): Partitura => ({
    id: 'a', titulo: 'A', bpm: 80, compas: '4/4', tonalidad: { tonica, modo: 'mayor' }, compases: 1, izquierda: [], acordes: [{ en: 0, acorde: { raiz: tonica, calidad: 'M', bajo: tonica } }],
    derecha: ns.map((n, i) => [i * 4, 4, [n]]),
  });
  const voz1 = (abc: string) => /\[V:1\] (.*)/.exec(abc)![1];
  it('solo escribe las alteraciones que hacen falta', () => {
    // Re mayor: Fa♯ va en la armadura; Fa natural lleva becuadro; el siguiente Fa♯ vuelve a marcarse.
    expect(voz1(aABC(nota(2, 66, 65, 65, 66), E, 800))).toBe('F4 =F4 F4 ^F4 |]');
    expect(voz1(aABC(nota(10, 70, 75, 71, 60), E, 800))).toBe('B4 e4 =B4 C4 |]');
  });
  it('escribe la sensible del acorde: Sol♯ sobre Mi 7 en Do mayor', () => {
    const p = { ...nota(0, 68, 69), acordes: [{ en: 0, acorde: { raiz: 4, calidad: '7' as const, bajo: 4 } }] };
    expect(voz1(aABC(p, E, 800))).toMatch(/^\^G4 A4/);
  });
  it('transporta notas, armadura y acordes a la vez para cada instrumento', () => {
    const abc = aABC(nota(0, 60, 64, 67, 72), { ...E, semitonos: 9 }, 800);
    expect(abc).toContain('K:A');
    expect(abc).toContain('"A"');
    expect(voz1(abc)).toBe('A4 c4 e4 a4 |]');
  });
  it('el bajista lee solo la nota más grave, en clave de Fa', () => {
    const abc = aABC(grabar(CANCION), { ...E, vista: 'bajo' }, 800);
    expect(abc).toContain('clef=bass');
    expect(voz1(abc)).toMatch(/^C,,16/);
  });
  it('MusicXML: compases completos, dos pentagramas y cifrado', () => {
    const x = aMusicXML(grabar(CANCION));
    expect(x.match(/<measure /g)).toHaveLength(4);
    expect(x.match(/<harmony>/g)).toHaveLength(4);
    for (const m of x.split('<measure ').slice(1)) {
      const suma = (s: string) => [...s.matchAll(/<note>(?!<chord\/>).*?<duration>(\d+)/g)].reduce((a, r) => a + Number(r[1]), 0);
      const [d, i] = m.split('<backup>');
      expect([suma(d!), suma(i!)]).toEqual([16, 16]);
    }
  });
});
