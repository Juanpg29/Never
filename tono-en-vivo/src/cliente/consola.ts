import type { EstadoMusical } from '../compartido/estado';
import { pulsosPorCompas, COMPASES, MAX_COMPASES, type Compas, type Partitura } from '../compartido/partitura';
import { Grabadora, type Toma } from '../motor/transcripcion';
import { Metronomo } from './metronomo';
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
  /** Llegó algo por el cable, aunque no fueran notas (reloj, «estoy vivo»). */
  vivo: boolean;
}
export interface Cancion {
  id: string;
  titulo: string;
  tonalidad: Tonalidad | null;
  pasos: Paso[];
  partitura?: Partitura;
}
export interface VistaConsola {
  grabacion: { compas: number | null; cuenta: number | null } | null;
  /** Lo último que se grabó, hasta guardarlo o descartarlo. */
  toma: Toma | null;
  /** Partitura abierta para toda la banda. */
  partitura: Partitura | null;
  tocando: boolean;
  sinEspacio: boolean;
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
const SIN_SENAL: UltimaSenal = { nota: null, canal: null, pedal: false, pedalVisto: false, veces: 0, vivo: false };

/** Todo lo que ocurre en la computadora del pianista, sin React de por medio. */
export class Consola extends Observable<VistaConsola> {
  readonly reloj = new RelojNavegador();
  readonly motor: Motor;
  readonly midi: EntradaMidi;
  sala: ConexionLider | null = null;
  readonly metronomo = new Metronomo(this.reloj);
  private grabadora: Grabadora | null = null;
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
      grabacion: null, toma: null, partitura: null, tocando: false, sinEspacio: false,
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
    if (!ev) {
      if (!this.valor.senal.vivo) {
        this.valor.senal = { ...this.valor.senal, vivo: true };
        this.refrescar();
      }
      return;
    }
    if (ev.tipo === 'nota_on') marca('midi', ev.nota);
    if (ev.tipo === 'control' && this.alControl(ev.control, ev.valor)) return;
    this.motor.midi(ev);
    this.grabadora?.anotar(this.motor.monitor().sonando, this.reloj.ahora());
    const s = this.valor.senal;
    if (ev.tipo === 'nota_on') this.valor.senal = { ...s, nota: ev.nota, canal: ev.canal, veces: s.veces + 1, vivo: true };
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
    this.grabadora?.anotarEstado(estado, this.reloj.ahora());
    if (this.escriba.anotar(estado, this.reloj.ahora())) this.guardarHoja(this.valor.cancion);
    this.poner({ estado, monitor: this.motor.monitor() });
  }

  // ─── Ajustes por dispositivo ────────────────────────────────────────────

  private dispositivo(): string | null {
    const p = this.midi?.leer().elegido;
    return p ? claveDispositivo(p) : null;
  }
  private ajustesDe(dispositivo: string | null): AjustesMotor {
    const { ventana, ...guardados } = dispositivo ? leer<Partial<AjustesMotor>>(`ajustes.${dispositivo}`, {}) : {};
    // 60 ms era el valor de fábrica anterior: quien no lo eligió recibe el nuevo, más rápido.
    return { ...AJUSTES_MOTOR, ...guardados, ...(ventana && ventana !== 60 ? { ventana } : {}) };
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
    this.detener();
    this.motor.nuevaCancion(c ?? undefined);
    this.sala?.nuevaCancion();
    this.mostrar(c?.partitura ?? null);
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
    const partitura = c.partitura ?? canciones.find((x) => x.id === nueva.id)?.partitura;
    if (partitura) nueva.partitura = partitura;
    const esta = canciones.some((x) => x.id === nueva.id);
    this.ponerCanciones(esta ? canciones.map((x) => (x.id === nueva.id ? nueva : x)) : [...canciones, nueva]);
  }
  borrarCancion(id: string): void {
    this.ponerCanciones(this.valor.canciones.filter((c) => c.id !== id));
  }
  private ponerCanciones(canciones: Cancion[]): void {
    this.poner({ canciones, sinEspacio: !guardar('canciones', canciones) });
  }

  // ─── Partituras ─────────────────────────────────────────────────────────

