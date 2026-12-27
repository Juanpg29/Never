// Todo el sonido se sintetiza aquí: lira, tambores, animales y piedra. No hay archivos de audio.
export function crearSonido() {
  let c = null; let salida = null; let ruido = null; let pista = null; let mudo = false;
  const s = {
    get ahora() { return c ? c.currentTime : performance.now() / 1000; },
    get mudo() { return mudo; },
    abrir() {
      if (!c) { const A = window.AudioContext ?? window.webkitAudioContext; if (!A) return; c = new A(); salida = c.createGain(); const k = c.createDynamicsCompressor(); salida.connect(k); k.connect(c.destination); salida.gain.value = mudo ? 0 : 0.8; ruido = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      if (c.state === 'suspended') c.resume().catch(() => {});
    },
    dormir() { c?.suspend().catch(() => {}); },
    callar(v) { mudo = v; if (salida) salida.gain.setTargetAtTime(v ? 0 : 0.8, c.currentTime, 0.03); },
    /** Hace sonar `f` desde un lado: -1 izquierda, 1 derecha. */
    desde(lado, vol, f) { if (!c) return; const antes = salida; const g = c.createGain(); g.gain.value = vol; const p = c.createStereoPanner?.(); if (p) { p.pan.value = Math.max(-1, Math.min(1, lado)); g.connect(p); p.connect(antes); } else g.connect(antes); salida = g; try { f(); } finally { salida = antes; } },
    /** Cuerda pulsada. */
    cuerda(f, { t = 0, v = 0.3, d = 1.6, tipo = 'triangle' } = {}) { if (!c) return; const t0 = Math.max(c.currentTime, t || 0); const g = c.createGain(); const l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.setValueAtTime(f * 9, t0); l.frequency.exponentialRampToValueAtTime(f * 1.6, t0 + d * 0.6); g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(v, t0 + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d); l.connect(g); g.connect(salida); for (const [m, a, w] of [[1, 1, tipo], [2.003, 0.28, 'sine'], [3.01, 0.1, 'sine']]) { const o = c.createOscillator(); const h = c.createGain(); o.type = w; o.frequency.value = f * m; h.gain.value = a; o.connect(h); h.connect(l); o.start(t0); o.stop(t0 + d); } },
    tambor(grave = true, { t = 0, v = 0.5 } = {}) { if (!c) return; const t0 = Math.max(c.currentTime, t || 0); const o = c.createOscillator(); const g = c.createGain(); o.frequency.setValueAtTime(grave ? 130 : 290, t0); o.frequency.exponentialRampToValueAtTime(grave ? 55 : 190, t0 + 0.12); g.gain.setValueAtTime(v, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + (grave ? 0.32 : 0.12)); o.connect(g); g.connect(salida); o.start(t0); o.stop(t0 + 0.35); if (!grave) s.soplo({ t: t0, d: 0.06, f: 3200, v: v * 0.4 }); },
    soplo({ t = 0, d = 0.2, f = 900, f2, v = 0.25, q = 1 } = {}) { if (!c) return; const t0 = Math.max(c.currentTime, t || 0); const n = c.createBufferSource(); n.buffer = ruido; n.loop = true; const b = c.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t0); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t0 + d); const g = c.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(v, t0 + d * 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d); n.connect(b); b.connect(g); g.connect(salida); n.start(t0, Math.random() * 0.5); n.stop(t0 + d + 0.02); },
    voz(f1, f2, d, { v = 0.2, tipo = 'sawtooth', temblor = 0, corte = 900 } = {}) { if (!c) return; const t0 = c.currentTime; const o = c.createOscillator(); const l = c.createBiquadFilter(); const g = c.createGain(); l.type = 'lowpass'; l.frequency.value = corte; o.type = tipo; o.frequency.setValueAtTime(f1, t0); o.frequency.linearRampToValueAtTime(f2, t0 + d); if (temblor) { const w = c.createOscillator(); const h = c.createGain(); w.frequency.value = 11; h.gain.value = temblor; w.connect(h); h.connect(o.frequency); w.start(t0); w.stop(t0 + d); } g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(v, t0 + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d); o.connect(l); l.connect(g); g.connect(salida); o.start(t0); o.stop(t0 + d); },
    balido() { s.voz(420, 360, 0.55, { v: 0.09, temblor: 26, corte: 1500 }); },
    rugido() { s.voz(105, 52, 1.1, { v: 0.4, temblor: 9, corte: 420 }); s.soplo({ d: 0.9, f: 320, f2: 140, v: 0.35 }); },
    piedra() { s.soplo({ d: 0.09, f: 1500, v: 0.5, q: 2 }); s.tambor(true, { v: 0.35 }); },
    bronce() { for (const f of [523, 811, 1240, 1877]) s.cuerda(f, { v: 0.1, d: 0.7, tipo: 'sine' }); },
    trompeta(f = 293, d = 0.7) { s.voz(f * 0.98, f, d, { v: 0.13, corte: 1700 }); s.voz(f * 1.495, f * 1.5, d, { v: 0.07, corte: 1500 }); },
    logro() { const t = s.ahora; [0, 4, 7, 12, 16].forEach((n, i) => s.cuerda(293.7 * 2 ** (n / 12), { t: t + i * 0.09, v: 0.25, d: 1.8 })); },
    toque() { s.cuerda(587, { v: 0.1, d: 0.35 }); },
    /** Música de fondo por compases de 8 corcheas; `capas` decide cuánto suena. */
    musica(o) { pista = o ? { bpm: 84, base: 146.8, escala: [0, 2, 3, 5, 7, 9, 10], capas: 1, frase: [0, 4, 2, 4, 5, 4, 2, 1, 0, 2, 4, 7, 6, 4, 3, 1], inicio: s.ahora + 0.15, n: 0, ...o } : null; return pista; },
    paso() {
      if (!c || !pista || c.state !== 'running') return; const p = pista; const d = 30 / p.bpm; if (p.inicio + p.n * d < c.currentTime - 0.5) p.n = Math.ceil((c.currentTime - p.inicio) / d);
      while (p.inicio + p.n * d < c.currentTime + 0.18) { const t = p.inicio + p.n * d; const i = p.n++; const nota = (g) => p.base * 2 ** ((p.escala[((g % 7) + 7) % 7] + 12 * Math.floor(g / 7)) / 12);
        const g = p.frase[(i >> (p.lento ? 1 : 0)) % p.frase.length]; if (!p.lento || i % 2 === 0) if ((i * 7) % 5 !== 3) s.cuerda(nota(g + 7), { t, v: 0.085, d: 1.4 });
        if (i % 8 === 0) s.cuerda(nota(0) / 2, { t, v: 0.16, d: 3 });
        if (p.capas >= 2 && i % 2 === 0) s.tambor(i % 4 === 0, { t, v: 0.32 }); if (p.capas >= 3 && i % 2) s.tambor(false, { t, v: 0.13 }); if (p.capas >= 5 && i % 2 === 0) s.cuerda(nota(g + 9), { t, v: 0.08, d: 0.8 }); if (p.capas >= 6 && i % 16 === 0) s.trompeta(nota(7), 0.8); }
    },
  };
  return s;
}
