// Prueba de js/sonido.js. Uso, desde valle/:  node pruebas/sonido.cjs PUERTO
// Renderiza cada sonido con OfflineAudioContext en Chromium y mide; no sustituye a escucharlo.
const http = require('http'), fs = require('fs'), path = require('path'), { execSync } = require('child_process');
let pw; try { pw = require('playwright'); } catch { pw = require(path.join(execSync('npm root -g').toString().trim(), 'playwright')); }
const puerto = +process.argv[2] || 8791, raiz = path.resolve(__dirname, '..', '..');
const MIME = { '.js': 'text/javascript', '.html': 'text/html' };
const srv = http.createServer((q, s) => {
  if (q.url === '/prueba-sonido') { s.setHeader('content-type', 'text/html'); return s.end('<!doctype html><title>sonido</title>'); }
  const f = path.normalize(path.join(raiz, decodeURIComponent(q.url.split('?')[0]))); if (!f.startsWith(raiz + path.sep)) { s.statusCode = 403; return s.end(); }
  fs.readFile(f, (e, d) => { if (e) { s.statusCode = 404; return s.end(); } s.setHeader('content-type', MIME[path.extname(f)] || 'application/octet-stream'); s.end(d); });
});

// Se ejecuta en la página
async function enPagina(vivo) {
  // Censo de nodos conectados, para detectar fugas
  const vivos = new Set(), con = AudioNode.prototype.connect, des = AudioNode.prototype.disconnect;
  AudioNode.prototype.connect = function (...a) { vivos.add(this); return con.apply(this, a); };
  AudioNode.prototype.disconnect = function (...a) { if (!a.length) vivos.delete(this); return des.apply(this, a); };
  const { creaSonido } = await import('/valle/js/sonido.js');
  const SR = 44100, espera = ms => new Promise(s => setTimeout(s, ms));
  function centroide(x) {
    const N = 4096, acc = new Float64Array(N / 2), re = new Float64Array(N), im = new Float64Array(N);
    for (let o = 0; o + N <= x.length; o += N) {
      for (let i = 0; i < N; i++) { let j = 0; for (let b = 0; b < 12; b++) j |= (i >> b & 1) << (11 - b); re[j] = x[o + i] * (.5 - .5 * Math.cos(2 * Math.PI * i / N)); im[j] = 0; }
      for (let L = 2; L <= N; L <<= 1) for (let k = 0; k < L / 2; k++) { const c = Math.cos(2 * Math.PI * k / L), s = -Math.sin(2 * Math.PI * k / L); for (let i = k; i < N; i += L) { const j = i + L / 2, a = re[j] * c - im[j] * s, b = re[j] * s + im[j] * c; re[j] = re[i] - a; im[j] = im[i] - b; re[i] += a; im[i] += b; } }
      for (let i = 0; i < N / 2; i++) acc[i] += re[i] * re[i] + im[i] * im[i];
    }
    let a = 0, b = 0; acc.forEach((p, i) => { a += p; b += p * i * SR / N; }); return a ? b / a : 0;
  }
  async function graba(seg, haz, momentos = {}) {
    const c = new OfflineAudioContext(2, Math.round(seg * SR), SR), s = creaSonido({ contexto: c }); haz(s);
    for (const [t, f] of Object.entries(momentos)) c.suspend(+t).then(() => { f(s); c.resume(); });
    const b = await c.startRendering(); await espera(30);
    return { d: [b.getChannelData(0), b.getChannelData(1)], s };
  }
  function mide(d, a = 0, z = d[0].length) {
    let nan = 0, pico = 0, e = 0; for (const c of d) for (let i = a; i < z; i++) { const v = c[i]; if (!Number.isFinite(v)) nan++; else { pico = Math.max(pico, Math.abs(v)); e += v * v; } }
    const m = new Float32Array(z - a); for (let i = 0; i < m.length; i++) m[i] = d[0][a + i] + d[1][a + i];
    return { nan, pico: +pico.toFixed(4), rms: +Math.sqrt(e / (2 * (z - a))).toFixed(5), centroide: Math.round(centroide(m)) };
  }
  const CASOS = {
    viento: [8, s => s.ambiente({ viento: 1 })], arroyo: [5, s => s.ambiente({ arroyo: 1 })], multitud: [6, s => s.ambiente({ multitud: 1 })], aves: [12, s => s.ambiente({ aves: 1 })],
    'ambiente completo': [6, s => s.ambiente({ viento: 1, arroyo: 1, multitud: 1, aves: 1 })],
    'paso tierra': [.8, s => s.paso('tierra', .7, 0)], 'paso piedra': [.8, s => s.paso('piedra', .7, 0)], 'paso agua': [1.2, s => s.paso('agua', .7, 0)], 'paso hierba': [.8, s => s.paso('hierba', .7, 0)],
    suelta: [1.2, s => s.suelta()], impacto: [1.5, s => s.impacto()], piedra: [.8, s => s.piedra()], agua: [1.8, s => s.agua()], 'metal 0,3': [2.2, s => s.metal(.3)], 'metal 1': [2.2, s => s.metal(1)],
    cuerno: [5, s => s.cuerno()], vitoreo: [5, s => s.vitoreo(1)], 'grito desafio': [4, s => s.grito('desafio')], 'grito otro': [2, s => s.grito('alerta')], caida: [3.5, s => s.caida()],
    'respira 0,2': [6, s => s.respira(.2)], 'respira 1': [6, s => s.respira(1)], 'arpa 0': [3, s => s.arpa(0)], 'arpa 11': [3, s => s.arpa(11)], ovejas: [2.2, s => s.ovejas()], latido: [4, s => s.latido(true)],
    'musica calma': [16, s => s.musica('calma')], 'musica tension': [16, s => s.musica('tension')], 'musica triunfo': [16, s => s.musica('triunfo')],
    'TODO A LA VEZ': [6, s => { s.ambiente({ viento: 1, arroyo: 1, multitud: 1, aves: 1 }); s.musica('triunfo'); s.honda(1); for (let i = 0; i < 6; i++) { s.caida(); s.impacto(); s.metal(1); s.vitoreo(1); s.cuerno(); s.grito('desafio'); s.agua(); } s.latido(true); s.respira(1); }],
  };
  const sal = { casos: {}, honda: [], avisos: [], picos: {} };
  if (!vivo) {
  // Se dispara a 0,5 s: el compresor de Chromium arranca con la ganancia sin asentar
  for (const [n, [seg, f]] of Object.entries(CASOS)) { const g = await graba(seg + .5, () => {}, { 0.5: f }); sal.casos[n] = mide(g.d); }
  for (const v of [0, .25, .5, .75, 1]) { const g = await graba(4, s => s.honda(v)); sal.honda.push({ v, ...mide(g.d, SR) }); }
  // Los sonidos sueltos terminan en silencio y liberan sus nodos
  { const g = await graba(8, s => { s.paso('piedra', 1); s.impacto(); s.metal(1); s.arpa(3); s.caida(); }); sal.cola = mide(g.d, 7.5 * SR); await espera(100); sal.vocesFinal = g.s.estado().voces; }
  // Chasquidos: salto entre muestras en el instante de cortar frente al que ya había antes
  const salto = (d, a, b) => { let m = 0; for (const c of d) for (let i = Math.round(a * SR); i < b * SR; i++) m = Math.max(m, Math.abs(c[i] - c[i - 1])); return m; };
  const cortes = { 'musica fuera': [s => s.musica('calma'), s => s.musica(null)], silencio: [s => { s.musica('tension'); s.ambiente({ viento: 1 }); }, s => s.silencio(true)], 'honda fuera': [s => s.honda(1), s => s.honda(null)], 'viento fuera': [s => s.ambiente({ viento: 1 }), s => s.ambiente({ viento: 0 })], 'latido fuera': [s => s.latido(true), s => s.latido(false)] };
  sal.cortes = {};
  for (const [n, [f, h]] of Object.entries(cortes)) { const g = await graba(14, f, { 5: h }); sal.cortes[n] = { antes: +salto(g.d, 1, 4.95).toFixed(4), corte: +salto(g.d, 4.99, 5.3).toFixed(4), finalRms: mide(g.d, 13.5 * SR).rms }; }

  }
  // Contexto real (en página limpia): actividad intensa y recuento de nodos
  if (vivo) {
    vivos.clear(); const s = creaSonido(); for (const k of ['paso', 'impacto', 'metal']) s[k](); s.honda(.5); // antes de activar: sin efecto ni error
    const t0 = performance.now(); let peor = 0, ant = t0, sigue = true; (function l() { const t = performance.now(); peor = Math.max(peor, t - ant); ant = t; if (sigue) setTimeout(l, 0); })();
    s.ambiente({ viento: .5, arroyo: .5 }); sal.activado = await s.activa(); while (s.estado().faltan > 0 && performance.now() - t0 < 30000) await espera(50);
    sal.preparaMs = Math.round(performance.now() - t0); sal.peorBloqueoMs = Math.round(peor); sigue = false; sal.pendientes = s.estado().capas.length === 2; s.ambiente({ viento: 0, arroyo: 0 }); await espera(3200); const base = vivos.size;
    for (let i = 0; i < 240; i++) { s.paso(['tierra', 'piedra', 'agua', 'hierba'][i % 4], .5, 0); s.honda((i % 60) / 60); s.respira((i % 50) / 50); if (i % 8 === 0) { s.metal(.5); s.arpa(i % 12); s.piedra(); } if (i === 40) s.musica('tension'); if (i === 120) s.musica('triunfo'); if (i % 40 === 0) s.ambiente({ viento: i % 80 ? 1 : 0, arroyo: .5, multitud: .3, aves: .4 }); await espera(16); }
    sal.maxVoces = s.estado().voces; s.suelta(); s.respira(0); s.musica(null); s.ambiente({ viento: 0, arroyo: 0, multitud: 0, aves: 0 }); await espera(9500);
    sal.fuga = { base, final: vivos.size, estado: s.estado() }; s.cierra(); s.paso('tierra', 1, 0); s.musica('calma');
  }
  if (vivo) return sal;
  // Sin WebAudio y con argumentos absurdos no debe fallar nada
  const todo = s => { for (const x of [undefined, null, NaN, -3, 99, 'x', {}]) { s.ambiente(x); s.ambiente({ viento: x }); s.paso(x, x, x); s.honda(x); s.metal(x); s.vitoreo(x); s.grito(x); s.respira(x); s.arpa(x); s.latido(x); s.musica(x); s.silencio(x); } s.suelta(); s.impacto(); s.piedra(); s.agua(); s.cuerno(); s.caida(); s.ovejas(); };
  try { const c = new OfflineAudioContext(2, SR, SR), s = creaSonido({ contexto: c }); todo(s); const b = await c.startRendering(); sal.absurdos = mide([b.getChannelData(0), b.getChannelData(1)]).nan === 0; } catch (e) { sal.absurdos = String(e); }
  const A = window.AudioContext; window.AudioContext = window.webkitAudioContext = undefined;
  try { const s = creaSonido(); sal.sinAudio = (await s.activa()) === false; todo(s); s.cierra(); } catch (e) { sal.sinAudio = String(e); }
  window.AudioContext = function () { throw new Error('denegado'); };
  try { const s = creaSonido(); sal.audioDenegado = (await s.activa()) === false; todo(s); } catch (e) { sal.audioDenegado = String(e); }
  window.AudioContext = A; return sal;
}

