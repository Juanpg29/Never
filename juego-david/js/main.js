// Ciclo del juego: portada, relato, capítulo, resultado y epílogo.
import * as T from 'three';
import { crearMosaico } from './mosaico.js';
import { crearSonido } from './sonido.js';
import { crearMando } from './mando.js';
import { crearHud } from './hud.js';
import portada from './portada.js';
import pastor, { noche } from './cap-pastor.js';
import { ROPA, vestir } from './figuras.js';
import arpa from './cap-arpa.js';
import goliat from './cap-goliat.js';
import cueva from './cap-cueva.js';
import rey from './cap-rey.js';

const CAPS = [pastor, arpa, goliat, cueva, rey]; const TODOS = [...CAPS, noche]; const NOCHE = 5; const $ = (q) => document.querySelector(q); const LLAVE = 'david-juego-v1';
const guardado = (() => { try { return JSON.parse(localStorage.getItem(LLAVE)) ?? {}; } catch { return {}; } })(); guardado.estrellas ??= {}; guardado.puntos ??= {}; vestir(guardado.ropa); const total = () => CAPS.reduce((a, c) => a + (guardado.estrellas[c.id] ?? 0), 0); const cifra = (n) => n.toLocaleString('es-PR');
const guardar = () => { try { localStorage.setItem(LLAVE, JSON.stringify(guardado)); } catch { /* sin almacenamiento se juega igual */ } };
const ICONOS = {
  pastor: '<path d="M9 21V8a4.5 4.5 0 1 1 9 0"/><path d="M9 14h0"/>', arpa: '<path d="M7 20c-4-5 1-8-1-16M17 20c4-5-1-8 1-16M5 6h14M7 20h10M10 7v12M12 7v12M14 7v12"/>',
  goliat: '<path d="M12 3c5 0 8 1 8 1 0 9-3 14-8 17-5-3-8-8-8-17 0 0 3-1 8-1z"/><circle cx="12" cy="10.5" r="2.5"/>', cueva: '<path d="M3 21c0-10 3-17 9-17s9 7 9 17z"/><path d="M9 21c0-5 1-8 3-8s3 3 3 8"/>', rey: '<path d="M4 18V7l4.5 4L12 5l3.5 6L20 7v11zM4 21h16"/>',
};
const icono = (id) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONOS[id]}</svg>`;
const teselas = (n) => `<span class="teselas" role="img" aria-label="${n} de 3">${[1, 2, 3].map((i) => `<i${i <= n ? ' class="si"' : ''}></i>`).join('')}</span>`;

let render;
try { render = new T.WebGLRenderer({ canvas: $('#lienzo'), antialias: true, powerPreference: 'high-performance' }); } catch { $('#hoja').hidden = false; $('#hoja').innerHTML = '<h2>No se pudo abrir el juego</h2><p>Este navegador no tiene gráficos 3D (WebGL) activos. Pruébalo en Chrome, Safari o Firefox actualizados.</p>'; throw new Error('Sin WebGL'); }
render.shadowMap.enabled = true; render.shadowMap.type = T.PCFSoftShadowMap; const cam = new T.PerspectiveCamera(50, 1, 0.1, 400); const mosaico = crearMosaico(render); const son = crearSonido(); const hud = crearHud(cam); const mando = crearMando();
let calidad = Math.min(devicePixelRatio, 2); let cap = null; let acto = null; let estado = 'portada'; let sacudida = 0; let primera = true; const mirada = new T.Vector3(); const V = new T.Vector3();

let puntos = 0; let racha = 0; let reloj = 0; let congela = 0; let lento = 0; const multi = () => Math.min(5, 1 + Math.floor(racha / 3)); const vibrar = (n) => { try { navigator.vibrate?.(n); } catch { /* sin vibración */ } };
const j = { son, hud, mando: mando.palanca, boton: mando.boton, capa: $('#capa'), pausado: false,
  seguir(x, y, z, o, dt, k = 5) { const f = primera ? 1 : 1 - Math.exp(-dt * k); const q = innerWidth < innerHeight ? 1.12 : 1; V.set(x + o[0], y + o[1] * q, z + o[2] * q); cam.position.lerp(V, f); V.set(x, y, z); mirada.lerp(V, f); primera = false; },
  fijar(p, m) { cam.position.set(...p); mirada.set(...m); }, sacudir(v) { sacudida = v; },
  /** Suma puntos con el multiplicador de la racha y los muestra donde ocurrieron. `dura` son los segundos para mantenerla. */
  puntos(n, p, texto, dura = 6) { racha++; reloj = dura; const m = multi(); puntos += n * m; hud.marcador(cifra(puntos), m); if (p) { const s = j.proyectar(p); hud.flota(`${texto ? `${texto} ` : ''}+${n * m}`, s.x, s.y, m > 2); } if (racha % 3 === 0 && racha <= 12) son.cuerda(587 * 2 ** (racha / 12), { v: 0.16, d: 0.6 }); },
  fallo() { racha = 0; hud.marcador(cifra(puntos), 1); }, impacto(s = 0.07, k = 0.25) { congela = s; sacudida = k; vibrar(25); }, lento(s) { lento = s; }, get total() { return puntos; },
  proyectar(p) { V.copy(p).project(cam); return { x: (V.x + 1) / 2 * innerWidth, y: (1 - V.y) / 2 * innerHeight }; },
  elegir(pregunta, opciones) { mando.soltar(); abrir(`<h2>${pregunta}</h2><div class="filas">${opciones.map(([t], i) => `<button class="${i ? 'suave' : 'fuerte'}" data-i="${i}">${t}</button>`).join('')}</div>`); $('#hoja').querySelectorAll('[data-i]').forEach((b) => { b.onclick = () => { son.toque(); cerrar(); opciones[b.dataset.i][1](); }; }); },
  ganar(estrellas, detalle) { terminar(true, Math.max(1, estrellas), detalle); }, perder(motivo) { terminar(false, 0, motivo); },
};
window.juego = { j, get acto() { return acto; }, get estado() { return estado; }, empezar: (i) => { preparar(i); jugar(); }, CAPS };

function medir() { const w = innerWidth; const h = innerHeight; render.setPixelRatio(calidad); render.setSize(w, h, false); cam.aspect = w / h; const base = Math.tan(24 * Math.PI / 180); cam.fov = 2 * Math.atan(cam.aspect < 1 ? Math.min(0.66, base / Math.sqrt(cam.aspect)) : base) * 180 / Math.PI; cam.updateProjectionMatrix(); mosaico.medir(w, h); }
addEventListener('resize', medir);

const hoja = $('#hoja'); function abrir(html, clase = '') { hoja.className = clase; hoja.innerHTML = html; hoja.hidden = false; (hoja.querySelector('.fuerte') ?? hoja).focus({ preventScroll: true }); } function cerrar() { hoja.hidden = true; hoja.innerHTML = ''; document.activeElement?.blur?.(); }
function limpiar() { if (!acto) return; acto.quitar?.(); acto.escena.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); o.shadow?.map?.dispose(); }); acto = null; j.capa.replaceChildren(); hud.limpiar(); }
function montar(def) { limpiar(); puntos = racha = congela = lento = 0; hud.marcador('0', 1); primera = true; j.visto = j.avisoJav = 0; acto = def.crear(j); }

function aPortada() {
  cap = null; estado = 'portada'; montar(portada); mosaico.meta = 1; son.musica({ bpm: 72, lento: true, frase: [0, 2, 4, 7, 6, 4, 5, 4, 2, 4, 3, 1, 0, 1, 2, 0] }); mando.mostrar(false); cerrar(); $('#hud').hidden = true;
  const sig = CAPS.findIndex((c) => !guardado.estrellas[c.id]); const listo = sig < 0; $('#portada').hidden = false; document.body.dataset.estado = 'portada';
  $('#seguir').textContent = listo ? 'Ver el final' : sig === 0 ? 'Empezar' : `Continuar: ${CAPS[sig].nombre}`; $('#seguir').onclick = () => { son.abrir(); son.toque(); if (listo) epilogo(); else relato(sig); };
  $('#capitulos').innerHTML = CAPS.map((c, i) => { const n = guardado.estrellas[c.id] ?? 0; const abierto = listo || i <= sig; return `<li><button data-c="${i}"${abierto ? '' : ' disabled'}>${icono(c.id)}<b>${c.nombre}</b>${teselas(n)}</button></li>`; }).join('');
  const sinfin = !!guardado.estrellas.pastor; $('#noche').hidden = !sinfin; $('#noche').textContent = guardado.puntos.noche ? `Noche de fieras · ${cifra(guardado.puntos.noche)}` : 'Noche de fieras'; $('#noche').onclick = () => { son.abrir(); son.toque(); relato(NOCHE); }; $('#ropa').hidden = !sinfin; $('#ropa').onclick = () => { son.abrir(); son.toque(); ropero(); };
  $('#capitulos').querySelectorAll('button').forEach((b) => { b.onclick = () => { son.abrir(); son.toque(); relato(+b.dataset.c); }; });
}
function ropero() {
  $('#portada').hidden = true; const n = total(); const hex = (c) => `#${c.toString(16).padStart(6, '0')}`; const puesta = guardado.ropa ?? 'pastor';
  abrir(`<h2>Ropa de David</h2><p>Tienes ${n} de 15 teselas. Gana más repitiendo capítulos.</p><div class="ropas">${ROPA.map((x) => `<button data-r="${x.id}"${n < x.pide ? ' disabled' : ''} aria-pressed="${x.id === puesta}"><span style="background:linear-gradient(100deg,${hex(x.manto)} 42%,${hex(x.tunica)} 42%)"><i style="background:${hex(x.faja)}"></i></span><b>${x.nombre}</b>${n < x.pide ? `<small>${x.pide} teselas</small>` : ''}</button>`).join('')}</div><div class="filas"><button class="fuerte" id="volver">Listo</button></div>`);
  hoja.querySelectorAll('[data-r]').forEach((b) => { b.onclick = () => { guardado.ropa = b.dataset.r; vestir(guardado.ropa); guardar(); son.toque(); montar(portada); ropero(); }; }); $('#volver').onclick = aPortada;
}
function preparar(i) { cap = i; $('#portada').hidden = true; montar(TODOS[i]); mosaico.grado = mosaico.meta = 1; acto.paso(0.016, false); hud.limpiarTextos(); }
function relato(i) {
  estado = 'relato'; document.body.dataset.estado = 'relato'; preparar(i); $('#hud').hidden = true; mando.mostrar(false); const c = TODOS[i];
  abrir(`<p class="lugar">${c.lugar}</p><h2>${c.nombre}</h2><p>${c.relato}</p><ul>${c.ayuda.map((a) => `<li>${a}</li>`).join('')}</ul><div class="filas"><button class="fuerte" id="jugar">Jugar</button><button class="suave" id="volver">Inicio</button></div>`); $('#jugar').onclick = () => { son.abrir(); son.toque(); jugar(); }; $('#volver').onclick = aPortada;
}
function jugar() { cerrar(); estado = 'juego'; document.body.dataset.estado = 'juego'; mosaico.meta = 0; j.pausado = false; $('#hud').hidden = false; mando.mostrar(true, { palanca: !acto.sinPalanca, texto: TODOS[cap].boton }); mando.boton.mostrar(!!TODOS[cap].boton && TODOS[cap].id !== 'cueva'); hud.repetir(); }

