// Búsqueda en PubMed (NIH). Solo sale el tema; `limpiaConsulta` ya rechazó datos de pacientes.
import { falla } from '../validar.js';
import { limpiar } from '../aprende/cerebro.js';

const API = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/';
const FUERTES = '(practice guideline[pt] OR guideline[pt] OR meta-analysis[pt] OR systematic review[pt] OR randomized controlled trial[pt])';
const CLASES = [['Practice Guideline', 'Guía de práctica'], ['Guideline', 'Guía'], ['Meta-Analysis', 'Metaanálisis'], ['Systematic Review', 'Revisión sistemática'], ['Randomized Controlled Trial', 'Ensayo aleatorizado'], ['Review', 'Revisión']];

export function crearEvidencia({ descargar = (u) => fetch(u, { redirect: 'error', signal: AbortSignal.timeout(15_000) }), pausa = 400 } = {}) {
  let cola = Promise.resolve(); // NCBI admite tres consultas por segundo
  const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
  async function una(url) {
    for (let i = 0; ; i++) { const x = await descargar(url); if (x.ok) return x.text(); if (i === 2 || (x.status !== 429 && x.status < 500)) falla(502, 'PubMed no respondió. Intente más tarde.'); await esperar(1500 * (i + 1)); }
  }
  const pedir = (ruta, p) => { const r = cola.then(() => una(`${API}${ruta}?${new URLSearchParams({ db: 'pubmed', tool: 'apoyo-diagnostico', ...p })}`)); cola = r.catch(() => {}).then(() => esperar(pausa)); return r; };
  const ids = async (term) => JSON.parse(await pedir('esearch.fcgi', { retmode: 'json', sort: 'relevance', retmax: '6', term })).esearchresult?.idlist?.filter((x) => /^\d+$/.test(x)) ?? [];
  return async (consulta) => {
    try {
      const q = consulta.replace(/[^\p{L}\s-]/gu, ' ').replace(/\s+/g, ' ').trim();
      // De lo más preciso a lo más amplio: palabras juntas en título o resumen, todas presentes, y búsqueda libre.
      const todas = q.split(' ').map((w) => `${w}[tiab]`).join(' AND '); let l = [];
      for (const term of [`"${q}"[Title/Abstract:~12] AND ${FUERTES}`, `${todas} AND ${FUERTES}`, `(${q}) AND ${FUERTES}`, `(${q})`]) { for (const i of await ids(`${term} AND hasabstract`)) if (!l.includes(i)) l.push(i); if (l.length >= 4) break; }
      l = l.slice(0, 6);
      return l.length ? leerArticulos(await pedir('efetch.fcgi', { retmode: 'xml', id: l.join(',') })) : [];
    } catch (e) { if (e.codigo) throw e; return falla(502, 'No hay conexión con PubMed en este momento.'); }
  };
}
export function leerArticulos(xml) {
  return [...xml.matchAll(/<PubmedArticle>([\s\S]*?)<\/PubmedArticle>/g)].map(([, a]) => {
    const de = (re) => limpiar(re.exec(a)?.[1] ?? ''); const tipos = [...a.matchAll(/<PublicationType[^>]*>([^<]*)</g)].map((m) => m[1]);
    return {
      url: `https://pubmed.ncbi.nlm.nih.gov/${de(/<PMID[^>]*>(\d+)</)}/`, titulo: de(/<ArticleTitle[^>]*>([\s\S]*?)<\/ArticleTitle>/), revista: de(/<ISOAbbreviation>([^<]*)</) || de(/<Title>([^<]*)</), anio: de(/<PubDate>[\s\S]*?(\d{4})/),
      tipo: tipos.includes('Retracted Publication') ? 'RETRACTADO' : CLASES.find(([k]) => tipos.includes(k))?.[1] ?? 'Estudio', resumen: [...a.matchAll(/<AbstractText[^>]*>([\s\S]*?)<\/AbstractText>/g)].map((m) => limpiar(m[1])).join(' ').slice(0, 1800),
    };
  }).filter((x) => /\/\d+\/$/.test(x.url) && x.titulo && x.tipo !== 'RETRACTADO');
}
