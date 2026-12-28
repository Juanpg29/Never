"""Texturas de piel, pelo y armadura (parte de fotos CC0 de MakeHuman y ruido propio)."""
from cuerpo import *
from PIL import Image, ImageFilter, ImageDraw
from scipy import ndimage as nd
from scipy.spatial import cKDTree
TX = DEB + '/skins/textures/'
# recorte de la cara y el cráneo dentro del mapa UV del cuerpo: u 0.63..1, v de imagen 0.17..0.86
CAB = (0.632, 0.172, 0.368, 0.688)  # u0, v0, ancho, alto

def lee(n, k=1.0): return np.asarray(Image.open(TX + n + '.png').convert('RGB'), float) / 255
def lin(c): return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def srgb(c): c = np.clip(c, 0, 1); return np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)
def guarda(a, p, q=90):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)); im.save(p, quality=q, method=6) if p.endswith('webp') else im.save(p)
def suave(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def mapa_pos(P, uv, tri, w, h):
    """Hornea la posición 3D en el espacio UV (para pintar por zonas anatómicas)."""
    R = np.full((h, w, P.shape[1]), np.nan); q = uv * [w, h] - .5
    for a, b, c in tri:
        A, B, C = q[a], q[b], q[c]; lo = np.floor(np.minimum(np.minimum(A, B), C)).astype(int) - 1; hi = np.ceil(np.maximum(np.maximum(A, B), C)).astype(int) + 1
        lo = np.maximum(lo, 0); hi = np.minimum(hi, [w - 1, h - 1])
        if (hi < lo).any(): continue
        X, Y = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1)); d = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1])
        if abs(d) < 1e-12: continue
        l1 = ((B[1] - C[1]) * (X - C[0]) + (C[0] - B[0]) * (Y - C[1])) / d; l2 = ((C[1] - A[1]) * (X - C[0]) + (A[0] - C[0]) * (Y - C[1])) / d; l3 = 1 - l1 - l2
        m = (l1 > -.06) & (l2 > -.06) & (l3 > -.06)
        R[Y[m], X[m]] = l1[m, None] * P[a] + l2[m, None] * P[b] + l3[m, None] * P[c]
    f = np.isnan(R[..., 0]); i = nd.distance_transform_edt(f, return_distances=False, return_indices=True); return R[tuple(i)], ~f

def celular(h, w, n, sem):
    """Ruido celular: distancia a la semilla más cercana y a la segunda (poros y surcos)."""
    r = np.random.default_rng(sem); p = r.random((n, 2)) * [h, w]; t = cKDTree(p, boxsize=[h, w])
    Y, X = np.mgrid[:h, :w]; d, _ = t.query(np.stack([Y.ravel(), X.ravel()], 1), k=2, workers=2); return d.reshape(h, w, 2)
def ruido(h, w, s, sem): r = np.random.default_rng(sem); a = nd.gaussian_filter(r.standard_normal((h, w)), s, mode='wrap'); return a / a.std()
def normal_de(H, k):
    gx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) * k; gy = (np.roll(H, -1, 0) - np.roll(H, 1, 0)) * k
    n = np.stack([-gx, gy, np.ones_like(H)], 2); return n / np.linalg.norm(n, axis=2, keepdims=True) * .5 + .5

def tono(img, obj, fuerza=1.):
    """Lleva la media de piel de la foto al tono pedido conservando su variación."""
    L = lin(img); med = np.median(L.reshape(-1, 3), 0); return srgb(L * (1 + fuerza * (np.array(obj) / med - 1)))

