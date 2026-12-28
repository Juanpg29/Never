// Figuras SVG de geometría, dibujadas a escala.
const svg = (w, h, alt, c) => `<svg class="fig" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${alt}">${c}</svg>`;
const t = (x, y, s, a = 'middle') => `<text x="${x}" y="${y}" text-anchor="${a}">${s}</text>`;
const r2 = n => Math.round(n * 100) / 100;
const recto = (x, y, dx, dy) => `<path class="fino" d="M${x + dx} ${y}v${dy}h${-dx}"/>`;

export const FIG = {
  triAngulos: svg(280, 180, 'Triángulo con ángulos x, 2x y x + 20 grados', (() => {
    // Ángulos reales: A = 40°, B = 80°, C = 60°
    const ax = 20, by = 165, c = 200, g = Math.PI / 180, b = c * Math.sin(80 * g) / Math.sin(60 * g);
    const cx = r2(ax + b * Math.cos(40 * g)), cy = r2(by - b * Math.sin(40 * g));
    return `<path class="rel" d="M${ax} ${by}H${ax + c}L${cx} ${cy}Z"/>` + t(62, 158, '<tspan class="v">x</tspan>') + t(196, 156, '2<tspan class="v">x</tspan>') + t(cx - 32, cy + 66, '<tspan class="v">x</tspan> + 20°');
  })()),
  escalera: svg(200, 240, 'Triángulo rectángulo: base de 8 pies, hipotenusa de 17 pies y altura h', `<path class="rel" d="M40 210V15L144 210Z"/>` + recto(40, 210, 12, -12) + t(92, 231, '8 pies') + t(108, 104, '17 pies', 'start') + t(26, 118, '<tspan class="v">h</tspan>')),
  paralelas: svg(300, 190, 'Dos rectas paralelas cortadas por una transversal; los ángulos interiores del mismo lado miden 3x + 10 y 2x + 20 grados', `<path class="lin" d="M15 55H285M15 140H285"/><path class="ac" d="M113.3 180L141.8 18"/>` + t(147, 78, '(3<tspan class="v">x</tspan> + 10)°', 'start') + t(134, 130, '(2<tspan class="v">x</tspan> + 20)°', 'start') + t(278, 47, '<tspan class="v">m</tspan>') + t(278, 132, '<tspan class="v">n</tspan>')),
  semejantes: svg(320, 180, 'Dos triángulos semejantes: el primero con lados 6 y 10; el segundo con lados correspondientes 9 y x', `<path class="rel" d="M20 150H92L112 32Z"/><path class="rel" d="M150 150H258L288 -27Z" transform="translate(0 0)"/>`),
  sombreada: svg(200, 200, 'Cuadrado de lado 10 cm con un círculo inscrito; la región fuera del círculo está sombreada', `<path class="som" fill-rule="evenodd" d="M20 10h160v160h-160ZM20 90a80 80 0 0 0 160 0a80 80 0 0 0 -160 0Z"/><circle class="lin" cx="100" cy="90" r="80"/><path class="lin" d="M20 10h160v160h-160Z"/>` + t(100, 192, '10 cm')),
  t306090: svg(180, 230, 'Triángulo 30-60-90 con hipotenusa 14; se busca el lado x opuesto al ángulo de 60 grados', `<path class="rel" d="M40 200V26.8L140 200Z"/>` + recto(40, 200, 12, -12) + t(110, 190, '60°') + t(45, 98, '30°', 'start') + t(98, 108, '14', 'start') + t(26, 118, '<tspan class="v">x</tspan>')),
  sector: svg(220, 200, 'Sector circular de 60 grados en un círculo de radio 12 cm', `<circle class="lin" cx="110" cy="100" r="88"/><path class="som" d="M110 100H198A88 88 0 0 0 154 23.79Z"/><path class="lin" d="M154 23.79L110 100H198"/>` + t(134, 92, '60°', 'start') + t(154, 118, '12 cm')),
  tangente: svg(300, 150, 'Triángulo rectángulo con catetos 12 y 5; el ángulo A está frente al lado 5', `<path class="rel" d="M30 115H270V15Z"/><path class="fino" d="M258 115v-12h12"/>` + t(150, 138, '12') + t(284, 70, '5') + t(18, 120, '<tspan class="v">A</tspan>')),
  exterior: svg(310, 180, 'Triángulo con un ángulo de 48 grados, un ángulo x y un ángulo exterior de 125 grados', (() => {
    const g = Math.PI / 180, B = 190, A = 25, y = 150, c = B - A; // A=48°, B=55°, C=77°
    const b = c * Math.sin(55 * g) / Math.sin(77 * g), cx = r2(A + b * Math.cos(48 * g)), cy = r2(y - b * Math.sin(48 * g));
    return `<path class="rel" d="M${A} ${y}H${B}L${cx} ${cy}Z"/><path class="lin" d="M${B} ${y}H295"/>` + t(60, 143, '48°') + t(cx, cy + 34, '<tspan class="v">x</tspan>') + t(202, 140, '125°', 'start');
  })()),
  cilindro: svg(180, 210, 'Cilindro de radio 3 m y altura 8 m', `<path class="rel" d="M30 32V178A60 16 0 0 0 150 178V32"/><ellipse class="rel" cx="90" cy="32" rx="60" ry="16"/><path class="ac" d="M90 32H150"/>` + t(120, 13, '3 m') + t(90, 118, '8 m')),
};
// Semejantes: razón 1.5 exacta entre ambos triángulos.
FIG.semejantes = (() => {
  const tri = (x, k) => `<path class="rel" d="M${x} 160h${60 * k}L${r2(x + 48 * k)} ${160 - 87.2 * k}Z"/>`;
  return svg(320, 190, 'Dos triángulos semejantes: el primero con base 6 y lado izquierdo 10; el segundo con base 9 y lado izquierdo x',
    tri(30, 1) + tri(170, 1.5) + t(60, 180, '6') + t(215, 180, '9') + t(44, 112, '10', 'end') + t(194, 92, '<tspan class="v">x</tspan>', 'end'));
})();
