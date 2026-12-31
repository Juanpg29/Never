import qrcode from '/qr.js';
import { ICE, azar, sala } from '/enlace.js';
import { limpiarClave, transmitir } from '/directo.js';
const $ = id => document.getElementById(id);
const crear = (t, p = {}, ...h) => { const e = Object.assign(document.createElement(t), p); e.append(...h); return e; };
const W = 1920, H = 1080, LETRA = "system-ui, 'Segoe UI', sans-serif";
// Un celular no comparte pantalla ni abre una segunda, y dibuja a 720p para no calentarse.
const MOVIL = matchMedia('(pointer: coarse)').matches && !navigator.mediaDevices?.getDisplayMedia || /Android|iPhone|iPad/.test(navigator.userAgent);
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
const NAVEGADOR = IOS ? 'Safari' : 'Google Chrome';
const avisar = t => { $('aviso').textContent = t || ''; };

// ---- Lo que se recuerda en esta computadora ----
const NORMAL = { mic: '', cam1: '', cam2: 'no', autovoz: true, limpio: false, sonP: true, son1: true, son2: false, son3: false, volumen: '100', banner: false, logo: true, cambio: '600', 't-nombre': 'ICM Rivieras de Cupey', 't-linea': 'Cupey, Puerto Rico', 't-entrada': 'En breve comenzamos', 't-texto': 'Bienvenidos', 't-despedida': 'Gracias por acompañarnos' };
let ajustes = { ...NORMAL };
try { ajustes = { ...NORMAL, ...JSON.parse(localStorage.getItem('estudio')) }; } catch { /* sin memoria: se usa lo normal */ }
const guardar = () => { try { localStorage.setItem('estudio', JSON.stringify(ajustes)); } catch { /* da igual */ } };
for (const [k, v] of Object.entries(ajustes)) {
  const c = $(k); if (!c || c.tagName === 'SELECT' && k !== 'cambio') continue;
  if (c.type === 'checkbox') c.checked = v; else c.value = v;
  c.addEventListener('input', () => { ajustes[k] = c.type === 'checkbox' ? c.checked : c.value; guardar(); });
}