def cabeza_tex(cfg, P, uv, tri, out, n=2048):
    """P: posiciones de la malla de la cabeza; pinta color, normal y rugosidad."""
    a = lee(cfg['piel']); 
    if cfg.get('mezcla'): b = lee(cfg['mezcla'][0]); a = a * (1 - cfg['mezcla'][1]) + b * cfg['mezcla'][1]
    H, W = a.shape[:2]; u0, v0, du, dv = CAB; c = Image.fromarray((a * 255).astype(np.uint8)).crop((int(u0 * W), int(v0 * H), int((u0 + du) * W), int((v0 + dv) * H))).resize((n, n), Image.LANCZOS)
    c = np.asarray(c, float) / 255; M, val = mapa_pos(P, uv, tri, n, n); X, Y, Z = (M[..., i] for i in range(3))
    ref = cfg['ref']; oj, bo, na, ce = ref['ojo'], ref['boca'], ref['nariz'], ref['centro']
    c = tono(c, cfg['tono'], .9); g = c.mean(2); alto = g - nd.gaussian_filter(g, 14)
    cue = cfg['pelo_en'](M)                                     # 0..1 cuero cabelludo
    # la foto trae sombra de pelo rapado: se aclara fuera del nacimiento del pelo y se oscurece dentro
    baj = nd.gaussian_filter(c, (60, 60, 0)); frente = suave(.0, 1, 1 - cue)
    cara = (Z > ce[2] + .0) & (cue < .5); med = np.median(c[(Z > oj[2] - .01) & (np.abs(X) < .05) & (Y > bo[1]) & (Y < oj[1])], 0)
    osc = np.clip((med.mean() * .93 - baj.mean(2)) / .15, 0, 1) * (Y > oj[1] - .02) * (1 - cue); c = c * (1 - osc[..., None] * .75) + (med + alto[..., None]) * osc[..., None] * .75
    dc = np.hypot(np.abs(X) - .038, Y - (bo[1] + .045)); mej = np.exp(-(dc / .022) ** 2) * suave(ce[2], oj[2], Z)
    punta = np.exp(-(((X) ** 2 + (Y - na[1]) ** 2 + (Z - na[2]) ** 2) / .017 ** 2)); orej = np.exp(-((np.abs(X) - ref['oreja'][0]) ** 2 + (Y - ref['oreja'][1]) ** 2) / .03 ** 2) * (Z < oj[2] - .04)
    r = cfg.get('rubor', .5); rojo = np.clip(mej * .5 + punta * .22 + orej * .45, 0, 1) * r
    c *= 1 + rojo[..., None] * np.array([.07, -.13, -.13]); c *= 1 + ruido(n, n, 40, 1)[..., None] * np.array([.012, .018, .02]) + ruido(n, n, 9, 2)[..., None] * .010
    # pecas y lunares: más en nariz y pómulos
    rg = np.random.default_rng(cfg.get('sem', 3)); pec = np.zeros((n, n)); zona = np.clip(mej * 1.1 + np.exp(-((X / .02) ** 2 + ((Y - na[1] - .012) / .016) ** 2)) * (Z > oj[2]), 0, 1) + .05 * (Z > ce[2]) * (cue < .1)
    cand = rg.integers(0, n, (int(26000 * cfg.get('pecas', 0)), 2)); cand = cand[rg.random(len(cand)) < zona[cand[:, 0], cand[:, 1]]]
    yy, xx = np.mgrid[-9:10, -9:10]
    for i, j in cand:
        if 10 < i < n - 10 and 10 < j < n - 10: s = rg.uniform(1.6, 3.4); pec[i - 9:i + 10, j - 9:j + 10] += rg.uniform(.25, .9) * np.exp(-(yy ** 2 + xx ** 2 * rg.uniform(.7, 1.4)) / (2 * s * s))
    c *= 1 - np.clip(pec, 0, 1)[..., None] * np.array([.16, .27, .36])
    # relieve: poros, pliegues finos y arrugas de la foto
    d = celular(n, n, 52000, 5); poro = np.exp(-(d[..., 0] / 2.1) ** 2); surco = np.exp(-((d[..., 1] - d[..., 0]) / 1.3) ** 2)
    lab = np.exp(-(((X) / .028) ** 2 + ((Y - bo[1]) / .0105) ** 2) ** 2) * (Z > bo[2] - .022)
    zp = np.clip(.45 + mej + punta * 1.2, 0, 1.5) * (1 - lab) * (cue < .3)
    A = nd.gaussian_filter(alto, 1.2) * cfg.get('arrugas', 2.2); rel = A - poro * zp * .05 - surco * .018 * (1 - lab) + ruido(n, n, 2.0, 7) * .004
    est = nd.gaussian_filter1d(nd.gaussian_filter1d(np.random.default_rng(8).standard_normal((n, n)), 1.6, axis=0), 14, axis=1); rel += lab * est / est.std() * .03
    c *= 1 - (poro * zp * .10 + surco * .03)[..., None] * (1 - lab[..., None]); c *= 1 + lab[..., None] * (np.array(cfg.get('labio', [.88, .90, .88])) - 1)
    # barba naciente
    if cfg.get('sombra_barba'):
        bz = cfg['barba_en'](M); pel = np.random.default_rng(9).random((n, n)) ** 3; pel = nd.gaussian_filter(pel, .8); c *= 1 - (bz * cfg['sombra_barba'] * (.45 + pel * 1.6))[..., None] * np.array([.75, .8, .8])
    if cfg.get('cicatriz'):
        (x1, y1), (x2, y2) = cfg['cicatriz']; t = np.clip(((X - x1) * (x2 - x1) + (Y - y1) * (y2 - y1)) / ((x2 - x1) ** 2 + (y2 - y1) ** 2), 0, 1); dd = np.hypot(X - x1 - t * (x2 - x1), Y - y1 - t * (y2 - y1)) + (Z < oj[2] - .05); ci = np.exp(-(dd / .0013) ** 2); c *= 1 + ci[..., None] * np.array([.06, -.05, -.03]); rel -= ci * .06 - np.exp(-(dd / .003) ** 2) * .05
    pelo = np.array(cfg['color_pelo']) * .55; tex = np.clip(ruido(n, n, 1.2, 11) * .12 + 1, .6, 1.4); k = (cue * .92)[..., None]; c = c * (1 - k) + pelo * tex[..., None] * k
    pol = np.clip(ruido(n, n, 70, 21) * .5 + .2, 0, 1) * cfg.get('polvo', .15) * (Y < oj[1] + .03); c = c * (1 - pol[..., None] * .5) + np.array([.52, .42, .31]) * pol[..., None] * .5
    rug = .56 - punta * .13 - np.exp(-((X / .03) ** 2 + ((Y - oj[1] - .035) / .02) ** 2)) * (Z > ce[2]) * .10 + poro * .1 + surco * .06 - lab * .16 + mej * .02 + pol * .3 + cue * .2
    guarda(c, out + '-cabeza-color.webp', 92); guarda(normal_de(rel, 5.0), out + '-cabeza-normal.webp', 90)
    sss = np.clip(.62 + orej * .55 + punta * .08 + lab * .2 - cue * .7, 0, 1); guarda(np.stack([sss, np.clip(rug, .2, 1), np.zeros_like(rug)], 2), out + '-cabeza-orm.webp', 88); return M