  grabar(bpm: number, compas: Compas, sonido: boolean): void {
    this.detener();
    this.mostrar(null);
    this.motor.silenciar();
    const porCompas = pulsosPorCompas(compas);
    this.poner({ toma: null, grabacion: { compas: null, cuenta: null } });
    const inicio = this.metronomo.iniciar({
      bpm, porCompas, sonido, desde: 0, entrada: Math.max(4, porCompas),
      alPulso: (p) => {
        if (p >= MAX_COMPASES * porCompas) return this.terminarGrabacion();
        this.poner({ grabacion: p < 0 ? { compas: null, cuenta: -p } : { compas: Math.floor(p / porCompas), cuenta: null } });
      },
    });
    this.grabadora = new Grabadora(inicio, bpm, compas);
  }
  terminarGrabacion(): void {
    const toma = this.grabadora?.terminar(this.reloj.ahora()) ?? null;
    this.grabadora = null;
    this.metronomo.parar();
    this.poner({ grabacion: null, toma: toma?.notas.length ? toma : null });
  }
  descartarToma(): void {
    this.detener();
    this.poner({ toma: null });
  }
  /** Abre la partitura en todos los celulares; con null vuelven al acorde en vivo. */
  mostrar(p: Partitura | null): void {
    if (!p && !this.valor.partitura && !this.motor.actual.atril) return;
    this.detener();
    this.poner({ partitura: p });
    this.sala?.mandarPartitura();
    this.motor.ponerAtril(p && { id: p.id, compas: null, cuenta: null });
  }
  /** Cuenta la entrada y va marcando el compás en todas las pantallas. */
  tocarJuntos(bpm: number, sonido: boolean): void {
    const p = this.valor.partitura;
    if (!p) return;
    const porCompas = pulsosPorCompas(p.compas);
    const desde = this.motor.actual.atril?.compas ?? 0;
    this.marchar({
      p, bpm, sonido, piano: false, desde, entrada: Math.max(4, porCompas),
      alPulso: (n) => {
        if (n < 0) this.motor.ponerAtril({ id: p.id, compas: desde, cuenta: -n });
        else if (n % porCompas === 0 || this.motor.actual.atril?.cuenta) this.motor.ponerAtril({ id: p.id, compas: Math.floor(n / porCompas), cuenta: null });
      },
      alFin: () => this.motor.ponerAtril({ id: p.id, compas: null, cuenta: null }),
    });
  }
  /** Solo en esta computadora. */
  escuchar(p: Partitura): void {
    this.marchar({ p, bpm: p.bpm, sonido: false, piano: true, desde: 0, entrada: 0, alPulso: () => {}, alFin: () => {} });
  }
  private marchar(o: { p: Partitura; bpm: number; sonido: boolean; piano: boolean; desde: number; entrada: number; alPulso: (n: number) => void; alFin: () => void }): void {
    this.detener();
    const { p } = o;
    const { ticks, pulso } = COMPASES[p.compas];
    const golpes = [...p.derecha, ...p.izquierda];
    this.poner({ tocando: true });
    this.metronomo.iniciar({
      bpm: o.bpm, porCompas: ticks / pulso, sonido: o.sonido, entrada: o.entrada, desde: (o.desde * ticks) / pulso,
      alPulso: (n) => {
        if (n < (p.compases * ticks) / pulso) return o.alPulso(n);
        this.detener();
        o.alFin();
      },
      ...(o.piano && {
        notas: (n: number) => golpes.filter(([en]) => Math.floor(en / pulso) === n).flatMap(([en, dura, notas]) => notas.map((nota) => ({ nota, en: (en % pulso) / pulso, dura: dura / pulso }))),
      }),
    });
  }
  irACompas(compas: number): void {
    const p = this.valor.partitura;
    if (!p) return;
    const c = Math.max(0, Math.min(p.compases - 1, compas));
    this.metronomo.irA(c * pulsosPorCompas(p.compas));
    this.motor.ponerAtril({ id: p.id, compas: c, cuenta: null });
  }
  detener(): void {
    if (this.grabadora) return this.terminarGrabacion();
    this.metronomo.parar();
    if (this.valor.tocando) this.poner({ tocando: false });
    const a = this.motor.actual.atril;
    if (a?.cuenta) this.motor.ponerAtril({ ...a, cuenta: null });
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
    this.sala = new ConexionLider(s, this.reloj, () => this.motor.actual, () => this.valor.partitura, (e) => {
      if (this.usado) return false;
      this.usado = true;
      this.motor.restaurar(e);
      return true;
    });
    this.sala.suscribir(() => {
      // Al recargar la página, la partitura abierta vuelve desde la sala.
      const p = this.sala?.leer().partitura;
      if (p && !this.valor.partitura && this.motor.actual.atril?.id === p.id) this.poner({ partitura: p });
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
