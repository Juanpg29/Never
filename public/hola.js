// «Hola Alba»: llamar a Alba por su nombre desde cualquier pantalla.
/** Lo dicho después de «Hola Alba» u «Oye Alba»; null si no la llamaron. */
export function trasLlamada(t) { const m = /(?:^|[^\p{L}])(?:hola|oye)[\s,.¡!]+alba(?![\p{L}])[\s,.!:;]*/iu.exec(t); return m && t.slice(m.index + m[0].length); }

export function crearHola({ h, pon, $, ico, abrir, cerrar, avisar, casilla, voz, yo, bloqueada, activo, preguntar, ocupada }) {
  const guardado = () => { try { return JSON.parse(localStorage.getItem(`hola-${yo().id}`)) ?? {}; } catch { return {}; } };
  const guardar = (x) => { try { localStorage.setItem(`hola-${yo().id}`, JSON.stringify(x)); } catch { /* sin almacenamiento: dura hasta recargar */ } gusto = x; };
  let gusto = null; let de = null; let estado = 'apagada'; let hoja = null; let puede = false; let reloj = null; let dicho = ''; let turno = 0;

  // ---------- botón, siempre a la vista: enciende, apaga e indica si el micrófono está abierto ----------
  const TEXTO = { apagada: 'Apagado', preparando: 'Preparando', atenta: 'Escuchando' };
  function pintar() {
    const b = $('#hola-b'); if (!b) return; b.hidden = !puede; b.dataset.e = estado; b.setAttribute('aria-pressed', estado !== 'apagada');
    const t = `«Hola Alba»: ${TEXTO[estado].toLowerCase()}`; b.setAttribute('aria-label', t); b.title = t; pon($('small', b), TEXTO[estado]);
  }
  const boton = () => h`<button class="hola-b" id="hola-b" data-a="hola" hidden>${ico('micro')}<span>Hola Alba<small></small></span></button>`;

  /** Enciende o apaga según el gusto de la persona, la sesión y si la pantalla está a la vista. */
  async function revisar() {
    if (!yo()) return cesar(); if (de !== yo().id) { cesar(); de = yo().id; gusto = guardado(); }
    puede = await voz.despertable(); pintar();
    if (gusto?.on && puede && !voz.manual && !bloqueada() && !document.hidden) { if (estado === 'apagada') empezar(); } else if (estado !== 'apagada' && !(voz.manual && !document.hidden)) cesar();
  }
  async function empezar() {
    const mio = ++turno; const vale = () => mio === turno; estado = 'preparando'; pintar();
    await voz.vigilar({
      listo: () => { if (vale()) { estado = 'atenta'; pintar(); } }, despierta: () => { if (vale()) despertar(); }, texto: (t) => { if (vale() && hoja) oir(t); },
      fin: (m, olvidar) => { if (!vale()) return; quitar(); turno++; estado = 'apagada'; if (olvidar) guardar({ ...gusto, on: false }); pintar(); if (m) avisar(m); },
    });
  }
  function cesar() { quitar(); turno++; if (estado !== 'apagada') voz.cesar(); estado = 'apagada'; pintar(); }

  // ---------- cuando la llaman ----------
  function despertar() {
    if ($('#dialogo').open || $('#paleta').open) { voz.dormir(); return avisar('Cierre esta ventana para hablar con Alba'); }
    if (ocupada()) { voz.dormir(); return avisar('Alba todavía está respondiendo'); }
    activo(); voz.tono(); dicho = ''; hoja = document.createElement('section'); hoja.id = 'hola'; hoja.setAttribute('aria-label', 'Alba escucha');
    pon(hoja, h`<div class="sol" aria-hidden="true"><i></i></div><p role="status">Dígame</p><blockquote></blockquote><div class="acc"><button class="b claro" data-a="hola-enviar" hidden>Enviar</button><button class="b claro" data-a="hola-cancelar">Cancelar</button></div>`);
    document.body.append(hoja); esperar(8000, cancelar);
  }
  const esperar = (ms, f) => { clearTimeout(reloj); reloj = setTimeout(f, ms); };
  function oir(t) {
    t = t.trim(); if (!t || t === dicho) return; dicho = t; activo(); $('blockquote', hoja).textContent = may(t); $('[data-a=hola-enviar]', hoja).hidden = false; esperar(1800, enviar);
  }
  const may = (t) => t[0].toUpperCase() + t.slice(1);
  function quitar() { clearTimeout(reloj); hoja?.remove(); hoja = null; }
  function cancelar() { quitar(); voz.dormir(); }
  async function enviar() {
    const t = may(dicho); quitar(); voz.dormir();
    const r = await preguntar(t).catch((e) => { avisar(e.message); return null; });
    if (r && gusto?.alta && estado !== 'apagada') { voz.pausar(true); voz.hablar(r, (on) => { if (!on) voz.pausar(false); }); }
  }
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && hoja) { e.stopPropagation(); cancelar(); } }, true);
  addEventListener('voz-lista', () => { if (yo()) revisar(); });
  document.addEventListener('visibilitychange', () => { if (yo()) revisar(); });

  async function pulsar() {
    if (estado !== 'apagada') { guardar({ ...gusto, on: false }); cesar(); return avisar('Micrófono apagado'); }
    const { habla } = await voz.disponible();
    abrir('Llamar a Alba por su nombre', h`<p>Diga <b>«Hola Alba»</b> y su petición, desde cualquier pantalla. Por ejemplo: «Hola Alba, ¿qué citas tengo mañana?».</p>
      <ul class="puntos"><li>${voz.aviso}</li><li>El micrófono queda abierto mientras esta pantalla esté a la vista. Al cambiar de aplicación o bloquearse la sesión, se cierra.</li><li>Apáguelo durante las sesiones, salvo que el paciente lo haya autorizado.</li><li>Alba sigue pidiendo que usted confirme en la pantalla cada cambio.</li></ul>
      ${habla && casilla('alta', !!gusto?.alta, 'Responder en voz alta. Úselo a solas: puede decir información de pacientes.')}`,
    async ({ alta }) => { guardar({ on: true, alta: !!alta }); cerrar(); await empezar(); }, 'Encender');
  }
  return { boton, pintar, revisar, cesar, acciones: { hola: pulsar, 'hola-enviar': enviar, 'hola-cancelar': cancelar } };
}
