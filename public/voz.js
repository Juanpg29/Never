// Voz sin enviar audio a terceros: solo reconocimiento dentro del equipo y voces locales.
// El dictado normal de Chrome manda el audio a Google; por eso no se usa si no hay versión local.
import { trasLlamada } from './hola.js';

// La primera escucha solo conoce estas palabras: no puede transcribir una conversación. Las parecidas evitan confusiones.
const GUARDIA = JSON.stringify(['hola alba', 'oye alba', 'hola', 'oye', 'alba', 'hola ana', 'hola alma', 'hola elba', 'hola habla', 'hola alta', 'hola buenas', 'hora larga', 'mi hermana alba', 'al alba', 'el alma', 'alma', '[unk]']);
const cuentaLlamadas = (t) => (t.match(/\b(?:hola|oye) alba\b/g) ?? []).length;

/** Motor de voz propio (Vosk en WebAssembly): funciona también en iPhone y Firefox. */
function crearMotor(pedir) {
  let obrero = null; let cargando = null; let ctx = null; let flujo = null; let nodo = null; let tasa = 0; let n = 0; const oyentes = new Map();
  const decir = (m, t) => obrero.postMessage(m, t ?? []);
  function cargar() {
    return cargando ??= (async () => {
      await pedir('POST', 'voz'); obrero = new Worker('/voz/motor.js', { type: 'module' });
      await new Promise((bien, mal) => {
        obrero.onerror = () => mal(new Error('Este navegador no pudo abrir el motor de voz.'));
        obrero.onmessage = ({ data: d }) => { if (!d) return; if (d.event === 'load') return bien(); if (d.event === 'error' && !d.recognizerId) return mal(new Error('No se pudo cargar el modelo de voz en este equipo.')); if (d.result) oyentes.get(d.recognizerId)?.(d); };
        decir({ action: 'set', key: 'logLevel', value: -2 }); decir({ action: 'load', wasmUrl: '/voz/motor.wasm', modelUrl: '/voz/es-042.zip' });
      });
    })().catch((e) => { obrero?.terminate(); obrero = cargando = null; throw e; });
  }
  /** Un reconocedor; alOir recibe todo lo dicho desde que se creó y si la frase terminó. */
  function reconocer(gramatica, alOir) {
    const id = `r${++n}`; let dicho = ''; oyentes.set(id, ({ event, result }) => { const fin = event === 'result'; const t = fin ? result.text : result.partial; alOir(`${dicho} ${t ?? ''}`.trim(), fin, t ?? ''); if (fin && t && !gramatica) dicho = `${dicho} ${t}`; });
    decir({ action: 'create', recognizerId: id, sampleRate: tasa, grammar: gramatica });
    return { dar: (x) => { const y = x.map((v) => v * 32768); decir({ action: 'audioChunk', recognizerId: id, data: y, sampleRate: tasa }, [y.buffer]); }, quitar: () => { oyentes.delete(id); decir({ action: 'remove', recognizerId: id }); } };
  }
  function cerrar() { flujo?.getTracks().forEach((t) => t.stop()); ctx?.close(); ctx = flujo = nodo = null; }
  /** Abre el micrófono. Pide permiso antes de descargar nada. */
  async function abrir(alSonar, alPerder) {
    cerrar(); const c = ctx = new AudioContext(); const f = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
    if (ctx !== c) { f.getTracks().forEach((t) => t.stop()); return false; }
    flujo = f; tasa = c.sampleRate; await Promise.all([c.audioWorklet.addModule('/oido.js'), cargar()]); if (ctx !== c) return false;
    nodo = new AudioWorkletNode(c, 'oido', { numberOfOutputs: 0 }); nodo.port.onmessage = ({ data }) => { if (ctx === c) alSonar(data); }; c.createMediaStreamSource(f).connect(nodo);
    f.getAudioTracks()[0].onended = () => { if (ctx === c) alPerder(); };
    if (c.state !== 'running') { c.resume(); addEventListener('pointerdown', () => { if (ctx === c) c.resume(); }, { once: true }); }
    return true;
  }
  function tono() { if (!ctx) return; const t = ctx.currentTime; const g = ctx.createGain(); g.connect(ctx.destination); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.08, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4); for (const [hz, d] of [[523, 0], [784, 0.11]]) { const o = ctx.createOscillator(); o.frequency.value = hz; o.connect(g); o.start(t + d); o.stop(t + 0.42); } }
  return { abrir, cerrar, reconocer, tono, posible: () => !!(window.AudioWorkletNode && window.Worker && window.WebAssembly && navigator.mediaDevices?.getUserMedia) };
}
const porQue = (e) => (e.name === 'NotAllowedError' ? 'Permita el micrófono en su navegador para usar la voz.' : e.name === 'NotFoundError' ? 'Este equipo no tiene micrófono.' : e.message || 'La voz no está disponible en este equipo.');