// ---- Imágenes ----
const cargar = src => { const i = new Image(); i.src = src; return i; };
const imagenLogo = cargar('/logo-blanco.png'), imagenFondo = cargar('/fondo.svg');
const fondo = crear('canvas', { width: W, height: H });
imagenFondo.onload = () => fondo.getContext('2d').drawImage(imagenFondo, 0, 0, W, H);
const nuevoVideo = () => crear('video', { muted: true, playsInline: true, autoplay: true });
const entrada = Object.assign(nuevoVideo(), { loop: true, src: '/entrada.mp4' });
entrada.play().catch(() => {});
const fuentes = { cam1: nuevoVideo(), cam2: nuevoVideo(), cam3: nuevoVideo(), pantalla: nuevoVideo() };
// En iPhone un video que no está en la página puede quedarse congelado.
for (const v of [entrada, ...Object.values(fuentes)]) { v.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:.01;pointer-events:none'; document.body.append(v); }
let foto = null;
const viva = v => v.srcObject?.active && v.readyState > 1 && v.videoWidth > 0;

// ---- Dibujo ----
function cubrir(c, v, w, h, x = 0, y = 0, ancho = W, alto = H, entero = false) {
  const k = (entero ? Math.min : Math.max)(ancho / w, alto / h), a = w * k, b = h * k;
  c.save(); c.beginPath(); c.rect(x, y, ancho, alto); c.clip();
  c.drawImage(v, x + (ancho - a) / 2, y + (alto - b) / 2, a, b); c.restore();
}
function partir(c, texto, ancho) {
  return texto.split('\n').flatMap(p => {
    const filas = [''];
    for (const t of p.split(/\s+/)) { const u = (filas.at(-1) + ' ' + t).trim(); if (filas.at(-1) && c.measureText(u).width > ancho) filas.push(t); else filas[filas.length - 1] = u; }
    return filas;
  });
}
/** Texto centrado, con la letra más grande que cabe. */
function escribir(c, texto, y, alto, maximo, peso = 500) {
  let t = maximo, filas;
  for (;; t -= 4) { c.font = `${peso} ${t}px ${LETRA}`; filas = partir(c, texto, W * .84); if (t <= 24 || filas.length * t * 1.25 <= alto && filas.every(f => c.measureText(f).width <= W * .84)) break; }
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
  filas.forEach((f, i) => c.fillText(f, W / 2, y + alto / 2 + (i - (filas.length - 1) / 2) * t * 1.25));
}
function camara(c, cual, nombre) {
  const v = fuentes[cual];
  if (viva(v)) return cubrir(c, v, v.videoWidth, v.videoHeight);
  c.drawImage(fondo, 0, 0); escribir(c, `${nombre} sin señal`, 440, 200, 64);
}
const ESCENAS = {
  entrada: { nombre: 'Entrada', dibujar(c) {
    if (entrada.readyState > 1) c.drawImage(entrada, 0, 0, W, H); else c.drawImage(fondo, 0, 0);
    escribir(c, ajustes['t-entrada'], 890, 120, 48);
  } },
  cam1: { nombre: 'Cámara 1', capas: true, dibujar: c => camara(c, 'cam1', 'Cámara 1') },
  cam2: { nombre: 'Cámara 2', capas: true, dibujar: c => camara(c, 'cam2', 'Cámara 2') },
  cam3: { nombre: 'Cámara 3', capas: true, dibujar: c => camara(c, 'cam3', 'Cámara 3') },
  pantalla: { nombre: MOVIL ? 'Foto' : 'Pantalla', capas: true, dibujar(c) {
    const p = fuentes.pantalla, v = fuentes.cam1;
    c.drawImage(fondo, 0, 0);
    if (foto) cubrir(c, foto, foto.width, foto.height, 0, 0, W, H, true);
    else if (viva(p)) cubrir(c, p, p.videoWidth, p.videoHeight, 0, 0, W, H, true);
    else return escribir(c, MOVIL ? 'Elija una foto más abajo' : 'Pulse «Compartir una pantalla»', 440, 200, 64);
    if (viva(v)) { c.fillStyle = '#fff'; c.fillRect(W - 504, 40, 464, 264); cubrir(c, v, v.videoWidth, v.videoHeight, W - 500, 44, 456, 256); }
  } },
  texto: { nombre: 'Texto', logo: true, dibujar(c) { c.drawImage(fondo, 0, 0); escribir(c, ajustes['t-texto'], 100, 760, 150); } },
  despedida: { nombre: 'Despedida', dibujar(c) {
    c.drawImage(fondo, 0, 0);
    if (imagenLogo.naturalWidth) { const a = 1000, h = a * imagenLogo.naturalHeight / imagenLogo.naturalWidth; c.drawImage(imagenLogo, (W - a) / 2, 200, a, h); }
    escribir(c, ajustes['t-despedida'], 760, 160, 64);
  } },
};
// Teléfonos conectados, por puesto: el 2 es la Cámara 2 y el 3, la Cámara 3.
const PUESTOS = [2, 3], remotas = {}, entrantes = {}, visto = {};
let conectando = false; // mientras tanto, los avisos de equipos nuevos no abren la cámara otra vez
let telefono = null, actual = 'entrada', previa = null, desde = 0, subida = 0, brilloLogo = 0;
if (MOVIL) Object.assign($('lienzo'), { width: 1280, height: 720 });
const c = $('lienzo').getContext('2d', { alpha: false });
c.setTransform($('lienzo').width / W, 0, 0, $('lienzo').height / H, 0, 0);
const aparte = crear('canvas', { width: W, height: H }), ca = aparte.getContext('2d', { alpha: false });

function banner(k) {
  if (k <= 0) return;
  c.save(); c.translate(0, (1 - k) * 200);
  const ola = (y, mueve) => { c.beginPath(); for (let x = 0; x <= W; x += 24) c.lineTo(x, y + Math.sin((x + mueve) / 153) * 16); };
  const m = performance.now() / 14;
  ola(940, m); c.lineTo(W, H + 200); c.lineTo(0, H + 200); c.fillStyle = '#071630'; c.fill();
  c.lineWidth = 7; c.strokeStyle = '#0a9cff'; ola(940, m); c.stroke();
  c.lineWidth = 4; c.strokeStyle = '#1c62d6'; ola(953, m); c.stroke();
  c.textAlign = 'left'; c.textBaseline = 'middle';
  c.fillStyle = '#fff'; c.font = `700 44px ${LETRA}`; c.fillText(ajustes['t-nombre'], 76, 1002, 1380);
  c.fillStyle = '#8fd0ff'; c.font = `400 30px ${LETRA}`; c.fillText(ajustes['t-linea'], 76, 1047, 1380);
  c.restore();
}
function dibujar() {
  const ahora = performance.now(), dura = +ajustes.cambio, k = previa && dura ? Math.min(1, (ahora - desde) / dura) : 1;
  if (k < 1) {
    ESCENAS[previa].dibujar(c); ESCENAS[actual].dibujar(ca);
    c.globalAlpha = k; c.drawImage(aparte, 0, 0); c.globalAlpha = 1;
  } else { previa = null; ESCENAS[actual].dibujar(c); }
  const e = ESCENAS[actual], paso = dura ? .07 : 1, hacia = (v, meta) => v < meta ? Math.min(meta, v + paso) : Math.max(meta, v - paso);
  subida = hacia(subida, e.capas && ajustes.banner ? 1 : 0);
  brilloLogo = hacia(brilloLogo, (e.capas || e.logo) && ajustes.logo ? 1 : 0);
  banner(1 - (1 - subida) ** 3);
  if (brilloLogo && imagenLogo.naturalWidth) {
    const h = 118 - 26 * subida, a = h * imagenLogo.naturalWidth / imagenLogo.naturalHeight;
    c.save(); c.globalAlpha = brilloLogo; c.shadowColor = 'rgb(4 15 38 / .85)'; c.shadowBlur = subida < 1 ? 14 : 0;
    c.drawImage(imagenLogo, W - 57 - a, H - 43 + 25 * subida - h, a, h); c.restore();
  }
}

// ---- Escenas ----
const TECLAS = ['entrada', 'cam1', 'cam2', 'pantalla', 'texto', 'despedida', 'cam3'];
const botones = Object.entries(ESCENAS).map(([id, e]) => {
  const mini = crear('canvas', { width: 320, height: 180 });
  const b = crear('button', { onclick: () => poner(id), title: `Tecla ${TECLAS.indexOf(id) + 1}`, hidden: id === 'cam3' }, mini, crear('span', { textContent: e.nombre }));
  b.dataset.escena = id;
  return { id, b, mini: mini.getContext('2d', { alpha: false }) };
});
$('escenas').append(...botones.map(x => x.b));
function poner(id) {
  if (id !== actual) { previa = actual; actual = id; desde = performance.now(); if (id === 'entrada') entrada.currentTime = 0; }
  for (const x of botones) x.b.setAttribute('aria-pressed', String(x.id === id));
  avisarAire();
}
poner(actual);
addEventListener('keydown', e => {
  if (e.target.closest('input, textarea, select') || e.ctrlKey || e.metaKey || e.altKey) return;
  const x = botones.find(b => b.id === TECLAS[+e.key - 1]); if (x && !x.b.hidden) poner(x.id);
});
let vuelta = 0;
new Worker('/reloj.js').onmessage = () => {
  dibujar(); directo?.cuadro(); medir(); medirCanales();
  // Las miniaturas se turnan: así no gastan más que una escena.
  if (!document.hidden && ++vuelta % 3 === 0) { const x = botones[vuelta / 3 % botones.length]; x.mini.setTransform(320 / W, 0, 0, 180 / H, 0, 0); ESCENAS[x.id].dibujar(x.mini); }
};

// ---- Sonido ----
let directo = null, audio, tope, ganancia, analizador, mezcla, muestras, entradaMic = null, entradaPantalla = null, silenciado = false, pico = -60;
function prepararAudio() {
  // En iPhone, tras una llamada, puede quedar esperando: no se deja colgado el botón.
  if (navigator.audioSession) try { navigator.audioSession.type = 'play-and-record'; } catch { /* solo en iPhone nuevos */ }
  if (audio) return Promise.race([audio.resume().catch(() => {}), new Promise(r => setTimeout(r, 800))]);
  audio = new AudioContext({ latencyHint: 'interactive' });
  ganancia = audio.createGain(); analizador = audio.createAnalyser(); mezcla = audio.createMediaStreamDestination();
  analizador.fftSize = 2048; muestras = new Float32Array(2048);
  // Tope final: por mucho que suba la voz, no se distorsiona.
  tope = audio.createDynamicsCompressor(); tope.threshold.value = -8; tope.knee.value = 4; tope.ratio.value = 20; tope.attack.value = .002; tope.release.value = .2;
  ganancia.connect(tope); tope.connect(analizador); tope.connect(mezcla); ajustarVolumen();
  if (IOS) { const mudo = audio.createGain(); mudo.gain.value = 0; analizador.connect(mudo); mudo.connect(audio.destination); } // Safari puede no mover el sonido si nada llega a la salida
  audio.onstatechange = () => { if (audio.state !== 'running' && !document.hidden) audio.resume().catch(() => {}); };
  audio.resume().catch(() => {});
  for (const n of [1, 2, 3]) abrirCanal(n);
  // La pantalla compartida pasa por lo mismo que las voces: se oye en la grabación y en Facebook, y se ve en el medidor.
  compartida = { paso: audio.createGain(), mira: audio.createAnalyser(), datos: new Float32Array(1024) }; compartida.mira.fftSize = 1024;
  compartida.paso.gain.value = ajustes.sonP ? 1 : 0; compartida.mira.connect(compartida.paso); compartida.paso.connect(ganancia);
}
let compartida = null, nivelP = -60;
// ---- Qué micrófonos se oyen: 1 es este equipo; 2 y 3, los otros teléfonos ----
const canales = {};
function abrirCanal(n) {
  const k = canales[n] = { mono: audio.createGain(), grave: audio.createBiquadFilter(), sube: audio.createGain(), db: 0, env: -90, voz: -90, ruido: -90, paso: audio.createGain(), mira: audio.createAnalyser(), datos: new Float32Array(1024), fuente: null, nivel: -60, mudoDesde: 0 };
  // Una interfaz puede traer el micrófono en un solo lado: a mono, para que se oiga en los dos. Y sin el zumbido grave.
  k.mono.channelCount = 1; k.mono.channelCountMode = 'explicit'; k.grave.type = 'highpass'; k.grave.frequency.value = 75; k.mono.connect(k.grave); k.grave.connect(k.mira);
  k.mira.fftSize = 1024; k.mira.connect(k.sube); k.sube.connect(k.paso); k.paso.connect(ganancia); k.paso.gain.value = ajustes['son' + n] ? 1 : 0;
  if (n > 1) enganchar(n);
}
/** Lleva cada voz a un nivel parejo. En las pausas no sube, para no levantar el ruido del salón. */
function nivelar(k) {
  let e = 0; for (const v of k.datos) e += v * v;
  const rms = Math.max(-90, 10 * Math.log10(e / k.datos.length || 1e-9));
  k.env = Math.max(rms, k.env - 1.5); k.ruido = Math.min(k.env, k.ruido < -89 ? k.env : k.ruido + .03);
  if (k.env > -65 && (k.env > k.ruido + 8 || k.voz < -89)) k.voz = k.env > k.voz ? k.voz < -89 ? k.env : k.voz + (k.env - k.voz) * .2 : k.voz - .1;
  const meta = !ajustes.autovoz || k.voz < -89 ? 0 : Math.max(-6, Math.min(32, -17 - k.voz));
  if (Math.abs(meta - k.db) < .3) return;
  k.sube.gain.setTargetAtTime(10 ** (meta / 20), audio.currentTime, meta < k.db ? .05 : .4); k.db = meta;
}
function enganchar(n) {
  const k = canales[n], s = remotas[n]?.imagen; if (!k) return;
  k.fuente?.disconnect(); k.fuente = null;
  if (s?.getAudioTracks().length) { k.fuente = audio.createMediaStreamSource(new MediaStream(s.getAudioTracks())); k.fuente.connect(k.mono); }
}
const conMic = n => n === 1 ? ajustes.mic !== 'no' && (!audio || !!entradaMic) : !!remotas[n]?.imagen.getAudioTracks().length;
const suena = () => !silenciado && ([1, 2, 3].some(n => ajustes['son' + n] && conMic(n)) || ajustes.sonP && !!entradaPantalla);
function pintarSonido() {
  for (const n of [1, 2, 3]) {
    const caja = $('son' + n); $('canal' + n).hidden = n > 1 && !remotas[n];
    caja.disabled = n > 1 && !conMic(n); caja.checked = ajustes['son' + n] && !caja.disabled;
    if (n > 1) $('canal' + n).querySelector('span').textContent = `Teléfono de la Cámara ${n}` + (conMic(n) ? '' : ' (sin permiso de micrófono)');
  }
  $('canalP').hidden = !entradaPantalla; $('sonP').checked = ajustes.sonP;
  $('eco').hidden = [1, 2, 3].filter(n => ajustes['son' + n] && conMic(n)).length < 2;
}
for (const n of [1, 2, 3]) $('son' + n).addEventListener('change', () => {
  ajustes['son' + n] = $('son' + n).checked; guardar();
  canales[n]?.paso.gain.setTargetAtTime(ajustes['son' + n] ? 1 : 0, audio.currentTime, .03);
  if (n > 1) avisarAire(n); pintarSonido();
  avisar(audio && !suena() ? 'Ojo: ahora no se oye ningún micrófono.' : '');
});
$('sonP').addEventListener('change', () => { ajustes.sonP = $('sonP').checked; guardar(); compartida?.paso.gain.setTargetAtTime(ajustes.sonP ? 1 : 0, audio.currentTime, .03); avisar(audio && !suena() ? 'Ojo: ahora no se oye nada.' : ''); });
/** Medidor de cada teléfono; y si el micrófono propio da silencio total, se vuelve a abrir una vez. */
let reabierto = false;
function medirCanales() {
  if (entradaPantalla) { compartida.mira.getFloatTimeDomainData(compartida.datos); let m = 0; for (const v of compartida.datos) m = Math.max(m, Math.abs(v)); nivelP = Math.max(-60, 20 * Math.log10(m || 1e-6), nivelP - 2); $('nivelP').value = nivelP + 60; }
  for (const n of [1, 2, 3]) {
    const k = canales[n]; if (!k) continue;
    k.mira.getFloatTimeDomainData(k.datos); nivelar(k); let m = 0; for (const v of k.datos) m = Math.max(m, Math.abs(v));
    k.nivel = Math.max(-60, 20 * Math.log10(m || 1e-6), k.nivel - 2); $('nivel' + n).value = Math.min(60, k.nivel + 60 + k.db);
    if (n > 1) continue;
    if (m || !entradaMic || audio.state !== 'running' || document.hidden || conectando || !ajustes.son1) { k.mudoDesde = 0; if (m) reabierto = false; continue; }
    k.mudoDesde ||= performance.now();
    if (performance.now() - k.mudoDesde > 3000) { k.mudoDesde = 0; if (!reabierto) { reabierto = true; abrirMic(); } else if (!silenciado) avisar('El micrófono de este equipo no da sonido. Cierre otras apps que lo usen y recargue la página.'); }
  }
}
function ajustarVolumen() {
  $('porciento').textContent = ajustes.volumen + ' %';
  ganancia?.gain.setTargetAtTime(silenciado ? 0 : ajustes.volumen / 100, audio.currentTime, .015);
}
$('volumen').addEventListener('input', ajustarVolumen); ajustarVolumen();
$('silencio').onclick = () => { silenciado = !silenciado; $('silencio').setAttribute('aria-pressed', String(silenciado)); $('silencio').textContent = silenciado ? 'Silenciado' : 'Silenciar'; ajustarVolumen(); };
$('limpio').addEventListener('change', async () => { await null; if (audio && ajustes.mic !== 'no') abrirMic(deRepuesto); avisarAire(); });
// Graba cinco segundos de lo que sale y los pone, para oír cómo queda antes de empezar.
$('oir').onclick = async () => {
  if (!audio) return avisar('Primero toque «Conectar».'); if (!suena()) return avisar('No se oye ningún micrófono.');
  if (grabadora || directo) return avisar('Pruebe el sonido antes de grabar o transmitir.');
  $('oir').disabled = true; const partes = []; await prepararAudio();
  try {
    const g = new MediaRecorder(mezcla.stream), fin = new Promise(f => { g.onstop = f; }); g.ondataavailable = e => partes.push(e.data); g.start();
    for (let q = 5; q; q--) { $('oir').textContent = `Hable… ${q}`; await new Promise(f => setTimeout(f, 1000)); }
    g.stop(); await fin; $('oir').textContent = 'Así suena…';
    const url = URL.createObjectURL(new Blob(partes, { type: g.mimeType })), a = new Audio(url), acaba = new Promise(f => { a.onended = a.onerror = f; setTimeout(f, 8000); });
    await a.play(); await acaba; URL.revokeObjectURL(url);
  } catch { avisar('Este navegador no pudo hacer la prueba.'); }
  $('oir').textContent = 'Probar sonido'; $('oir').disabled = false;
};
const cm = $('medidor').getContext('2d');
function medir() {
  let db = -60;
  if (analizador) { analizador.getFloatTimeDomainData(muestras); let m = 0; for (const v of muestras) m = Math.max(m, Math.abs(v)); db = Math.max(-60, 20 * Math.log10(m || 1e-6)); }
  pico = Math.max(db, pico - 1);
  const x = d => (d + 60) / 60 * 600;
  cm.clearRect(0, 0, 600, 28);
  for (const [a, b, color] of [[-60, -18, '#2fae6b'], [-18, -6, '#e0b13a'], [-6, 0, '#e2434e']]) { cm.fillStyle = color + '33'; cm.fillRect(x(a), 0, x(b) - x(a), 28); if (pico > a) { cm.fillStyle = color; cm.fillRect(x(a), 0, x(Math.min(pico, b)) - x(a), 28); } }
}

// ---- Cámaras y micrófono ----
const MOTIVOS = { NotAllowedError: IOS ? 'Falta el permiso. Recargue la página y toque «Permitir»; si no pregunta, abra Ajustes, busque Safari y permita Cámara y Micrófono.' : 'El navegador no tiene permiso. Actívelo en el icono junto a la dirección de la página.', NotFoundError: 'No se encontró ese equipo. ¿Está conectado?', NotReadableError: MOVIL ? 'Otra app la está usando. Ciérrela e inténtelo de nuevo.' : 'Otro programa la está usando (quizás OBS o Zoom). Ciérrelo e inténtelo de nuevo.', OverconstrainedError: 'Ese equipo ya no está conectado.' };
const motivo = e => MOTIVOS[e.name] || 'No se pudo conectar (' + e.name + ').';
const soltar = s => s?.getTracks().forEach(t => t.stop());
const pedidos = {};
let lado = MOVIL ? 'environment' : null; // en el celular se empieza por la cámara de atrás
async function abrirCamara(cual) {
  const v = fuentes[cual], id = ajustes[cual], turno = pedidos[cual] = {};
  if (cual === 'cam2' && remotas[2]) { if (id === 'no') return; quitar(2); }
  soltar(v.srcObject); v.srcObject = null;
  if (id === 'no') return;
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: { ...(id ? { deviceId: { exact: id } } : lado && { facingMode: { ideal: lado } }), width: { ideal: MOVIL ? 1280 : W }, height: { ideal: MOVIL ? 720 : H }, frameRate: { ideal: 30 } } });
    if (pedidos[cual] !== turno) return soltar(s); // ya se eligió otra
    s.getVideoTracks()[0].onended = () => avisar(`Se perdió la ${$(cual).labels[0].firstChild.textContent.toLowerCase()}. Vuelva a conectarla.`);
    v.srcObject = s; await v.play().catch(() => {});
    if (!id) { ajustes[cual] = s.getVideoTracks()[0].getSettings().deviceId; guardar(); }
    return true;
  } catch (e) { avisar('Cámara: ' + motivo(e)); }
}
/** Los filtros de llamadas estropean la música: solo el de ruido, y si se pide. */
const comoSuena = () => ({ echoCancellation: false, noiseSuppression: ajustes.limpio, autoGainControl: false });
let deRepuesto = false;
async function abrirMic(repuesto = false) {
  const id = repuesto ? '' : ajustes.mic, turno = pedidos.mic = {};
  soltar(entradaMic?.mediaStream); entradaMic?.disconnect(); entradaMic = null;
  if (id === 'no') return;
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: { ...(id && { deviceId: { exact: id } }), ...comoSuena() } });
    if (pedidos.mic !== turno) return soltar(s);
    deRepuesto = repuesto; s.getAudioTracks()[0].onended = async () => { avisar('Se perdió el micrófono. Vuelva a conectarlo.'); if (!repuesto && await abrirMic(true)) avisar('Se desconectó el micrófono: ahora se oye otro de este equipo. Al reconectarlo, vuelve solo.'); };
    entradaMic = audio.createMediaStreamSource(s); entradaMic.connect(canales[1].mono); pintarSonido();
    if (!id && !repuesto) { ajustes.mic = s.getAudioTracks()[0].getSettings().deviceId; guardar(); }
    return true;
  } catch (e) { avisar('Micrófono: ' + motivo(e)); }
}
const EQUIPOS = { mic: 'audioinput', cam1: 'videoinput', cam2: 'videoinput' };
async function listar() {
  const d = await navigator.mediaDevices.enumerateDevices();
  for (const [cual, tipo] of Object.entries(EQUIPOS)) {
    const hay = d.filter(x => x.kind === tipo && x.deviceId);
    $(cual).replaceChildren(...hay.map((x, i) => new Option(x.label || `Equipo ${i + 1}`, x.deviceId)), new Option(tipo === 'audioinput' ? 'Sin micrófono' : 'Sin cámara', 'no'));
    $(cual).value = ajustes[cual]; if ($(cual).selectedIndex < 0) $(cual).value = 'no';
    const puesto = hay.find(x => x.deviceId === ajustes[cual])?.label;
    if (puesto) { ajustes[cual + '-equipo'] = puesto; guardar(); }
  }
  return d;
}
for (const cual of ['mic', 'cam1', 'cam2']) $(cual).onchange = async () => {
  if (!audio) return;
  ajustes[cual] = $(cual).value; ajustes[cual + '-equipo'] = $(cual).selectedOptions[0].text; guardar(); avisar('');
  await (cual === 'mic' ? abrirMic() : abrirCamara(cual)); pintarSonido();
};
$('conectar').onclick = async () => {
  if (!navigator.mediaDevices) return avisar('Este navegador no puede usar la cámara. Abra la página en ' + NAVEGADOR + '.');
  $('conectar').disabled = conectando = true; avisar(''); await prepararAudio();
  let hay = await navigator.mediaDevices.enumerateDevices();
  // Hasta tener permiso, Chrome no dice qué equipos hay.
  if (hay.some(x => x.kind !== 'audiooutput' && !x.label)) {
    // Todo en una sola pregunta; si falta uno de los dos, por separado.
    const juntos = await navigator.mediaDevices.getUserMedia({ video: true, audio: true }).then(s => { soltar(s); return true; }, () => false);
    if (!juntos) for (const pide of [{ video: true }, { audio: true }]) await navigator.mediaDevices.getUserMedia(pide).then(soltar, () => {});
    hay = await navigator.mediaDevices.enumerateDevices();
  }
  // Chrome puede cambiarles el número: entonces se buscan por su nombre.
  for (const [k, tipo] of Object.entries(EQUIPOS)) {
    const suyos = hay.filter(x => x.kind === tipo);
    if (ajustes[k] === 'no' || suyos.some(x => x.deviceId === ajustes[k])) continue;
    ajustes[k] = suyos.find(x => x.label && x.label === ajustes[k + '-equipo'])?.deviceId ?? NORMAL[k];
  }
  const bien = [await abrirCamara('cam1'), await abrirMic()]; await abrirCamara('cam2');
  await listar(); $('conectar').disabled = conectando = false;
  if (bien.some(Boolean)) { $('inicio').hidden = true; if (MOVIL && bien[0]) poner('cam1'); despertar(); if (IOS) probarGrabacion(); }
};
navigator.mediaDevices?.addEventListener('devicechange', async () => {
  if (!audio || conectando) return;
  const d = await listar();
  // Si vuelve un equipo que se había soltado, se recupera solo.
  for (const k of ['cam1', 'cam2']) if (!fuentes[k].srcObject?.active && d.some(x => x.deviceId === ajustes[k]) && await abrirCamara(k)) avisar('');
  if ((deRepuesto || !entradaMic?.mediaStream.active) && d.some(x => x.deviceId === ajustes.mic) && await abrirMic()) avisar('');
});
listar().catch(() => {});

