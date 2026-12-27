// Ciclo del juego: portada, campaña de 50 misiones y desafíos.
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
import { MISIONES } from './campana/catalogo.js';
import { GUIONES } from './campana/guiones.js';
import { crearProgreso } from './campana/progreso.js';
import { crearMision } from './campana/motor.js';
import { crearMenu } from './campana/menu.js';
import { AYUDA } from './campana/ayuda.js';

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

const prog = crearProgreso(); let mision = null;
let puntos = 0; let racha = 0; let reloj = 0; let congela = 0; let lento = 0; const multi = () => Math.min(5, 1 + Math.floor(racha / 3)); const vibrar = (n) => { if (prog.ajustes.vibra) try { navigator.vibrate?.(n); } catch { /* sin vibración */ } };
const j = { son, hud, mando: mando.palanca, boton: mando.boton, capa: $('#capa'), pausado: false,
  seguir(x, y, z, o, dt, k = 5) { const f = primera ? 1 : 1 - Math.exp(-dt * k); const q = innerWidth < innerHeight ? 1.12 : 1; V.set(x + o[0], y + o[1] * q, z + o[2] * q); cam.position.lerp(V, f); V.set(x, y, z); mirada.lerp(V, f); primera = false; },
  fijar(p, m) { cam.position.set(...p); mirada.set(...m); }, sacudir(v) { sacudida = v; },
  /** Suma puntos con el multiplicador de la racha y los muestra donde ocurrieron. `dura` son los segundos para mantenerla. */
  puntos(n, p, texto, dura = 6) { racha++; reloj = dura; const m = multi(); puntos += n * m; hud.marcador(cifra(puntos), m); if (p) { const s = j.proyectar(p); hud.flota(`${texto ? `${texto} ` : ''}+${n * m}`, s.x, s.y, m > 2); } if (racha % 3 === 0 && racha <= 12) son.cuerda(587 * 2 ** (racha / 12), { v: 0.16, d: 0.6 }); },
  fallo() { racha = 0; hud.marcador(cifra(puntos), 1); }, impacto(s = 0.07, k = 0.25) { congela = s; sacudida = k; vibrar(25); }, lento(s) { lento = s; }, get total() { return puntos; },
  proyectar(p) { V.copy(p).project(cam); return { x: (V.x + 1) / 2 * innerWidth, y: (1 - V.y) / 2 * innerHeight }; },
  elegir(pregunta, opciones) { mando.soltar(); abrir(`<h2>${pregunta}</h2><div class="filas">${opciones.map(([t], i) => `<button class="${i ? 'suave' : 'fuerte'}" data-i="${i}">${t}</button>`).join('')}</div>`); $('#hoja').querySelectorAll('[data-i]').forEach((b) => { b.onclick = () => { son.toque(); cerrar(); opciones[b.dataset.i][1](); }; }); },
  libre: true, controles(v) { j.libre = v; mando.ver(v); }, transicion() { mosaico.grado = 1; mosaico.meta = estado === 'juego' ? 0 : 1; }, corte() { primera = true; },
  /** Música suave según la hora del paso; calla cuando hay que oír. */
  ambiente(luz, suena) { if (son.pista === `${luz}${suena}`) return; son.pista = `${luz}${suena}`; if (!suena || !luz) { son.musica(null); return; } const o = { alba: [84, 146.8], dia: [92, 146.8], ocaso: [72, 130.8], noche: [62, 110], sala: [70, 138.6], cueva: [56, 98] }[luz] ?? [80, 146.8]; son.musica({ bpm: o[0], base: o[1], lento: true, frase: [0, 2, 4, 3, 1, 2, 0, 4, 5, 4, 2, 3, 1, 0, 2, 1] }); },
  ganar(estrellas, detalle) { terminar(true, Math.max(1, estrellas), detalle); }, perder(motivo) { terminar(false, 0, motivo); },
};
window.juego = { j, get acto() { return acto; }, get estado() { return estado; }, empezar: (i) => { preparar(i); jugar(); }, mision: (n, paso) => { prepararMision(n, paso); jugar(); }, prog, CAPS };

function medir() { const w = innerWidth; const h = innerHeight; render.setPixelRatio(calidad); render.setSize(w, h, false); cam.aspect = w / h; const base = Math.tan(24 * Math.PI / 180); cam.fov = 2 * Math.atan(cam.aspect < 1 ? Math.min(0.66, base / Math.sqrt(cam.aspect)) : base) * 180 / Math.PI; cam.updateProjectionMatrix(); mosaico.medir(w, h); }
addEventListener('resize', medir);

