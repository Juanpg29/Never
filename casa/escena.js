// Escena 3D: arquitectura, luces, cámaras y selección.
const TEX = (() => {
  const memo = new Map();
  const mezcla = (c, k) => { const o = new THREE.Color(c), h = {}; o.convertLinearToSRGB(); o.getHSL(h); o.setHSL(h.h, h.s, Math.max(0, Math.min(1, h.l + k))); return '#' + [o.r, o.g, o.b].map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join(''); };
  const az = n => { const s = Math.sin(n * 91.7) * 43758.5; return s - Math.floor(s); };
  const dib = {
    mosaico: [.8, (k, c) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { k.fillStyle = mezcla(c, (az(i * 4 + j) - .5) * .05); k.fillRect(i * 128, j * 128, 128, 128); k.fillStyle = mezcla(c, -.07); for (let q = 0; q < 9; q++) k.fillRect(i * 128 + az(q + i) * 100, j * 128 + az(q * 3 + j) * 122, 26, 2); }
      const b = '#8f5230'; k.strokeStyle = b; k.lineWidth = 8; [243, 269].forEach(v => { k.beginPath(); k.moveTo(v, 0); k.lineTo(v, 512); k.moveTo(0, v); k.lineTo(512, v); k.stroke(); });
      const lazo = (x, y, w, h) => { k.lineWidth = 9; k.strokeRect(x - w / 2, y - h / 2, w, h); k.fillStyle = b; if (w > h) { k.fillRect(x - w / 2 - 14, y - h / 2 + 10, 30, h - 20); k.fillRect(x + w / 2 - 16, y - h / 2 + 10, 30, h - 20); } else { k.fillRect(x - w / 2 + 10, y - h / 2 - 14, w - 20, 30); k.fillRect(x - w / 2 + 10, y + h / 2 - 16, w - 20, 30); } };
      [[0, 256], [512, 256]].forEach(p => lazo(p[0], p[1], 150, 96)); [[256, 0], [256, 512]].forEach(p => lazo(p[0], p[1], 96, 150)); k.lineWidth = 8; [[0, 0], [512, 0], [0, 512], [512, 512]].forEach(p => { k.strokeRect(p[0] - 62, p[1] - 62, 124, 124); });
      k.strokeStyle = 'rgba(90,75,60,.35)'; k.lineWidth = 2; for (let i = 0; i <= 4; i++) { k.beginPath(); k.moveTo(i * 128, 0); k.lineTo(i * 128, 512); k.moveTo(0, i * 128); k.lineTo(512, i * 128); k.stroke(); } }],
    porcelana: [1.2, (k, c) => { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { k.fillStyle = mezcla(c, (az(i * 2 + j) - .5) * .025); k.fillRect(i * 256, j * 256, 256, 256); } junta(k, mezcla(c, -.13), 256, 256); }],
    madera: [1.4, (k, c) => { for (let j = 0; j < 8; j++) { const o = az(j) * 512; for (const s of [-512, 0]) { k.fillStyle = mezcla(c, (az(j * 7) - .5) * .09); k.fillRect(o + s, j * 64, 510, 63); k.fillStyle = mezcla(c, -.09); k.globalAlpha = .35; for (let q = 0; q < 9; q++) k.fillRect(o + s + az(q * j + 1) * 400, j * 64 + az(q + j) * 60, 60 + az(q) * 100, 1.5); k.globalAlpha = 1; } } k.fillStyle = mezcla(c, -.2); for (let j = 0; j < 8; j++) k.fillRect(0, j * 64 + 63, 512, 1.5); }],
    espiga: [1, (k, c) => { k.fillStyle = mezcla(c, -.16); k.fillRect(0, 0, 512, 512); const a = 128, l = 64; for (let x = -1; x < 5; x++) for (let y = -4; y < 12; y++) for (const s of [0, 1]) { k.save(); k.beginPath(); k.fillStyle = mezcla(c, (az(((x + 5) % 4) * 13 + ((y + 8) % 8) * 5 + s * 3) - .5) * .11); const X0 = x * 2 * a + s * a, Y0 = y * l, d = a; k.moveTo(X0 + 1, Y0 + (s ? d : 0) + 1); k.lineTo(X0 + a - 1, Y0 + (s ? 0 : d) + 1); k.lineTo(X0 + a - 1, Y0 + (s ? 0 : d) + l - 1); k.lineTo(X0 + 1, Y0 + (s ? d : 0) + l - 1); k.fill(); k.restore(); } }],
    cemento: [3, (k, c) => { k.fillStyle = c; k.fillRect(0, 0, 512, 512); for (let i = 0; i < 60; i++) { const x = az(i) * 512, y = az(i + 99) * 512, r = 40 + az(i * 3) * 90; for (const [p, q] of [[0, 0], [512, 0], [-512, 0], [0, 512], [0, -512]]) { const g = k.createRadialGradient(x + p, y + q, 0, x + p, y + q, r); const t = mezcla(c, i % 2 ? .03 : -.03); g.addColorStop(0, t); g.addColorStop(1, t + '00'); k.globalAlpha = .4; k.fillStyle = g; k.fillRect(0, 0, 512, 512); } } k.globalAlpha = 1; }],
    terrazo: [1, (k, c) => { k.fillStyle = c; k.fillRect(0, 0, 512, 512); const cs = ['#b98d6b', '#8a8f8c', '#d3b999', '#5f6361', '#c9a7a0']; for (let i = 0; i < 260; i++) { k.fillStyle = cs[i % 5]; k.save(); k.translate(12 + az(i) * 488, 12 + az(i + 500) * 488); k.rotate(az(i * 2) * 6); k.fillRect(-4, -3, 4 + az(i * 5) * 9, 3 + az(i * 7) * 6); k.restore(); } }],
    marmol: [1.6, (k, c) => { k.fillStyle = c; k.fillRect(0, 0, 512, 512); k.strokeStyle = mezcla(c, -.22); for (let i = 0; i < 9; i++) { k.globalAlpha = .12 + az(i) * .3; k.lineWidth = 1 + az(i * 3) * 2.5; k.beginPath(); let x = az(i * 9) * 512, y = 0; k.moveTo(x, y); while (y < 512) { x += (az(x + y) - .35) * 60; y += 34; k.lineTo(x, y); } k.stroke(); } k.globalAlpha = 1; junta(k, mezcla(c, -.1), 256, 512); }],
    barro: [.9, (k, c) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { k.fillStyle = mezcla(c, (az(i * 3 + j) - .5) * .1); k.fillRect(i * 171, j * 171, 171, 171); } junta(k, mezcla(c, .2), 170.7, 170.7, 6); }],
    loseta: [.6, (k, c) => { k.fillStyle = c; k.fillRect(0, 0, 512, 512); junta(k, mezcla(c, -.12), 128, 128, 3); }],
    retro: [.4, (k, c) => { k.fillStyle = '#f4f1ea'; k.fillRect(0, 0, 512, 512); k.strokeStyle = c; for (const x of [0, 256, 512]) { k.lineWidth = 14; [-26, 0, 26].forEach(o => { k.beginPath(); k.moveTo(x + o, 0); k.lineTo(x + o, 512); k.stroke(); }); } for (const x of [0, 256, 512]) for (const y of [128, 384]) { k.fillStyle = '#f4f1ea'; k.beginPath(); k.arc(x, y, 62, 0, 7); k.fill(); k.lineWidth = 20; k.stroke(); k.fillStyle = '#b9b48f'; k.beginPath(); k.arc(x, y, 26, 0, 7); k.fill(); } junta(k, '#d8d2c6', 256, 256, 3); }],
  };
  function junta(k, c, a, b, g = 3) { k.fillStyle = c; for (let x = 0; x < 512; x += a) k.fillRect(x, 0, g, 512); for (let y = 0; y < 512; y += b) k.fillRect(0, y, 512, g); }
  const lienzo = (tipo, c) => { const q = tipo + c; if (!memo.has(q)) { const cv = document.createElement('canvas'); cv.width = cv.height = 512; (dib[tipo] || dib.porcelana)[1](cv.getContext('2d'), c); memo.set(q, cv); } return memo.get(q); };
  return { lienzo, mat(tipo, c, w, h, rough = .6) { const t = new THREE.CanvasTexture(lienzo(tipo, c)), m = (dib[tipo] || dib.porcelana)[0]; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / m, h / m); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, roughness: rough }); } };
})();

