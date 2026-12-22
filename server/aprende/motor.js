// Motor de apoyo diagnóstico. Todo corre en este servidor: ninguna nota sale de aquí.
//  1) Guía inicial de señales (útil desde el primer día).
//  2) Aprendizaje: compara con los casos que el consultorio ya CONFIRMÓ.
//  3) Lo descartado baja la confianza en la guía para ese diagnóstico.
import { GUIA, RIESGOS } from './guia.js';
import { normalizar, buscar, citar, terminos, riesgoNegado, buscarFrase } from './texto.js';

export const MIN_CASOS = 3; // pacientes confirmados antes de que un diagnóstico "aprenda"
const SENALES_PLENAS = 0.75;
const clave = (d) => d.codigo.toUpperCase().trim();

export function analizarRiesgos(notas) {
  const out = [];
  for (const [nombre, exp] of RIESGOS) {
    const citas = [];
    for (const n of notas) {
      const norm = normalizar(n.texto);
      const texto = n.texto.normalize('NFC');
      for (const h of buscar(norm, exp, riesgoNegado)) citas.push({ fecha: n.fecha, texto: citar(texto, h.pos, h.fin), negado: h.negado });
    }
    if (!citas.length) continue;
    const activas = citas.filter((c) => !c.negado);
    // Lo negado también se muestra: un lector automático puede equivocarse.
    out.push({ nombre, activo: activas.length > 0, citas: (activas.length ? activas : citas).slice(-3) });
  }
  return out.sort((a, b) => b.activo - a.activo);
}

const TOPE_EXTRA = 2; // lo leído en internet ayuda, pero nunca basta para sugerir

function senalesGuia(notas, extra) {
  const preparadas = notas.map((n) => ({ ...n, texto: n.texto.normalize('NFC'), norm: normalizar(n.texto) }));
  return GUIA.map((d) => {
    const halladas = []; const faltan = []; let suma = 0; let total = 0;
    d.s.forEach(([nombre, peso, exp], i) => {
      total += peso;
      let cita = null;
      for (const n of preparadas) {
        const h = buscar(n.norm, exp).find((x) => !x.negado);
        if (h) cita = { fecha: n.fecha, texto: citar(n.texto, h.pos, h.fin) };
      }
      if (cita) { suma += peso; halladas.push({ nombre, principal: i === 0, peso, ...cita }); } else faltan.push(nombre);
    });
    const base = suma; let ayuda = 0;
    for (const x of extra.get(clave(d)) || []) {
      for (const n of preparadas) {
        const e = buscarFrase(n.norm, x.clave);
        if (!e) continue;
        halladas.push({ nombre: x.nombre, peso: 1, origen: x.fuente, fecha: n.fecha, texto: citar(n.texto, e.pos, e.fin) });
        ayuda++; break;
      }
    }
    if (base > 0) suma += Math.min(TOPE_EXTRA, ayuda);
    return { ...d, base, puntos: Math.min(1, suma / (total * SENALES_PLENAS)), suma, halladas, faltan };
  });
}

function vector(texto, idf) {
  const v = new Map(); let norma = 0;
  for (const [t, { n }] of terminos(texto)) {
    const peso = idf.get(t);
    if (!peso) continue;
    const x = (1 + Math.log(n)) * peso;
    v.set(t, x); norma += x * x;
  }
  norma = Math.sqrt(norma) || 1;
  for (const [t, x] of v) v.set(t, x / norma);
  return v;
}

/** casos: [{ paciente, texto, diagnosticos:[{codigo,nombre}], descartados:[{codigo}] }] */
export function entrenar(casos) {
  const utiles = casos.filter((c) => c.texto.trim() && c.diagnosticos.length);
  const df = new Map();
  for (const c of utiles) for (const t of terminos(c.texto).keys()) df.set(t, (df.get(t) || 0) + 1);
  const idf = new Map();
  // Un término visto en un solo paciente (p. ej. un nombre propio) nunca entra al modelo.
  for (const [t, n] of df) if (n >= 2) idf.set(t, Math.log(1 + utiles.length / n));

  const grupos = new Map(); const reacciones = new Map();
  const cuenta = (k) => { if (!reacciones.has(k)) reacciones.set(k, { si: 0, no: 0 }); return reacciones.get(k); };
  const vectores = utiles.map((c) => vector(c.texto, idf));
  utiles.forEach((c, i) => {
    for (const d of c.diagnosticos) {
      const k = clave(d);
      if (!grupos.has(k)) grupos.set(k, { codigo: d.codigo, nombre: d.nombre, idx: new Set() });
      grupos.get(k).idx.add(i);
    }
  });
  for (const c of casos) {
    for (const d of c.diagnosticos) cuenta(clave(d)).si++;
    for (const d of c.descartados || []) cuenta(clave(d)).no++;
  }
  const perfiles = [];
  // Hace falta contraste: con un solo diagnóstico confirmado no hay nada que distinguir.
  if (grupos.size >= 2) {
    for (const g of grupos.values()) {
      if (g.idx.size < MIN_CASOS) continue;
      const p = new Map(); const dentro = g.idx.size; const fuera = vectores.length - dentro;
      vectores.forEach((v, i) => {
        const w = g.idx.has(i) ? 1 / dentro : fuera ? -0.6 / fuera : 0;
        for (const [t, x] of v) p.set(t, (p.get(t) || 0) + w * x);
      });
      let norma = 0;
      for (const [t, x] of p) { if (x <= 0.005) p.delete(t); else norma += x * x; }
      norma = Math.sqrt(norma) || 1;
      for (const [t, x] of p) p.set(t, x / norma);
      perfiles.push({ codigo: g.codigo, nombre: g.nombre, casos: dentro, pesos: p });
    }
  }
  return { idf, perfiles, reacciones, total: utiles.length };
}

