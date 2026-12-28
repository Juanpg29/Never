// Sonido del valle: todo sintetizado, sin archivos. Código propio.
// Los golpes breves se calculan una vez en memoria (con variantes) y se disparan como muestras;
// viento, arroyo, honda, aliento y música son grafos vivos. Sin WebAudio, cada método no hace nada.

const F = 44100, FV = 22050, TAU = Math.PI * 2;
const lim = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const num = (x, d = 0) => Number.isFinite(+x) && x !== null && x !== '' ? +x : d;
function azar(s) { return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------- Herramientas de cálculo sobre Float32Array ---------- */
// Filtro bicuadrático: 'pb' paso bajo, 'pa' paso alto, 'bd' banda (ganancia 1 en el centro)
class Filtro {
  constructor(tipo, f, q, sr) { this.t = tipo; this.sr = sr; this.x1 = this.x2 = this.y1 = this.y2 = 0; this.pon(f, q); }
  pon(f, q) {
    const w = TAU * lim(f, 10, this.sr * .46) / this.sr, c = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
    this.a1 = -2 * c / a0; this.a2 = (1 - al) / a0;
    if (this.t === 'pb') { this.b1 = (1 - c) / a0; this.b0 = this.b2 = this.b1 / 2; }
    else if (this.t === 'pa') { this.b1 = -(1 + c) / a0; this.b0 = this.b2 = -this.b1 / 2; }
    else { this.b0 = al / a0; this.b1 = 0; this.b2 = -this.b0; }
  }
  p(x) {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y; return y;
  }
}
const lienzo = (seg, sr = F) => new Float32Array(Math.ceil(seg * sr));
// Normaliza y suaviza los extremos para que nada chasquee
function remata(d, pico = .9, sr = F, bordes = true) {
  let m = 0, media = 0; const n = d.length;
  for (let i = 0; i < n; i++) media += d[i]; media /= n;
  const a = Math.round(sr * .0004), z = Math.min(n >> 1, Math.round(sr * .03)); // ataque de 0,4 ms: conserva el golpe
  for (let i = 0; i < n; i++) { d[i] = (d[i] - media) * (bordes ? Math.min(1, i / a, (n - 1 - i) / z) : 1); m = Math.max(m, Math.abs(d[i])); }
  const k = m > 0 ? pico / m : 0; for (let i = 0; i < n; i++) d[i] *= k;
  return d;
}
// Ráfaga de ruido filtrado con ataque y caída exponencial
function rafaga(d, r, sr, t0, { tipo = 'bd', f, f2 = f, q = 1, amp = 1, at = .002, cae = .05 }) {
  const fl = new Filtro(tipo, f, q, sr), i0 = Math.round(t0 * sr), n = Math.min(d.length - i0, Math.round((at + cae * 7) * sr));
  for (let i = 0; i < n; i++) {
    const t = i / sr; if (f2 !== f && !(i & 31)) fl.pon(f + (f2 - f) * (1 - Math.exp(-t / cae)), q);
    d[i0 + i] += fl.p(r() * 2 - 1) * amp * (t < at ? t / at : Math.exp(-(t - at) / cae));
  }
}
// Seno amortiguado con caída de tono: golpes, modos de piedra y metal, burbujas. Da la vuelta si 'vuelta'
function modo(d, sr, t0, { f, f2 = f, tf = .03, amp = 1, at = .001, cae = .1, fase = 0, vuelta = false }) {
  const i0 = Math.round(t0 * sr), n = Math.round((at + cae * 7) * sr), N = d.length; let ph = fase;
  for (let i = 0; i < n; i++) {
    const j = i0 + i; if (j >= N && !vuelta) break;
    const t = i / sr; ph += TAU * (f2 + (f - f2) * Math.exp(-t / tf)) / sr;
    d[j % N] += Math.sin(ph) * amp * (t < at ? t / at : Math.exp(-(t - at) / cae));
  }
}
const burbuja = (d, r, sr, t0, amp, vuelta) => { const f = 420 * Math.pow(6.5, r()); modo(d, sr, t0, { f, f2: f * (1.15 + r() * .5), tf: .05, amp: amp * Math.pow(420 / f, .35), at: .0025, cae: 7 / f + .004, vuelta }); };

// Voz: pulso glótico con formantes en paralelo; 'curva' es el tono en Hz por tramos
const VOC = { a: [730, 1090, 2440], e: [530, 1840, 2480], i: [290, 2250, 3000], o: [560, 850, 2410], u: [320, 850, 2240] };
function voz(d, r, sr, t0, { dur, curva, de = 'a', a = de, amp = 1, talla = 1, aire = .08, ronca = 0, trem = 0, ftrem = 8, at = .05, suelta = .12, vuelta = false }) {
  const i0 = Math.round(t0 * sr), n = Math.round(dur * sr), N = d.length, A = VOC[de], B = VOC[a];
  const fs = A.map((f, k) => new Filtro('bd', f * talla, [6, 8, 7][k], sr)), gan = [1, .62, .3];
  let ph = r(), lp = 0, f0 = curva[0], rug = 0, vib = r() * 6;
  for (let i = 0; i < n; i++) {
    const t = i / sr, u = i / n;
    if (!(i & 31)) {
      const p = u * (curva.length - 1), k = Math.min(p | 0, curva.length - 2); rug = rug * .8 + (r() * 2 - 1) * .2;
      f0 = (curva[k] + (curva[k + 1] - curva[k]) * (p - k)) * (1 + .012 * Math.sin(vib + t * 33) + rug * (.02 + ronca * .3));
      for (let j = 0; j < 3; j++) fs[j].pon((A[j] + (B[j] - A[j]) * u) * talla, [6, 8, 7][j]);
    }
    const inc = f0 / sr; ph += inc; if (ph >= 1) ph -= 1;
    let s = 1 - 2 * ph; if (ph < inc) { const x = ph / inc; s -= 1 - 2 * x + x * x; } else if (ph > 1 - inc) { const x = (ph - 1) / inc; s += 1 + 2 * x + x * x; }
    if (ronca) s *= 1 - ronca * .55 * (.5 + .5 * Math.sin(TAU * (f0 * .5) * t));
    lp += .42 * (s - lp); const e = lp + (r() * 2 - 1) * aire;
    let y = 0; for (let j = 0; j < 3; j++) y += fs[j].p(e) * gan[j];
    const env = Math.min(1, t / at, (dur - t) / suelta), j = i0 + i;
    if (j < N || vuelta) d[j % N] += y * amp * env * env * (3 - 2 * env) * (1 - trem * (.5 + .5 * Math.sin(TAU * ftrem * t)));
  }
}
// Cuerda pulsada de Karplus-Strong, afinada con retardo fraccionario y caja de madera
function cuerda(r, f, seg = 2.8) {
  const d = lienzo(seg), per = F / f - .5, n = Math.floor(per), fr = per - n, l = new Float32Array(n + 2), M = n + 2;
  const br = new Filtro('pb', Math.min(5200, f * 11), .7, F); for (let i = 0; i < M; i++) l[i] = br.p(r() * 2 - 1);
  const pl = Math.max(1, Math.round(n * .22)), ex = l.slice(); for (let i = 0; i < M; i++) l[i] = ex[i] - .8 * ex[(i + pl) % M]; // punto de pulsación
  const g = Math.pow(.001, 1 / (f * (4.6 - Math.min(2.6, f / 260)))), c1 = new Filtro('bd', 210, 3, F), c2 = new Filtro('bd', 430, 4, F);
  let w = 0, ant = 0;
  for (let i = 0; i < d.length; i++) {
    const a = l[(w - n + 2 * M) % M], b = l[(w - n - 1 + 2 * M) % M], x = a + (b - a) * fr;
    l[w] = g * (.5 * x + .5 * ant); ant = x; w = (w + 1) % M; d[i] = x * .8 + c1.p(x) * .9 + c2.p(x) * .5;
  }
  const z = .7 * F; for (let i = 1; i <= z; i++) d[d.length - i] *= (i / z) ** 2; // apaga la cola sin corte audible
  return remata(d, .8);
}
// Ruido rosa en bucle sin costura (cruce de potencia constante)
function ruido(r, seg) {
  const N = Math.round(seg * F), c = Math.round(.25 * F), x = new Float32Array(N + c); let a = 0, b = 0, e = 0;
  for (let i = 0; i < N + c; i++) { const w = r() * 2 - 1; a = .99765 * a + w * .099046; b = .963 * b + w * .2965164; e = .57 * e + w * 1.0526913; x[i] = (a + b + e + w * .1848) * .16; }
  const d = x.slice(0, N); for (let i = 0; i < c; i++) d[i] = x[i] * Math.sqrt(i / c) + x[N + i] * Math.sqrt(1 - i / c);
  return d;
}

/* ---------- Muestras: cada receta devuelve { sr, c:[canales] } ---------- */
const mono = (d, sr = F) => ({ sr, c: [d] });
const RECETAS = {
  rosa: r => ({ sr: F, c: [ruido(r, 6), ruido(r, 6)] }),
  // Rachas: suma de senos con periodos enteros, así el bucle de 41 s no tiene costura. Va a 8 kHz porque es control
  rachas: r => ({ sr: 8000, c: [0, 1].map(() => {
    const N = 41 * 8000, d = new Float32Array(N), p = [2, 3, 5, 8, 13, 19, 31, 47].map(k => [k, r() * TAU, 1 / Math.pow(k, .55)]);
    for (let i = 0; i < N; i += 16) { let s = 0; for (const [k, f, a] of p) s += a * Math.sin(TAU * k * i / N + f); d[i] = Math.pow(lim(.45 + s * .3), 1.7); }
    for (let i = 0; i < N; i++) { const j = i & ~15, k = (i & 15) / 16; if (i & 15) d[i] = d[j] + (d[(j + 16) % N] - d[j]) * k; }
    return d;
  }) }),
  // Arroyo granular: miles de burbujas que suben de tono al acercarse a la superficie
  arroyo: r => ({ sr: F, c: [0, 1].map(() => {
    const seg = 9, d = lienzo(seg);
    for (let g = 0; g < 26; g++) { const c = r() * seg, n = 6 + r() * 22; for (let i = 0; i < n; i++) burbuja(d, r, F, (c + (r() + r()) * .35) % seg, .25 + r() * r() * .75, true); }
    for (let i = 0; i < seg * 34; i++) burbuja(d, r, F, r() * seg, .1 + r() * .22, true);
    return remata(d, .8, F, false);
  }) }),
  // Multitud: hombres hablando a la vez, sin palabras reconocibles
  multitud: r => ({ sr: FV, c: [0, 1].map(() => {
    const seg = 11, d = lienzo(seg, FV), V = 'aeiou';
    for (let v = 0; v < 9; v++) {
      const f = 88 + r() * 62, am = .3 + r() * .7, ta = .92 + r() * .14; let t = r() * 2; const fin = t + seg - .3;
      while (t < fin) {
        const silabas = 3 + r() * 8 | 0;
        for (let i = 0; i < silabas && t < fin; i++) { const du = .1 + r() * .13, k = f * (1.12 - .2 * i / silabas + r() * .12); voz(d, r, FV, t % seg, { dur: du, curva: [k, k * (.92 + r() * .14)], de: V[r() * 5 | 0], a: V[r() * 5 | 0], amp: am * (.6 + r() * .5), talla: ta, aire: .16, at: .025, suelta: .05, vuelta: true }); t += du * (.95 + r() * .35); }
        t += .25 + r() * 1.3;
      }
    }
    return remata(d, .8, FV, false);
  }) }),
  // Aves del monte bajo: trinos y silbos espaciados, a un lado y a otro
  aves: r => {
    const seg = 23, c = [lienzo(seg), lienzo(seg)];
    for (let k = 0; k < 11; k++) {
      const tipo = r() * 3 | 0, base = [2600, 3700, 4600][tipo] * (.9 + r() * .2), notas = [3, 7, 11][tipo] + r() * 3 | 0, pan = r(), am = .25 + r() * .75; let t = k * 2.05 + r();
      for (let i = 0; i < notas; i++) { const f = base * (1 + (r() - .5) * .16), o = { f, f2: f * [.78, 1.14, .9][tipo], tf: .03, at: .008, cae: [.045, .014, .01][tipo], vuelta: true }; modo(c[0], F, t, { ...o, amp: am * Math.sqrt(1 - pan) }); modo(c[1], F, t, { ...o, amp: am * Math.sqrt(pan) }); t += [.24, .085, .055][tipo] * (.85 + r() * .3); }
    }
    return { sr: F, c: c.map(d => remata(d, .7, F, false)) };
  },
  /* pasos: talón, planta y arenilla */
  paso_tierra: r => { const d = lienzo(.42), p = .055 + r() * .03; modo(d, F, .002, { f: 120 + r() * 25, f2: 58, tf: .014, amp: .9, cae: .022 }); rafaga(d, r, F, 0, { f: 420 + r() * 160, q: .8, amp: 1.5, cae: .02 }); rafaga(d, r, F, p, { f: 900 + r() * 500, q: .7, amp: .8, at: .012, cae: .03 }); for (let i = 0; i < 22; i++) rafaga(d, r, F, p * .5 + r() * .15, { f: 1500 + r() * 3000, q: 2, amp: .5 * r(), at: .0006, cae: .0025 }); return mono(remata(d)); },
  paso_piedra: r => { const d = lienzo(.32), p = .05 + r() * .03; for (const [t, a] of [[.001, 1], [p, .5]]) { modo(d, F, t, { f: 210 + r() * 60, f2: 120, tf: .008, amp: .6 * a, cae: .012 }); for (let i = 0; i < 4; i++) modo(d, F, t, { f: 900 + r() * 2400, amp: .22 * a, at: .0006, cae: .004 + r() * .006, fase: r() * 6 }); rafaga(d, r, F, t, { f: 2100 + r() * 900, q: .9, amp: 1.1 * a, at: .0008, cae: .007 }); } for (let i = 0; i < 9; i++) rafaga(d, r, F, p + r() * .1, { f: 2600 + r() * 3000, q: 2.5, amp: .3 * r(), at: .0005, cae: .002 }); return mono(remata(d)); },
  paso_agua: r => { const d = lienzo(.8); modo(d, F, 0, { f: 170, f2: 85, tf: .03, amp: .5, at: .004, cae: .04 }); rafaga(d, r, F, 0, { f: 2300 + r() * 600, f2: 620, q: .6, amp: 1.2, at: .006, cae: .07 }); rafaga(d, r, F, .13 + r() * .05, { f: 3200, f2: 1400, q: .7, amp: .45, at: .03, cae: .08 }); for (let i = 0; i < 24; i++) burbuja(d, r, F, .03 + r() * r() * .5, .16 + r() * .2); return mono(remata(d)); },
  paso_hierba: r => { const d = lienzo(.45); modo(d, F, .002, { f: 95, f2: 55, tf: .015, amp: .55, at: .004, cae: .024 }); rafaga(d, r, F, 0, { f: 520, q: .7, amp: .6, at: .006, cae: .028 }); for (let i = 0; i < 34; i++) rafaga(d, r, F, r() * .2, { f: 2600 + r() * 4200, q: 1.3, amp: .45 * r(), at: .002, cae: .004 + r() * .01 }); return mono(remata(d)); },
  /* la honda y la piedra */
  suelta: r => { const d = lienzo(.75); rafaga(d, r, F, .012, { f: 1900, f2: 420, q: 1.6, amp: 1, at: .035, cae: .12 }); rafaga(d, r, F, .02, { f: 3400, f2: 1500, q: 3, amp: .45, at: .02, cae: .07 }); rafaga(d, r, F, .004, { f: 2400, q: .7, amp: 2.2, at: .0006, cae: .006 }); modo(d, F, .004, { f: 330, f2: 150, tf: .01, amp: .35, cae: .02 }); return mono(remata(d)); },
  impacto: r => { const d = lienzo(.7); modo(d, F, 0, { f: 175, f2: 52, tf: .022, amp: 1, at: .0015, cae: .075 }); modo(d, F, 0, { f: 420, f2: 260, tf: .01, amp: .4, cae: .016 }); rafaga(d, r, F, 0, { tipo: 'pb', f: 620, q: .8, amp: 1.4, at: .001, cae: .03 }); rafaga(d, r, F, .0005, { f: 1500, q: 1.2, amp: .7, at: .0005, cae: .006 }); return mono(remata(d)); },
  piedra: r => { const d = lienzo(.4), b = 1500 + r() * 900; let t = .001, a = 1; for (let i = 0; i < 3; i++) { for (const k of [1, 1.58, 2.24, 2.92]) modo(d, F, t, { f: b * k * (1 + (r() - .5) * .04), amp: a * .5 / k, at: .0005, cae: .011 / Math.sqrt(k), fase: r() }); rafaga(d, r, F, t, { f: 3200, q: .8, amp: a * .8, at: .0004, cae: .003 }); t += .05 + r() * .06; a *= .4; } return mono(remata(d)); },
  agua: r => { const d = lienzo(1.3); modo(d, F, 0, { f: 260, f2: 110, tf: .05, amp: .5, at: .004, cae: .06 }); rafaga(d, r, F, 0, { f: 2700, f2: 700, q: .6, amp: 1.3, at: .005, cae: .1 }); rafaga(d, r, F, .16, { f: 3600, f2: 1700, q: .6, amp: .5, at: .06, cae: .12 }); for (let i = 0; i < 46; i++) burbuja(d, r, F, .05 + r() * r() * .9, .15 + r() * .28); return mono(remata(d)); },
  metal: r => { const d = lienzo(1.9), b = 410 + r() * 190; [1, 1.47, 2.09, 2.56, 3.18, 3.93, 4.85, 6.12, 7.7, 9.4].forEach((k, i) => { const f = b * k * (1 + (r() - .5) * .02), am = .55 / Math.pow(k, .5) * (.6 + r() * .6), ca = .3 / Math.pow(k, .75); modo(d, F, .0005, { f, amp: am, at: .0006, cae: ca, fase: r() * 6 }); modo(d, F, .0005, { f: f * 1.006 + 1.3, amp: am * .6, at: .0006, cae: ca * .85, fase: r() * 6 }); }); rafaga(d, r, F, 0, { f: 4800, q: .7, amp: 1.3, at: .0005, cae: .008 }); return mono(remata(d)); },
  // Caída del gigante: cuerpo, segundo golpe, bronce que rueda y tierra
  caida: r => { const d = lienzo(2.4); const g = (t, a, f) => { modo(d, F, t, { f: f * 2.2, f2: f, tf: .04, amp: a, at: .003, cae: .16 }); rafaga(d, r, F, t, { tipo: 'pb', f: 480, q: .7, amp: a * 1.3, at: .002, cae: .07 }); rafaga(d, r, F, t, { f: 1100, q: .7, amp: a * .4, at: .003, cae: .05 }); }; g(0, .5, 62); g(.27, 1.1, 38); g(.5, .3, 55); for (const [t, a] of [[.03, .2], [.29, .34], [.42, .2], [.57, .14], [.7, .08], [.86, .05]]) { const b = 380 + r() * 420; for (const k of [1, 1.51, 2.23, 3.07, 4.6]) modo(d, F, t, { f: b * k, amp: a * .5 / Math.sqrt(k), at: .0008, cae: .14 / k, fase: r() * 6 }); } for (let i = 0; i < 80; i++) rafaga(d, r, F, .3 + r() * r() * 1.5, { f: 900 + r() * 3200, q: 1.6, amp: .16 * r(), at: .0008, cae: .005 }); return mono(remata(d)); },
  /* voces e instrumentos de viento */
  // Shofar: armónicos que se abren con la fuerza del soplo; salto de quinta a mitad y cola corta
  cuerno: r => {
    const seg = 3.7, d = lienzo(seg, FV), so = new Filtro('bd', 900, 1, FV), fo = new Filtro('bd', 760, 1.6, FV), f1 = 208 + r() * 14; let ph = 0, b = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / FV; if (!(i & 63)) b = b * .9 + (r() - .5) * .1;
      const sal = 1 / (1 + Math.exp(-(t - 1.15) / .022)), f = f1 * (1 + .5 * sal) * (1 - .1 * Math.exp(-t / .05)) * (1 + b * .03 + .006 * Math.sin(TAU * 5.2 * t) * lim(t - 1.6)) * (t > 3.2 ? 1 + (t - 3.2) * .09 : 1);
      const e = Math.min(1, t / .09, (seg - t) / .28) * (.62 + .38 * sal) * (1 - .3 * Math.exp(-Math.pow((t - 1.15) / .05, 2))); ph = (ph + f / FV) % 1;
      const x = Math.sin(TAU * ph), k = .25 + 2.6 * e; let y = Math.tanh(k * x + .35 * k * Math.sin(TAU * 2 * ph)) + .25 * e * Math.sin(TAU * 3 * ph + .4) + .16 * e * e * Math.sin(TAU * 5 * ph);
      y += so.p(r() * 2 - 1) * (.16 + .5 * Math.exp(-t / .04)); d[i] = (y * .55 + fo.p(y) * .9) * e;
    }
    return mono(remata(d, .85, FV), FV);
  },
  vitoreo: r => ({ sr: FV, c: [0, 1].map(() => { const d = lienzo(4.2, FV); for (let v = 0; v < 20; v++) { let t = r() * .35; const f = 135 + r() * 120, am = .4 + r() * .6; while (t < 3) { const du = .45 + r() * .95; voz(d, r, FV, t, { dur: du, curva: [f, f * (1.35 + r() * .3), f * (1.2 + r() * .2), f * .9], de: 'eao'[r() * 3 | 0], a: 'aao'[r() * 3 | 0], amp: am * (t > 2 ? .6 : 1), talla: .95 + r() * .15, aire: .3, ronca: .25, at: .06, suelta: .25 }); t += du + r() * .3; } } return remata(d, .85, FV); }) }),
  // Voz del gigante: bramido sin palabras (el texto bíblico va en pantalla, no se imita con sílabas)
  desafio: r => { const d = lienzo(2.9, FV), o = { talla: .82, ronca: .75, aire: .22, at: .05, suelta: .16 }; for (const g of [1, 1.013]) { voz(d, r, FV, .02, { ...o, dur: .5, curva: [82 * g, 104 * g, 96 * g], de: 'o', a: 'a', amp: .8 }); voz(d, r, FV, .56, { ...o, dur: .34, curva: [100 * g, 92 * g], de: 'e', a: 'o', amp: .7 }); voz(d, r, FV, .98, { ...o, dur: 1.6, curva: [98 * g, 142 * g, 134 * g, 112 * g, 78 * g], de: 'a', a: 'o', amp: 1.1, suelta: .6 }); } return mono(remata(d, .88, FV), FV); },
  grito: r => { const d = lienzo(.95, FV), f = 150 + r() * 30; voz(d, r, FV, .01, { dur: .8, curva: [f, f * 1.45, f * 1.2, f * .8], de: 'e', a: 'a', ronca: .3, aire: .25, suelta: .35 }); return mono(remata(d, .8, FV), FV); },
  ovejas: r => { const d = lienzo(1.5, FV), f = 250 + r() * 190, du = .65 + r() * .5; voz(d, r, FV, .02, { dur: du, curva: [f * .9, f * 1.08, f, f * .86], de: 'e', a: 'a', talla: 1.22, aire: .12, trem: .6, ftrem: 8.5 + r() * 3, at: .04, suelta: .2 }); return mono(remata(d, .7, FV), FV); },
  latido: r => { const d = lienzo(1); modo(d, F, .02, { f: 78, f2: 46, tf: .03, amp: 1, at: .01, cae: .05 }); modo(d, F, .3, { f: 92, f2: 55, tf: .02, amp: .65, at: .008, cae: .036 }); return mono(remata(d, .9)); },
  // Curvas de aliento (canal 0 inhala, canal 1 exhala) en un ciclo
  aliento: () => ({ sr: 8000, c: [[.02, .4], [.46, .92]].map(([a, b]) => { const d = lienzo(4, 8000); for (let i = 0; i < d.length; i++) { const u = (i / d.length - a) / (b - a); if (u > 0 && u < 1) d[i] = Math.pow(Math.sin(Math.PI * Math.pow(u, .7)), 1.6); } return d; }) }),
  /* pandero de marco: grave, seco y roce */
  dum: r => { const d = lienzo(1); [[1, 1, .2], [1.59, .4, .11], [2.14, .22, .08], [2.65, .12, .06]].forEach(([k, a, c]) => modo(d, F, 0, { f: 92 * k, f2: 76 * k, tf: .03, amp: a, at: .002, cae: c })); rafaga(d, r, F, 0, { f: 480, q: .7, amp: .5, cae: .014 }); return mono(remata(d)); },
  tak: r => { const d = lienzo(.4); [[4.1, .5], [5.4, .4], [7.2, .3]].forEach(([k, a]) => modo(d, F, 0, { f: 80 * k, amp: a, at: .0008, cae: .03 })); rafaga(d, r, F, 0, { f: 2100, q: .8, amp: 1, at: .0008, cae: .012 }); return mono(remata(d)); },
  roce: r => { const d = lienzo(.5); rafaga(d, r, F, 0, { f: 1700, f2: 2600, q: .8, amp: 1, at: .07, cae: .05 }); return mono(remata(d, .6)); },
};
// Clave -> muestra: 'nombre#variante' o 'ks<nota MIDI>'
function calcula(clave, semilla) {
  const ra = azar(semilla * 7919 + [...clave].reduce((a, x) => Math.imul(a, 31) + x.charCodeAt(0) | 0, 7));
  return clave.startsWith('ks') ? mono(cuerda(ra, 440 * Math.pow(2, (+clave.slice(2) - 69) / 12))) : RECETAS[clave.split('#')[0]](ra);
}
const VARIANTES = { paso_tierra: 5, paso_piedra: 5, paso_agua: 4, paso_hierba: 5, piedra: 3, metal: 3, impacto: 2, agua: 2, ovejas: 4, suelta: 2, grito: 2, tak: 2 };