function dejarPantalla() {
  soltar(fuentes.pantalla.srcObject); fuentes.pantalla.srcObject = null; entradaPantalla?.disconnect(); entradaPantalla = null; pintarSonido();
  $('compartir').textContent = 'Compartir una pantalla';
}
$('compartir').onclick = async () => {
  if (fuentes.pantalla.srcObject) return dejarPantalla();
  try {
    await prepararAudio();
    const s = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    fuentes.pantalla.srcObject = s; await fuentes.pantalla.play().catch(() => {});
    if (s.getAudioTracks().length) { entradaPantalla = audio.createMediaStreamSource(s); entradaPantalla.connect(compartida.mira); } pintarSonido();
    s.getVideoTracks()[0].onended = dejarPantalla;
    $('compartir').textContent = 'Dejar de compartir'; avisar(entradaPantalla ? '' : 'La pantalla se comparte sin sonido. Si debe oírse, compártala otra vez y marque la casilla del audio.');
  } catch (e) { if (e.name !== 'NotAllowedError') avisar('Pantalla: ' + motivo(e)); }
};

pintarSonido();

// ---- Celular ----
if (MOVIL) {
  document.documentElement.classList.add('movil');
  $('canal1').querySelector('span').textContent = 'Este teléfono';
  $('salida').hidden = $('compartir').hidden = true; $('con-foto').hidden = false;
  if (IOS) { $('con-cam2').hidden = true; ajustes.cam2 = 'no'; } // un iPhone abre una sola cámara a la vez
  $('barra').append($('grabar'), $('silencio')); $('barra').hidden = false;
}
$('voltear').onclick = async () => {
  if (!audio) return avisar('Primero toque «Conectar».');
  $('voltear').disabled = true; avisar('');
  lado = fuentes.cam1.srcObject?.getVideoTracks()[0]?.getSettings().facingMode === 'environment' ? 'user' : 'environment';
  ajustes.cam1 = ''; await abrirCamara('cam1'); await listar(); $('voltear').disabled = false;
};
$('foto').onchange = async () => {
  const f = $('foto').files[0]; if (!f) return;
  try { const b = await createImageBitmap(f); foto?.close(); foto = b; poner('pantalla'); avisar(''); } catch { avisar('No se puede abrir esa foto.'); }
};
// La pantalla no se apaga mientras se usa; al volver de otra app, todo se retoma.
let despierto = null;
async function despertar() { if (document.hidden || !audio) return; audio.resume(); for (const v of [entrada, ...Object.values(fuentes)]) if (v.srcObject || v.src) v.play().catch(() => {}); try { if (!despierto || despierto.released) despierto = await navigator.wakeLock?.request('screen'); } catch { /* no todos dejan */ } }
document.addEventListener('click', despertar); // Safari solo deja mantener la pantalla encendida tras un toque
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || conectando) return; await despertar();
  if (directo && MOVIL) avisar('Al salir de la página se corta la señal de Facebook. No cambie de app mientras transmite.');
  else if (grabadora && MOVIL) avisar('Al salir de la página la grabación puede quedar cortada. No cambie de app mientras graba.');
  if (audio && ajustes.cam1 !== 'no' && !fuentes.cam1.srcObject?.active) abrirCamara('cam1');
  if (audio && ajustes.mic !== 'no' && !entradaMic?.mediaStream.active) abrirMic();
});

