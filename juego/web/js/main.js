import { Juego, DIFICULTAD } from './escena/juego.js';
import { CARGADOR } from './escena/actor.js';
import { cargarCuerpos } from './escena/cuerpo.js';
import { cargarRostro } from './escena/rostro.js';
import { SALIDA } from './escena/mundo.js';
import { REGIONES, ESTADOS } from './nucleo/salud.js';
import { ROLES, PUNTOS, NECESARIOS, EXTRACCION, nivel, xpDeNivel } from './nucleo/mision.js';
import { MARCA } from './marca.js';

const $ = (i) => document.getElementById(i), hud = $('hud'), ver = (e, v) => { if (e.hidden === v) e.hidden = !v; };
const leer = (k, d) => { try { return { ...d, ...JSON.parse(localStorage.getItem(k) || '{}') }; } catch { return d; } }, guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };
const movil = matchMedia('(pointer: coarse)').matches;
const aj = leer('op.ajustes', { sensibilidad: 1, volumen: 0.8, violencia: 'moderada', balanceo: 1, ayuda: true, fps: false, calidad: movil ? 'media' : 'alta', dif: 'normal', rol: 'rescate' }), perfil = leer('op.perfil', { xp: 0, partidas: 0, ganadas: 0, asistencias: 0 });
let j, pausa = true, tAviso = 0, tCruz = 0, radios = [], cuerpoSel = false;
const REG = { cabeza: 'Cabeza', torso: 'Torso', brazoI: 'Brazo izquierdo', brazoD: 'Brazo derecho', manoI: 'Mano izquierda', manoD: 'Mano derecha', piernaI: 'Pierna izquierda', piernaD: 'Pierna derecha' };
const ui = {
  radio(q, t) { const p = document.createElement('p'), b = document.createElement('b'); b.textContent = q + ': '; p.append(b, t); $('radio').append(p); radios.push({ p, t: 4.5 }); if (radios.length > 2) radios.shift().p.remove(); },
  aviso(t) { $('aviso').textContent = t; $('aviso').style.opacity = 1; tAviso = 2.4; },
  acierto() { tCruz = 0.12; }, fin(r) { setTimeout(() => resumen(r), 1400); },
};

// ---------- ENTRENAMIENTO
const PASOS = [
  ['Muévete por la playa', (p) => p.andado > 6], ['Avanza agachado', (p) => p.agachado > 3], ['Derriba tres dianas', (p) => p.disparos >= 3], ['Recarga', (p) => p.hechos.recarga],
  ['Prueba una lesión y camina con ella', (p) => p.lesion && p.andado > p.desde + 8, (p) => { cuerpoSel = true; p.desde = p.andado; }],
  ['Iria cayó. Asístela', (p) => p.hechos.asistir, () => { cuerpoSel = false; const i = j.actores[1]; j.jugador.salud.usarBotiquin(3); i.salud.r.torso = 0; i.salud.caido = true; i.salud.tiempo = 60; i.intocable = true; i.accion = null; i.cuerpo.vivo = true; i.cuerpo.caer(i.mirada().multiplyScalar(-0.8), j.mundo); ui.radio('Iria', '¡Caí! Ven por mí'); }],
  ['Abre una puerta de la estación, al norte', (p) => p.hechos.puerta, () => { j.actores[1].intocable = false; }], ['Extrae el núcleo de la sala de bombas', (p) => p.hechos.nucleo],
  ['Entrenamiento completo. Sal cuando quieras', () => false],
];