class Escena {
  constructor(caja, avisos) {
    this.caja = caja; this.on = avisos; this.modo = 'orbita'; this.sel = null; this.fotos = {};
    THREE.ColorManagement.legacyMode = false;
    const r = this.r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    r.outputEncoding = THREE.sRGBEncoding; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    r.domElement.setAttribute('aria-label', 'Vista 3D de la casa'); caja.append(r.domElement);
    this.s = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(42, 1, .08, 160);
    this.orb = new THREE.OrbitControls(this.cam, r.domElement); Object.assign(this.orb, { enableDamping: false, maxPolarAngle: 1.45, minDistance: 1.5, maxDistance: 70, screenSpacePanning: false });
    this.orb.addEventListener('change', () => this.pide());
    this.amb = new THREE.HemisphereLight('#ffffff', '#ddd8d0', .8); this.sol = new THREE.DirectionalLight('#fff8ee', 1.1); this.sol.castShadow = true; this.sol.shadow.mapSize.set(2048, 2048); this.sol.shadow.bias = -.0006; this.sol.shadow.normalBias = .02;
    this.sol.shadow.camera.near = 1;
    this.focos = []; this.s.add(this.amb, this.sol, this.sol.target);
    this.casa = new THREE.Group(); this.muebles = new THREE.Group(); this.marca = new THREE.Group(); this.s.add(this.casa, this.muebles, this.marca);
    this.ray = new THREE.Raycaster(); this.teclas = new Set(); this.yaw = 0; this.pitch = -.06;
    this.gestos(); new ResizeObserver(() => this.medir()).observe(caja); this.medir();
  }
  medir() { const w = this.caja.clientWidth, h = this.caja.clientHeight; if (!w || !h) return; this.r.setSize(w, h); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.pide(); }
  pide() { if (!this.pend) { this.pend = true; requestAnimationFrame(t => { this.pend = false; this.pinta(t); }); } }
  pinta(t) {
    if (this.modo === 'caminar') this.paso(t);
    const orb = this.modo === 'orbita', oculta = id => { const w = this.p.paredes.find(q => q.id === id); if (!orb || !w || !w.out) return false; const c = this.cam.position; return w.eje === 'x' ? (c.z - w.p) * w.out[1] > 0 : (c.x - w.p) * w.out[0] > 0; };
    const ver = o => { if (o.userData.pared) o.visible = !oculta(o.userData.pared); if (o.userData.soloDentro) o.visible = !orb; };
    // Las luces disponibles van a los cuartos más cercanos a donde se mira.
    if (this.p && this.p.focos.length > this.focos.length) { const c = orb ? this.orb.target : this.cam.position; [...this.p.focos].sort((a, b) => Math.hypot(a[0] - c.x, a[1] - c.z) - Math.hypot(b[0] - c.x, b[1] - c.z)).slice(0, this.focos.length).forEach((q, i) => this.focos[i].position.set(q[0], this.p.H - .25, q[1])); }
    this.casa.children.forEach(ver); this.muebles.children.forEach(o => { ver(o); if (o.userData.gira) o.userData.gira.rotation.y = Math.atan2(this.cam.position.x - o.position.x, this.cam.position.z - o.position.z) - o.rotation.y; });
    this.r.render(this.s, this.cam);
  }
  limpia(g) { g.traverse(o => { if (o.geometry) o.geometry.dispose(); [].concat(o.material || []).forEach(m => m.map && (m.map.dispose(), m.dispose())); }); g.clear(); }