const nivel = (p) => (p >= 0.6 ? 'alta' : p >= 0.35 ? 'media' : 'baja');

export function sugerir(notas, modelo, { excluir = [], max = 5, extra = new Map() } = {}) {
  const fuera = new Set(excluir.map((c) => c.toUpperCase().trim()));
  const mapa = new Map();
  for (const g of senalesGuia(notas, extra)) {
    const r = modelo.reacciones.get(clave(g)) || { si: 0, no: 0 };
    const confianza = (r.si + 4) / (r.si + r.no + 4);
    mapa.set(clave(g), {
      codigo: g.codigo, nombre: g.nombre, guia: g.puntos * confianza, aprendido: 0,
      // Sin una señal específica del diagnóstico, varios síntomas comunes no bastan.
      suficiente: g.base >= 3 && g.halladas.some((h) => h.peso >= 2.5),
      senales: g.halladas.map(({ nombre, fecha, texto, origen }) => ({ nombre, fecha, texto, origen })),
      explorar: g.faltan, casos: 0, palabras: [],
    });
  }
  const texto = notas.map((n) => n.texto.normalize('NFC')).join('\n');
  const v = vector(texto, modelo.idf);
  const palabra = terminos(texto);
  for (const p of modelo.perfiles) {
    let cos = 0; const aportes = [];
    for (const [t, x] of v) { const w = p.pesos.get(t); if (w) { cos += x * w; aportes.push([t, x * w]); } }
    if (aportes.length < 3) continue; // una coincidencia suelta no es un parecido
    const k = clave(p);
    const e = mapa.get(k) || { codigo: p.codigo, nombre: p.nombre, guia: 0, senales: [], explorar: [], suficiente: false };
    const parecido = Math.min(1, cos / 0.6);
    e.aprendido = parecido * Math.min(0.8, p.casos / (p.casos + 5));
    e.suficiente ||= e.aprendido >= 0.2;
    e.casos = p.casos;
    e.palabras = aportes.sort((a, b) => b[1] - a[1]).slice(0, 6).map(([t]) => palabra.get(t).palabra);
    mapa.set(k, e);
  }
  return [...mapa.entries()]
    .filter(([k, e]) => !fuera.has(k) && e.suficiente)
    .map(([, { suficiente, guia, aprendido, ...e }]) => {
      const puntos = 1 - (1 - guia) * (1 - aprendido);
      return { ...e, puntos, coincidencia: nivel(puntos), aprendido: aprendido > 0.05 };
    })
    .sort((a, b) => b.puntos - a.puntos)
    .slice(0, max);
}

/** Acierto medido honestamente: cada caso se evalúa con un modelo que nunca lo vio. */
export function evaluar(casos, max = 80, extra = new Map()) {
  const utiles = casos.filter((c) => c.texto.trim() && c.diagnosticos.length);
  const muestra = utiles.slice(-max);
  if (muestra.length < 10) return { evaluados: 0, faltan: 10 - muestra.length };
  const vacio = entrenar([]);
  let soloGuia = 0; let conAprendizaje = 0;
  for (const c of muestra) {
    const notas = [{ fecha: '', texto: c.texto }];
    const real = new Set(c.diagnosticos.map(clave));
    const acierta = (m) => sugerir(notas, m, { max: 3, extra }).some((s) => real.has(clave(s)));
    if (acierta(vacio)) soloGuia++;
    if (acierta(entrenar(casos.filter((x) => x !== c)))) conAprendizaje++;
  }
  return { evaluados: muestra.length, soloGuia: soloGuia / muestra.length, conAprendizaje: conAprendizaje / muestra.length };
}
