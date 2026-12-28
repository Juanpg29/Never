import PartySocket from 'partysocket';
import type { EstadoMusical } from '../compartido/estado';
import type { Instrumento } from '../compartido/instrumentos';
import type { Partitura } from '../compartido/partitura';
import { CIERRE, LATIDO_MS, SUBPROTOCOLO, VERSION, type Acceso, type MensajeInvitado, type MensajeLider, type MensajeServidor, type SalaCreada } from '../compartido/protocolo';
import type { Reloj } from '../motor/reloj';
import { marca, Observable } from './almacen';

export type FinDeSala = 'cerrada' | 'acceso' | 'renovado' | 'llena' | 'abuso';
const FINES: Record<number, FinDeSala> = {
  [CIERRE.SALA_CERRADA]: 'cerrada', [CIERRE.NO_AUTORIZADO]: 'acceso', [CIERRE.ACCESO_RENOVADO]: 'renovado', [CIERRE.SALA_LLENA]: 'llena', [CIERRE.ABUSO]: 'abuso',
};
export interface VistaRed {
  conexion: 'conectando' | 'viva' | 'reconectando' | 'terminada';
  fin: FinDeSala | null;
  estado: EstadoMusical | null;
  /** El último cambio llegó en vivo (no por una instantánea): solo entonces se anuncian avisos. */
  enVivo: boolean;
  lider: boolean;
  musicos: number;
  instrumentos: Instrumento[];
  partitura: Partitura | null;
  vence: number;
}

/** Sin noticias del servidor durante este tiempo, se le pregunta; si no contesta, se reconecta. */
const SILENCIO_MS = 10_000;
const RESPUESTA_MS = 3500;

abstract class Conexion<V extends VistaRed> extends Observable<V> {
  protected socket: PartySocket;
  /** Con ella el servidor sabe que una reconexión es la misma página y no otra pestaña. */
  private readonly pestana = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
  private ultimo = 0;
  private pregunta = 0;
  private sesion = '';
  private sec = -1;
  protected cancion = 1;
  private vigia: ReturnType<typeof setInterval>;

  constructor(inicial: V, sala: string, protected credencial: string) {
    super(inicial);
    this.socket = new PartySocket({
      host: location.host,
      party: 'sala',
      room: sala,
      query: { pestana: this.pestana },
      protocols: () => [SUBPROTOCOLO, this.credencial],
      // Lo que no se pudo enviar ya es pasado: nunca se encola ni se reproduce.
      maxEnqueuedMessages: 0,
      minReconnectionDelay: 400,
      maxReconnectionDelay: 4000,
      reconnectionDelayGrowFactor: 1.4,
      connectionTimeout: 6000,
      minUptime: 3000,
    });
    this.socket.addEventListener('open', () => {
      this.ultimo = Date.now();
      this.pregunta = 0;
    });
    this.socket.addEventListener('message', (e) => this.alLlegar(e.data as string));
    this.socket.addEventListener('close', (e) => {
      const fin = FINES[e.code];
      if (fin) this.terminar(fin);
      else this.caida();
    });
    this.vigia = setInterval(() => this.vigilar(), 1500);
    document.addEventListener('visibilitychange', this.alVolver);
    window.addEventListener('online', this.alVolver);
    window.addEventListener('offline', this.alCaer);
  }

