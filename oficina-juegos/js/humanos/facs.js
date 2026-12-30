// Motor facial: emociones descritas con unidades de acción (FACS), microexpresiones, visemas del español y ciclo de la mirada. Sin dependencias.
const lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mez = (a, b, t) => a + (b - a) * t, suave = (t) => t * t * (3 - 2 * t);
export const EXPRESIONES = ['browDown_L', 'browDown_R', 'browInnerUp_L', 'browInnerUp_R', 'browOuterUp_L', 'browOuterUp_R', 'cheekPuff_L', 'cheekPuff_R', 'cheekSquint_L', 'cheekSquint_R', 'eyeBlink_L', 'eyeBlink_R', 'eyeLookDown_L', 'eyeLookDown_R', 'eyeLookIn_L', 'eyeLookIn_R', 'eyeLookOut_L', 'eyeLookOut_R', 'eyeLookUp_L', 'eyeLookUp_R', 'eyeSquint_L', 'eyeSquint_R', 'eyeWide_L', 'eyeWide_R', 'jawForward', 'jawLeft', 'jawOpen', 'jawRight', 'mouthClose', 'mouthDimple_L', 'mouthDimple_R', 'mouthFrown_L', 'mouthFrown_R', 'mouthFunnel', 'mouthLeft', 'mouthLowerDown_L', 'mouthLowerDown_R', 'mouthPress_L', 'mouthPress_R', 'mouthPucker', 'mouthRight', 'mouthRollLower', 'mouthRollUpper', 'mouthShrugLower', 'mouthShrugUpper', 'mouthSmile_L', 'mouthSmile_R', 'mouthStretch_L', 'mouthStretch_R', 'mouthUpperUp_L', 'mouthUpperUp_R', 'noseSneer_L', 'noseSneer_R'];
const INDICE = Object.fromEntries(EXPRESIONES.map((n, i) => [n, i]));
// Unidad de acción -> formas de mezcla
export const UA = { 1: { browInnerUp: 1 }, 2: { browOuterUp: 1 }, 4: { browDown: 1 }, 5: { eyeWide: 1 }, 6: { cheekSquint: 1 }, 7: { eyeSquint: 1 }, 9: { noseSneer: 1 }, 10: { mouthUpperUp: 1 }, 12: { mouthSmile: 1 }, 14: { mouthDimple: 1 }, 15: { mouthFrown: 1 }, 16: { mouthLowerDown: 1 }, 17: { mouthShrugLower: 1 }, 18: { mouthPucker: 1 }, 20: { mouthStretch: 1 }, 22: { mouthFunnel: 1 }, 23: { mouthPress: 0.6, mouthRollLower: 0.35, mouthRollUpper: 0.35 }, 24: { mouthPress: 1 }, 26: { jawOpen: 0.35 }, 28: { mouthRollLower: 0.8, mouthRollUpper: 0.6 }, 43: { eyeBlink: 1 } };
// Intensidades moderadas a propósito: una cara en reposo social rara vez pasa de 0,6
export const EMOCIONES = {
  neutra: {}, alegria: { 6: 0.55, 12: 0.6, 7: 0.15, 26: 0.12 }, tristeza: { 1: 0.65, 4: 0.3, 15: 0.5, 17: 0.3, 43: 0.14 }, miedo: { 1: 0.6, 2: 0.4, 4: 0.35, 5: 0.6, 20: 0.4, 26: 0.35 }, sorpresa: { 1: 0.7, 2: 0.7, 5: 0.5, 26: 0.7 },
  concentracion: { 4: 0.42, 7: 0.42, 23: 0.35 }, preocupacion: { 1: 0.5, 4: 0.42, 15: 0.22, 24: 0.25 }, cansancio: { 43: 0.3, 1: 0.18, 15: 0.16, 26: 0.1 }, frustracion: { 4: 0.6, 7: 0.35, 10: 0.2, 24: 0.45, 14: 0.25 }, confianza: { 12: 0.24, 14: 0.24, 2: 0.12, 7: 0.14 }, estres: { 4: 0.45, 5: 0.22, 7: 0.25, 20: 0.28, 23: 0.35 }, dolor: { 4: 0.75, 6: 0.65, 7: 0.7, 9: 0.45, 10: 0.45, 20: 0.35, 26: 0.35, 43: 0.3 },
};
// Asimetría propia de cada persona: nadie mueve igual los dos lados
export function pesosDe(emocion, fuerza = 1, sesgo = 0, o = new Float32Array(53)) {
  for (const [ua, k] of Object.entries(EMOCIONES[emocion] || {})) for (const [n, w] of Object.entries(UA[ua])) { const v = k * w * fuerza; if (n in INDICE) o[INDICE[n]] += v; else { const s = +ua % 2 ? sesgo : -sesgo; o[INDICE[n + '_L']] += v * (1 - s); o[INDICE[n + '_R']] += v * (1 + s); } } return o;
}
// ---- voz: texto en español -> visemas con duración
const VIS = { a: { jawOpen: 0.42, mouthLowerDown: 0.2, mouthUpperUp: 0.1 }, e: { jawOpen: 0.24, mouthStretch: 0.22, mouthSmile: 0.12, mouthLowerDown: 0.16 }, i: { jawOpen: 0.12, mouthStretch: 0.28, mouthSmile: 0.2, mouthLowerDown: 0.12 }, o: { jawOpen: 0.28, mouthFunnel: 0.42, mouthPucker: 0.22 }, u: { jawOpen: 0.14, mouthPucker: 0.6, mouthFunnel: 0.22 }, m: { mouthClose: 0.03, mouthPress: 0.4, mouthRollLower: 0.25, mouthRollUpper: 0.2 }, f: { jawOpen: 0.06, mouthRollLower: 0.45, mouthUpperUp: 0.18 }, l: { jawOpen: 0.18, mouthLowerDown: 0.12 }, s: { jawOpen: 0.05, mouthStretch: 0.2, mouthLowerDown: 0.2, mouthUpperUp: 0.1 }, k: { jawOpen: 0.16, mouthStretch: 0.06 }, ch: { jawOpen: 0.08, mouthFunnel: 0.35, mouthPucker: 0.12 }, _: {} };
const LETRA = { a: 'a', e: 'e', i: 'i', y: 'i', o: 'o', u: 'u', w: 'u', m: 'm', b: 'm', p: 'm', v: 'm', f: 'f', l: 'l', n: 'l', d: 'l', t: 'l', r: 'l', s: 's', z: 's', c: 'k', k: 'k', q: 'k', g: 'k', j: 'k', x: 's' };
export function visemas(texto, ritmo = 1) {
  const t = texto.toLowerCase().replace(/ñ/g, 'n').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/qu(?=[ei])/g, 'k').replace(/gu(?=[ei])/g, 'g').replace(/h(?!)/g, ''), o = []; let r = 0.06; const pon = (v, d) => { d /= ritmo; const u = o[o.length - 1]; if (u && u.v === v) u.d += d * 0.6; else o.push({ v, t: 0, d }); };
  for (let i = 0; i < t.length; i++) { const c = t[i], s = t[i + 1]; if ((c === 'c' && s === 'h') || (c === 'l' && s === 'l')) { pon('ch', 0.09); i++; } else if (c === 'c' && 'ei'.includes(s ?? '-')) pon('s', 0.08); else if (LETRA[c]) pon(LETRA[c], 'aeiou'.includes(c) ? 0.095 : 0.06); else if ('.,;:!?…'.includes(c)) pon('_', 0.2); else if (c === ' ') r = 0.02; }
  let a = 0.04; for (const x of o) { x.t = a; a += x.d; } return { lista: o, dura: a + 0.08 };
}
// Coarticulación: cada visema invade a sus vecinos con una campana
export function boca(voz, t, o) { if (!voz || t > voz.dura) return 0; let e = 0; for (const x of voz.lista) { const c = x.t + x.d / 2, an = x.d * 0.5 + 0.055, d = Math.abs(t - c) / an; if (d >= 1) continue; const w = suave(1 - d); if (x.v !== '_') e = Math.max(e, w); for (const [n, k] of Object.entries(VIS[x.v])) if (n in INDICE) o[INDICE[n]] += k * w; else { o[INDICE[n + '_L']] += k * w * 0.97; o[INDICE[n + '_R']] += k * w * 1.03; } } return e; }