/* ---------- Música: re como centro ---------- */
const ARPA = [50, 52, 53, 55, 57, 59, 60, 62, 64, 65, 67, 69]; // re dórico, 12 cuerdas
const MUSICA = {
  calma: { paso: .52, bordon: [38, 45, 50], brillo: 420, vol: .5, modo: [50, 52, 53, 55, 57, 60, 62, 64, 65, 69], densidad: [.9, .1, .35, .12, .6, .1, .4, .2], pulso: '................', bajo: [50, 50, 48, 45] },
  tension: { paso: .34, bordon: [38, 39, 45], brillo: 300, vol: .6, modo: [50, 51, 53, 55, 57, 58, 62, 63], densidad: [.5, 0, 0, .22, 0, 0, .3, 0], pulso: 'd...r.d.t...r...', bajo: [38, 38, 39, 38] },
  triunfo: { paso: .27, bordon: [38, 45, 50, 57], brillo: 900, vol: .6, modo: [50, 52, 54, 57, 59, 62, 64, 66, 69], densidad: [1, .45, .7, .5, .9, .45, .7, .6], pulso: 'd.t.d.trd.t.dtt.', bajo: [50, 55, 57, 50] },
};
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const NECESITA = { viento: ['rosa', 'rachas'], arroyo: ['arroyo', 'rosa'], multitud: ['multitud'], aves: ['aves'], respira: ['rosa', 'aliento'], latido: ['latido'] };
const TODAS = ['rosa', 'rachas', 'arroyo', 'aliento', 'latido', 'paso_tierra', 'paso_hierba', 'dum', 'tak', 'roce', ...new Set([...ARPA, ...Object.values(MUSICA).flatMap(m => [...m.modo, ...m.bajo])].map(n => 'ks' + n)), 'multitud', 'aves', 'paso_piedra', 'paso_agua', 'suelta', 'impacto', 'piedra', 'agua', 'metal', 'caida', 'cuerno', 'desafio', 'grito', 'ovejas', 'vitoreo']
  .flatMap(n => n.startsWith('ks') ? n : Array.from({ length: VARIANTES[n] || 1 }, (_, i) => n + '#' + i));

