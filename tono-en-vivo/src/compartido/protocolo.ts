import { z } from 'zod';
import { PARTES, SENALES, type EstadoMusical } from './estado';
import { INSTRUMENTOS, type Instrumento } from './instrumentos';
import { CALIDADES } from './musica';
import { MAX_COMPASES, NOMBRES_COMPAS, type Partitura } from './partitura';

export const VERSION = 1;
export const SUBPROTOCOLO = 'tono-en-vivo.v1';
/** Cadencia de presencia del líder y cuánto silencio se tolera antes de darlo por caído. */
export const LATIDO_MS = 4000;
export const LIDER_AUSENTE_MS = 10_000;
export const MAX_BYTES = 4096;

export const CIERRE = {
  NO_AUTORIZADO: 4401,
  SALA_CERRADA: 4404,
  RELEVADO: 4409,
  ACCESO_RENOVADO: 4410,
  SALA_LLENA: 4413,
  ABUSO: 4429,
} as const;

const clase = z.int().min(0).max(11);
const acorde = z.strictObject({ raiz: clase, calidad: z.enum(CALIDADES), bajo: clase });
const tonalidad = z.strictObject({ tonica: clase, modo: z.enum(['mayor', 'menor']).nullable() });

export const EsquemaEstado = z.strictObject({
  fuente: z.enum(['usb', 'prueba']),
  teclado: z.enum(['sin_conectar', 'conectado', 'desconectado']),
  nota: z.int().min(-24).max(151).nullable(),
  acorde: acorde.extend({ vigente: z.boolean(), confianza: z.enum(['alta', 'media', 'baja']) }).nullable(),
  incierto: z.boolean(),
  tonalidad: tonalidad.extend({ estado: z.enum(['probable', 'estable', 'fijada']) }).nullable(),
  dandoTono: z.boolean(),
  pausado: z.boolean(),
  aviso: z.strictObject({ n: z.int().min(0), tipo: z.enum(['modulacion', 'lider']), desde: tonalidad.nullable(), hacia: tonalidad }).nullable(),
  // Con valor por defecto: una página del líder abierta antes de publicar esta versión sigue sirviendo.
  titulo: z.string().max(80).nullable().default(null),
  parte: z.enum(PARTES).nullable().default(null),
  senal: z.strictObject({ n: z.int().min(0), id: z.enum(SENALES) }).nullable().default(null),
  atril: z.strictObject({ id: z.string().min(1).max(40), compas: z.int().min(0).max(MAX_COMPASES).nullable(), cuenta: z.int().min(0).max(16).nullable() }).nullable().default(null),
  historial: z.array(acorde).max(3),
}) satisfies z.ZodType<EstadoMusical>;

const golpe = z.tuple([z.int().min(0).max(MAX_COMPASES * 16), z.int().min(1).max(MAX_COMPASES * 16), z.array(z.int().min(0).max(127)).min(1).max(20)]);
export const EsquemaPartitura = z.strictObject({
  id: z.string().min(1).max(40),
  titulo: z.string().max(80),
  bpm: z.int().min(30).max(240),
  compas: z.enum(NOMBRES_COMPAS),
  tonalidad,
  compases: z.int().min(1).max(MAX_COMPASES),
  derecha: z.array(golpe).max(MAX_COMPASES * 16),
  izquierda: z.array(golpe).max(MAX_COMPASES * 16),
  acordes: z.array(z.strictObject({ en: z.int().min(0).max(MAX_COMPASES * 16), acorde })).max(MAX_COMPASES * 8),
}) satisfies z.ZodType<Partitura>;

const v = z.literal(VERSION);
const cancion = z.int().min(1).max(1_000_000);

/** Lo único que un líder puede enviar. Un invitado solo pide la instantánea y dice qué toca. */
export const MensajeLider = z.discriminatedUnion('t', [
  /** `n` crece con cada envío de esta pestaña: descarta duplicados y atrasados. */
  z.strictObject({ v, t: z.literal('estado'), cancion, n: z.int().min(1), estado: EsquemaEstado }),
  /** Va aparte del estado: pesa más y cambia pocas veces. */
  z.strictObject({ v, t: z.literal('partitura'), partitura: EsquemaPartitura }),
  z.strictObject({ v, t: z.literal('latido') }),
  z.strictObject({ v, t: z.literal('tomar') }),
  z.strictObject({ v, t: z.literal('renovar'), expulsar: z.boolean() }),
  z.strictObject({ v, t: z.literal('cerrar') }),
  z.strictObject({ v, t: z.literal('sync') }),
]);
export type MensajeLider = z.infer<typeof MensajeLider>;
export const MensajeInvitado = z.discriminatedUnion('t', [
  z.strictObject({ v, t: z.literal('sync') }),
  z.strictObject({ v, t: z.literal('instrumento'), id: z.enum(INSTRUMENTOS) }),
]);
export type MensajeInvitado = z.infer<typeof MensajeInvitado>;

export interface Acceso {
  invitado: string;
  codigo: string;
  codigoVence: number;
}

/** Del servidor a las pantallas. `sec` la asigna el servidor y nunca retrocede en una sesión. */
export type MensajeServidor =
  | { v: 1; t: 'instantanea'; sesion: string; cancion: number; sec: number; estado: EstadoMusical | null; lider: boolean; musicos: number; rol: 'lider' | 'invitado'; vence: number }
  | { v: 1; t: 'estado'; sesion: string; cancion: number; sec: number; estado: EstadoMusical }
  | { v: 1; t: 'partitura'; partitura: Partitura }
  | { v: 1; t: 'presencia'; lider: boolean; musicos: number; instrumentos: Instrumento[] }
  /** Solo al líder: si esta pestaña manda y cómo invitar. */
  | { v: 1; t: 'control'; activo: boolean }
  | ({ v: 1; t: 'acceso' } & Acceso)
  /** Al renovar sin expulsar, los músicos conectados reciben su nueva credencial. */
  | { v: 1; t: 'credencial'; invitado: string }
  | { v: 1; t: 'error'; motivo: 'mensaje_invalido' | 'solo_lectura' | 'otra_pestana' };

/** Sin 0/O, 1/I/L ni vocales: fácil de dictar y no forma palabras. */
export const ALFABETO_CODIGO = '23456789BCDFGHJKMNPQRSTVWXYZ';
export const LARGO_CODIGO = 6;
export const limpiarCodigo = (s: string): string =>
  [...s.toUpperCase()].filter((c) => ALFABETO_CODIGO.includes(c)).join('').slice(0, LARGO_CODIGO);

export const SALA_ID = /^[A-Za-z0-9_-]{16}$/;
export const CREDENCIAL = /^[A-Za-z0-9_-]{32}$/;
export interface SalaCreada extends Acceso {
  sala: string;
  lider: string;
  vence: number;
}
