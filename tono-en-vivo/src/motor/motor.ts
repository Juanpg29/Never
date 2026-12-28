import type { EstadoMusical } from '../compartido/estado';
import type { Atril } from '../compartido/partitura';
import { estadoVacio, PARTES, type Parte, type Senal } from '../compartido/estado';
import { mismaTonalidad, mismoAcorde, NOTAS_DE, type Acorde, type Tonalidad } from '../compartido/musica';
import { alturasDe, leerAcorde, type Confianza, type Lectura } from './acordes';
import type { EventoMidi } from './midi';
import { AJUSTES_ENTRADA, clases, pc, RegistroNotas, type AjustesEntrada, type NotaSonando } from './notas';
import type { Reloj } from './reloj';
import { EstimadorTonalidad, type CandidataClave } from './tonalidad';

export interface AjustesMotor extends AjustesEntrada {
  /** Ventana que junta los ataques de un mismo acorde, 20–80 ms. */
  ventana: number;
}
export const AJUSTES_MOTOR: AjustesMotor = { ...AJUSTES_ENTRADA, ventana: 30 };

/** Esperas en ms, contadas desde el cierre de la ventana. */
export const ESPERA = {
  /** Ligado: los dedos del acorde anterior aún no sueltan. */
  ligado: 120,
  /** Una sola voz cambió hacia un acorde menos obvio, o solo se movió el bajo. */
  unaVoz: 90,
  /** Nota añadida sobre un acorde intacto: puede ser de paso. */
  anadida: 280,
  /** Una nota que llega así de pronto es del mismo acorde, tocado rodado. */
  rodado: 120,
  quinta: 180,
  incierto: 250,
  /** Nota sola después de haber acordes: puede ser melodía. */
  notaSola: 400,
  /** Aislamiento exigido en «Dar el tono» para saber que fue una nota y no un acorde rodado. */
  tono: 350,
  /** Sin ninguna nota del acorde sonando, pasa a «Anterior». */
  anterior: 1200,
} as const;

/** Lo que solo ve el líder en su monitor. */
export interface MonitorLider {
  sonando: NotaSonando[];
  pedal: boolean;
  alternativas: CandidataClave[];
  claveAuto: Tonalidad | null;
  otrasLecturas: Acorde[];
}

interface Grupo {
  inicio: number;
  ultimo: number;
  notas: Set<number>;
}
interface AcordeVigente extends Acorde {
  desde: number;
  piso: number;
  techo: number;
  arpegiado: boolean;
}

/**
 * Une notas, acordes, tonalidad y dirección del líder. No sabe nada de red,
 * pantalla ni navegador: recibe eventos y avisa cuando cambia el estado.
 */
export class Motor {
  private registro: RegistroNotas;
  private clave = new EstimadorTonalidad();
  private estado: EstadoMusical = estadoVacio();
  private ajustes: AjustesMotor;

  private grupo: Grupo | null = null;
  /** Grupo ya cerrado cuya lectura espera confirmación. */
  private pendiente: Grupo | null = null;
  private vigente: AcordeVigente | null = null;
  private ataques: { nota: number; t: number }[] = [];
  private sueltas: { nota: number; ataque: number; t: number }[] = [];
  private pedalDesde = -Infinity;
  private fijada = false;
  private ultimoTiempo: number;
  private lecturas: Lectura['candidatos'] = [];
  private candidatoTono: { nota: number; t: number } | null = null;
  private avisos = 0;
  private senales = 0;

  private cancelar: Partial<Record<'grupo' | 'espera' | 'anterior' | 'tono' | 'nota', () => void>> = {};

  constructor(
    private readonly reloj: Reloj,
    ajustes: Partial<AjustesMotor> = {},
    private readonly alCambiar: (e: EstadoMusical) => void = () => {},
  ) {
    this.ajustes = { ...AJUSTES_MOTOR, ...ajustes };
    this.registro = new RegistroNotas(this.ajustes);
    this.ultimoTiempo = reloj.ahora();
  }