// ---- Otros teléfonos, como Cámara 2 y Cámara 3 ----
let clave = null, notaOtro = '';
function avisarAire(p) { for (const x of p ? [p] : PUESTOS) if (visto[x]) telefono?.mandar({ p: x, aire: actual === 'cam' + x, mic: ajustes['son' + x], limpio: ajustes.limpio }); }
function pintarOtros(nota) {
  if (nota !== undefined) notaOtro = nota;
  const n = PUESTOS.filter(p => remotas[p]).length;
  for (const p of PUESTOS) $('quitar' + p).hidden = !remotas[p] && !visto[p];
  $('otro-estado').textContent = notaOtro || PUESTOS.filter(p => remotas[p] || visto[p]).map(p => `Cámara ${p}: ${remotas[p] ? 'conectada' : 'conectando…'}`).join(' · ') || 'Esperando a los otros teléfonos…';
  $('anadir').textContent = n ? `Teléfonos: ${n} de 2` : 'Añadir teléfonos';
}
function colgar(p) { const r = remotas[p]; delete remotas[p]; if (!r) return; r.pc.close(); if (fuentes['cam' + p].srcObject === r.imagen) fuentes['cam' + p].srcObject = null; enganchar(p); pintarSonido(); }
function perder(p) { const oia = ajustes['son' + p] && conMic(p); colgar(p); pintarOtros(''); avisar(`Se perdió la Cámara ${p}${oia ? ' y su sonido' : ''}. Vuelve sola si ese teléfono sigue abierto.`); }
function claveSala(nueva) {
  let k = null; try { k = localStorage.getItem('sala'); } catch { /* sin memoria */ }
  if (nueva || !/^[a-z2-7]{20}$/.test(k || '')) { k = azar(20); try { localStorage.setItem('sala', k); } catch { /* igual sirve hoy */ } }
  return k;
}
function conectada(p, e) {
  const cam = 'cam' + p;
  colgar(p); remotas[p] = e; delete entrantes[p]; visto[p] = true;
  if (p === 2) { pedidos.cam2 = {}; ajustes.cam2 = 'no'; guardar(); $('cam2').value = 'no'; soltar(fuentes.cam2.srcObject); }
  else { botones.find(b => b.id === 'cam3').b.hidden = false; $('escenas').classList.add('siete'); }
  fuentes[cam].srcObject = e.imagen; fuentes[cam].play().catch(() => {});
  enganchar(p); pintarSonido(); avisarAire(p); pintarOtros(''); avisar(`Teléfono conectado: es la Cámara ${p}.`);
}
async function recibir(d) {
  const p = d.p; if (!PUESTOS.includes(p)) return;
  if ('esta' in d) { visto[p] = d.esta; if (d.esta) avisarAire(p); else if (remotas[p]?.pc.connectionState !== 'connected') colgar(p); return pintarOtros(''); }
  if ('sigo' in d) return remotas[p]?.n !== d.sigo || remotas[p].pc.connectionState !== 'connected' ? telefono.mandar({ p, repetir: true }) : avisarAire(p);
  if (d.sdp) {
    entrantes[p]?.pc.close();
    const e = entrantes[p] = { pc: new RTCPeerConnection(ICE), n: d.n, hielo: [], imagen: null };
    e.pc.onicecandidate = x => { if (x.candidate) telefono?.mandar({ p, n: e.n, ice: x.candidate }); };
    e.pc.ontrack = x => { e.imagen = x.streams[0] || new MediaStream([x.track]); };
    e.pc.onconnectionstatechange = () => {
      const s = e.pc.connectionState;
      if (s === 'connected' && remotas[p] !== e) { if (entrantes[p] === e) conectada(p, e); }
      else if (remotas[p] === e && (s === 'failed' || s === 'closed')) perder(p);
      else if (remotas[p] === e && s === 'disconnected') setTimeout(() => { if (remotas[p] === e && e.pc.connectionState === 'disconnected') perder(p); }, 2500);
    };
    await e.pc.setRemoteDescription(d.sdp); for (const i of e.hielo.splice(0)) e.pc.addIceCandidate(i).catch(() => {});
    await e.pc.setLocalDescription(); telefono?.mandar({ p, n: e.n, sdp: e.pc.localDescription });
  } else if (d.ice) { const e = [entrantes[p], remotas[p]].find(x => x?.n === d.n); if (e) e.pc.remoteDescription ? e.pc.addIceCandidate(d.ice).catch(() => {}) : e.hielo.push(d.ice); }
}
const enlaceOtro = () => `${location.origin}/telefono.html#${clave}`;
function unir(nueva = false) {
  telefono?.cerrar(); clave = claveSala(nueva);
  const q = qrcode(0, 'M'); q.addData(enlaceOtro()); q.make();
  const n = q.getModuleCount(), l = $('qr'), x = Object.assign(l, { width: (n + 8) * 6, height: (n + 8) * 6 }).getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, l.width, l.height); x.fillStyle = '#000';
  for (let f = 0; f < n; f++) for (let k = 0; k < n; k++) if (q.isDark(f, k)) x.fillRect((k + 4) * 6, (f + 4) * 6, 6, 6);
  telefono = sala(clave, 'estudio', d => recibir(d).catch(() => {}), (si, fin) => {
    if (fin) { telefono = null; pintarOtros('El estudio se abrió en otra ventana. Cierre esta o vuelva a tocar «Añadir teléfonos».'); }
    else pintarOtros(si ? '' : 'Sin internet. Reintentando…');
  });
}
function quitar(p) {
  telefono?.mandar({ p, fuera: true }); entrantes[p]?.pc.close(); delete entrantes[p]; colgar(p); visto[p] = false; ajustes['son' + p] = false; guardar(); if (canales[p]) canales[p].paso.gain.value = 0;
  // Sin ninguno conectado se cambia el código: el de antes deja de servir. El plazo deja salir el aviso.
  if (!PUESTOS.some(x => visto[x] || remotas[x])) setTimeout(() => { if (!PUESTOS.some(x => visto[x] || remotas[x])) unir(true); }, 400);
  pintarOtros('');
}
$('anadir').onclick = () => { if (!telefono) unir(); pintarOtros(''); $('otro').showModal(); };
$('listo').onclick = () => $('otro').close();
for (const p of PUESTOS) $('quitar' + p).onclick = () => quitar(p);
$('enviar').onclick = async () => {
  if (navigator.share) { try { return await navigator.share({ title: 'Cámara del estudio', url: enlaceOtro() }); } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(enlaceOtro()); pintarOtros('Enlace copiado. Péguelo en un mensaje a los otros teléfonos.'); } catch { pintarOtros(enlaceOtro()); }
};
// Si ya se habían unido antes, vuelven solos al abrir el estudio.
try { if (localStorage.getItem('sala')) unir(); } catch { /* sin memoria */ }

