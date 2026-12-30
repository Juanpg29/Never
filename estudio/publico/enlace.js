// Une dos teléfonos: los avisos pasan por la sala; la imagen va directa entre ellos.
export const ICE = { iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }] };
/** Conexión con la sala que vuelve sola si se corta. */
export function sala(clave, papel, alLlegar, alCambiar = () => {}) {
  let ws, vivo = true, espera = 500, latido, oido = 0;
  const abrir = () => {
    if (!vivo) return;
    const w = ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/sala/${clave}?papel=${papel}`);
    w.onopen = () => { espera = 500; oido = Date.now(); alCambiar(true); clearInterval(latido); latido = setInterval(() => { if (Date.now() - oido > 25_000) return w.close(); if (w.readyState === 1) w.send('hola'); }, 10_000); };
    w.onmessage = e => { oido = Date.now(); if (e.data !== 'aqui') alLlegar(JSON.parse(e.data)); };
    w.onclose = e => {
      if (w !== ws) return;
      clearInterval(latido); alCambiar(false, e.code === 4001);
      if (e.code === 4001) vivo = false; else if (vivo) { setTimeout(abrir, espera); espera = Math.min(espera * 2, 8000); }
    };
  };
  abrir();
  return { mandar: d => { if (ws.readyState === 1) ws.send(JSON.stringify(d)); }, cerrar() { vivo = false; clearInterval(latido); ws.close(); } };
}