  private alLlegar(texto: string): void {
    this.ultimo = Date.now();
    this.pregunta = 0;
    const m = JSON.parse(texto) as MensajeServidor;
    if (m.t === 'instantanea') {
      if (m.sesion === this.sesion && m.sec < this.sec) return;
      this.sesion = m.sesion;
      this.sec = m.sec;
      this.cancion = Math.max(this.cancion, m.cancion);
      this.poner({ conexion: 'viva', estado: m.estado, enVivo: false, lider: m.lider, musicos: m.musicos, vence: m.vence } as Partial<V>);
    } else if (m.t === 'estado') {
      // Duplicados y atrasados se descartan por la secuencia que asigna el servidor.
      if (m.sesion !== this.sesion || m.sec <= this.sec) return;
      this.sec = m.sec;
      marca('recibido', m.estado.acorde);
      this.poner({ conexion: 'viva', estado: m.estado, enVivo: true, lider: true } as Partial<V>);
    } else if (m.t === 'partitura') this.poner({ partitura: m.partitura } as Partial<V>);
    else if (m.t === 'presencia') {
      const instrumentos = m.instrumentos ?? [];
      if (this.valor.instrumentos.join() !== instrumentos.join() || this.valor.lider !== m.lider || this.valor.musicos !== m.musicos || this.valor.conexion !== 'viva') {
        this.poner({ conexion: 'viva', lider: m.lider, musicos: m.musicos, instrumentos } as Partial<V>);
      }
    }
    this.alMensaje(m);
  }
  protected alMensaje(_m: MensajeServidor): void {}

  /** Un celular bloqueado no necesita vigilar; el líder sí, aunque tenga otro programa delante. */
  protected trasFondo = false;
  protected vigilar(): void {
    if (this.valor.conexion === 'terminada' || (!this.trasFondo && document.visibilityState === 'hidden')) return;
    const ahora = Date.now();
    if (this.pregunta && ahora - this.pregunta > RESPUESTA_MS) {
      this.caida();
      this.pregunta = 0;
      this.socket.reconnect();
    } else if (!this.pregunta && this.socket.readyState === WebSocket.OPEN && ahora - this.ultimo > SILENCIO_MS) this.preguntar();
  }
  private preguntar(): void {
    this.pregunta = Date.now();
    this.enviar({ v: VERSION, t: 'sync' });
  }
  /** Al desbloquear el teléfono, un socket puede parecer abierto y estar muerto: se comprueba. */
  private alVolver = () => {
    if (document.visibilityState === 'hidden' || this.valor.conexion === 'terminada') return;
    if (this.socket.readyState === WebSocket.OPEN) this.preguntar();
    else this.socket.reconnect();
  };
  private alCaer = () => this.caida();
  private caida(): void {
    if (this.valor.conexion !== 'terminada') this.poner({ conexion: this.sesion ? 'reconectando' : 'conectando' } as Partial<V>);
  }
  protected terminar(fin: FinDeSala): void {
    this.poner({ conexion: 'terminada', fin } as Partial<V>);
    this.cerrar();
  }
  cerrar(): void {
    clearInterval(this.vigia);
    document.removeEventListener('visibilitychange', this.alVolver);
    window.removeEventListener('online', this.alVolver);
    window.removeEventListener('offline', this.alCaer);
    this.socket.close();
  }
  protected enviar(m: MensajeLider | MensajeInvitado): boolean {
    if (this.socket.readyState !== WebSocket.OPEN) return false;
    this.socket.send(JSON.stringify(m));
    return true;
  }
}

const VISTA: VistaRed = { conexion: 'conectando', fin: null, estado: null, enVivo: false, lider: false, musicos: 0, instrumentos: [], partitura: null, vence: 0 };

export class ConexionMusico extends Conexion<VistaRed> {
  constructor(sala: string, credencial: string, private alRenovar: (credencial: string) => void) {
    super({ ...VISTA }, sala, credencial);
  }
  protected override alMensaje(m: MensajeServidor): void {
    // En cada conexión, porque el servidor lo olvida al desconectarse.
    if (m.t === 'instantanea') this.avisarInstrumento();
    if (m.t !== 'credencial') return;
    this.credencial = m.invitado;
    this.alRenovar(m.invitado);
  }
  private instrumento: Instrumento | null = null;
  tocar(id: Instrumento): void {
    this.instrumento = id;
    this.avisarInstrumento();
  }
  private avisarInstrumento(): void {
    if (this.instrumento) this.enviar({ v: VERSION, t: 'instrumento', id: this.instrumento });
  }
}

