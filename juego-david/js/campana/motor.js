// Motor de misiones: una lista de pasos. El punto de control es el número de paso, así que los hechos no se pierden ni se repiten.
import { P, formas, malla, pieza, polvo, caminar, mirar } from '../figuras.js';
import { hacerMundo, actor } from './mundos.js';
import { PASOS } from './pasos.js';

/** Hechos ya cumplidos al llegar a un paso: se deducen del guion, no se guardan aparte. */
export const hechosHasta = (guion, paso) => guion.slice(0, paso).flatMap((s) => (s.h === undefined ? [] : [].concat(s.h)));

export function crearMision(j, mis, guion, { desde = 0, ajustes, alPaso, alFin }) {
  const k = { j, son: j.son, hud: j.hud, aj: ajustes, gente: new Map(), cola: [], e: null, m: null, yo: null, t: 0, panel: document.querySelector('#panel'), mano: { abajo: false, soltado: false, cancela: false }, camara: null, chispas: null }; let i = -1; let act = null; let como = null; let toggle = false; let fin = false; let foco = null; let rotulo = ''; let cancela = false; const n = mis.id; const lleva = new Set();
  const btnCancela = document.querySelector('#cancela'); btnCancela.onpointerdown = (ev) => { ev.preventDefault(); cancela = true; }; const tecla = (ev) => { if (ev.key.toLowerCase() === 'x') cancela = true; }; addEventListener('keydown', tecla);
  const cosaGrande = () => ['arca', 'carroarca'].includes(k.cola[0]?.f.userData.tipo); const sitio = (m) => (cosaGrande() ? (m === 0 ? [0, 3.6] : [m % 2 ? -0.75 : 0.75, m < 3 ? 2.1 : 5.1]) : [(((m + 1) % 3) - 1) * 1.1, 1.3 + Math.floor((m + 1) / 3) * 1.1]);
  /** Exigencia del paso: 0 es el nivel Sereno. Crece de la misión 01 a la 50 y baja un poco con cada fallo del mismo paso. */
  const base = () => (ajustes.precision ? 0 : [0, 0.45 + 0.55 * (n - 1) / 49, 1 + 0.4 * (n - 1) / 49][ajustes.nivel] ?? 0); k.fallos = 0; k.total = 0; k.fallo = () => { k.fallos++; k.total++; };
  k.D = () => Math.max(0, base() - Math.min(0.5, k.fallos * 0.08) * (base() > 0 ? 1 : 0)); k.va = (a, b) => a + (b - a) * k.D();
  k.crearActor = (t) => actor(t, n); k.adoptar = (id, f) => { k.e.add(f); k.gente.set(id, { f, a: null }); };
  k.punto = (a) => { if (Array.isArray(a)) return { x: a[0], z: a[1] }; const q = k.gente.get(a); if (!q) throw new Error(`Misión ${n}: falta «${a}»`); return q.f.position; };
  k.meta = (t) => j.hud.meta(t); k.marcas = (l) => j.hud.marcas(l); k.impacto = () => { if (!ajustes.quieta) j.impacto(0.12, 0.4); };
  k.control = (v) => { j.controles(v); k.panel.hidden = true; k.panel.innerHTML = ''; }; k.accion = (t) => { k.control(true); j.boton.mostrar(!!t); j.boton.texto(t); };
  k.luz = (v) => { k.e.userData.sol.intensity = 2.5 * v; };
  k.empujar = (dx, dz) => { const p = k.yo.position; const [a, b, c, d] = k.m.lim; p.x = Math.max(a, Math.min(b, p.x + dx)); p.z = Math.max(c, Math.min(d, p.z + dz)); for (const [x, z, r] of k.m.obst) { const q = Math.hypot(p.x - x, p.z - z) || 0.01; if (q < r) { p.x = x + (p.x - x) / q * r; p.z = z + (p.z - z) / q * r; } } };
  k.mover = (dt, vel = 6.4) => { const { x, y } = j.mando; const v = Math.hypot(x, y) * vel; const [a, b, c, d] = k.m.lim; const p = k.yo.position; const x0 = p.x; const z0 = p.z; k.empujar(x * vel * dt, -y * vel * dt); if (v > 0.2 && Math.hypot(p.x - x0, p.z - z0) < v * dt * 0.3 && p.x > a && p.x < b && p.z > c && p.z < d) { const s = Math.sign(x0) || 1; k.empujar(-s * vel * dt * 0.8, 0); } caminar(k.yo, dt, v); if (v > 0.4) mirar(k.yo, x, -y, dt); return v; };
  k.atras = () => k.cola.reduce((m, q) => Math.max(m, q.f.position.distanceTo(k.yo.position)), 0); k.reunir = () => k.cola.forEach((q, m) => { const [x, z] = sitio(m); q.f.position.set(k.yo.position.x + x, 0, k.yo.position.z + z); q.f.rotation.y = Math.PI; });
  const ponYo = (id, x, z) => { const p = k.yo?.position.clone(); if (k.yo) k.e.remove(k.yo); como = id; k.yo = actor(id, n); k.yo.position.set(x ?? p?.x ?? 0, 0, z ?? p?.z ?? 10); k.yo.rotation.y = Math.PI; k.e.add(k.yo); if (id === 'david') viste(); };
  /** Lo que David lleva encima se conserva al cambiar de escena o reanudar. */
  const viste = () => { const u = k.yo.userData; (u.lleva ?? []).forEach((m) => m.removeFromParent()); u.lleva = [...lleva].map((x) => { const m = LLEVA[x](); u[x === 'armadura' ? 'cuerpo' : 'brazoI'].add(m); return m; }); };
  const tira = () => { if (!k.e) return; k.e.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); o.shadow?.map?.dispose(); }); };
  /** Deja el mundo como el guion lo pide en este paso; `ya` lo hace sin animar, para reanudar. */
  function aplicar(s, ya) {
    if (s.luz && !s.mundo) { const viejo = k.e; const m = hacerMundo(k.m.tipo, s.luz); m.tipo = k.m.tipo; m.luz = s.luz; for (const f of [k.yo, ...k.cola.map((q) => q.f), ...[...k.gente.values()].map((q) => q.f)]) m.e.add(f); k.e = viejo; tira(); k.m = m; k.e = m.e; k.chispas = polvo(k.e); if (!ya) j.transicion(); } if (s.mundo) { tira(); k.m = hacerMundo(s.mundo, s.luz); k.m.tipo = s.mundo; k.m.luz = s.luz; k.e = k.m.e; k.gente.clear(); k.cola = []; k.yo = null; k.chispas = polvo(k.e); foco = null; ponYo(s.como ?? 'david', ...(s.en ?? (s.t === 'MANO' ? s.sitio : null) ?? [0, 10])); if (!ya) j.transicion(); j.corte(); } else { if (s.como && s.como !== como) ponYo(s.como, ...(s.en ?? [])); else if (s.en) k.yo.position.set(s.en[0], 0, s.en[1]); }
    for (const [id, x, z, g] of s.pon ?? []) { const f = actor(id, n); f.position.set(x, 0, z); f.rotation.y = g ?? 0; k.e.add(f); k.gente.set(id, { f, a: null }); if (s.pose?.[id] === 'sentado' && f.userData.piernaI) { f.userData.sentado = true; } if (s.pose?.[id] === 'tendido') { f.rotation.order = 'YXZ'; f.rotation.x = -1.45; f.position.y = 0.3; f.userData.tendido = true; } }
    for (const id of s.quita ?? []) { const q = k.gente.get(id); if (q) { k.e.remove(q.f); k.gente.delete(id); if (foco === id) foco = null; } }
    for (const [id, x, z] of s.mueve ?? []) { const q = k.gente.get(id); if (!q) throw new Error(`Misión ${n}: no está «${id}»`); if (ya) q.f.position.set(x, 0, z); else q.a = [x, z]; }
    if (s.como || s.mundo) rotulo = s.quienEs ?? ''; for (const id of s.cae ?? []) { const f = k.gente.get(id).f; f.rotation.order = 'YXZ'; f.rotation.x = 1.5; f.position.y = 0.25; f.userData.tendido = true; }
    if (s.t === 'N' && s.cara) k.yo.rotation.y = 0;
    if (s.lleva !== undefined) { lleva.clear(); for (const x of s.lleva) lleva.add(x); if (como === 'david') viste(); }
    if (s.con !== undefined) { for (const q of k.cola) k.e.remove(q.f); k.cola = []; for (const [que, cuantos] of !s.con ? [] : Array.isArray(s.con[0]) ? s.con : [s.con]) for (let c = 0; c < cuantos; c++) { const f = actor(`${que}${c}`, n); k.e.add(f); k.cola.push({ f, v: 0 }); } k.reunir(); }
    if (ya && s.a && ['IR', 'MARCHA', 'SIGILO', 'ESQUIVA'].includes(s.t)) { const d = k.punto(s.a); k.yo.position.set(d.x, 0, d.z + (Array.isArray(s.a) ? 0 : 1.8)); k.reunir(); }
    if (s.mira !== undefined) foco = s.mira; else if (s.t !== 'N') foco = null;
  }
  function entra(m) { act?.quitar?.(); act = null; i = m; k.fallos = 0; delete document.body.dataset.calma; j.hud.limpiar(); k.camara = null; toggle = false; if (i >= guion.length) { fin = true; k.control(false); alFin(hechosHasta(guion, guion.length)); return; } const s = guion[i]; if (s.silencio || s.duelo) document.body.dataset.calma = 1; aplicar(s, false); j.hud.quien(`Misión ${String(n).padStart(2, '0')} de 50${como === 'david' && !rotulo ? '' : `. ${`Controlas a ${rotulo || nombre(como)}`.replace(" a el ", " al ")}`}`); alPaso(i); j.ambiente(k.m.luz, !(s.oido || s.duelo || s.silencio || CALLA.has(s.t))); act = PASOS[s.t](k, s); k.act = act; j.boton.recien = j.boton.soltado = false; }
  const nombre = (id) => QUIEN[id.replace(/\d+$/, '')] ?? 'otro personaje';
  for (let m = 0; m < desde; m++) aplicar(guion[m], true); entra(desde);
  return { get escena() { return k.e; }, sinPalanca: false, prueba: { k, get i() { return i; }, get act() { return act; }, get fin() { return fin; }, guion, entra, get como() { return como; } },
    quitar() { act?.quitar?.(); delete document.body.dataset.calma; removeEventListener('keydown', tecla); btnCancela.hidden = true; k.panel.hidden = true; k.panel.innerHTML = ''; },
    paso(dt) {
      if (fin || !act) return; k.t += dt; const b = j.boton; if (ajustes.dosPulsos) { if (b.recien) toggle = !toggle; k.mano.soltado = b.recien && !toggle; k.mano.abajo = toggle; } else { k.mano.abajo = b.abajo; k.mano.soltado = b.soltado; } k.mano.cancela = cancela; if (cancela) { toggle = false; k.mano.abajo = k.mano.soltado = false; b.cancelar?.(); } cancela = false; const s = guion[i]; btnCancela.hidden = !(k.mano.abajo && (s.t === 'HONDA' || s.t === 'MANO'));
      let fila = 0; const grande = cosaGrande(); for (const q of k.cola) { const [sx, sz] = sitio(fila); fila++; const a = q.f.position; const y = k.yo.position; const dx = y.x + sx - a.x; const dz = y.z + sz - a.z; const d = Math.hypot(dx, dz) || 1; const v = d > 0.5 ? Math.min(5.3, d * 2.2) : 0; q.v += (v - q.v) * Math.min(1, dt * 5); a.x += dx / d * q.v * dt; a.z += dz / d * q.v * dt; if (q.v > 0.3) mirar(q.f, grande ? 0 : dx, grande ? -1 : dz, dt, 6); if (q.f.userData.bicho || q.f.userData.cosa) a.y = q.v > 0.6 ? Math.abs(Math.sin(k.t * 9 + fila)) * 0.1 : 0; else caminar(q.f, dt, q.v); }
      for (const q of k.gente.values()) { const u = q.f.userData; const a = q.f.position; if (q.a) { const dx = q.a[0] - a.x; const dz = q.a[1] - a.z; const d = Math.hypot(dx, dz); if (d < 0.15) { q.a = null; } else { const v = Math.min(4.2, d * 3); a.x += dx / d * v * dt; a.z += dz / d * v * dt; mirar(q.f, dx, dz, dt, 7); if (!u.cosa && !u.bicho) caminar(q.f, dt, v); } } else if (!u.cosa && !u.bicho && !u.tendido) { caminar(q.f, dt, 0); if (u.sentado) { u.piernaI.rotation.x = u.piernaD.rotation.x = -1.35; a.y = 0.65; } if (u.tipo !== 'goliat' && a.distanceTo(k.yo.position) < 7) mirar(q.f, k.yo.position.x - a.x, k.yo.position.z - a.z, dt, 2.5); } }
      const listo = act.paso(dt); k.chispas.paso(dt); if (k.m.agua) k.m.agua.position.y = 0.07 + Math.sin(k.t * 1.5) * 0.03;
      if (k.camara) k.camara(); else { const p = k.yo.position; const f = foco ? k.punto(foco) : null; const x = f ? (f.x * 0.65 + p.x * 0.35) : p.x * 0.85; const z = f ? (f.z * 0.65 + p.z * 0.35) : p.z; const c = k.m.cam; const cerca = s.cerca ? 0.55 : 1; j.seguir(x, 1.1 + p.y * 0.5, z - 1.6, [0, c[1] * cerca, c[2] * cerca], dt, ajustes.quieta ? 9 : 4); k.e.userData.enfocar(p.x, p.z - 4); }
      if (listo) entra(i + 1);
    } };
}
const LLEVA = {
  armadura: () => { const m = malla([pieza(formas.torno([[0.44, 0.5], [0.46, 0.85], [0.42, 1.25], [0.2, 1.42]], 12), P.bronce), pieza(formas.torno([[0.36, 1.66], [0.36, 1.9], [0.001, 2.14]], 12), P.bronce)]); m.position.y = 0.05; return m; },
  cayado: () => malla([pieza(formas.tubo(0.035, 0.035, 2, 6), P.barro, [0, -0.5, 0.12])]), tela: () => malla([pieza(formas.caja(0.4, 0.04, 0.34), P.granada, [0, -0.66, 0.1])]),
};
/** Pasos en los que hay que oír: la música se aparta. */
const CALLA = new Set(['CUERDAS', 'COMPAS', 'ESPERA', 'MIRA', 'JUNTA', 'CUERDA', 'VELA']);
const QUIEN = { abigail: 'Abigail', joab: 'Joab', abisai: 'Abisai', betsabe: 'Betsabé', rizpa: 'Rizpa', soldado: 'los valientes de Jabes', muchacho: 'los mensajeros', siervo: 'los valientes', levita: 'la comitiva', saul: 'Saúl', atalaya: 'el atalaya', urias: 'Urías', anciano: 'el atalaya', filisteo: 'los filisteos', amalecita: 'los hermanos Recab y Baana', absalon: 'Absalón' };