def cuerpo_tex(cfg, out, n=2048):
    a = lee(cfg['piel']); 
    if cfg.get('mezcla'): b = lee(cfg['mezcla'][0]); a = a * (1 - cfg['mezcla'][1]) + b * cfg['mezcla'][1]
    # mismo tono que la cabeza: se toma la mediana del mismo recorte
    H, W = a.shape[:2]; u0, v0, du, dv = CAB; r = a[int(v0 * H):int((v0 + dv) * H), int(u0 * W):int((u0 + du) * W)]; m = np.median(lin(r).reshape(-1, 3), 0)
    c = srgb(lin(a) * (1 + .85 * (np.array(cfg['tono']) / m - 1))); g = c.mean(2); alto = g - nd.gaussian_filter(g, 10)
    d = celular(n, n, 60000, 6); surco = np.exp(-((d[..., 1] - d[..., 0]) / 1.2) ** 2); c *= 1 + ruido(n, n, 30, 3)[..., None] * .015
    pies = suave(.80, .84, np.linspace(0, 1, n))[:, None] * np.ones((1, n)); suc = np.clip(pies * (np.linspace(0, 1, n) < .37) * .55 + pies * .18, 0, 1) * np.clip(ruido(n, n, 12, 4) * .3 + .8, 0, 1) * cfg.get('sucio', 1); c = c * (1 - suc[..., None] * .6) + np.array([.42, .33, .24]) * suc[..., None] * .6
    guarda(c, out + '-cuerpo-color.webp', 88); guarda(normal_de(nd.gaussian_filter(alto, 1) * 2.4 - surco * .03, 5), out + '-cuerpo-normal.webp', 84)