export function crearVoz({ pedir }) {
  const R = window.SpeechRecognition ?? window.webkitSpeechRecognition; const IDIOMAS = ['es-US', 'es-MX', 'es-ES']; let idioma = null; let rec = null; let previo = null;
  const motor = crearMotor(pedir); let modo = null; let guardia = null; let libre = null; let vistas = 0; let ultimos = []; let quien = null; let sordo = false; let dictado = null; let puede = null;
  const local = () => window.speechSynthesis?.getVoices().find((v) => v.localService && /^es/i.test(v.lang));
  const despertable = () => (puede ??= motor.posible() ? pedir('GET', 'voz').then((v) => v.posible).catch(() => { puede = null; return false; }) : Promise.resolve(false));
  // Se pregunta al pulsar el micrófono, no al abrir: hay navegadores donde esta consulta falla.
  async function buscar() { if (!R?.available) return null; for (const l of IDIOMAS) { const s = await R.available({ langs: [l], processLocally: true }); if (s === 'available' || s === 'downloadable') return { l, bajar: s !== 'available' }; } return null; }

  // ---------- escucha de «Hola Alba» ----------
  function soltar() { libre?.quitar(); libre = null; }
  function guardar() { soltar(); guardia?.quitar(); vistas = 0; ultimos = []; modo = 'guardia'; guardia = motor.reconocer(GUARDIA, (todo, fin, t) => { if (modo === 'guardia') { const c = cuentaLlamadas(t); if (c > vistas) { vistas = c; comprobar(); } } if (fin) vistas = 0; }); }
  /** Pareció oír su nombre: se repasan los últimos segundos con el vocabulario completo antes de despertar. */
  function comprobar() {
    modo = 'prueba'; let seguidas = 0; let quedan = 7;
    libre = motor.reconocer(undefined, (todo) => {
      const t = trasLlamada(todo);
      if (modo === 'despierta') return t !== null && quien?.texto(t);
      if (modo !== 'prueba') return; seguidas = t === null ? 0 : seguidas + 1;
      if (seguidas >= 2) { modo = 'despierta'; quien?.despierta(); if (modo === 'despierta') quien?.texto(t); } else if (--quedan < 0) { soltar(); modo = 'guardia'; }
    });
    const junto = new Float32Array(ultimos.reduce((s, x) => s + x.length, 0)); let i = 0; for (const x of ultimos) { junto.set(x, i); i += x.length; } libre.dar(junto);
  }
  function alSonar(x) {
    if (sordo || !modo) return; if (modo === 'dicta') return libre?.dar(x);
    ultimos.push(x); if (ultimos.length > 12) ultimos.shift();
    if (modo !== 'despierta') guardia?.dar(x); if (modo !== 'guardia') libre?.dar(x);
  }
  function cesar() { soltar(); guardia?.quitar(); guardia = null; modo = null; ultimos = []; quien = null; sordo = false; motor.cerrar(); }
  async function dictarConMotor({ texto, estado, error }) {
    const antes = quien; const alPerder = () => { fin(); error('El dictado se detuvo.'); };
    const fin = () => { if (!dictado) return; dictado = null; estado(false); if (antes && quien === antes) guardar(); else if (!quien) { soltar(); modo = null; motor.cerrar(); } };
    dictado = fin; estado(true);
    try { if (!modo) { error('Preparando el dictado. La primera vez tarda un poco.'); if (!await motor.abrir(alSonar, alPerder)) return; } if (!dictado) return motor.cerrar(); soltar(); modo = 'dicta'; libre = motor.reconocer(undefined, (t) => { if (dictado === fin) texto(t); }); } catch (e) { fin(); motor.cerrar(); error(porQue(e)); }
  }

  return {
    despertable, aviso: 'El reconocimiento ocurre dentro de este equipo. El audio no se guarda ni se envía; a Alba solo le llega el texto de su petición.',
    async vigilar(x) {
      quien = x;
      try { if (!await motor.abrir(alSonar, () => { if (quien === x) { cesar(); x.fin('Se cerró el micrófono'); } })) return; if (quien !== x) return; guardar(); x.listo(); } catch (e) { if (quien === x) { cesar(); x.fin(porQue(e), e.name === 'NotAllowedError'); } }
    },
    dormir: () => { if (quien && modo) guardar(); }, cesar, pausar: (si) => { sordo = si; if (!si && quien && modo) guardar(); }, tono: motor.tono,

    disponible: () => (previo ??= (async () => {
      if (window.speechSynthesis && !speechSynthesis.getVoices().length) await new Promise((s) => { speechSynthesis.onvoiceschanged = s; setTimeout(s, 1500); });
      return { oye: !!R?.available || await despertable(), habla: !!local() };
    })()),
    async empezar(x) {
      const { texto, estado, error } = x;
      try {
        if (quien && modo) return await dictarConMotor(x); // el micrófono ya está abierto
        idioma ??= await buscar(); if (!idioma) return await despertable() ? await dictarConMotor(x) : error('Este equipo no tiene dictado privado en español. Puede usar el dictado de su teclado.');
        if (idioma.bajar) { error('Descargando el dictado en español para este equipo'); if (!await R.install({ langs: [idioma.l], processLocally: true })) return error('No se pudo descargar el dictado.'); idioma.bajar = false; }
        rec = new R(); Object.assign(rec, { lang: idioma.l, processLocally: true, continuous: true, interimResults: true });
        rec.onresult = (e) => texto([...e.results].map((r) => r[0].transcript).join('')); rec.onend = () => { rec = null; estado(false); }; rec.onerror = (e) => { if (e.error !== 'aborted') error(e.error === 'not-allowed' ? 'Permita el micrófono para dictar.' : 'El dictado se detuvo.'); };
        rec.start(); estado(true);
      } catch { estado(false); error('El dictado no está disponible en este equipo.'); }
    },
    parar: () => { if (dictado) dictado(); else rec?.stop(); },
    hablar(t, estado) { speechSynthesis.cancel(); const s = new SpeechSynthesisUtterance(t); s.voice = local(); s.lang = s.voice.lang; s.onend = s.onerror = () => estado(false); estado(true); speechSynthesis.speak(s); },
    callar: () => window.speechSynthesis?.cancel(),
  };
}
