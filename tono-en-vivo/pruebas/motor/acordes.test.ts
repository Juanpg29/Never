import { describe, expect, it } from 'vitest';
import type { Calidad } from '../../src/compartido/musica';
import { NOTAS_DE } from '../../src/compartido/musica';
import { leerAcorde } from '../../src/motor/acordes';
import { cifra, PC, Teclado } from './teclado';

const leer = (...n: number[]) => {
  const l = leerAcorde(n);
  return l ? cifra(l.mejor) : null;
};

describe('lectura de acordes', () => {
  it('casos del encargo', () => {
    expect(leer(60, 64, 67)).toBe('C');
    expect(leer(52, 55, 60)).toBe('C/E');
    expect(leer(57, 60, 64, 67)).toBe('Am7');
    expect(leer(60)).toBeNull();
  });

  const basicas: Calidad[] = ['M', 'm', 'dim', '7', 'maj7', 'm7', 'm7b5'];
  for (const calidad of basicas) {
    it(`${calidad}: 12 raíces, todas las inversiones y tres octavas`, () => {
      for (let raiz = 0; raiz < 12; raiz++) {
        for (let inv = 0; inv < NOTAS_DE[calidad].length; inv++) {
          // La tercera inversión de una séptima admite también la lectura «tríada sobre bajo» (C/B♭).
          for (const octava of [36, 48, 60]) {
            const n = NOTAS_DE[calidad].map((i, j) => octava + raiz + i + (j < inv ? 12 : 0));
            const r = leerAcorde(n)!;
            const bajo = (raiz + NOTAS_DE[calidad][inv]!) % 12;
            expect(r.mejor.bajo).toBe(bajo);
            const etiqueta = `${PC[raiz]}${calidad} inv ${inv}`;
            if (inv === 0) expect(cifra(r.mejor), etiqueta).toBe(`${PC[raiz]}${calidad === 'M' ? '' : calidad}`);
            expect(r.candidatos.some((c) => c.raiz === raiz && c.calidad === calidad), etiqueta).toBe(true);
            if (['M', 'm', 'dim'].includes(calidad)) expect(r.mejor, etiqueta).toMatchObject({ raiz, calidad });
          }
        }
      }
    });
  }

  it('todas las calidades en posición fundamental, 12 raíces', () => {
    const fallos: string[] = [];
    for (const calidad of Object.keys(NOTAS_DE) as Calidad[]) {
      for (let raiz = 0; raiz < 12; raiz++) {
        const r = leer(...NOTAS_DE[calidad].map((i) => 48 + raiz + i));
        const esperado = `${PC[raiz]}${calidad === 'M' ? '' : calidad}`;
        if (r !== esperado) fallos.push(`${esperado} → ${r}`);
      }
    }
    expect(fallos).toEqual([]);
  });

  it('octavas duplicadas no cambian el nombre', () => {
    expect(leer(36, 48, 60, 64, 67, 72, 76)).toBe('C');
    expect(leer(40, 52, 60, 64, 67, 72)).toBe('C/E');
  });

  it('tríada sobre bajo ajeno, como la escriben las bandas', () => {
    expect(leer(43, 60, 65, 69)).toBe('F/G');
    expect(leer(38, 60, 64, 67)).toBe('C/D');
    expect(leer(46, 60, 64, 67)).toBe('C/A#');
    expect(leer(42, 57, 62, 66)).toBe('D/F#');
  });

  it('séptimas sin quinta', () => {
    expect(leer(48, 64, 70)).toBe('C7');
    expect(leer(48, 64, 71)).toBe('Cmaj7');
    expect(leer(48, 63, 70)).toBe('Cm7');
  });

  it('no fuerza etiquetas en un racimo', () => {
    expect(leer(60, 61, 62)).toBeNull();
    expect(leer(60, 61, 62, 63, 64)).toBeNull();
  });
});

