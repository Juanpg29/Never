import { PARES, MARCOS, serie, simular, unir, validar, veredicto, lectura, enPalabras } from './motor.js';
import { sistema, leer } from './ia.js';
import { aPine, enlace } from './pine.js';
import { EXPERTOS, REGIMENES, OPERA, aprender } from './cerebro.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const num = (x, d = 1) => (x == null ? '—' : x.toLocaleString('es-PR', { minimumFractionDigits: d, maximumFractionDigits: d }));
const signo = (x, d = 1) => (x > 0 ? '+' : '') + num(x, d);
const fecha = (t) => new Date(t * 1000).toLocaleString('es-PR', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const DEMO = 'claude' in window; // vista previa dentro de Claude: sin precios en vivo

const PLANTILLAS = [
  { nombre: 'Cruce de medias', compra: [{ a: 'ema9', op: 'cruza_arriba', b: 'ema21' }], venta: [{ a: 'ema9', op: 'cruza_abajo', b: 'ema21' }], stopATR: 1.5, objetivoR: 2, riesgoPct: 1 },
  { nombre: 'Ruptura de 20 velas', compra: [{ a: 'precio', op: 'cruza_arriba', b: 'max20' }], venta: [{ a: 'precio', op: 'cruza_abajo', b: 'min20' }], stopATR: 2, objetivoR: 2, riesgoPct: 1 },
  { nombre: 'Rebote con RSI', compra: [{ a: 'rsi14', op: 'cruza_arriba', b: 30 }], venta: [{ a: 'rsi14', op: 'cruza_abajo', b: 70 }], stopATR: 1.5, objetivoR: 1.5, riesgoPct: 1 },
  { nombre: 'Retroceso en tendencia', compra: [{ a: 'ema20', op: 'mayor', b: 'ema100' }, { a: 'rsi14', op: 'cruza_arriba', b: 45 }], venta: [{ a: 'ema20', op: 'menor', b: 'ema100' }, { a: 'rsi14', op: 'cruza_abajo', b: 55 }], stopATR: 1.5, objetivoR: 2, riesgoPct: 1 },
];
const IDEAS = ['¿Qué ves en este gráfico?', '¿Qué opina tu cerebro?', 'Crea una estrategia de tendencia', '¿Esta estrategia sirve?', 'Compra cuando el RSI baje de 30'];

const base = { par: 'EURUSD', tf: 60, vista: 'chat', mensajes: [], estrategia: PLANTILLAS[0], papel: [], borrador: '' };
let E = { ...base };
try { E = { ...base, ...JSON.parse(localStorage.getItem('jazon') || '{}') }; E.estrategia = validar(E.estrategia); } catch { E = { ...base }; }
if (!Object.hasOwn(PARES, E.par)) E.par = base.par;
if (!Object.hasOwn(MARCOS, E.tf)) E.tf = base.tf;
const guardar = () => { try { localStorage.setItem('jazon', JSON.stringify({ ...E, mensajes: E.mensajes.slice(-40) })); } catch { /* sin almacenamiento */ } };

let velas = [], res = null, tomada = null, mente = null;

/* ---------- precios ---------- */
let muestra;
async function traer(par, tf) {
  if (DEMO) {
    muestra ??= fetch('velas.json').then((r) => { if (!r.ok) throw 0; return r.json(); });
    const m = await muestra, x = m.series[`${par}-${tf}`];
    return { velas: x.map(([t, o, h, l, c]) => ({ t, o, h, l, c })), tomada: m.tomada };
  }
  const r = await fetch(`/api/velas?par=${par}&tf=${tf}`);
  if (r.status === 401) location.reload(); // la clave cambió o venció
  if (!r.ok) throw new Error();
  return r.json();
}
let turno = 0;
async function cargar(limpio) {
  const mio = ++turno, { par, tf } = E;
  if (limpio) { velas = []; res = null; mente = null; $('precio').textContent = '…'; $('cambio').textContent = $('fuente').textContent = ''; avisar('Cargando precios…'); }
  try {
    const d = await traer(par, tf);
    if (mio !== turno) return;
    velas = d.velas; tomada = d.tomada;
    if (limpio) { V.n = innerWidth < 820 ? 60 : 110; V.atras = 0; }
    avisar();
    probar(limpio);
    if (limpio) transmitir();
  } catch {
    if (mio !== turno) return;
    if (velas.length) $('fuente').textContent = 'Sin conexión: precios atrasados';
    else avisar('No pude traer los precios. Lo intento de nuevo en unos segundos.');
  }
}
function avisar(t) { $('aviso').hidden = !t; $('aviso').textContent = t || ''; }
function probar(todo = true) {
  res = velas.length ? simular(velas, E.estrategia, { par: E.par }) : null;
  pensar();
  cabeza(); dibujar();
  // En cada actualización de precios no se rehace un panel que se está usando.
  if (todo || !$('v-estr').contains(document.activeElement)) verEstrategia();
}
function cabeza() {
  const v = velas.at(-1); if (!v) return;
  const dia = velas.find((x) => x.t >= v.t - 86400) || velas[0], p = (v.c / dia.o - 1) * 100;
  $('precio').textContent = num(v.c, PARES[E.par].dec);
  $('cambio').textContent = `${signo(p, 2)} % en 24 h`; $('cambio').className = p >= 0 ? 'sube' : 'baja';
  estado();
}

/* ---------- transmisión: Kraken avisa de cada cambio ---------- */
let canal = null, ultimo = 0, puntas = null, espera = 1000, reintento, pinta = 0;
const vivo = () => canal?.readyState === 1 && Date.now() - ultimo < 15000;
function estado() {
  const d = PARES[E.par].dec;
  $('fuente').className = DEMO ? '' : vivo() ? 'vivo' : 'lento';
  $('fuente').textContent = DEMO ? `Kraken, foto del ${fecha(tomada)}`
    : !vivo() ? 'Conectando…' : puntas ? `En vivo · compra ${num(puntas.ask, d)} · venta ${num(puntas.bid, d)}` : 'En vivo';
}
function transmitir() {
  if (DEMO) return;
  clearTimeout(reintento); puntas = null;
  if (canal) { canal.onclose = null; canal.close(); }
  const c = canal = new WebSocket('wss://ws.kraken.com/v2'), par = E.par, tf = +E.tf, symbol = [`${par.slice(0, -3)}/${par.slice(-3)}`];
  const pedir = (params) => c.send(JSON.stringify({ method: 'subscribe', params }));
  ultimo = Date.now();
  c.onopen = () => { espera = 1000; ultimo = Date.now(); pedir({ channel: 'ohlc', symbol, interval: tf, snapshot: false }); pedir({ channel: 'ticker', symbol, event_trigger: 'bbo' }); };
  c.onmessage = (ev) => {
    if (c !== canal) return;
    ultimo = Date.now(); // también cuenta el latido que llega cada segundo
    const m = JSON.parse(ev.data);
    if (m.channel === 'ticker') puntas = m.data[0];
    else if (m.channel === 'ohlc') for (const x of m.data) unir(velas, { t: Date.parse(x.interval_begin) / 1000, o: x.open, h: x.high, l: x.low, c: x.close });
    else return;
    pinta ||= requestAnimationFrame(() => { pinta = 0; if (m.channel === 'ohlc') probar(false); else estado(); });
  };
  c.onclose = () => { estado(); reintento = setTimeout(transmitir, espera); espera = Math.min(espera * 2, 30000); };
}

/* ---------- gráfico ---------- */
const V = { n: 110, atras: 0, x: null }, lienzo = $('velas'), g = lienzo.getContext('2d');
const COLORES = ['#e2b866', '#7fb2ff', '#c79bf2', '#8ad0c4'];
function dibujar() {
  const W = lienzo.clientWidth, H = lienzo.clientHeight, z = devicePixelRatio || 1;
  if (!W || !H) return;
  if (lienzo.width !== Math.round(W * z) || lienzo.height !== Math.round(H * z)) { lienzo.width = W * z; lienzo.height = H * z; }
  g.setTransform(z, 0, 0, z, 0, 0); g.clearRect(0, 0, W, H);
  if (!velas.length) return;
  const dec = PARES[E.par].dec;
  g.font = '12px Figtree, system-ui'; g.textBaseline = 'middle';
  const eje = g.measureText(num(velas.at(-1).c, dec)).width + 14, AN = W - eje, AL = H - 24;
  V.n = Math.max(20, Math.min(velas.length, V.n)); V.atras = Math.max(0, Math.min(velas.length - V.n, V.atras));
  $('fin').hidden = V.atras < 1;
  const fin = velas.length - Math.round(V.atras), ini = Math.max(0, fin - Math.round(V.n)), vis = velas.slice(ini, fin);
  const paso = AN / (vis.length + 2), X = (i) => (i - ini + 0.5) * paso;
  let lo = Math.min(...vis.map((v) => v.l)), hi = Math.max(...vis.map((v) => v.h));
  const m = (hi - lo) * 0.09 || hi * 0.001; lo -= m; hi += m;
  const Y = (p) => (hi - p) / (hi - lo) * AL;
  // rejilla
  const bruto = (hi - lo) / Math.max(3, AL / 60), pot = 10 ** Math.floor(Math.log10(bruto)), salto = [1, 2, 5, 10].map((k) => k * pot).find((k) => k >= bruto);
  g.strokeStyle = '#ffffff10'; g.fillStyle = '#a9a8a3'; g.lineWidth = 1; g.textAlign = 'left';
  for (let p = Math.ceil(lo / salto) * salto; p < hi; p += salto) { const y = Math.round(Y(p)) + 0.5; raya(0, y, AN, y); if (y > 8 && y < AL - 4 && Math.abs(y - Math.max(9, Math.min(AL - 9, Y(velas.at(-1).c)))) > 16) g.fillText(num(p, dec), AN + 7, y); }
  g.textAlign = 'center';
  const cada = Math.ceil(84 / paso);
  for (let i = ini; i < fin; i++) if (i % cada === 0 && X(i) > 34 && X(i) < AN - 34) {
    const d = new Date(velas[i].t * 1000); raya(X(i), 0, X(i), AL);
    g.fillText(E.tf >= 240 ? d.toLocaleDateString('es-PR', { day: 'numeric', month: 'short' }) : d.toLocaleString('es-PR', E.tf >= 60 ? { day: 'numeric', month: 'short', hour: 'numeric' } : { hour: 'numeric', minute: '2-digit' }), X(i), H - 11);
  }
  g.save(); g.beginPath(); g.rect(0, 0, AN, AL); g.clip();
  // operaciones: zona de riesgo y de objetivo
  const ops = res ? [...res.ops, ...(res.abierta ? [{ ...res.abierta, iSalida: velas.length - 1 }] : [])].filter((o) => o.iSalida >= ini && o.i < fin) : [];
  for (const o of ops) {
    const a = X(o.i) - paso / 2, w = X(o.iSalida) + paso / 2 - a;
    for (const [q, c] of [[o.objetivo, '#2fbf8a22'], [o.stop, '#f0605a22']]) { g.fillStyle = c; g.fillRect(a, Math.min(Y(o.entrada), Y(q)), w, Math.abs(Y(q) - Y(o.entrada))); }
  }
  for (let i = ini; i < fin; i++) {
    const v = velas[i], c = v.c >= v.o ? '#2fbf8a' : '#f0605a', x = X(i), an = Math.max(1, paso * 0.66);
    g.strokeStyle = g.fillStyle = c; raya(x, Y(v.h), x, Y(v.l));
    g.fillRect(x - an / 2, Math.min(Y(v.o), Y(v.c)), an, Math.max(1, Math.abs(Y(v.o) - Y(v.c))));
  }
  const lineas = [...new Set([...E.estrategia.compra, ...E.estrategia.venta].flatMap((c) => [c.a, c.b]))].filter((o) => /^(ema|sma|max|min|bb)/.test(o)).slice(0, 4);
  const memo = {};
  lineas.forEach((o, k) => {
    const s = serie(velas, o, memo); g.strokeStyle = COLORES[k]; g.lineWidth = 1.6; g.beginPath();
    let pluma = false;
    for (let i = ini; i < fin; i++) if (s[i] != null) { g[pluma ? 'lineTo' : 'moveTo'](X(i), Y(s[i])); pluma = true; }
    g.stroke();
  });
  g.lineWidth = 1;
  for (const o of ops) { // triángulo donde entra
    const x = X(o.i), y = o.dir > 0 ? Y(velas[o.i].l) + 6 : Y(velas[o.i].h) - 6, d = o.dir * 9;
    g.fillStyle = '#f3f1ec'; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 5, y + d); g.lineTo(x + 5, y + d); g.fill();
  }
  g.restore();
  g.textAlign = 'left';
  let lx = 14; lineas.forEach((o, k) => { const t = o.toUpperCase().replace(/(\d+)/, ' $1'); g.fillStyle = COLORES[k]; g.fillText(t, lx, 14); lx += g.measureText(t).width + 14; });
  // último precio
  const u = velas.at(-1), yu = Math.max(9, Math.min(AL - 9, Y(u.c))), cu = u.c >= u.o ? '#2fbf8a' : '#f0605a';
  g.strokeStyle = cu; g.setLineDash([2, 3]); raya(0, yu, AN, yu); g.setLineDash([]);
  g.fillStyle = cu; g.fillRect(AN, yu - 10, eje, 20); g.fillStyle = '#0c0d0e'; g.fillText(num(u.c, dec), AN + 7, yu);
  // vela señalada
  if (V.x != null) {
    const i = Math.max(ini, Math.min(fin - 1, ini + Math.floor(V.x / paso))), v = velas[i];
    g.strokeStyle = '#ffffff55'; raya(X(i), 0, X(i), AL);
    const filas = [fecha(v.t), `Abre ${num(v.o, dec)}`, `Máx. ${num(v.h, dec)}`, `Mín. ${num(v.l, dec)}`, `Cierra ${num(v.c, dec)}`];
    const w = Math.max(...filas.map((f) => g.measureText(f).width)) + 20, x = X(i) + w + 12 > AN ? X(i) - w - 10 : X(i) + 10;
    g.fillStyle = '#212327f2'; g.beginPath(); g.roundRect(x, 26, w, 96, 8); g.fill(); g.fillStyle = '#f3f1ec';
    filas.forEach((f, k) => g.fillText(f, x + 10, 40 + k * 17));
  }
}
function raya(a, b, c, d) { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); }
const zoom = (k) => { V.n *= k; dibujar(); };
$('mas').onclick = () => zoom(0.75); $('menos').onclick = () => zoom(1.33); $('fin').onclick = () => { V.atras = 0; dibujar(); };
const dedos = new Map(); let antes = 0, movio = false;
lienzo.addEventListener('pointerdown', (e) => { dedos.set(e.pointerId, e); antes = 0; movio = false; lienzo.setPointerCapture(e.pointerId); });
lienzo.addEventListener('pointermove', (e) => {
  const d = dedos.get(e.pointerId);
  if (!d) { if (e.pointerType === 'mouse') { V.x = e.offsetX; dibujar(); } return; }
  dedos.set(e.pointerId, e);
  if (dedos.size === 2) { const [a, b] = [...dedos.values()], q = Math.abs(a.clientX - b.clientX) || 1; if (antes) V.n *= antes / q; antes = q; movio = true; }
  else { const dx = e.clientX - d.clientX; if (Math.abs(dx) > 0) { V.atras += dx / (lienzo.clientWidth / V.n); movio ||= Math.abs(dx) > 2; if (movio) V.x = null; } }
  dibujar();
});
lienzo.addEventListener('pointerup', (e) => { dedos.delete(e.pointerId); antes = 0; if (!movio) { V.x = e.pointerType !== 'mouse' && V.x != null ? null : e.offsetX; dibujar(); } });
lienzo.addEventListener('pointercancel', (e) => dedos.delete(e.pointerId));
lienzo.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { V.x = null; dibujar(); } });
lienzo.addEventListener('wheel', (e) => { e.preventDefault(); if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { V.atras -= e.deltaX / 8; dibujar(); } else zoom(e.deltaY > 0 ? 1.1 : 0.91); }, { passive: false });
const mira = new ResizeObserver(dibujar); mira.observe(lienzo);