  // ─── Lectura ────────────────────────────────────────────────────────────

  get actual(): EstadoMusical {
    return this.estado;
  }

  monitor(): MonitorLider {
    return {
      sonando: this.registro.sonando(),
      pedal: this.registro.pedalPisado,
      alternativas: this.clave.candidatas.slice(0, 3),
      claveAuto: this.clave.actual,
      otrasLecturas: this.lecturas.slice(1, 3).map(({ raiz, calidad, bajo }) => ({ raiz, calidad, bajo })),
    };
  }

  // ─── Entrada ────────────────────────────────────────────────────────────

  configurar(cambios: Partial<AjustesMotor>): void {
    const { ventana, ...entrada } = cambios;
    this.ajustes = { ...this.ajustes, ...cambios };
    if (ventana !== undefined) this.ajustes.ventana = Math.min(80, Math.max(20, ventana));
    if (Object.keys(entrada).length) {
      this.registro.configurar(this.ajustes);
      this.olvidarEnCurso();
      this.vencerAcorde();
    }
  }

  midi(ev: EventoMidi): void {
    const t = this.reloj.ahora();
    this.integrar(t);
    const antes = this.registro.sonando();
    const cambio = this.registro.procesar(ev, t);
    if (!cambio) return;
    if (cambio.tipo === 'ataque') this.alAtacar(cambio.nota, t);
    else {
      if (cambio.tipo === 'pedal' && cambio.pisado) this.pedalDesde = t;
      const siguen = new Set(this.registro.sonando().map((n) => n.nota));
      for (const n of antes) if (!siguen.has(n.nota)) this.sueltas.push({ nota: n.nota, ataque: n.ataque, t });
      this.sueltas = this.sueltas.filter((s) => t - s.t < 1500);
      // Soltar dedos nunca crea un acorde; solo resuelve uno que ya esperaba.
      if (this.pendiente && !this.estado.pausado) this.resolver(this.pendiente, false);
      this.vigilarSilencio();
    }
  }

  teclado(conectado: boolean, fuente: EstadoMusical['fuente'] = 'usb'): void {
    this.registro.limpiar();
    this.olvidarEnCurso();
    if (!conectado) this.vencerAcorde();
    this.publicar({ teclado: conectado ? 'conectado' : 'desconectado', fuente, incierto: false });
  }

  /** Corta notas atascadas sin perder la tonalidad. */
  silenciar(): void {
    this.registro.limpiar();
    this.olvidarEnCurso();
    this.vencerAcorde();
    this.publicar({ incierto: false });
  }

  // ─── Dirección del líder ────────────────────────────────────────────────

  darTono(activo: boolean): void {
    this.candidatoTono = null;
    this.parar('tono');
    this.publicar({ dandoTono: activo });
  }

  /** Fija una tonalidad. Sin argumento, fija la que se está mostrando. */
  fijar(k?: Tonalidad): void {
    const actual = this.estado.tonalidad;
    const nueva = k ?? (actual ? { tonica: actual.tonica, modo: actual.modo } : null);
    if (!nueva) return;
    this.fijada = true;
    const previa = actual ? { tonica: actual.tonica, modo: actual.modo } : null;
    // Fijar lo que ya se ve no es noticia; dar o corregir el tono sí se anuncia, una vez.
    const aviso = k ? { n: ++this.avisos, tipo: 'lider' as const, desde: mismaTonalidad(previa, nueva) ? null : previa, hacia: nueva } : this.estado.aviso;
    this.parar('tono');
    this.candidatoTono = null;
    this.publicar({ tonalidad: { ...nueva, estado: 'fijada' }, dandoTono: false, aviso });
  }

  automatico(): void {
    const k = this.estado.tonalidad;
    // Lo que dijo el líder es el punto de partida: hará falta evidencia para cambiarlo.
    if (this.fijada && k?.modo) this.clave.sembrar({ tonica: k.tonica, modo: k.modo });
    this.fijada = false;
    this.publicar({ tonalidad: this.claveAutomatica(), dandoTono: false });
  }