function tick(ms) {
  requestAnimationFrame(tick); const dt = Math.min(0.05, (ms - (tick.u || ms)) / 1000), real = ms - (tick.u || ms); tick.u = ms; if (document.hidden) return;
  if (!pausa || j.modo === 'menu') { j.simular(dt); if (real > 0 && real < 400) j.ritmo(real); } j.dibujar(); if (j.modo !== 'menu') pintar(dt);
}
const v3 = {}; const col = (v, t) => (v >= 85 ? '#ece5d4' : v >= 50 ? '#f0b45c' : v > 0 ? '#ff5a36' : '#5b1f16');
let previo = '';
function pintar(dt) {
  const J = j.jugador, s = J.salud, c = J.cap; for (const k of REGIONES) { const e = $('silueta').querySelector(`[data-r=${k}]`), f = col(s.r[k]); if (e.dataset.f !== f) { e.dataset.f = f; e.style.fill = f; } }
  const est = ESTADOS[s.estado], b = $('estado').firstElementChild; if (b.textContent !== est) b.textContent = est; $('estado').querySelector('span').style.width = (s.caido ? (s.tiempo / 60) * 100 : (1 - s.fatiga) * 100) + '%';
  const eq = j.actores.filter((a) => a !== J && a.equipo === 'alfa').map((a) => [a.nombre, a.salud.fuera ? 'fuera' : a.salud.caido ? Math.ceil(a.salud.tiempo) + ' s' : a.reserva < 30 ? 'poca munición' : '', a.salud.estado]); const firma = JSON.stringify(eq); if (firma !== previo) { previo = firma; $('equipo').replaceChildren(...eq.map(([n, t, e]) => { const l = document.createElement('li'); l.textContent = n + (t ? ' · ' + t : ''); l.style.setProperty('--c', ['#2fb3a8', '#f0b45c', '#f0b45c', '#ff5a36', '#444'][e]); return l; })); }
  $('municion').firstElementChild.textContent = J.cargador; $('municion').lastElementChild.textContent = J.reserva; $('bCurar').querySelector('em').textContent = J.botiquines;
  const gap = 5 + 60 * ((J.apunta ? 0 : 0.12) + J.dispersion * 0.16 + 0.35 * c.temblor * (J.apunta ? 0.3 : 1)), cr = $('cruz'); [...cr.children].forEach((e, i) => (e.style.transform = `rotate(${i * 90}deg) translateY(${-gap}px)`)); cr.classList.toggle('no', J.arma.apunta > 0.6 && tCruz <= 0 || !J.activo || J.corriendo || !!J.traslada); cr.classList.toggle('si', (tCruz -= dt) > 0);
  $('dano').style.opacity = Math.min(1, (J.activo ? 0.75 * c.dolor + 0.35 * c.cabeza : 0.85)).toFixed(2); if ((tAviso -= dt) < 0) $('aviso').style.opacity = 0; for (const r of [...radios]) if ((r.t -= dt) < 0) { r.p.remove(); radios.splice(radios.indexOf(r), 1); }
  // Acción contextual
  const i = j.interaccion(), u = $('bUsar'), a = J.accion, txt = a && ['asistir', 'extraer', 'curar'].includes(a.tipo) ? { asistir: 'Asistiendo', extraer: 'Extrayendo', curar: 'Curando' }[a.tipo] : i?.texto; ver(u, !!txt && !j.resumen); if (txt && u.textContent !== txt) u.textContent = txt; u.classList.toggle('no', !!i?.bloqueado); u.style.setProperty('--p', a && a.tipo !== 'recargar' ? (a.t / a.dur) * 100 + '%' : '0%');
  const tr = $('bTrasladar'), t2 = J.traslada ? 'Soltar' : i?.tipo === 'asistir' && !a ? 'Trasladar' : ''; ver(tr, !!t2); if (t2) tr.textContent = t2;
  tareas(); marcas(); if (aj.fps) $('fps').textContent = `${Math.round(j.fpsMedio || 0)} FPS · ${Math.round(j.escala * 100)} %`; if (j.entrada.usarNuevo && i) { j.entrada.usarNuevo = false; j.usar(); }
}
function tareas() {
  const e = $('tareas'); let t = '', n = [];
  if (j.mision) { const m = j.mision, a = m.asegurados('alfa'); t = a < NECESARIOS ? `Asegura ${NECESARIOS - a === 2 ? 'dos núcleos' : 'un núcleo más'}` : m.salida > 0 ? `Zarpa en ${Math.max(0, Math.ceil(EXTRACCION - m.salida))}` : 'Lleva al equipo a la lancha'; n = m.nucleos.map((q) => [q.id, q.dueno || '']); }
  else if (j.practica) { const p = j.practica; if (PASOS[p.i][1](p)) { p.i++; PASOS[p.i][2]?.(p); j.audio.suena('radio'); } t = PASOS[p.i][0]; }
  const f = t + n.join(); if (e.dataset.f === f) return pintarSel(); e.dataset.f = f; const b = document.createElement('b'), w = document.createElement('div'); b.textContent = t; w.className = 'n'; w.append(...n.map(([id, d]) => { const s = document.createElement('span'); s.textContent = id; s.className = d; return s; })); e.replaceChildren(b, w); pintarSel();
}
function pintarSel() {
  let c = document.querySelector('#hud .cuerpoSel'); if (!cuerpoSel || !j.practica) return c?.remove(); if (c) return; c = document.createElement('div'); c.className = 'cuerpoSel'; c.style.cssText = 'position:absolute;left:50%;top:34%;transform:translateX(-50%);width:min(92vw,430px);justify-content:center;pointer-events:auto';
  for (const [k, n] of Object.entries({ piernaI: 'Pierna izq.', piernaD: 'Pierna der.', brazoI: 'Brazo izq.', manoD: 'Mano der.', torso: 'Torso', cabeza: 'Cabeza', cero: 'Sanar' })) { const b = document.createElement('button'); b.textContent = n; b.onclick = () => { const s = j.jugador.salud; for (const r of REGIONES) s.r[r] = s.techo[r] = 100; if (k !== 'cero') { s.recibir(k, k === 'cabeza' ? 32 : 58); j.practica.lesion = true; j.practica.desde = j.practica.andado; } document.activeElement?.blur(); }; c.append(b); } hud.append(c);
}
// Marcadores proyectados: núcleos, lancha, compañeros caídos, rivales marcados
const fichas = [];
function marcas() {
  const L = [], V = j.jugador.pos.constructor, J = j.jugador; const pon = (x, y, z, t, k) => L.push([x, y, z, t, k]); const dist = (p) => Math.round(Math.hypot(p.x - J.pos.x, p.z - J.pos.z)) + ' m'; if (j.mision) { if (j.mision.asegurados('alfa') < NECESARIOS) for (const n of j.mision.nucleos) if (!n.dueno) pon(n.x, n.y + 0.9, n.z, `${n.id} · ${dist(n)}`, n.avance.rival > 0 ? 'rojo' : 'claro'); if (j.zona.visible) pon(SALIDA.x, 3, SALIDA.z, `Lancha · ${dist(SALIDA)}`, 'claro'); } else if (j.nucleoP && !j.nucleoP.dueno && j.practica?.i >= 6) pon(j.nucleoP.x, 2.8, j.nucleoP.z, `Núcleo · ${dist(j.nucleoP)}`, 'claro');
  for (const a of j.actores) { if (a.equipo === 'alfa' && a !== J && !a.salud.fuera) { if (a.salud.caido) pon(a.pos.x, a.pos.y + 0.9, a.pos.z, `${a.nombre} · ${Math.ceil(a.salud.tiempo)} s`, 'rojo'); else if (a.pos.distanceTo(J.pos) > 3) pon(a.cuerpo.J.cima.x, a.cuerpo.J.cima.y + 0.25, a.cuerpo.J.cima.z, a.nombre, ''); } if (a.equipo === 'rival' && a.marcado > 0 && a.activo) pon(a.cuerpo.J.cima.x, a.cuerpo.J.cima.y + 0.2, a.cuerpo.J.cima.z, 'Rival', 'rojo'); } if (j.marcaP) pon(j.marcaP.p.x, j.marcaP.p.y + 0.3, j.marcaP.p.z, 'Ahí', '');
  while (fichas.length < L.length) { const s = document.createElement('span'); $('marcas').append(s); fichas.push(s); } const p = v3.p || (v3.p = new V()); const puestas = []; fichas.forEach((s, i) => { const m = L[i]; ver(s, !!m); if (!m) return; p.set(m[0], m[1], m[2]).project(j.cam); let x = p.x, y = p.y; if (p.z > 1) { x = -x * 3; y = -0.4; } const as = Math.max(Math.abs(x) / 0.86, 1); x /= as; y = Math.max(-0.55, Math.min(0.62, y)); const paso = 48 / j.h; for (let v = 0; v < 3; v++) for (const o of puestas) if (Math.abs(o[0] - x) * j.w < 150 && Math.abs(o[1] - y) < paso) y = o[1] - paso; puestas.push([x, y]); if (s.textContent !== m[3]) s.textContent = m[3]; if (s.className !== m[4]) s.className = m[4]; s.style.transform = `translate(${((x + 1) / 2) * j.w}px,${((1 - y) / 2) * j.h}px) translate(-50%,-50%)`; });
}

