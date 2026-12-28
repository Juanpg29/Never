import type { Reloj } from '../motor/reloj';

/** Cada pulso se prepara con esta ventaja: el sonido sale exacto y el celular recibe el compás a tiempo. */
const VENTAJA_MS = 150;

export interface Marcha {
  bpm: number;
  porCompas: number;
  /** Pulsos de entrada antes del primer compás. */
  entrada: number;
  desde: number;
  sonido: boolean;
  /** Pulso real (0 = primer tiempo de la obra); durante la entrada es negativo. */
  alPulso: (pulso: number) => void;
  /** Notas que suenan dentro de este pulso: altura, inicio y duración en fracción de pulso. */
  notas?: (pulso: number) => { nota: number; en: number; dura: number }[];
}

export class Metronomo {
  private audio: AudioContext | null = null;
  private parado: (() => void) | null = null;
  private pulso = 0;
  sonido = true;

  constructor(private readonly reloj: Reloj) {}

  get andando(): boolean {
    return !!this.parado;
  }

  /** Devuelve el instante (reloj.ahora) en que se OYE el primer tiempo de la obra. */
  iniciar(m: Marcha): number {
    this.parar();
    this.sonido = m.sonido;
    this.audio ??= new AudioContext();
    const audio = this.audio;
    void audio.resume();
    const ms = 60_000 / m.bpm;
    const inicio = this.reloj.ahora() + VENTAJA_MS + 120;
    this.pulso = m.desde - m.entrada;
    let k = 0;
    let vivo = true;
    let cancelar = () => {};
    const paso = () => {
      if (!vivo) return;
      const p = this.pulso++;
      const falta = inicio + k++ * ms - this.reloj.ahora();
      const en = audio.currentTime + Math.max(0, falta) / 1000;
      const entrada = k <= m.entrada;
      if (this.sonido || entrada) this.clic(en, (((p % m.porCompas) + m.porCompas) % m.porCompas) === 0);
      if (!entrada) for (const n of m.notas?.(p) ?? []) this.nota(n.nota, en + (n.en * ms) / 1000, (n.dura * ms) / 1000);
      m.alPulso(entrada ? k - 1 - m.entrada : p);
      if (vivo) cancelar = this.reloj.en(Math.max(0, inicio + k * ms - VENTAJA_MS - this.reloj.ahora()), paso);
    };
    this.parado = () => {
      vivo = false;
      cancelar();
    };
    cancelar = this.reloj.en(120, paso);
    return inicio + m.entrada * ms + (audio.outputLatency || 0) * 1000;
  }
  irA(pulso: number): void {
    this.pulso = pulso;
  }
  parar(): void {
    this.parado?.();
    this.parado = null;
  }

  private clic(t: number, fuerte: boolean): void {
    this.tono('square', fuerte ? 1760 : 1175, t, 0.035, fuerte ? 0.16 : 0.09);
  }
  private nota(nota: number, t: number, dura: number): void {
    this.tono('triangle', 440 * 2 ** ((nota - 69) / 12), t, Math.max(0.12, dura), 0.13);
  }
  private tono(tipo: OscillatorType, hz: number, t: number, dura: number, volumen: number): void {
    const a = this.audio!;
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = tipo;
    o.frequency.value = hz;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(volumen, t + 0.004);
    g.gain.exponentialRampToValueAtTime(volumen * 0.35, t + dura);
    g.gain.linearRampToValueAtTime(0, t + dura + 0.04);
    o.connect(g).connect(a.destination);
    o.start(t);
    o.stop(t + dura + 0.05);
  }
}
