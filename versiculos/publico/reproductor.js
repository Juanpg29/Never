// El video de una pantalla: archivo subido, archivo de esta computadora o YouTube, con los mismos mandos.
import { leerLocal } from './local.js';
import { bajarVideo } from './pantallas.js';
import { fuenteDe, posicion } from './video.js';
const YT = 'https://www.youtube-nocookie.com';
export function crearReproductor({ v, marco, cartel, vista, ligera, ahora, foto, informar = () => {}, alAcabar = () => {} }) {
  let l = null, puesta = '', desde, pausa, suena = false, callado = false, acabado = false, turno = 0, alInicio = false, y = null, direccion = '', suya = '';
  const avisa = (fase, mas) => l && !vista && informar({ fase, fuente: fuenteDe(l), desde: l.desde, ...mas });
  const mudo = () => vista || !suena || callado, volumen = () => l?.volumen ?? 100;
  // ---- Los dos motores: el del navegador y el de YouTube ----
  const mandar = (func, ...args) => marco.firstChild?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), YT);
  const en = () => y ? y.en : v.currentTime, irA = s => { if (y) { y.en = s; mandar('seekTo', s, true); } else v.currentTime = s; };
  const sonido = () => { v.muted = mudo(); v.volume = volumen() / 100; if (y) { mandar(mudo() ? 'mute' : 'unMute'); mandar('setVolume', volumen()); } };
  const parar = () => y ? mandar('pauseVideo') : v.pause();
  function correr() {
    if (y) { y.quiere = Date.now(); return mandar('playVideo'); }
    v.play().catch(e => { if (e.name !== 'NotAllowedError' || callado) return; enmudecer(); v.play().catch(() => {}); });
  }
  // Sin un clic en esta ventana, el navegador no deja salir el sonido: mejor mudo que quieto, y se avisa.
  function enmudecer() { callado = true; sonido(); marco.style.pointerEvents = 'none'; avisa('mudo', { en: en() }); }
  addEventListener('pointerdown', () => { if (!callado) return; callado = false; marco.style.pointerEvents = ''; sonido(); if (l && typeof l.pausa !== 'number' && !acabado) correr(); avisa('va', { en: en() }); });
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
      if (!otro) return gobernar(false);
      puesta = f; acabado = false; ultimo = 0; desde = pausa = undefined; marco.replaceChildren(); y = null; if (!x.yt) callado = false;
      if (x.yt) {
        v.removeAttribute('src'); y = { en: 0, dur: 0, estado: -1, quiere: Date.now() };
        const m = document.createElement('iframe'), p = Math.floor(x.va || llegando ? posicion(x, ahora()) : x.ini || 0);
        m.allow = 'autoplay; encrypted-media; fullscreen'; m.referrerPolicy = 'strict-origin'; m.title = 'Video';
        m.src = `${YT}/embed/${x.yt}?${new URLSearchParams({ enablejsapi: 1, autoplay: typeof x.pausa === 'number' ? 0 : 1, controls: 0, mute: mudo() ? 1 : 0, rel: 0, playsinline: 1, iv_load_policy: 3, disablekb: 1, fs: 0, start: p, origin: location.origin })}`;
        marco.append(m);
      } else { v.src = direccion; v.load(); }
    },
    quitar() { turno++; l = null; y = null; puesta = ''; marco.replaceChildren(); v.pause(); v.removeAttribute('src'); v.hidden = marco.hidden = cartel.hidden = true; if (suya) { URL.revokeObjectURL(suya); suya = ''; } },
    sonar(s) { suena = s; if (!l) return; sonido(); if (!y && v.paused && !acabado && typeof l.pausa !== 'number' && v.readyState) correr(); },
  };
}
