// Pinta una lista de trazos en un lienzo (pantalla o lámina en imagen).
export const TEMAS = {
  claro: { fondo: '#f6f5f2', tinta: '#23262b', cota: '#9c1240', mueble: '#6d6a66', gris: '#8b8f95', eje: '#a85a18', luz: '#b07a00', claro: '#8b8f95', muro: '#2b2e33', bajo: '#9b9ea3', cristal: '#a9d3dc', cuarto: '#ffffff', papel: '#ffffff', columna: '#5b5f66', muebleF: 'rgba(233,229,222,.82)', reja: '#0000000d', reja2: '#0000001c' },
  oscuro: { fondo: '#16181c', tinta: '#e6e7e8', cota: '#f283a6', mueble: '#aeb0b4', gris: '#7d828a', eje: '#e0a060', luz: '#f2c14e', claro: '#7d828a', muro: '#d6d8da', bajo: '#767a80', cristal: '#3f6f7b', cuarto: '#22252b', papel: '#22252b', columna: '#a7abb1', muebleF: 'rgba(52,55,62,.85)', reja: '#ffffff0b', reja2: '#ffffff17' },
};
export const LOSAS = { losa: ['#e6e5e2', '#2b2e34'], piso: ['#eee7da', '#2f2c28'], balcon: ['#e4e1db', '#2d2f34'], terraza: ['#ebe0d2', '#332e29'], patio: ['#e9e4da', '#302e2a'], marquesina: ['#e0dfdc', '#2a2d32'], camino: ['#e3ddd2', '#302e2b'], grama: ['#dce8cf', '#26331f'], piscina: ['#cbe6ee', '#1d3943'] };
export const relleno = (t, T, oscuro) => !t.fill ? null : t.fill === 'mueble' ? T.muebleF : t.fill.startsWith('losa-') ? LOSAS[t.fill.slice(5)]?.[oscuro ? 1 : 0] || '#ddd' : T[t.fill] || t.fill;
export function pinta(c, l, { f, s, mm, tema = 'claro', sel, k = 48, texto = mm }) { // f: mundo→pantalla, s: px por mm real, mm: px por mm de papel
  const T = TEMAS[tema], osc = tema === 'oscuro'; c.lineJoin = 'round'; c.lineCap = 'butt';
  for (const t of l) {
    if (t.toca) continue; const si = sel?.has(t.id), col = si ? '#d81b5a' : T[t.col] || (t.claro ? T.claro : T.tinta);
    if (t.k === 'T') { const px = Math.min(t.alt * k * s, t.alt * texto); if (px < 5.5) continue; const [x, y] = f(t.p), u = px / t.alt; c.save(); c.translate(x, y); c.rotate(-(t.r || 0) * Math.PI / 180); c.font = `${t.neg ? 600 : 500} ${px}px Figtree, system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = t.dy > 0 ? 'alphabetic' : 'middle'; c.fillStyle = col; if (t.col === 'cota' && t.dy) { c.lineWidth = 3; c.strokeStyle = T.fondo; c.globalAlpha = .75; c.strokeText(t.txt, 0, -(t.dy || 0) * u); c.globalAlpha = 1; } c.fillText(t.txt, 0, -(t.dy || 0) * u); c.restore(); continue; }
    if (t.k === 'K') { const [x, y] = f(t.p), r = Math.min(1.3 * mm, 1.3 * k * s); c.beginPath(); c.moveTo(x - Math.cos(t.a) * r, y + Math.sin(t.a) * r); c.lineTo(x + Math.cos(t.a) * r, y - Math.sin(t.a) * r); c.strokeStyle = col; c.lineWidth = Math.max(1, t.lw * mm); c.stroke(); continue; }
    c.beginPath(); if (t.k === 'A') { const [x, y] = f(t.c); c.arc(x, y, t.r * s, -t.a0, -(t.a0 + t.g), t.g > 0); } else for (const g of [t.pts, ...(t.hoyos || [])]) { g.forEach((p, i) => { const [x, y] = f(p); i ? c.lineTo(x, y) : c.moveTo(x, y); }); if (t.cerr) c.closePath(); }
    const re = relleno(t, T, osc); if (re) { c.fillStyle = si && (t.fill === 'muro' || t.fill === 'columna') ? '#d81b5a' : re; c.fill('evenodd'); if (si && t.fill === 'cuarto') { c.fillStyle = '#d81b5a22'; c.fill('evenodd'); } }
    if (t.lw > 0 || si && t.fill === 'cuarto') { c.setLineDash((t.dash || []).map(d => d * Math.min(mm, k * s))); c.strokeStyle = col; c.lineWidth = Math.max(si ? 1.6 : .7, (t.lw || .3) * mm); c.stroke(); c.setLineDash([]); }
  }
}
