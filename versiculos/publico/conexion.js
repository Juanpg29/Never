/** Conexión en vivo con la sala; se rehace sola si se corta. */
export function conectar(sala, tipo, { alRecibir, alCambiar = () => {} }) {
  let ws, espera = 500, pendiente = null, visto = 0, desfase = 0, ultima = 0;
  const ahora = () => Date.now() + desfase;
  // Una pantalla abierta en este mismo navegador lo recibe directo, aunque se caiga el internet.
  const canal = window.BroadcastChannel && new BroadcastChannel('sala:' + sala);
  // Cada cosa lleva su hora: al volver la conexión, la sala no devuelve la pantalla a algo anterior.
  const nuevo = e => { if (e.hora && e.hora <= ultima) return false; ultima = e.hora || ultima; return true; };
  if (canal && tipo === 'pantalla') canal.onmessage = ({ data }) => { if (nuevo(data.estado)) alRecibir(data); };
  function abrir() {
    ws = new WebSocket(`${location.protocol === 'http:' ? 'ws' : 'wss'}://${location.host}/api/${sala}/vivo?tipo=${tipo}`);
    visto = Date.now();
    ws.onopen = () => {
      espera = 500; visto = Date.now(); alCambiar(true);
      if (pendiente) { ws.send(pendiente); }
    };
    ws.onmessage = m => {
      visto = Date.now();
      if (m.data === 'aqui') return;
      const dato = JSON.parse(m.data);
      // Lo último que se pidió aquí sin conexión manda sobre lo que recordaba la sala.
      if (dato.estado && pendiente) { pendiente = null; delete dato.estado; }
      if (dato.ahora) desfase = dato.ahora - Date.now();
      if (tipo === 'pantalla' && dato.estado && !nuevo(dato.estado)) delete dato.estado;
      alRecibir(dato);
    };
    ws.onclose = () => { alCambiar(false); setTimeout(abrir, espera); espera = Math.min(espera * 2, 8000); };
  }
  abrir();
  // Un wifi que se cae no siempre avisa: si no hay respuesta, se reconecta.
  setInterval(() => {
    if (ws.readyState !== 1) return;
    if (Date.now() - visto > 45_000) ws.close(); else ws.send('hola');
  }, 20_000);
  return { ahora, enviar(dato) {
    const estado = { ...dato.estado, hora: ultima = Math.max(ahora(), ultima + 1) }, s = JSON.stringify({ ...dato, estado });
    canal?.postMessage({ estado });
    if (ws.readyState === 1) ws.send(s); else pendiente = s;
  } };
}
