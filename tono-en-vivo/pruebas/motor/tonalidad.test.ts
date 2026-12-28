import { describe, expect, it } from 'vitest';
import type { Modo } from '../../src/compartido/musica';
import { PC, Teclado, voces } from './teclado';

const tocar = (k: Teclado, prog: string, tr = 0, ms = 1500) => {
  for (const c of prog.split(' ')) k.bloque(voces(c, tr), ms);
  return k;
};
const avisos = (k: Teclado) => {
  const vistos = new Map(k.estados.filter((e) => e.aviso).map((e) => [e.aviso!.n, e.aviso!]));
  return [...vistos.values()];
};

/** Progresiones escritas para esta prueba en Do mayor o La menor. */
const MAYORES = ['C F G C F G C', 'C Am F G C Am F G C', 'C G Am F C G F C', 'C Dm7 G7 Cmaj7 Am7 Dm7 G7 C', 'C C/E F G C/G G7 C', 'C Em F G Am F G C', 'G7 C F C G7 C F G7 C', 'C F C G C F G C'];
const MENORES = ['Am Dm E7 Am Dm E7 Am', 'Am F Dm E Am F E7 Am', 'Am G F E7 Am Dm E7 Am', 'Am Am/G Dm E7 Am E7 Am', 'Am Dm Am E Am Dm E7 Am'];

describe('tonalidad automática', () => {
  it('una nota sola no da tonalidad', () => {
    expect(new Teclado().bloque([62], 3000).clave).toBe('—');
  });

  it('el primer acorde ya da el tono, como «probable», en las 24 tonalidades y sin esperar', () => {
    for (let t = 0; t < 12; t++)
      for (const [modo, tercera] of [['mayor', 4], ['menor', 3]] as const) {
        const k = new Teclado();
        k.baja(48 + t, 60 + t, 60 + t + tercera, 67 + t).espera(80);
        expect(k.clave).toBe(`${PC[t]} ${modo}`);
        expect(k.e.tonalidad?.estado).toBe('probable');
      }
    // Una dominante con séptima apunta a su tónica, no a sí misma.
    expect(tocar(new Teclado(), 'G7').clave).toBe('C mayor');
  });

  it('corregir un tono probable no se anuncia como modulación', () => {
    const k = tocar(new Teclado(), 'F G7 C F G7 C');
    expect(k.clave).toBe('C mayor');
    expect(avisos(k)).toEqual([]);
  });

  for (const [modo, base, lista] of [['mayor', 0, MAYORES], ['menor', 9, MENORES]] as [Modo, number, string[]][]) {
    it(`acierta en las 12 tónicas (${modo})`, () => {
      const fallos: string[] = [];
      for (const prog of lista)
        for (let tr = -5; tr <= 6; tr++) {
          const k = tocar(new Teclado(), prog, tr);
          const esperado = `${PC[(base + tr + 12) % 12]} ${modo}`;
          if (k.clave !== esperado) fallos.push(`${prog} (${tr}): ${k.clave} ≠ ${esperado}`);
        }
      expect(fallos).toEqual([]);
    });
  }

  it('G/B de paso no mueve Do mayor', () => {
    const k = tocar(new Teclado(), 'C F G7 C F G C');
    expect(k.clave).toBe('C mayor');
    k.baja(...voces('G/B')).espera(200);
    expect(k.clave).toBe('C mayor');
    expect(k.acorde).toBe('G/B');
    tocar(k.sube(...voces('G/B')), 'Am G F G/B C');
    expect(k.clave).toBe('C mayor');
    expect(avisos(k)).toEqual([]);
  });

  it('dominantes secundarias y préstamos no son modulación', () => {
    const k = tocar(new Teclado(), 'C F G7 C A7 Dm G7 C D7 G7 C E7 Am F G7 C Fm C G7 C A# F C');
    expect(k.clave).toBe('C mayor');
    expect(avisos(k)).toEqual([]);
  });

  it('modula con cadencias: Do mayor → Re mayor', () => {
    const k = tocar(new Teclado(), 'C F G7 C F G7 C');
    tocar(k, 'A7 D G A7 D G A7 D');
    expect(k.clave).toBe('D mayor');
    expect(avisos(k)).toHaveLength(1);
    expect(avisos(k)[0]).toMatchObject({ tipo: 'modulacion', desde: { tonica: 0, modo: 'mayor' }, hacia: { tonica: 2, modo: 'mayor' } });
  });

  it('modula a los 11 intervalos sin rebotes', () => {
    const fallos: string[] = [];
    for (let d = 1; d < 12; d++) {
      const k = tocar(new Teclado(), 'C F G7 C Am F G7 C');
      tocar(k, 'G7 C F G7 C Am F G7 C F G7 C', d > 6 ? d - 12 : d);
      const a = avisos(k);
      if (k.clave !== `${PC[d]} mayor` || a.length !== 1) fallos.push(`+${d}: ${k.clave}, ${a.length} avisos`);
    }
    expect(fallos).toEqual([]);
  });

  it('Do mayor frente a La menor: decide la cadencia, no la colección de notas', () => {
    expect(tocar(new Teclado(), 'C F G7 C Am Dm G7 C').clave).toBe('C mayor');
    expect(tocar(new Teclado(), 'Am Dm E7 Am F Dm E7 Am').clave).toBe('A menor');
    // Vuelta sin cadencia: puede ser cualquiera de las dos; nunca otra, y siempre con alternativas.
    const k = tocar(new Teclado(), 'Am F C G Am F C G');
    expect(['C mayor', 'A menor', '—']).toContain(k.clave);
    expect(k.motor.monitor().alternativas.slice(0, 2).map((x) => x.tonica).sort()).toEqual([0, 9]);
  });

  it('el silencio conserva la tonalidad', () => {
    const k = tocar(new Teclado(), 'C F G7 C').espera(120_000);
    expect(k.clave).toBe('C mayor');
    expect(k.e.acorde).toMatchObject({ raiz: 0, vigente: false });
  });
});

