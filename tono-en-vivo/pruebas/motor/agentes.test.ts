import { describe, expect, it } from 'vitest';
import type { Tonalidad } from '../../src/compartido/musica';
import type { Partitura } from '../../src/compartido/partitura';
import { NOTAS_DE, type Calidad } from '../../src/compartido/musica';
import { AGENTES, consultar, type Material } from '../../src/cliente/agentes';
import { PC } from './teclado';

const leer = (s: string) => { const m = /^([A-G]#?)([^/]*)(?:\/([A-G]#?))?$/.exec(s)!; const raiz = PC.indexOf(m[1]!); const calidad = (m[2] || 'M') as Calidad; if (!NOTAS_DE[calidad]) throw new Error(s); return { raiz, calidad, bajo: m[3] ? PC.indexOf(m[3]) : raiz }; };
const DO: Tonalidad = { tonica: 0, modo: 'mayor' };
const cancion = (prog: string, tonalidad = DO, extra: Partial<Material> = {}): Material =>
  ({ id: 'a', titulo: 'Prueba', tonalidad, pasos: prog.split(' ').map((x) => ({ acorde: leer(x), parte: null, clave: tonalidad })), partitura: null, canciones: [], ...extra });
const de = (m: Material, id: string) => { const i = consultar(m, 'ambas')!.find((x) => x.id === id)!; return [i.titular, ...i.puntos].join('\n'); };
const partitura = (p: Partial<Partitura> = {}): Partitura => ({
  id: 'p', titulo: 'P', bpm: 80, compas: '4/4', tonalidad: DO, compases: 2,
  derecha: [[0, 16, [64, 67, 72]], [16, 16, [65, 69, 77]]], izquierda: [[0, 16, [48]], [16, 16, [41]]],
  acordes: [{ en: 0, acorde: leer('C') }, { en: 16, acorde: leer('F') }], ...p,
});

describe('los doce agentes', () => {
  it('son doce y todos opinan', () => {
    expect(AGENTES).toHaveLength(12);
    const r = consultar(cancion('C Am F G7 C'), 'ambas')!;
    expect(new Set(r.map((i) => i.id)).size).toBe(12);
    for (const i of r) { expect(i.titular, i.id).toBeTruthy(); expect(i.puntos.length, i.id).toBeGreaterThan(0); }
  });
  it('sin acordes no inventan', () => expect(consultar({ ...cancion('C'), pasos: [] }, 'ambas')).toBeNull());

  it('se actualizan cuando cambia la canción', () => {
    expect(de(cancion('C F G7 C'), 'armonia')).toContain('propios del tono');
    expect(de(cancion('C F G7 C F#'), 'armonia')).toContain('compruebe');
  });
  it('Armonía explica los acordes ajenos', () => {
    const t = de(cancion('C A7 Dm G7 C F Fm C C#dim7 Dm'), 'armonia');
    expect(t).toContain('A7: dominante que empuja hacia Dm');
    expect(t).toContain('Fm: prestado de Do menor');
    expect(t).toContain('C♯dim7: disminuido de paso hacia Dm');
  });
  it('Tonalidad sube o baja la melodía al rango de la voz', () => {
    expect(de(cancion('C'), 'tonalidad')).toContain('Grabe una partitura');
    // Do5 a Fa5: hay que bajar tres semitonos, a La mayor.
    expect(de(cancion('C', DO, { partitura: partitura() }), 'tonalidad')).toContain('Pruebe en La mayor · A: 3 semitonos más abajo');
  });
  it('Partitura señala compases concretos', () => {
    expect(de(cancion('C', DO, { partitura: partitura() }), 'partitura')).toContain('No veo nada raro');
    const t = de(cancion('C', DO, { partitura: partitura({ compases: 3, derecha: [[16, 1, [60]], [17, 1, [62]], [18, 1, [64]]], izquierda: [[0, 16, [36, 60]]] }) }), 'partitura');
    expect(t).toContain('Compás 2: muchas semicorcheas');
    expect(t).toContain('Compás 1: una mano');
    expect(t).toContain('Compás 3: sin notas');
  });
  it('Guitarra elige la cejilla con más posiciones al aire', () => {
    expect(de(cancion('G Em C D'), 'guitarra')).toContain('Sin cejilla');
    expect(de(cancion('G# Fm C# D#', { tonica: 8, modo: 'mayor' }), 'guitarra')).toMatch(/Cejilla en el traste 1\nPosiciones: G, Em, C, D/);
  });
  it('Bajo entra por la sensible del acorde que viene', () => {
    expect(de(cancion('C A7 Dm G7 C'), 'bajo')).toContain('De A7 a Dm: A, y C♯ justo antes de D');
  });
  it('Vientos escribe para cada instrumento', () => {
    const t = de(cancion('C F G7 C'), 'vientos');
    expect(t).toMatch(/Trompeta \(como lo lee\): /);
    // Todas las notas del saxo alto, ya transportadas, pertenecen a La mayor.
    const notas = /Saxo alto \(como lo lee\): (.*)/.exec(t)![1]!.split(' – ');
    expect(notas).toHaveLength(4);
    for (const n of notas) expect(['A', 'B', 'C♯', 'D', 'E', 'F♯', 'G♯']).toContain(n);
  });
  it('Voces: tres notas del acorde y saltos pequeños', () => {
    const t = de(cancion('C Am F G'), 'voces');
    const filas = ['alta', 'media', 'baja'].map((v) => new RegExp(`Voz ${v}: (.*)`).exec(t)![1]!.split(' – '));
    ['C E G', 'A C E', 'F A C', 'G B D'].forEach((a, i) => expect(filas.map((f) => f[i]).sort()).toEqual(a.split(' ').sort()));
  });
  it('Repertorio pone primero el tono más cercano', () => {
    const c = (id: string, tonica: number) => ({ id, titulo: id, tonalidad: { tonica, modo: 'mayor' as const }, pasos: [] });
    const t = de(cancion('C F G', DO, { canciones: [c('Fa sostenido', 6), c('Sol', 7), c('Re', 2)] }), 'repertorio').split('\n').slice(1).map((l) => l.split(',')[0]);
    expect(t).toEqual(['Sol', 'Re', 'Fa sostenido']);
  });
  it('en cualquier tono y con cualquier acorde, sin errores', () => {
    for (let t = 0; t < 12; t++) for (const modo of ['mayor', 'menor'] as const) {
      const prog = Object.keys(NOTAS_DE).map((q, i) => ({ acorde: { raiz: (t + i * 5) % 12, calidad: q as Calidad, bajo: (t + i * 5 + (i % 3) * 4) % 12 }, parte: i % 2 ? 'coro' as const : 'verso' as const, clave: null }));
      for (const n of ['ambas', 'latina', 'numeros'] as const) {
        const r = consultar({ ...cancion('C'), tonalidad: { tonica: t, modo }, pasos: prog }, n)!;
        expect(JSON.stringify(r)).not.toMatch(/undefined|NaN|null/);
      }
    }
  });
});