function terminar(gano, n, detalle) {
  if (estado !== 'juego') return; estado = 'fin'; const c = TODOS[cap]; mando.mostrar(false); const mio = acto; const mios = puntos; const marca = gano && mios > (guardado.puntos[c.id] ?? 0); const antesT = total(); if (marca) guardado.puntos[c.id] = mios; lento = 0;
  if (gano) { son.logro(); guardado.estrellas[c.id] = Math.max(guardado.estrellas[c.id] ?? 0, n); guardar(); } else { son.musica(null); son.cuerda(146.8, { v: 0.3, d: 2 }); son.cuerda(155.6, { v: 0.2, d: 2 }); }
  setTimeout(() => { if (acto !== mio) return; mosaico.meta = 1; document.body.dataset.estado = 'relato'; $('#hud').hidden = true;
    if (gano) { abrir(`${teselas(n)}<h2>${detalle}</h2><p class="marca"><b>${cifra(mios)}</b> puntos${marca ? '. ¡Nuevo récord!' : `. Tu récord: ${cifra(guardado.puntos[c.id] ?? 0)}`}</p>${ROPA.filter((x) => x.pide > antesT && x.pide <= total()).map((x) => `<p class="premio">Ropa nueva: ${x.nombre}</p>`).join('')}<p>${c.victoria}</p><blockquote>${c.cita}<cite>${c.ref}, Reina-Valera 1909</cite></blockquote><div class="filas"><button class="fuerte" id="sigue">${cap === NOCHE ? 'Otra noche' : cap < CAPS.length - 1 ? `Seguir: ${CAPS[cap + 1].nombre}` : 'Ver el final'}</button>${cap === NOCHE ? '' : '<button class="suave" id="otra">Repetir</button>'}<button class="suave" id="volver">Inicio</button></div>`, 'gano'); $('#sigue').onclick = () => { son.toque(); if (cap === NOCHE) { preparar(cap); jugar(); } else if (cap < CAPS.length - 1) relato(cap + 1); else epilogo(); }; }
    else abrir(`<h2>${detalle}</h2><div class="filas"><button class="fuerte" id="otra">Reintentar</button><button class="suave" id="volver">Inicio</button></div>`);
    if ($('#otra')) $('#otra').onclick = () => { son.toque(); preparar(cap); jugar(); }; $('#volver').onclick = aPortada; }, gano ? 900 : 700);
}
function epilogo() {
  cap = null; montar(portada); $('#portada').hidden = true; $('#hud').hidden = true; mando.mostrar(false); estado = 'relato'; document.body.dataset.estado = 'relato'; mosaico.meta = 1; son.musica({ bpm: 66, lento: true, frase: [0, 2, 4, 7, 6, 4, 5, 4, 2, 4, 3, 1, 0, 1, 2, 0] }); const suma = total();
  abrir(`<h2>Un corazón que vuelve</h2><p>David no fue un rey sin culpa. Tomó a Betsabé, esposa de Urías, y mandó a Urías a morir en la batalla. Cuando el profeta Natán lo enfrentó, no se excusó: «Pequé contra Jehová». Cargó con las consecuencias, pidió un corazón limpio y siguió cantando.</p><blockquote>Jehová es mi pastor; nada me faltará. En lugares de delicados pastos me hará yacer: junto á aguas de reposo me pastoreará.<cite>Salmo 23:1-2, Reina-Valera 1909</cite></blockquote><p class="suma">${suma} de 15 teselas colocadas${suma < 15 ? '. Repite un capítulo para completar el mosaico' : ': el mosaico está completo'}.</p><div class="filas"><button class="fuerte" id="volver">Inicio</button></div>`, 'gano'); $('#volver').onclick = aPortada;
}
function pausar() {
  if (estado !== 'juego' || j.pausado || !hoja.hidden) return; j.pausado = true; acto.alPausar?.(true); mando.soltar(); son.dormir(); const a = performance.now(); document.body.dataset.estado = 'relato';
  abrir('<h2>En pausa</h2><div class="filas"><button class="fuerte" id="sigue">Seguir jugando</button><button class="suave" id="otra">Empezar de nuevo</button><button class="suave" id="volver">Inicio</button></div>'); const salir = (f) => () => { son.abrir(); acto.alPausar?.(false); j.pausado = false; cerrar(); f(a); };
  $('#sigue').onclick = salir(() => { document.body.dataset.estado = 'juego'; }); $('#otra').onclick = salir(() => { preparar(cap); jugar(); }); $('#volver').onclick = salir(aPortada);
}
$('#pausa').onclick = pausar; addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (j.pausado) $('#sigue')?.click(); else pausar(); } }); document.addEventListener('visibilitychange', () => { if (document.hidden) { pausar(); son.dormir(); } else if (!j.pausado) son.abrir(); });
const bs = $('#sonido'); const pintarSonido = () => { bs.setAttribute('aria-pressed', String(!son.mudo)); bs.classList.toggle('mudo', son.mudo); }; son.callar(!!guardado.mudo); pintarSonido(); bs.onclick = () => { son.callar(!son.mudo); guardado.mudo = son.mudo; guardar(); pintarSonido(); son.abrir(); };