const hoja = $('#hoja'); function abrir(html, clase = '') { hoja.className = clase; hoja.innerHTML = html; hoja.hidden = false; (hoja.querySelector('.fuerte') ?? hoja).focus({ preventScroll: true }); } function cerrar() { hoja.hidden = true; hoja.innerHTML = ''; document.activeElement?.blur?.(); }
function limpiar() { mision = null; delete document.body.dataset.mision; son.pista = ''; if (!acto) return; acto.quitar?.(); acto.escena.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); o.shadow?.map?.dispose(); }); acto = null; j.capa.replaceChildren(); hud.limpiar(); }
function montar(def) { limpiar(); puntos = racha = congela = lento = 0; hud.marcador('0', 1); primera = true; j.visto = j.avisoJav = 0; acto = def.crear(j); }

function aPortada() {
  cap = null; estado = 'portada'; montar(portada); mosaico.meta = 1; son.musica({ bpm: 72, lento: true, frase: [0, 2, 4, 7, 6, 4, 5, 4, 2, 4, 3, 1, 0, 1, 2, 0] }); mando.mostrar(false); cerrar(); $('#hud').hidden = true;
  $('#portada').hidden = false; document.body.dataset.estado = 'portada'; const m = MISIONES[prog.actual - 1]; const toca = (q, f) => { $(q).onclick = () => { son.abrir(); son.toque(); $('#portada').hidden = true; f(); }; };
  $('#seguir').textContent = prog.terminada ? 'Ver el final' : prog.hechas || prog.paso ? 'Continuar' : 'Empezar'; $('#avance').innerHTML = `<p>${prog.terminada ? '50 de 50 misiones' : `Misión ${m.id} de 50: ${m.titulo}`}</p>${menu.avance()}`;
  toca('#seguir', () => (prog.terminada ? menu.final() : menu.entrada(prog.actual))); toca('#misiones', () => menu.misiones()); toca('#pasajes', () => menu.pasajes()); toca('#ajustes', () => menu.ajustes()); toca('#desafios', desafios);
}
/** Los capítulos de habilidad de la primera versión, con sus teselas y récords. */
function desafios() {
  if (acto && mision) montar(portada); estado = 'portada'; cap = null; $('#portada').hidden = true; const sig = CAPS.findIndex((c) => !guardado.estrellas[c.id]); const listo = sig < 0; const sinfin = !!guardado.estrellas.pastor;
  abrir(`<h2>Desafíos</h2><p>Pruebas de habilidad con puntos y tiempo. Son recreaciones: el relato está en las misiones.</p><ol id="capitulos">${CAPS.map((c, i) => `<li><button data-c="${i}"${listo || i <= sig ? '' : ' disabled'}>${icono(c.id)}<b>${c.nombre}</b>${teselas(guardado.estrellas[c.id] ?? 0)}</button></li>`).join('')}</ol><div class="filas">${sinfin ? `<button class="suave" id="noche">Noche de fieras${guardado.puntos.noche ? `: ${cifra(guardado.puntos.noche)}` : ''}</button><button class="suave" id="ropa">Ropa</button>` : ''}<button class="fuerte" id="volver">Inicio</button></div>`, 'lista');
  const toca = (q, f) => hoja.querySelectorAll(q).forEach((b) => { b.onclick = () => { son.abrir(); son.toque(); f(b); }; }); toca('[data-c]', (b) => relato(+b.dataset.c)); toca('#noche', () => relato(NOCHE)); toca('#ropa', ropero); toca('#volver', aPortada);
}
function ropero() {
  $('#portada').hidden = true; const n = total(); const hex = (c) => `#${c.toString(16).padStart(6, '0')}`; const puesta = guardado.ropa ?? 'pastor';
  abrir(`<h2>Ropa de David</h2><p>Tienes ${n} de 15 teselas. Gana más repitiendo capítulos.</p><div class="ropas">${ROPA.map((x) => `<button data-r="${x.id}"${n < x.pide ? ' disabled' : ''} aria-pressed="${x.id === puesta}"><span style="background:linear-gradient(100deg,${hex(x.manto)} 42%,${hex(x.tunica)} 42%)"><i style="background:${hex(x.faja)}"></i></span><b>${x.nombre}</b>${n < x.pide ? `<small>${x.pide} teselas</small>` : ''}</button>`).join('')}</div><div class="filas"><button class="fuerte" id="volver">Listo</button></div>`);
  hoja.querySelectorAll('[data-r]').forEach((b) => { b.onclick = () => { guardado.ropa = b.dataset.r; vestir(guardado.ropa); guardar(); son.toque(); montar(portada); ropero(); }; }); $('#volver').onclick = desafios;
}
function prepararMision(n, paso) {
  $('#portada').hidden = true; $('#hud').hidden = true; mando.mostrar(false); limpiar(); cap = 'mision'; estado = 'relato'; document.body.dataset.estado = 'relato'; puntos = racha = congela = lento = 0; mision = n; document.body.dataset.mision = n; const mia = {}; const guion = GUIONES[n];
  const desde = Math.min(guion.length - 1, paso ?? (prog.hecha(n) ? 0 : prog.paso)); acto = crearMision(j, MISIONES[n - 1], guion, { desde, ajustes: prog.ajustes, alPaso: (i) => { if (paso === 0 && i === 0 && !mia.ya) { mia.ya = 1; return; } prog.punto(n, i); }, alFin: () => { const nueva = prog.completa(n); estado = 'fin'; mia.fin = acto; if (!MISIONES[n - 1].sobria) son.logro(); setTimeout(() => { if (acto !== mia.fin) return; mosaico.meta = 1; document.body.dataset.estado = 'relato'; $('#hud').hidden = true; mando.mostrar(false); menu.cierre(n, nueva); }, 700); } });
  mosaico.grado = mosaico.meta = 1; acto.paso(0.001);
}
const menu = crearMenu({ prog, $, son, desafios, vibra: vibrar, abrir: (...a) => abrir(...a), inicio: () => aPortada(), jugar: { preparar: prepararMision, empezar: () => jugar(), fondo: () => { limpiar(); cap = null; estado = 'portada'; montar(portada); mosaico.meta = 1; } } });
function preparar(i) { cap = i; $('#portada').hidden = true; montar(TODOS[i]); mosaico.grado = mosaico.meta = 1; acto.paso(0.016, false); hud.limpiarTextos(); }
function relato(i) {
  estado = 'relato'; document.body.dataset.estado = 'relato'; preparar(i); $('#hud').hidden = true; mando.mostrar(false); const c = TODOS[i];
  abrir(`<p class="lugar">${c.lugar}</p><h2>${c.nombre}</h2><p>${c.relato}</p><ul>${c.ayuda.map((a) => `<li>${a}</li>`).join('')}</ul><div class="filas"><button class="fuerte" id="jugar">Jugar</button><button class="suave" id="volver">Inicio</button></div>`); $('#jugar').onclick = () => { son.abrir(); son.toque(); jugar(); }; $('#volver').onclick = aPortada;
}
function jugar() { if (mision) { cerrar(); estado = 'juego'; document.body.dataset.estado = 'juego'; mosaico.meta = 0; j.pausado = false; $('#hud').hidden = false; const libre = j.libre; const v = !$('#accion').hidden; const tx = $('#accion span').textContent; mando.mostrar(true, { palanca: libre, texto: tx }); mando.boton.mostrar(libre && v); hud.repetir(); $('#panel button')?.focus({ preventScroll: true }); return; } cerrar(); estado = 'juego'; document.body.dataset.estado = 'juego'; mosaico.meta = 0; j.pausado = false; $('#hud').hidden = false; mando.mostrar(true, { palanca: !acto.sinPalanca, texto: TODOS[cap].boton }); mando.boton.mostrar(!!TODOS[cap].boton && TODOS[cap].id !== 'cueva'); hud.repetir(); }

