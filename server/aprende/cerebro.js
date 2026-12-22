// "Cerebro": lee cada día fuentes oficiales sobre los diagnósticos.
// - Solo salen nombres de diagnósticos. NUNCA sale nada de un paciente.
// - Lo leído se guarda como biblioteca con su enlace.
// - Las señales nuevas quedan PENDIENTES: no influyen hasta que un psicólogo las aprueba.
import { GUIA } from './guia.js';
import { normalizar, raicesFrase } from './texto.js';
import { huella, nuevoId } from '../cifrado.js';

const DIA = 24 * 3600_000;
const HOSTS = new Set(['wsearch.nlm.nih.gov', 'eutils.ncbi.nlm.nih.gov']);

// código: [búsqueda en MedlinePlus en español, título esperado (sin acentos), búsqueda en PubMed]
export const TEMAS = {
  'F32.9': ['depresion', /^depresion/, 'depressive disorder, major'],
  'F34.1': ['distimia', /distimi|depresi(?:on|vo) persistente/, 'dysthymic disorder'],
  'F41.1': ['ansiedad', /ansiedad/, 'generalized anxiety disorder'],
  'F41.0': ['trastorno de panico', /panico/, 'panic disorder'],
  'F40.10': ['ansiedad social', /social/, 'phobia, social'],
  'F40.298': ['fobias', /fobia/, 'phobia, specific'],
  'F42.2': ['trastorno obsesivo compulsivo', /obsesivo/, 'obsessive-compulsive disorder'],
  'F43.10': ['trastorno de estres postraumatico', /postraumatico/, 'stress disorders, post-traumatic'],
  'F43.20': ['trastorno de adaptacion', /adaptacion/, 'adjustment disorders'],
  'F43.81': ['duelo', /duelo/, 'prolonged grief disorder'],
  'F31.9': ['trastorno bipolar', /bipolar/, 'bipolar disorder'],
  'F29': ['psicosis', /psico(?:sis|tic)|esquizofrenia/, 'psychotic disorders'],
  'F90.9': ['deficit de atencion e hiperactividad', /atencion/, 'attention deficit disorder with hyperactivity'],
  'F84.0': ['autismo', /autis/, 'autism spectrum disorder'],
  'F50.9': ['trastornos de la alimentacion', /aliment/, 'feeding and eating disorders'],
  'F10.10': ['alcoholismo', /alcohol/, 'alcohol-related disorders'],
  'F19.10': ['consumo de drogas', /droga|sustancia/, 'substance-related disorders'],
  'F51.01': ['insomnio', /insomnio/, 'sleep initiation and maintenance disorders'],
  'F60.3': ['trastorno limite de la personalidad', /personalidad/, 'borderline personality disorder'],
  'Z63.0': ['problemas de pareja', /pareja|matrimoni/, 'couples therapy'],
};

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', uuml: 'ü', iquest: '¿' };
const entidades = (s) => s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (t, e) => {
  if (e[0] !== '#') return ENT[e] ?? t;
  const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1));
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
});
export const limpiar = (html) => entidades(html.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();

/** Respuesta XML de MedlinePlus -> [{ titulo, url, html }] */
export function leerMedline(xml) {
  return [...xml.matchAll(/<document\b[^>]*\burl="([^"]+)"[^>]*>([\s\S]*?)<\/document>/g)].map(([, url, cuerpo]) => {
    const c = (n) => entidades(new RegExp(`<content name="${n}">([\\s\\S]*?)</content>`, 'i').exec(cuerpo)?.[1] ?? '');
    return { url: entidades(url), titulo: limpiar(c('title')), html: c('FullSummary') };
  }).filter((d) => /^https:\/\/(?:www\.)?medlineplus\.gov\//.test(d.url) && d.titulo && d.html);
}

/** Elementos de lista que siguen a una frase que habla de síntomas o señales. */
export function extraerSenales(html) {
  const out = [];
  for (const m of html.matchAll(/<ul[^>]*>([\s\S]*?)<\/ul>/gi)) {
    // Solo la frase inmediatamente anterior: así no se toman listas de causas o tratamientos.
    const previo = normalizar(limpiar(html.slice(Math.max(0, m.index - 600), m.index)));
    const frase = previo.split(/(?<=[.?!])\s+/).slice(-2).join(' ');
    if (!/sintoma|senal|signo/.test(frase) || /tratamiento|causa|diagnostic|efectos? secundari/.test(frase)) continue;
    for (const [, li] of m[1].matchAll(/<li[^>]*>([\s\S]*?)(?=<li|<\/li>|$)/gi)) {
      const t = limpiar(li).replace(/[.;,:]+$/, '');
      if (t.length >= 5 && t.length <= 110) out.push(t);
    }
  }
  return [...new Set(out)];
}
const cubierta = (g, frase) => { const n = normalizar(frase); return g.s.some(([, , e]) => new RegExp(`(?<![a-z0-9])(?:${e})`).test(n)); };

