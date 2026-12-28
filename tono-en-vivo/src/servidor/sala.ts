import { Server, type Connection, type ConnectionContext, type WSMessage } from 'partyserver';
import type { EstadoMusical } from '../compartido/estado';
import type { Instrumento } from '../compartido/instrumentos';
import { MAX_PARTITURA, type Partitura } from '../compartido/partitura';
import {
  ALFABETO_CODIGO, CIERRE, LARGO_CODIGO, LIDER_AUSENTE_MS, MAX_BYTES, MensajeInvitado, MensajeLider, VERSION,
  type Acceso, type MensajeServidor, type SalaCreada,
} from '../compartido/protocolo';
import { aleatorio, codigoAleatorio, coincide, huella } from './seguridad';

interface Ficha extends Acceso {
  sesion: string;
  huellaLider: string;
  vence: number;
}
interface Vivo {
  cancion: number;
  sec: number;
  estado: EstadoMusical | null;
}
type Rol = 'lider' | 'invitado';
interface EstadoConexion {
  rol: Rol;
  instrumento?: Instrumento;
  /** Identidad de la página: sobrevive a sus reconexiones. */
  pestana: string;
  /** Fichas del límite de frecuencia. */
  saldo: number;
  t: number;
}
const RITMO: Record<Rol, { porSegundo: number; maximo: number }> = {
  lider: { porSegundo: 30, maximo: 90 },
  invitado: { porSegundo: 1, maximo: 15 },
};
const PESTANA = /[?&]pestana=([A-Za-z0-9-]{8,40})(?:&|$)/;
const MAX_INVITADOS = 80;

/**
 * Una sala = un Durable Object. Guarda la ficha de acceso, el último estado y la partitura
 * que el líder decidió mostrar; se borra todo al cerrar. Nunca audio ni lo que toca en vivo.
 */
export class Sala extends Server<Env> {
  static override options = { hibernate: true };

  private ficha: Ficha | null = null;
  private vivo: Vivo = { cancion: 1, sec: 0, estado: null };
  private partitura: Partitura | null = null;
  private sinGuardar = false;
  /** Pestaña que manda y su última señal. En memoria a propósito: si la sala hibernó, el líder no estaba. */
  private lider: { id: string; pestana: string; visto: number } | null = null;
  private ultimoN = 0;

  override async onStart(): Promise<void> {
    this.ficha = (await this.ctx.storage.get<Ficha>('ficha')) ?? null;
    this.partitura = (await this.ctx.storage.get<Partitura>('partitura')) ?? null;
    const guardado = await this.ctx.storage.get<Vivo>('vivo');
    // Lo guardado puede ir hasta 2 s atrás: el salto garantiza que la secuencia nunca retroceda.
    if (guardado) this.vivo = { ...guardado, sec: guardado.sec + 1000 };
  }

  // ─── Alta y acceso ──────────────────────────────────────────────────────

  async crear(): Promise<SalaCreada> {
    if (this.ficha) throw new Error('sala_existente');
    const lider = aleatorio(24);
    const vence = Date.now() + Number(this.env.HORAS_SALA) * 3_600_000;
    const acceso = await this.nuevoAcceso(vence);
    this.ficha = { ...acceso, sesion: aleatorio(9), huellaLider: await huella(lider), vence };
    await this.ctx.storage.put('ficha', this.ficha);
    await this.ctx.storage.setAlarm(vence);
    return { sala: this.name, lider, vence, ...acceso };
  }

  private async nuevoAcceso(venceSala: number): Promise<Acceso> {
    const invitado = aleatorio(24);
    const codigoVence = Math.min(venceSala, Date.now() + Number(this.env.HORAS_CODIGO) * 3_600_000);
    for (let i = 0; i < 6; i++) {
      const codigo = codigoAleatorio(ALFABETO_CODIGO, LARGO_CODIGO);
      if (await this.env.CODIGO.getByName(codigo).reclamar({ sala: this.name, invitado, vence: codigoVence })) return { invitado, codigo, codigoVence };
    }
    throw new Error('sin_codigo');
  }

  override async getConnectionTags(_c: Connection, { request }: ConnectionContext): Promise<string[]> {
    return [(await this.rolDe(request)) ?? 'rechazado'];
  }

  /** La credencial viaja en Sec-WebSocket-Protocol: así no queda en direcciones ni registros. */
  private async rolDe(request: Request): Promise<Rol | null> {
    if (!this.ficha || this.ficha.vence <= Date.now()) return null;
    const credencial = (request.headers.get('Sec-WebSocket-Protocol') ?? '').split(',').map((s) => s.trim())[1] ?? '';
    if (await coincide(credencial, this.ficha.huellaLider)) return 'lider';
    if (await coincide(credencial, await huella(this.ficha.invitado))) return 'invitado';
    return null;
  }