def tex_pelo(p, sem=1, n=1024, rizo=1.):
    """Atlas de 4 mechones (columnas) con pelos finos; alfa = cobertura."""
    r = np.random.default_rng(sem); k = 2; im = Image.new('L', (n, n), 0); al = Image.new('L', (n, n), 0); d, da = ImageDraw.Draw(im), ImageDraw.Draw(al); w = n // 4
    for col in range(4):
        den = [64, 46, 30, 18][col]
        for q in range(den):
            x0 = r.normal(.5, .15); am = r.uniform(.02, .11) * rizo; fr = r.uniform(1, 2.6); fa = r.uniform(0, 6.28); fin = r.uniform(.72, 1.0); x1 = x0 + r.normal(0, .12); t = np.linspace(0, fin, 60)
            x = x0 + (x1 - x0) * t + am * np.sin(fa + fr * 6.28 * t) * t; x = np.clip(x, .04, .96); pts = [(col * w + a * w, b * (n - 1)) for a, b in zip(x, t)]; v = int(r.uniform(70, 255)); gr = r.choice([2, 3, 3, 4])
            for i in range(len(pts) - 1):
                g = gr if t[i] < fin * .8 else max(1, gr - 1); d.line(pts[i:i + 2], fill=v, width=g + 1); da.line(pts[i:i + 2], fill=255, width=g)
    A = np.asarray(al.filter(ImageFilter.GaussianBlur(.6)), float) / 255; L = np.asarray(im, float) / 255; f = L <= 0; i = nd.distance_transform_edt(f, return_distances=False, return_indices=True); L = L[tuple(i)]
    y = np.linspace(0, 1, n)[:, None]; L = (.45 + .55 * L) * (.55 + .45 * suave(0, .35, y)); g = np.stack([L, L, L, A], 2); Image.fromarray((np.clip(g, 0, 1) * 255).astype(np.uint8), 'RGBA').save(p, quality=90, method=6, exact=True)

def tex_escamas(p, n=1024, k=14):
    """Escamas de bronce cosidas en hileras: color, normal y rugosidad/metal."""
    H = np.zeros((n, n)); C = np.zeros((n, n)); s = n / k; Y, X = np.mgrid[:n, :n].astype(float); r = np.random.default_rng(4)
    for f in range(k * 2, -2, -1):
        cy = f * s / 2
        for c in range(-1, k + 1):
            cx = (c + (.5 if f % 2 else 0) + .5) * s; dx = (X - cx + n / 2) % n - n / 2; dy = (Y - cy + n / 2) % n - n / 2
            m = (np.abs(dx) < s * .5) & (dy >= -s * .1) & (dy < s * .95 - (np.maximum(np.abs(dx) - s * .12, 0) / (s * .38)) ** 2 * s * .45)
            hh = .45 + .55 * np.clip(dy / s, 0, 1) + .25 * (1 - (dx / (s * .5)) ** 2) - np.exp(-((dx) ** 2 + (dy - s * .62) ** 2) / (s * .05) ** 2) * .5
            H[m] = hh[m]; C[m] = r.uniform(.72, 1.1) if (c % k) == c else C[m]
    gol = ruido(n, n, 5, 6) * .03; H = nd.gaussian_filter(H, 1.2) + gol * .5; oxi = np.clip(ruido(n, n, 18, 7) * .35 + .1, 0, 1); hue = np.clip(1 - nd.gaussian_filter(H, 3) * 1.1, 0, 1); C = np.where(C == 0, .9, C)
    col = np.array([.58, .40, .20]) * C[..., None] * (1 - .45 * hue[..., None]); col = col * (1 - .14 * oxi[..., None]) + np.array([.25, .30, .22]) * .14 * oxi[..., None]
    guarda(col, p + '-color.webp', 88); guarda(normal_de(H, 5), p + '-normal.webp', 88); guarda(np.stack([1 - hue * .7, np.clip(.34 + oxi * .35 + hue * .3 + ruido(n, n, 2, 8) * .03, 0, 1), np.clip(1 - oxi * .5, 0, 1)], 2), p + '-orm.webp', 86)
