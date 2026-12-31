import { ICE, azar, sala } from '/enlace.js';
const $ = id => document.getElementById(id), clave = location.hash.slice(1);
let mic = null, micPedido = false, oyen = false, camara = null, lado = 'environment', linea = null, pc = null, turno = 0, hayEstudio = false, reemplazado = '', puesto = 0, aire = false, espera = null, abriendo = false;
const decir = (t, rojo = false) => { $('estado').textContent = t; $('estado').className = rojo ? 'aire' : ''; };
// Cada teléfono recuerda quién es: al recargar vuelve a su mismo puesto.
let yo; try { yo = localStorage.getItem('yo') || azar(12); localStorage.setItem('yo', yo); puesto = Number(localStorage.getItem('puesto')) || 0; } catch { yo ||= azar(12); }
function terminar(por) { reemplazado = por; clearTimeout(espera); pc?.close(); pc = null; camara?.getTracks().forEach(t => t.stop()); mic?.stop(); $('voltear').hidden = true; pintar(); }
const pintar = () => {
  $('oye').hidden = !(oyen && mic && !reemplazado && pc?.connectionState === 'connected');
  if (reemplazado) return decir(reemplazado);
  if (pc?.connectionState === 'connected') return decir(aire ? 'AL AIRE' : `Conectado: Cámara ${puesto}`, aire);
  decir(hayEstudio ? 'Conectando… Todos los teléfonos deben estar en el mismo wifi.' : 'Esperando al estudio…');
};
const SONIDO = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
let cambiandoMic = false;
// Cerrado hasta que el estudio lo elija: mientras tanto solo sale silencio.
function ponerMic(t) { mic = t || null; if (mic) { mic.enabled = oyen; mic.onended = () => { if (!document.hidden && !reemplazado) reabrirMic(); }; } }
async function reabrirMic() {
  if (cambiandoMic) return; cambiandoMic = true; if (mic) { mic.onended = null; mic.stop(); }
  try { ponerMic((await navigator.mediaDevices.getUserMedia({ audio: SONIDO })).getAudioTracks()[0]); await pc?.getSenders()[1]?.replaceTrack(mic); } catch { /* sigue como cámara */ } finally { cambiandoMic = false; }
}
async function abrir() {
  if (abriendo) return; abriendo = true;
  try {
    camara?.getTracks().forEach(t => t.stop()); // en muchos teléfonos solo puede haber una abierta
    const video = { facingMode: { ideal: lado }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } };
    let s = null;
    // Cámara y micrófono en una sola pregunta. Sin micrófono, el teléfono sirve igual como cámara.
    if (!micPedido) { micPedido = true; s = await navigator.mediaDevices.getUserMedia({ video, audio: SONIDO }).catch(() => null); if (s) { ponerMic(s.getAudioTracks()[0]); s = new MediaStream(s.getVideoTracks()); } }
    s ||= await navigator.mediaDevices.getUserMedia({ video });
    camara = s; $('yo').srcObject = s; $('yo').play().catch(() => {});
    await pc?.getSenders()[0]?.replaceTrack(s.getVideoTracks()[0]).catch(() => {});
    return true;
  } catch (e) { decir({ NotAllowedError: 'Falta el permiso de la cámara. Recargue la página y toque «Permitir». En iPhone, si no pregunta: Ajustes, Safari, Cámara.', NotReadableError: 'Otra app está usando la cámara. Ciérrela e inténtelo de nuevo.' }[e.name] || `No se pudo abrir la cámara (${e.name}).`); } finally { abriendo = false; }
}
async function llamar() {
  clearTimeout(espera); pc?.close(); pc = null;
  if (!hayEstudio || !camara || reemplazado) return pintar();
  const p = pc = new RTCPeerConnection(ICE), n = ++turno;
  const envio = p.addTrack(camara.getVideoTracks()[0], camara);
  if (mic) p.addTrack(mic, camara);
  p.onicecandidate = e => { if (e.candidate) linea.mandar({ n, ice: e.candidate }); };
  p.onconnectionstatechange = () => {
    if (p !== pc) return; pintar(); clearTimeout(espera);
    if (p.connectionState === 'connected') { const q = envio.getParameters(); if (q.encodings?.length) { q.encodings[0].maxBitrate = 4e6; envio.setParameters(q).catch(() => {}); } const m = p.getSenders()[1], r = m?.getParameters(); if (r?.encodings?.length) { r.encodings[0].maxBitrate = 96e3; m.setParameters(r).catch(() => {}); } }
    else if (p.connectionState === 'failed') espera = setTimeout(llamar, 1000);
    else if (p.connectionState === 'disconnected') espera = setTimeout(llamar, 4000);
  };
  p.respuesta = []; pintar();
  await p.setLocalDescription(); if (p === pc) linea.mandar({ n, sdp: p.localDescription });
  espera = setTimeout(() => { if (p === pc && p.connectionState !== 'connected') llamar(); }, 15_000);
}
async function llegar(d) {
  if (d.p) { puesto = d.p; try { localStorage.setItem('puesto', d.p); } catch { /* igual */ } }
  if (d.fuera) { linea.cerrar(); return terminar('El estudio quitó este teléfono. Para volver, abra otra vez el enlace.'); }
  if ('esta' in d) { hayEstudio = d.esta; aire = false; return void (hayEstudio ? pc?.connectionState === 'connected' ? linea.mandar({ sigo: turno }) : llamar() : pintar()); }
  if ('aire' in d) { aire = d.aire; oyen = !!d.mic; if (mic && !!d.limpio !== SONIDO.noiseSuppression) { SONIDO.noiseSuppression = !!d.limpio; reabrirMic(); } if (mic) mic.enabled = oyen; return pintar(); }
  if (d.repetir) return llamar();
  if (!pc || d.n !== turno) return;
  const p = pc;
  if (d.sdp) { await p.setRemoteDescription(d.sdp); for (const i of p.respuesta.splice(0)) p.addIceCandidate(i).catch(() => {}); }
  else if (d.ice) p.remoteDescription ? p.addIceCandidate(d.ice).catch(() => {}) : p.respuesta.push(d.ice);
}
let despierto = null;
async function despertar() { try { if (!despierto || despierto.released) despierto = await navigator.wakeLock?.request('screen'); } catch { /* no todos dejan */ } }
$('usar').onclick = async () => {
  $('usar').disabled = true;
  if (!navigator.mediaDevices) { decir('Abra este enlace en Chrome o Safari, no dentro de otra app.'); $('usar').disabled = false; return; }
  if (!await abrir()) { $('usar').disabled = false; return; }
  $('empezar').hidden = true; $('voltear').hidden = false; despertar();
  linea = sala(clave, 'camara', d => llegar(d).catch(() => {}), (si, fin) => { if (fin) return terminar(fin === 4002 ? 'Ya hay dos teléfonos conectados. Quite uno en el estudio y recargue esta página.' : 'Este lugar se ocupó desde otra ventana. Cierre esta página.'); if (!si) hayEstudio = false; pintar(); }, () => `&yo=${yo}&puesto=${puesto}`);
};
document.addEventListener('click', () => { if (camara && !reemplazado) despertar(); });
$('voltear').onclick = async () => { $('voltear').disabled = true; lado = lado === 'user' ? 'environment' : 'user'; if (await abrir()) pintar(); $('voltear').disabled = false; };
document.addEventListener('visibilitychange', async () => { if (document.hidden || !camara || reemplazado) return; despertar(); if (camara.getVideoTracks()[0].readyState === 'ended') await abrir(); if (mic?.readyState === 'ended') await reabrirMic(); $('yo').play().catch(() => {}); });
if (!/^[a-z2-7]{20}$/.test(clave)) { decir('A este enlace le falta una parte. Ábralo otra vez desde el estudio.'); $('empezar').hidden = true; }
addEventListener('hashchange', () => location.reload()); // código nuevo con la página ya abierta