  override onConnect(c: Connection<EstadoConexion>, { request }: ConnectionContext): void {
    if (!this.ficha || this.ficha.vence <= Date.now()) return c.close(CIERRE.SALA_CERRADA, 'sala_cerrada');
    if (c.tags.includes('rechazado')) return c.close(CIERRE.NO_AUTORIZADO, 'no_autorizado');
    const rol: Rol = c.tags.includes('lider') ? 'lider' : 'invitado';
    const pestana = PESTANA.exec(new URL(request.url).search)?.[1] ?? c.id;
    // Tras un corte de wifi, la conexión vieja puede tardar minutos en morir: la misma página la releva.
    for (const vieja of this.getConnections<EstadoConexion>(rol)) {
      if (vieja.id !== c.id && vieja.state?.pestana === pestana) vieja.close(CIERRE.RELEVADO, 'relevado');
    }
    if (rol === 'invitado' && this.musicos() > MAX_INVITADOS) return c.close(CIERRE.SALA_LLENA, 'sala_llena');
    c.setState({ rol, pestana, saldo: RITMO[rol].maximo, t: Date.now() });
    if (this.partitura) this.enviar(c, { v: VERSION, t: 'partitura', partitura: this.partitura });
    this.instantanea(c, rol);
    if (rol === 'lider') {
      const { invitado, codigo, codigoVence } = this.ficha;
      this.enviar(c, { v: VERSION, t: 'acceso', invitado, codigo, codigoVence });
      if (this.hayLider() && this.lider!.pestana !== pestana) this.enviar(c, { v: VERSION, t: 'control', activo: false });
      else this.darControl(c);
    }
    this.anunciarPresencia();
  }

  override onClose(c: Connection<EstadoConexion>): void {
    if (this.lider?.id === c.id) this.lider = null;
    if (c.tags.includes('rechazado')) return;
    this.anunciarPresencia(c.id);
  }

  override onError(c: Connection): void {
    this.onClose(c as Connection<EstadoConexion>);
  }

  /** No hay rutas HTTP dentro de la sala. */
  override onRequest(): Response {
    return new Response(null, { status: 404 });
  }

  // ─── Mensajes ───────────────────────────────────────────────────────────

  override async onMessage(c: Connection<EstadoConexion>, crudo: WSMessage): Promise<void> {
    const rol = c.state?.rol;
    if (!rol || !this.ficha) return c.close(CIERRE.NO_AUTORIZADO, 'no_autorizado');
    if (!this.dentroDelRitmo(c, typeof crudo === 'string' && crudo.length > MAX_BYTES ? 20 : 1)) return c.close(CIERRE.ABUSO, 'demasiados_mensajes');
    if (typeof crudo !== 'string' || crudo.length > (rol === 'lider' ? MAX_PARTITURA : MAX_BYTES)) return c.close(CIERRE.ABUSO, 'mensaje_grande');

    let datos: unknown;
    try {
      datos = JSON.parse(crudo);
    } catch {
      return this.enviar(c, { v: VERSION, t: 'error', motivo: 'mensaje_invalido' });
    }
    if (rol === 'invitado') {
      // El permiso se decide aquí, no en el cliente: un invitado solo pide la instantánea y dice qué toca.
      const m = MensajeInvitado.safeParse(datos);
      if (m.success && m.data.t === 'instrumento') {
        c.setState({ ...c.state!, instrumento: m.data.id });
        return this.anunciarPresencia();
      }
      if (m.success) return this.instantanea(c, rol);
      return this.enviar(c, { v: VERSION, t: 'error', motivo: 'solo_lectura' });
    }
    const m = MensajeLider.safeParse(datos);
    if (!m.success || (m.data.t !== 'partitura' && crudo.length > MAX_BYTES)) return this.enviar(c, { v: VERSION, t: 'error', motivo: 'mensaje_invalido' });
    await this.delLider(c, m.data);
  }

  private async delLider(c: Connection<EstadoConexion>, m: MensajeLider): Promise<void> {
    if (m.t === 'sync') return this.instantanea(c, 'lider');
    if (m.t === 'tomar') {
      this.darControl(c);
      return this.anunciarPresencia();
    }
    const manda = this.lider?.id === c.id;
    if (!manda && !this.hayLider()) this.darControl(c); // El anterior dejó de dar señales (o la sala hibernó).
    else if (!manda) return this.enviar(c, { v: VERSION, t: 'error', motivo: 'otra_pestana' });

    const antes = this.lider!.visto;
    this.lider!.visto = Date.now();
    switch (m.t) {
      case 'latido':
        await this.guardar();
        // Reenviarlo permite que cada celular distinga un acorde largo de una caída.
        return this.anunciarPresencia();
      case 'estado': {
        if (m.cancion < this.vivo.cancion || m.n <= this.ultimoN) return;
        this.ultimoN = m.n;
        this.vivo = { cancion: m.cancion, sec: this.vivo.sec + 1, estado: m.estado };
        this.sinGuardar = true;
        this.difundir({ v: VERSION, t: 'estado', sesion: this.ficha!.sesion, ...this.vivo, estado: m.estado });
        // Escribir en cada acorde gastaría la cuota: basta al menos cada 2 s y en cada latido.
        if (this.vivo.sec === 1 || Date.now() - antes > 2000) await this.guardar();
        return;
      }
      case 'partitura':
        this.partitura = m.partitura;
        this.difundir({ v: VERSION, t: 'partitura', partitura: m.partitura });
        return this.ctx.storage.put('partitura', m.partitura);
      case 'renovar':
        return this.renovar(m.expulsar);
      case 'cerrar':
        return this.cerrar();
    }
  }