// ---------- PANTALLAS
const el = (h) => { const d = document.createElement('div'); d.innerHTML = h; return d; };
function hoja(h, acc) { const s = $('hoja'); s.replaceChildren(el(h)); s.hidden = false; s.scrollTop = 0; s.querySelectorAll('[data-a]').forEach((b) => (b.onclick = () => acc[b.dataset.a](b))); return s; }
function menu() { pausa = true; soltarRaton(); $('hoja').hidden = true; ver(hud, false); ver($('botones'), false); cuerpoSel = false; j.presentacion(); $('menu').hidden = false; const n = nivel(perfil.xp); $('perfil').textContent = perfil.partidas ? `Nivel ${n} · ${xpDeNivel(n + 1) - perfil.xp} puntos para el ${n + 1} · ${perfil.asistencias} asistencias` : ''; }
function preparar() {
  const h = hoja(`<h2>Elige tu función</h2><p>Dos núcleos y todos a la lancha. Irás con Iria (rescate) y Taro (apoyo).</p><div class="roles">${Object.entries(ROLES).map(([k, r]) => `<button data-a="rol" data-k="${k}" class="${aj.rol === k ? 'on' : ''}"><b>${r.nombre}</b><span>${r.ventaja}</span><span>${r.limite}</span></button>`).join('')}</div>
  <h3>Dificultad</h3><div class="roles" id="difs">${Object.keys(DIFICULTAD).map((k) => `<button data-a="dif" data-k="${k}" class="${aj.dif === k ? 'on' : ''}"><b>${k[0].toUpperCase() + k.slice(1)}</b></button>`).join('')}</div><div class="fila"><button class="fuerte" data-a="ir">Desplegar</button><button data-a="volver">Volver</button></div>`,
  { rol: (b) => { aj.rol = b.dataset.k; marca(b); }, dif: (b) => { aj.dif = b.dataset.k; marca(b); }, ir: () => { guardar('op.ajustes', aj); jugar('operacion'); }, volver: menu }); const marca = (b) => { b.parentElement.querySelectorAll('.on').forEach((q) => q.classList.remove('on')); b.classList.add('on'); }; return h;
}
function ajustes(volver) {
  hoja(`<h2>Ajustes</h2><label>Sensibilidad<input id="aS" type="range" min=".3" max="2.5" step=".1"></label><label>Volumen<input id="aV" type="range" min="0" max="1" step=".05"></label><label>Efectos de daño<select id="aX"><option value="completa">Completos</option><option value="moderada">Moderados</option><option value="ninguna">Desactivados</option></select></label><label>Movimiento de cámara<input id="aB" type="range" min="0" max="1" step=".1"></label><label>Ayuda de puntería táctil<input id="aA" type="checkbox"></label><label>Mostrar FPS<input id="aF" type="checkbox"></label><label>Calidad (al reabrir)<select id="aC"><option value="media">Media</option><option value="alta">Alta</option></select></label>
  <h3>Teclado</h3><p>WASD mover, Mayús correr, C agacharse, clic disparar, clic derecho apuntar, R recargar, E usar, T trasladar, H botiquín, F linterna, 1 a 4 señales, Esc pausa.</p><h3>Créditos</h3><p>Rostros derivados de recursos CC0 de MakeHuman. Marcha derivada del modelo gait2392 de OpenSim (Delp, Loan, Hoy, Zajac, Topp, Rosen, Thelen, Anderson, Seth), CC BY 3.0, modificada. Dibujo con three.js, licencia MIT.</p><div class="fila"><button class="fuerte" data-a="ok">Listo</button></div>`, { ok: () => { guardar('op.ajustes', aj); volver(); } });
  const l = (id, k, chk) => { const e = $(id); chk ? (e.checked = aj[k]) : (e.value = aj[k]); e.oninput = () => { aj[k] = chk ? e.checked : e.type === 'range' ? +e.value : e.value; aplicar(); }; }; l('aS', 'sensibilidad'); l('aV', 'volumen'); l('aX', 'violencia'); l('aB', 'balanceo'); l('aA', 'ayuda', 1); l('aF', 'fps', 1); l('aC', 'calidad');
}
function aplicar() { Object.assign(j.ajustes, { sensibilidad: aj.sensibilidad, violencia: aj.violencia, balanceo: aj.balanceo, ayuda: aj.ayuda }); j.audio.vol = aj.volumen; if (j.audio.ok) j.audio.sal.gain.value = aj.volumen; ver($('fps'), aj.fps); }
function jugar(modo) { j.audio.iniciar(); j.empezar(modo, aj.rol, aj.dif); radios.forEach((r) => r.p.remove()); radios = []; $('menu').hidden = $('hoja').hidden = true; ver(hud, true); ver($('botones'), true); $('bApuntar').classList.remove('on'); $('bAgachar').classList.remove('on'); $('bLuz').classList.remove('on'); j.luzMano = false; pausa = false; tomarRaton(); if (modo === 'operacion') setTimeout(() => !pausa && ui.radio('Control', 'Tres núcleos en la zona. Aseguren dos y salgan juntos'), 900); }
function pausar() { if (pausa || j.resumen) return; pausa = true; soltarRaton(); const m = j.medicion(); hoja(`<h2>En pausa</h2>${m ? `<p>${m.media.toFixed(0)} FPS de media, ${m.bajo.toFixed(0)} en el peor 1 %. Resolución al ${Math.round(m.escala * 100)} %.</p>` : ''}<div class="fila"><button class="fuerte" data-a="s">Seguir</button><button data-a="a">Ajustes</button><button data-a="m">Salir al menú</button></div>`, { s: seguir, a: () => ajustes(() => { pausa = false; pausar(); }), m: menu }); }
function seguir() { $('hoja').hidden = true; pausa = false; tomarRaton(); }
const NOM = { nucleo: 'Núcleos asegurados', asistencia: 'Asistencias', traslado: 'Traslados', extraido: 'Compañeros a salvo', compartir: 'Munición compartida', marca: 'Señales útiles', eliminacion: 'Rivales eliminados', juegoLimpio: 'Terminar la partida' };
function resumen(r) {
  if (j.modo !== 'operacion' || j.resumen !== r) return; pausa = true; soltarRaton(); const P = { ...r.puntos, juegoLimpio: PUNTOS.juegoLimpio }, tot = Object.values(P).reduce((a, b) => a + b, 0), antes = nivel(perfil.xp); perfil.xp += tot; perfil.partidas++; perfil.ganadas += r.ganada ? 1 : 0; perfil.asistencias += r.conteo.asistencia || 0; guardar('op.perfil', perfil); const n = nivel(perfil.xp), m = j.medicion();
  hoja(`<h2>${r.ganada ? 'Operación cumplida' : 'Operación fallida'}</h2><p>${r.motivo}.</p><dl>${Object.entries(P).map(([k, v]) => `<dt>${NOM[k]}${r.conteo[k] ? ' × ' + r.conteo[k] : ''}</dt><dd>${v}</dd>`).join('')}<dt class="total">Total</dt><dd class="total">${tot}</dd></dl><p>Nivel ${n}${n > antes ? ', recién alcanzado' : ''}.${m ? ` Fluidez: ${m.media.toFixed(0)} FPS de media, ${m.bajo.toFixed(0)} en el peor 1 %.` : ''}</p><div class="fila"><button class="fuerte" data-a="o">Otra vez</button><button data-a="m">Menú</button></div>`, { o: () => jugar('operacion'), m: menu });
}

