// Voz sin enviar audio a terceros: solo reconocimiento dentro del equipo y voces locales.
// El dictado normal de Chrome manda el audio a Google; por eso no se usa si no hay versión local.
export function crearVoz() {
  const R = window.SpeechRecognition ?? window.webkitSpeechRecognition; const IDIOMAS = ['es-US', 'es-MX', 'es-ES']; let idioma = null; let rec = null; let previo = null;
  const local = () => speechSynthesis.getVoices().find((v) => v.localService && /^es/i.test(v.lang));
  // Se pregunta al pulsar el micrófono, no al abrir: hay navegadores donde esta consulta falla.
  async function buscar() { for (const l of IDIOMAS) { const s = await R.available({ langs: [l], processLocally: true }); if (s === 'available' || s === 'downloadable') return { l, bajar: s !== 'available' }; } return null; }
  return {
    disponible: () => (previo ??= (async () => {
      if (window.speechSynthesis && !speechSynthesis.getVoices().length) await new Promise((s) => { speechSynthesis.onvoiceschanged = s; setTimeout(s, 1500); });
      return { oye: !!R?.available, habla: !!window.speechSynthesis && !!local() };
    })()),
    async empezar({ texto, estado, error }) {
      try {
        idioma ??= await buscar(); if (!idioma) return error('Este equipo no tiene dictado privado en español. Puede usar el dictado de su teclado.');
        if (idioma.bajar) { error('Descargando el dictado en español para este equipo'); if (!await R.install({ langs: [idioma.l], processLocally: true })) return error('No se pudo descargar el dictado.'); idioma.bajar = false; }
        rec = new R(); Object.assign(rec, { lang: idioma.l, processLocally: true, continuous: true, interimResults: true });
        rec.onresult = (e) => texto([...e.results].map((r) => r[0].transcript).join('')); rec.onend = () => estado(false); rec.onerror = (e) => { if (e.error !== 'aborted') error(e.error === 'not-allowed' ? 'Permita el micrófono para dictar.' : 'El dictado se detuvo.'); };
        rec.start(); estado(true);
      } catch { estado(false); error('El dictado no está disponible en este equipo.'); }
    },
    parar: () => rec?.stop(),
    hablar(t, estado) { speechSynthesis.cancel(); const s = new SpeechSynthesisUtterance(t); s.voice = local(); s.lang = s.voice.lang; s.onend = s.onerror = () => estado(false); estado(true); speechSynthesis.speak(s); },
    callar: () => window.speechSynthesis?.cancel(),
  };
}
