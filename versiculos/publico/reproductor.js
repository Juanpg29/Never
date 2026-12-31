// El video de una pantalla: archivo subido, archivo de esta computadora o YouTube, con los mismos mandos.
import { leerLocal } from './local.js';
import { bajarVideo } from './pantallas.js';
import { fuenteDe, posicion } from './video.js';
const YT = 'https://www.youtube-nocookie.com';
export function crearReproductor({ v, marco, cartel, vista, ligera, ahora, foto, informar = () => {}, alAcabar = () => {} }) {
  let l = null, puesta = '', desde, pausa, suena = false, callado = false, acabado = false, turno = 0, alInicio = false, y = null, direccion = '', suya = '';
  const avisa = (fase, mas) => l && !vista && informar({ fase, fuente: fuenteDe(l), desde: l.desde, ...mas });
  const mudo = () => vista || !suena || callado, volumen = () => l?.volumen ?? 100;
  // ---- Sonido: con permiso para sonar, pasa por una mesa que empareja los videos, no distorsiona y no corta en seco. ----
  let mesa = null, ctx = null;
  function abrirMesa() {
    if (vista || mesa) return; const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* solo en iPhone nuevos */ }
    ctx ||= new C({ latencyHint: 'playback' }); ctx.resume().catch(() => {});
    ctx.onstatechange = () => { if (ctx.state === 'running') armar(); else if (!document.hidden) ctx.resume().catch(() => {}); }; if (ctx.state === 'running') armar();
  }
  function armar() {
    if (mesa) return;
    // Desde aquí el video ya no suena por su cuenta: por eso solo se arma cuando el sonido está permitido.
    mesa = { mira: ctx.createAnalyser(), nivel: ctx.createGain(), mando: ctx.createGain(), tope: ctx.createDynamicsCompressor(), llave: ctx.createGain(), datos: new Float32Array(4096), db: 0, media: null, de: '' };
    const t = mesa.tope; t.threshold.value = -6; t.knee.value = 3; t.ratio.value = 20; t.attack.value = .002; t.release.value = .15; mesa.mira.fftSize = 4096;
    ctx.createMediaElementSource(v).connect(mesa.mira); mesa.mira.connect(mesa.nivel); mesa.nivel.connect(mesa.mando); mesa.mando.connect(t); t.connect(mesa.llave); mesa.llave.connect(ctx.destination);
    sonido();
  }
  // Cada video tira hacia el mismo nivel, despacio y sin contar los silencios; lo aprendido vale para la próxima vez.
  const TOPE_DB = 15, META = -19, clave = () => 'nivel:' + puesta;
  function emparejar() {
    if (!mesa || !l || y) return; const g = mesa.nivel.gain;
    if (mesa.de !== puesta) { mesa.de = puesta; const s = parseFloat(localStorage.getItem(clave())); mesa.media = isFinite(s) ? s : null; mesa.db = mesa.media === null ? 0 : meta(); g.cancelScheduledValues(0); g.setValueAtTime(10 ** (mesa.db / 20), ctx.currentTime); mesa.n = 0; }
    if (l.parejo === false) { if (mesa.db) { mesa.db = 0; g.setTargetAtTime(1, ctx.currentTime, .3); } return; }
    if (v.paused || ctx.state !== 'running' || v.muted) return;
    mesa.mira.getFloatTimeDomainData(mesa.datos); let e = 0; for (const x of mesa.datos) e += x * x; const p = e / mesa.datos.length, db = 10 * Math.log10(p || 1e-9);
    if (db < -55 || mesa.media !== null && db < mesa.media - 20) return;
    const k = Math.max(.01, 1 / ++mesa.n); mesa.media = mesa.media === null ? db : 10 * Math.log10(10 ** (mesa.media / 10) * (1 - k) + p * k);
    const q = meta(); if (Math.abs(q - mesa.db) > .7) { mesa.db = q; g.setTargetAtTime(10 ** (q / 20), ctx.currentTime, .6); }
    if (mesa.n % 50 === 0) try { localStorage.setItem(clave(), mesa.media.toFixed(1)); } catch { /* sin memoria */ }
  }
  const meta = () => Math.max(-TOPE_DB, Math.min(TOPE_DB, META - mesa.media));
  setInterval(emparejar, 100);
  let cierre = 0;
  /** Baja en un instante y luego para; sin mesa, para y ya. */
  function apagar(luego) { clearTimeout(cierre); if (!mesa || v.paused || y) return luego(); mesa.llave.gain.setTargetAtTime(0, ctx.currentTime, .05); cierre = setTimeout(luego, 220); }
  const encender = () => { clearTimeout(cierre); mesa?.llave.gain.setTargetAtTime(1, ctx.currentTime, .03); };
  // ---- Los dos motores: el del navegador y el de YouTube ----
  const mandar = (func, ...args) => marco.firstChild?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), YT);
  const en = () => y ? y.en : v.currentTime, irA = s => { if (y) { y.en = s; mandar('seekTo', s, true); } else v.currentTime = s; };
  const sonido = () => { v.muted = mudo(); if (mesa) { v.volume = 1; mesa.mando.gain.setTargetAtTime((volumen() / 100) ** 1.5, ctx.currentTime, .05); } else v.volume = volumen() / 100; if (y) { mandar(mudo() ? 'mute' : 'unMute'); mandar('setVolume', volumen()); } };
  const parar = () => y ? mandar('pauseVideo') : apagar(() => v.pause());
  function correr() {
    encender();
    if (y) { y.quiere = Date.now(); return mandar('playVideo'); }
    v.play().catch(e => { if (e.name !== 'NotAllowedError' || callado) return; enmudecer(); v.play().catch(() => {}); });
  }
  // Sin un clic en esta ventana, el navegador no deja salir el sonido: mejor mudo que quieto, y se avisa.
  function enmudecer() { callado = true; sonido(); marco.style.pointerEvents = 'none'; avisa('mudo', { en: en() }); }
  addEventListener('click', () => { if (!callado) return; callado = false; marco.style.pointerEvents = ''; sonido(); if (l && typeof l.pausa !== 'number' && !acabado) correr(); avisa('va', { en: en() }); });
  addEventListener('message', e => {
    if (!y || e.origin !== YT || e.source !== marco.firstChild?.contentWindow) return;
    let m; try { m = JSON.parse(e.data); } catch { return; }
    if (m.event === 'onReady' || m.event === 'initialDelivery' || m.event === 'infoDelivery') if (!y.lista) { y.lista = true; mandar('addEventListener', 'onError'); gobernar(true); }
    if (m.event === 'onError') return avisa('error', { codigo: +m.info || 0 });
    const i = m.info; if (!i || typeof i !== 'object') return;
    if (i.duration > 0 && !y.dur) y.dur = i.duration;
    if (typeof i.currentTime === 'number') y.en = i.currentTime;
    if (i.playerState !== undefined) { y.estado = i.playerState; if (y.estado === 1) empezo(); if (y.estado === 0) acabar(); }
  });
  let ultimo = 0;
  function empezo() { if (!l || acabado || Date.now() - ultimo < 4000) return; ultimo = Date.now(); avisa(callado ? 'mudo' : 'va', { en: en(), dur: y ? y.dur : isFinite(v.duration) ? v.duration : 0 }); }
  v.addEventListener('playing', () => { if (!y) { ultimo = 0; empezo(); } });
  v.addEventListener('ended', () => acabar());
  v.addEventListener('error', () => { if (l && !y && v.getAttribute('src')) avisa('error'); });
  function acabar() {
    if (!l || acabado || typeof l.pausa === 'number') return;
    if (l.final === 'repetir') { irA(l.ini || 0); return correr(); }
    acabado = true; parar(); avisa('fin'); if (l.final === 'limpiar') alAcabar();
  }
  setInterval(() => {
    if (!l || acabado || typeof l.pausa === 'number') return;
    if (y) {
      if (!y.lista) return marco.firstChild?.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), YT);
      if (![1, 3].includes(y.estado) && !callado && suena && y.quiere && Date.now() - y.quiere > 4000) { y.quiere = 0; enmudecer(); correr(); }
      if (y.estado === 1) empezo();
    }
    // YouTube enseña otros videos al final: se corta un instante antes.
    const tope = l.corte || (y && y.dur ? y.dur - .4 : 0); if (tope && en() >= tope && (!y || y.estado === 1)) acabar();
  }, 200);
  /** Lleva el video a donde dice el control; `nuevo` si acaba de ponerse. */
  function gobernar(nuevo) {
    if (!l || y && !y.lista || !y && !v.readyState) return;
    sonido(); const quieto = typeof l.pausa === 'number', cambia = nuevo || l.desde !== desde || l.pausa !== pausa; desde = l.desde; pausa = l.pausa;
    if (!cambia) return; acabado = false;
    // Si se tardó en bajar, empieza por el principio; si ya corría en otra pantalla, entra por donde va.
    const p = nuevo && !quieto && !l.va && !alInicio ? l.ini || 0 : posicion(l, ahora()), dif = Math.abs(en() - p);
    if (dif > (quieto ? y ? 1 : .2 : nuevo ? .3 : 1.2)) irA(p);
    if (quieto) return parar();
    correr();
  }
  v.addEventListener('loadedmetadata', () => gobernar(true));
  if (!vista) { abrirMesa(); addEventListener('click', abrirMesa); addEventListener('keydown', abrirMesa); document.addEventListener('visibilitychange', () => { if (!document.hidden) ctx?.resume().catch(() => {}); }); }
  return {
    /** Baja lo que haga falta antes de enseñarlo; false si no se puede. */
    async preparar(x) {
      const mio = ++turno; if (vista && (x.yt || ligera) || x.yt || fuenteDe(x) === puesta) return true;
      const di = (fase, mas) => mio === turno && !vista && informar({ fase, fuente: fuenteDe(x), desde: x.desde, ...mas });
      let d = '';
      if (x.local) { const a = await leerLocal(x.local); if (!a) { di('falta'); return false; } d = URL.createObjectURL(a); }
      else d = await bajarVideo(foto, x.partes, x.mime, p => di('carga', { en: p }));
      if (mio !== turno) { if (x.local) URL.revokeObjectURL(d); return false; }
      if (suya) { const u = suya; setTimeout(() => URL.revokeObjectURL(u), 3000); } suya = x.local ? d : ''; direccion = d; return true;
    },
    esEl: x => !!l && fuenteDe(x) === puesta,
    poner(x, llegando) {
      const f = fuenteDe(x), otro = !l || f !== puesta; l = x; alInicio = !!llegando;
      const soloCartel = vista && (x.yt || ligera);
      cartel.hidden = !soloCartel; v.hidden = soloCartel || !!x.yt; marco.hidden = soloCartel || !x.yt;
      v.style.objectFit = cartel.style.objectFit = x.llenar ? 'cover' : 'contain';
      if (soloCartel) { cartel.src = x.yt ? `https://i.ytimg.com/vi/${x.yt}/hqdefault.jpg` : foto(x.mini) || '/emblema.png'; puesta = f; return; }
      clearTimeout(cierre); if (!otro) return gobernar(false);
      puesta = f; acabado = false; ultimo = 0; desde = pausa = undefined; marco.replaceChildren(); y = null; if (!x.yt) callado = false;
      if (x.yt) {
        v.removeAttribute('src'); y = { en: 0, dur: 0, estado: -1, quiere: Date.now() };
        const m = document.createElement('iframe'), p = Math.floor(x.va || llegando ? posicion(x, ahora()) : x.ini || 0);
        m.allow = 'autoplay; encrypted-media; fullscreen'; m.referrerPolicy = 'strict-origin'; m.title = 'Video';
        m.src = `${YT}/embed/${x.yt}?${new URLSearchParams({ enablejsapi: 1, autoplay: typeof x.pausa === 'number' ? 0 : 1, controls: 0, mute: mudo() ? 1 : 0, rel: 0, playsinline: 1, iv_load_policy: 3, disablekb: 1, fs: 0, start: p, origin: location.origin })}`;
        marco.append(m);
      } else { v.src = direccion; v.load(); }
    },
    quitar() { turno++; l = null; y = null; puesta = ''; marco.replaceChildren(); apagar(() => { v.pause(); v.removeAttribute('src'); }); v.hidden = marco.hidden = cartel.hidden = true; if (suya) { URL.revokeObjectURL(suya); suya = ''; } },
    /** Dos notas, para saber si aquí se oye: 1 sonó, 2 falta un clic, 3 suena por otra ventana o está apagado. */
    async probar() {
      if (!suena) return 3; abrirMesa(); await new Promise(f => setTimeout(f, 250)); if (ctx?.state !== 'running') return 2;
      [523, 784].forEach((hz, i) => { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + .05 + i * .45; o.frequency.value = hz; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.25, t + .03); g.gain.exponentialRampToValueAtTime(.001, t + .9); o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 1); });
      return 1;
    },
    sonar(s) { suena = s; if (!l) return; sonido(); if (!y && v.paused && !acabado && typeof l.pausa !== 'number' && v.readyState) correr(); },
  };
}
