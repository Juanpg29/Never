// Voz: escucha tu micrófono y habla con la voz de cada agente. Usa lo que ofrezca el visor y, si falta, el navegador.
// Orden de voces: grabaciones descargadas (frases fijas) → voz local por persona → voz del visor → voz del navegador. Ninguna gasta créditos.
import { VOCES, DICHO } from './voces.js';
import { frases } from './fonemas.js';
let dic = null, tts = null; const RS = window.SpeechRecognition || window.webkitSpeechRecognition;
export const voz = { oye: false, habla: false, modo: 'ninguno', ultimoError: '', muda: false, alTexto: () => {}, alFin: () => {}, alEstado: () => {} };
let texto = '', parcial = '', reloj = 0, rec = null, corta = false, enviado = false;
const junta = () => (texto + ' ' + parcial).replace(/\s+/g, ' ').trim();
const silencio = ms => { clearTimeout(reloj); reloj = setTimeout(() => parar(), ms); };
function llega() { if (!voz.oye) { texto = parcial = ''; return; } voz.alTexto(junta()); if (junta()) silencio(parcial ? 1900 : 1300); }
function cierra() { clearTimeout(reloj); if (!voz.oye) return; voz.oye = false; const t = junta(), c = corta; corta = false; texto = parcial = ''; voz.alEstado(); if (!c && !enviado) { enviado = true; voz.alFin(t); } }
export async function prepararVoz() {
  const [d, t] = await Promise.all(['dictation', 'tts'].map(n => Promise.resolve(window.claude?.use?.(n)).catch(() => null))); dic = d || null; tts = t || null;
  if (dic) { dic.onPartial(({ text }) => { parcial = text; llega(); }); dic.onFinal(({ text }) => { texto += ' ' + text; parcial = ''; llega(); }); dic.onState(({ state, reason }) => { if (state === 'idle' && voz.oye) { if (reason && !['stopped', 'viewer_stopped'].includes(reason)) voz.ultimoError = reason; cierra(); } }); }
  if (tts) { tts.onState?.(({ state }) => { if (state === 'speaking') voz.habla = true; else if (state === 'idle') voz.habla = false; voz.alEstado(); }); }
  voz.modo = dic ? 'visor' : RS ? 'navegador' : 'ninguno'; voz.alEstado();
}
/** Llamar directo desde un clic o una tecla. Devuelve false si aquí no hay micrófono. */
export function escuchar() {
  if (voz.oye) return true; callar(); texto = parcial = ''; enviado = false; corta = false; voz.ultimoError = '';
  const falla = e => { const k = e?.code || e?.error || e?.name || 'error'; voz.ultimoError = k; corta = true; if (k === 'not_granted' || k === 'not-allowed' || k === 'service-not-allowed') { if (dic && RS && voz.modo === 'visor') { voz.modo = 'navegador'; } else voz.modo = 'ninguno'; } cierra(); };
  if (dic && voz.modo === 'visor') { voz.oye = true; voz.alEstado(); try { Promise.resolve(dic.start()).catch(falla); } catch (e) { falla(e); } silencio(12000); return true; }
  if (RS && voz.modo === 'navegador') {
    try { rec = new RS(); rec.lang = 'es-PR'; rec.interimResults = true; rec.continuous = !/Android|iPhone|iPad/i.test(navigator.userAgent); /* en teléfonos el modo continuo repite palabras */ rec.onresult = e => { let f = '', p = ''; for (const r of e.results) r.isFinal ? f += r[0].transcript + ' ' : p += r[0].transcript; texto = f; parcial = p; llega(); }; rec.onerror = e => { if (e.error !== 'no-speech' && e.error !== 'aborted') falla(e); }; rec.onend = () => cierra(); voz.oye = true; voz.alEstado(); rec.start(); silencio(12000); return true; } catch (e) { falla(e); return false; }
  }
  return false;
}
export async function parar(cancela = false) { if (!voz.oye) return; if (cancela) corta = true; clearTimeout(reloj); try { if (dic && voz.modo === 'visor') { await dic.stop(); setTimeout(cierra, 60); } else { rec?.stop(); setTimeout(cierra, 700); } } catch { cierra(); } }
// ---------- voz local
const esMovil = matchMedia('(pointer: coarse)').matches; let obrero = null, nId = 0; const espera = new Map(), modelos = {}; export const local = { estado: 'no', avance: 0, falla: '' };
/** main.js pone aquí: ctx() contexto de audio ya abierto; salida(id) nodo donde suena esa persona */
export const altavoz = { ctx: () => null, salida: () => null };
function pideObrero(d) { return new Promise((si, no) => { const id = ++nId; espera.set(id, [si, no]); obrero.postMessage({ ...d, id }); }); }
async function abreObrero(aqui = false) {
  if (obrero) return; try { if (aqui) throw Error('aquí mismo'); const w = new Worker(new URL('./hablante.js', import.meta.url), { type: 'module' }); await new Promise((si, no) => { const t = setTimeout(() => no(Error('lento')), 20000); w.onmessage = () => { clearTimeout(t); si(); }; w.onerror = e => { clearTimeout(t); no(Error(e.message || 'worker')); }; }); obrero = w; w.onerror = null; w.onmessage = ({ data: d }) => { if (d.avance != null) { local.avance = Math.max(local.avance, d.avance); return; } const q = espera.get(d.id); if (!q) return; espera.delete(d.id); d.error ? q[1](Error(d.error)) : q[0](d); }; }
  catch (e) { const M = await import('./hablante.js'); obrero = { postMessage: async d => { const q = espera.get(d.id); espera.delete(d.id); try { q[0](d.carga ? await M.cargarVoz(d.carga, x => local.avance = x) : { pcm: await M.generar(d) }); } catch (e) { q[1](e); } } }; }
}
let cargando = null; const trae = m => modelos[m] ||= pideObrero({ carga: m }).then(() => { modelos[m].ok = true; }).catch(e => { modelos[m] = null; throw e; });
/** Descarga la voz (una vez; queda guardada en el dispositivo). En computadora trae después otras dos para que suenen más distintos. */
export function prepararVozLocal() { return cargando ||= (async () => { local.estado = 'cargando'; try { await abreObrero(); try { await trae('es'); } catch (e) { if (!obrero.terminate) throw e; local.falla = e.message; obrero.terminate(); obrero = null; espera.clear(); await abreObrero(true); await trae('es'); } local.estado = 'lista'; if (!esMovil) trae('ald').then(() => trae('mx')).catch(() => {}); } catch (e) { local.estado = 'no'; local.falla = e.message; cargando = null; console.warn('voz local', e.message); } })(); }
const ficha = id => { const v = VOCES[id] || VOCES.camila; return modelos[v.m]?.ok && !esMovil ? { m: v.m, s: v.s, r: v.r, eq: v.eq } : { m: 'es', s: v.s2, r: v.r2, eq: v.eq2 }; };
const FR = [200, 400, 800, 1600, 3200, 6000], sonando = new Set();
function suena(buf, id, r = 1, eq = null, cuando = 0) { const x = altavoz.ctx(); if (!x) return null; const s = x.createBufferSource(); s.buffer = buf; s.playbackRate.value = r; let n = s; if (eq) eq.forEach((g, i) => { const f = x.createBiquadFilter(); f.type = i === 0 ? 'lowshelf' : i === 5 ? 'highshelf' : 'peaking'; f.frequency.value = FR[i]; f.Q.value = .9; f.gain.value = g; n.connect(f); n = f; }); n.connect(altavoz.salida(id) || x.destination); const fin = new Promise(si => { s.onended = () => { sonando.delete(s); si(); }; setTimeout(si, (Math.max(0, cuando - x.currentTime) + buf.duration / r) * 1000 + 700); }); s.start(Math.max(cuando, x.currentTime)); sonando.add(s); return { dur: buf.duration / r, fin }; }
const grab = new Map(); let paquete = null; const paq = () => paquete ||= fetch(new URL('../recursos/voces/grabadas.bin', import.meta.url)).then(r => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).then(b => { const n = new DataView(b).getUint32(0, true); return { b, o: 4 + n, i: JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))) }; }).catch(e => { paquete = null; throw e; });
const grabacion = (id, k) => { const c = id + k; if (!grab.has(c)) grab.set(c, paq().then(P => { const [o, l] = P.i[c]; return new Promise((si, no) => altavoz.ctx().decodeAudioData(P.b.slice(P.o + o, P.o + o + l), si, no)); }).catch(e => { grab.delete(c); throw e; })); return grab.get(c); };
/** Frase grabada con su voz de Higgsfield. alEmpezar(texto, segundos). Devuelve false si no sonó. */
export async function frase(id, k, alEmpezar = () => {}) { if (voz.muda || !altavoz.ctx() || !DICHO[id]) return false; const yo = lectura; try { const b = await grabacion(id, k); if (yo !== lectura || voz.oye) return false; const q = suena(b, id); voz.habla = true; alEmpezar(DICHO[id][k], q.dur); await q.fin; if (yo === lectura) voz.habla = false; return true; } catch { return false; } }
async function decirLocal(lineas, alLinea, yo) {
  const x = altavoz.ctx(), L = lineas.flatMap((l, i) => frases(l.text.slice(0, 1900)).map(t => ({ t, i, l }))); if (!L.length) return true; const haz = k => { const q = L[k]; if (!q) return null; const f = q.f = ficha(q.l.id); return q.p = pideObrero({ texto: q.t, m: f.m, s: f.s, largo: f.r / (q.l.rate || 1), vivo: q.l.vivo ?? .55 }).then(d => { const b = x.createBuffer(1, Math.max(1, d.pcm.length), 22050); b.copyToChannel(d.pcm, 0); return b; }); };
  let prox = haz(0), algo = false; voz.habla = true; voz.alEstado(); for (let k = 0; k < L.length; k++) { const p = prox; let b; try { b = await p; } catch (e) { local.falla = e.message; if (!algo) throw e; prox = haz(k + 1); prox?.catch(() => {}); continue; } if (yo !== lectura) return false; prox = haz(k + 1); prox?.catch(() => {}); const q = L[k], s = suena(b, q.l.id, q.f.r, q.f.eq); algo = true; alLinea(q.i, q.t, s.dur); await s.fin; if (yo !== lectura) return false; await new Promise(r => setTimeout(r, L[k + 1]?.i !== q.i ? 260 : 60)); }
  voz.habla = false; voz.alEstado(); return true;
}
export function callar() { lectura++; for (const s of sonando) try { s.stop(); } catch {} sonando.clear(); try { tts?.stop(); } catch {} try { speechSynthesis?.cancel(); } catch {} voz.habla = false; }
let lectura = 0; const limpio = t => t.replace(/[*_#`>]/g, '').slice(0, 1900);
const TONO = { buttery: [.92, 0], airy: [1.18, 1], glassy: [1.05, 1], rounded: [.8, 0] };
const deNavegador = l => new Promise((si, no) => { if (!window.speechSynthesis) return no({ code: 'sin_voz' }); const u = new SpeechSynthesisUtterance(limpio(l.text)), vs = speechSynthesis.getVoices().filter(v => /^es/i.test(v.lang)); if (!vs.length && speechSynthesis.getVoices().length) { /* sin voz en español: usa la que haya */ } u.lang = 'es-US'; if (vs.length) u.voice = vs[(l.n || 0) % vs.length]; const [p] = TONO[l.voice] || [1]; u.pitch = p; u.rate = l.rate || 1; const tope = setTimeout(() => { speechSynthesis.cancel(); si(); }, 4000 + l.text.length * 110); u.onend = () => { clearTimeout(tope); si(); }; u.onerror = e => { clearTimeout(tope); no({ code: e.error }); }; speechSynthesis.speak(u); });
/** lineas: [{text, voice, rate, id}]. alLinea(i) al empezar cada una. Resuelve al terminar, aunque no haya sonido. */
export async function decir(lineas, alLinea = () => {}) {
  callar(); const yo = ++lectura, leer = l => new Promise(r => setTimeout(r, 900 + l.text.length * 52 / (l.rate || 1)));
  if (!voz.muda && altavoz.ctx()) { if (!lineas[0]?.breve) prepararVozLocal(); if (local.estado === 'cargando' && !lineas[0]?.breve) await Promise.race([cargando, new Promise(r => setTimeout(r, 25000))]); if (yo !== lectura) return false; if (local.estado === 'lista') try { return await decirLocal(lineas, alLinea, yo); } catch { if (yo !== lectura) return false; } if (lineas[0]?.breve) { voz.habla = false; return false; } }
  if (!voz.muda && tts) for (let intento = 0; intento < 2; intento++) {
    let ult = -1; const quita = tts.onLine?.(({ line }) => { if (yo === lectura && line !== ult) { ult = line; alLinea(line); } });
    try { voz.habla = true; voz.alEstado(); if (lineas.length === 1) alLinea(ult = 0); await tts.speak(lineas.map((l, i) => ({ text: limpio(l.text), voice: l.voice, rate: l.rate, id: String(i) })), { language: 'es' }); voz.habla = false; voz.alEstado(); if (typeof quita === 'function') quita(); return yo === lectura; }
    catch (e) { voz.habla = false; if (typeof quita === 'function') quita(); if (yo !== lectura) return false; if (e?.code === 'busy' && !intento) { await new Promise(r => setTimeout(r, 500)); continue; } if (ult >= 0 && e?.code === 'viewer_stopped') return false; voz.ultimoError = e?.code || 'voz'; break; }
  }
  for (let i = 0; i < lineas.length; i++) { if (yo !== lectura) return false; const l = lineas[i]; voz.habla = !voz.muda; voz.alEstado(); alLinea(i); if (voz.muda) await leer(l); else try { await deNavegador(l); } catch { if (yo !== lectura) return false; await leer(l); } } voz.habla = false; voz.alEstado(); return yo === lectura;
}
export const hayTts = () => !!tts;
