import type { EstadoMusical } from '../../src/compartido/estado';
import type { Calidad } from '../../src/compartido/musica';
import { NOTAS_DE } from '../../src/compartido/musica';
import { leerMidi } from '../../src/motor/midi';
import { Motor, type AjustesMotor } from '../../src/motor/motor';
import { RelojManual } from '../../src/motor/reloj';

/** Teclado simulado: manda bytes MIDI de verdad al motor, con reloj determinista. */
export class Teclado {
  readonly reloj = new RelojManual();
  readonly estados: EstadoMusical[] = [];
  readonly motor: Motor;
  canal = 0;

  constructor(ajustes: Partial<AjustesMotor> = {}) {
    this.motor = new Motor(this.reloj, ajustes, (e) => this.estados.push(e));
    this.motor.teclado(true);
  }
  enviar(...bytes: number[]) {
    const ev = leerMidi(bytes, 'usb-1');
    if (ev) this.motor.midi(ev);
    return this;
  }
  baja(...notas: number[]) {
    for (const n of notas) this.enviar(0x90 | this.canal, n, 90);
    return this;
  }
  sube(...notas: number[]) {
    for (const n of notas) this.enviar(0x80 | this.canal, n, 0);
    return this;
  }
  pedal(pisado: boolean) {
    return this.enviar(0xb0 | this.canal, 64, pisado ? 127 : 0);
  }
  espera(ms: number) {
    this.reloj.avanzar(ms);
    return this;
  }
  /** Toca un bloque, lo sostiene y lo suelta. */
  bloque(notas: number[], ms = 1000) {
    return this.baja(...notas).espera(ms - 40).sube(...notas).espera(40);
  }
  get e(): EstadoMusical {
    return this.motor.actual;
  }
  get acorde(): string {
    const a = this.e.acorde;
    return a ? cifra(a) : '—';
  }
  /** Todos los acordes que llegaron a mostrarse, en orden, sin repetir seguidos. */
  get mostrados(): string[] {
    const s: string[] = [];
    for (const e of this.estados) if (e.acorde?.vigente && s[s.length - 1] !== cifra(e.acorde)) s.push(cifra(e.acorde));
    return s;
  }
  get clave(): string {
    const k = this.e.tonalidad;
    return k ? `${PC[k.tonica]} ${k.modo ?? '?'}` : '—';
  }
}
export const PC = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const cifra = (a: { raiz: number; calidad: Calidad; bajo: number }) =>
  `${PC[a.raiz]}${a.calidad === 'M' ? '' : a.calidad}${a.bajo === a.raiz ? '' : `/${PC[a.bajo]}`}`;

/** «Am7», «G/B» → notas: bajo en la octava 2 y acorde cerca de Do central. */
export function voces(nombre: string, traspuesto = 0): number[] {
  const m = /^([A-G]#?)([^/]*)(?:\/([A-G]#?))?$/.exec(nombre)!;
  const raiz = PC.indexOf(m[1]!);
  const calidad = (m[2] || 'M') as Calidad;
  const bajo = m[3] ? PC.indexOf(m[3]) : raiz;
  const arriba = NOTAS_DE[calidad].map((i) => 55 + ((raiz + i - 55 + 120) % 12));
  return [...new Set([36 + bajo, ...arriba])].map((n) => n + traspuesto);
}
