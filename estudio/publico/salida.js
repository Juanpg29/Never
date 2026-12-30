const v = document.getElementById('v'), b = document.getElementById('b');
const unir = () => { try { v.srcObject = window.opener.imagenSalida(); v.play().catch(() => {}); return true; } catch { return false; } };
if (!unir()) b.textContent = 'Ábrala desde el botón del estudio';
// Si se recarga el estudio, la imagen vuelve sola.
setInterval(() => { if (!v.srcObject?.active || v.srcObject.getVideoTracks()[0].readyState === 'ended') unir(); }, 2000);
addEventListener('click', () => { document.documentElement.requestFullscreen?.().catch(() => {}); });
addEventListener('fullscreenchange', () => { b.hidden = Boolean(document.fullscreenElement); });
