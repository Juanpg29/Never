import type { Acorde, Tonalidad } from './musica';

/** Las que nombran una parte se quedan a la vista; las demás son órdenes de un momento. */
export const PARTES = ['intro', 'verso', 'coro', 'puente', 'final'] as const;
export const ORDENES = ['otra', 'suave', 'fuerte', 'solo'] as const;
export const SENALES = [...PARTES, ...ORDENES] as const;
export type Parte = (typeof PARTES)[number];
export type Senal = (typeof SENALES)[number];

import type { Atril } from './partitura';

export type Confianza = 'alta' | 'media' | 'baja';

/** Lo que ve toda la banda. Solo datos musicales: los nombres se componen en cada pantalla. */
export interface EstadoMusical {
  fuente: 'usb' | 'prueba';
  /** Teclado del líder. «sin_conectar» = nunca lo conectó; «desconectado» = se soltó el cable. */
  teclado: 'sin_conectar' | 'conectado' | 'desconectado';
  /** Última nota aislada, con altura real. Es una referencia, no una tonalidad. */
  nota: number | null;
  acorde: (Acorde & { vigente: boolean; confianza: Confianza }) | null;
  /** Suenan notas que no forman un acorde claro. */
  incierto: boolean;
  tonalidad: (Tonalidad & { estado: 'probable' | 'estable' | 'fijada' }) | null;
  /** El líder activó «Dar el tono» y falta que toque la referencia. */
  dandoTono: boolean;
  pausado: boolean;
  aviso: { n: number; tipo: 'modulacion' | 'lider'; desde: Tonalidad | null; hacia: Tonalidad } | null;
  /** Nombre de la canción, si el líder la eligió del repertorio. */
  titulo: string | null;
  parte: Parte | null;
  senal: { n: number; id: Senal } | null;
  /** La banda está leyendo una partitura. */
  atril: Atril | null;
  /** Hasta tres acordes confirmados anteriores, del más nuevo al más viejo. */
  historial: Acorde[];
}

export const estadoVacio = (fuente: EstadoMusical['fuente'] = 'usb', teclado: EstadoMusical['teclado'] = 'sin_conectar'): EstadoMusical => ({
  fuente, teclado, nota: null, acorde: null, incierto: false, tonalidad: null, dandoTono: false, pausado: false, aviso: null, titulo: null, parte: null, senal: null, atril: null, historial: [],
});