  private async renovar(expulsar: boolean): Promise<void> {
    const anterior = this.ficha!.codigo;
    const acceso = await this.nuevoAcceso(this.ficha!.vence);
    this.ficha = { ...this.ficha!, ...acceso };
    await this.ctx.storage.put('ficha', this.ficha);
    await this.env.CODIGO.getByName(anterior).soltar(this.name);
    for (const c of this.getConnections<EstadoConexion>('invitado')) {
      if (expulsar) c.close(CIERRE.ACCESO_RENOVADO, 'acceso_renovado');
      else this.enviar(c, { v: VERSION, t: 'credencial', invitado: acceso.invitado });
    }
    for (const c of this.getConnections<EstadoConexion>('lider')) this.enviar(c, { v: VERSION, t: 'acceso', ...acceso });
    this.anunciarPresencia();
  }

  private async cerrar(): Promise<void> {
    const codigo = this.ficha?.codigo;
    this.ficha = null;
    this.vivo = { cancion: 1, sec: 0, estado: null };
    this.sinGuardar = false;
    this.partitura = null;
    this.lider = null;
    for (const c of this.getConnections()) c.close(CIERRE.SALA_CERRADA, 'sala_cerrada');
    if (codigo) await this.env.CODIGO.getByName(codigo).soltar(this.name);
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }

  override async onAlarm(): Promise<void> {
    await this.cerrar();
  }

  // ─── Auxiliares ─────────────────────────────────────────────────────────

  private hayLider(): boolean {
    return !!this.lider && Date.now() - this.lider.visto < LIDER_AUSENTE_MS;
  }

  private darControl(c: Connection<EstadoConexion>): void {
    this.lider = { id: c.id, pestana: c.state!.pestana, visto: Date.now() };
    this.ultimoN = 0;
    for (const otra of this.getConnections<EstadoConexion>('lider')) this.enviar(otra, { v: VERSION, t: 'control', activo: otra.id === c.id });
  }

  private musicos(sin?: string): number {
    let n = 0;
    for (const c of this.getConnections('invitado')) if (c.id !== sin) n++;
    return n;
  }

  private instrumentos(sin?: string): Instrumento[] {
    const r: Instrumento[] = [];
    for (const c of this.getConnections<EstadoConexion>('invitado')) if (c.id !== sin && c.state?.instrumento) r.push(c.state.instrumento);
    return r;
  }

  private instantanea(c: Connection<EstadoConexion>, rol: Rol): void {
    this.enviar(c, {
      v: VERSION, t: 'instantanea', sesion: this.ficha!.sesion, ...this.vivo, lider: this.hayLider(), musicos: this.musicos(), rol, vence: this.ficha!.vence,
    });
  }

  private anunciarPresencia(sin?: string): void {
    this.difundir({ v: VERSION, t: 'presencia', lider: this.hayLider(), musicos: this.musicos(sin), instrumentos: this.instrumentos(sin) }, sin);
  }

  private difundir(m: MensajeServidor, sin?: string): void {
    const texto = JSON.stringify(m);
    for (const rol of ['invitado', 'lider'] as const) {
      for (const c of this.getConnections(rol)) {
        if (c.id === sin) continue;
        try {
          c.send(texto);
        } catch {
          // Se está cerrando: recibirá una instantánea al volver.
        }
      }
    }
  }

  private enviar(c: Connection, m: MensajeServidor): void {
    try {
      c.send(JSON.stringify(m));
    } catch {
      // Igual que arriba.
    }
  }

  private dentroDelRitmo(c: Connection<EstadoConexion>, costo: number): boolean {
    const s = c.state!;
    const r = RITMO[s.rol];
    const ahora = Date.now();
    const saldo = Math.min(r.maximo, s.saldo + ((ahora - s.t) / 1000) * r.porSegundo) - costo;
    c.setState({ ...c.state!, saldo: Math.max(0, saldo), t: ahora });
    return saldo >= 0;
  }

  private async guardar(): Promise<void> {
    if (!this.sinGuardar) return;
    this.sinGuardar = false;
    await this.ctx.storage.put('vivo', this.vivo);
  }
}