// ---- Segunda pantalla ----
let otra = null;
$('salida').onclick = () => {
  otra = window.open('/salida.html', 'salida', 'popup,width=960,height=540');
  if (!otra) avisar('Chrome bloqueó la ventana. Permita las ventanas emergentes de esta página.');
};
window.imagenSalida = () => $('lienzo').captureStream(30);

// ---- Grabación ----
let grabadora = null, empezo = 0, porGuardar = false;
/** En el celular se ve primero y se guarda con un toque: el menú de compartir la lleva a Fotos o WhatsApp. */
function entregar(f) {
  URL.revokeObjectURL($('ver').src); const url = $('ver').src = URL.createObjectURL(f); porGuardar = true; $('hecha').hidden = false;
  $('guardar').onclick = async () => {
    if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); porGuardar = false; return avisar('Video guardado o compartido.'); } catch (e) { if (e.name === 'AbortError') return; } }
    crear('a', { href: url, download: f.name }).click(); porGuardar = false; avisar('Guardado en las descargas del celular.');
  };
  $('cerrar').onclick = () => { if (porGuardar && !confirm('El video no se ha guardado. ¿Cerrarlo y perderlo?')) return; porGuardar = false; $('ver').pause(); $('hecha').hidden = true; };
}
const FORMATOS = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,mp4a.40.2', ...(IOS ? ['video/mp4'] : []), 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
const reloj = ms => { const s = Math.floor(ms / 1000), d = n => String(n).padStart(2, '0'); return `${d(Math.floor(s / 3600))}:${d(Math.floor(s / 60) % 60)}:${d(s % 60)}`; };
const tipoGrabacion = () => window.MediaRecorder && FORMATOS.find(f => MediaRecorder.isTypeSupported(f));
const lineas = () => new MediaStream([...$('lienzo').captureStream(30).getVideoTracks(), ...mezcla.stream.getAudioTracks()]);
/** ¿El video tiene imagen? null si no se pudo saber. */
const tieneImagen = blob => new Promise(listo => {
  const v = nuevoVideo(), url = URL.createObjectURL(blob), fin = r => { clearTimeout(plazo); v.removeAttribute('src'); URL.revokeObjectURL(url); listo(r); };
  const plazo = setTimeout(() => fin(null), 6000);
  v.onloadedmetadata = () => fin(v.videoWidth > 0); v.onerror = () => fin(false); v.src = url;
});
// Algunas versiones de Safari graban sin imagen: se prueba 2 segundos al conectar y no al final de un culto.
const SIN_IMAGEN = 'Este iPhone no graba bien la imagen. Actualice iOS, o use otro teléfono como principal y este como cámara.';
async function probarGrabacion() {
  const tipo = tipoGrabacion(); if (!tipo || grabadora) return;
  const m = lineas(), partes = [];
  try {
    const g = new MediaRecorder(m, { mimeType: tipo }); g.ondataavailable = e => partes.push(e.data);
    await new Promise((bien, mal) => { g.onstop = bien; g.onerror = mal; g.start(500); setTimeout(() => { g.stop(); setTimeout(bien, 4000); }, 2000); });
    if (await tieneImagen(new Blob(partes, { type: tipo.split(';')[0] })) === false && !grabadora) avisar(SIN_IMAGEN);
  } catch { avisar(SIN_IMAGEN); } finally { m.getVideoTracks().forEach(t => t.stop()); }
}
$('grabar').onclick = async () => {
  if (grabadora) { const g = grabadora; g.stop(); $('grabar').disabled = true; setTimeout(() => g.onstop?.(), 8000); return; } // hay iPhones que no avisan al terminar
  if (porGuardar && !confirm('El video anterior no se ha guardado. ¿Grabar otro y perderlo?')) return;
  porGuardar = false;
  const tipo = tipoGrabacion();
  $('hecha').hidden = true; $('ver').pause();
  if (!tipo) return avisar('Este navegador no puede grabar. Abra la página en ' + NAVEGADOR + (IOS ? ' y tenga el iPhone actualizado.' : '.'));
  const ext = tipo.startsWith('video/mp4') ? 'mp4' : 'webm', f = new Date(), d = n => String(n).padStart(2, '0');
  const nombre = `culto-${f.getFullYear()}-${d(f.getMonth() + 1)}-${d(f.getDate())}-${d(f.getHours())}${d(f.getMinutes())}.${ext}`;
  let archivo = null, partes = [], cola = Promise.resolve(), fallo = null;
  $('grabar').disabled = true;
  try {
    // Se escribe al disco mientras graba, para no llenar la memoria en un culto largo.
    if (window.showSaveFilePicker && !MOVIL) archivo = await (await showSaveFilePicker({ suggestedName: nombre, types: [{ accept: { [tipo.split(';')[0]]: ['.' + ext] } }] })).createWritable();
    await prepararAudio();
    const video = $('lienzo').captureStream(30);
    const g = new MediaRecorder(new MediaStream([...video.getVideoTracks(), ...mezcla.stream.getAudioTracks()]), { mimeType: tipo, videoBitsPerSecond: MOVIL ? 4e6 : 8e6, audioBitsPerSecond: 192e3 });
    g.ondataavailable = e => {
      if (!e.data.size) return;
      if (!archivo) return partes.push(e.data);
      cola = cola.then(() => archivo.write(e.data)).catch(x => { fallo ||= x; if (g.state !== 'inactive') g.stop(); });
    };
    g.onerror = e => { fallo ||= e.error || e; if (g.state !== 'inactive') g.stop(); };
    g.onstop = async () => {
      g.onstop = null; grabadora = null; soltar(video); await cola;
      try { if (archivo) await archivo.close(); } catch (x) { fallo ||= x; }
      if (!archivo && MOVIL) entregar(new File(partes, nombre, { type: tipo.split(';')[0] }));
      else if (!archivo) { const url = URL.createObjectURL(new Blob(partes, { type: tipo })); crear('a', { href: url, download: nombre }).click(); setTimeout(() => URL.revokeObjectURL(url), 60_000); }
      avisar(fallo ? 'La grabación se detuvo por un error. Revise que haya espacio en el disco.' : MOVIL ? 'Listo. Toque «Guardar video».' : 'Grabación guardada: ' + nombre);
      if (IOS && !fallo) tieneImagen(new Blob(partes, { type: tipo.split(';')[0] })).then(si => { if (si === false) avisar('Atención: el video salió sin imagen. ' + SIN_IMAGEN); });
      $('grabar').textContent = 'Grabar'; $('grabar').setAttribute('aria-pressed', 'false'); $('grabar').disabled = false; $('tiempo').hidden = true;
    };
    g.start(1000); grabadora = g; empezo = Date.now();
    $('grabar').textContent = MOVIL ? 'Detener' : 'Detener grabación'; $('grabar').setAttribute('aria-pressed', 'true'); $('tiempo').textContent = reloj(0); $('tiempo').hidden = false;
    avisar(suena() ? '' : 'Ojo: está grabando sin sonido.');
  } catch (e) { if (e.name !== 'AbortError') avisar('No se pudo grabar (' + e.name + ').'); }
  $('grabar').disabled = false;
};
setInterval(() => { if (grabadora) $('tiempo').textContent = reloj(Date.now() - empezo); }, 500);
addEventListener('beforeunload', e => { if (grabadora || porGuardar || directo) e.preventDefault(); });