  /** Con una canción del repertorio, el tono es correcto antes de tocar y aún puede modular. */
  nuevaCancion(cancion?: { titulo: string; tonalidad: Tonalidad | null }): void {
    this.olvidarEnCurso();
    this.vigente = null;
    this.ataques = [];
    this.sueltas = [];
    this.lecturas = [];
    this.clave.reiniciar();
    this.fijada = false;
    if (cancion?.tonalidad?.modo) this.clave.sembrar(cancion.tonalidad);
    this.estado = { ...estadoVacio(this.estado.fuente, this.estado.teclado), titulo: cancion?.titulo ?? null, tonalidad: this.claveAutomatica() };
    this.alCambiar(this.estado);
  }

  /** Seña a la banda. Una parte (coro, puente…) queda a la vista hasta la siguiente. */
  senalar(id: Senal): void {
    const parte = (PARTES as readonly Senal[]).includes(id) ? (id as Parte) : this.estado.parte;
    this.publicar({ senal: { n: ++this.senales, id }, parte });
  }

  /** La banda pasa a leer una partitura, o vuelve al acorde en vivo con null. */
  ponerAtril(atril: Atril | null): void {
    this.publicar({ atril });
  }

  pausar(pausado: boolean): void {
    this.olvidarEnCurso();
    if (pausado) this.vencerAcorde();
    this.publicar({ pausado, dandoTono: false, incierto: false });
  }

  /** Recupera el contexto tras recargar la página del líder. */
  restaurar(e: EstadoMusical): void {
    this.estado = {
      ...estadoVacio(),
      ...e,
      fuente: this.estado.fuente,
      teclado: this.estado.teclado,
      dandoTono: false,
      incierto: false,
      acorde: e.acorde ? { ...e.acorde, vigente: false } : null,
    };
    this.avisos = e.aviso?.n ?? 0;
    this.senales = e.senal?.n ?? 0;
    this.fijada = e.tonalidad?.estado === 'fijada';
    if (e.tonalidad) this.clave.sembrar(e.tonalidad, e.tonalidad.estado === 'probable' ? 'probable' : 'estable');
    this.alCambiar(this.estado);
  }

  // ─── Agrupación de ataques ──────────────────────────────────────────────

  private alAtacar(nota: number, t: number): void {
    if (this.estado.pausado) return;
    this.ataques.push({ nota, t });
    this.ataques = this.ataques.filter((a) => t - a.t < 3000).slice(-24);
    this.parar('espera');
    this.parar('nota');
    this.pendiente = null;
    if (this.candidatoTono && t - this.candidatoTono.t > 0) this.candidatoTono = null;
    this.grupo ??= { inicio: t, ultimo: t, notas: new Set() };
    this.grupo.ultimo = t;
    this.grupo.notas.add(nota);
    const w = this.ajustes.ventana;
    // La ventana se renueva con cada ataque, pero nunca más del triple: un trémolo no la eterniza.
    const cierre = Math.min(t + w, this.grupo.inicio + w * 3);
    this.programar('grupo', cierre - t, () => {
      const g = this.grupo!;
      this.grupo = null;
      this.resolver(g, true);
    });
  }

  private resolver(g: Grupo, primera: boolean): void {
    this.parar('espera');
    this.pendiente = null;
    const t = this.reloj.ahora();
    if (this.estado.dandoTono) this.escucharTono(g, primera);

    const sonando = this.registro.sonando();
    const pulsadas = sonando.filter((n) => n.pulsada).map((n) => n.nota);
    if (clases(g.notas).size >= 3 && this.leerLigado(g, primera, pulsadas, sonando, t)) return;
    const frescas = new Set([...pulsadas, ...(primera ? g.notas : [])]);
    if (clases(frescas).size >= 3) this.leerBloque(g, frescas, pulsadas, sonando, t);
    else this.leerArpegio(g, frescas, sonando, t);
  }