describe('dirección del líder', () => {
  it('una tonalidad fijada no cambia aunque modulen los acordes', () => {
    const k = tocar(new Teclado(), 'C F G7 C');
    k.motor.fijar();
    expect(k.e.tonalidad).toEqual({ tonica: 0, modo: 'mayor', estado: 'fijada' });
    tocar(k, 'A7 D G A7 D G A7 D');
    expect(k.clave).toBe('C mayor');
    expect(k.acorde).toBe('D');
    k.motor.automatico();
    tocar(k, 'A7 D G A7 D G A7 D');
    expect(k.clave).toBe('D mayor');
  });

  it('corregir anuncia una sola vez', () => {
    const k = tocar(new Teclado(), 'C F G7 C');
    k.motor.fijar({ tonica: 9, modo: 'menor' });
    expect(avisos(k)).toMatchObject([{ tipo: 'lider', desde: { tonica: 0 }, hacia: { tonica: 9, modo: 'menor' } }]);
  });

  it('dar el tono con una nota: tónica con modo desconocido', () => {
    const k = new Teclado();
    k.motor.darTono(true);
    k.baja(62).espera(200);
    expect(k.e.tonalidad).toBeNull();
    k.espera(300);
    expect(k.e).toMatchObject({ dandoTono: false, tonalidad: { tonica: 2, modo: null, estado: 'fijada' } });
    expect(avisos(k)).toHaveLength(1);
    k.sube(62);
    tocar(k, 'D G A D');
    expect(k.e.tonalidad).toEqual({ tonica: 2, modo: null, estado: 'fijada' });
    expect(k.acorde).toBe('D');
    expect(avisos(k)).toHaveLength(1);
  });

  it('dar el tono con una tríada invertida usa la fundamental', () => {
    const k = new Teclado();
    k.motor.darTono(true);
    k.baja(52, 55, 60).espera(100);
    expect(k.e.tonalidad).toEqual({ tonica: 0, modo: 'mayor', estado: 'fijada' });
    expect(k.acorde).toBe('C/E');
    k.motor.darTono(true);
    k.sube(52, 55, 60).baja(60, 64, 69).espera(100);
    expect(k.e.tonalidad).toMatchObject({ tonica: 9, modo: 'menor' });
  });

  it('dar el tono ignora melodías y acordes ambiguos, y sigue esperando', () => {
    const k = new Teclado();
    k.motor.darTono(true);
    for (const n of [60, 62, 64, 65]) k.bloque([n], 200);
    k.baja(60, 65, 67).espera(200);
    expect(k.e.dandoTono).toBe(true);
    expect(k.e.tonalidad?.estado).not.toBe('fijada');
  });

  it('sin activar «Dar el tono», una nota nunca es una orden', () => {
    const k = tocar(new Teclado(), 'C F G7 C');
    k.bloque([66], 2000);
    expect(k.clave).toBe('C mayor');
  });

  it('nueva canción limpia; pausar deja de escuchar', () => {
    const k = tocar(new Teclado(), 'C F G7 C');
    k.motor.nuevaCancion();
    expect(k.e).toMatchObject({ acorde: null, tonalidad: null, nota: null, historial: [], teclado: 'conectado' });
    k.motor.pausar(true);
    tocar(k, 'D G A');
    expect(k.e).toMatchObject({ pausado: true, acorde: null });
    k.motor.pausar(false);
    tocar(k, 'D');
    expect(k.acorde).toBe('D');
  });

  it('restaurar recupera el contexto sin revivir el acorde', () => {
    const k = tocar(new Teclado(), 'C F G7 C');
    const n = new Teclado();
    n.motor.restaurar(k.e);
    expect(n.clave).toBe('C mayor');
    expect(n.e.acorde?.vigente).toBe(false);
  });
});
