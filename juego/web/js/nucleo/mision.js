// Reglas de la Operación: dos equipos compiten por núcleos; gana quien asegure dos y salga con su gente.
export const ROLES = {
  apoyo: { nombre: 'Apoyo', ventaja: 'Lleva más munición y comparte el doble', limite: 'Se cansa antes', reserva: 1.6, compartir: 2, aguante: 0.75 },
  reconocimiento: { nombre: 'Reconocimiento', ventaja: 'Sus marcas duran más y hace menos ruido', limite: 'Resiste menos daño', marca: 2, sigilo: 0.6, resistencia: 0.85 },
  tecnico: { nombre: 'Técnico', ventaja: 'Extrae núcleos en la mitad de tiempo', limite: 'Lleva menos munición', extraer: 2, reserva: 0.7 },
  rescate: { nombre: 'Rescate', ventaja: 'Levanta y traslada más rápido; un botiquín extra', limite: 'Arma menos estable', asistir: 1.7, cargar: 1.35, botiquines: 3, dispersion: 1.3 },
  movilidad: { nombre: 'Movilidad', ventaja: 'Más rápido y con más aguante', limite: 'Un solo botiquín', velocidad: 1.1, aguante: 1.4, botiquines: 1 },
  proteccion: { nombre: 'Protección', ventaja: 'Resiste más daño', limite: 'Más lento y ruidoso', resistencia: 1.3, velocidad: 0.9, sigilo: 1.3 },
};
const BASE = { reserva: 1, compartir: 1, aguante: 1, marca: 1, sigilo: 1, resistencia: 1, extraer: 1, asistir: 1, cargar: 1, botiquines: 2, dispersion: 1, velocidad: 1 };
export const rol = (id) => ({ ...BASE, ...(ROLES[id] || {}) });

export const PUNTOS = { nucleo: 300, asistencia: 150, traslado: 100, extraido: 200, compartir: 40, marca: 15, eliminacion: 20, juegoLimpio: 60 };
export const NECESARIOS = 2, EXTRACCION = 8;

export class Mision {
  constructor({ nucleos, azar = Math.random }) {
    this.nucleos = nucleos.map((n, i) => ({ ...n, id: 'ABC'[i], dueno: null, avance: { alfa: 0, rival: 0 } }));
    this.puntos = {}; this.conteo = {}; this.t = 0; this.fin = null; this.salida = 0;
    // El orden y el momento de los eventos cambian en cada partida
    const e = ['tormenta', 'apagon', 'refuerzo'].sort(() => azar() - 0.5);
    this.eventos = e.map((tipo, i) => ({ tipo, t: 50 + i * 75 + azar() * 40, hecho: false }));
  }
  sumar(tipo, n = 1) { this.conteo[tipo] = (this.conteo[tipo] || 0) + n; this.puntos[tipo] = (this.puntos[tipo] || 0) + PUNTOS[tipo] * n; }
  get total() { return Object.values(this.puntos).reduce((a, b) => a + b, 0); }
  asegurados(eq) { return this.nucleos.filter((n) => n.dueno === eq).length; }
  extraer(nucleo, equipo, dt, rapidez = 1) {
    if (nucleo.dueno || this.fin) return false;
    nucleo.avance[equipo] += (dt * rapidez) / (equipo === 'alfa' ? 7 : 16);
    if (nucleo.avance[equipo] < 1) return false;
    nucleo.dueno = equipo;
    if (equipo === 'alfa') this.sumar('nucleo');
    return true;
  }
  // presentes: compañeros dentro de la zona (también los trasladados); vivos: cuántos quedan
  paso(dt, { presentes, vivos, jugadorFuera, equipoCaido }) {
    if (this.fin) return [];
    this.t += dt;
    if (jugadorFuera) this.fin = { ganada: false, motivo: 'Quedaste fuera de combate' };
    else if (equipoCaido) this.fin = { ganada: false, motivo: 'Todo el equipo cayó' };
    else if (this.asegurados('rival') >= NECESARIOS) this.fin = { ganada: false, motivo: 'El otro equipo aseguró dos núcleos' };
    else if (this.asegurados('alfa') >= NECESARIOS && presentes > 0) {
      this.salida += dt * (presentes >= vivos ? 2 : 1); // salir juntos es más rápido
      if (this.salida >= EXTRACCION) {
        this.sumar('extraido', presentes);
        this.fin = { ganada: true, motivo: presentes >= vivos ? 'Salieron todos' : 'Extracción incompleta: alguien quedó atrás' };
      }
    } else this.salida = Math.max(0, this.salida - dt);
    return this.eventos.filter((e) => !e.hecho && this.t >= e.t && (e.hecho = true)).map((e) => e.tipo);
  }
}

export const nivel = (xp) => Math.floor(Math.sqrt(xp / 250)) + 1;
export const xpDeNivel = (n) => 250 * (n - 1) ** 2;