  /** Lo recién atacado ya es un acorde completo, aunque queden dedos del anterior. */
  private leerLigado(g: Grupo, primera: boolean, pulsadas: number[], sonando: NotaSonando[], t: number): boolean {
    const viejas = pulsadas.filter((n) => !g.notas.has(n));
    if (primera && !viejas.length) return false;
    const notas = this.conBajo(g.notas, sonando, t);
    const solo = leerAcorde(notas, this.estado.tonalidad, this.vigente);
    if (!solo || solo.mejor.costo > 0.7) return false;
    if (!viejas.some((n) => !alturasDe(solo.mejor).has(pc(n)))) {
      if (viejas.some((n) => n < Math.min(...g.notas))) return false; // Hay un bajo sostenido: leer el conjunto.
      this.confirmar(solo, notas, false, t);
      return true;
    }
    const falta = ESPERA.ligado - (t - g.ultimo - this.ajustes.ventana);
    if (falta <= 0) return false;
    // El bajo nuevo ya está abajo, o queda más de un dedo viejo: es un cambio de acorde ligado y se muestra ya.
    const grave = Math.min(...g.notas);
    const ajenas = viejas.filter((n) => !alturasDe(solo.mejor).has(pc(n)));
    if (ajenas.every((n) => n > grave) || ajenas.length > 1) this.confirmar(solo, notas, false, t);
    else this.esperar(g, falta);
    return true;
  }

  /** Suficientes teclas a la vez: es un acorde en bloque. */
  private leerBloque(g: Grupo, frescas: Set<number>, pulsadas: number[], sonando: NotaSonando[], t: number): void {
    const espera = t - g.ultimo - this.ajustes.ventana;
    const notas = this.conBajo(frescas, sonando, t);
    const lectura = leerAcorde(notas, this.estado.tonalidad, this.vigente);
    if (!lectura) {
      this.dudar(g, espera);
      return;
    }
    if (this.estado.acorde?.vigente && mismoAcorde(lectura.mejor, this.vigente)) {
      this.confirmar(lectura, notas, false, t);
      return;
    }
    const demora = this.demora(lectura.mejor, g, new Set(pulsadas));
    if (demora === Infinity) return;
    if (espera < demora) this.esperar(g, demora - espera);
    else this.confirmar(lectura, notas, false, t);
  }

  /** Cuánto hay que esperar antes de creer el cambio. */
  private demora(nuevo: Acorde, g: Grupo, pulsadas: Set<number>): number {
    const v = this.vigente;
    if (!v || !this.estado.acorde?.vigente) return 0;
    const atacadas = clases(g.notas);
    if ([...alturasDe(nuevo)].every((x) => atacadas.has(x))) return 0;
    const siguen = clases(pulsadas);
    const intacto = NOTAS_DE[v.calidad].every((i) => siguen.has((v.raiz + i) % 12));
    const cambioBajo = nuevo.bajo !== v.bajo && atacadas.has(nuevo.bajo);
    if (intacto) {
      if (g.inicio - v.desde < ESPERA.rodado) return 0;
      if (cambioBajo && g.notas.size <= 2) return ESPERA.unaVoz;
      // Muy por encima del acorde es melodía, no una extensión.
      if (Math.min(...g.notas) > v.techo + 12) return Infinity;
      return ESPERA.anadida;
    }
    if (atacadas.size === 1 && (cambioBajo || !['M', 'm', '7', 'm7', 'maj7'].includes(nuevo.calidad))) return ESPERA.unaVoz;
    return 0;
  }

