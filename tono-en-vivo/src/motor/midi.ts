/** Traduce bytes MIDI a los únicos eventos que le importan al motor. */
export type EventoMidi =
  | { tipo: 'nota_on'; entrada: string; canal: number; nota: number; velocidad: number }
  | { tipo: 'nota_off'; entrada: string; canal: number; nota: number }
  | { tipo: 'control'; entrada: string; canal: number; control: number; valor: number };

export const CC_PEDAL = 64;
export const CC_SIN_SONIDO = 120;
export const CC_REINICIO = 121;
export const CC_SIN_NOTAS = 123;

/** Canales 1–16. Devuelve null para reloj, active sensing, SysEx y lo demás que se ignora. */
export function leerMidi(datos: ArrayLike<number>, entrada: string): EventoMidi | null {
  const estado = datos[0];
  if (estado === undefined || estado < 0x80 || estado >= 0xf0 || datos.length < 3) return null;
  const canal = (estado & 0x0f) + 1;
  const a = datos[1]! & 0x7f;
  const b = datos[2]! & 0x7f;
  switch (estado & 0xf0) {
    case 0x90:
      // Muchos teclados sueltan la tecla con Note On de velocidad cero.
      return b === 0
        ? { tipo: 'nota_off', entrada, canal, nota: a }
        : { tipo: 'nota_on', entrada, canal, nota: a, velocidad: b };
    case 0x80:
      return { tipo: 'nota_off', entrada, canal, nota: a };
    case 0xb0:
      return { tipo: 'control', entrada, canal, control: a, valor: b };
    default:
      return null;
  }
}
