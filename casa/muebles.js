// Catálogo. Cada mueble: n nombre, g grupo, t [ancho, fondo, alto] en metros, c [color 1, color 2] o papel de estilo, f(ctx) lo dibuja en 3D.
// Papeles de color: tapiz, acento, madera, metal, textil, cortina; "@gab" toma el color de una superficie de la casa.
const Mat = (() => {
  const memo = new Map();
  return (c, rough = .8, metal = 0, extra = '') => {
    const k = c + rough + metal + extra + THREE.REVISION; // el estudio usa otra versión de three
    if (!memo.has(k)) memo.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal * .3,
      ...(extra === 'vidrio' ? { transparent: true, opacity: .32, depthWrite: false } : {}), ...(extra === 'luz' ? { emissive: c, emissiveIntensity: .7 } : {}), ...(extra === 'doble' ? { side: THREE.DoubleSide } : {}) }));
    return memo.get(k);
  };
})();

function lapiz(g) {
  const pon = (geo, m, x, y, z, s = true) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = s; o.receiveShadow = true; g.add(o); return o; };
  return {
    pon,
    // caja apoyada en y, centrada en x/z
    caja: (m, w, h, d, x = 0, y = 0, z = 0) => pon(new THREE.BoxGeometry(w, h, d), m, x, y + h / 2, z),
    suave: (m, w, h, d, x = 0, y = 0, z = 0, r = .05) => pon(new THREE.RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), m, x, y + h / 2, z),
    cil: (m, r1, r2, h, x = 0, y = 0, z = 0, n = 28) => pon(new THREE.CylinderGeometry(r1, r2, h, n), m, x, y + h / 2, z),
    esf: (m, r, x, y, z, sy = 1) => { const o = pon(new THREE.SphereGeometry(r, 20, 14), m, x, y, z); o.scale.y = sy; return o; },
    torno: (m, pts, x = 0, y = 0, z = 0) => pon(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), 28), m, x, y, z),
  };
}

const patas = (L, m, w, d, h, r = .018, q = .06) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => L.cil(m, r, r * .7, h, a * (w / 2 - q), 0, b * (d / 2 - q), 10));