  /** Añade el bajo que pertenece a esta armonía aunque ya no esté bajo los dedos (pedal, vals, stride). */
  private conBajo(notas: Iterable<number>, sonando: NotaSonando[], t: number): Set<number> {
    const base = new Set(notas);
    const grave = Math.min(...base);
    const v = this.estado.acorde?.vigente ? this.vigente : null;
    const desde = this.vigente?.desde ?? -Infinity;
    // ¿Repite arriba el acorde que ya sonaba? Entonces su bajo anterior sigue valiendo.
    const repite = !!v && [...clases(base)].every((x) => alturasDe(v).has(x));
    const debajo = sonando.filter((n) => n.nota < grave && (n.ataque > desde || (repite && alturasDe(v!).has(pc(n.nota)))));
    if (debajo.length) {
      base.add(debajo[0]!.nota);
      return base;
    }
    const ultima = this.sueltas.filter((s) => s.nota < grave - 2 && s.ataque > desde && t - s.t < 600).pop();
    if (!ultima) return base;
    if (repite && alturasDe(v!).has(pc(ultima.nota))) {
      if (v!.piso < grave) base.add(v!.piso);
      return base;
    }
    if (leerAcorde(base, this.estado.tonalidad, this.vigente)?.mejor.raiz === pc(ultima.nota)) base.add(ultima.nota);
    return base;
  }

  /** Pocas teclas a la vez: arpegio, bajo suelto, quinta o melodía. */
  private leerArpegio(g: Grupo, frescas: Set<number>, sonando: NotaSonando[], t: number): void {
    const v = this.vigente;
    const viva = !!v && !!this.estado.acorde?.vigente && sonando.some((n) => alturasDe(v).has(pc(n.nota)));
    const k = this.estado.tonalidad;
    const espera = t - g.ultimo - this.ajustes.ventana;

    // 1. Lo que suena junto, contando el pedal desde que se renovó.
    const juntas = sonando.filter((n) => n.pulsada || n.ataque >= this.pedalDesde - 120);
    const alturas = juntas.map((n) => n.nota);
    if (clases(alturas).size >= 3) {
      const l = leerAcorde(alturas, k, v);
      if (l && l.mejor.costo <= 0.7) {
        if (v && viva && mismoAcorde(l.mejor, v)) return;
        const intacto = !!v && viva && NOTAS_DE[v.calidad].every((i) => clases(alturas).has((v.raiz + i) % 12));
        const obvio = ['M', 'm', 'dim', '7', 'm7', 'maj7'].includes(l.mejor.calidad);
        if (!intacto) {
          if (!obvio && espera < ESPERA.unaVoz) this.esperar(g, ESPERA.unaVoz - espera);
          else this.confirmar(l, alturas, true, t);
          return;
        }
        // Sobre un acorde en bloque sostenido por el pedal, una nota aguda es melodía.
        const agudas = Math.min(...g.notas) > v!.techo;
        if (v!.arpegiado || !agudas) {
          const demora = g.inicio - v!.desde < ESPERA.rodado ? 0 : v!.arpegiado ? ESPERA.anadida : ESPERA.anadida * 1.5;
          if (espera < demora) this.esperar(g, demora - espera);
          else this.confirmar(l, alturas, true, t);
          return;
        }
      }
    }

    // 2. Arpegio sin pedal o sin renovarlo: cuatro ataques seguidos dentro de una sola tríada.
    const seguidos = this.ataques.filter((a) => t - a.t < 1700).slice(-4);
    if (seguidos.length === 4) {
      const notas = seguidos.map((a) => a.nota);
      if (clases(notas).size === 3) {
        const l = leerAcorde(notas, k, v);
        const enBajo = !v || !viva || Math.min(...notas) <= Math.min(...sonando.map((n) => n.nota)) + 4;
        const otraRaiz = !v || !viva || l?.mejor.raiz !== v.raiz;
        if (l && ['M', 'm', 'dim'].includes(l.mejor.calidad) && enBajo && otraRaiz) {
          this.confirmar(l, notas, true, t);
          return;
        }
        if (l && viva && !otraRaiz) return;
      }
    }

    if (viva) return;
    const unicas = clases(frescas.size ? frescas : g.notas);
    if (unicas.size === 1) {
      const nota = Math.min(...(frescas.size ? frescas : g.notas));
      const mostrar = () => this.publicar({ nota, incierto: false });
      // Al empezar, la referencia sale de inmediato; más tarde, solo si se queda.
      if (!this.estado.acorde) mostrar();
      else {
        this.programar('nota', Math.max(0, ESPERA.notaSola - espera), () => {
          if (this.registro.sonando().some((n) => n.nota === nota) && !this.estado.acorde?.vigente) mostrar();
        });
      }
      return;
    }
    if (unicas.size === 2 && frescas.size) {
      const l = leerAcorde(frescas, k, v);
      if (l?.mejor.calidad === '5') {
        if (espera < ESPERA.quinta) this.esperar(g, ESPERA.quinta - espera);
        else this.confirmar(l, frescas, false, t);
      }
    }
  }

