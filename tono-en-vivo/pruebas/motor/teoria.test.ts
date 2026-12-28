import { describe, expect, it } from 'vitest';
import { cifra, PC, Teclado, voces } from './teclado';

/** Lo que muestra la banda al tocar un bloque sobre Do. */
const suena = (...intervalos: number[]) => {
  const [bajo, ...resto] = intervalos;
  return new Teclado().baja(36 + bajo!, ...resto.map((i) => 60 + i)).espera(100).acorde;
};
const claveDe = (prog: string, tr: number) => {
  const k = new Teclado();
  for (const c of prog.split(' ')) k.bloque(voces(c, tr), 1200);
  return k.clave;
};

describe('acordes de góspel, jazz y balada', () => {
  it.each([
    ['Cadd11', [0, 4, 5, 7]], ['Cm69', [0, 3, 7, 9, 14]], ['CmMaj9', [0, 3, 7, 11, 14]], ['C9#5', [0, 4, 8, 10, 14]],
    ['C7#5b9', [0, 4, 8, 10, 13]], ['C7#5#9', [0, 4, 8, 10, 15]], ['C13b9', [0, 4, 7, 9, 10, 13]], ['C7b13', [0, 4, 7, 8, 10]],
    ['C9#11', [0, 4, 7, 10, 14, 18]], ['Cmaj9#11', [0, 4, 7, 11, 14, 18]], ['C7sus4b9', [0, 5, 7, 10, 13]],
    // Con notas omitidas, como se tocan de verdad.
    ['C13', [0, 4, 9, 10]], ['Cm11', [0, 3, 5, 10]], ['C13sus4', [0, 5, 9, 10]], ['A#/C', [0, 2, 5, 10]], ['Cm9', [0, 2, 3, 10]],
  ])('%s', (nombre, notas) => expect(suena(...notas)).toBe(nombre));
});

describe('tonalidad con armonía real, en las 12 tónicas', () => {
  it.each([
    // Dominantes secundarias.
    ['C mayor', 'C E7 Am D7 G7 C'], ['C mayor', 'C Am Dm G7 Em A7 Dm G7 C'], ['C mayor', 'C Gm7 C7 F G7 C'], ['C mayor', 'C C7 F F#dim7 C/G A7 Dm7 G7 C'],
    // Préstamos.
    ['C mayor', 'C F Fm C G7 C'], ['C mayor', 'C G#maj7 A#7 C F G7 C'],
    // ♭VII: la canción vuelve a casa sin V.
    ['G mayor', 'G F C G G F C G'], ['E mayor', 'E D A E E D A E'],
    // Blues: el I y el IV llevan séptima.
    ['C mayor', 'C7 F7 C7 G7 F7 C7'], ['A mayor', 'A7 D7 A7 E7 D7 A7'],
    // Empieza lejos de la tónica.
    ['C mayor', 'F G Em Am F G C'], ['D mayor', 'D A/C# Bm G A D'],
    ['D menor', 'Dm Gm A7 Dm A# A7 Dm'], ['E menor', 'Em Am B7 Em C B7 Em'], ['A menor', 'Bm7b5 E7b9 Am Bm7b5 E7b9 Am'],
  ])('%s: %s', (clave, prog) => {
    const [t, modo] = clave.split(' ');
    for (let tr = -5; tr <= 6; tr++) expect(claveDe(prog, tr), `${tr}`).toBe(`${PC[(PC.indexOf(t!) + tr + 12) % 12]} ${modo}`);
  });
});

describe('rapidez: ms desde la última tecla hasta el acorde', () => {
  const PROG = 'C G/B Am F Dm7 G7 C E7 Am D7 G Cmaj7 F Fm C'.split(' ');
  const demoras = (tocar: (k: Teclado, ns: number[], previas: number[]) => void) => {
    const k = new Teclado();
    let previas: number[] = [];
    return PROG.map((c) => {
      const ns = voces(c);
      tocar(k, ns, previas);
      let ms = 0;
      while (k.acorde !== c && ms < 1000) { k.espera(5); ms += 5; }
      k.espera(700);
      expect(k.acorde).toBe(c);
      previas = ns;
      return ms;
    });
  };
  it('en bloque, con pedal o sin él', () => {
    expect(Math.max(...demoras((k, ns, p) => k.sube(...p).espera(20).baja(...ns)))).toBeLessThanOrEqual(30);
    expect(Math.max(...demoras((k, ns, p) => k.pedal(true).sube(...p).baja(...ns)))).toBeLessThanOrEqual(30);
  });
  it('rodado: completar el acorde no hace esperar', () => {
    for (const paso of [40, 90])
      expect(Math.max(...demoras((k, ns, p) => { k.sube(...p); ns.forEach((n, i) => k.espera(i ? paso : 0).baja(n)); }))).toBeLessThanOrEqual(30);
  });
  it('ligado: no espera a que suelte el acorde anterior ni los mezcla', () => {
    const k = new Teclado().baja(48, 52, 55).espera(500).baja(41, 57, 60, 65).espera(30);
    expect(k.acorde).toBe('F');
    k.espera(170).sube(48, 52, 55).espera(500);
    expect(k.mostrados).toEqual(['C', 'F']);
  });
  it('solo cambia el bajo', () => {
    const k = new Teclado().baja(48, 64, 67, 72).espera(500).sube(48).baja(47).espera(120);
    expect(k.acorde).toBe('C/B');
  });
  it('un acorde rodado cuenta una vez en el historial', () => {
    const k = new Teclado().bloque([48, 52, 55], 500).baja(50, 53, 57).espera(60).baja(60).espera(200);
    expect(k.acorde).toBe('Dm7');
    expect(k.e.historial.map(cifra)).toEqual(['C']);
  });
});