(async () => {
  await new Promise((s, n) => srv.once('error', n).listen(puerto, '127.0.0.1', s));
  const nav = await pw.chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); let mal = 0;
  const ok = (c, t) => { if (!c) mal++; console.log((c ? 'bien  ' : 'FALLO ') + t); };
  try {
    const err = []; const r = {}; for (const vivo of [false, true]) { const p = await nav.newPage(); p.on('pageerror', e => err.push(String(e))); p.on('console', m => ['error', 'warning'].includes(m.type()) && !/favicon|404/.test(m.text()) && err.push(m.text()));
    await p.goto(`http://127.0.0.1:${puerto}/prueba-sonido`); const x = await p.evaluate(enPagina, vivo); for (const k in x) if (!(k in r) || vivo && ['activado', 'fuga', 'pendientes'].includes(k)) r[k] = x[k]; await p.close(); }
    for (const [n, m] of Object.entries(r.casos)) ok(!m.nan && m.pico <= .98 && m.rms > 1e-4, `${n.padEnd(18)} pico ${m.pico.toFixed(3)}  rms ${m.rms.toFixed(4)}  centroide ${m.centroide} Hz  NaN ${m.nan}`);
    for (const m of r.honda) ok(!m.nan && m.pico <= .98 && m.rms > 1e-4, `honda ${String(m.v).padEnd(5)} pico ${m.pico.toFixed(3)}  rms ${m.rms.toFixed(4)}  centroide ${m.centroide} Hz`);
    ok(r.honda.every((m, i) => !i || m.centroide > r.honda[i - 1].centroide), 'honda: el centroide crece con la velocidad');
    ok(r.cola.pico < 1e-3 && r.vocesFinal === 0, `cola en silencio (${r.cola.pico}) y voces vivas ${r.vocesFinal}`);
    for (const [n, c] of Object.entries(r.cortes)) ok(c.corte <= c.antes * 1.25 + .002 && c.finalRms < 1e-3, `corte «${n}»: salto ${c.corte} (antes ${c.antes}), rms final ${c.finalRms}`);
    ok(r.activado === true && r.pendientes, `contexto real activo; muestras listas en ${r.preparaMs} ms, bloqueo máximo ${r.peorBloqueoMs} ms`);
    ok(r.fuga.final <= r.fuga.base && r.fuga.estado.voces === 0 && !r.fuga.estado.capas.length, `sin fugas: nodos ${r.fuga.base} -> ${r.fuga.final}, voces ${r.fuga.estado.voces}`);
    ok(r.absurdos === true, 'argumentos absurdos: ' + r.absurdos); ok(r.sinAudio === true, 'sin AudioContext: ' + r.sinAudio); ok(r.audioDenegado === true, 'AudioContext que lanza error: ' + r.audioDenegado);
    ok(!err.length, 'consola limpia ' + err.join(' | '));
  } finally { await nav.close(); srv.close(); }
  console.log(mal ? `${mal} fallos` : 'Todo correcto (medido, no escuchado)'); process.exitCode = mal ? 1 : 0;
})().catch(e => { console.error(e); process.exit(1); });