  private dudar(g: Grupo, espera: number): void {
    if (espera < ESPERA.incierto) this.esperar(g, ESPERA.incierto - espera);
    else if (!this.estado.incierto) {
      const v = this.vigente;
      const siguen = clases(this.registro.sonando().filter((n) => n.pulsada).map((n) => n.nota));
      // Si el acorde vigente sigue completo bajo los dedos, lo demás es adorno.
      if (v && this.estado.acorde?.vigente && NOTAS_DE[v.calidad].every((i) => siguen.has((v.raiz + i) % 12))) return;
      this.publicar({ incierto: true, acorde: this.estado.acorde ? { ...this.estado.acorde, vigente: false } : null });
    }
  }

  private esperar(g: Grupo, ms: number): void {
    this.pendiente = g;
    this.programar('espera', Math.max(1, ms), () => this.resolver(g, false));
  }

  private confirmar(l: Lectura, notas: Iterable<number>, arpegiado: boolean, t: number): void {
    const { raiz, calidad, bajo } = l.mejor;
    const nuevo: Acorde = { raiz, calidad, bajo };
    const previo = this.estado.acorde;
    const repetido = mismoAcorde(previo, nuevo);
    this.lecturas = l.candidatos;
    this.parar('anterior');
    this.parar('nota');
    if (repetido && previo!.vigente && !this.estado.incierto) {
      if (this.vigente) this.vigente.desde = t;
      this.vigilarSilencio();
      return;
    }
    // Do → Do7 en el mismo gesto rodado no deja rastro en el historial.
    const completa = !!this.vigente && previo?.vigente && previo.raiz === raiz && t - this.vigente.desde < 250;
    const historial =
      previo && !repetido && !completa ? [{ raiz: previo.raiz, calidad: previo.calidad, bajo: previo.bajo }, ...this.estado.historial].slice(0, 3) : this.estado.historial;
    this.vigente = { ...nuevo, desde: t, piso: Math.min(...notas), techo: Math.max(...notas), arpegiado };
    if (!repetido) this.clave.acorde(nuevo, t / 1000);
    this.publicar({ acorde: { ...nuevo, vigente: true, confianza: l.confianza as Confianza }, incierto: false, nota: null, historial, ...this.cambioDeClave() });
    this.vigilarSilencio();
  }

  // ─── Tonalidad ──────────────────────────────────────────────────────────

  private claveAutomatica(): EstadoMusical['tonalidad'] {
    const { actual, estado } = this.clave;
    return actual && estado !== 'escuchando' ? { ...actual, estado } : null;
  }

  private cambioDeClave(): Partial<EstadoMusical> {
    if (this.fijada) return {};
    const nueva = this.claveAutomatica();
    const previa = this.estado.tonalidad;
    if (!nueva) return previa ? {} : { tonalidad: null };
    if (previa && !mismaTonalidad(previa, nueva) && previa.estado === 'estable') {
      return {
        tonalidad: nueva,
        aviso: { n: ++this.avisos, tipo: 'modulacion', desde: { tonica: previa.tonica, modo: previa.modo }, hacia: { tonica: nueva.tonica, modo: nueva.modo } },
      };
    }
    return { tonalidad: nueva };
  }