/* ---------- conversación ---------- */
let pensando = false;
const saludo = () => ({ de: 'ella', texto: 'Hola, soy Jazon. Puedo leerte el gráfico, convertir una idea en estrategia y probarla con los precios que ves.\n\nEscríbeme como hablas, por ejemplo: «compra cuando rompa el máximo de 20 velas».' });
function verChat() {
  $('mensajes').innerHTML = [saludo(), ...E.mensajes].map((m, i) => `<div class="${m.de === 'yo' ? 'yo' : 'ella'}">${esc(m.texto)}${m.nota ? `<small>${esc(m.nota)}</small>` : ''}${m.estrategia ? `<button class="boton" data-ver="${i - 1}">Ver «${esc(m.estrategia.nombre)}» y su resultado</button>` : ''}</div>`).join('') + (pensando ? '<div class="ella pensando">Mirando el gráfico…</div>' : '');
  $('mensajes').scrollTop = 1e9; $('enviar').disabled = pensando || !velas.length;
}
$('mensajes').onclick = (e) => { const b = e.target.closest('[data-ver]'); if (b) { tvAbierto = false; E.estrategia = validar(E.mensajes[b.dataset.ver].estrategia); guardar(); probar(); ver('estr'); } };
$('ideas').innerHTML = IDEAS.map((t) => `<button>${t}</button>`).join('');
$('ideas').onclick = (e) => { if (e.target.tagName === 'BUTTON') preguntar(e.target.textContent); };

