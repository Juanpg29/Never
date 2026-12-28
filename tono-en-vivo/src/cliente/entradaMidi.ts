import { Observable, guardar, leer } from './almacen';

export type ProblemaMidi = 'sin_soporte' | 'inseguro' | 'permiso' | 'ocupado' | 'otro';
export interface Puerto {
  id: string;
  nombre: string;
  fabricante: string;
}
export interface VistaMidi {
  fase: 'inicio' | 'pidiendo' | 'listo';
  problema: ProblemaMidi | null;
  puertos: Puerto[];
  elegido: Puerto | null;
  /** El puerto elegido está presente y abierto. */
  conectado: boolean;
}
const esNota = (d: Uint8Array) => (d[0]! & 0xf0) === 0x90 && d[2]! > 0;
export const claveDispositivo = (p: Puerto) => `${p.fabricante}|${p.nombre}`;

/**
 * Lee el teclado con la Web MIDI API del navegador. Nunca abre salidas, no pide SysEx
 * y al cambiar de puerto suelta el anterior.
 *
 * Muchos teclados se presentan con varias entradas y solo una lleva las notas. Hasta que
 * llega la primera nota se escuchan todas, y la que suena es la elegida.
 */
export class EntradaMidi extends Observable<VistaMidi> {
  private acceso: MIDIAccess | null = null;
  private entrada: MIDIInput | null = null;
  private turno = 0;
  private escuchas = new Map<string, MIDIInput>();
  /** La entrada elegida ya envió notas, o la eligió el pianista: no se busca más. */
  private segura = false;

  constructor(
    private alRecibir: (datos: Uint8Array, puerto: string) => void,
    private alCambiarConexion: (conectado: boolean) => void,
  ) {
    super({ fase: 'inicio', problema: null, puertos: [], elegido: null, conectado: false });
  }

  /** Si el permiso ya se dio en otra visita, recargar la página no pide otro clic. */
  async recuperar(): Promise<void> {
    if (this.valor.fase !== 'inicio' || !('requestMIDIAccess' in navigator)) return;
    try {
      const p = await navigator.permissions.query({ name: 'midi' as PermissionName });
      if (p.state === 'granted' && this.valor.fase === 'inicio') await this.conectar();
    } catch {
      // Hay navegadores que no saben responder por MIDI: queda el botón.
    }
  }

  async conectar(): Promise<void> {
    if (!window.isSecureContext) return this.poner({ problema: 'inseguro' });
    if (!('requestMIDIAccess' in navigator)) return this.poner({ problema: 'sin_soporte' });
    this.poner({ fase: 'pidiendo', problema: null });
    try {
      this.acceso ??= await navigator.requestMIDIAccess({ sysex: false });
    } catch (e) {
      const negado = e instanceof DOMException && (e.name === 'NotAllowedError' || e.name === 'SecurityError');
      return this.poner({ fase: 'inicio', problema: negado ? 'permiso' : 'otro' });
    }
    this.acceso.onstatechange = () => this.revisar();
    this.poner({ fase: 'listo' });
    this.revisar();
  }

  private revisar(): void {
    const puertos = [...(this.acceso?.inputs.values() ?? [])]
      .filter((i) => i.state === 'connected')
      .map((i) => ({ id: i.id, nombre: i.name ?? 'Entrada MIDI', fabricante: i.manufacturer ?? '' }));
    this.poner({ puertos });
    if (this.entrada && !puertos.some((p) => p.id === this.entrada!.id)) {
      this.soltar();
      this.segura = false;
      this.poner({ conectado: false });
      this.alCambiarConexion(false);
    }
    if (this.entrada) return this.escuchar();
    // Volver solo al mismo teclado; si es la primera vez y hay uno, no hace falta preguntar.
    const previo = this.valor.elegido ? claveDispositivo(this.valor.elegido) : leer<string | null>('dispositivo', null);
    const p = puertos.find((x) => claveDispositivo(x) === previo) ?? (puertos.length === 1 ? puertos[0] : undefined);
    if (p) void this.abrir(p.id).then(() => this.escuchar());
    else this.escuchar();
  }

  /** Atiende las demás entradas hasta saber en cuál está el piano. */
  private escuchar(): void {
    const otras = this.segura ? [] : this.valor.puertos.filter((p) => p.id !== this.entrada?.id);
    for (const [id, e] of this.escuchas) {
      if (otras.some((p) => p.id === id)) continue;
      this.escuchas.delete(id);
      if (e === this.entrada) continue;
      e.onmidimessage = null;
      void e.close().catch(() => {});
    }
    for (const { id } of otras) {
      const e = this.acceso?.inputs.get(id);
      if (!e || this.escuchas.has(id)) continue;
      this.escuchas.set(id, e);
      const cola: Uint8Array[] = [];
      e.onmidimessage = ({ data }) => {
        if (!data || (!cola.length && !esNota(data))) return;
        // El acorde que delata la entrada también se lee, completo.
        if (cola.push(data) > 1) return;
        this.segura = true;
        void this.abrir(id).then(() => {
          for (const d of cola) this.alRecibir(d, id);
          this.escuchar();
        });
      };
      // Si otro programa la ocupa no importa: solo se está buscando.
      void e.open().catch(() => {});
    }
  }

  /** Elección del pianista en la lista. También sirve para reintentar la misma. */
  async elegir(id: string): Promise<void> {
    this.segura = true;
    await this.abrir(id);
    this.escuchar();
  }

  private async abrir(id: string): Promise<void> {
    const entrada = this.acceso?.inputs.get(id);
    const puerto = this.valor.puertos.find((p) => p.id === id);
    if (!entrada || !puerto || entrada === this.entrada) return;
    const turno = ++this.turno;
    const habia = !!this.entrada;
    this.soltar();
    if (habia) this.alCambiarConexion(false);
    this.entrada = entrada;
    this.poner({ elegido: puerto, conectado: false, problema: null });
    try {
      await entrada.open();
    } catch {
      if (turno !== this.turno) return;
      this.entrada = null;
      // En Windows, otro programa puede tener el puerto en exclusiva.
      return this.poner({ problema: 'ocupado' });
    }
    if (turno !== this.turno) return;
    entrada.onmidimessage = (e) => {
      if (!e.data) return;
      if (!this.segura && esNota(e.data)) {
        this.segura = true;
        this.escuchar();
      }
      this.alRecibir(e.data, id);
    };
    guardar('dispositivo', claveDispositivo(puerto));
    this.poner({ conectado: true });
    this.alCambiarConexion(true);
  }

  private soltar(): void {
    if (!this.entrada) return;
    this.escuchas.delete(this.entrada.id);
    this.entrada.onmidimessage = null;
    void this.entrada.close().catch(() => {});
    this.entrada = null;
  }
}