  /** Acumula cuánto sonó cada clase; octavas duplicadas y notas largas pesan poco. */
  private integrar(t: number): void {
    const dt = (t - this.ultimoTiempo) / 1000;
    if (dt <= 0) return;
    if (!this.estado.pausado) {
      const pesos = new Array<number>(12).fill(0);
      this.registro.sonando().forEach((n, i) => {
        const edad = (this.ultimoTiempo - n.ataque) / 1000;
        const w = Math.exp(-Math.max(0, edad) / 1.2) * (n.pulsada ? 1 : 0.5) * (i === 0 ? 1.3 : 1);
        const x = pc(n.nota);
        pesos[x] = pesos[x]! === 0 ? w : Math.max(pesos[x]!, w) + 0.2 * Math.min(pesos[x]!, w);
      });
      // Una nota larga no debe seguir sumando con el peso de su ataque.
      this.clave.sumar(pesos, Math.min(dt, 1.2));
    }
    this.ultimoTiempo = t;
  }

  // ─── Dar el tono ────────────────────────────────────────────────────────

  private escucharTono(g: Grupo, primera: boolean): void {
    if (!primera) return;
    const pulsadas = this.registro.sonando().filter((n) => n.pulsada).map((n) => n.nota);
    const notas = clases(g.notas).size >= 3 ? g.notas : new Set([...g.notas, ...pulsadas]);
    const distintas = clases(notas);
    if (distintas.size === 1) {
      const nota = Math.min(...notas);
      this.candidatoTono = { nota, t: g.ultimo };
      this.programar('tono', ESPERA.tono, () => {
        if (this.candidatoTono?.nota === nota && this.estado.dandoTono) this.fijar({ tonica: pc(nota), modo: null });
      });
      return;
    }
    this.parar('tono');
    this.candidatoTono = null;
    if (distintas.size === 3) {
      const l = leerAcorde(notas);
      if (l && (l.mejor.calidad === 'M' || l.mejor.calidad === 'm')) {
        this.fijar({ tonica: l.mejor.raiz, modo: l.mejor.calidad === 'M' ? 'mayor' : 'menor' });
      }
    }
  }

  // ─── Silencio y limpieza ────────────────────────────────────────────────

  private vigilarSilencio(): void {
    const v = this.estado.acorde?.vigente ? this.vigente : null;
    if (!v && !this.estado.incierto) return;
    const sonando = this.registro.sonando();
    if (v ? sonando.some((n) => alturasDe(v).has(pc(n.nota))) : sonando.length > 0) {
      this.parar('anterior');
      return;
    }
    if (this.cancelar.anterior) return;
    this.programar('anterior', ESPERA.anterior, () => {
      this.vencerAcorde();
      const quedan = this.registro.sonando().map((n) => n.nota);
      if (clases(quedan).size === 1) this.publicar({ nota: quedan[0]!, incierto: false });
      else if (!quedan.length) this.publicar({ incierto: false });
    });
  }

  private vencerAcorde(): void {
    this.parar('anterior');
    if (this.estado.acorde?.vigente) this.publicar({ acorde: { ...this.estado.acorde, vigente: false } });
  }

  private olvidarEnCurso(): void {
    for (const k of ['grupo', 'espera', 'tono', 'nota', 'anterior'] as const) this.parar(k);
    this.grupo = null;
    this.pendiente = null;
    this.candidatoTono = null;
  }

  private programar(cual: keyof Motor['cancelar'], ms: number, fn: () => void): void {
    this.parar(cual);
    this.cancelar[cual] = this.reloj.en(ms, () => {
      delete this.cancelar[cual];
      fn();
    });
  }

  private parar(cual: keyof Motor['cancelar']): void {
    this.cancelar[cual]?.();
    delete this.cancelar[cual];
  }

  private publicar(cambios: Partial<EstadoMusical>): void {
    const claves = Object.keys(cambios) as (keyof EstadoMusical)[];
    if (claves.every((k) => JSON.stringify(cambios[k]) === JSON.stringify(this.estado[k]))) return;
    this.estado = { ...this.estado, ...cambios };
    this.alCambiar(this.estado);
  }
}
