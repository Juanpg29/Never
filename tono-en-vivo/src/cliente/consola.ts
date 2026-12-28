import type { EstadoMusical } from '../compartido/estado';
import type { Tonalidad } from '../compartido/musica';
import type { SalaCreada } from '../compartido/protocolo';
import { CC_PEDAL, leerMidi } from '../motor/midi';
import { AJUSTES_MOTOR, Motor, type AjustesMotor, type MonitorLider } from '../motor/motor';
import { guardar, leer, marca, Observable } from './almacen';
import { claveDispositivo, EntradaMidi } from './entradaMidi';
import { ConexionLider, pedir } from './red';
import { Escriba, type Paso } from '../motor/hoja';
import { RelojNavegador } from './reloj';

export interface UltimaSenal {
  /** Nota tal como la envía el teclado, sin ajuste. */
  nota: number | null;
  canal: number | null;
  pedal: boolean;
  pedalVisto: boolean;
  veces: number;
}
export interface Cancion {
  id: string;
  titulo: string;
  tonalidad: Tonalidad | null;
  pasos: Paso[];
}
export interface VistaConsola {
  canciones: Cancion[];
  /** Canción del repertorio que está sonando. */
  cancion: string | null;
  /** Hoja de lo que se está tocando. */
  pasos: Paso[];
  estado: EstadoMusical;
  monitor: MonitorLider;
  ajustes: AjustesMotor;
  senal: UltimaSenal;
  prueba: boolean;
  /** Controlador MIDI asignado a «Dar el tono». */
  controlTono: number | null;
  aprendiendo: boolean;
  errorSala: string | null;
  creando: boolean;
}
interface SalaGuardada {
  sala: string;
  lider: string;
  vence: number;
}
const SIN_SENAL: UltimaSenal = { nota: null, canal: null, pedal: false, pedalVisto: false, veces: 0 };

/** Todo lo que ocurre en la computadora del pianista, sin React de por medio. */
export class Consola extends Observable<VistaConsola> {
  readonly reloj = new RelojNavegador();
  readonly motor: Motor;
  readonly midi: EntradaMidi;
  sala: ConexionLider | null = null;
  private escriba = new Escriba();
  private usado = false;
  private cuadro = 0;
  private pasosPrueba: (() => void)[] = [];
  private ccArriba = false;

  constructor() {
    super({} as VistaConsola);
    const ajustes = this.ajustesDe(null);
    this.motor = new Motor(this.reloj, ajustes, (e) => this.alCambiarEstado(e));
    // Recargar la página a mitad de canción no pierde la hoja.
    const enCurso = leer<{ cancion: string | null; pasos: Paso[] }>('enCurso', { cancion: null, pasos: [] });
    this.escriba.reiniciar(enCurso.pasos);
    this.valor = {
      canciones: leer<Cancion[]>('canciones', []), cancion: enCurso.cancion, pasos: enCurso.pasos,
      estado: this.motor.actual, monitor: this.motor.monitor(), ajustes, senal: SIN_SENAL, prueba: false,
      controlTono: leer<number | null>('controlTono', null), aprendiendo: false, errorSala: null, creando: false,
    };
    this.midi = new EntradaMidi(
      (datos, puerto) => {
        // Una tecla real siempre gana: apaga el modo Prueba.
        if (this.valor.prueba && (datos[0]! & 0xf0) === 0x90 && datos[2]! > 0) this.probar(false);
        if (!this.valor.prueba) this.recibir(datos, puerto);
      },
      (conectado) => {
        if (conectado) this.aplicar(this.ajustesDe(this.dispositivo()));
        if (!this.valor.prueba) this.motor.teclado(conectado);
        this.poner({ senal: SIN_SENAL });
      },
    );
    const guardada = leer<SalaGuardada | null>('sala', null);
    if (guardada && guardada.vence > Date.now()) this.abrir(guardada);
  }

  // ─── MIDI ───────────────────────────────────────────────────────────────

  private recibir(datos: ArrayLike<number>, puerto: string): void {
    const ev = leerMidi(datos, puerto);
    if (!ev) return;
    if (ev.tipo === 'nota_on') marca('midi', ev.nota);
    if (ev.tipo === 'control' && this.alControl(ev.control, ev.valor)) return;
    this.motor.midi(ev);
    const s = this.valor.senal;
    if (ev.tipo === 'nota_on') this.valor.senal = { ...s, nota: ev.nota, canal: ev.canal, veces: s.veces + 1 };
    else if (ev.tipo === 'control' && ev.control === CC_PEDAL) this.valor.senal = { ...s, canal: ev.canal, pedal: ev.valor >= 64, pedalVisto: true };
    this.refrescar();
  }

  private alControl(control: number, valor: number): boolean {
    // El sustain y los mensajes de modo de canal nunca se pueden asignar.
    if (control === CC_PEDAL || control >= 120) return false;
    if (this.valor.aprendiendo) {
      if (valor >= 64) this.asignarControl(control);
      return true;
    }
    if (control !== this.valor.controlTono) return false;
    const arriba = valor >= 64;
    if (arriba && !this.ccArriba) this.motor.darTono(!this.motor.actual.dandoTono);
    this.ccArriba = arriba;
    return true;
  }
  aprenderControl(si: boolean): void {
    this.poner({ aprendiendo: si });
  }
  asignarControl(control: number | null): void {
    guardar('controlTono', control);
    this.ccArriba = true;
    this.poner({ controlTono: control, aprendiendo: false });
  }