// Si el teléfono va lento, baja la resolución antes de que se note.
let antes = performance.now(); let lentos = 0; let suma = 0; let cuadros = 0;
function cuadro(ahora) {
  requestAnimationFrame(cuadro); const real = (ahora - antes) / 1000; antes = ahora; let dt = Math.min(0.05, Math.max(0.001, real)); if (!acto) return;
  if (real < 0.5) { suma += real; if (++cuadros === 45) { if (suma / 45 > 1 / 38 && calidad > 0.9) { if (++lentos >= 2) { calidad = Math.max(0.85, calidad * 0.8); lentos = 0; medir(); } } else lentos = 0; suma = cuadros = 0; } }
  if (!j.pausado && hoja.hidden) { if (reloj > 0 && (reloj -= dt) <= 0) j.fallo(); if (congela > 0) { congela -= dt; dt = 0.0005; } else if (lento > 0) { lento -= dt; dt *= 0.3; } }
  mando.paso(dt); if (estado === 'portada' || cap === null) acto.paso(dt, true); else if ((estado === 'juego' && !j.pausado) || (estado === 'fin' && mosaico.grado < 1)) { if (hoja.hidden || acto.escena.userData.siempre) acto.paso(dt, true); } mando.limpiar();
  son.paso(); mosaico.paso(dt); cam.lookAt(mirada); if (sacudida > 0) { sacudida -= dt; cam.position.y += Math.sin(ahora * 0.09) * sacudida * 0.18; } cam.updateMatrixWorld(); hud.paso(dt); mosaico.pintar(acto.escena, cam);
}
medir(); aPortada(); $('#carga').remove(); requestAnimationFrame(cuadro);
