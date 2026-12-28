import test from 'node:test';
import assert from 'node:assert/strict';
import { Salud, REGIONES, SALUDABLE, LESIONADO, REDUCIDO, INCAPACITADO, ELIMINADO } from '../web/js/nucleo/salud.js';
import { parametrosMarcha, pie } from '../web/js/nucleo/marcha.js';
import { Rejilla } from '../web/js/nucleo/ruta.js';
import { decidir } from '../web/js/nucleo/decision.js';
import { Mision, ROLES, rol, PUNTOS, nivel, xpDeNivel } from '../web/js/nucleo/mision.js';

test('recorre los cinco estados', () => {
  const s = new Salud(); assert.equal(s.estado, SALUDABLE);
  s.recibir('brazoI', 30); assert.equal(s.estado, LESIONADO);
  s.recibir('piernaD', 60); assert.equal(s.estado, REDUCIDO);
  s.recibir('torso', 60); s.recibir('torso', 60); assert.equal(s.estado, INCAPACITADO);
  s.paso(61); assert.equal(s.estado, ELIMINADO);
});
test('cada región afecta lo suyo y no lo demás', () => {
  const con = (k) => { const s = new Salud(); s.recibir(k, 60); s.conmocion = 0; return s.capacidades(); };
  const sano = new Salud().capacidades();
  assert.ok(con('piernaI').velocidad < sano.velocidad && con('piernaI').manejo === sano.manejo);
  assert.ok(con('piernaI').cojeraI > 0 && con('piernaI').cojeraD === 0);
  assert.ok(con('manoI').manejo < sano.manejo && con('manoI').velocidad === sano.velocidad);
  assert.ok(con('brazoD').temblor > sano.temblor);
  assert.ok(con('cabeza') && con('torso').respiracion > sano.respiracion);
});
test('sin manos útiles no se puede interactuar', () => {
  const s = new Salud(); s.recibir('manoI', 60); assert.ok(s.capacidades().puedeInteractuar);
  s.recibir('manoD', 60); assert.ok(!s.capacidades().puedeInteractuar);
});
test('un golpe vital crítico elimina; uno en la pierna no', () => {
  const a = new Salud(); a.recibir('cabeza', 60); assert.equal(a.estado, ELIMINADO);
  const b = new Salud(); b.recibir('piernaI', 90); assert.ok(b.activo);
});
test('la asistencia recupera solo en parte y el botiquín ayuda más', () => {
  const caer = () => { const s = new Salud(); s.recibir('torso', 60); s.recibir('torso', 60); return s; };
  const a = caer(), b = caer(); assert.ok(a.levantar(false) && b.levantar(true));
  assert.ok(a.r.torso < b.r.torso && b.r.torso < 100);
  for (let i = 0; i < 9; i++) b.usarBotiquin();
  assert.ok(b.r.torso < 100, 'la lesión grave deja huella'); assert.ok(!b.usarBotiquin());
  assert.ok(!new Salud().levantar());
});
test('daño inválido se ignora y los valores quedan en rango', () => {
  const s = new Salud(); s.recibir('nariz', 50); s.recibir('torso', -5); s.recibir('torso', NaN); assert.equal(s.estado, SALUDABLE);
  for (let i = 0; i < 300; i++) {
    const q = new Salud(); for (let j = 0; j < 8; j++) q.recibir(REGIONES[(i * 7 + j * 3) % 8], (i * 13 + j * 11) % 40);
    for (const [k, v] of Object.entries(q.capacidades())) if (typeof v === 'number' && k !== 'manosUtiles') assert.ok(v >= 0 && v <= 1, k + v);
  }
});
test('fatiga: correr cansa, descansar recupera', () => {
  const s = new Salud(); for (let i = 0; i < 200; i++) s.paso(0.1, 1); assert.ok(!s.capacidades().puedeCorrer);
  for (let i = 0; i < 200; i++) s.paso(0.1, 0); assert.equal(s.fatiga, 0);
});
test('marcha: sana simétrica, lesionada asimétrica', () => {
  const s = new Salud(); let m = parametrosMarcha(s.capacidades(), 1.6); assert.equal(m.apoyoI, m.apoyoD); assert.equal(m.caida, 0);
  s.recibir('piernaI', 60); m = parametrosMarcha(s.capacidades(), 1.2);
  assert.ok(m.apoyoI < m.apoyoD && m.alzaI < m.alzaD && m.caida < 0);
});
test('marcha: el pie apoyado no patina y no hay saltos', () => {
  for (const herida of [0, 60]) for (const v of [0.8, 1.6, 4]) {
    const s = new Salud(); if (herida) s.recibir('piernaD', herida); const m = parametrosMarcha(s.capacidades(), v);
    for (const [ap, al] of [[m.apoyoI, m.alzaI], [m.apoyoD, m.alzaD]]) {
      let mundo = null, prev = null;
      for (let t = 0; t <= m.ciclo * 1.5; t += 0.002) {
        const p = pie(t / m.ciclo, ap, al, v, m.ciclo), x = p.adelante + v * t;
        if (p.apoyado && mundo !== null && prev.apoyado) assert.ok(Math.abs(x - mundo) < 1e-6);
        if (prev) assert.ok(Math.abs(p.adelante - prev.adelante) < 0.05 && Math.abs(p.alto - prev.alto) < 0.02);
        mundo = x; prev = p;
      }
    }
  }
});
test('ruta: rodea un muro y devuelve null si está cerrado', () => {
  const g = new Rejilla(20, 0.5, (x, z) => Math.abs(x) < 0.5 && z < 6);
  const r = g.buscar(-5, 0, 5, 0); assert.ok(r.length > 2 && Math.max(...r.map((p) => p[1])) > 5.5);
  for (let i = 1; i < r.length; i++) assert.ok(g.recta(...r[i - 1], ...r[i]));
  assert.equal(new Rejilla(20, 0.5, (x) => Math.abs(x) < 0.5).buscar(-5, 0, 5, 0), null);
});
const ctx = (x) => ({ vitalidad: 1, cargador: 30, capacidad: 30, reserva: 60, botiquines: 1, manos: 2, blancoVisible: false, blancoDist: 99, memoria: 99, caidoDist: null, sonido: null, cubierto: false, bajoFuego: false, orden: false, ...x });
test('IA: decide según contexto y estado físico', () => {
  assert.equal(decidir(ctx()).accion, 'objetivo');
  assert.equal(decidir(ctx({ blancoVisible: true, memoria: 0, blancoDist: 15 })).accion, 'atacar');
  assert.equal(decidir(ctx({ blancoVisible: true, memoria: 0, blancoDist: 15, vitalidad: 0.35, bajoFuego: true })).accion, 'cubrirse');
  assert.equal(decidir(ctx({ caidoDist: 6 })).accion, 'asistir');
  assert.notEqual(decidir(ctx({ caidoDist: 6, manos: 0 })).accion, 'asistir');
  assert.equal(decidir(ctx({ sonido: 10 })).accion, 'investigar');
  assert.equal(decidir(ctx({ cargador: 0 })).accion, 'recargar');
  assert.equal(decidir(ctx({ cargador: 0, reserva: 0 })).accion, 'pedirMunicion');
  assert.equal(decidir(ctx({ vitalidad: 0.5 })).accion, 'curarse');
});
const N = [{ x: 0, z: 0 }, { x: 1, z: 1 }, { x: 2, z: 2 }];
test('misión: dos núcleos y salir juntos gana', () => {
  const m = new Mision({ nucleos: N }); const p = { presentes: 3, vivos: 3 };
  m.paso(20, p); assert.equal(m.fin, null, 'sin núcleos no hay extracción');
  for (const n of m.nucleos.slice(0, 2)) while (!m.extraer(n, 'alfa', 0.5));
  assert.ok(!m.extraer(m.nucleos[0], 'rival', 99), 'un núcleo asegurado no se roba');
  while (!m.fin) m.paso(0.5, p); assert.ok(m.fin.ganada); assert.equal(m.conteo.extraido, 3);
});
test('misión: se pierde si el rival asegura dos', () => {
  const m = new Mision({ nucleos: N }); m.extraer(m.nucleos[0], 'rival', 99); m.extraer(m.nucleos[1], 'rival', 99);
  m.paso(0.1, { presentes: 0, vivos: 3 }); assert.equal(m.fin.ganada, false);
});
test('cada evento ocurre una sola vez', () => {
  const m = new Mision({ nucleos: N }), v = []; for (let i = 0; i < 400; i++) v.push(...m.paso(1, { presentes: 0, vivos: 3 }));
  assert.deepEqual(v.sort(), ['apagon', 'refuerzo', 'tormenta']);
});
test('cooperar vale más que eliminar a todo el equipo rival', () => {
  assert.ok(PUNTOS.nucleo * 2 + PUNTOS.extraido * 3 > PUNTOS.eliminacion * 8 * 5);
  assert.ok(PUNTOS.asistencia > PUNTOS.eliminacion * 5);
});
test('todo rol tiene al menos una ventaja y una limitación numérica', () => {
  const inversas = new Set(['sigilo', 'dispersion']), base = rol('nadie');
  for (const id in ROLES) { let mas = 0, menos = 0; for (const k in base) { const d = (ROLES[id][k] ?? base[k]) - base[k]; if (d) ((d > 0) !== inversas.has(k) ? mas++ : menos++); } assert.ok(mas && menos, id); }
});
test('niveles', () => { assert.equal(nivel(0), 1); for (const n of [2, 5, 9]) assert.equal(nivel(xpDeNivel(n)), n); });
