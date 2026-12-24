// Diferencias entre dos versiones de un documento. Las usan el navegador y el servidor, para que
// dos personas puedan trabajar la misma obra sin borrarse los cambios.
// {c: {campo: [antes, después]}, l: {lista: {mas: [[elemento, posición]], menos: [id], c: {id: {campo: [antes, después]}}}}}
globalThis.Parche = (() => {
  const LISTAS = { obra: ['partidas', 'cambios', 'facturas', 'gastos', 'horas', 'diario'], cot: ['lineas'], emp: ['gente', 'papeles'], caso: [], sab: [] }, FUERA = new Set(['id', 'mod', 'k', 'por']);
  const n = v => v === undefined ? null : v, igual = (a, b) => JSON.stringify(n(a)) === JSON.stringify(n(b));
  const campos = (a, b, sin) => { const c = {}; for (const f of new Set([...Object.keys(a), ...Object.keys(b)])) if (!FUERA.has(f) && !sin.includes(f) && !igual(a[f], b[f])) c[f] = [n(a[f]), n(b[f])]; return c; };
  const hay = o => Object.keys(o).length > 0;
  function compara(k, a, b) {
    const p = {}, c = campos(a, b, LISTAS[k]); if (hay(c)) p.c = c;
    for (const l of LISTAS[k]) { const A = new Map((a[l] || []).map(x => [x.id, x])), B = new Map((b[l] || []).map(x => [x.id, x])), q = {}, mas = (b[l] || []).map((x, i) => [x, i]).filter(([x]) => !A.has(x.id)), menos = [...A.keys()].filter(i => !B.has(i)), ed = {};
      for (const [i, x] of B) if (A.has(i)) { const d = campos(A.get(i), x, []); if (hay(d)) ed[i] = d; }
      if (mas.length) q.mas = mas; if (menos.length) q.menos = menos; if (hay(ed)) q.c = ed; if (hay(q)) (p.l ||= {})[l] = q; }
    return hay(p) ? p : null;
  }
  // Con `estricto`, falla si otra persona cambió el mismo dato. Repetir un parche ya aplicado no hace nada.
  function aplica(k, doc, p, estricto) {
    const pon = (o, c) => { for (const f of Object.keys(c)) { const [a, b] = c[f]; if (estricto && !igual(o[f], a) && !igual(o[f], b)) throw new Error('conflicto'); if (b === null) delete o[f]; else o[f] = b; } };
    if (p.c) pon(doc, p.c);
    for (const l of LISTAS[k]) { const q = p.l && p.l[l]; if (!q) continue; doc[l] ||= []; if (q.menos) doc[l] = doc[l].filter(x => !q.menos.includes(x.id));
      for (const [x, i] of q.mas || []) if (!doc[l].some(y => y.id === x.id)) doc[l].splice(Math.min(i, doc[l].length), 0, x);
      for (const id of Object.keys(q.c || {})) { const x = doc[l].find(y => y.id === id); if (x) pon(x, q.c[id]); else if (estricto) throw new Error('conflicto'); } }
    return doc;
  }
  return { LISTAS, compara, aplica };
})();