  arma(st) {
    this.st = st; const p = this.p = plano(st.dims), s = st.sur, { W, L, H } = st.dims, G = this.casa; this.limpia(G);
    const add = (o, pared, sur) => { if (pared) o.userData.pared = pared; if (sur) o.userData.sur = sur; o.receiveShadow = true; G.add(o); return o; };
    const caja = (m, w, h, d, x, y, z, pared, sur) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y + h / 2, z); o.castShadow = true; return add(o, pared, sur); };
    const color = k => Mat(s[k] || '#dddddd', .92);
    // pisos
    const piso = (k, [x0, z0, x1, z1], y = 0, tri) => { const f = s.pisos[k] || { m: 'cemento', c: '#b7b3ab' }, w = x1 - x0, d = z1 - z0, g = new THREE.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); const m = TEX.mat(f.m, f.c, w, d, f.m === 'marmol' || f.m === 'porcelana' ? .35 : .62); m.map.offset.set(x0 / 1, -z1 / 1); if (tri) { g.setIndex([1, 2, 3]); } const o = new THREE.Mesh(g, m); o.position.set(x0 + w / 2, y, z0 + d / 2); add(o, null, 'piso:' + k); };
    p.pisos.forEach(q => piso(q.k, q.r, q.y, q.tri)); const e = p.borde;
    p.huella.forEach(([x0, z0, x1, z1]) => caja(Mat('#c9c5bd', 1), x1 - x0 + 2 * e, .12, z1 - z0 + 2 * e, (x0 + x1) / 2, -.125, (z0 + z1) / 2));
    if (p.terreno) { const o = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), Mat('#8ea668', 1)); o.rotation.x = -Math.PI / 2; o.position.set(W / 2, -.3, L / 2); o.userData.soloDentro = 1; add(o); }
    // paredes con sus huecos
    for (const w of p.paredes) {
      const mas = color(w.mas || 'x'), men = color(w.menos || 'x'), fuera = Mat('#efece6', 1), corte = Mat('#5a5652', 1);
      const A = w.mas ? mas : fuera, B = w.menos ? men : fuera, lado = w.mas || w.menos;
      const mats = w.eje === 'x' ? [fuera, fuera, corte, fuera, A, B] : [A, B, corte, fuera, fuera, fuera];
      const HH = w.alto || H, tr = (a, b, y0, y1) => { if (b - a < .01 || y1 - y0 < .01) return; const m = (a + b) / 2; (w.eje === 'x' ? caja(mats, b - a, y1 - y0, w.t, m, y0, w.p, w.id, lado) : caja(mats, w.t, y1 - y0, b - a, w.p, y0, m, w.id, lado)).userData.caras = w.eje === 'x' ? { 4: w.mas, 5: w.menos } : { 0: w.mas, 1: w.menos }; };
      let c = w.a; for (const h of w.hu) { tr(c, h.a, 0, HH); tr(h.a, h.b, 0, h.y0); tr(h.a, h.b, h.y1, HH); c = h.b; this.hueco(w, h, s, add); } tr(c, w.b, 0, HH);
    }
    (p.columnas || []).forEach(([x, z, a]) => caja(color('fachada'), a, H, a, x, 0, z, null, 'fachada'));
    if (p.esc) this.escalera(p, s, add);
    // losetas
    for (const l of p.losetas) { const w = l.b - l.a, m = (l.a + l.b) / 2, x = l.eje === 'x', o = new THREE.Mesh(new THREE.PlaneGeometry(w, l.h), TEX.mat(s.estiloLosaBano === 'loseta' ? 'loseta' : l.tipo, s[l.sur] || '#f4f3f0', w, l.h, .3)); o.position.set(x ? m : l.p, l.y + l.h / 2, x ? l.p : m); o.rotation.y = x ? (l.n > 0 ? 0 : Math.PI) : l.n * Math.PI / 2; add(o, l.pared, l.sur); }
    // techo (solo al caminar) con el hueco de la escalera
    const te = (x0, z0, x1, z1, y = H) => { const o = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, .12, z1 - z0), Mat(s.techo, 1)); o.position.set((x0 + x1) / 2, y + .06, (z0 + z1) / 2); o.castShadow = true; o.userData.soloDentro = 1; add(o, null, 'techo'); };
    if (!p.esc) p.techos.forEach(r => te(...r)); else { const ex = p.esc.x, e0 = p.Z(1.9), e1 = p.Z(5.1); te(ex, 0, W + .1, L + .1); te(-.1, 0, ex, e0); te(-.1, e1, ex, L + .1); te(-.1, e0 - .1, ex + .1, e1 + .1, H + 1.7);
    [[.1, e1 - e0, ex + .05, (e0 + e1) / 2], [.1, e1 - e0, -.05, (e0 + e1) / 2], [ex, .1, ex / 2, e0 - .05], [ex, .1, ex / 2, e1 + .05]].forEach(([w, d, x, z]) => { const o = caja(color('sala'), w, 1.7, d, x, H + .001, z, null, 'sala'); o.userData.soloDentro = 1; }); }
    const k = Math.max(1, L / 8.65), c = this.sol.shadow.camera, R = 7 * k; this.sol.position.set(W + 5.5, 8.5 * k, -1.5); this.sol.target.position.set(W / 2, 0, L / 2); Object.assign(c, { left: -R, right: R, top: R, bottom: -R, far: 30 * k }); c.updateProjectionMatrix();
    const nf = Math.min(8, p.focos.length); while (this.focos.length > nf) this.s.remove(this.focos.pop()); while (this.focos.length < nf) { const f = new THREE.PointLight('#ffd9a3', 0, 7, 1.6); this.focos.push(f); this.s.add(f); } this.focos.forEach((f, i) => f.position.set(p.focos[i][0], H - .25, p.focos[i][1]));
    this.luz(st.luz); this.pide();
  }
  luz(v) {
    const n = v === 'noche', d = this.modo === 'caminar'; this.s.background = new THREE.Color(n ? '#232a3a' : d ? '#dcebf2' : getComputedStyle(this.caja.parentNode).backgroundColor);
    this.amb.intensity = n ? (d ? .32 : .3) : d ? .74 : .56; this.amb.color.set(n ? '#aab6d8' : '#ffffff'); this.sol.intensity = n ? .08 : d ? .8 : .62; this.sol.color.set(n ? '#8fa4d8' : '#fff8ee');
    this.focos.forEach(f => f.intensity = n ? 1.1 : d ? .12 : 0); this.pide();
  }
  hueco(w, h, s, add) {
    const g = new THREE.Group(), L = lapiz(g), a = h.b - h.a, al = h.y1 - h.y0, m = (h.a + h.b) / 2, bl = Mat('#f3f3f1', .5);
    if (w.eje === 'x') g.position.set(m, h.y0, w.p); else { g.position.set(w.p, h.y0, m); g.rotation.y = Math.PI / 2; }
    const marco = (c, e = .04) => { [-1, 1].forEach(q => L.caja(c, e, al, w.t + .02, q * (a / 2 - e / 2))); L.caja(c, a, e, w.t + .02, 0, al - e); if (h.y0) L.caja(c, a, e, w.t + .02); };
    if (h.k === 'persiana') { marco(bl); const n = Math.round(al / .11); for (let i = 0; i < n; i++) { const o = L.caja(Mat('#e9eceb', .4), a - .06, .008, .1, 0, .05 + i * (al - .08) / n, 0); o.rotation.x = .75; o.castShadow = false; } }
    if (h.k === 'puerta') { const c = Mat(s.puerta, .6); marco(c, .05); L.caja(c, a - .1, al - .05, .05); for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) L.caja(c, .13, .17, .07, (i - 1.5) * (a - .14) / 4, .12 + j * (al - .2) / 7); L.esf(Mat('#b9975a', .3, .7), .03, -a / 2 + .11, .98, .07); L.esf(Mat('#b9975a', .3, .7), .022, -a / 2 + .11, 1.13, .06); g.traverse(o => o.userData.sur = 'puerta'); }
    if (h.k === 'puertaInt' || (h.k === 'puertaVidrio' && h.abierta)) { const c = Mat(s.puertaInt || '#efece4', .6), [q, l] = h.g, x = (q === 'a') !== (w.eje === 'z') ? -1 : 1, v = h.k === 'puertaVidrio', o = new THREE.Group(), K = lapiz(o); marco(bl, .045); K.caja(v ? bl : c, a - .1, al - .06, .04, -x * (a - .1) / 2, .01); [0, 1, 2, 3].forEach(i => v ? K.caja(Mat('#a9c0c4', .2), a * .42, .34, .046, -x * (a - .1) / 2, .3 + i * .42) : i < 2 && K.caja(c, a - .34, al * .36, .052, -x * (a - .1) / 2, .16 + i * al * .46)); K.esf(Mat('#b9975a', .3, .7), .03, -x * (a - .19), 1, .04); K.esf(Mat('#b9975a', .3, .7), .03, -x * (a - .19), 1, -.04); o.position.set(x * (a / 2 - .05), 0, l * w.t / 2); o.rotation.y = x * l * 1.45; g.add(o); g.traverse(t => { if (t.material === c) t.userData.sur = 'puertaInt'; }); }
    if (h.k === 'bloques') { const n = Math.round(a / .2), m = Math.max(2, Math.round(al / .18)); for (let i = 0; i <= n; i++) L.caja(bl, .035, al, w.t, -a / 2 + i * a / n); for (let j = 0; j <= m; j++) L.caja(bl, a, .035, w.t, 0, j * al / m - .017); }
    if (h.k === 'tablillas') { const c = Mat(s.tablillero || '#f3f3f1', .7), n = Math.max(1, Math.round(a / .8)), f = .32; marco(c); for (let i = 0; i <= n; i++) L.caja(c, .035, al, f, -a / 2 + .018 + i * (a - .036) / n, 0, f / 2); for (let j = 0; j < 5; j++) L.caja(c, a, .035, f, 0, j * al / 5, f / 2); L.caja(c, a, al, .02, 0, 0, f); g.traverse(t => t.userData.sur = 'tablillero'); }
    if (h.k === 'tubos') { const n = Math.max(1, Math.round(a / 1)); for (let i = 1; i < n; i++) L.caja(Mat('#8d9296', .4, .6), .05, al, .05, -a / 2 + i * a / n); }
    if (h.k === 'corrediza') { marco(bl, .05); [-1, 1].forEach(q => { const x = q * a / 4; L.caja(Mat('#cfe3ea', .05, 0, 'vidrio'), a / 2 - .06, al - .1, .012, x, .05, q * .025).castShadow = false; [-1, 1].forEach(k => L.caja(bl, .045, al - .08, .03, x + k * (a / 4 - .03), .04, q * .025)); }); }
    if (h.k === 'puertaVidrio' && !h.abierta) { marco(bl); [-1, 1].forEach(q => L.caja(bl, .1, al - .04, .035, q * (a / 2 - .09))); L.caja(bl, a - .08, .1, .035); L.caja(bl, a - .08, .1, .035, 0, al - .14); L.caja(Mat('#b9cbc7', .5), a - .27, al - .22, .012, 0, .1); L.caja(Mat('#9b9d9e', .3, .7), .1, .02, .09, a / 2 - .12, .98); }
    if (h.k === 'closet') { const c = Mat('#e4dfc9', .7); marco(c); for (let q = -1; q < 2; q += 2) { L.caja(c, a / 2 - .05, al - .05, .02, q * a / 4); for (let i = 0; i < 26; i++) L.caja(c, a / 2 - .12, .012, .035, q * a / 4, .1 + i * (al - .2) / 26).rotation.x = .5; } }
    add(g, w.id);
  }
  escalera(p, s, add) {
    const { x, z0, z1, muro, n, alto } = p.esc, H = p.H, g = new THREE.Group(), L = lapiz(g), pas = Mat(s.escalera, .6), bar = Mat(s.baranda, .5, .1), dz = (z1 - z0) / n, dy = alto / n, m = dy / dz;
    const barra = (mt, y0, za, y1, zb, xx, e, al) => { const l = Math.hypot(zb - za, y1 - y0), o = L.pon(new THREE.BoxGeometry(e, al, l), mt, xx, (y0 + y1) / 2, (za + zb) / 2); o.rotation.x = -Math.atan2(y1 - y0, zb - za); };
    for (let i = 0; i < n; i++) if ((i + 1) * dy < H + 1) L.caja(pas, x - .06, .04, dz + .03, x / 2, (i + 1) * dy - .04, z0 + (i + .5) * dz);
    [.03, x - .03].forEach(q => barra(pas, 0, z0, alto - .06, z1, q, .05, .2));
    const zT = Math.min(muro, z0 + (H - .95) / m), y = z => (z - z0) * m; const est = s.estiloBaranda || 'hierro';
    L.caja(pas, .06, H, .06, x - .03, 0, z0 - .02); barra(pas, .92, z0, y(zT) + .92, zT, x - .03, .05, .06);
    if (est === 'cristal') { const v = new THREE.Shape(); v.moveTo(z0, .08); v.lineTo(zT, y(zT) + .08); v.lineTo(zT, y(zT) + .9); v.lineTo(z0, .9); const o = L.pon(new THREE.ShapeGeometry(v), Mat('#cfe3e4', .06, 0, 'vidrio').clone(), x - .03, 0, 0, false); o.material.side = THREE.DoubleSide; o.rotation.y = -Math.PI / 2; o.scale.z = -1; }
    else { const q = est === 'madera' ? .034 : .014, paso = est === 'madera' ? .13 : .115; for (let z = z0 + .1; z < zT; z += paso) L.caja(bar, q, .88, q, x - .03, y(z) + .04, z); if (est === 'hierro') for (const z of [z0 + .55, z0 + 1.25]) if (z < zT) [-1, 1].forEach(k => { const t = L.pon(new THREE.TorusGeometry(.055, .006, 6, 18), bar, x - .03, y(z) + .5 + k * .09, z); t.rotation.y = Math.PI / 2; }); }
    // muro del reloj, cortado siguiendo la escalera
    const f = new THREE.Shape(), corte = Math.max(.3, y(muro) - .15), zt = Math.min(p.Z(5.2), muro + (H - corte) / m); f.moveTo(muro, 0); f.lineTo(p.Z(5.2), 0); f.lineTo(p.Z(5.2), H); f.lineTo(zt, H); f.lineTo(muro, corte);
    const mu = new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: .06, bevelEnabled: false }), Mat(s.sala, .92)); mu.rotation.y = -Math.PI / 2; mu.position.x = x + .06; mu.castShadow = true; add(mu, null, 'sala');
    g.traverse(o => o.userData.sur = o.material === bar ? 'baranda' : 'escalera'); add(g);
  }

  pon(items, st) { this.st = st; this.items = items; this.limpia(this.muebles); this.mapa = new Map(); items.forEach(i => this.uno(i)); this.marcar(this.sel); }
  uno(i) {
    const T = CATALOGO[i.t] || CATALOGO.propio, viejo = this.mapa.get(i.id); if (viejo) { this.limpia(viejo); this.muebles.remove(viejo); }
    const g = new THREE.Group(), col = colorDe(this.st, i), h = i.h;
    if (i.foto && i.modo !== 'modelo') {
      const dentro = new THREE.Group(), src = this.fotos[i.foto]; g.add(dentro);
      if (src) { const t = new THREE.TextureLoader().load(src, () => this.pide()); t.encoding = THREE.sRGBEncoding; const o = new THREE.Mesh(new THREE.PlaneGeometry(i.w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: .35, side: THREE.DoubleSide })); o.position.y = h / 2; o.castShadow = true; dentro.add(o); }
      if (!i.mural) g.userData.gira = dentro; else dentro.position.z = .02;
      const b = new THREE.Mesh(new THREE.PlaneGeometry(i.w, i.d), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .16, depthWrite: false })); b.rotation.x = -Math.PI / 2; b.position.y = .006; if (!i.mural) g.add(b);
    } else T.f({ L: lapiz(g), g, w: i.w, d: i.d, h, a: col[0], b: col[1], sur: this.st.sur });
    g.userData.item = i.id; this.muebles.add(g); this.mapa.set(i.id, g); this.lugar(i); this.pide();
  }
  lugar(i) {
    const g = this.mapa.get(i.id); if (!g) return; const T = CATALOGO[i.t] || CATALOGO.propio; g.position.set(i.x, T.techo ? this.st.dims.H - i.h : i.y || 0, i.z); g.rotation.y = i.r * Math.PI / 180;
    g.userData.pared = esMural(i) && i.t !== 'tv' ? paredCerca(this.p, i)?.id : null; if (!g.userData.pared) g.visible = true; g.userData.soloDentro = T.techo && !T.s.startsWith('abanico') && i.t !== 'colgante' ? 1 : 0; if (this.sel === i.id) this.marcar(i.id); this.pide();
  }
  marcar(id) {
    this.sel = id; this.limpia(this.marca); const i = this.items && this.items.find(k => k.id === id), g = i && this.mapa.get(id); this.pide(); if (!g) return;
    const T = CATALOGO[i.t] || CATALOGO.propio, geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(i.w + .04, i.h + .03, i.d + .04)), m = new THREE.LineBasicMaterial({ color: '#e0115f' }), l = new THREE.LineSegments(geo, m); l.position.y = i.h / 2; const q = new THREE.Group(); q.add(l);
    if (!T.techo && !esMural(i)) { const f = new THREE.Mesh(new THREE.CircleGeometry(.09, 3), new THREE.MeshBasicMaterial({ color: '#e0115f', side: THREE.DoubleSide })); f.rotation.set(-Math.PI / 2, 0, -Math.PI / 2); f.position.set(0, .02, i.d / 2 + .16); q.add(f); }
    q.position.copy(g.position); q.rotation.copy(g.rotation); this.marca.add(q);
  }

  vista(v) {
    const p = this.p, lejos = Math.max(1, 1.25 / this.cam.aspect);
    if (this.modo === 'caminar') { const c = p.pie(v); this.cam.position.set(c[0], 1.58, c[1]); this.yaw = c[2]; this.pitch = -.12; }
    else { const V = p.vista(v, lejos, this.cam.aspect); this.cam.position.set(...V[0]); this.orb.target.set(...V[1]); this.orb.update(); }
    this.pide();
  }
  cambiar(m) { this.modo = m; this.orb.enabled = m === 'orbita'; this.cam.fov = m === 'caminar' ? 68 : 42; this.cam.rotation.order = 'YXZ'; this.cam.updateProjectionMatrix(); this.ir = null; this.teclas.clear(); if (m === 'orbita') this.cam.rotation.z = 0; this.luz(this.st.luz); this.vista('todo'); }
  libre(x, z) { const r = .2, p = this.p, e = p.esc; if (!enHuella(p, x, z, r)) return false; if (e && x < e.x + r && z > e.z0 && z < p.Z(5.2) + r) return false; return !p.paredes.some(w => { const [a, b] = w.eje === 'x' ? [x, z] : [z, x]; return Math.abs(b - w.p) < w.t / 2 + .13 && a > w.a - .05 && a < w.b + .05 && !w.hu.some(h => pasable(h) && a > h.a + .1 && a < h.b - .1); }); }
  paso(t) {
    const dt = Math.min(.05, (t - (this.t0 || t)) / 1000); this.t0 = t; const k = this.teclas; let f = (k.has('w') ? 1 : 0) - (k.has('s') ? 1 : 0), l = (k.has('d') ? 1 : 0) - (k.has('a') ? 1 : 0); const c = this.cam.position; let dx = 0, dz = 0;
    if (f || l) { this.ir = null; const v = 1.7 * dt, s = Math.sin(this.yaw), q = Math.cos(this.yaw); dx = (s * f - q * l) * v; dz = (q * f + s * l) * v; }
    else if (this.ir) { const ax = this.ir.x - c.x, az = this.ir.z - c.z, d = Math.hypot(ax, az); if (d < .06) this.ir = null; else { const v = Math.min(d, 2.1 * dt); dx = ax / d * v; dz = az / d * v; } }
    if (dx || dz) { const x0 = c.x, z0 = c.z; if (this.libre(c.x + dx, c.z)) c.x += dx; if (this.libre(c.x, c.z + dz)) c.z += dz; if (Math.abs(c.x - x0) + Math.abs(c.z - z0) < 1e-5) this.ir = null; }
    c.y = 1.58; this.cam.rotation.set(this.pitch, this.yaw + Math.PI, 0); if (f || l || this.ir) this.pide(); else this.t0 = 0;
  }
  apunta(e) { const b = this.r.domElement.getBoundingClientRect(); this.ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), this.cam); }
  toca(e) { this.apunta(e); const vis = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; }; const h = this.ray.intersectObjects([this.muebles, this.casa], true).filter(q => vis(q.object))[0]; if (!h) return {}; let o = h.object; while (o && !o.userData.item) o = o.parent; return { item: o && o.userData.item, sur: h.object.userData.caras && h.face && h.face.materialIndex in h.object.userData.caras ? h.object.userData.caras[h.face.materialIndex] : h.object.userData.sur, punto: h.point }; }
  gestos() {
    const el = this.r.domElement, plano0 = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), v = new THREE.Vector3(); el.style.touchAction = 'none'; let g = null; const dedos = new Set();
    el.addEventListener('pointerdown', e => {
      dedos.add(e.pointerId); if (dedos.size > 1) { if (g && g.mueve) this.on.suelta(); g = null; this.orb.enabled = this.modo === 'orbita'; return; }
      const t = this.toca(e); g = { x: e.clientX, y: e.clientY, t, lejos: false }; const i = t.item && this.items.find(k => k.id === t.item);
      if (i && !i.fijo && !this.on.soloVer() && (e.pointerType === 'mouse' || this.sel === i.id)) { g.i = i; plano0.constant = -t.punto.y; this.ray.ray.intersectPlane(plano0, v); g.dx = i.x - v.x; g.dz = i.z - v.z; this.orb.enabled = false; }
      if (g.i || this.modo === 'caminar') el.setPointerCapture(e.pointerId);
    }, true);
    el.addEventListener('pointermove', e => {
      if (!g) return; const mx = e.clientX - g.x, my = e.clientY - g.y; if (!g.lejos && Math.hypot(mx, my) < 6) return; g.lejos = true;
      if (g.i) { if (!g.mueve) { g.mueve = true; this.on.elige(g.i.id); } this.apunta(e); if (this.ray.ray.intersectPlane(plano0, v)) this.on.mueve(g.i, v.x + g.dx, v.z + g.dz); }
      else if (this.modo === 'caminar') { this.yaw += (e.clientX - (g.px ?? g.x)) * .005; this.pitch = Math.max(-1.2, Math.min(1.2, this.pitch + (e.clientY - (g.py ?? g.y)) * .004)); g.px = e.clientX; g.py = e.clientY; this.pide(); }
    });
    const fin = e => { dedos.delete(e.pointerId); if (!g) return; const q = g; g = null; this.orb.enabled = this.modo === 'orbita'; if (q.mueve) return this.on.suelta(); if (e.type === 'pointercancel' || q.lejos) return; if (q.t.item) this.on.elige(q.t.item); else if (this.modo === 'caminar' && (q.t.sur || '').startsWith('piso')) { this.ir = q.t.punto; this.pide(); } else this.on.superficie(q.t.sur); };
    el.addEventListener('pointerup', fin); el.addEventListener('pointercancel', fin);
  }
  tecla(k, baja) { if (baja) this.teclas.add(k); else this.teclas.delete(k); this.pide(); }
  foto() { const m = this.marca.visible; this.marca.visible = false; this.pinta(performance.now()); const u = this.r.domElement.toDataURL('image/png'); this.marca.visible = m; this.pide(); return u; }
}