const contexto = () => ({
  mercado: PARES[E.par].nombre, vela: MARCOS[E.tf], ...lectura(velas, E.par), estrategiaActual: E.estrategia,
  cerebro: mente?.clave === `${E.par}-${E.tf}` ? { opera: mente.opera, postura: postura(mente.posicion), mercado: REGIMENES[mente.regimen], examen: mente.examen, masConfiables: mente.confianza.slice(0, -1).map((w, k) => [w, k]).sort((a, b) => b[0] - a[0]).slice(0, 4).map(([, k]) => EXPERTOS[k].nombre), ultimasOperaciones: mente.estado.diario.slice(-3).map((d) => ({ resultado: d.neto, lado: d.lado > 0 ? 'compra' : 'venta', culpableOMerito: EXPERTOS[d.quien].nombre })) } : 'no opina en este marco',
  resultado: { operaciones: res.total, aciertoPct: res.acierto, factorGanancia: res.factor, retornoPct: res.retorno, caidaMaximaPct: res.caida, veredicto: veredicto(res, velas).texto },
});
async function consultar() {
  let hist = E.mensajes.slice(-10).map((m) => ({ role: m.de === 'yo' ? 'user' : 'assistant', content: m.texto }));
  while (hist[0].role !== 'user') hist = hist.slice(1);
  if (DEMO) {
    const sample = await window.claude.use('sample');
    if (!sample) throw new Error('sin IA');
    hist[hist.length - 1] = { role: 'user', content: `${sistema(contexto())}\n\nMensaje de la persona: ${hist.at(-1).content}` };
    return leer((await sample(hist, { cache: false })).text);
  }
  const r = await fetch('/api/ia', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mensajes: hist, contexto: contexto() }) });
  if (!r.ok) throw new Error('sin IA');
  return r.json();
}
// Cuando la IA no responde: lectura hecha solo con reglas, y se dice que lo es.
function sinIA(q) {
  const t = q.toLowerCase(), L = lectura(velas, E.par), d = PARES[E.par].dec, nota = 'La IA no respondió. Esto es una respuesta automática.';
  const p = /rsi|rebote/.test(t) ? 2 : /romp|ruptura/.test(t) ? 1 : /tendencia/.test(t) && /crea|estrategia/.test(t) ? 3 : /cruce|medias|crea/.test(t) ? 0 : -1;
  if (p >= 0) return { respuesta: `Lo más parecido que tengo preparado es «${PLANTILLAS[p].nombre}».`, estrategia: PLANTILLAS[p], nota };
  if (/sirve|funciona|resultado/.test(t)) return { respuesta: veredicto(res, velas).texto, nota };
  return { respuesta: `Tendencia ${L.tendencia}. El precio está en ${num(L.precio, d)}; en las últimas ${L.velasMiradas} velas el techo fue ${num(L.resistencia, d)} y el piso ${num(L.soporte, d)}. RSI en ${num(L.rsi14)}.`, nota };
}
async function preguntar(q) {
  q = q.trim(); if (!q || pensando || !velas.length) return;
  E.mensajes.push({ de: 'yo', texto: q }); pensando = true; $('texto').value = E.borrador = ''; crecer(); guardar(); verChat();
  let r; try { r = await consultar(); } catch (e) { console.warn(e); r = sinIA(q); }
  E.mensajes.push({ de: 'ella', texto: r.respuesta, estrategia: r.estrategia || undefined, nota: r.nota });
  if (r.estrategia) { tvAbierto = false; E.estrategia = validar(r.estrategia); probar(); }
  pensando = false; guardar(); verChat();
}
const crecer = () => { const t = $('texto'); t.style.height = 'auto'; t.style.height = `${t.scrollHeight}px`; };
$('pregunta').onsubmit = (e) => { e.preventDefault(); preguntar($('texto').value); };
$('texto').value = E.borrador;
$('texto').oninput = () => { E.borrador = $('texto').value; crecer(); guardar(); };
$('texto').onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); preguntar($('texto').value); } };