// ---- Facebook ----
const FINES = { clave: 'Facebook no aceptó la señal. Copie otra vez la clave y revise que sea la de hoy.', red: 'Se perdió la conexión con Facebook. Revise el internet y envíe la señal de nuevo.', codificador: 'Este equipo no pudo seguir preparando el video. Cierre otras apps y envíe la señal de nuevo.' };
let fbDesde = 0, fbEstado = '', abriendoFb = false;
function pintarFb() {
  const va = !!directo || abriendoFb, d = directo?.datos(), lento = d && d.atraso > 1.2;
  $('fb-ir').textContent = va ? 'Detener señal' : 'Enviar señal'; $('fb-ir').classList.toggle('parar', va); $('fb-ir').disabled = abriendoFb; $('fb-clave').disabled = va;
  $('fb').textContent = va ? 'Facebook: ' + (fbEstado === 'enviando' ? 'enviando señal' : 'conectando…') : 'Transmitir en Facebook';
  $('vivo').hidden = !va; $('vivo').classList.toggle('mal', fbEstado !== 'enviando' || !!lento);
  $('vivo').textContent = fbEstado === 'enviando' ? `Facebook ${reloj(Date.now() - fbDesde)}${lento ? ' · internet lento' : ''}` : 'Facebook: conectando…';
}
setInterval(() => { if (directo) pintarFb(); }, 1000);
$('fb').onclick = () => { pintarFb(); $('cara').showModal(); };
$('fb-cerrar').onclick = () => $('cara').close();
$('fb-forma').onsubmit = async e => {
  e.preventDefault(); const decir = t => { $('fb-estado').textContent = t; };
  if (directo) { if (!confirm('¿Detener la señal de Facebook?')) return; directo.parar(); directo = null; fbDesde = 0; decir('Señal detenida. Si Facebook sigue en vivo, termine allí el video.'); avisar('Señal de Facebook detenida.'); return pintarFb(); }
  if (!audio) return decir('Primero cierre esto y toque «Conectar».');
  const clave = limpiarClave($('fb-clave').value); if (!clave) return decir('Esa clave no parece completa. Cópiela otra vez de Facebook.');
  abriendoFb = true; fbEstado = 'conectando'; pintarFb(); decir('Conectando con Facebook…'); let acabo = false;
  try {
    await prepararAudio();
    const d = await transmitir({ lienzo: $('lienzo'), audio, nodo: tope, clave, alCambiar(estado, motivo) {
      if (estado === 'enviando' && fbEstado !== 'enviando') { fbDesde ||= Date.now(); $('fb-clave').value = ''; decir('Facebook está recibiendo la señal. Ahora toque «Transmitir en vivo» en Facebook; hasta entonces puede que nadie la vea.'); avisar(suena() ? '' : 'Ojo: está transmitiendo sin sonido.'); }
      if (estado === 'reconectando') { decir('Se cortó. Reconectando…'); avisar('Se cortó la señal de Facebook. Reconectando…'); }
      if (estado === 'fin') { acabo = true; directo = null; fbDesde = 0; decir(FINES[motivo]); avisar(FINES[motivo]); }
      fbEstado = estado; pintarFb();
    } });
    if (!acabo) directo = d;
  } catch (x) { decir(x.message === 'video' ? 'Este navegador no puede transmitir. Use Chrome, o Safari con iOS 16.4 o más nuevo.' : 'No se pudo preparar la señal. Recargue la página e inténtelo de nuevo.'); }
  abriendoFb = false; if (!directo) fbDesde = 0; pintarFb();
};
