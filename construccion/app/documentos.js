// Cotización, orden de cambio y factura en PDF (jsPDF se carga solo cuando hace falta).
const Doc = (() => {
  const cargar = () => window.jspdf ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = window.SERVIDOR ? 'jspdf.umd.min.js' : 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'; s.onload = ok; s.onerror = () => { s.remove(); no(new Error('pdf')); }; document.head.append(s); });
  // d: {tipo, num, fecha, emp, cliente, lugar, filas:[[texto, monto]], totales:[[texto, monto, fuerte]], notas, firma, firmado}
  async function pdf(d) {
    await cargar(); const p = new window.jspdf.jsPDF({ unit: 'pt', format: 'letter' }), W = 612, M = 54; let y = 64;
    const t = (s, x, yy, o = {}) => { p.setFont('helvetica', o.b ? 'bold' : 'normal'); p.setFontSize(o.s || 11); p.setTextColor(o.g ? 100 : 20); p.text(s, x, yy, { align: o.a || 'left' }); };
    const salto = h => { if (y + h > 740) { p.addPage(); y = 60; } }, linea = (g = .7) => { p.setLineWidth(g); p.setDrawColor(27); p.line(M, y, W - M, y); };
    p.setFillColor(255, 107, 26); p.rect(0, 0, W, 14, 'F');
    t(d.emp.n || 'Mi empresa', M, y, { b: 1, s: 18 }); t(d.tipo, W - M, y, { b: 1, s: 18, a: 'right' }); y += 16;
    t([d.emp.tel, d.emp.email].filter(Boolean).join('  ·  '), M, y, { g: 1, s: 10 }); t([d.num, d.fecha].filter(Boolean).join('  ·  '), W - M, y, { g: 1, s: 10, a: 'right' }); y += 14; if (d.emp.reg) t('Registro ' + d.emp.reg, M, y, { g: 1, s: 10 });
    y += 26; t('Cliente', M, y, { g: 1, s: 10 }); t(d.cliente || '', M, y + 15, { b: 1 }); t('Trabajo', W / 2, y, { g: 1, s: 10 }); const lu = p.splitTextToSize(d.lugar || '', W / 2 - M); t(lu, W / 2, y + 15, { b: 1 }); y += 34 + lu.length * 13; linea(1.2); y += 18;
    for (const [a, m] of d.filas) { p.setFont('helvetica', 'normal'); p.setFontSize(11); const l = p.splitTextToSize(a, 380); salto(l.length * 14 + 10); t(l, M, y); if (m !== undefined) t(m, W - M, y, { a: 'right' }); y += l.length * 14 + 4; p.setDrawColor(215); p.setLineWidth(.5); p.line(M, y - 8, W - M, y - 8); y += 6; }
    y += 8; for (const [a, m, b] of d.totales) { salto(20); t(a, W - M - 110, y, { a: 'right', b, s: b ? 13 : 11 }); t(m, W - M, y, { a: 'right', b, s: b ? 13 : 11 }); y += 19; }
    if (d.notas) { p.setFontSize(10.5); const l = p.splitTextToSize(d.notas, W - 2 * M); y += 10; for (const q of l) { salto(14); t(q, M, y, { s: 10.5 }); y += 14; } }
    if (d.firma !== undefined) { salto(110); y += 70; if (d.firma) { p.setDrawColor(20, 33, 63); p.setLineWidth(1.1); for (const tr of d.firma.split('M').filter(Boolean)) { const q = tr.split('L').map(c => c.split(' ').map(Number)); for (let i = 1; i < q.length; i++) p.line(M + q[i - 1][0], y - 62 + q[i - 1][1], M + q[i][0], y - 62 + q[i][1]); } } p.setDrawColor(27); p.setLineWidth(.7); p.line(M, y, M + 240, y); t(d.firmado || 'Firma del cliente y fecha', M, y + 14, { g: 1, s: 10 }); }
    return p.output('blob');
  }
  return { pdf };
})();