async function descargarReal(url) {
  if (!HOSTS.has(new URL(url).hostname)) throw new Error('Fuente no autorizada.');
  const r = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(20_000), headers: { 'User-Agent': 'apoyo-diagnostico/0.1' } });
  if (!r.ok) throw new Error(`Respuesta ${r.status}`);
  const partes = []; let n = 0;
  for await (const p of r.body) { n += p.length; if (n > 3_000_000) throw new Error('Respuesta demasiado grande.'); partes.push(p); }
  return Buffer.concat(partes).toString('utf8');
}

export function crearCerebro(base, { descargar = descargarReal, pausa = 1000, alCambiar = () => {} } = {}) {
  const { uno, todos, ejecutar } = base;
  let leyendo = null;
  // Un reintento si el servicio pide bajar la velocidad (429) o falla un momento.
  const pedir = async (url) => {
    try { return await descargar(url); } catch (e) { if (!/Respuesta (?:429|5\d\d)/.test(e.message)) throw e; await new Promise((r) => { setTimeout(r, pausa * 4); }); return descargar(url); }
  };
  const espera = () => new Promise((r) => { setTimeout(r, pausa); });

  function guardar(codigo, fuente, d) {
    const h = huella(`${d.titulo}\n${d.resumen}`); const t = new Date().toISOString();
    const previo = uno('SELECT huella FROM biblioteca WHERE codigo = ? AND url = ?', codigo, d.url);
    if (!previo) ejecutar('INSERT INTO biblioteca VALUES (?,?,?,?,?,?,?,?)', codigo, d.url, fuente, d.titulo, d.resumen, h, t, t);
    else if (previo.huella === h) ejecutar('UPDATE biblioteca SET visto = ? WHERE codigo = ? AND url = ?', t, codigo, d.url);
    else ejecutar('UPDATE biblioteca SET titulo = ?, resumen = ?, huella = ?, visto = ?, cambiado = ? WHERE codigo = ? AND url = ?', d.titulo, d.resumen, h, t, t, codigo, d.url);
    return !previo || previo.huella !== h ? 1 : 0;
  }

  async function medline(g, [buscar, titulo]) {
    const xml = await pedir(`https://wsearch.nlm.nih.gov/ws/query?${new URLSearchParams({ db: 'healthTopicsSpanish', term: buscar, retmax: '8', tool: 'apoyo-diagnostico' })}`);
    if (!/<nlmSearchResult/.test(xml)) throw new Error('MedlinePlus respondió en un formato inesperado.');
    const d = leerMedline(xml).find((x) => titulo.test(normalizar(x.titulo)));
    if (!d) return { nuevos: 0, propuestas: 0 };
    const nuevos = guardar(g.codigo, 'MedlinePlus', { ...d, resumen: limpiar(d.html).slice(0, 600) });
    let propuestas = 0;
    for (const frase of extraerSenales(d.html)) {
      if (cubierta(g, frase) || !raicesFrase(frase)) continue;
      // UNIQUE(codigo, frase): lo ya decidido no se vuelve a proponer.
      propuestas += Number(ejecutar("INSERT OR IGNORE INTO propuestas (id, codigo, frase, fuente, url, estado, creado) VALUES (?,?,?,'MedlinePlus',?,'pendiente',?)", nuevoId(), g.codigo, frase, d.url, new Date().toISOString()).changes);
    }
    return { nuevos, propuestas };
  }
  async function pubmed(g, [, , mesh]) {
    const api = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/'; const comun = { db: 'pubmed', retmode: 'json', tool: 'apoyo-diagnostico' };
    const b = JSON.parse(await pedir(`${api}esearch.fcgi?${new URLSearchParams({ ...comun, term: `"${mesh}"[Title:~2] AND (systematic review[pt] OR practice guideline[pt]) AND (diagnosis OR symptoms)`, sort: 'pub_date', datetype: 'pdat', reldate: '365', retmax: '3' })}`));
    const ids = (b.esearchresult?.idlist ?? []).filter((x) => /^\d+$/.test(x));
    if (!ids.length) return { nuevos: 0, propuestas: 0 };
    await espera();
    const r = JSON.parse(await pedir(`${api}esummary.fcgi?${new URLSearchParams({ ...comun, id: ids.join(',') })}`)).result ?? {};
    let nuevos = 0;
    for (const id of ids) if (r[id]?.title) nuevos += guardar(g.codigo, 'PubMed', { url: `https://pubmed.ncbi.nlm.nih.gov/${id}/`, titulo: limpiar(String(r[id].title)).slice(0, 400), resumen: limpiar(`${r[id].source ?? ''}, ${r[id].pubdate ?? ''}`) });
    return { nuevos, propuestas: 0 };
  }

  async function leer() {
    const t = { nuevos: 0, propuestas: 0, bien: 0, errores: 0, error: '' };
    for (const fuente of [medline, pubmed]) {
      let seguidos = 0;
      for (const g of GUIA) {
        try { const r = await fuente(g, TEMAS[g.codigo]); t.nuevos += r.nuevos; t.propuestas += r.propuestas; t.bien++; seguidos = 0; }
        catch (e) { t.errores++; t.error = `${fuente === medline ? 'MedlinePlus' : 'PubMed'}: ${e.message}`; if (++seguidos >= 3) break; } // fuente caída: no insistir
        await espera();
      }
    }
    ejecutar('INSERT INTO lecturas VALUES (?,?,?,?,?,?)', new Date().toISOString(), t.bien, t.errores, t.nuevos, t.propuestas, t.error.slice(0, 200));
    return t;
  }

  let reloj;
  const api = {
    leer: () => (leyendo ??= leer().finally(() => { leyendo = null; })),
    leyendo: () => !!leyendo,
    /** Lectura diaria. Tras una falla total se reintenta a las 3 horas. */
    iniciar() {
      const revisar = () => {
        const u = uno('SELECT * FROM lecturas ORDER BY momento DESC LIMIT 1');
        if (!u || Date.now() - Date.parse(u.momento) >= (u.bien ? DIA : 3 * 3600_000)) api.leer().catch((e) => console.error('Cerebro:', e.message));
      };
      reloj = setInterval(revisar, 15 * 60_000); reloj.unref(); setTimeout(revisar, 5000).unref();
    },
    detener: () => clearInterval(reloj),
    /** `busqueda`: cómo lo escribiría el psicólogo en una nota (opcional). */
    decidir(id, aprobar, usuario, busqueda = null) {
      if (busqueda && !raicesFrase(busqueda)) return false;
      const r = ejecutar("UPDATE propuestas SET estado = ?, busqueda = ?, usuario = ?, decidido = ? WHERE id = ? AND estado <> ?", aprobar ? 'aprobada' : 'rechazada', busqueda, usuario, new Date().toISOString(), id, aprobar ? 'aprobada' : 'rechazada').changes;
      alCambiar();
      return !!r;
    },
    /** Señales aprobadas, listas para el motor. */
    extra() {
      const m = new Map();
      for (const p of todos("SELECT codigo, frase, busqueda, fuente FROM propuestas WHERE estado = 'aprobada'")) {
        if (!m.has(p.codigo)) m.set(p.codigo, []);
        m.get(p.codigo).push({ nombre: p.frase, fuente: p.fuente, clave: raicesFrase(p.busqueda || p.frase) });
      }
      return m;
    },
    fuentes: (codigo) => todos('SELECT titulo, url, fuente FROM biblioteca WHERE codigo = ? ORDER BY fuente, cambiado DESC LIMIT 4', codigo),
    resumen: () => ({
      leyendo: !!leyendo,
      ultima: uno('SELECT * FROM lecturas ORDER BY momento DESC LIMIT 1') ?? null,
      documentos: uno('SELECT COUNT(DISTINCT url) AS n FROM biblioteca').n,
      aprobadas: uno("SELECT COUNT(*) AS n FROM propuestas WHERE estado = 'aprobada'").n,
      propuestas: todos("SELECT id, codigo, frase, busqueda, fuente, url, estado FROM propuestas WHERE estado <> 'rechazada' ORDER BY estado DESC, codigo, frase"),
      biblioteca: todos('SELECT codigo, titulo, url, fuente, resumen, cambiado FROM biblioteca ORDER BY cambiado DESC LIMIT 100'),
    }),
  };
  return api;
}
