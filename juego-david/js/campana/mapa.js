// Mapa esquemático. Coordenadas aproximadas [longitud, latitud]; sirve para orientarse, no como prueba arqueológica.
const S = { Belén: [35.2, 31.7], Jerusalén: [35.23, 31.78], Hebrón: [35.1, 31.53], Siclag: [34.87, 31.38], Gat: [34.85, 31.7], 'En-gadi': [35.39, 31.46], Keila: [35, 31.61], Maón: [35.13, 31.41], Rabá: [35.93, 31.95], Mahanaim: [35.7, 32.2], Gabaón: [35.18, 31.85], Jericó: [35.44, 31.87], 'Bet-sán': [35.5, 32.5], 'Jabes de Galaad': [35.65, 32.35], Gilboa: [35.38, 32.43], Damasco: [36.3, 33.5], Dan: [35.65, 33.25], Beerseba: [34.79, 31.25], Moab: [35.75, 31.4], Edom: [35.5, 30.75], Filistea: [34.6, 31.65], Aroer: [35.82, 31.47], Estemoa: [35.07, 31.4], Galaad: [35.8, 32.4], Sidón: [35.37, 33.56], Tiro: [35.2, 33.27], Ramá: [35.23, 31.86], Lodebar: [35.6, 32.55], 'Neguev de Judá': [35.02, 31.25], 'Tierra de los amalecitas': [34.65, 30.85], Gesur: [35.75, 32.85], Afec: [34.95, 32.1], Soba: [36.2, 34] };
export const SITIOS = S;
export function mapa(lugares, extra = []) {
  const l = [...new Set([...lugares, ...extra])]; const xs = l.map((n) => S[n][0]); const ys = l.map((n) => S[n][1]); const mx = (Math.min(...xs) + Math.max(...xs)) / 2; const my = (Math.min(...ys) + Math.max(...ys)) / 2; const e = Math.min(250 / Math.max(0.25, Math.max(...xs) - Math.min(...xs)), 190 / Math.max(0.25, Math.max(...ys) - Math.min(...ys))); const q = ([x, y]) => [170 + (x - mx) * e, 125 - (y - my) * e]; const linea = (v) => v.map((p) => q(p).map((n) => n.toFixed(1)).join(',')).join(' ');
  const costa = linea([[30, 30], [33.8, 30.9], [34.25, 31.3], [34.55, 31.7], [34.75, 32.05], [34.95, 32.8], [35.1, 33.1], [35.4, 33.6], [35.9, 34.6], [30, 37]]); const muerto = linea([[35.42, 31.75], [35.57, 31.72], [35.58, 31.4], [35.48, 31.1], [35.38, 31.12], [35.45, 31.4]]); const jordan = linea([[35.62, 33.2], [35.6, 32.85], [35.57, 32.6], [35.52, 32.1], [35.53, 31.76]]);
  // Cada rótulo toma el primer hueco libre alrededor de su punto, para que ningún nombre tape a otro.
  const cajas = l.map((n) => { const [x, y] = q(S[n]); return [x - 8, y - 8, x + 8, y + 8]; }); const rotulo = {};
  l.forEach((n, i) => {
    const [x, y] = q(S[n]); const w = n.length * 7.9; let mejor = null;
    for (const [tx, ty] of [[x - 4, y - 10], [x + 4 - w, y - 10], [x - 4, y + 21], [x + 4 - w, y + 21], [x + 11, y + 5], [x - 11 - w, y + 5], [x - w / 2, y - 25], [x - w / 2, y + 35]]) {
      const c = [tx, ty - 12, tx + w, ty + 3]; const fuera = c[0] < 3 || c[2] > 337 || c[1] < 3 || c[3] > 247; const choques = cajas.filter((o, m) => m !== i && c[0] < o[2] && c[2] > o[0] && c[1] < o[3] && c[3] > o[1]).length + (fuera ? 3 : 0);
      if (!mejor || choques < mejor.choques) mejor = { choques, tx, ty, c }; if (!choques) break;
    }
    cajas.push(mejor.c); rotulo[n] = mejor;
  });
  return `<svg class="tierra" viewBox="0 0 340 250" role="group" aria-label="Mapa"><polygon class="mar" points="${costa}"/><polygon class="mar" points="${muerto}"/><polyline class="rio" points="${jordan}" /><polyline class="ruta" points=""/>${l.map((n, i) => { const [x, y] = q(S[n]); const r = rotulo[n]; return `<g data-s="${n}" data-xy="${x.toFixed(1)},${y.toFixed(1)}" tabindex="0" role="button" aria-label="${n}"><circle class="toca" cx="${x}" cy="${y}" r="17"/><circle cx="${x}" cy="${y}" r="6"/><text x="${r.tx.toFixed(1)}" y="${r.ty.toFixed(1)}" data-choca="${r.choques}">${n}</text></g>`; }).join('')}</svg>`.replace('<polyline class="ruta" points=""/>', '').replace('<polyline class="rio"', '<polyline class="ruta" points=""/><polyline class="rio"');
}