// ---------- CONTROLES
const mando = { mov: null, mira: new Map() }; const pulsar = (id, f, soltar) => { const b = $(id); b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.classList.contains('t') || 0; f(e, b); }); if (soltar) for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, soltar); };
function controles() {
  const E = j.entrada, T = $('tacto'), pal = $('palanca'), bola = pal.firstElementChild; const R = 58; const mira = (e) => { const m = mando.mira.get(e.pointerId); if (!m) return; const k = 0.0052 * (400 / Math.max(320, Math.min(j.w, j.h))); E.lx += (e.clientX - m.x) * k; E.ly += (e.clientY - m.y) * k; m.x = e.clientX; m.y = e.clientY; };
  T.addEventListener('pointerdown', (e) => { if (pausa) return; if (e.pointerType === 'mouse') { if (!document.pointerLockElement) tomarRaton(); mando.mira.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (e.button === 0) E.disparar = true; if (e.button === 2) j.jugador.apunta = true; return; } T.setPointerCapture(e.pointerId); E.tactil = true; document.body.classList.remove('raton'); if (e.clientX < j.w * 0.42 && !mando.mov) { mando.mov = { id: e.pointerId, x: e.clientX, y: e.clientY }; pal.style.cssText = `left:${e.clientX - 62}px;top:${e.clientY - 62}px;bottom:auto`; } else mando.mira.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
  T.addEventListener('pointermove', (e) => { const m = mando.mov; if (m?.id === e.pointerId) { let x = e.clientX - m.x, y = e.clientY - m.y; const l = Math.hypot(x, y); E.correr = l > R * 1.35 && y < 0; if (l > R) { x *= R / l; y *= R / l; } bola.style.transform = `translate(${x}px,${y}px)`; E.mx = Math.abs(x) < 6 ? 0 : x / R; E.my = Math.abs(y) < 6 ? 0 : -y / R; } else if (!document.pointerLockElement) { if (e.pointerType !== 'mouse' || e.buttons) mira(e); } });
  const fin = (e) => { if (mando.mov?.id === e.pointerId) { mando.mov = null; E.mx = E.my = 0; E.correr = false; bola.style.transform = ''; pal.style.cssText = ''; } mando.mira.delete(e.pointerId); if (e.pointerType === 'mouse') { if (e.button === 0) E.disparar = false; if (e.button === 2) j.jugador.apunta = false; } }; T.addEventListener('pointerup', fin); T.addEventListener('pointercancel', fin); addEventListener('contextmenu', (e) => e.preventDefault());
  // El botón de disparo también gira la mirada, para apuntar mientras se dispara
  const d = $('bDisparo'); pulsar('bDisparo', (e) => { d.setPointerCapture(e.pointerId); E.tactil = true; E.disparar = true; mando.mira.set(e.pointerId, { x: e.clientX, y: e.clientY }); }, (e) => { E.disparar = false; mando.mira.delete(e.pointerId); }); d.addEventListener('pointermove', mira);
  const J = () => j.jugador; const agachar = () => { J().agachado = !J().agachado; $('bAgachar').classList.toggle('on', J().agachado); }, luz = () => { j.luzMano = !j.luzMano; $('bLuz').classList.toggle('on', j.luzMano); }, curar = () => { if (!J().curarse()) ui.aviso(J().botiquines ? 'No hace falta el botiquín' : 'Sin botiquines'); };
  pulsar('bApuntar', (e, b) => { J().apunta = !J().apunta; b.classList.toggle('on', J().apunta); }); pulsar('bRecarga', () => J().recargar()); pulsar('bAgachar', agachar); pulsar('bCurar', curar); pulsar('bLuz', luz); pulsar('bUsar', (e) => { $('bUsar').setPointerCapture(e.pointerId); E.usar = true; j.usar(); }, () => (E.usar = false)); pulsar('bTrasladar', () => j.trasladar()); pulsar('bSenal', () => ($('senales').hidden = !$('senales').hidden)); document.querySelectorAll('[data-s]').forEach((b) => b.addEventListener('pointerdown', () => { j.senal(b.dataset.s); $('senales').hidden = true; })); $('bPausa').onclick = pausar;
  const K = new Set(), mov = () => { E.my = (K.has('KeyW') || K.has('ArrowUp')) - (K.has('KeyS') || K.has('ArrowDown')); E.mx = (K.has('KeyD') || K.has('ArrowRight')) - (K.has('KeyA') || K.has('ArrowLeft')); const l = Math.hypot(E.mx, E.my); if (l > 1) { E.mx /= l; E.my /= l; } E.correr = K.has('ShiftLeft') || K.has('ShiftRight'); };
  addEventListener('keydown', (e) => { if (e.repeat || pausa) return; K.add(e.code); mov(); const f = { KeyR: () => J().recargar(), KeyC: agachar, KeyE: () => { E.usar = true; j.usar(); }, KeyT: () => j.trasladar(), KeyH: curar, KeyF: luz, Digit1: () => j.senal('avanzar'), Digit2: () => j.senal('seguir'), Digit3: () => j.senal('esperar'), Digit4: () => j.senal('ayuda'), Escape: pausar }[e.code]; if (f) { e.preventDefault(); f(); } }); addEventListener('keyup', (e) => { K.delete(e.code); mov(); if (e.code === 'KeyE') E.usar = false; }); addEventListener('blur', () => { K.clear(); mov(); E.disparar = E.usar = false; });
  document.addEventListener('mousemove', (e) => { if (!document.pointerLockElement || pausa) return; E.lx += e.movementX * 0.0022; E.ly += e.movementY * 0.0022; }); document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && !pausa && tomarRaton.tenia) pausar(); tomarRaton.tenia = !!document.pointerLockElement; }); document.addEventListener('visibilitychange', () => document.hidden && pausar());
}
function tomarRaton() { if (movil) return; document.body.classList.add('raton'); try { $('tacto').requestPointerLock?.()?.catch?.(() => {}); } catch { /* el marco puede negarlo; se mira arrastrando */ } }
function soltarRaton() { tomarRaton.tenia = false; document.exitPointerLock?.(); }

const M = $('marca'); MARCA.logo ? (M.innerHTML = MARCA.logo) : (M.textContent = MARCA.nombre); M.setAttribute('aria-label', MARCA.nombre); $('lema').textContent = MARCA.lema;
const barra = $('carga').querySelector('span'); barra.style.width = '30%';
setTimeout(async () => {
  try {
    await Promise.all([cargarRostro(), cargarCuerpos()]);
    j = new Juego($('lienzo'), ui, { calidad: aj.calidad }); aplicar(); const t = () => { const w = innerWidth, h = innerHeight; j.tamano(w, h); }; t(); addEventListener('resize', t); controles(); barra.style.width = '80%'; j.r.compile(j.escena, j.cam); $('carga').hidden = true; menu(); $('mOperacion').onclick = preparar; $('mEntreno').onclick = () => jugar('entrenamiento'); $('mAjustes').onclick = () => ajustes(menu); requestAnimationFrame(tick);
    window.__juego = { j, jugar, parar: (v) => { pausa = v; }, PASOS, pintar };
  } catch (e) { console.error(e); $('carga').firstElementChild.textContent = 'Este navegador no pudo iniciar los gráficos 3D.'; }
}, 60);