function terminar(gano, n, detalle) {
  if (estado !== 'juego') return; estado = 'fin'; const c = TODOS[cap]; mando.mostrar(false); const mio = acto; const mios = puntos; const marca = gano && mios > (guardado.puntos[c.id] ?? 0); const antesT = total(); if (marca) guardado.puntos[c.id] = mios; lento = 0;
  if (gano) { son.logro(); guardado.estrellas[c.id] = Math.max(guardado.estrellas[c.id] ?? 0, n); guardar(); } else { son.musica(null); son.cuerda(146.8, { v: 0.3, d: 2 }); son.cuerda(155.6, { v: 0.2, d: 2 }); }
  setTimeout(() => { if (acto !== mio) return; mosaico.meta = 1; document.body.dataset.estado = 'relato'; $('#hud').hidden = true;
    if (gano) { abrir(`${teselas(n)}<h2>${detalle}</h2><p class="marca"><b>${cifra(mios)}</b> puntos${marca ? '. ¡Nuevo récord!' : `. Tu récord: ${cifra(guardado.puntos[c.id] ?? 0)}`}</p>${ROPA.filter((x) => x.pide > antesT && x.pide <= total()).map((x) => `<p class="premio">Ropa nueva: ${x.nombre}</p>`).join('')}<p>${c.victoria}</p><p class="lugar">Pasaje: ${c.ref}</p><div class="filas"><button class="fuerte" id="sigue">${cap === NOCHE ? 'Otra noche' : cap < CAPS.length - 1 ? `Seguir: ${CAPS[cap + 1].nombre}` : 'Ver el final'}</button>${cap === NOCHE ? '' : '<button class="suave" id="otra">Repetir</button>'}<button class="suave" id="volver">Inicio</button></div>`, 'gano'); $('#sigue').onclick = () => { son.toque(); if (cap === NOCHE) { preparar(cap); jugar(); } else if (cap < CAPS.length - 1) relato(cap + 1); else epilogo(); }; }
    else abrir(`<h2>${detalle}</h2><div class="filas"><button class="fuerte" id="otra">Reintentar</button><button class="suave" id="volver">Inicio</button></div>`);
    if ($('#otra')) $('#otra').onclick = () => { son.toque(); preparar(cap); jugar(); }; $('#volver').onclick = desafios; }, gano ? 900 : 700);
}
function epilogo() {
  cap = null; montar(portada); $('#portada').hidden = true; $('#hud').hidden = true; mando.mostrar(false); estado = 'relato'; document.body.dataset.estado = 'relato'; mosaico.meta = 1; son.musica({ bpm: 66, lento: true, frase: [0, 2, 4, 7, 6, 4, 5, 4, 2, 4, 3, 1, 0, 1, 2, 0] }); const suma = total();
  abrir(`<h2>Un corazón que vuelve</h2><p>David no fue un rey sin culpa. Tomó a Betsabé, esposa de Urías, y mandó a Urías a morir en la batalla. Cuando el profeta Natán lo enfrentó, no se excusó: reconoció su pecado contra Jehová y cargó con las consecuencias.</p><p class="lugar">Pasaje: 2 Samuel 12:13</p><p class="suma">${suma} de 15 teselas colocadas${suma < 15 ? '. Repite un desafío para completar el mosaico' : ': el mosaico está completo'}.</p><div class="filas"><button class="fuerte" id="volver">Inicio</button></div>`, 'gano'); $('#volver').onclick = desafios;
}
function pausar() {
  if (estado !== 'juego' || j.pausado || !hoja.hidden) return; j.pausado = true; mando.soltar(); acto.alPausar?.(true); son.dormir(); menuPausa(performance.now());
}
function menuPausa(a) {
  document.body.dataset.estado = 'relato';
  const ay = mision && AYUDA[acto.prueba.guion[acto.prueba.i]?.t]; abrir(`<h2>En pausa</h2>${ay ? `<p>${ay}</p>` : ''}<div class="filas"><button class="fuerte" id="sigue">Seguir jugando</button><button class="suave" id="otra">${mision ? 'Repetir esta escena' : 'Empezar de nuevo'}</button>${mision ? '<button class="suave" id="opciones">Ajustes</button>' : ''}<button class="suave" id="volver">Inicio</button></div>`); const salir = (f) => () => { son.abrir(); acto.alPausar?.(false); j.pausado = false; cerrar(); f(a); };
  $('#sigue').onclick = salir(() => { document.body.dataset.estado = 'juego'; $('#panel button')?.focus({ preventScroll: true }); }); $('#otra').onclick = salir(() => { if (mision) { const n = mision; const p = acto.prueba.i; prepararMision(n, p); } else preparar(cap); jugar(); }); if ($('#opciones')) $('#opciones').onclick = () => menu.ajustes(() => menuPausa(a)); $('#volver').onclick = salir(aPortada);
}
$('#pausa').onclick = pausar; addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (j.pausado) ($('#sigue') ?? $('#volver'))?.click(); else pausar(); } }); document.addEventListener('visibilitychange', () => { if (document.hidden) { pausar(); son.dormir(); } else if (!j.pausado) son.abrir(); });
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
if (matchMedia('(prefers-reduced-motion:reduce)').matches && !localStorage.getItem('david-campana-v1')) prog.ajustes.quieta = true;
medir(); aPortada(); $('#carga').remove(); requestAnimationFrame(cuadro);
