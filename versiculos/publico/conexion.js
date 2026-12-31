/**
 * Conexión en vivo con la sala; se rehace sola si se corta.
 * `tipo`: control, publico, anuncios, escenario u obs. `yo`: el nombre fijo de esta pantalla.
 */
export function conectar(sala, tipo, { alRecibir, alCambiar = () => {}, yo = '' }) {
  let ws, espera = 500, visto = 0, desfase = 0;
  const pendiente = {}, ultima = { estado: 0, capas: 0 }, CLASES = Object.keys(ultima);
  const ahora = () => Date.now() + desfase;
  // Una pantalla abierta en este mismo navegador lo recibe directo, aunque se caiga el internet.
  const canal = window.BroadcastChannel && new BroadcastChannel('sala:' + sala);
  // Cada cosa lleva su hora: al volver la conexión, la sala no devuelve la pantalla a algo anterior.
  const nuevo = (k, e) => { if (e.hora && e.hora <= ultima[k]) return false; ultima[k] = e.hora || ultima[k]; return true; };
  if (canal && tipo !== 'control') canal.onmessage = ({ data }) => { if (CLASES.every(k => !data[k] || nuevo(k, data[k]))) alRecibir(data); };
  function abrir() {
    ws = new WebSocket(`${location.protocol === 'http:' ? 'ws' : 'wss'}://${location.host}/api/${sala}/vivo?tipo=${tipo}&yo=${yo}`);
    visto = Date.now();
    ws.onopen = () => { espera = 500; visto = Date.now(); alCambiar(true); for (const s of Object.values(pendiente)) ws.send(s); };
    ws.onmessage = m => {
      visto = Date.now();
      if (m.data === 'aqui') return;
      const dato = JSON.parse(m.data);
      // Lo último que se pidió aquí sin conexión manda sobre lo que recordaba la sala.
      for (const k of CLASES) if (dato[k] && pendiente[k]) { delete pendiente[k]; delete dato[k]; }
      if (dato.ahora) desfase = dato.ahora - Date.now();
      if (tipo !== 'control') for (const k of CLASES) if (dato[k] && !nuevo(k, dato[k])) delete dato[k];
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
  return {
    ahora,
    /** Manda {clave, estado} o {clave, capas}; sin conexión, sale al volver. */
    enviar(dato) {
      const k = CLASES.find(c => dato[c]), v = { ...dato[k], hora: ultima[k] = Math.max(ahora(), ultima[k] + 1) }, s = JSON.stringify({ ...dato, [k]: v });
      canal?.postMessage({ [k]: v });
      if (ws.readyState === 1) ws.send(s); else pendiente[k] = s;
    },
    /** Lo que solo tiene sentido ahora mismo; dice si salió. */
    pedir(dato) { if (ws.readyState !== 1) return false; ws.send(JSON.stringify(dato)); return true; },
  };
}