function sofa({ L, w, d, h, a, b }, n, chaise) {
  const t = Mat(a, .95), p = Mat('#2b2320', .6), br = Math.min(.17, w * .12), as = h * .5;
  patas(L, p, w, d, .09, .025, .08);
  L.suave(t, w, as * .55, d, 0, .08, 0, .04);
  L.suave(t, w, h - .08, .2, 0, .08, -d / 2 + .1, .07);
  [-1, 1].forEach(s => (chaise && s > 0 ? null : L.suave(t, br, h * .68, d, s * (w / 2 - br / 2), .08, 0, .06)));
  const util = w - br * (chaise ? 1 : 2), x0 = -w / 2 + br;
  for (let i = 0; i < n; i++) {
    const cw = util / n, x = x0 + cw * (i + .5);
    L.suave(t, cw - .012, .17, d - .2, x, .08 + as * .5, .09, .05);
    L.suave(t, cw - .03, h * .46, .17, x, as + .06, -d / 2 + .26, .07);
  }
  [[x0 + .2], [x0 + util - .22]].forEach(([x]) => { const c = L.suave(Mat(b, .95), .4, .38, .13, x, as + .08, -d / 2 + .42, .06); c.rotation.x = -.25; });
}
function silla({ L, w, d, h, a, b }, tapizada) {
  const m = Mat(b, .6), t = Mat(a, .9), y = Math.min(.45, h * .53);
  patas(L, m, w, d, y, .017, .04);
  L.suave(t, w, tapizada ? .09 : .045, d, 0, y - .02, 0, .025);
  const r = L.suave(tapizada ? t : m, w * .95, (h - y) * (tapizada ? 1 : .5), .05, 0, tapizada ? y : h - (h - y) * .5, -d / 2 + .03, .025); r.rotation.x = -.08;
  if (!tapizada) [-1, 1].forEach(s => L.cil(m, .014, .014, h - y, s * (w / 2 - .04), y, -d / 2 + .03, 8));
}
function cajones({ L, w, d, h, a, b }, cols, filas, y0 = .1) {
  const m = Mat(a, .65), f = Mat(a, .55), j = Mat(b, .4, .5);
  L.caja(m, w, h - y0, d - .02, 0, y0, -.01); patas(L, j, w, d, y0, .018, .06);
  for (let i = 0; i < cols; i++) for (let k = 0; k < filas; k++) {
    const cw = w / cols, ch = (h - y0 - .03) / filas, x = -w / 2 + cw * (i + .5), y = y0 + k * ch;
    L.caja(f, cw - .015, ch - .015, .02, x, y + .008, d / 2 - .01); L.caja(j, Math.min(.14, cw * .4), .012, .02, x, y + ch * .72, d / 2 + .008);
  }
}
function puertasGab(L, w, h, z, y, a, marco, n) {
  for (let i = 0; i < n; i++) { const cw = w / n, x = -w / 2 + cw * (i + .5); L.caja(Mat(a, .55), cw - .03, h - .04, .02, x, y + .02, z); L.cil(Mat('#8a7a66', .4, .6), .014, .014, .012, x + (i % 2 ? -1 : 1) * (cw / 2 - .05), y + h * .5, z + .014, 10).rotation.x = Math.PI / 2; }
}
function cama({ L, w, d, h, a, b }, n) {
  const m = Mat(b, .65), t = Mat(a, .95), bl = Mat('#f6f4ef', .95); L.suave(m, w, h, .08, 0, 0, -d / 2 + .04, .03); L.caja(m, w - .04, .2, d - .1, 0, .1, .03); patas(L, m, w - .1, d - .14, .1, .03, .08);
  L.suave(bl, w - .06, .26, d - .12, 0, .28, .03, .08); L.suave(t, w - .01, .2, d * .62, 0, .38, d * .17, .07); L.suave(bl, w - .02, .05, .28, 0, .555, -d * .11, .02);
  const cw = (w - .16) / n; for (let i = 0; i < n; i++) { const o = L.suave(bl, cw - .06, .15, .42, -w / 2 + .08 + cw * (i + .5), .52, -d / 2 + .34, .07); o.rotation.x = -.18; }
}
function lavadora({ L, w, d, h, a, b }) { const m = Mat(a, .35); L.suave(m, w, h, d, 0, 0, 0, .02); L.caja(Mat('#33373b', .5), w - .06, .1, .01, 0, h - .13, d / 2); const o = L.cil(Mat(b, .3, .5), w * .33, w * .33, .03, 0, 0, 0, 36); o.rotation.x = Math.PI / 2; o.position.set(0, h * .46, d / 2 + .01); const v = L.cil(Mat('#23282c', .12), w * .25, w * .25, .04, 0, 0, 0, 36); v.rotation.x = Math.PI / 2; v.position.set(0, h * .46, d / 2 + .012); }
function patio({ L, w, d, h, a, b }, n) { const m = Mat(b, .7), t = Mat(a, .95); patas(L, m, w, d, .32, .025, .04); L.caja(m, w, .05, d, 0, .3); [-1, 1].forEach(s => { L.caja(m, .05, .04, d, s * (w / 2 - .025), .58); L.caja(m, .05, .28, .05, s * (w / 2 - .025), .32, d / 2 - .03); }); for (let i = 0; i < 4; i++) L.caja(m, w, .06, .03, 0, .4 + i * .1, -d / 2 + .02); const cw = (w - .12) / n; for (let i = 0; i < n; i++) { const x = -w / 2 + .06 + cw * (i + .5); L.suave(t, cw - .02, .13, d - .14, x, .35, .04, .05); const o = L.suave(t, cw - .03, h - .5, .13, x, .47, -d / 2 + .13, .05); o.rotation.x = -.12; } }
function cortina({ L, w, d, h, a, b }) {
  const m = Mat(a, .95, 0, 'doble'), lado = pw => {
    const n = 48, geo = new THREE.PlaneGeometry(pw, h - .04, n, 1), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / pw + .5) * Math.PI * 2 * Math.max(3, Math.round(pw / .11))) * .028);
    geo.computeVertexNormals(); return geo;
  }, pw = w * .27;
  L.pon(lado(pw), m, -w / 2 + pw / 2, (h - .04) / 2, 0); L.pon(lado(pw), m, w / 2 - pw / 2, (h - .04) / 2, 0);
  const v = L.cil(Mat(b, .4, .6), .012, .012, w + .12, 0, 0, 0, 10); v.rotation.z = Math.PI / 2; v.position.y = h - .02;
}
function planta({ L, w, h, a, b }, n) {
  const ph = Math.min(.36, h * .27), r = Math.min(.17, w * .28); L.torno(Mat(b, .7), [[0, 0], [r * .7, 0], [r, ph], [r * .88, ph], [r * .85, ph - .03], [0, ph - .03]]);
  const hoja = new THREE.SphereGeometry(1, 10, 6), m = Mat(a, .8), tallo = Mat('#6b5a3d', .9); L.cil(tallo, .012, .016, h * .5, 0, ph - .04, 0, 8);
  for (let i = 0; i < n; i++) {
    const t = i / n, an = i * 2.4, el = .35 + t * .85, len = (w / 2) * (1.05 - t * .35), y = ph + (h - ph) * (.12 + t * .62);
    const o = L.pon(hoja, m, Math.cos(an) * len * .52, y + len * .3 * el, Math.sin(an) * len * .52); o.scale.set(len * .5, .012, len * .19); o.rotation.order = 'YXZ'; o.rotation.y = -an; o.rotation.z = el * .75;
  }
}
const pantalla = (L, r1, r2, h, x, y, z, c) => L.pon(new THREE.CylinderGeometry(r1, r2, h, 28, 1, true), (() => { const m = Mat(c, .9, 0, 'luz').clone(); m.side = THREE.DoubleSide; m.emissiveIntensity = .55; return m; })(), x, y + h / 2, z, false);
const ALFOMBRA = (w, d, a, b, red) => {
  const c = document.createElement('canvas'), k = c.getContext('2d'); c.width = 512; c.height = Math.max(64, Math.round(512 * d / w)); const H = c.height;
  k.fillStyle = a; k.fillRect(0, 0, 512, H); k.strokeStyle = b; k.lineWidth = 5; k.globalAlpha = .75;
  if (red) for (let r = 60; r < 256; r += 45) { k.beginPath(); k.ellipse(256, H / 2, r, r * H / 512, 0, 0, 7); k.stroke(); }
  else { k.strokeRect(20, 20, 472, H - 40); k.lineWidth = 3; k.globalAlpha = .4; for (let i = -H; i < 512; i += 64) { k.beginPath(); k.moveTo(i, H); k.lineTo(i + H, 0); k.moveTo(i, 0); k.lineTo(i + H, H); k.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return new THREE.MeshStandardMaterial({ map: t, roughness: 1 });
};
const CUADRO = (a, b, i) => {
  const c = document.createElement('canvas'), k = c.getContext('2d'); c.width = c.height = 256; k.fillStyle = '#f4f0e8'; k.fillRect(0, 0, 256, 256);
  k.fillStyle = a; k.beginPath(); k.arc(150 - i * 30, 100 + i * 15, 52, 0, 7); k.fill(); k.fillStyle = b; k.globalAlpha = .85; k.beginPath(); k.moveTo(0, 256); k.bezierCurveTo(40, 130 + i * 20, 150, 210, 256, 140); k.lineTo(256, 256); k.fill();
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return new THREE.MeshStandardMaterial({ map: t, roughness: .9 });
};
const mural = { mural: 1 };

const CATALOGO = {
  // Sala
  sofa3: { n: 'Sofá de 3 plazas', g: 'Sala', t: [2.1, .92, .86], c: ['tapiz', 'acento'], s: 'sofa', f: x => sofa(x, 3) },
  sofa2: { n: 'Sofá de 2 plazas', g: 'Sala', t: [1.55, .9, .86], c: ['tapiz', 'acento'], s: 'sofa', f: x => sofa(x, 2) },
  sofaL: { n: 'Sofá en L', g: 'Sala', t: [2.4, 1.5, .84], c: ['tapiz', 'acento'], s: 'sofaL', f: x => { const g = new THREE.Group(), dd = .92; x.g.add(g); g.position.z = -x.d / 2 + dd / 2; sofa({ ...x, d: dd, L: lapiz(g) }, 3, true); x.L.suave(Mat(x.a, .95), .74, .36, x.d - .1, x.w / 2 - .37, .08, .05, .05); } },
  butaca: { n: 'Butaca', g: 'Sala', t: [.78, .8, .82], c: ['acento', 'madera'], s: 'sofa', f: ({ L, w, d, h, a, b }) => { const t = Mat(a, .95); patas(L, Mat(b, .6), w, d, .2, .02, .1); L.suave(t, w, .24, d, 0, .18, 0, .08); L.suave(t, w, h - .2, .2, 0, .2, -d / 2 + .1, .09); [-1, 1].forEach(s => L.suave(t, .13, .4, d * .85, s * (w / 2 - .065), .2, -.03, .06)); } },
  butacaRed: { n: 'Butaca redonda', g: 'Sala', t: [.8, .8, .74], c: ['tapiz', 'acento'], s: 'red', f: ({ L, g, w, h, a, b }) => { const t = Mat(a, .95, 0, 'doble'); L.cil(t, w / 2, w / 2 - .03, .4, 0, .03, 0, 36); const r = L.pon(new THREE.CylinderGeometry(w / 2, w / 2, h - .03, 36, 1, true, Math.PI * .5, Math.PI), t, 0, h / 2, 0); r.scale.set(1, 1, 1); const i = L.pon(new THREE.CylinderGeometry(w / 2 - .11, w / 2 - .11, h - .03, 36, 1, true, Math.PI * .5, Math.PI), t, 0, h / 2, 0); const tp = L.pon(new THREE.TorusGeometry(w / 2 - .055, .056, 10, 30, Math.PI), t, 0, h, 0); tp.rotation.x = -Math.PI / 2; L.suave(Mat(b, .95), .36, .32, .12, 0, .44, -.16, .05); } },
  reclinable: { n: 'Butaca reclinable', g: 'Sala', t: [.92, .95, 1.02], c: ['tapiz', 'tapiz'], s: 'sofa', f: ({ L, w, d, h, a }) => { const t = Mat(a, .85); L.suave(t, w, .42, d - .05, 0, .04, 0, .09); L.suave(t, w - .3, h - .4, .24, 0, .38, -d / 2 + .16, .1).rotation.x = -.12; [-1, 1].forEach(s => L.suave(t, .17, .58, d - .12, s * (w / 2 - .085), .04, .02, .08)); } },
  puff: { n: 'Puff', g: 'Sala', t: [.55, .55, .42], c: ['acento', 'madera'], s: 'caja', f: ({ L, w, d, h, a, b }) => { patas(L, Mat(b), w, d, .08, .02, .08); L.suave(Mat(a, .95), w, h - .07, d, 0, .07, 0, .07); } },
  mesaCentro: { n: 'Mesa de centro', g: 'Sala', t: [1.1, .6, .42], c: ['madera', 'metal'], s: 'caja', f: ({ L, w, d, h, a, b }) => { L.suave(Mat(a, .6), w, .05, d, 0, h - .05, 0, .02); L.caja(Mat(a, .7), w - .14, .025, d - .14, 0, .13, 0); patas(L, Mat(b, .5, .3), w, d, h - .05, .02, .05); } },
  mesaCentroR: { n: 'Mesa de centro redonda', g: 'Sala', t: [.85, .85, .38], c: ['madera', 'metal'], s: 'red', f: ({ L, w, h, a, b }) => { L.cil(Mat(a, .6), w / 2, w / 2, .05, 0, h - .05, 0, 40); L.cil(Mat(a, .75), w * .27, w * .32, h - .05, 0, 0, 0, 32); } },
  mesita: { n: 'Mesa lateral', g: 'Sala', t: [.48, .48, .55], c: ['madera', 'metal'], s: 'red', f: ({ L, w, h, a, b }) => { L.cil(Mat(a, .6), w / 2, w / 2, .03, 0, h - .03); L.cil(Mat(b, .4, .5), .018, .018, h - .03); L.cil(Mat(b, .4, .5), w * .32, w * .32, .02); } },
  mesitaMetal: { n: 'Mesa lateral de alambre', g: 'Sala', t: [.52, .52, .52], c: ['#e9e7e2', '#a3a3a1'], s: 'red', f: ({ L, w, h, a, b }) => { L.cil(Mat(a, .8), w / 2, w / 2, .025, 0, h - .025); const m = Mat(b, .35, .7); for (let i = 0; i < 18; i++) { const t = i / 18 * 6.283, c = L.cil(m, .005, .005, h - .03, Math.cos(t) * w * .36, 0, Math.sin(t) * w * .36, 6); c.rotation.set(Math.sin(t + 1) * .35, 0, -Math.cos(t + 1) * .35); } } },
  muebleTv: { n: 'Mueble de TV', g: 'Sala', t: [1.6, .4, .55], c: ['madera', 'metal'], s: 'caja', f: ({ L, w, d, h, a, b }) => { const m = Mat(a, .65); patas(L, Mat(b, .5, .3), w, d, .12, .016, .08); L.caja(m, w, .03, d, 0, h - .03); L.caja(m, w, .03, d, 0, .12); L.caja(m, w, h - .15, .02, 0, .12, -d / 2 + .01); [-1, -.33, .33, 1].forEach(s => L.caja(m, .025, h - .15, d, s * (w / 2 - .0125), .12)); [-1, 1].forEach(s => L.caja(Mat(a, .5), w / 3 - .02, h - .18, .02, s * w / 3, .15, d / 2 - .01)); } },
  tv: { n: 'Televisor', g: 'Sala', t: [1.23, .07, .71], y: .55, ...mural, c: ['#0c0d10', '#1c1d20'], s: 'caja', f: ({ L, w, d, h, a, b }) => { L.suave(Mat(b, .4), w, h, .035, 0, 0, 0, .01); L.caja(Mat(a, .12, .2), w - .02, h - .025, .004, 0, .014, .018); } },
  librero: { n: 'Librero', g: 'Sala', t: [.9, .32, 1.9], c: ['madera', 'acento'], s: 'caja', f: ({ L, w, d, h, a, b }) => { const m = Mat(a, .7), n = Math.max(3, Math.round(h / .38)); [-1, 1].forEach(s => L.caja(m, .025, h, d, s * (w / 2 - .0125))); L.caja(m, w, h, .012, 0, 0, -d / 2 + .006); const cs = [b, '#d8d2c5', '#7a8288', '#c8a36a', '#3e4347']; for (let i = 0; i <= n; i++) { const y = i * (h - .025) / n; L.caja(m, w - .05, .025, d, 0, y); if (i < n) for (let x = -w / 2 + .06, k = i * 3; x < w / 2 - (i % 2 ? .35 : .1); k++) { const bw = .025 + (k * 7 % 4) * .008, bh = .2 + (k * 5 % 4) * .025; L.caja(Mat(cs[k % 5], .85), bw, Math.min(bh, h / n - .05), d * .65, x + bw / 2, y + .025, 0); x += bw + .003; } } } },
  consola: { n: 'Consola', g: 'Sala', t: [1.1, .32, .78], c: ['madera', 'metal'], s: 'caja', f: ({ L, w, d, h, a, b }) => { L.caja(Mat(a, .6), w, .04, d, 0, h - .04); patas(L, Mat(b, .4, .4), w, d, h - .04, .015, .03); L.caja(Mat(a, .6), w - .08, .025, d - .05, 0, .2); } },
  escritorio: { n: 'Escritorio', g: 'Sala', t: [1.2, .6, .75], c: ['madera', 'metal'], s: 'caja', f: ({ L, w, d, h, a, b }) => { L.caja(Mat(a, .6), w, .035, d, 0, h - .035); patas(L, Mat(b, .4, .4), w, d, h - .035, .018, .05); L.caja(Mat(a, .6), .4, .13, d - .08, w / 2 - .25, h - .165); } },
  sofaCama: { n: 'Cama sencilla o diván', g: 'Sala', t: [2, .95, .6], c: ['tapiz', 'madera'], s: 'sofa', f: ({ L, w, d, h, a, b }) => { L.caja(Mat(b, .7), w, .25, d, 0, .08); L.suave(Mat(a, .95), w - .04, .22, d - .04, 0, .3, 0, .06); [-1, 0, 1].forEach(i => L.suave(Mat(a, .95), .5, .36, .16, i * .6, .48, -d / 2 + .14, .07)); } },
  // Comedor
  mesaRedonda: { n: 'Mesa redonda', g: 'Comedor', t: [1.1, 1.1, .75], c: ['madera', 'metal'], s: 'red', f: ({ L, w, h, a, b }) => { L.cil(Mat(a, .55), w / 2, w / 2 - .02, .04, 0, h - .04, 0, 48); L.torno(Mat(a, .7), [[0, 0], [w * .26, 0], [w * .24, .04], [.06, .12], [.05, h * .6], [.13, h - .04], [0, h - .04]]); } },
  mesaCristal: { n: 'Mesa redonda de cristal', g: 'Comedor', t: [1.2, 1.2, .76], c: ['#eeeae2', '#cfe2de'], s: 'red', f: ({ L, w, h, a, b }) => { L.pon(new THREE.CylinderGeometry(w / 2, w / 2, .014, 48), Mat(b, .08, 0, 'vidrio'), 0, h - .007, 0, false); const e = L.pon(new THREE.TorusGeometry(w / 2, .007, 8, 60), Mat('#7fa79f', .2), 0, h - .007, 0, false); e.rotation.x = Math.PI / 2; const m = Mat(a, .4); L.cil(m, .3, .32, .04); [0, 1.57].forEach(r => { const o = L.pon(new THREE.TorusGeometry(h * .4, .05, 12, 36), m, 0, h * .5, 0); o.rotation.y = r; o.scale.set(.55, 1, 1); }); } },
  mesaRect: { n: 'Mesa rectangular', g: 'Comedor', t: [1.6, .9, .75], c: ['madera', 'metal'], s: 'caja', f: ({ L, w, d, h, a, b }) => { L.suave(Mat(a, .55), w, .045, d, 0, h - .045, 0, .015); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([p, q]) => L.caja(Mat(a, .65), .065, h - .045, .065, p * (w / 2 - .07), 0, q * (d / 2 - .07))); } },
  silla: { n: 'Silla de madera', g: 'Comedor', t: [.45, .48, .84], c: ['tapiz', 'madera'], s: 'silla', f: x => silla(x) },
  sillaTap: { n: 'Silla tapizada', g: 'Comedor', t: [.46, .52, .94], c: ['tapiz', 'metal'], s: 'silla', f: x => silla(x, 1) },
  banqueta: { n: 'Banqueta', g: 'Comedor', t: [.4, .42, .92], c: ['acento', 'madera'], s: 'silla', f: ({ L, w, d, h, a, b }) => { const y = .63, m = Mat(b, .6); patas(L, m, w, d, y, .02, .03); L.suave(Mat(a, .85), w, .08, d, 0, y - .02, 0, .03); L.suave(Mat(a, .85), w, h - y, .05, 0, y, -d / 2 + .03, .025); L.caja(m, w - .08, .02, .02, 0, .22, d / 2 - .04); } },
  aparador: { n: 'Aparador', g: 'Comedor', t: [1.4, .42, .8], c: ['madera', 'metal'], s: 'caja', f: x => cajones(x, 3, 1, .14) },
  vitrina: { n: 'Vitrina', g: 'Comedor', t: [.9, .4, 1.85], c: ['madera', 'metal'], s: 'caja', f: ({ L, w, d, h, a, b }) => { const m = Mat(a, .65); L.caja(m, w, .55, d); L.caja(m, w, h - .55, .02, 0, .55, -d / 2 + .01); [-1, 1].forEach(s => L.caja(m, .03, h - .55, d, s * (w / 2 - .015), .55)); [0, 1, 2, 3].forEach(i => L.caja(m, w, .025, d, 0, .55 + i * (h - .58) / 3)); L.caja(Mat('#dfeceb', .1, 0, 'vidrio'), w - .06, h - .6, .008, 0, .57, d / 2 - .01); [-.25, 0, .25].forEach(x => L.cil(Mat(b, .5), .05, .04, .12, x, .6 + (h - .58) / 3, 0)); } },
  // Cocina
  nevera: { n: 'Nevera', g: 'Cocina', t: [.76, .72, 1.72], c: ['#b4b6b8', '#8a8c8e'], s: 'caja', f: ({ L, w, d, h, a, b }) => { const m = Mat(a, .35, .55); L.caja(Mat('#4c4d4f', .6), w, h, d - .06, 0, 0, -.03); L.suave(m, w, h * .66 - .01, .06, 0, .03, d / 2 - .03, .012); L.suave(m, w, h * .32, .06, 0, h * .68, d / 2 - .03, .012); [[h * .42, .4], [h * .72, .3]].forEach(([y, l]) => L.caja(Mat(b, .3, .8), .022, l, .035, -w / 2 + .06, y, d / 2 + .02)); } },
  estufa: { n: 'Estufa', g: 'Cocina', t: [.76, .66, .92], c: ['#2a2b2d', '#b4b6b8'], s: 'estufa', f: ({ L, w, d, h, a, b }) => { const s = Mat(b, .35, .55), n = Mat(a, .4); L.caja(n, w, h - .02, d - .02, 0, 0, -.01); L.caja(s, w, .1, .03, 0, h - .13, d / 2 - .01); L.caja(Mat('#0f1012', .1), w - .14, .32, .01, 0, .32, d / 2); L.caja(s, w - .1, .025, .035, 0, .7, d / 2 + .01); L.caja(s, w, .16, .05, 0, h, -d / 2 + .025); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([p, q]) => { const t = L.pon(new THREE.TorusGeometry(.085, .012, 8, 20), Mat('#17181a', .7), p * w * .24, h, q * d * .2 + .03); t.rotation.x = Math.PI / 2; }); [-2, -1, 0, 1, 2].forEach(i => { L.cil(n, .018, .018, .025, i * w * .17, h - .09, d / 2 + .01, 12).rotation.x = Math.PI / 2; }); } },
  torre: { n: 'Gabinete torre con microondas', g: 'Cocina', t: [.6, .62, 2.18], c: ['@gab', '@marco'], s: 'caja', f: ({ L, w, d, h, a, b }) => { const m = Mat(b, .7); L.caja(m, w, .98, d - .02, 0, 0, -.01); L.caja(m, w, h - 1.42, d - .02, 0, 1.42, -.01); L.caja(m, w, .44, .02, 0, .98, -d / 2 + .02); [-1, 1].forEach(s => L.caja(m, .025, .44, d - .02, s * (w / 2 - .0125), .98, -.01)); puertasGab(L, w, .7, d / 2 - .01, .06, a, b, 2); L.caja(Mat(a, .55), w - .03, .17, .02, 0, .78, d / 2 - .01); puertasGab(L, w, h - 1.44, d / 2 - .01, 1.43, a, b, 2); L.caja(Mat('#bfc1c3', .35, .5), w - .1, .28, .38, 0, 1, 0); L.caja(Mat('#0f1012', .1), w - .22, .22, .01, -.04, 1.03, .19); } },
  base: { n: 'Gabinete bajo', g: 'Cocina', t: [.8, .62, .92], c: ['@gab', '@tope'], s: 'tope', f: ({ L, w, d, h, a, b, sur }) => { L.caja(Mat(sur.marco, .7), w, h - .13, d - .05, 0, .09, -.02); L.caja(Mat('#26211f'), w, .09, d - .12, 0, 0, -.05); puertasGab(L, w, h - .16, d / 2 - .035, .1, a, b, Math.max(1, Math.round(w / .42))); L.caja(Mat(b, .35), w, .04, d, 0, h - .04); } },
  fregadero: { n: 'Gabinete con fregadero', g: 'Cocina', t: [1.12, .62, .92], c: ['@gab', '@tope'], s: 'fregadero', f: x => { CATALOGO.base.f(x); const { L, h } = x, m = Mat('#b9bcbe', .25, .75); [-1, 1].forEach(s => { L.caja(m, .36, .008, .4, s * .19, h, .02); L.caja(Mat('#6c6f72', .4, .6), .31, .006, .34, s * .19, h + .005, .02); }); L.cil(m, .013, .013, .26, 0, h, -.22, 10); const t = L.pon(new THREE.TorusGeometry(.08, .011, 8, 16, Math.PI), m, 0, h + .26, -.14); t.rotation.y = Math.PI / 2; } },
  alto: { n: 'Gabinete de pared', g: 'Cocina', t: [.8, .33, .72], y: 1.46, ...mural, c: ['@gab', '@marco'], s: 'alto', f: ({ L, w, d, h, a, b }) => { L.caja(Mat(b, .7), w, h, d - .02, 0, 0, -.01); puertasGab(L, w, h, d / 2 - .01, 0, a, b, Math.max(1, Math.round(w / .42))); } },
  campana: { n: 'Campana', g: 'Cocina', t: [.76, .45, .14], y: 1.58, ...mural, c: ['#e8e4d8', '#8a8c8e'], s: 'alto', f: ({ L, w, d, h, a, b }) => { L.caja(Mat(a, .5), w, h, d); L.caja(Mat(b, .4, .5), w, .03, .01, 0, .03, d / 2 + .004); } },
  peninsula: { n: 'Península o barra', g: 'Cocina', t: [1.85, .62, .92], c: ['@marco', '@tope'], s: 'tope', f: ({ L, w, d, h, a, b, sur }) => { L.caja(Mat(a, .65), w - .04, h - .05, d - .12, 0, 0, -.02); const g = new THREE.Group(); L.pon(new THREE.BoxGeometry(.001, .001, .001), Mat(a), 0, 0, 0).add(g); const n = Math.round(w / .45), K = lapiz(g); g.rotation.y = Math.PI; puertasGab(K, w - .1, h - .16, d / 2 - .02, .09, sur.gab, a, n); L.suave(Mat(b, .35), w, .05, d, 0, h - .05, 0, .012); } },
  isla: { n: 'Isla', g: 'Cocina', t: [1.2, .7, .92], c: ['@gab', '@tope'], s: 'tope', f: ({ L, w, d, h, a, b }) => { L.caja(Mat(a, .6), w - .08, h - .05, d - .12, 0, 0, 0); puertasGab(L, w - .1, h - .16, d / 2 - .05, .07, a, a, 3); L.suave(Mat(b, .35), w, .05, d, 0, h - .05, 0, .012); } },
  congelador: { n: 'Congelador horizontal', g: 'Cocina', t: [1.05, .62, .86], c: ['#f0f1f1', '#c9cbcc'], s: 'caja', f: ({ L, w, d, h, a, b }) => { L.suave(Mat(a, .4), w, h - .09, d, 0, .02, 0, .02); L.suave(Mat(a, .35), w + .01, .08, d + .01, 0, h - .08, 0, .025); L.caja(Mat(b, .4), .12, .03, .02, 0, h - .11, d / 2 + .01); } },
  carrito: { n: 'Carrito de cocina', g: 'Cocina', t: [.7, .42, .88], c: ['madera', 'metal'], s: 'caja', f: ({ L, w, d, h, a, b }) => { L.suave(Mat(a, .6), w, .04, d, 0, h - .04, 0, .01); patas(L, Mat(b, .4, .5), w, d, h - .04, .014, .03); [.18, .5].forEach(y => L.caja(Mat(a, .7), w - .06, .02, d - .06, 0, y)); } },
  // Decoración
  alfombra: { n: 'Alfombra rectangular', g: 'Decoración', t: [2.3, 1.6, .012], c: ['textil', 'acento'], s: 'alfombra', plano: 1, f: ({ L, w, d, a, b }) => { L.pon(new THREE.BoxGeometry(w, .012, d), [0, 0, 1, 0, 0, 0].map(i => i ? ALFOMBRA(w, d, a, b) : Mat(a, 1)), 0, .008, 0, false); } },
  alfombraR: { n: 'Alfombra redonda', g: 'Decoración', t: [1.8, 1.8, .012], c: ['textil', 'acento'], s: 'alfombraR', plano: 1, f: ({ L, w, d, a, b }) => { const o = L.pon(new THREE.CylinderGeometry(w / 2, w / 2, .012, 60), [Mat(a, 1), ALFOMBRA(w, w, a, b, 1), Mat(a, 1)], 0, .008, 0, false); o.scale.z = d / w; } },
  planta: { n: 'Planta grande', g: 'Decoración', t: [.7, .7, 1.6], c: ['#4c7a4a', '#ddd5c7'], s: 'planta', f: x => planta(x, 26) },
  plantita: { n: 'Planta de mesa', g: 'Decoración', t: [.3, .3, .35], y: .75, encima: 1, c: ['#5c8a53', '#c98a5f'], s: 'planta', f: x => planta(x, 14) },
  florero: { n: 'Florero de piso', g: 'Decoración', t: [.34, .34, .95], c: ['acento', 'metal'], s: 'red', f: ({ L, w, h, a }) => { const r = w / 2; const m = Mat(a, .25, .1).clone(); m.transparent = true; m.opacity = .85; m.side = THREE.DoubleSide; L.torno(m, [[0, 0], [r * .5, 0], [r * .95, h * .2], [r, h * .33], [r * .75, h * .52], [r * .27, h * .66], [r * .25, h * .9], [r * .42, h]]); } },
  cuadro: { n: 'Cuadro', g: 'Decoración', t: [.7, .03, .9], y: 1.15, ...mural, c: ['acento', 'madera'], s: 'mural', f: ({ L, w, h, a, b }) => { L.caja(Mat(b, .6), w, h, .025); L.pon(new THREE.PlaneGeometry(w - .05, h - .05), CUADRO(a, b, 0), 0, h / 2, .014); } },
  cuadros3: { n: 'Trío de cuadros', g: 'Decoración', t: [1.3, .03, .55], y: 1.3, ...mural, c: ['acento', 'madera'], s: 'mural', f: ({ L, w, h, a, b }) => [0, 1, 2].forEach(i => { const cw = w / 3 - .05, x = (i - 1) * w / 3; L.caja(Mat(b, .6), cw, h, .025, x); L.pon(new THREE.PlaneGeometry(cw - .04, h - .04), CUADRO(i % 2 ? b : a, i % 2 ? a : b, i), x, h / 2, .014); }) },
  espejo: { n: 'Espejo', g: 'Decoración', t: [.7, .03, 1], y: 1, ...mural, c: ['metal', 'metal'], s: 'mural', f: ({ L, w, h, a }) => { L.caja(Mat(a, .5, .3), w, h, .025); L.pon(new THREE.PlaneGeometry(w - .08, h - .08), Mat('#cfdadd', .08, .55), 0, h / 2, .014); } },
  espejoR: { n: 'Espejo redondo', g: 'Decoración', t: [.75, .03, .75], y: 1.15, ...mural, c: ['metal', 'metal'], s: 'mural', f: ({ L, w, a }) => { L.cil(Mat(a, .4, .5), w / 2, w / 2, .025, 0, w / 2 - .0125, 0, 48).rotation.x = Math.PI / 2; L.pon(new THREE.CircleGeometry(w / 2 - .025, 48), Mat('#cfdadd', .08, .55), 0, w / 2, .014); } },
  reloj: { n: 'Reloj', g: 'Decoración', t: [.34, .04, .34], y: 1.6, ...mural, c: ['#c58a68', '#1d1d1f'], s: 'mural', f: ({ L, w, a, b }) => { const c = (m, r, z) => { L.cil(m, r, r, .02, 0, w / 2 - .01, z, 40).rotation.x = Math.PI / 2; }; c(Mat(a, .35, .6), w / 2, 0); c(Mat(b, .6), w / 2 - .025, .006); c(Mat(a, .35, .6), w * .2, .012); L.caja(Mat('#f4f2ee'), .008, w * .3, .004, 0, w / 2, .025); L.caja(Mat('#f4f2ee'), w * .22, .008, .004, w * .11, w / 2, .025); } },
  repisa: { n: 'Repisa', g: 'Decoración', t: [.8, .2, .2], y: 1.5, ...mural, c: ['madera', 'metal'], s: 'mural', f: ({ L, w, d, h, a, b }) => { L.caja(Mat(a, .65), w, .03, d, 0, h - .03); [-1, 1].forEach(s => { L.caja(Mat(b, .5, .4), .015, h - .03, .015, s * w * .35, 0, -d / 2 + .01); L.caja(Mat(b, .5, .4), .015, .015, d * .8, s * w * .35, h - .05, -.01); }); L.cil(Mat(b, .6), .035, .03, .14, -w * .25, h); L.cil(Mat(a, .6), .045, .045, .08, -w * .1, h); } },
  cortina: { n: 'Cortinas', g: 'Decoración', t: [1.6, .09, 2.25], y: .05, ...mural, c: ['cortina', 'metal'], s: 'cortina', f: cortina },
  arbol: { n: 'Árbol de Navidad', g: 'Decoración', t: [.95, .95, 2], c: ['#2f5a3d', 'acento'], s: 'planta', f: ({ L, w, h, a, b }) => { L.cil(Mat('#5b4030'), .04, .05, .2); for (let i = 0; i < 6; i++) L.pon(new THREE.ConeGeometry(w / 2 * (1 - i * .14), h * .27, 22), Mat(a, .95), 0, .15 + h * (.13 + i * .135), 0); for (let i = 0; i < 34; i++) { const t = i / 34, r = w / 2 * (1 - t * .85) * .93, an = i * 2.4; L.esf(Mat(i % 2 ? b : '#d9b45c', .25, .4), .034, Math.cos(an) * r, .22 + t * (h - .36), Math.sin(an) * r); } L.esf(Mat('#f0cf6b', .3, .3, 'luz'), .06, 0, h - .03, 0); } },
  // Iluminación
  lamparaPiso: { n: 'Lámpara de piso', g: 'Luz y aire', t: [.42, .42, 1.6], c: ['metal', '#f3ead8'], s: 'lampara', f: ({ L, w, h, a, b }) => { L.cil(Mat(a, .4, .4), .14, .15, .025); L.cil(Mat(a, .4, .4), .012, .012, h - .1); pantalla(L, w * .33, w * .5, .27, 0, h - .27, 0, b); } },
  lamparaMesa: { n: 'Lámpara de mesa', g: 'Luz y aire', t: [.32, .32, .5], y: .55, encima: 1, c: ['acento', '#f3ead8'], s: 'lampara', f: ({ L, w, h, a, b }) => { L.torno(Mat(a, .5), [[0, 0], [w * .25, 0], [w * .34, h * .18], [w * .2, h * .42], [.012, h * .5], [.012, h * .8], [0, h * .8]]); pantalla(L, w * .32, w * .5, h * .42, 0, h * .56, 0, b); } },
  colgante: { n: 'Lámpara colgante', g: 'Luz y aire', t: [.45, .45, .9], techo: 1, c: ['metal', '#f6e9c9'], s: 'lampara', f: ({ L, w, h, a, b }) => { L.cil(Mat(a, .5, .3), .004, .004, h - .2, 0, .2, 0, 6); L.cil(Mat(a, .5, .3), .05, .05, .02, 0, h - .02); const m = Mat(a, .5, .3, 'doble'); L.torno(m, [[w * .5, 0], [w * .47, .09], [w * .3, .17], [.03, .22]]); L.esf(Mat(b, .6, 0, 'luz'), .055, 0, .06, 0); } },
  plafon: { n: 'Lámpara de techo', g: 'Luz y aire', t: [.34, .34, .12], techo: 1, c: ['#a9a096', '#fbf4e4'], s: 'lampara', f: ({ L, w, h, a, b }) => { L.cil(Mat(a, .35, .6), w / 2, w / 2, .04, 0, h - .04); L.esf(Mat(b, .6, 0, 'luz'), w * .42, 0, h - .04, 0, .45); } },
  abanicoTecho: { n: 'Abanico de techo', g: 'Luz y aire', t: [1.3, 1.3, .35], techo: 1, c: ['madera', 'metal'], s: 'abanico', f: ({ L, g, w, h, a, b }) => { const m = Mat(b, .4, .5); L.cil(m, .012, .012, h - .1, 0, .1); L.cil(m, .1, .11, .11, 0, .08); L.esf(Mat('#fbf1da', .6, 0, 'luz'), .09, 0, .07, 0, .6); for (let i = 0; i < 5; i++) { const p = new THREE.Group(); p.rotation.y = i * 1.2566; g.add(p); lapiz(p).suave(Mat(a, .6), w / 2 - .1, .012, .13, w / 4 + .06, .13, 0, .005); } } },
  abanico: { n: 'Abanico de pie', g: 'Luz y aire', t: [.45, .4, 1.25], c: ['#e8e8e6', '#b9bbbb'], s: 'lampara', f: ({ L, w, h, a, b }) => { const m = Mat(a, .5); L.cil(m, .19, .2, .03); L.cil(m, .016, .02, h - .3); const y = h - w / 2; [0, .06].forEach(z => [1, .7, .4].forEach(k => L.pon(new THREE.TorusGeometry(w / 2 * k, .005, 6, 36), Mat(b, .4, .4), 0, y, z + .03))); L.cil(m, .06, .06, .14, 0, y - .07, -.04).rotation.x = Math.PI / 2; for (let i = 0; i < 3; i++) { const o = L.pon(new THREE.CircleGeometry(w * .22, 16), Mat('#c9d4d8', .3, 0, 'doble'), Math.cos(i * 2.094) * w * .2, y + Math.sin(i * 2.094) * w * .2, .055); o.scale.y = .7; } } },
  split: { n: 'Aire acondicionado', g: 'Luz y aire', t: [.85, .22, .3], y: 2.05, ...mural, c: ['#f7f7f6', '#d5d6d6'], s: 'mural', f: ({ L, w, d, h, a, b }) => { L.suave(Mat(a, .4), w, h, d, 0, 0, 0, .05); L.caja(Mat(b, .5), w - .1, .02, .02, 0, .04, d / 2 - .005); } },
  // Baño
  inodoro: { n: 'Inodoro', g: 'Baño', t: [.42, .68, .76], c: ['#f7f7f5', '#e9e9e6'], s: 'inodoro', f: ({ L, w, d, h, a, b }) => { const m = Mat(a, .2); L.suave(m, w, h - .36, .19, 0, .36, -d / 2 + .1, .03); const t = L.pon(new THREE.CylinderGeometry(w * .45, w * .28, .38, 28), m, 0, .19, .1); t.scale.z = 1.3; const s = L.pon(new THREE.CylinderGeometry(w * .47, w * .47, .035, 32), Mat(b, .3), 0, .4, .1); s.scale.z = 1.3; } },
  lavamanos: { n: 'Lavamanos de pedestal', g: 'Baño', t: [.56, .48, .85], c: ['#f7f7f5', '#c4c7c9'], s: 'lavamanos', f: ({ L, w, d, h, a, b }) => { const m = Mat(a, .2); L.cil(m, .08, .11, h - .15, 0, 0, -.04); L.suave(m, w, .15, d, 0, h - .15, 0, .06); const c = L.pon(new THREE.CylinderGeometry(w * .34, w * .34, .006, 32), Mat('#dcdedd', .3), 0, h + .001, .04); c.scale.z = .72; L.cil(Mat(b, .2, .8), .012, .012, .12, 0, h, -d / 2 + .08); } },
  gabBano: { n: 'Mueble con lavamanos', g: 'Baño', t: [.7, .46, .85], c: ['madera', '#f6f5f2'], s: 'lavamanos', f: ({ L, w, d, h, a, b }) => { L.caja(Mat(a, .6), w - .02, h - .3, d - .03, 0, .25); puertasGab(L, w - .03, h - .32, d / 2, .26, a, a, 2); L.suave(Mat(b, .25), w, .05, d, 0, h - .05, 0, .01); const c = L.pon(new THREE.CylinderGeometry(.17, .13, .1, 32), Mat(b, .2), 0, h + .05, .02); L.cil(Mat('#b8bbbd', .2, .8), .012, .012, .2, 0, h, -d / 2 + .06); } },
  ducha: { n: 'Plato de ducha', g: 'Baño', t: [.8, .75, .1], c: ['#c4c5c2', '#8d8f90'], s: 'ducha', f: ({ L, w, d, h, a, b }) => { L.caja(Mat(a, .6), w, .05, d); [[w, .04, 0, d / 2 - .02], [w, .04, 0, -d / 2 + .02]].forEach(q => L.caja(Mat('#efeeea', .5), q[0], h, q[1], q[2], 0, q[3])); [-1, 1].forEach(s => L.caja(Mat('#efeeea', .5), .04, h, d, s * (w / 2 - .02))); L.cil(Mat(b, .3, .7), .035, .035, .006, 0, .05); } },
  duchaCristal: { n: 'Ducha de cristal', g: 'Baño', t: [.8, .8, 2], c: ['#e9e9e6', '#b9bcbe'], s: 'ducha', f: ({ L, w, d, h, a, b }) => { L.caja(Mat(a, .5), w, .06, d); const v = Mat('#d5e8e8', .08, 0, 'vidrio'), m = Mat(b, .25, .8); L.caja(v, w, h - .06, .01, 0, .06, d / 2 - .01); L.caja(v, .01, h - .06, d, w / 2 - .01, .06); L.caja(m, w, .025, .025, 0, h - .025, d / 2 - .01); L.caja(m, .025, .025, d, w / 2 - .01, h - .025); L.cil(m, .012, .012, 1.1, -w / 2 + .06, .9, -d / 2 + .06); L.cil(m, .1, .1, .015, -w / 2 + .18, 1.98, -d / 2 + .18); } },
  // Cuarto
  camaKing: { n: 'Cama king', g: 'Cuarto', t: [1.95, 2.1, 1.1], c: ['textil', 'madera'], s: 'cama', f: x => cama(x, 2) },
  camaQueen: { n: 'Cama queen', g: 'Cuarto', t: [1.55, 2.1, 1.1], c: ['textil', 'madera'], s: 'cama', f: x => cama(x, 2) },
  camaSencilla: { n: 'Cama sencilla', g: 'Cuarto', t: [1, 1.98, .95], c: ['textil', 'madera'], s: 'cama', f: x => cama(x, 1) },
  mesaNoche: { n: 'Mesa de noche', g: 'Cuarto', t: [.48, .42, .55], c: ['madera', 'metal'], s: 'caja', f: x => cajones(x, 1, 2, .12) },
  gavetero: { n: 'Gavetero', g: 'Cuarto', t: [1.2, .48, .85], c: ['madera', 'metal'], s: 'caja', f: x => cajones(x, 2, 3, .1) },
  ropero: { n: 'Ropero', g: 'Cuarto', t: [1.5, .58, 2.1], c: ['madera', 'metal'], s: 'caja', f: ({ L, w, d, h, a, b }) => { const n = Math.max(2, Math.round(w / .5)), cw = w / n; L.caja(Mat(a, .65), w, h, d - .03, 0, 0, -.015); for (let i = 0; i < n; i++) { const x = -w / 2 + cw * (i + .5); L.caja(Mat(a, .5), cw - .012, h - .1, .02, x, .07, d / 2 - .015); L.caja(Mat(b, .4, .6), .014, .3, .025, x + (i % 2 ? -1 : 1) * (cw / 2 - .05), h * .45, d / 2 + .005); } } },
  tocador: { n: 'Tocador con espejo', g: 'Cuarto', t: [1.1, .45, 1.55], c: ['madera', 'metal'], s: 'caja', f: ({ L, w, d, h, a, b }) => { L.caja(Mat(a, .6), w, .16, d, 0, .6); patas(L, Mat(b, .5, .3), w, d, .6, .018, .05); L.caja(Mat(b, .5, .3), w * .62, h - .8, .03, 0, .8, -d / 2 + .02); L.caja(Mat('#cfdde0', .08, .6), w * .62 - .05, h - .85, .01, 0, .825, -d / 2 + .04); } },
  lavadora: { n: 'Lavadora', g: 'Lavado', t: [.69, .7, .98], c: ['#f2f3f3', '#6f7478'], s: 'lavadora', f: x => lavadora(x) },
  secadora: { n: 'Secadora', g: 'Lavado', t: [.69, .72, .98], c: ['#f2f3f3', '#c9cdd0'], s: 'lavadora', f: x => lavadora(x) },
  pileta: { n: 'Pileta de lavar', g: 'Lavado', t: [.62, .55, .88], c: ['#f0efea', '#b9bbbd'], s: 'lavamanos', f: ({ L, w, d, h, a, b }) => { const m = Mat(a, .4); patas(L, Mat(b, .4, .5), w, d, h - .3, .016, .05); L.caja(m, w, .04, d, 0, h - .3); [-1, 1].forEach(s => { L.caja(m, .035, .3, d, s * (w / 2 - .018), h - .3); L.caja(m, w, .3, .035, 0, h - .3, s * (d / 2 - .018)); }); L.cil(Mat('#b8bbbd', .2, .8), .012, .012, .16, 0, h, -d / 2 + .03); } },
  // Afuera
  sofaPatio: { n: 'Sofá de terraza', g: 'Afuera', t: [1.7, .8, .78], c: ['textil', 'madera'], s: 'sofa', f: x => patio(x, 3) },
  sillaPatio: { n: 'Butaca de terraza', g: 'Afuera', t: [.74, .78, .78], c: ['textil', 'madera'], s: 'sofa', f: x => patio(x, 1) },
  carro: { n: 'Carro', g: 'Afuera', t: [1.8, 4.4, 1.45], c: ['#8e979e', '#1d2226'], s: 'carro', f: ({ L, w, d, h, a, b }) => { const m = Mat(a, .35, .4), v = Mat(b, .15, .3), g = Mat('#17181a', .8); L.suave(m, w, h * .42, d, 0, h * .16, 0, .16); L.suave(v, w * .84, h * .4, d * .5, 0, h * .54, -d * .06, .2); L.suave(m, w * .8, .06, d * .36, 0, h * .92, -d * .07, .03); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([p, q]) => { const r = L.cil(g, .32, .32, .22, 0, 0, 0, 24); r.rotation.z = Math.PI / 2; r.position.set(p * (w / 2 - .1), .32, q * d * .31); }); [-1, 1].forEach(s => { L.caja(Mat('#fbf6e2', .3), .34, .1, .03, s * w * .33, h * .4, d / 2 - .01); L.caja(Mat('#a3201f', .3), .3, .1, .03, s * w * .35, h * .42, -d / 2 + .01); }); } },
  // Lo que traiga el usuario
  propio: { n: 'Mueble propio', g: '', t: [1, .5, .8], c: ['madera', 'metal'], s: 'caja', f: ({ L, w, d, h, a, b }) => { L.suave(Mat(a, .7), w, h, d, 0, 0, 0, .03); L.caja(Mat(b, .6), w * .98, .01, d * .98, 0, h); } },
};
const GRUPOS = ['Sala', 'Comedor', 'Cocina', 'Cuarto', 'Decoración', 'Luz y aire', 'Baño', 'Lavado', 'Afuera'];
const PAPEL = { tapiz: '#cfc8bb', acento: '#8c1338', madera: '#9a7350', metal: '#2f3033', textil: '#dcd5c8', cortina: '#e9e4da' };

