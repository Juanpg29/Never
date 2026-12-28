const $ = id => document.getElementById(id);
let pin = sessionStorage.getItem('pin') || '';
let recientes = [];
let ventana = null; // la del proyector, abierta desde aquí

function avisar(texto) { $('aviso').textContent = texto || ''; $('aviso').hidden = !texto; }

async function api(ruta, dato) {
  let r;
  try {
    r = await fetch('/api/' + ruta, dato
      ? { method: 'POST', headers: { 'content-type': 'application/json', 'x-pin': pin }, body: JSON.stringify(dato) }
      : { headers: { 'x-pin': pin } });
  } catch { return { aviso: 'No hay conexión con la computadora principal.' }; }
  const j = await r.json();
  return { ...j, sinPermiso: r.status === 401 };
}

async function decir(texto, voz = false) {
  const r = await api('decir', { texto, voz });
  // Hablando, una frase sin cita es lo normal: no se avisa.
  if (r.hecho) { if (!r.estado.externo || (ventana && !ventana.closed)) avisar(''); } else if (r.aviso) avisar(r.aviso); else if (!voz) avisar('No entendí la cita. Ejemplo: Juan 3:16');
  return r;
}

$('abrir').onclick = () => { ventana = window.open('/pantalla', 'pantalla', 'popup,width=1000,height=600'); if (!ventana) avisar('Chrome bloqueó la ventana. Permita las ventanas emergentes de esta página.'); };

let fuera = false;
// Cambia la ventana del proyector entre la pantalla propia y Bible.com.
function llevar(e) {
  if (!ventana || ventana.closed) {
    if (e.externo) avisar(`${e.referencia} no está guardado. Pulse «Abrir pantalla» y repita la cita para verlo en Bible.com.`);
    return;
  }
  if (e.externo) { ventana.location.href = e.externo; fuera = true; }
  else if (fuera) { ventana.location.href = location.origin + '/pantalla'; fuera = false; }
}

function pintar(e) {
  llevar(e);
  $('vista').classList.toggle('vacia', !e.visible);
  $('texto').textContent = e.externo ? 'Abierto en Bible.com (no está guardado)' : e.visible ? e.versos.map(v => (e.versos.length > 1 ? v.n + ' ' : '') + v.texto).join(' ') : 'Nada en pantalla';
  $('referencia').textContent = e.visible ? e.referencia + (e.paginas > 1 ? ` (parte ${e.pagina} de ${e.paginas})` : '') : '';
  if (!e.visible || recientes[0] === e.referencia) return;
  recientes = [e.referencia, ...recientes.filter(x => x !== e.referencia)].slice(0, 8);
  $('recientes').hidden = false;
  $('lista').replaceChildren(...recientes.map(x => {
    const b = document.createElement('button');
    b.textContent = x; b.onclick = () => decir(x);
    return b;
  }));
}

$('escribir').onsubmit = async e => {
  e.preventDefault();
  if ((await decir($('cita').value)).hecho) $('cita').value = '';
};
for (const b of document.querySelectorAll('[data-orden]')) b.onclick = () => decir(b.dataset.orden);
addEventListener('keydown', e => {
  if (e.target.closest('input, select, textarea, dialog')) return;
  const orden = { ArrowRight: 'siguiente', PageDown: 'siguiente', ArrowLeft: 'anterior', PageUp: 'anterior', Escape: 'limpiar' }[e.key];
  if (orden) { e.preventDefault(); decir(orden); }
});

// ---- Micrófono ----
const Reconocedor = window.SpeechRecognition || window.webkitSpeechRecognition;
let escuchando = false, rec = null;
if (!Reconocedor || !window.isSecureContext) {
  $('micro').disabled = true;
  $('oido').textContent = !window.isSecureContext
    ? 'El micrófono solo funciona en la computadora principal. Aquí puede escribir las citas.'
    : 'Este navegador no reconoce la voz. Abra esta página en Google Chrome.';
}

