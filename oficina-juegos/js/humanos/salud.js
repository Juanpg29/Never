// Salud por regiones. Abstracción de juego: los números buscan equilibrio, no realidad médica.
export const REGIONES = ['cabeza', 'torso', 'brazoI', 'brazoD', 'manoI', 'manoD', 'piernaI', 'piernaD'];
export const ESTADOS = ['Saludable', 'Lesionado', 'Movilidad reducida', 'Incapacitado', 'Eliminado'];
export const [SALUDABLE, LESIONADO, REDUCIDO, INCAPACITADO, ELIMINADO] = [0, 1, 2, 3, 4];

const FACTOR = { cabeza: 2, torso: 1, brazoI: 1.1, brazoD: 1.1, manoI: 1.5, manoD: 1.5, piernaI: 1.05, piernaD: 1.05 };
const CRITICO = 95; // un solo golpe vital de esta magnitud elimina sin pasar por incapacitación
const TIEMPO_CAIDO = 60;
const lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const falta = (v, desde) => lim((desde - v) / desde); // 0 = sana, 1 = inutilizada

export class Salud {
  constructor({ resistencia = 1, aguante = 1 } = {}) {
    this.resistencia = resistencia;
    this.aguante = aguante;
    this.r = Object.fromEntries(REGIONES.map((k) => [k, 100]));
    this.techo = Object.fromEntries(REGIONES.map((k) => [k, 100])); // cada lesión grave deja huella
    this.fatiga = 0;
    this.conmocion = 0;
    this.caido = false;
    this.fuera = false;
    this.tiempo = TIEMPO_CAIDO;
  }

  get activo() { return !this.caido && !this.fuera; }

  get estado() {
    if (this.fuera) return ELIMINADO;
    if (this.caido) return INCAPACITADO;
    if (Math.min(this.r.piernaI, this.r.piernaD) < 50) return REDUCIDO;
    return REGIONES.some((k) => this.r[k] < 85) ? LESIONADO : SALUDABLE;
  }

  recibir(region, cantidad) {
    if (!(region in this.r) || !(cantidad > 0) || this.fuera) return this.estado;
    const golpe = (cantidad * FACTOR[region]) / this.resistencia;
    if (this.caido) {
      this.tiempo -= golpe * 0.25;
      if (this.tiempo <= 0) this.fuera = true;
      return this.estado;
    }
    const sobra = Math.max(0, golpe - this.r[region]);
    this.r[region] = Math.max(0, this.r[region] - golpe);
    if (this.r[region] < 40) this.techo[region] = Math.min(this.techo[region], 75);
    this.conmocion = lim(this.conmocion + golpe / 120);
    const vital = region === 'cabeza' || region === 'torso';
    if (!vital && sobra > 0) this.r.torso = Math.max(0, this.r.torso - sobra * 0.4);
    if (vital && golpe >= CRITICO) this.fuera = true;
    else if (this.r.cabeza <= 0 || this.r.torso <= 0) { this.caido = true; this.tiempo = TIEMPO_CAIDO; }
    return this.estado;
  }

  // Un compañero levanta a un incapacitado. Con botiquín se recupera más; nunca por completo.
  levantar(conBotiquin = false) {
    if (!this.caido || this.fuera) return false;
    this.caido = false;
    this.conmocion = 0.5;
    for (const k of ['cabeza', 'torso']) {
      this.techo[k] = Math.max(35, this.techo[k] - 20);
      this.r[k] = Math.min(this.techo[k], Math.max(this.r[k], conBotiquin ? 55 : 28));
    }
    if (conBotiquin) for (const k of REGIONES) this.r[k] = Math.min(this.techo[k], Math.max(this.r[k], 45));
    return true;
  }

  get curable() { return this.activo && REGIONES.some((k) => this.r[k] < this.techo[k] - 1); }

  usarBotiquin(potencia = 1) {
    if (!this.curable) return false;
    for (const k of REGIONES) this.r[k] = Math.min(this.techo[k], this.r[k] + 35 * potencia);
    return true;
  }

  // esfuerzo: 0 quieto, 1 corriendo con carga
  paso(dt, esfuerzo = 0, asistido = false) {
    if (this.fuera) return;
    if (this.caido) {
      if (!asistido) this.tiempo -= dt;
      if (this.tiempo <= 0) this.fuera = true;
      return;
    }
    const pecho = falta(this.r.torso, 80);
    if (esfuerzo > 0.5) this.fatiga = lim(this.fatiga + (dt * esfuerzo * (0.075 + 0.08 * pecho)) / this.aguante);
    else this.fatiga = lim(this.fatiga - dt * (0.13 - 0.07 * pecho));
    this.conmocion = lim(this.conmocion - dt * 0.22);
  }

  // Lo que el cuerpo puede hacer ahora mismo. Animación, cámara, sonido e IA leen solo esto.
  capacidades() {
    const r = this.r;
    const cojeraI = falta(r.piernaI, 75), cojeraD = falta(r.piernaD, 75);
    const brazoI = falta(r.brazoI, 75), brazoD = falta(r.brazoD, 75);
    const manoI = Math.max(falta(r.manoI, 75), brazoI * 0.6), manoD = Math.max(falta(r.manoD, 75), brazoD * 0.6);
    const pecho = falta(r.torso, 80), cabeza = falta(r.cabeza, 80);
    const peor = Math.max(cojeraI, cojeraD), otra = Math.min(cojeraI, cojeraD);
    const manosUtiles = (manoI < 0.7 ? 1 : 0) + (manoD < 0.7 ? 1 : 0);
    return {
      cojeraI, cojeraD, brazoI, brazoD, manoI, manoD, pecho, cabeza, manosUtiles,
      velocidad: this.activo ? lim(1 - 0.5 * peor - 0.25 * otra - 0.12 * pecho - 0.1 * this.fatiga, 0.2) : 0,
      puedeCorrer: this.activo && peor < 0.4 && pecho < 0.75 && this.fatiga < 0.95,
      puedeInteractuar: this.activo && manosUtiles > 0,
      puedeTrasladar: this.activo && manosUtiles > 0 && peor < 0.8,
      manejo: lim(1 - 0.35 * manoI - 0.35 * manoD - 0.1 * cabeza, 0.25), // rapidez de manos
      temblor: lim(0.06 + 0.55 * Math.max(brazoI, brazoD, manoD * 0.8) + 0.35 * this.fatiga + 0.5 * this.conmocion),
      equilibrio: lim(1 - 0.5 * peor - 0.4 * cabeza - 0.3 * this.conmocion),
      respiracion: lim(0.15 + 0.7 * this.fatiga + 0.4 * pecho),
      percepcion: lim(1 - 0.5 * cabeza - 0.35 * this.conmocion),
      encorvado: lim(0.7 * pecho + 0.25 * this.fatiga + 0.2 * peor),
      dolor: lim(0.5 * this.conmocion + 0.5 * Math.max(peor, pecho, cabeza, brazoI, brazoD)),
    };
  }
}