// Símbolos del plano (vista desde arriba). Frente del mueble hacia +y del dibujo.
function simbolo(s, w, d, a, b) {
  const R = (x, y, ww, h, r = .03, f = a, e = '') => `<rect x="${x}" y="${y}" width="${Math.max(.01, ww)}" height="${Math.max(.01, h)}" rx="${r}" fill="${f}" ${e}/>`, x = -w / 2, y = -d / 2, osc = 'fill-opacity=".18"', n = '#000';
  const C = (cx, cy, rx, ry, f = a, e = '') => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${f}" ${e}/>`;
  switch (s) {
    case 'sofa': return R(x, y, w, d, .08) + R(x + .02, y + .02, w - .04, .2, .06, n, osc) + R(x + .02, y + .02, .14, d - .04, .05, n, osc) + R(x + w - .16, y + .02, .14, d - .04, .05, n, osc);
    case 'sofaL': return `<path d="M${x} ${y}H${-x}V${-y}H${-x - .74}V${y + .92}H${x}Z" fill="${a}" stroke-linejoin="round"/>` + R(x + .02, y + .02, w - .04, .2, .06, n, osc) + R(x + .02, y + .02, .14, .88, .05, n, osc);
    case 'cama': return R(x, y, w, d, .05) + R(x, y, w, .08, .02, b) + R(x + .08, y + .14, w / 2 - .12, .34, .08, '#fff') + (w > 1.2 ? R(.04, y + .14, w / 2 - .12, .34, .08, '#fff') : '') + `<path d="M${x} ${y + d * .32}H${-x}" stroke="#0005" stroke-width=".02"/>`;
    case 'lavadora': return R(x, y, w, d, .03) + C(0, .03, w * .32, w * .32, '#d3d8da');
    case 'carro': return R(x, y, w, d, .35) + R(x + .18, y + d * .2, w - .36, d * .5, .2, b, 'fill-opacity=".75"') + R(x + .28, y + d * .3, w - .56, d * .28, .08);
    case 'silla': return R(x, y, w, d, .07) + R(x, y, w, .08, .03, n, 'fill-opacity=".35"');
    case 'red': return C(0, 0, w / 2, d / 2) + C(0, 0, w * .1, d * .1, n, osc);
    case 'alfombra': return R(x, y, w, d, .02, a, 'fill-opacity=".75"') + R(x + .08, y + .08, w - .16, d - .16, .01, 'none', `stroke="${b}" stroke-width=".025"`);
    case 'alfombraR': return C(0, 0, w / 2, d / 2, a, 'fill-opacity=".75"') + C(0, 0, w / 2 - .1, d / 2 - .1, 'none', `stroke="${b}" stroke-width=".025"`);
    case 'planta': return Array.from({ length: 8 }, (_, i) => `<ellipse cx="${w * .27}" cy="0" rx="${w * .24}" ry="${w * .1}" fill="${a}" transform="rotate(${i * 45})"/>`).join('') + C(0, 0, w * .14, w * .14, b);
    case 'lampara': return C(0, 0, w / 2, d / 2, b, 'fill-opacity=".9"') + `<path d="M${x * .6} 0H${-x * .6}M0 ${y * .6}V${-y * .6}" stroke="#0008" stroke-width=".015"/>`;
    case 'abanico': return Array.from({ length: 5 }, (_, i) => `<rect x=".08" y="-.06" width="${w / 2 - .08}" height=".12" rx=".04" fill="${a}" fill-opacity=".6" transform="rotate(${i * 72})"/>`).join('');
    case 'cortina': return R(x, -.03, w * .27, .06, .03) + R(-x - w * .27, -.03, w * .27, .06, .03) + R(x, -.006, w, .012, 0, b);
    case 'alto': return R(x, y, w, d, 0, 'none', 'stroke-dasharray=".06 .04"');
    case 'tope': return R(x, y, w, d, .01, b);
    case 'fregadero': return R(x, y, w, d, .01, b) + R(-.37, -.18, .35, .4, .04, '#b9bcbe') + R(.02, -.18, .35, .4, .04, '#b9bcbe');
    case 'estufa': return R(x, y, w, d, .02) + [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([p, q]) => C(p * w * .24, q * d * .2, .09, .09, 'none', 'stroke="#fff9" stroke-width=".02"')).join('');
    case 'inodoro': return R(x, y, w, .2, .03) + C(0, .1, w * .45, d * .35);
    case 'lavamanos': return R(x, y, w, d, .08, s === 'gab' ? a : '#f7f7f5') + C(0, .03, w * .33, d * .3, '#d9dddd');
    case 'ducha': return R(x, y, w, d, .01) + `<path d="M${x} ${y}L${-x} ${-y}M${-x} ${y}L${x} ${-y}" stroke="#0004" stroke-width=".012"/>`;
    default: return R(x, y, w, d, .025);
  }
}