/* ---------- estrategia ---------- */
const AJUSTES = [['stopATR', 'Stop', 0.5, 5, 0.1, (x) => `${num(x)} veces el ATR`], ['objetivoR', 'Objetivo', 0.5, 5, 0.1, (x) => `${num(x)} veces el riesgo`], ['riesgoPct', 'Riesgo por operación', 0.1, 5, 0.1, (x) => `${num(x)} % del capital`]];
const reglas = (e) => `<ul class="reglas">${[['Compra', e.compra], ['Vende', e.venta]].filter(([, c]) => c.length).map(([n, c]) => `<li><b class="${n === 'Compra' ? 'sube' : 'baja'}">${n}</b> cuando ${esc(c.map(enPalabras).join(' y '))}</li>`).join('')}</ul>`;
function curva(r) {
  const y = [r.capital, ...r.ops.map((o) => o.saldo)]; if (y.length < 2) return '';
  const a = Math.min(...y), b = Math.max(...y), P = (v) => 76 - (v - a) / (b - a || 1) * 72;
  return `<svg class="curva" viewBox="0 0 300 80" preserveAspectRatio="none" role="img" aria-label="Saldo de ${num(y[0], 0)} a ${num(y.at(-1), 0)} dólares simulados"><path d="M0 ${P(r.capital)}H300" stroke="#a9a8a3" stroke-dasharray="3 4" vector-effect="non-scaling-stroke"/><path d="M${y.map((v, i) => `${i / (y.length - 1) * 300} ${P(v)}`).join('L')}" fill="none" stroke="${r.saldo >= r.capital ? '#2fbf8a' : '#f0605a'}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
}
const cifras = (x) => `<dl>${x.map(([k, v, c = '']) => `<div><dt>${k}</dt><dd class="${c}">${v}</dd></div>`).join('')}</dl>`;
const tabla = (ops) => `<table><thead><tr><th>Entrada</th><th>Lado</th><th>Resultado</th></tr></thead><tbody>${ops.slice(-10).reverse().map((o) => `<tr><td>${fecha(o.t)}</td><td>${o.dir > 0 ? 'Compra' : 'Venta'}</td><td class="${o.r > 0 ? 'sube' : 'baja'}">${signo(o.r, 2)} R</td></tr>`).join('')}</tbody></table>`;
function resultado() {
  if (!res) return '<p class="nota">Esperando precios…</p>';
  const v = veredicto(res, velas), dias = Math.round((velas.at(-1).t - velas[0].t) / 86400);
  return `<p class="fallo ${v.tono}">${v.texto}</p>${curva(res)}
  ${cifras([['Resultado', `${signo(res.retorno)} %`, res.retorno >= 0 ? 'sube' : 'baja'], ['Operaciones', res.total], ['Aciertos', res.acierto == null ? '—' : `${num(res.acierto, 0)} %`], ['Mayor caída', `${num(res.caida)} %`], ['Gana por cada $1 que pierde', res.factor == null ? '—' : `$${num(res.factor, 2)}`], ['Tramo reciente', v.reciente.total ? `${signo(v.reciente.esperanza, 2)} R` : '—']])}
  <p class="nota">Probada en ${dias} días de ${PARES[E.par].nombre} a ${MARCOS[E.tf]}, con costos incluidos. R es lo que arriesgas en cada operación; el tramo reciente es el promedio del último 30 % del período.</p>
  ${res.ops.length ? `<h3>Últimas operaciones</h3>${tabla(res.ops)}` : ''}`;
}
let tvAbierto = false, tvAviso = '';
const pasosTV = () => (!tvAbierto ? '' : `<p class="fallo bien" role="status">${tvAviso}</p><ol>
  <li><a href="${enlace(E.par, E.tf)}" target="_blank" rel="noopener">Abre ${PARES[E.par].nombre} a ${MARCOS[E.tf]} en TradingView</a>, mejor desde una computadora.</li>
  <li>Abajo, entra en Pine Editor, borra lo que haya y pega el código.</li>
  <li>Pulsa «Añadir al gráfico». Verás las entradas y el informe de la estrategia.</li>
  <li>Para recibir avisos, crea una alerta y elige esta estrategia. Llegan al teléfono con la app de TradingView.</li></ol>
  <label for="pine">Código</label><textarea id="pine" readonly rows="6" spellcheck="false">${esc(aPine(E.estrategia, E.par))}</textarea>`);
async function llevarTV() {
  tvAbierto = true;
  try { await navigator.clipboard.writeText(aPine(E.estrategia, E.par)); tvAviso = 'Código copiado.'; } catch { tvAviso = 'No pude copiarlo solo: mantén pulsado el código de abajo y cópialo.'; }
  $('tv-pasos').innerHTML = pasosTV();
}
function verEstrategia() {
  const e = E.estrategia, k = PLANTILLAS.findIndex((p) => p.nombre === e.nombre);
  $('v-estr').innerHTML = `<h2>${esc(e.nombre)}</h2>${reglas(e)}
  ${AJUSTES.map(([c, n, a, b, s, f]) => `<label class="ajuste" for="a-${c}"><span>${n}</span><output id="o-${c}">${f(e[c])}</output><input type="range" id="a-${c}" data-c="${c}" min="${Math.min(a, e[c])}" max="${Math.max(b, e[c])}" step="${s}" value="${e[c]}"></label>`).join('')}
  <div class="fila"><button class="boton oro" id="activar">Ponerla en papel</button><button class="boton" id="tv">Llevar a TradingView</button></div>
  <div id="tv-pasos">${pasosTV()}</div>
  <div id="res">${resultado()}</div>
  <h3><label for="plantilla">Empezar desde otra</label></h3><select id="plantilla"><option value="">Elige una plantilla</option>${PLANTILLAS.map((p, i) => `<option value="${i}"${i === k ? ' disabled' : ''}>${p.nombre}</option>`).join('')}</select>
  <p class="nota">Para cambiar las reglas, pídeselo a Jazon en Conversar.</p>`;
}
$('v-estr').oninput = (ev) => {
  const c = ev.target.dataset.c;
  if (c) { E.estrategia = { ...E.estrategia, [c]: +ev.target.value }; $(`o-${c}`).textContent = AJUSTES.find((a) => a[0] === c)[5](+ev.target.value); res = velas.length ? simular(velas, E.estrategia, { par: E.par }) : null; $('res').innerHTML = resultado(); if (tvAbierto) { tvAbierto = false; $('tv-pasos').innerHTML = ''; } dibujar(); guardar(); }
};
$('v-estr').onchange = (ev) => { if (ev.target.id === 'plantilla' && ev.target.value) { E.estrategia = validar(PLANTILLAS[ev.target.value]); tvAbierto = false; guardar(); probar(); $('v-estr').scrollTop = 0; } };
$('v-estr').onclick = (ev) => {
  if (ev.target.id === 'tv') return llevarTV();
  if (ev.target.id !== 'activar') return;
  if (!DEMO) { E.papel.push({ id: Date.now(), par: E.par, tf: E.tf, estrategia: E.estrategia, desde: Math.floor(Date.now() / 1000), ops: [], abierta: null }); guardar(); seguir(); }
  ver('papel');
};

/* ---------- cerebro: retoma su memoria y aprende de cada vela que cierra ---------- */
const memoria = fetch('memoria.json').then((r) => { if (!r.ok) throw new Error(); return r.json(); });
memoria.catch(() => {});
let recuerdos = {};
try { recuerdos = JSON.parse(localStorage.getItem('jazon-cerebro') || '{}'); } catch { /* empieza de la memoria entrenada */ }
async function pensar() {
  const clave = `${E.par}-${E.tf}`, cerradas = velas.slice(0, -1), t = cerradas.at(-1)?.t;
  if (!(E.tf in OPERA) || !t || mente?.sello === clave + t) return;
  let m; try { m = await memoria; } catch { return; }
  if (clave !== `${E.par}-${E.tf}` || mente?.sello === clave + t) return;
  const base = recuerdos[clave]?.t > m.estados[clave].t ? recuerdos[clave] : m.estados[clave];
  // Si la app estuvo cerrada más que el historial, aprende de lo que hay y no inventa el resto.
  const q = aprender(cerradas, base, E.par);
  mente = { sello: clave + t, clave, ...q.ahora, estado: q.estado, examen: m.examen[clave], opera: OPERA[E.tf] };
  recuerdos[clave] = q.estado;
  try { localStorage.setItem('jazon-cerebro', JSON.stringify(recuerdos)); } catch { /* sin almacenamiento */ }
  if (E.vista === 'cerebro') verCerebro();
}
const postura = (p) => (Math.abs(p) < 0.05 ? 'No operar' : `${p > 0 ? 'Compra' : 'Venta'} ${Math.abs(p) < 0.25 ? 'leve' : Math.abs(p) < 0.5 ? 'moderada' : 'fuerte'}`);
const rumbo = (s) => (Math.abs(s) < 0.1 ? '<span>espera</span>' : s > 0 ? '<span class="sube">compra</span>' : '<span class="baja">vende</span>');
function verCerebro() {
  if (!(E.tf in OPERA)) { $('v-cerebro').innerHTML = '<h2>El cerebro no estudia 15m</h2><p>Elige 5m, 1h, 4h o 1D para ver su opinión.</p><div class="fila"><button class="boton oro" data-dia>Ver velas diarias</button></div>'; return; }
  if (!mente) { $('v-cerebro').innerHTML = '<p class="nota">Recordando lo aprendido…</p>'; return; }
  const { confianza: w, senales: s, posicion: p, regimen, estado: e, examen: x } = mente, n = w.length - 1;
  const orden = w.map((_, k) => k).filter((k) => k < n).sort((a, b) => w[b] - w[a]), mx = Math.max(...w);
  const fila = (k) => `<div class="voto"><span>${k === n ? 'No operar' : EXPERTOS[k].nombre}</span>${k === n ? '<span></span>' : rumbo(s[k])}<span>${num(w[k] * 100)} %</span><i style="--w:${w[k] / mx * 100}%"></i>${k === n ? '' : `<small>${EXPERTOS[k].idea}</small>`}</div>`;
  const juicio = +E.tf === 5 ? ['mal', 'En 5m perdió en los seis mercados al examinarlo con precios que no conocía: el costo se come más de la mitad de lo que se mueve una vela típica. Úsalo para practicar con dinero simulado, no con dinero real.']
    : !mente.opera ? ['mal', `En ${MARCOS[E.tf]} no superó los costos de forma fiable al examinarlo con precios que no conocía. Aquí solo ensaya y aprende: no le hagas caso para operar.`]
    : x.prob >= 0.95 ? ['bien', `En ${PARES[E.par].nombre} diario ganó en el examen con precios que no conocía (2020 a 2026), y es poco probable que fuera solo suerte.`]
      : ['duda', `En ${PARES[E.par].nombre} diario el examen (2020 a 2026) no permite distinguir su resultado de la suerte. Tómalo como una opinión débil.`];
  $('v-cerebro').innerHTML = `<h2>${mente.opera ? postura(p) : `Ensaya: ${postura(p).toLowerCase()}`}</h2>
  <p class="nota">Mercado ${REGIMENES[regimen]}, según la última vela cerrada de ${MARCOS[E.tf]}</p>
  <p class="fallo ${juicio[0]}">${juicio[1]}</p>
  ${cifras([['Velas de entrenamiento', num(x.velas, 0)], ['Velas nuevas desde entonces', num(e.n, 0)], ['Sharpe en el examen', num(x.sharpe, 2)]])}
  ${e.n ? `<h3>Marcador con precios nuevos</h3>${cifras([['Acumulado', signo(e.suma, 1), e.suma >= 0 ? 'sube' : 'baja'], ['Ganadas', e.gan], ['Perdidas', e.per]])}` : ''}
  <h3>En quién confía ahora</h3>${[...orden.slice(0, 5), n].map(fila).join('')}
  <details><summary>Ver las otras ${n - 5}</summary>${orden.slice(5).map(fila).join('')}</details>
  <h3>Lo que aprendió de sus últimas operaciones</h3>
  <ul class="diario">${e.diario.slice(-8).reverse().map((d) => `<li><b class="${d.neto > 0 ? 'sube' : 'baja'}">${d.neto > 0 ? 'Acertó' : 'Falló'}</b> una ${d.lado > 0 ? 'compra' : 'venta'} ${E.tf >= 1440 ? `del ${dia(d.t)} al ${dia(d.fin)}` : `del ${fecha(d.t)} al ${fecha(d.fin)}`} (${signo(d.neto, 2)}). ${d.neto > 0 ? 'Quien más ayudó' : 'Quien más pesó en contra'}: ${EXPERTOS[d.quien].nombre}, con el mercado ${REGIMENES[d.reg]}. Su confianza pasó de ${num(d.antes * 100)} % a ${num(d.despues * 100)} %.</li>`).join('')}</ul>
  <p class="nota">Resultados simulados, con costos, en movimientos típicos de una vela. No incluyen el interés que cobran los brókers por mantener posiciones. El Sharpe compara ganancia con riesgo: 0 es nada y 1 es bueno.</p>`;
}
const dia = (t) => new Date(t * 1000).toLocaleDateString('es-PR', { day: 'numeric', month: 'short', year: '2-digit', timeZone: 'UTC' });
$('v-cerebro').onclick = (e) => { if ('dia' in e.target.dataset) document.querySelector('[data-tf="1440"]').click(); };

/* ---------- en papel: precios nuevos, dinero simulado ---------- */
async function seguir() {
  for (const p of [...E.papel]) {
    try {
      const { velas: v } = await traer(p.par, p.tf), ult = p.ops.at(-1);
      // Retoma tras la última operación guardada, aunque la app haya estado cerrada.
      const r = simular(v, p.estrategia, { par: p.par, desde: ult ? ult.tSalida + 1 : p.desde });
      p.hueco ||= v[0].t > (p.visto || p.desde);
      p.visto = v.at(-1).t;
      p.ops.push(...r.ops.map(({ t, tSalida, dir, r: x }) => ({ t, tSalida, dir, r: x })));
      p.abierta = r.abierta && { t: r.abierta.t, dir: r.abierta.dir, r: r.abierta.r, entrada: r.abierta.entrada, stop: r.abierta.stop, objetivo: r.abierta.objetivo };
    } catch { /* se reintenta en la próxima vuelta */ }
  }
  guardar(); if (!$('v-papel').contains(document.activeElement)) verPapel();
}
function verPapel() {
  if (DEMO) { $('v-papel').innerHTML = '<h2>Seguimiento con precios nuevos</h2><p>Aquí cada estrategia opera sola con dinero simulado, vela por vela, para ver si aguanta fuera de la prueba.</p><p class="nota">Esta vista previa usa una foto fija de los precios, así que no hay nada nuevo que seguir. Se activa en la versión publicada.</p>'; return; }
  $('v-papel').innerHTML = E.papel.length ? E.papel.map((p) => {
    const d = PARES[p.par].dec, tot = p.ops.reduce((s, o) => s + o.r, 0), g = p.ops.filter((o) => o.r > 0).length, a = p.abierta;
    return `<article><h2>${esc(p.estrategia.nombre)}</h2><p class="nota">${PARES[p.par].nombre} a ${MARCOS[p.tf]}, desde el ${fecha(p.desde)}</p>
    ${cifras([['Acumulado', `${signo(tot, 2)} R`, tot >= 0 ? 'sube' : 'baja'], ['Cerradas', p.ops.length], ['Ganadas', g]])}
    <p>${a ? `<b class="${a.dir > 0 ? 'sube' : 'baja'}">${a.dir > 0 ? 'Compra' : 'Venta'} abierta</b> en ${num(a.entrada, d)}: va ${signo(a.r, 2)} R. Stop ${num(a.stop, d)}, objetivo ${num(a.objetivo, d)}.` : 'Esperando la próxima señal.'}</p>
    ${p.hueco ? '<p class="nota">La app estuvo cerrada más tiempo del que cubre el historial; puede faltar alguna operación.</p>' : ''}
    ${p.ops.length ? tabla(p.ops) : ''}<div class="fila"><button class="boton" data-quitar="${p.id}">Detener y borrar</button></div></article>`;
  }).join('') : '<h2>Nada en papel todavía</h2><p>Pon una estrategia en papel y operará sola con precios nuevos y dinero simulado. Al volver a abrir la app, se pone al día con lo que pasó.</p><div class="fila"><button class="boton oro" data-ir>Ver la estrategia</button></div>';
}
$('v-papel').onclick = (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if ('ir' in b.dataset) return ver('estr');
  if (!b.dataset.seguro) { b.dataset.seguro = 1; b.textContent = 'Toca otra vez para borrar'; return; }
  E.papel = E.papel.filter((p) => p.id !== +b.dataset.quitar); guardar(); verPapel();
};

/* ---------- arranque ---------- */
function ver(v) {
  E.vista = v; guardar();
  for (const b of document.querySelectorAll('[role=tab]')) { const si = b.dataset.v === v; b.setAttribute('aria-selected', si); $(`v-${b.dataset.v}`).hidden = !si; }
  if (v === 'chat') { verChat(); crecer(); } else if (v === 'cerebro') verCerebro(); else if (v === 'papel') verPapel(); else verEstrategia();
}
document.querySelector('nav').onclick = (e) => { if (e.target.dataset.v) ver(e.target.dataset.v); };
$('par').innerHTML = Object.entries(PARES).map(([k, p]) => `<option value="${k}">${p.nombre}</option>`).join('');
$('par').value = E.par;
$('par').onchange = async () => { E.par = $('par').value; guardar(); await cargar(true); verChat(); };
const marcos = () => { $('marcos').innerHTML = Object.entries(MARCOS).map(([k, n]) => `<button data-tf="${k}" aria-pressed="${+k === +E.tf}">${n}</button>`).join(''); };
$('marcos').onclick = async (e) => { if (!e.target.dataset.tf) return; E.tf = +e.target.dataset.tf; guardar(); marcos(); await cargar(true); verChat(); };
marcos(); ver(['chat', 'estr', 'cerebro', 'papel'].includes(E.vista) ? E.vista : 'chat');
await cargar(true); verChat();
if (!DEMO) {
  seguir();
  // Respaldo: repone el historial cada minuto, o cada 5 s si la transmisión se cortó.
  let vuelta = 0;
  setInterval(() => { if (document.hidden) return; estado(); if (!velas.length) cargar(true); else if (!vivo() || ++vuelta % 12 === 0) cargar(); if (canal?.readyState === 1 && !vivo()) transmitir(); }, 5000);
  setInterval(() => { if (!document.hidden) seguir(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { cargar(); seguir(); if (!vivo()) transmitir(); } });
}