describe('del teclado al acorde', () => {
  it('MIDI 60 solo es una referencia, sin modo ni tonalidad', () => {
    const k = new Teclado().baja(60).espera(80);
    expect(k.e).toMatchObject({ nota: 60, acorde: null, tonalidad: null });
    k.espera(3000);
    expect(k.e.tonalidad).toBeNull();
  });

  it('separa fundamental y bajo en C/E', () => {
    const k = new Teclado().baja(52, 55, 60).espera(80);
    expect(k.e.acorde).toMatchObject({ raiz: 0, bajo: 4, calidad: 'M', vigente: true });
  });

  it('un acorde algo rodado da un solo resultado', () => {
    const k = new Teclado().baja(48).espera(25).baja(52).espera(25).baja(55).espera(25).baja(60).espera(100);
    expect(k.mostrados).toEqual(['C']);
    expect(k.estados.every((e) => e.nota === null)).toBe(true);
  });

  it('un acorde claro se confirma al cerrar la ventana', () => {
    for (const ventana of [40, 60, 80]) {
      const k = new Teclado({ ventana }).baja(48, 52, 55).espera(ventana - 1);
      expect(k.acorde).toBe('—');
      expect(k.espera(1).acorde).toBe('C');
    }
  });

  it('cambio ligado: los dedos se solapan y no aparece un híbrido', () => {
    const k = new Teclado().baja(48, 52, 55).espera(800).baja(53, 57, 60).espera(90).sube(48, 52, 55).espera(300);
    expect(k.mostrados).toEqual(['C', 'F']);
  });

  it('cambio rápido de armonía cada 150 ms', () => {
    const k = new Teclado();
    for (const c of [[48, 52, 55], [53, 57, 60], [55, 59, 62], [48, 52, 55]]) k.baja(...c).espera(130).sube(...c).espera(20);
    expect(k.mostrados).toEqual(['C', 'F', 'G', 'C']);
  });

  it('pedal pisado: el resto del acorde anterior no contamina el nuevo', () => {
    const k = new Teclado().pedal(true).bloque([48, 52, 55], 600).bloque([53, 57, 60], 600);
    expect(k.mostrados).toEqual(['C', 'F']);
    k.pedal(false).espera(1300);
    expect(k.e.acorde).toMatchObject({ raiz: 5, vigente: false });
  });

  it('el pedal sostiene el acorde y al soltarlo pasa a «Anterior» sin borrarse', () => {
    const k = new Teclado().pedal(true).bloque([48, 52, 55], 300).espera(4000);
    expect(k.e.acorde?.vigente).toBe(true);
    k.pedal(false).espera(1300);
    expect(k.e.acorde).toMatchObject({ raiz: 0, vigente: false });
  });

  it('bajo con pedal y acorde arriba (vals): conserva el bajo', () => {
    const k = new Teclado().pedal(true).bloque([36], 400).bloque([64, 67, 72], 400).bloque([64, 67, 72], 400);
    expect(k.mostrados).toEqual(['C']);
    k.pedal(false).pedal(true).bloque([43], 400).bloque([59, 62, 67], 400);
    expect(k.mostrados).toEqual(['C', 'G']);
  });

  it('bajo alternado sin pedal no crea inversiones falsas', () => {
    const k = new Teclado();
    for (let i = 0; i < 4; i++) k.bloque([36], 300).bloque([64, 67, 72], 300).bloque([43], 300).bloque([64, 67, 72], 300);
    expect(k.mostrados).toEqual(['C']);
  });

  it('nota de paso y soltar un dedo no crean acordes', () => {
    const k = new Teclado().baja(48, 52, 55).espera(700).baja(57).espera(200).sube(57).espera(500);
    expect(k.mostrados).toEqual(['C']);
    k.sube(48).espera(900);
    expect(k.mostrados).toEqual(['C']);
    expect(k.e.acorde?.vigente).toBe(true);
  });

  it('una extensión sostenida sí se reconoce', () => {
    const k = new Teclado().baja(48, 52, 55).espera(700).baja(58).espera(600);
    expect(k.mostrados).toEqual(['C', 'C7']);
  });

  it('melodía de mano derecha sobre un acorde sostenido', () => {
    const k = new Teclado().baja(48, 52, 55).espera(300);
    for (const n of [76, 77, 79, 81, 79, 77, 74, 72]) k.bloque([n], 450);
    expect(k.mostrados).toEqual(['C']);
  });

  it('arpegio con pedal: un solo acorde', () => {
    const k = new Teclado();
    for (const c of [[48, 55, 60, 64, 67, 64, 60, 55], [53, 60, 65, 69, 72, 69, 65, 60], [55, 62, 67, 71, 74, 71, 67, 62]]) {
      k.pedal(true);
      for (const n of c) k.bloque([n], 200);
      k.pedal(false);
    }
    expect(k.mostrados).toEqual(['C', 'F', 'G']);
  });

  it('bajo de Alberti sin pedal', () => {
    const k = new Teclado();
    for (const n of [48, 55, 52, 55, 48, 55, 52, 55]) k.bloque([n], 200);
    expect(k.mostrados).toEqual(['C']);
  });

  it('escala suelta no inventa acordes', () => {
    const k = new Teclado();
    for (const n of [60, 62, 64, 65, 67, 69, 71, 72]) k.bloque([n], 220);
    expect(k.mostrados).toEqual([]);
  });

  it('notas repetidas: el mismo acorde no se anuncia de nuevo', () => {
    const k = new Teclado();
    for (let i = 0; i < 8; i++) k.bloque([48, 52, 55], 250);
    expect(k.mostrados).toEqual(['C']);
    expect(k.e.historial).toEqual([]);
  });

  it('capas duplicadas en dos canales cuentan una vez y ambas se limpian', () => {
    const k = new Teclado();
    const capa = (c: number, on: boolean) => {
      k.canal = c;
      if (on) k.baja(48, 52, 55);
      else k.sube(48, 52, 55);
    };
    capa(0, true);
    capa(1, true);
    k.espera(100);
    expect(k.acorde).toBe('C');
    expect(k.motor.monitor().sonando).toHaveLength(3);
    capa(0, false);
    expect(k.motor.monitor().sonando).toHaveLength(3);
    capa(1, false);
    expect(k.motor.monitor().sonando).toHaveLength(0);
  });

  it('Note On con velocidad cero suelta la tecla', () => {
    const k = new Teclado().baja(60);
    k.enviar(0x90, 60, 0);
    expect(k.motor.monitor().sonando).toHaveLength(0);
  });

  it('CC120 corta todo; CC123 respeta el pedal', () => {
    const k = new Teclado().pedal(true).baja(48, 52, 55);
    k.enviar(0xb0, 123, 0);
    expect(k.motor.monitor().sonando.map((n) => n.pulsada)).toEqual([false, false, false]);
    k.enviar(0xb0, 120, 0);
    expect(k.motor.monitor().sonando).toHaveLength(0);
  });

  it('desconexión USB: limpia notas atascadas y atenúa el acorde', () => {
    const k = new Teclado().baja(48, 52, 55).espera(200);
    k.motor.teclado(false);
    expect(k.e).toMatchObject({ teclado: 'desconectado', acorde: { raiz: 0, vigente: false } });
    expect(k.motor.monitor().sonando).toHaveLength(0);
    k.motor.teclado(true);
    k.baja(53, 57, 60).espera(100);
    expect(k.acorde).toBe('F');
  });

  it('filtra canales (batería) y rango de teclas', () => {
    const k = new Teclado({ canales: [1], hasta: 71 });
    k.canal = 9;
    k.baja(36, 38, 42).espera(300);
    k.canal = 0;
    k.baja(48, 52, 55, 74).espera(100);
    expect(k.mostrados).toEqual(['C']);
    expect(k.motor.monitor().sonando).toHaveLength(3);
  });

  it('la transposición del teclado se aplica una sola vez', () => {
    const k = new Teclado({ transposicion: 2 }).baja(48, 52, 55).espera(100);
    expect(k.acorde).toBe('D');
    expect(k.motor.monitor().sonando.map((n) => n.nota)).toEqual([50, 54, 57]);
    k.motor.configurar({ transposicion: 2 });
    k.baja(48, 52, 55).espera(100);
    expect(k.acorde).toBe('D');
  });

  it('un racimo sostenido se marca incierto, con el anterior atenuado', () => {
    const k = new Teclado().bloque([48, 52, 55], 500).baja(60, 61, 62).espera(500);
    expect(k.e).toMatchObject({ incierto: true, acorde: { raiz: 0, vigente: false } });
    k.sube(60, 61, 62).bloque([53, 57, 60], 300);
    expect(k.e.incierto).toBe(false);
  });

  it('historial de tres, del más nuevo al más viejo', () => {
    const k = new Teclado();
    for (const c of [[48, 52, 55], [53, 57, 60], [55, 59, 62], [57, 60, 64], [48, 52, 55]]) k.bloque(c, 400);
    expect(k.e.historial.map((a) => a.raiz)).toEqual([9, 7, 5]);
  });
});