  /** El monitor se repinta como mucho una vez por cuadro. */
  private refrescar(): void {
    this.cuadro ||= requestAnimationFrame(() => {
      this.cuadro = 0;
      this.poner({ monitor: this.motor.monitor(), senal: this.valor.senal });
    });
  }

  private alCambiarEstado(estado: EstadoMusical): void {
    if (!this.motor) return;
    if (estado.acorde?.vigente) {
      this.usado = true;
      marca('acorde', estado.acorde);
    }
    this.sala?.publicar();
    if (this.escriba.anotar(estado, this.reloj.ahora())) this.guardarHoja(this.valor.cancion);
    this.poner({ estado, monitor: this.motor.monitor() });
  }

  // ─── Ajustes por dispositivo ────────────────────────────────────────────

  private dispositivo(): string | null {
    const p = this.midi?.leer().elegido;
    return p ? claveDispositivo(p) : null;
  }
  private ajustesDe(dispositivo: string | null): AjustesMotor {
    return { ...AJUSTES_MOTOR, ...(dispositivo ? leer<Partial<AjustesMotor>>(`ajustes.${dispositivo}`, {}) : {}) };
  }
  private aplicar(ajustes: AjustesMotor): void {
    this.motor.configurar(ajustes);
    this.poner({ ajustes });
  }
  configurar(cambios: Partial<AjustesMotor>): void {
    const ajustes = { ...this.valor.ajustes, ...cambios };
    this.motor.configurar(cambios);
    const d = this.dispositivo();
    if (d) guardar(`ajustes.${d}`, ajustes);
    this.poner({ ajustes });
  }

  // ─── Dirección ──────────────────────────────────────────────────────────

  nuevaCancion(): void {
    this.comenzar(null);
  }
  empezar(c: Cancion): void {
    this.comenzar(c);
  }
  private comenzar(c: Cancion | null): void {
    this.usado = true;
    this.escriba.reiniciar();
    this.guardarHoja(c?.id ?? null);
    this.motor.nuevaCancion(c ?? undefined);
    this.sala?.nuevaCancion();
  }
  private guardarHoja(cancion: string | null): void {
    const pasos = [...this.escriba.pasos];
    guardar('enCurso', { cancion, pasos });
    this.poner({ cancion, pasos });
  }
  /** Con el mismo `id`, reemplaza la que había. */
  guardarCancion(c: Omit<Cancion, 'id'> & { id?: string }): void {
    const nueva: Cancion = { id: c.id || crypto.randomUUID(), titulo: c.titulo.trim().slice(0, 80), tonalidad: c.tonalidad, pasos: c.pasos };
    const { canciones } = this.valor;
    const esta = canciones.some((x) => x.id === nueva.id);
    this.ponerCanciones(esta ? canciones.map((x) => (x.id === nueva.id ? nueva : x)) : [...canciones, nueva]);
  }
  borrarCancion(id: string): void {
    this.ponerCanciones(this.valor.canciones.filter((c) => c.id !== id));
  }
  private ponerCanciones(canciones: Cancion[]): void {
    guardar('canciones', canciones);
    this.poner({ canciones });
  }
  fijar(k?: Tonalidad): void {
    this.usado = true;
    this.motor.fijar(k);
  }

  // ─── Prueba sin teclado ─────────────────────────────────────────────────

  probar(si: boolean): void {
    if (si === this.valor.prueba) return;
    this.pararPrueba();
    this.poner({ prueba: si, senal: SIN_SENAL });
    if (si) this.motor.teclado(true, 'prueba');
    else {
      const real = this.midi.leer();
      this.motor.teclado(real.conectado, 'usb');
    }
  }
  /** Bytes MIDI al mismo motor que usa el teclado real. */
  tecla(nota: number, abajo: boolean): void {
    if (this.valor.prueba) this.recibir([abajo ? 0x90 : 0x80, nota, abajo ? 90 : 0], 'prueba');
  }
  tocarPrueba(bloques: number[][], ms: number): void {
    this.pararPrueba();
    bloques.forEach((notas, i) => {
      this.pasosPrueba.push(this.reloj.en(i * ms, () => notas.forEach((n) => this.tecla(n, true))));
      this.pasosPrueba.push(this.reloj.en((i + 1) * ms - 60, () => notas.forEach((n) => this.tecla(n, false))));
    });
  }
  pararPrueba(): void {
    this.pasosPrueba.forEach((f) => f());
    this.pasosPrueba = [];
    if (this.valor.prueba) this.motor.silenciar();
  }

  // ─── Sala ───────────────────────────────────────────────────────────────

  async crearSala(clave?: string): Promise<void> {
    this.poner({ creando: true, errorSala: null });
    const r = await pedir<SalaCreada>('/api/salas', clave ? { clave } : {});
    this.poner({ creando: false });
    if (!r.ok) return this.poner({ errorSala: r.error });
    const { sala, lider, vence } = r.datos;
    guardar('sala', { sala, lider, vence } satisfies SalaGuardada);
    this.abrir({ sala, lider, vence });
  }
  private abrir(s: SalaGuardada): void {
    this.sala = new ConexionLider(s, this.reloj, () => this.motor.actual, (e) => {
      if (this.usado) return false;
      this.usado = true;
      this.motor.restaurar(e);
      return true;
    });
    this.sala.suscribir(() => {
      if (this.sala?.leer().conexion === 'terminada') guardar('sala', null);
    });
    if (this.valor.estado) this.poner({});
  }
  finalizarSala(): boolean {
    return this.sala?.finalizar() ?? false;
  }
  olvidarSala(): void {
    this.sala?.cerrar();
    this.sala = null;
    guardar('sala', null);
    this.poner({});
  }
}
