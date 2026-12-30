import { ICE, sala } from '/enlace.js';
const $ = id => document.getElementById(id), clave = location.hash.slice(1);
let camara = null, lado = 'environment', linea = null, pc = null, turno = 0, hayEstudio = false, reemplazado = false, aire = false, espera = null, abriendo = false;
const decir = (t, rojo = false) => { $('estado').textContent = t; $('estado').className = rojo ? 'aire' : ''; };
const pintar = () => {
  if (reemplazado) return decir('Otro teléfono ocupó este lugar. Cierre esta página.');
  if (pc?.connectionState === 'connected') return decir(aire ? 'AL AIRE' : 'Conectado al estudio', aire);
  decir(hayEstudio ? 'Conectando… Los dos teléfonos deben estar en el mismo wifi.' : 'Esperando al estudio…');
};
async function abrir() {
  if (abriendo) return; abriendo = true;
  try {
    camara?.getTracks().forEach(t => t.stop()); // en muchos teléfonos solo puede haber una abierta
    const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: lado }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } });
    camara = s; $('yo').srcObject = s; $('yo').play().catch(() => {});
    await pc?.getSenders()[0]?.replaceTrack(s.getVideoTracks()[0]).catch(() => {});
    return true;
  } catch (e) { decir({ NotAllowedError: 'Falta el permiso de la cámara. Actívelo en el navegador y recargue la página.', NotReadableError: 'Otra app está usando la cámara. Ciérrela e inténtelo de nuevo.' }[e.name] || `No se pudo abrir la cámara (${e.name}).`); } finally { abriendo = false; }
}
async function llamar() {
  clearTimeout(espera); pc?.close(); pc = null;
  if (!hayEstudio || !camara || reemplazado) return pintar();
  const p = pc = new RTCPeerConnection(ICE), n = ++turno;
  const envio = p.addTrack(camara.getVideoTracks()[0], camara);
  p.onicecandidate = e => { if (e.candidate) linea.mandar({ n, ice: e.candidate }); };
  p.onconnectionstatechange = () => {
    if (p !== pc) return; pintar(); clearTimeout(espera);
    if (p.connectionState === 'connected') { const q = envio.getParameters(); if (q.encodings?.length) { q.encodings[0].maxBitrate = 4e6; envio.setParameters(q).catch(() => {}); } }
    else if (p.connectionState === 'failed') espera = setTimeout(llamar, 1000);
    else if (p.connectionState === 'disconnected') espera = setTimeout(llamar, 4000);
  };
  p.respuesta = []; pintar();
  await p.setLocalDescription(); if (p === pc) linea.mandar({ n, sdp: p.localDescription });
  espera = setTimeout(() => { if (p === pc && p.connectionState !== 'connected') llamar(); }, 15_000);
}
async function llegar(d) {
  if ('esta' in d) { hayEstudio = d.esta; aire = false; return void (hayEstudio ? pc?.connectionState === 'connected' ? linea.mandar({ sigo: turno }) : llamar() : pintar()); }
  if ('aire' in d) { aire = d.aire; return pintar(); }
  if (d.repetir) return llamar();
  if (!pc || d.n !== turno) return;
  const p = pc;
  if (d.sdp) { await p.setRemoteDescription(d.sdp); for (const i of p.respuesta.splice(0)) p.addIceCandidate(i).catch(() => {}); }
  else if (d.ice) p.remoteDescription ? p.addIceCandidate(d.ice).catch(() => {}) : p.respuesta.push(d.ice);
}
async function despertar() { try { await navigator.wakeLock?.request('screen'); } catch { /* no todos dejan */ } }
$('usar').onclick = async () => {
  $('usar').disabled = true;
  if (!navigator.mediaDevices) { decir('Abra este enlace en Chrome o Safari, no dentro de otra app.'); $('usar').disabled = false; return; }
  if (!await abrir()) { $('usar').disabled = false; return; }
  $('empezar').hidden = true; $('voltear').hidden = false; despertar();
  linea = sala(clave, 'camara', d => llegar(d).catch(() => {}), (si, otro) => { reemplazado = !!otro; if (otro) { pc?.close(); pc = null; camara?.getTracks().forEach(t => t.stop()); $('voltear').hidden = true; } else if (!si) hayEstudio = false; pintar(); });
};
$('voltear').onclick = async () => { $('voltear').disabled = true; lado = lado === 'user' ? 'environment' : 'user'; if (await abrir()) pintar(); $('voltear').disabled = false; };
document.addEventListener('visibilitychange', async () => { if (document.hidden || !camara || reemplazado) return; despertar(); if (camara.getVideoTracks()[0].readyState === 'ended') await abrir(); $('yo').play().catch(() => {}); });
if (!/^[a-z2-7]{20}$/.test(clave)) { decir('A este enlace le falta una parte. Ábralo otra vez desde el estudio.'); $('empezar').hidden = true; }
addEventListener('hashchange', () => location.reload()); // código nuevo con la página ya abierta
