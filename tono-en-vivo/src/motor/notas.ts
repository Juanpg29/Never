import { CC_PEDAL, CC_REINICIO, CC_SIN_NOTAS, CC_SIN_SONIDO, type EventoMidi } from './midi';

export interface AjustesEntrada {
  /** Semitonos que se suman a lo que envía el teclado. Es el ÚNICO lugar donde se aplica. */
  transposicion: number;
  /** Canales 1–16 que se escuchan; null = todos. */
  canales: number[] | null;
  /** Teclas (número MIDI recibido) que se analizan. */
  desde: number;
  hasta: number;
}

export const AJUSTES_ENTRADA: AjustesEntrada = { transposicion: 0, canales: null, desde: 0, hasta: 127 };

export interface NotaSonando {
  /** Altura real, con la transposición ya aplicada. */
  nota: number;
  /** true si el dedo sigue en la tecla; false si solo la sostiene el pedal. */
  pulsada: boolean;
  ataque: number;
}

interface Tecla extends NotaSonando {
  via: string;
}

export type CambioNotas = { tipo: 'ataque'; nota: number } | { tipo: 'suelta' } | { tipo: 'pedal'; pisado: boolean } | null;

/** Lleva la cuenta de teclas pulsadas y sostenidas por entrada, canal y número de nota. */
export class RegistroNotas {
  private teclas = new Map<string, Tecla>();
  private pedales = new Set<string>();

  constructor(private ajustes: AjustesEntrada = AJUSTES_ENTRADA) {}

  /** Cambiar el filtro o la transposición invalida lo que estaba sonando. */
  configurar(ajustes: AjustesEntrada): void {
    this.ajustes = ajustes;
    this.limpiar();
  }

  limpiar(): void {
    this.teclas.clear();
    this.pedales.clear();
  }

  limpiarEntrada(entrada: string): void {
    for (const k of this.teclas.keys()) if (k.startsWith(`${entrada}|`)) this.teclas.delete(k);
    for (const k of this.pedales) if (k.startsWith(`${entrada}|`)) this.pedales.delete(k);
  }

  get pedalPisado(): boolean {
    return this.pedales.size > 0;
  }

  procesar(ev: EventoMidi, t: number): CambioNotas {
    const via = `${ev.entrada}|${ev.canal}`;
    if (ev.tipo === 'nota_on') {
      const { canales, desde, hasta, transposicion } = this.ajustes;
      if (canales && !canales.includes(ev.canal)) return null;
      if (ev.nota < desde || ev.nota > hasta) return null;
      const nota = ev.nota + transposicion;
      this.teclas.set(`${via}|${ev.nota}`, { nota, pulsada: true, ataque: t, via });
      return { tipo: 'ataque', nota };
    }
    if (ev.tipo === 'nota_off') {
      const clave = `${via}|${ev.nota}`;
      const tecla = this.teclas.get(clave);
      if (!tecla?.pulsada) return null;
      if (this.pedales.has(via)) tecla.pulsada = false;
      else this.teclas.delete(clave);
      return { tipo: 'suelta' };
    }
    switch (ev.control) {
      case CC_PEDAL: {
        const pisado = ev.valor >= 64;
        if (pisado === this.pedales.has(via)) return null;
        if (pisado) this.pedales.add(via);
        else this.soltarPedal(via);
        return { tipo: 'pedal', pisado };
      }
      case CC_SIN_SONIDO:
        for (const [k, tecla] of this.teclas) if (tecla.via === via) this.teclas.delete(k);
        return { tipo: 'suelta' };
      case CC_SIN_NOTAS:
        // Suelta las teclas, pero respeta el pedal, como indica la norma MIDI.
        for (const [k, tecla] of this.teclas) {
          if (tecla.via !== via) continue;
          if (this.pedales.has(via)) tecla.pulsada = false;
          else this.teclas.delete(k);
        }
        return { tipo: 'suelta' };
      case CC_REINICIO:
        if (!this.pedales.has(via)) return null;
        this.soltarPedal(via);
        return { tipo: 'pedal', pisado: false };
      default:
        return null;
    }
  }

  private soltarPedal(via: string): void {
    this.pedales.delete(via);
    for (const [k, tecla] of this.teclas) if (tecla.via === via && !tecla.pulsada) this.teclas.delete(k);
  }

  /** De grave a aguda; las capas que duplican la misma altura en otro canal cuentan una vez. */
  sonando(): NotaSonando[] {
    const porAltura = new Map<number, NotaSonando>();
    for (const { nota, pulsada, ataque } of this.teclas.values()) {
      const previa = porAltura.get(nota);
      if (previa) {
        previa.pulsada ||= pulsada;
        previa.ataque = Math.max(previa.ataque, ataque);
      } else porAltura.set(nota, { nota, pulsada, ataque });
    }
    return [...porAltura.values()].sort((a, b) => a.nota - b.nota);
  }
}

/** Clase de altura 0–11 (Do = 0). */
export const pc = (nota: number): number => ((nota % 12) + 12) % 12;
export const clases = (notas: Iterable<number>): Set<number> => new Set([...notas].map(pc));
