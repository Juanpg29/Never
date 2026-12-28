// Conversación con PiSta. Los mensajes viven solo en la memoria de la página.
import { pistaEscrita } from './pistas.js';

let usuario;
function idAnonimo() { // número al azar para contar preguntas del día; no identifica a la persona
  if (usuario) return usuario;
  try { usuario = localStorage.getItem('jpmath-id'); } catch { /* sin almacenamiento */ }
  if (!usuario) {
    usuario = [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
    try { localStorage.setItem('jpmath-id', usuario); } catch { /* sin almacenamiento */ }
  }
  return usuario;
}
const CAUSAS = {
  limite: 'Llegaste al límite de preguntas de hoy. PiSta sigue con pistas escritas.',
  cuota: 'PiSta ya usó su cuota de hoy. Mientras tanto, te da pistas escritas.',
  red: 'No hay conexión con PiSta. Aquí tienes una pista escrita.',
};

/** Crea el panel. ejercicio: número o código del banco, o null en la página de preguntas. pistas: las del ejercicio del banco. */
export function crearChat({ ejercicio = null, pistas, saludo, alCerrar }) {
  const caja = document.createElement('section');
  caja.className = 'chat';
  caja.setAttribute('aria-label', 'PiSta, tutor de matemáticas');
  const id = 'q' + (ejercicio ?? 'libre');
  caja.innerHTML = `<div class="chat-t"><h3>PiSta</h3>${alCerrar ? '<button type="button" class="texto cerrar">Terminar con PiSta</button>' : ''}</div>
    <div class="mensajes" role="log" aria-live="polite"></div>
    <form><label class="vh" for="${id}">Tu mensaje para PiSta</label><textarea id="${id}" rows="2" maxlength="400" placeholder="${ejercicio ? 'Escribe qué intentaste o dónde te trabaste' : 'Escribe tu problema y qué has intentado'}"></textarea>
    <div class="botones"><button class="boton">Enviar</button>${ejercicio ? '<button type="button" class="boton claro otra-pista">Dame una pista</button>' : ''}</div></form>
    <p class="aviso-ia">PiSta es una inteligencia artificial y puede equivocarse. No escribas tu nombre ni otros datos personales.</p>`;
  const log = caja.querySelector('.mensajes'), area = caja.querySelector('textarea'), forma = caja.querySelector('form');
  const historial = [];
  let nivel = 0, ocupado = false, ultimaCausa = '';

  const decir = (de, texto, nota = '') => {
    const p = document.createElement('p');
    p.className = de;
    p.innerHTML = `<span class="vh">${de === 'estudiante' ? 'Tú: ' : 'PiSta: '}</span>`;
    p.append(texto);
    log.append(p);
    if (nota) { const s = document.createElement('p'); s.className = 'causa'; s.textContent = nota; log.append(s); }
    log.scrollTop = log.scrollHeight;
    return p;
  };
  decir('pista', saludo);

  async function enviar(mensaje) {
    if (ocupado || !mensaje.trim()) return;
    ocupado = true;
    decir('estudiante', mensaje);
    const espera = decir('pista', 'Pensando una pista…'); espera.classList.add('espera');
    caja.querySelectorAll('form button').forEach(b => { b.disabled = true; });
    let r;
    try {
      const res = await fetch('/api/pista', { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(25000), body: JSON.stringify({ mensaje, ejercicio, nivel, historial: historial.slice(-6), usuario: idAnonimo() }) });
      if (!res.ok) throw new Error(res.status);
      r = await res.json();
      if (typeof r.texto !== 'string') throw new Error('formato');
    } catch {
      r = { texto: pistaEscrita(pistas || ejercicio, nivel, [...historial.map(h => h.texto), mensaje].join(' ')), fuente: 'escrita', pista: true, causa: 'red' };
    }
    espera.remove();
    decir('pista', r.texto, r.causa && r.causa !== ultimaCausa ? CAUSAS[r.causa] || '' : '');
    ultimaCausa = r.causa || '';
    historial.push({ de: 'estudiante', texto: mensaje }, { de: 'pista', texto: r.texto });
    if (r.pista) nivel++;
    ocupado = false;
    caja.querySelectorAll('form button').forEach(b => { b.disabled = false; });
  }
  forma.addEventListener('submit', e => { e.preventDefault(); const t = area.value; area.value = ''; enviar(t); area.focus(); });
  area.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); forma.requestSubmit(); } });
  caja.querySelector('.otra-pista')?.addEventListener('click', () => enviar('Dame una pista'));
  caja.querySelector('.cerrar')?.addEventListener('click', alCerrar);
  return caja;
}
