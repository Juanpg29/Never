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
export const claveDispositivo = (p: Puerto) => `${p.fabricante}|${p.nombre}`;

/**
 * Lee el teclado con la Web MIDI API del navegador. Nunca abre salidas, no pide SysEx
 * y al cambiar de puerto suelta el anterior.
 */
export class EntradaMidi extends Observable<VistaMidi> {
  private acceso: MIDIAccess | null = null;
  private entrada: MIDIInput | null = null;
  private turno = 0;

  constructor(
    private alRecibir: (datos: Uint8Array, puerto: string) => void,
    private alCambiarConexion: (conectado: boolean) => void,
  ) {
    super({ fase: 'inicio', problema: null, puertos: [], elegido: null, conectado: false });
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
      this.poner({ conectado: false });
      this.alCambiarConexion(false);
    }
    if (this.entrada) return;
    // Volver solo al mismo teclado; si es la primera vez y hay uno, no hace falta preguntar.
    const previo = this.valor.elegido ? claveDispositivo(this.valor.elegido) : leer<string | null>('dispositivo', null);
    const p = puertos.find((x) => claveDispositivo(x) === previo) ?? (puertos.length === 1 ? puertos[0] : undefined);
    if (p) void this.elegir(p.id);
  }

  async elegir(id: string): Promise<void> {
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
      if (e.data) this.alRecibir(e.data, id);
    };
    guardar('dispositivo', claveDispositivo(puerto));
    this.poner({ conectado: true });
    this.alCambiarConexion(true);
  }

  private soltar(): void {
    if (!this.entrada) return;
    this.entrada.onmidimessage = null;
    void this.entrada.close().catch(() => {});
    this.entrada = null;
  }
}
