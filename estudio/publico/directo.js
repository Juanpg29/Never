// Transmite a Facebook: codifica aquí y manda RTMP por un puente (worker.js) que solo lo reenvía cifrado.
import { Rtmp } from '/rtmp.js';
const ANCHO = 1280, ALTO = 720, FPS = 30, MAXIMO = 2.5e6, MINIMO = 6e5, SONIDO = 128e3;
const URL_FB = 'rtmps://live-api-s.facebook.com:443/rtmp/';
const bytes = d => d instanceof ArrayBuffer ? new Uint8Array(d) : new Uint8Array(d.buffer, d.byteOffset, d.byteLength);
/** Acepta la clave sola o la dirección completa con la clave al final. */
export const limpiarClave = t => { const k = t.trim().replace(/^rtmps?:\/\/[^/]+\/rtmp\//i, ''); return /^[\w.~%?&=+:|-]{10,500}$/.test(k) ? k : null; };
async function ajusteVideo(ritmo) {
  if (!window.VideoEncoder) return null;
  for (const codec of ['avc1.4d401f', 'avc1.42e01f', 'avc1.42001f', 'avc1.64001f']) for (const mas of [{ bitrateMode: 'constant' }, {}]) {
    const c = { codec, width: ANCHO, height: ALTO, bitrate: ritmo, framerate: FPS, latencyMode: 'realtime', avc: { format: 'avc' }, ...mas };
    try { if ((await VideoEncoder.isConfigSupported(c)).supported) return c; } catch { /* otra */ }
  }
  return null;
}
/** Codificador AAC: el del equipo si lo tiene (iOS 26, Chrome); si no, uno en WebAssembly. alSalir(datos, muestra), alCabecera(asc). */
async function crearSonido(ritmo, alCabecera, alSalir, alFallar) {
  const c = { codec: 'mp4a.40.2', sampleRate: ritmo, numberOfChannels: 2, bitrate: SONIDO };
  if (window.AudioEncoder && await AudioEncoder.isConfigSupported(c).then(r => r.supported, () => false)) {
    const e = new AudioEncoder({ error: alFallar, output: (t, m) => { if (m?.decoderConfig?.description) alCabecera(bytes(m.decoderConfig.description).slice()); const d = new Uint8Array(t.byteLength); t.copyTo(d); alSalir(d, t.timestamp * ritmo / 1e6); } });
    e.configure(c);
    return { meter(trozo, n) { const a = new AudioData({ format: 'f32', sampleRate: ritmo, numberOfFrames: 1024, numberOfChannels: 2, timestamp: Math.round(n * 1e6 / ritmo), data: trozo }); e.encode(a); a.close(); }, cerrar() { if (e.state !== 'closed') e.close(); } };
  }
  const w = new Worker('/aac.js'); let id = 0, ctx = 0;
  const pedir = (type, data, pasa = []) => w.postMessage({ id: id++, command: { type, data } }, pasa);
  await new Promise((bien, mal) => {
    w.onerror = () => { mal(new Error('sonido')); alFallar(new Error('sonido')); };
    w.onmessage = ({ data: r }) => {
      if (!r.success) { mal(r.error); return alFallar(r.error); }
      if (r.data.type === 'init') { ctx = r.data.ctx; alCabecera(new Uint8Array(r.data.extradata)); bien(); } else for (const p of r.data.packets) alSalir(new Uint8Array(p.encodedData), p.pts);
    };
    pedir('init', { numberOfChannels: 2, sampleRate: ritmo, bitrate: SONIDO });
  });
  return { meter: (trozo, n) => pedir('encode', { ctx, audioData: trozo.buffer, timestamp: n }, [trozo.buffer]), cerrar: () => w.terminate() };
}
/** alCambiar(estado, detalle): conectando, enviando, reconectando, fin. */
export async function transmitir({ lienzo, audio, nodo, clave, alCambiar }) {
  let vivo = true, ws, rtmp, publica = false, algunaVez = false, intentos = 0, lista = [], enviado = 0, escrito = 0, ritmo = MAXIMO, buenas = 0, plazo, reintento, firme;
  let avcC = null, asc = null, pideClave = true, ultimaClave = -1e9, esperaClave = true, tarde = 0, ultimoT = -1, ultimoS = -1, cuadros = 0, perdidos = 0, medido = 0;
  const ajuste = await ajusteVideo(ritmo); if (!ajuste) throw new Error('video');
  const aparte = lienzo.width === ANCHO ? null : Object.assign(document.createElement('canvas'), { width: ANCHO, height: ALTO }), ca = aparte?.getContext('2d', { alpha: false });
  await audio.audioWorklet.addModule('/oreja.js');
  const cero = audio.currentTime, salida = audio.sampleRate === 44100 ? 44100 : 48000;
  const caer = motivo => { if (!vivo) return; parar(); alCambiar('fin', motivo); };
  const video = new VideoEncoder({ error: () => caer('codificador'), output: (t, m) => {
    if (m?.decoderConfig?.description) { avcC = bytes(m.decoderConfig.description).slice(); if (publica) rtmp.video(t.timestamp / 1000, true, true, avcC); }
    if (!publica || !avcC || esperaClave && t.type !== 'key') return;
    esperaClave = false; const d = new Uint8Array(t.byteLength); t.copyTo(d);
    ultimoT = Math.max(ultimoT, t.timestamp / 1000); rtmp.video(ultimoT, t.type === 'key', false, d); cuadros++;
  } });
  video.configure(ajuste);
  let sonido, desfase = null, n = 0;
  try {
    sonido = await crearSonido(salida, d => { asc = d; if (publica) rtmp.sonido(Math.max(0, ultimoS), true, d); }, (d, muestra) => {
      if (!publica) return; ultimoS = Math.max(ultimoS, desfase + muestra * 1000 / salida, 0); rtmp.sonido(ultimoS, false, d);
    }, () => caer('codificador'));
  } catch (e) { video.close(); throw e; }
  const oreja = new AudioWorkletNode(audio, 'oreja', { channelCount: 2, channelCountMode: 'explicit', outputChannelCount: [2] }), mudo = audio.createGain();
  oreja.port.onmessage = ({ data }) => { if (!vivo) return; desfase ??= (data.inicio - cero) * 1000; sonido.meter(data.trozo, n); n += 1024; };
  mudo.gain.value = 0; nodo.connect(oreja); oreja.connect(mudo); mudo.connect(audio.destination);

  const vaciar = () => { if (!lista.length || ws?.readyState !== 1) return; const b = new Blob(lista); lista = []; enviado += b.size; ws.send(b); };
  function abrir() {
    if (!vivo) return;
    const w = ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/directo`);
    w.binaryType = 'arraybuffer'; lista = []; enviado = escrito = 0; publica = false;
    plazo = setTimeout(() => w.close(), 15_000);
    w.onopen = () => {
      rtmp = new Rtmp({ app: 'rtmp', url: URL_FB, clave, mandar: b => lista.push(b), alFallar: () => { if (!algunaVez) caer('clave'); else w.close(); }, alPublicar: () => {
        clearTimeout(plazo); publica = true; esperaClave = pideClave = true;
        rtmp.datos({ width: ANCHO, height: ALTO, videocodecid: 7, videodatarate: ritmo / 1000, framerate: FPS, audiocodecid: 10, audiodatarate: SONIDO / 1000, audiosamplerate: salida, audiosamplesize: 16, stereo: true });
        const t = (audio.currentTime - cero) * 1000; if (avcC) rtmp.video(t, true, true, avcC); if (asc) rtmp.sonido(t, true, asc);
        // Con una clave mala puede aceptar y cortar enseguida: solo cuenta si se sostiene.
        firme = setTimeout(() => { algunaVez = true; intentos = 0; alCambiar('enviando'); }, 2500);
      } });
      vaciar();
    };
    w.onmessage = e => {
      if (w !== ws) return;
      if (typeof e.data === 'string') { escrito = JSON.parse(e.data).escrito ?? escrito; return; }
      try { rtmp.llegan(new Uint8Array(e.data)); } catch { w.close(); } if (!publica) vaciar();
    };
    w.onclose = () => {
      clearTimeout(firme); if (w !== ws || !vivo) return; clearTimeout(plazo); publica = false;
      // Con una clave mala, Facebook suele cortar sin decir nada.
      if (!algunaVez && ++intentos >= 2) return caer('clave');
      if (algunaVez && ++intentos > 20) return caer('red');
      alCambiar(algunaVez ? 'reconectando' : 'conectando'); reintento = setTimeout(abrir, Math.min(1000 * intentos, 5000));
    };
  }
  const latido = setInterval(() => {
    vaciar(); if (!publica) return;
    // Si la red no da abasto: primero se baja la calidad y, si sigue, se saltan cuadros.
    const falta = enviado - escrito, seg = falta * 8 / ritmo;
    if (seg > 1.2) { buenas = 0; if (performance.now() - tarde > 3000 && ritmo > MINIMO) { tarde = performance.now(); ritmo = Math.max(MINIMO, ritmo * .7); video.configure({ ...ajuste, bitrate: ritmo }); pideClave = true; } }
    else if (++buenas > 300 && ritmo < MAXIMO) { buenas = 0; ritmo = Math.min(MAXIMO, ritmo * 1.25); video.configure({ ...ajuste, bitrate: ritmo }); pideClave = true; }
  }, 100);
  function cuadro() {
    if (!vivo || video.state !== 'configured') return;
    const t = Math.round((audio.currentTime - cero) * 1e6); if (t <= medido) return; medido = t;
    if (!publica && avcC) return;
    if (video.encodeQueueSize > 4 || (enviado - escrito) * 8 / ritmo > 3) { perdidos++; if ((enviado - escrito) * 8 / ritmo > 3) esperaClave = pideClave = true; return; }
    ca?.drawImage(lienzo, 0, 0, ANCHO, ALTO);
    const f = new VideoFrame(aparte || lienzo, { timestamp: t }), key = pideClave || t - ultimaClave >= 1.98e6;
    if (key) { ultimaClave = t; pideClave = false; } video.encode(f, { keyFrame: key }); f.close();
  }
  function parar() {
    if (!vivo) return; vivo = false; clearInterval(latido); clearTimeout(firme); clearTimeout(plazo); clearTimeout(reintento);
    try { rtmp?.fin(); vaciar(); } catch { /* ya cortado */ } const w = ws; setTimeout(() => w?.close(), 500);
    try { nodo.disconnect(oreja); } catch { /* ya suelto */ } oreja.disconnect(); mudo.disconnect(); oreja.port.onmessage = null; sonido.cerrar(); if (video.state !== 'closed') video.close();
  }
  alCambiar('conectando'); abrir();
  return { cuadro, parar, datos: () => ({ ritmo, cuadros, perdidos, atraso: (enviado - escrito) * 8 / ritmo }) };
}