const normal = (r) => Math.sqrt(-2 * Math.log(1 - r() * 0.999)) * Math.cos(6.283 * r());
// Estado de una cara. azar inyectable para poder probarla.
export class Cara {
  constructor({ azar = Math.random, sesgo = (azar() - 0.5) * 0.36, base = 'neutra' } = {}) { Object.assign(this, { azar, sesgo, base, t: azar() * 9, w: new Float32Array(53), meta: new Float32Array(53), emocion: base, fuerza: 1, micro: null, sigMicro: 3 + azar() * 6, voz: null, tv: 0, x: 0, y: 0, ox: 0, oy: 0, fx: 0, fy: 0, salto: 0, des: 0.5, ini: 0, durS: 0.03, parp: 1 + azar() * 3, cierre: 0, pupila: 0.5, verg: 0, cabX: 0, cabY: 0, desv: 0, desvT: 1 }); }
  hablar(texto, ritmo = 1) { this.voz = visemas(texto, ritmo); this.tv = 0; return this.voz.dura; }
  get habla() { return !!this.voz; }
  // e: { emocion, fuerza, yaw, pitch (hacia el foco, rad), dist (m), dolor, esfuerzo, fatiga, caido, fuera, alerta, luz 0..1, resp (fase respiratoria 0..1) }
  paso(e, dt) {
    const r = this.azar, m = this.meta; this.t += dt; m.fill(0); const vivo = !e.fuera; let em = e.emocion || this.base, f = e.fuerza ?? 1;
    if (vivo) { pesosDe(em, f, this.sesgo, m); if (e.dolor > 0.02) pesosDe('dolor', lim(e.dolor), this.sesgo, m); if (e.fatiga > 0.25) pesosDe('cansancio', e.fatiga * 0.8, this.sesgo, m); }
    // Microexpresión: 1/25 a 1/5 s, de baja intensidad, que se escapa entre expresiones
    if (vivo && !this.micro && (this.sigMicro -= dt) <= 0) { const L = ['preocupacion', 'miedo', 'tristeza', 'confianza', 'sorpresa', 'frustracion']; this.micro = { k: L[Math.floor(r() * L.length)], t: 0, d: 0.12 + r() * 0.2, f: 0.16 + r() * 0.2 }; this.sigMicro = 4 + r() * 9; } if (this.micro) { const q = this.micro; q.t += dt; if (q.t > q.d) this.micro = null; else pesosDe(q.k, q.f * Math.sin((Math.PI * q.t) / q.d), this.sesgo, m); }
    // Tono muscular: nunca del todo quieta
    if (vivo) for (const [i, a, v] of [[0, 0.02, 0.31], [2, 0.035, 0.23], [4, 0.03, 0.19], [20, 0.035, 0.27], [45, 0.02, 0.13], [37, 0.03, 0.17]]) { const n = Math.max(0, Math.sin(this.t * v * 6.28 + i) + 0.6 * Math.sin(this.t * v * 11.3 + i * 2)) * a; m[i] += n; m[i + 1] += n * (1 + this.sesgo); }
    if (this.voz) { this.tv += dt; const h = boca(this.voz, this.tv, m); m[INDICE.browInnerUp_L] += 0.12 * h * Math.max(0, Math.sin(this.tv * 3.1)); m[INDICE.browOuterUp_R] += 0.1 * h * Math.max(0, Math.sin(this.tv * 2.3 + 1)); if (this.tv > this.voz.dura) this.voz = null; }
    else m[INDICE.jawOpen] += e.fuera ? 0.16 : e.caido ? 0.12 + 0.05 * Math.sin(this.t * 2.2) : 0.2 * (e.esfuerzo || 0) * (0.65 + 0.35 * Math.sin((e.resp ?? this.t * 0.6) * 6.283));
    if (vivo && e.esfuerzo > 0.2) { const h = 0.3 * e.esfuerzo * Math.max(0, Math.sin((e.resp ?? this.t * 0.6) * 6.283)); m[INDICE.noseSneer_L] += h; m[INDICE.noseSneer_R] += h; }
    this.mirada(e, dt, vivo);
    // Parpadeo: 75 ms para cerrar, 160 para abrir; hablar y los giros grandes lo adelantan, la concentración lo retrasa
    if ((this.parp -= dt * (this.voz ? 1.5 : em === 'concentracion' ? 0.6 : 1)) <= 0 && vivo) { this.parp = 1.4 - Math.log(1 - r() * 0.98) * 2.6; this.cierre = 0.235; if (r() < 0.12) this.parp = 0.32; } this.cierre = Math.max(0, this.cierre - dt); const b = this.cierre > 0.16 ? suave((0.235 - this.cierre) / 0.075) : suave(this.cierre / 0.16), caida = e.fuera ? 0.82 : e.caido ? 0.34 : 0.04, baja = Math.max(0, -this.y);
    for (let s = 0; s < 2; s++) { const k = INDICE.eyeBlink_L + s; m[k] = lim(Math.max(b * (1 - 0.04 * s), m[k] + caida) * (1 - 0.35 * Math.max(0, m[INDICE.eyeWide_L + s]))); m[INDICE.eyeLookDown_L + s] = lim(baja * 1.7); m[INDICE.eyeLookUp_L + s] = lim(Math.max(0, this.y) * 1.9); } const h = lim(Math.abs(this.x) * 1.4); if (this.x > 0) { m[INDICE.eyeLookOut_L] = m[INDICE.eyeLookIn_R] = h; } else { m[INDICE.eyeLookIn_L] = m[INDICE.eyeLookOut_R] = h; }
    // Cada músculo tiene su velocidad: la boca es más rápida que las cejas; los párpados siguen su propia curva
    for (let i = 0; i < 53; i++) { const v = lim(m[i]); if (i >= 10 && i < 20) this.w[i] = i < 12 ? v : mez(this.w[i], v, 1 - Math.exp(-45 * dt)); else this.w[i] = mez(this.w[i], v, 1 - Math.exp(-(i < 6 ? 9 : i >= 24 ? (this.voz ? 26 : 11) : 12) * dt)); }
    // Pupila: contrae en ~0,3 s y dilata en segundos; la tensión la abre
    const p = lim(0.82 - 0.75 * (e.luz ?? 0.6) + 0.16 * (em === 'miedo' || em === 'estres' ? f : 0) + 0.012 * Math.sin(this.t * 1.7) + 0.01 * Math.sin(this.t * 2.9), 0.05, 1); this.pupila = mez(this.pupila, p, 1 - Math.exp(-(p < this.pupila ? 6 : 0.9) * dt)); return this.w;
  }
  mirada(e, dt, vivo) {
    const r = this.azar, foco = e.yaw != null; if (!vivo) return; let tx = foco ? e.yaw : 0, ty = foco ? e.pitch : 0;
    // Nadie sostiene la mirada sin parar: la aparta un momento y vuelve
    if ((this.desvT -= dt) <= 0) { const fuera = this.desv === 0 && !e.alerta && r() < 0.55; this.desv = fuera ? (r() < 0.5 ? -1 : 1) : 0; this.desvY = fuera ? (r() - 0.6) * 0.16 : 0; this.desvT = fuera ? 0.5 + r() * 1.1 : 1.6 + r() * 3.4; } tx += this.desv * 0.22; ty += this.desv ? this.desvY : 0; if (e.caido) { tx *= 0.4; ty = ty * 0.4 + 0.08; }
    // Fijación entre los dos ojos y la boca del interlocutor, o barrido del entorno
    if ((this.salto -= dt) <= 0) { const a = foco ? 0.03 : e.alerta ? 0.2 : 0.13; this.ox = foco ? [-0.028, 0.028, 0][Math.floor(r() * 3)] * Math.min(1.6, 1 / Math.max(0.6, e.dist || 1)) : normal(r) * a; this.oy = foco ? (r() < 0.25 ? -0.05 : 0.005) : normal(r) * a * 0.45; this.salto = (e.alerta ? 0.18 : 0.28) - Math.log(1 - r() * 0.98) * (foco ? 0.45 : 0.32); } tx = lim(tx + this.ox, -0.6, 0.6); ty = lim(ty + this.oy, -0.45, 0.36);
    // Sacudida: secuencia principal, duración 21 ms + 2,2 ms por grado; el parpadeo acompaña a las grandes
    const am = Math.hypot(tx - this.fx, ty - this.fy); if (am > 0.012 && this.ini >= 1) { this.x0 = this.x; this.y0 = this.y; this.fx = tx; this.fy = ty; this.ini = 0; this.durS = 0.021 + 0.0022 * am * 57.3; if (am > 0.35 && r() < 0.6) this.parp = 0; } if (this.ini < 1) { this.ini = Math.min(1, this.ini + dt / this.durS); const q = suave(this.ini); this.x = mez(this.x0 ?? 0, this.fx, q); this.y = mez(this.y0 ?? 0, this.fy, q); }
    // Deriva y microsacudidas (menos de medio grado)
    this.derX = (this.derX || 0) + normal(r) * 0.0016 * Math.sqrt(dt * 60); this.derY = (this.derY || 0) + normal(r) * 0.0012 * Math.sqrt(dt * 60); if (Math.hypot(this.derX, this.derY) > 0.0065) { this.derX *= -0.25; this.derY *= -0.25; }
    // La cabeza acompaña con retraso las miradas laterales; los ojos convergen con la distancia
    const c = 1 - Math.exp(-3.2 * dt); this.cabX = mez(this.cabX, foco ? lim(e.yaw * 0.55, -0.5, 0.5) : this.fx * 0.3, c); this.cabY = mez(this.cabY, foco ? lim(e.pitch * 0.45, -0.3, 0.3) : this.fy * 0.25, c); this.verg = mez(this.verg, foco ? Math.atan(0.032 / Math.max(0.25, e.dist || 9)) : 0.006, 1 - Math.exp(-14 * dt));
  }
}
// Emoción que corresponde a la situación del personaje en el juego
export function animo({ dolor = 0, fatiga = 0, alerta = false, bajoFuego = false, asistiendo = false, companeroCaido = false, celebra = false, vitalidad = 1, tormenta = 0 } = {}) {
  if (celebra) return ['alegria', 0.8]; if (dolor > 0.5) return ['dolor', 0.4]; if (companeroCaido) return ['preocupacion', 0.95]; if (bajoFuego) return vitalidad < 0.5 ? ['miedo', 0.75] : ['estres', 0.95]; if (asistiendo) return ['concentracion', 0.95]; if (alerta) return ['concentracion', 0.8]; if (vitalidad < 0.45) return ['preocupacion', 0.7]; if (fatiga > 0.6) return ['cansancio', 0.9]; if (tormenta > 0.6) return ['preocupacion', 0.4]; return ['neutra', 1];
}