// Este mismo archivo sirve de hilo de cálculo, para no congelar la imagen al empezar
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope && self.name === 'sonido-valle')
  self.onmessage = e => { for (const k of TODAS) { const m = calcula(k, e.data); self.postMessage({ k, ...m }, m.c.map(d => d.buffer)); } self.postMessage(null); };

export function creaSonido({ contexto = null, semilla = 17 } = {}) {
  let ctx = null, fuera = false, bus, eco, maestro, mudo = false, listo = null, reloj = 0, voces = 0;
  const r = azar(semilla), cache = new Map(), capas = new Map(), ult = {};
  const quiere = { viento: 0, arroyo: 0, multitud: 0, aves: 0, respira: 0, latido: 0, musica: null };
  let mus = null, hilo = null;

  const G = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const Q = (type, f, q) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const une = (...n) => { for (let i = 1; i < n.length; i++) n[i - 1].connect(n[i]); return n[n.length - 1]; };
  const va = (p, v, tau = .08) => p.setTargetAtTime(v, ctx.currentTime, tau);
  const suena = () => ctx && (fuera || ctx.state === 'running'); // en pausa no se acumulan golpes

  function guarda(k, { sr, c }) { const b = ctx.createBuffer(c.length, c[0].length, sr); c.forEach((d, i) => b.copyToChannel(d, i)); cache.set(k, b); return b; }
  const graba = k => cache.get(k) || guarda(k, calcula(k, semilla));
  const muestra = (n, i = 0) => graba(n + '#' + i);
  function elige(n) { const k = VARIANTES[n] || 1; let i = r() * k | 0; if (k > 1 && i === ult[n]) i = (i + 1) % k; ult[n] = i; return muestra(n, i); } // nunca repite dos seguidas

  function monta(c) {
    ctx = c; fuera = typeof c.startRendering === 'function';
    bus = G(1); eco = G(1); maestro = G(mudo ? 0 : 1);
    // Reverberación de valle: primeros rebotes de ladera y cola difusa que se oscurece
    const n = Math.round(2.6 * ctx.sampleRate), ir = ctx.createBuffer(2, n, ctx.sampleRate), ra = azar(semilla + 5);
    for (let k = 0; k < 2; k++) {
      const d = ir.getChannelData(k); let lp = 0;
      for (let i = 0; i < n; i++) { const t = i / ctx.sampleRate; lp += (.5 * Math.exp(-t * 1.5) + .06) * ((ra() * 2 - 1) - lp); d[i] = lp * Math.min(1, t / .03) * Math.exp(-t / .42) * .5 * Math.min(1, (n - i) / 2000); }
      for (let j = 0; j < 9; j++) { const i0 = Math.round((.035 + ra() * .42) * ctx.sampleRate), a = (.5 - j * .04) * (ra() < .5 ? -1 : 1); for (let i = 0; i < 90; i++) d[i0 + i] += a * Math.sin(Math.PI * i / 90) * .16; }
    }
    const rev = ctx.createConvolver(); rev.normalize = true; rev.buffer = ir;
    const corta = Q('highpass', 110, .7); une(eco, corta, rev, bus);
    // Limitador: compresor rápido y, detrás, curva suave que no puede pasar de 0,95
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -9; comp.knee.value = 6; comp.ratio.value = 14; comp.attack.value = .003; comp.release.value = .18;
    const tope = ctx.createWaveShaper(), cu = new Float32Array(4097);
    for (let i = 0; i < 4097; i++) { const x = (i / 2048 - 1) * 4, a = Math.abs(x); cu[i] = Math.sign(x) * (a < .6 ? a : .6 + .35 * Math.tanh((a - .6) / .35)); }
    tope.curve = cu; une(bus, comp, maestro, G(.25), tope, ctx.destination);
    if (fuera) refresca(); if (quiere.musica) { const m = quiere.musica; quiere.musica = null; api.musica(m); }
  }

  // Golpe suelto: fuente + filtro opcional + volumen + panorama; se desconecta solo al terminar
  function golpe(buf, { vol = 1, pan = 0, rate = 1, rev = .15, brillo = 0, t = 0, a = bus, corte = 0 } = {}) {
    if (!suena() || vol <= 0 || (voces >= 48 && !fuera)) return null;
    const s = ctx.createBufferSource(), g = G(vol), p = ctx.createStereoPanner(), n = [s, g, p], t0 = Math.max(t, ctx.currentTime);
    s.buffer = buf; s.playbackRate.value = rate; p.pan.value = lim(pan, -1, 1);
    if (brillo) { const f = Q('lowpass', brillo, .5); n.push(f); une(s, f, g); } else s.connect(g);
    une(g, p, a); if (rev) { const e = G(rev); n.push(e); une(p, e, eco); }
    voces++; s.onended = () => { voces--; n.forEach(x => x.disconnect()); };
    s.start(t0); if (corte) { g.gain.setTargetAtTime(0, t0 + corte, .05); s.stop(t0 + corte + .4); }
    return s;
  }
  const bucle = (buf, rate = 1, ini = r() * buf.duration) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; s.start(ctx.currentTime, ini); return s; };

  /* Capas continuas: nacen al subir de cero y se liberan tras apagarse */
  function capa(nombre, crea) {
    let c = capas.get(nombre);
    if (!c) { c = crea(); c.sal = c.sal || G(0); capas.set(nombre, c); }
    return c;
  }
  function apaga(nombre, tau = .25) {
    const c = capas.get(nombre); if (!c) return; capas.delete(nombre);
    const t = ctx.currentTime; c.sal.gain.cancelScheduledValues(t); c.sal.gain.setTargetAtTime(0, t, tau);
    c.f.forEach(s => s.stop(t + tau * 8)); c.f[0].onended = () => c.n.concat(c.f, c.sal).forEach(x => x.disconnect());
  }
  const CREA = {
    viento() {
      const s = bucle(muestra('rosa')), ra = bucle(muestra('rachas')), sal = G(0), sp = ctx.createChannelSplitter(2), n = [sp]; ra.connect(sp);
      const rama = (f, base, mod, can) => { const g = G(base), m = G(mod); sp.connect(m, can); m.connect(g.gain); une(s, f, g, sal); n.push(f, g, m); return f; };
      const mueve = (f, hz2, can) => { const m = G(hz2); sp.connect(m, can); m.connect(f.frequency); n.push(m); };
      rama(Q('bandpass', 130, .5), .16, .5, 0);
      mueve(rama(Q('bandpass', 380, .6), .12, 1.7, 0), 480, 0);
      mueve(rama(Q('bandpass', 760, 5), .0, .55, 1), 620, 1);      // silbo en las ramas
      rama(Q('highpass', 3200, .6), .015, .2, 1);   // hojas y hierba seca
      sal.connect(bus); return { f: [s, ra], n, sal, pon: v => va(sal.gain, .42 * v, .6) };
    },
    arroyo() {
      const b = bucle(muestra('arroyo')), b2 = bucle(muestra('arroyo'), .73), s = bucle(muestra('rosa'), .97), sal = G(0), f1 = Q('bandpass', 620, .5), f2 = Q('highpass', 1900, .5), g = G(.55), g1 = G(.5), g2 = G(.12), ab = Q('lowpass', 5200, .5);
      une(b, g, ab); une(b2, g); une(s, f1, g1, ab); une(s, f2, g2, ab); une(ab, sal, bus);
      return { f: [b, b2, s], n: [f1, f2, g, g1, g2, ab], sal, pon: v => { va(sal.gain, .3 * v, .35); va(ab.frequency, 1100 + 6000 * v, .35); } }; // lejos suena más apagado
    },
    multitud() {
      const b = bucle(muestra('multitud')), b2 = bucle(muestra('multitud'), .9), sal = G(0), f = Q('lowpass', 1500, .5), g2 = G(.7), e = G(.35);
      une(b, f); une(b2, g2, f); une(f, sal, bus); une(sal, e, eco);
      return { f: [b, b2], n: [f, g2, e], sal, pon: v => { va(sal.gain, .34 * v, .5); va(f.frequency, 700 + 2800 * v, .5); } };
    },
    aves() { const b = bucle(muestra('aves')), sal = G(0), e = G(.5); une(b, sal, bus); une(sal, e, eco); return { f: [b], n: [e], sal, pon: v => va(sal.gain, .13 * v, .6) }; },
    respira() {
      const s = bucle(muestra('rosa'), 1.03), c = bucle(muestra('aliento'), 1, 0), sp = ctx.createChannelSplitter(2), i = Q('bandpass', 1500, 1.1), o = Q('bandpass', 820, .8), gi = G(0), go = G(0), sal = G(0);
      c.connect(sp); sp.connect(gi.gain, 0); sp.connect(go.gain, 1); une(s, i, gi, sal); une(s, o, go, sal, bus);
      return { f: [s, c], n: [sp, i, o, gi, go], sal, pon: v => { va(sal.gain, .06 + .34 * v, .3); va(c.playbackRate, .9 + 1.7 * v, .5); va(i.frequency, 1300 + 900 * v, .3); va(o.frequency, 700 + 500 * v, .3); } };
    },
    latido() { const s = bucle(muestra('latido'), 1, 0), sal = G(0); une(s, sal, bus); return { f: [s], n: [], sal, pon: v => { va(sal.gain, .25 + .4 * v, .3); va(s.playbackRate, .95 + .95 * v, .6); } }; },
    // Honda: aire turbulento y zumbido de cuerdas; en cada vuelta se acerca (sube tono y volumen) y se aleja
    honda() {
      const s = bucle(muestra('rosa'), 1.1), t0 = ctx.currentTime, sal = G(0), f1 = Q('bandpass', 260, 2.4), f2 = Q('bandpass', 560, 3.5), g1 = G(1), g2 = G(.4), tono = ctx.createOscillator(), gt = G(.05), am = G(.62), pan = ctx.createStereoPanner(), e = G(.12);
      const giro = ctx.createOscillator(), cuarto = ctx.createOscillator(), dop = G(210), prof = G(.36), lado = G(.45);
      tono.type = 'triangle'; tono.frequency.value = 130; giro.frequency.value = cuarto.frequency.value = 1.1;
      cuarto.setPeriodicWave(ctx.createPeriodicWave(new Float32Array([0, 1]), new Float32Array([0, 0]))); // coseno: velocidad radial frente a posición
      une(giro, prof, am.gain); une(cuarto, dop); [f1, f2, tono].forEach(x => dop.connect(x.detune)); une(cuarto, lado, pan.pan);
      une(s, f1, g1, am); une(s, f2, g2, am); une(tono, gt, am); une(am, sal, pan, bus); une(pan, e, eco);
      [tono, giro, cuarto].forEach(o => o.start(t0));
      return { f: [s, tono, giro, cuarto], n: [f1, f2, g1, g2, gt, am, pan, e, dop, prof, lado], sal, pon: v => { const f = 230 + 720 * Math.pow(v, 1.15), w = 1.1 + 3.4 * v; va(sal.gain, .12 + .75 * v, .06); va(f1.frequency, f, .06); va(f2.frequency, f * 2.15, .06); va(g2.gain, .2 + .75 * v, .06); va(tono.frequency, f * .5, .06); va(giro.frequency, w, .06); va(cuarto.frequency, w, .06); } };
    },
  };
  // Aplica un valor continuo; se puede llamar en cada fotograma sin acumular automatizaciones
  function fija(nombre, v) {
    if (!ctx) return; if (v <= .002) { apaga(nombre, .3); return; }
    if (hilo && !capas.has(nombre) && !NECESITA[nombre].every(k => cache.has(k + '#0'))) return; // entrará cuando el hilo entregue su muestra
    const c = capa(nombre, CREA[nombre]); if (c.v === undefined || Math.abs(c.v - v) > .008) { c.v = v; c.pon(v); }
  }
  function refresca() { for (const k of ['viento', 'arroyo', 'multitud', 'aves', 'respira', 'latido']) fija(k, quiere[k]); }

  /* Música generativa con cita anticipada de notas */
  function toca(m, i, t) {
    const M = m.M, c = i % 16, comp = i / 16 | 0, L = M.modo.length, frase = comp % 4;
    const nota = (n, vol, pan = 0) => golpe(graba('ks' + n), { vol, pan, t: t + r() * .012, a: m.g, rev: 0, rate: 1 + (r() - .5) * .0015 });
    if (c === 0) nota(M.bajo[frase], .42, -.15);
    // La melodía anda por grados vecinos, respira en el último compás y cierra en re
    if (r() < M.densidad[c % 8] * (frase === 3 && c > 7 ? .25 : .85)) { const paso = [-2, -1, -1, 1, 1, 2][r() * 6 | 0]; m.gr = lim(m.gr + paso, 0, L - 1); if (frase === 3 && c < 2) m.gr = M.modo.indexOf(62); nota(M.modo[m.gr], .3 + r() * .14 + (c % 4 ? 0 : .06), .2); if (m.e === 'triunfo' && !(c % 4) && m.gr > 2) nota(M.modo[m.gr - 2], .2, .3); }
    const p = M.pulso[c], v = m.e === 'triunfo' ? .5 : .42; if (p === '.') return;
    golpe(elige(p === 'd' ? 'dum' : p === 't' ? 'tak' : 'roce'), { t: t + r() * .008, a: m.g, vol: (p === 'd' ? v : p === 't' ? v * .4 : v * .3) * (.85 + r() * .3), rev: 0, pan: -.1, rate: .98 + r() * .04 });
  }
  function cita() {
    if (!mus || !suena()) return; const ya = ctx.currentTime, hasta = fuera ? ctx.length / ctx.sampleRate : ya + 1.4;
    if (mus.t < ya) { const k = Math.ceil((ya - mus.t) / mus.M.paso); mus.i += k; mus.t += k * mus.M.paso; } // la pestaña estuvo dormida
    while (mus.t < hasta) { toca(mus, mus.i, mus.t); mus.i++; mus.t += mus.M.paso; }
  }
  function callaMusica() {
    clearInterval(reloj); reloj = 0; if (!mus) return; const m = mus, t = ctx.currentTime; mus = null;
    m.g.gain.cancelScheduledValues(t); m.g.gain.setTargetAtTime(0, t, .8); m.f.forEach(o => o.stop(t + 6)); m.f[0].onended = () => m.n.concat(m.f, m.g).forEach(x => x.disconnect());
  }

  // Calcula las muestras en otro hilo; si no se puede, a trozos en este
  function prepara() {
    const trozos = async () => { hilo = null; refresca(); for (const k of TODAS) { if (!ctx) return; graba(k); await new Promise(s => setTimeout(s, 6)); } };
    try {
      hilo = new Worker(import.meta.url, { type: 'module', name: 'sonido-valle' });
      hilo.onmessage = e => { if (!ctx || !hilo) return; if (!e.data) { hilo.terminate(); hilo = null; return refresca(); } if (!cache.has(e.data.k)) guarda(e.data.k, e.data); if (e.data.k.endsWith('#0')) refresca(); };
      hilo.onerror = () => { if (hilo) { hilo.terminate(); trozos(); } }; hilo.postMessage(semilla);
    } catch { trozos(); }
    return true;
  }

  const api = {
    // Llamar desde un gesto del jugador. Devuelve una promesa: true si hay sonido
    activa() {
      if (!ctx) { try { const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return Promise.resolve(false); monta(new C({ latencyHint: 'interactive' })); } catch { ctx = null; return Promise.resolve(false); } }
      const sigue = fuera || !ctx.resume ? Promise.resolve() : Promise.resolve(ctx.resume()).catch(() => {});
      listo ||= fuera || prepara();
      return sigue.then(() => { cita(); return !!suena(); });
    },
    silencio(b) { mudo = !!b; if (ctx) { const t = ctx.currentTime; maestro.gain.cancelScheduledValues(t); maestro.gain.setTargetAtTime(mudo ? 0 : 1, t, .04); } return mudo; },
    ambiente(o) { for (const k of ['viento', 'arroyo', 'multitud', 'aves']) if (o && o[k] !== undefined) { quiere[k] = lim(num(o[k])); fija(k, quiere[k]); } },
    paso(sup = 'tierra', fuerza = .6, pan = 0) { if (!suena()) return; const f = lim(num(fuerza, .6)), n = 'paso_' + (RECETAS['paso_' + sup] ? sup : 'tierra'); golpe(elige(n), { vol: (.1 + .42 * f) * (.85 + r() * .3), pan: num(pan) * .7 + (r() - .5) * .08, rate: (.9 + r() * .2) * (1.06 - .14 * f), brillo: 1600 + 9000 * f, rev: .05 }); },
    honda(v) { if (!ctx) return; if (v === null || v === undefined || v === false) return apaga('honda', .05); const c = capa('honda', CREA.honda); v = lim(num(v)); if (c.v === undefined || Math.abs(c.v - v) > .008) { c.v = v; c.pon(v); } },
    suelta() { if (!suena()) return; apaga('honda', .03); golpe(elige('suelta'), { vol: .75, rate: .95 + r() * .1, rev: .2 }); },
    impacto() { if (suena()) golpe(elige('impacto'), { vol: .95, rate: .96 + r() * .08, rev: .3 }); },
    piedra() { if (suena()) golpe(elige('piedra'), { vol: .32, rate: .9 + r() * .25, pan: (r() - .5) * .3, rev: .08 }); },
    agua() { if (suena()) golpe(elige('agua'), { vol: .5, rate: .92 + r() * .18, pan: (r() - .5) * .3, rev: .08 }); },
    metal(fuerza = .6) { if (!suena()) return; const f = lim(num(fuerza, .6)); golpe(elige('metal'), { vol: .08 + .42 * f, rate: .9 + r() * .22, brillo: 1000 + 12000 * f * f, pan: (r() - .5) * .4, rev: .22 }); },
    cuerno() { if (suena()) golpe(elige('cuerno'), { vol: .5, rate: .98 + r() * .04, rev: .55 }); },
    vitoreo(fuerza = 1) { if (!suena()) return; const f = lim(num(fuerza, 1)); golpe(elige('vitoreo'), { vol: .12 + .5 * f, rate: .96 + r() * .08, brillo: 1500 + 6500 * f, rev: .35 }); },
    grito(cual = 'desafio') { if (suena()) golpe(elige(cual === 'desafio' ? 'desafio' : 'grito'), { vol: cual === 'desafio' ? .72 : .45, rate: .98 + r() * .04, rev: .6 }); },
    caida() { if (suena()) golpe(elige('caida'), { vol: 1, rev: .3 }); },
    // Estado continuo 0..1 (0 = apagado); admite llamada en cada fotograma
    respira(esfuerzo = 0) { quiere.respira = lim(num(esfuerzo)); fija('respira', quiere.respira); },
    // Cuerda 0..11 (re dórico); redondea y acota
    arpa(c = 0) { if (!suena()) return; const n = ARPA[lim(Math.round(num(c)), 0, ARPA.length - 1)]; golpe(graba('ks' + n), { vol: .5 + r() * .08, rev: .28, pan: (n - 60) / 40 }); },
    ovejas() { if (suena()) golpe(elige('ovejas'), { vol: .16 + r() * .14, rate: .9 + r() * .22, pan: r() * 1.4 - .7, brillo: 3500, rev: .2 }); },
    // true/false o intensidad 0..1 (acelera el pulso)
    latido(b) { quiere.latido = b === true ? .5 : lim(num(b)); fija('latido', quiere.latido); },
    musica(e) {
      e = MUSICA[e] ? e : null; if (e === quiere.musica) return; quiere.musica = e; if (!ctx) return; callaMusica(); if (!e) return;
      const M = MUSICA[e], t = ctx.currentTime, g = G(0), f = Q('lowpass', M.brillo, .6), lfo = ctx.createOscillator(), pl = G(M.brillo * .35), gb = G(.16), ge = G(.28), osc = [], n = [f, pl, gb, ge];
      lfo.frequency.value = .07; une(lfo, pl, f.frequency);
      M.bordon.forEach((m, i) => [-4, 3].forEach(c => { const o = ctx.createOscillator(), v = G([1, .6, .35, .25][i]); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = c; une(o, v, f); osc.push(o); n.push(v); }));
      une(f, gb, g, bus); une(g, ge, eco); g.gain.setTargetAtTime(M.vol, t, .9); osc.push(lfo); osc.forEach(o => o.start(t));
      mus = { e, M, g, f: osc, n, i: 0, t: t + .25, gr: M.modo.indexOf(57) }; cita(); if (!fuera) reloj = setInterval(cita, 300);
    },
    /* extras fuera del contrato */
    estado: () => ({ hay: !!ctx, contexto: ctx ? ctx.state : null, voces, capas: [...capas.keys()], musica: quiere.musica, muestras: cache.size, faltan: TODAS.length - cache.size }),
    cierra() { clearInterval(reloj); reloj = 0; if (hilo) { hilo.terminate(); hilo = null; } const c = ctx; ctx = null; mus = null; listo = null; quiere.musica = null; capas.clear(); cache.clear(); voces = 0; if (c && !fuera && c.close) c.close().catch(() => {}); },
  };
  if (contexto) monta(contexto);
  return api;
}