function escuchar() {
  rec = new Reconocedor();
  rec.lang = 'es-US'; rec.continuous = true; rec.interimResults = true;
  let espera = null, enviado = '', atendido = -1;
  const mandar = (i, texto, final) => {
    clearTimeout(espera);
    if (i > atendido && texto !== enviado) { enviado = texto; decir(texto, true); }
    if (final) { atendido = i; enviado = ''; }
  };
  rec.onresult = e => {
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const texto = e.results[i][0].transcript.trim(), final = e.results[i].isFinal;
      $('oido').textContent = '«' + texto + '»';
      clearTimeout(espera);
      // Si la frase queda quieta un segundo, no hace falta esperar a que Chrome la cierre.
      if (final) mandar(i, texto, true); else espera = setTimeout(mandar, 1000, i, texto, false);
    }
  };
  rec.onerror = e => {
    if (e.error === 'no-speech' || e.error === 'aborted') return;
    const m = { 'not-allowed': 'Chrome no tiene permiso para usar el micrófono. Actívelo junto a la dirección de la página.', 'audio-capture': 'No se encontró ningún micrófono.', network: 'El reconocimiento de voz necesita internet.' }[e.error];
    avisar(m || 'El micrófono falló (' + e.error + ').');
    if (e.error !== 'network') apagar();
  };
  // Chrome corta la escucha cada cierto tiempo: se reanuda sola.
  rec.onend = () => { if (escuchando) setTimeout(() => { if (escuchando) escuchar(); }, 300); };
  rec.start();
}
function apagar() {
  escuchando = false; rec?.abort();
  $('micro').textContent = 'Encender micrófono'; $('micro').setAttribute('aria-pressed', 'false');
}
$('micro').onclick = () => {
  if (escuchando) return apagar();
  escuchando = true; avisar('');
  $('micro').textContent = 'Escuchando. Toque para apagar'; $('micro').setAttribute('aria-pressed', 'true');
  escuchar();
};

$('guardar').onsubmit = async e => {
  e.preventDefault();
  const r = await api('guardar', { cita: $('nueva').value, texto: $('pasaje').value });
  $('guardado').textContent = r.hecho ? `Guardado ${$('nueva').value}. Hay ${r.total} versículos.` : r.aviso;
  if (r.hecho) { $('nueva').value = ''; $('pasaje').value = ''; }
};

$('copiarobs').onclick = async () => {
  $('obs').select();
  try { await navigator.clipboard.writeText($('obs').value); $('copiarobs').textContent = 'Copiada'; } catch { /* queda seleccionada para copiarla a mano */ }
};

// ---- Ajustes y arranque ----
$('conectar').onsubmit = async e => {
  e.preventDefault();
  $('conexion').textContent = 'Comprobando…';
  const r = await api('ajustes', { servicio: $('servicio').value, clave: $('clave').value });
  $('conexion').textContent = r.hecho ? 'Conectado. Ya puede mostrar toda la Biblia en RV1960.' : r.aviso;
  if (r.hecho) { $('clave').value = ''; avisar(''); }
};

async function iniciar() {
  const i = await api('info');
  if (i.sinPermiso) { $('pedirpin').showModal(); return; }
  if (i.aviso) { avisar(i.aviso); setTimeout(iniciar, 3000); return; }
  if (i.local) {
    $('ajustes').hidden = $('preparar').hidden = false;
    $('conexion').textContent = i.conectado ? 'Conectado.' : 'Sin conectar.';
    if (i.servicio) $('servicio').value = i.servicio;
    $('pin').textContent = i.pin;
    $('obs').value = location.origin + '/obs';
    $('redes').replaceChildren(...i.redes.flatMap(u => [['Pantalla: ', '/pantalla'], ['OBS: ', '/obs'], ['Control: ', '/']].map(([t, r]) => {
      const li = document.createElement('li'); li.textContent = t + u + r; return li;
    })));
  }
  const ev = new EventSource('/api/control?pin=' + encodeURIComponent(pin));
  ev.addEventListener('estado', m => pintar(JSON.parse(m.data)));
  ev.addEventListener('pantallas', m => {
    const n = JSON.parse(m.data);
    $('cuenta').textContent = n === 0 ? 'Sin pantallas abiertas' : n === 1 ? '1 pantalla abierta' : n + ' pantallas abiertas';
  });
  ev.onerror = () => { $('cuenta').textContent = 'Reconectando…'; };
}
$('pedirpin').addEventListener('close', () => { pin = $('elpin').value.trim(); sessionStorage.setItem('pin', pin); $('elpin').value = ''; iniciar(); });
iniciar();