export interface VistaLider extends VistaRed {
  /** false = otra pestaña o computadora está dirigiendo. */
  activo: boolean;
  acceso: Acceso | null;
}

export class ConexionLider extends Conexion<VistaLider> {
  private n = 0;
  private pendiente = false;
  private ultimoEnvio = 0;
  private pararLatido: () => void;

  constructor(
    sala: SalaCreada | { sala: string; lider: string },
    private reloj: Reloj,
    private estadoLocal: () => EstadoMusical,
    /** Primera instantánea tras abrir la página: recupera el contexto si aquí aún no hay nada. */
    private partituraLocal: () => Partitura | null,
    private recuperar: (e: EstadoMusical) => boolean,
  ) {
    super({ ...VISTA, activo: false, acceso: null }, sala.sala, sala.lider);
    this.trasFondo = true;
    this.pararLatido = this.latir();
  }

  protected override alMensaje(m: MensajeServidor): void {
    if (m.t === 'instantanea' && m.estado) this.recuperar(m.estado);
    else if (m.t === 'acceso') this.poner({ acceso: { invitado: m.invitado, codigo: m.codigo, codigoVence: m.codigoVence } });
    else if (m.t === 'control') {
      this.poner({ activo: m.activo });
      // Tras una caída se envía solo el estado de ahora, no lo que pasó mientras tanto.
      if (m.activo) {
        this.mandarPartitura();
        this.mandarAhora();
      }
    } else if (m.t === 'error' && m.motivo === 'otra_pestana') this.poner({ activo: false });
  }

  private latir(): () => void {
    let parar = () => {};
    const paso = () => {
      if (this.valor.activo) this.enviar({ v: VERSION, t: 'latido' });
      // El navegador puede retrasar los reintentos de una pestaña oculta; este reloj no.
      if (this.valor.conexion !== 'terminada' && this.socket.readyState === WebSocket.CLOSED) this.socket.reconnect();
      this.vigilar();
      parar = this.reloj.en(LATIDO_MS, paso);
    };
    parar = this.reloj.en(LATIDO_MS, paso);
    return () => parar();
  }

  /** Envía de inmediato; si llega una ráfaga, agrupa y manda solo el último estado. */
  publicar(): void {
    if (this.pendiente) return;
    const falta = 25 - (performance.now() - this.ultimoEnvio);
    if (falta <= 0) return this.mandarAhora();
    this.pendiente = true;
    this.reloj.en(falta, () => {
      this.pendiente = false;
      this.mandarAhora();
    });
  }
  private mandarAhora(): void {
    if (!this.valor.activo) return;
    this.ultimoEnvio = performance.now();
    this.enviar({ v: VERSION, t: 'estado', cancion: this.cancion, n: ++this.n, estado: this.estadoLocal() });
  }
  /** Solo si el servidor no tiene ya esta versión. */
  mandarPartitura(): void {
    const p = this.partituraLocal();
    if (p && this.valor.activo && this.valor.partitura?.id !== p.id) this.enviar({ v: VERSION, t: 'partitura', partitura: p });
  }
  nuevaCancion(): void {
    this.cancion++;
    this.mandarAhora();
  }
  tomar(): void {
    this.enviar({ v: VERSION, t: 'tomar' });
  }
  renovar(expulsar: boolean): void {
    this.enviar({ v: VERSION, t: 'renovar', expulsar });
  }
  finalizar(): boolean {
    return this.enviar({ v: VERSION, t: 'cerrar' });
  }
  override cerrar(): void {
    this.pararLatido?.();
    super.cerrar();
  }
}

export async function pedir<T>(ruta: string, cuerpo: unknown): Promise<{ ok: true; datos: T } | { ok: false; error: string }> {
  try {
    const r = await fetch(ruta, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) });
    const datos = (await r.json()) as T & { error?: string };
    return r.ok ? { ok: true, datos } : { ok: false, error: datos.error ?? 'interno' };
  } catch {
    return { ok: false, error: 'sin_red' };
  }
}
