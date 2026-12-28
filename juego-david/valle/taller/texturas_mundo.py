"""Genera recursos/mundo a partir de fuentes CC0 (ambientCG y Poly Haven).
Uso: python3 texturas_mundo.py CARPETA_FUENTES [suelo|cielo|plantas|varios ...]
Licencia de todas las fuentes: CC0 1.0. ambientCG: Ground054, Ground062S, Ground072, Rock042S, Rocks022, Bark012,
Fabric013, Fabric066, Foliage001-004, LeafSet002, LeafSet003, LeafSet013, LeafSet022. Poly Haven: aarfontein_dirt_road.
ruido.webp y agua.webp son procedurales propios.
CARPETA_FUENTES contiene acg/ (ambientCG 1K) y dirt.exr (Poly Haven «aarfontein_dirt_road»)."""
import sys, os, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
F = sys.argv[1]; QUE = sys.argv[2:] or ['suelo', 'cielo', 'plantas', 'varios']
S = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'recursos', 'mundo'); os.makedirs(S, exist_ok=True)
LUM = np.array([.2126, .7152, .0722])
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)
b8 = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype('uint8')
def lee(n, canal, modo='RGB', t=1024):
    im = Image.open(f'{F}/acg/{n}_1K-JPG_{n}_1K-JPG_{canal}.jpg').convert(modo)
    if t and im.size != (t, t): im = im.resize((t, t), Image.LANCZOS)
    return np.asarray(im, np.float32) / 255
def guarda(a, n, **k):
    p = os.path.join(S, n); Image.fromarray(a).save(p, method=6, **k); print(n, a.shape, os.path.getsize(p) // 1024, 'KB')

# ---------- suelos: color (con algo de oclusión) + atlas gris 2x2 [Nx Ny / rugosidad altura]
SUELOS = {  # nombre: (fuente, albedo medio, saturación, tinte lineal)
 'tierra':  ('Ground054', .27, .85, (1.05, .99, .93)),
 'pedregal':('Ground062S', .30, .80, (1.02, 1, .97)),
 'hierba':  ('Ground072', .25, .62, (1.00, 1.02, .82)),
 'caliza':  ('Rock042S', .40, .75, (1.02, 1, .96)),
 'guijarros':('Rocks022', .27, .55, (1.02, 1, .95))}
def suelo():
    for n, (f, alb, sat, tin) in SUELOS.items():
        c = lin(lee(f, 'Color')); g = (c @ LUM)[..., None]
        # quita la variación de baja frecuencia: es lo que delata la repetición
        bajo = nd.gaussian_filter(g[..., 0], 110, mode='wrap')[..., None]; c = c * (bajo.mean() / bajo) ** .8; g = (c @ LUM)[..., None]
        c = (g + (c - g) * sat) * np.array(tin); c *= alb / (c @ LUM).mean()
        try: ao = lee(f, 'AmbientOcclusion', 'L'); c *= (.45 + .55 * ao)[..., None]; c *= alb / (c @ LUM).mean()
        except FileNotFoundError: pass
        guarda(b8(srgb(c)), n + '_c.webp', quality=84)
        nm = lee(f, 'NormalGL'); h = lee(f, 'Displacement', 'L'); h = h - nd.gaussian_filter(h, 120, mode='wrap')
        a, b = np.percentile(h, [1, 99]); h = np.clip((h - a) / (b - a + 1e-6), 0, 1); r = lee(f, 'Roughness', 'L')
        guarda(b8(np.block([[nm[..., 0], nm[..., 1]], [r, h]])), n + '_d.webp', quality=80)

# ---------- cielo
AZ = np.arctan2(-.43, -.9); SUBE = 12.5   # azimut del sol en el mundo y grados que se eleva la bóveda
def rgbe(a, p):
    m = a.max(-1); e = np.zeros_like(m); ma = np.zeros_like(m); ok = m > 1e-9
    ma[ok], e[ok] = np.frexp(m[ok]); k = np.where(ok, ma * 256 / np.maximum(m, 1e-9), 0)
    q = np.dstack([np.clip(a * k[..., None], 0, 255), np.where(ok, e + 128, 0)]).astype('uint8'); h, w = m.shape
    with open(p, 'wb') as f:
        f.write(f'#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y {h} +X {w}\n'.encode())
        for fila in q:
            f.write(bytes([2, 2, w >> 8, w & 255]))
            for c in range(4):
                v = fila[:, c]; i = 0; out = bytearray()
                while i < w:
                    j = i
                    while j < w and j - i < 127 and v[j] == v[i]: j += 1
                    if j - i >= 4: out += bytes([128 + j - i, v[i]]); i = j; continue
                    j = i + 1
                    while j < w and j - i < 128 and not (j + 3 < w and v[j] == v[j + 1] == v[j + 2] == v[j + 3]): j += 1
                    out += bytes([j - i]); out += v[i:j].tobytes(); i = j
                f.write(out)
def cielo():
    import OpenEXR
    im = list(OpenEXR.File(F + '/dirt.exr').channels().values())[0].pixels[..., :3].astype(np.float64); H, W, _ = im.shape
    el = np.pi / 2 - (np.arange(H) + .5) / H * np.pi; az = ((np.arange(W) + .5) / W - .5) * 2 * np.pi
    L = im @ LUM; i, j = np.unravel_index(L.argmax(), L.shape); es, as_ = el[i], az[j]; print('sol foto: elev', np.degrees(es))
    d = lambda e, a: np.stack([np.cos(e) * np.cos(a), np.sin(e) * np.ones_like(a), np.cos(e) * np.sin(a)], -1)
    E, A = np.meshgrid(el, az, indexing='ij'); D = d(E, A); sol = d(np.array(es), np.array(as_)); ang = np.degrees(np.arccos(np.clip(D @ sol, -1, 1)))
    dw = (np.pi / H) * (2 * np.pi / W) * np.cos(E)
    # energía del disco: lo que sobra sobre el halo medido a 3-4 grados
    halo = im[(ang > 3) & (ang < 4)].mean(0); dis = ang < 3; Esol = (np.maximum(im[dis] - halo, 0) * dw[dis][:, None]).sum(0)
    Ec = (im * (dw * np.maximum(np.sin(E), 0))[..., None] * (ang > 3)[..., None]).sum((0, 1)); print('E sol', Esol, 'E cielo', Ec)
    limpio = im.copy(); limpio[dis] = halo + np.minimum(np.maximum(im[dis] - halo, 0), halo * 1.5) * 0
    suelo_m = im[(E < -.12)].mean(0); print('suelo medio', suelo_m)
    # bajo 8 grados la foto tiene lomas: se rehace con el borde de cielo muy difuminado en horizontal
    ib = int((np.pi / 2 - np.radians(8)) / np.pi * H); borde = nd.gaussian_filter1d(limpio[ib - 12:ib].mean(0), 90, axis=0, mode='wrap'); lat = np.median(borde, 0)
    for f_ in range(ib - 90, H):
        q = min(1, (f_ - ib + 90) / 90) ** 2 * (3 - 2 * min(1, (f_ - ib + 90) / 90)); cae = np.exp(-max(0, f_ - ib) / H * 180 / 14); limpio[f_] = limpio[f_] * (1 - q) + q * (lat + (borde - lat) * cae)
    # la bóveda se inclina SUBE grados alrededor del eje horizontal perpendicular al sol
    def hornea(w, h, solar):
        e = np.pi / 2 - (np.arange(h) + .5) / h * np.pi * (1 if not solar else 1); a = ((np.arange(w) + .5) / w - .5) * 2 * np.pi
        EE, AA = np.meshgrid(e, a, indexing='ij'); V = d(EE, AA + (as_ - AZ))
        g = np.radians(SUBE); eje = np.array([np.sin(as_), 0, -np.cos(as_)])  # rota el sol hacia abajo (inversa)
        c, s = np.cos(g), np.sin(g); V2 = V * c + np.cross(eje, V) * s + eje * (V @ eje)[..., None] * (1 - c)
        if (d(np.array(es + g), np.array(as_)) * c + np.cross(eje, d(np.array(es + g), np.array(as_))) * s)[1] > np.sin(es) + 1e-3:
            V2 = V * c - np.cross(eje, V) * s + eje * (V @ eje)[..., None] * (1 - c)
        e2 = np.arcsin(np.clip(V2[..., 1], -1, 1)); a2 = np.arctan2(V2[..., 2], V2[..., 0])
                # hacia el horizonte real se recupera la calima
        k = np.clip(1 - EE / np.radians(16), 0, 1) ** 1.6; e2 = e2 * (1 - k) + np.minimum(e2, np.radians(7)) * k
        fy = (np.pi / 2 - e2) / np.pi * H - .5; fx = (a2 / (2 * np.pi) + .5) * W - .5
        m = max(1, W / w / 1.0); src = nd.gaussian_filter(limpio, (m * .5, m * .5, 0), mode=('nearest', 'wrap', 'nearest'))
        return np.stack([nd.map_coordinates(src[..., q], [fy, fx], order=1, mode='grid-wrap') for q in range(3)], -1), EE, AA
    esc = 1.7 / Ec[1]                                               # normaliza: irradiancia del cielo ~1,7 (el sol se fija en ~8,5)
    amb, EE, AA = hornea(1024, 512, False); amb *= esc; amb = amb * .5 + (amb @ LUM)[..., None] * np.array([1.06, 1, .93]) * .5   # luz de cielo menos azul
    suelo_l = np.array([.36, .30, .23]) * (np.array([1, .9, .76]) * 8.5 * .37 + 1.7) / np.pi * .8
    t = np.clip((-EE + .01) / .05, 0, 1)[..., None]; amb = amb * (1 - t) + suelo_l * t
    p = os.path.join(S, 'cielo.hdr'); rgbe(amb.astype(np.float32), p); print('cielo.hdr', os.path.getsize(p) // 1024, 'KB', 'suelo', suelo_l)
    # fondo: mitad superior (elev -6..90) 4096x1092 codificada v=(L/(L+1))^(1/2.2), con cirros muy tenues
    fon, EE, AA = hornea(4096, 2048, False); fon *= esc; n = int(2048 * 96 / 180); fon = fon[:n]; EE = EE[:n]; AA = AA[:n]
    fon = nd.gaussian_filter(fon, (3, 3, 0), mode=('nearest', 'wrap', 'nearest'))
    q = np.clip((np.radians(36) - EE) / np.radians(20), 0, 1)[..., None]; q = q * q * (3 - 2 * q)   # funde la costura del horizonte rehecho
    fon = fon * (1 - q) + q * nd.gaussian_filter(np.minimum(fon, 9), (62, 75, 0), mode=('nearest', 'wrap', 'nearest'))
    P = 1 / np.maximum(np.sin(np.maximum(EE, .03)) + .12, .1); X = np.cos(AA) * np.cos(EE) * P; Z = np.sin(AA) * np.cos(EE) * P
    T = ruido_fbm(1024, 7, 5, .55); T2 = ruido_fbm(1024, 11, 3, .5)
    mu = lambda t, x, z: nd.map_coordinates(t, [(z % 1) * 1024, (x % 1) * 1024], order=1, mode='grid-wrap')
    w = mu(T2, X * .11, Z * .11) - .5
    ci = mu(T, X * .16 + w * .25, Z * .55 + X * .1 + w * .3) * .6 + mu(T, X * .5 + .3, Z * 1.7 + w * .8) * .4
    ci = np.clip((ci - .50) / .3, 0, 1) ** 1.5 * np.clip((mu(T2, X * .06 + .4, Z * .09) - .42) / .25, 0, 1) * np.clip((EE - .06) / .25, 0, 1)
    solw = d(np.array(es + np.radians(SUBE)), np.array(AZ)); cs = np.clip(d(EE, AA) @ solw, 0, 1)
    nube = np.array([1.0, .97, .93]) * (.8 + 1.2 * cs[..., None] ** 6); fon = fon + (nube - fon * .4) * (ci * .42)[..., None]
    guarda(b8((fon / (fon + 1)) ** (1 / 2.2)), 'cielo.webp', quality=90)
    print('dirSol', solw, 'intensidad sol', Esol * esc, 'horizonte sol/contra', [fon[np.abs(EE - .03) .__lt__(.02) & (np.cos(AA - AZ - o) > .97)].mean(0).round(3) for o in (0, np.pi)], 'lateral', fon[(np.abs(EE - .03) < .02) & (np.abs(np.cos(AA - AZ)) < .1)].mean(0))

# ---------- ruido y agua
def ruido_fbm(n, sem, base=4, pers=.5):
    r = np.random.default_rng(sem); o = np.zeros((n, n)); a = 1
    f = base
    while f <= n // 4:
        g = r.random((f, f)); o += a * nd.zoom(np.pad(g, 3, mode='wrap'), n / f, order=3, mode='grid-wrap', grid_mode=True)[int(3 * n / f):int(3 * n / f) + n, int(3 * n / f):int(3 * n / f) + n]; a *= pers; f *= 2
    r2 = np.argsort(np.argsort(o, None)).reshape(o.shape) / o.size; return .5 * r2 + .5 * (o - o.min()) / (o.max() - o.min())
def varios():
    guarda(b8(np.dstack([ruido_fbm(256, 1, 4, .5), ruido_fbm(256, 2, 8, .6), ruido_fbm(256, 3, 16, .7)])), 'ruido.webp', lossless=True)
    # rizos de agua: espectro direccional periódico
    n = 512; r = np.random.default_rng(5); kx = np.fft.fftfreq(n) * n; KX, KY = np.meshgrid(kx, kx); K = np.hypot(KX, KY) + 1e-6
    A = np.exp(-((np.log(K) - np.log(11)) / .75) ** 2) / K ** .8 * (.35 + .65 * np.abs(KX) / K)
    h = np.fft.ifft2(A * np.exp(2j * np.pi * r.random((n, n)))).real; h /= h.std()
    h = -np.abs(h) ** .8 * .5 + h * .5; gx = np.roll(h, -1, 1) - np.roll(h, 1, 1); gy = np.roll(h, -1, 0) - np.roll(h, 1, 0); s = 1 / (3.2 * max(gx.std(), gy.std()))
    guarda(b8(np.dstack([.5 + gx * s * .5, .5 + gy * s * .5, (h - h.min()) / (h.max() - h.min())])), 'agua.webp', quality=88)
    for f, n, alb, sat in (('Bark012', 'corteza', .16, .55), ('Fabric013', 'lana', .035, .5), ('Fabric066', 'lino', .42, .9)):
        c = lin(lee(f, 'Color', t=512)); g = (c @ LUM)[..., None]; c = g + (c - g) * sat; c *= alb / (c @ LUM).mean(); guarda(b8(srgb(c)), n + '_c.webp', quality=82)
        guarda(b8(lee(f, 'NormalGL', t=512)), n + '_n.webp', quality=82)

# ---------- plantas: briznas y hojas reales recortadas y recompuestas en matas y ramitas
def piezas(f, minimo=900):
    c = lee(f, 'Color', t=0); o = lee(f, 'Opacity', 'L', t=0); et, n = nd.label(o > .4); r = []
    for k, sl in enumerate(nd.find_objects(et)):
        m = et[sl] == k + 1
        if m.sum() < minimo: continue
        a = o[sl] * nd.binary_dilation(m, iterations=2); col = c[sl].copy()
        idx = nd.distance_transform_edt(~nd.binary_erosion(m, iterations=2), return_distances=False, return_indices=True); col = col[tuple(idx)]
        r.append(np.dstack([col, a]))
    return r
def lona(w, h): return np.zeros((h, w, 4), np.float32)
def pega(L, p, x, y):  # p RGBA recta sobre L (premultiplicada)
    h, w = p.shape[:2]; x = int(round(x)); y = int(round(y)); x0, y0 = max(x, 0), max(y, 0); x1, y1 = min(x + w, L.shape[1]), min(y + h, L.shape[0])
    if x1 <= x0 or y1 <= y0: return
    q = p[y0 - y:y1 - y, x0 - x:x1 - x]; a = q[..., 3:]; d = L[y0:y1, x0:x1]; d[..., :3] = q[..., :3] * a + d[..., :3] * (1 - a); d[..., 3:] = a + d[..., 3:] * (1 - a)
def tam(p, w, h): return np.dstack([np.asarray(Image.fromarray(p[..., i]).resize((max(2, int(w)), max(2, int(h))), Image.LANCZOS)) for i in range(4)]).clip(0, 1)
def curva(p, c):  # comba una brizna vertical con la base abajo
    h, w = p.shape[:2]; t = 1 - np.arange(h) / h; dx = (c * t ** 2).astype(int); m = int(abs(c)) + 1; o = np.zeros((h, w + 2 * m, 4), np.float32)
    for i in range(h): o[i, m + dx[i]:m + dx[i] + w] = p[i]
    return o, m
def gira(p, ang, px, py):  # gira alrededor de (px,py); devuelve imagen y nueva posición del pivote
    h, w = p.shape[:2]; R = int(np.hypot(max(px, w - px), max(py, h - py))) + 2; o = np.zeros((2 * R, 2 * R, 4), np.float32); x, y = R - int(px), R - int(py); o[y:y + h, x:x + w] = p
    o[..., :3] *= o[..., 3:]
    r = np.dstack([np.asarray(Image.fromarray(o[..., i]).rotate(ang, Image.BICUBIC)) for i in range(4)]); r[..., :3] /= np.maximum(r[..., 3:], 1e-3); return r.clip(0, 1), R
def tinta(p, bajo, alto, cont=1.0):  # conserva el detalle de luminancia, cambia el tono
    g = lin(p[..., :3]) @ LUM; m = (g * p[..., 3]).sum() / max(p[..., 3].sum(), 1); d = (g / max(m, 1e-4)) ** cont; t = np.linspace(1, 0, p.shape[0])[:, None, None]
    return np.dstack([srgb(np.clip((np.array(bajo) * (1 - t) + np.array(alto) * t) * d[..., None], 0, 1)), p[..., 3]]).astype(np.float32)
def acaba(L, destino):
    h, w = L.shape[:2]; a = L[..., 3]; rgb = L[..., :3] / np.maximum(a[..., None], 1e-3)
    im = np.dstack([rgb, a]); k = h // destino; pr = np.dstack([rgb * a[..., None], a]).reshape(destino, k, w // k, k, 4).mean((1, 3)); a = pr[..., 3]; rgb = pr[..., :3] / np.maximum(a[..., None], 1e-3)
    idx = nd.distance_transform_edt(a < .35, return_distances=False, return_indices=True); rgb = np.where((a < .35)[..., None], rgb[tuple(idx)], rgb); media = nd.gaussian_filter(rgb, (12, 12, 0)); lejos = nd.distance_transform_edt(a < .02)[..., None]
    return np.dstack([rgb * (1 - np.clip(lejos / 16, 0, 1)) + media * np.clip(lejos / 16, 0, 1), a])
def plantas():
    r = np.random.default_rng(3); T = 1024
    larga = piezas('Foliage001'); esp = piezas('Foliage002', 1500); esp3 = piezas('Foliage003', 1500); esp4 = piezas('Foliage004', 500)
    PAJA = [((.20, .15, .075), (.60, .47, .27)), ((.24, .17, .08), (.66, .54, .34)), ((.17, .14, .06), (.50, .40, .20)), ((.13, .13, .045), (.42, .37, .15))]; VERDE = ((.10, .11, .035), (.27, .28, .09))
    def mata(n, alto, abre, verde, espigas, fina=1.0):
        L = lona(T, T)
        for i in range(n):
            f = i / n; esp_ = r.random() < espigas and i > n * .3
            if esp_:
                g = [esp, esp3, esp4][r.integers(3)]; p = g[r.integers(len(g))]; h = T * alto * r.uniform(.8, 1.0); w = p.shape[1] * h / p.shape[0] * r.uniform(.8, 1.1); p = tinta(tam(p, w, h), (.26, .20, .10), (.58, .45, .27), .8)
            else:
                p = larga[r.integers(len(larga))]; h = T * alto * r.uniform(.35, .95) * (1 - .25 * (1 - f)); w = max(5, r.uniform(9, 17) * fina * (p.shape[1] / 40) ** .5); p = tam(p, w, h)
                p = p * np.array([1, 1, 1, 1]); p = tinta(p, *(VERDE if r.random() < verde else PAJA[r.integers(4)]), .7)
            if r.random() < .5: p = p[:, ::-1]
            lado = r.normal() * abre; p, m = curva(p, np.clip(lado * 5 + r.normal() * 40, -T * .2, T * .2)); p[..., :3] *= (.45 + .6 * f) * r.uniform(.85, 1.12); p = p.clip(0, 1)
            t = np.linspace(1, 0, p.shape[0])[:, None, None]; p[..., :3] *= np.minimum(1, .35 + t * 2.2)
            q, R = gira(p, -lado, p.shape[1] / 2, p.shape[0] - 1); pega(L, q, T / 2 + r.normal() * T * .07 - R, T - 6 - R)
        return acaba(L, 512)
    fila1 = [mata(70, .80, 15, .12, .06), mata(85, .62, 21, .22, .0), mata(60, .95, 11, .05, .28), mata(95, .45, 27, .42, .0)]
    fila2 = [mata(34, .97, 8, .0, .75), mata(60, .85, 18, .55, .10), mata(48, .72, 24, .02, .2, .8), mata(110, .36, 32, .15, .0)]
    a = np.vstack([np.hstack(fila1), np.hstack(fila2)]); guarda(b8(a), 'hierba.webp', quality=86, alpha_quality=90, exact=True)
    # ramitas con hojas: terebinto, encina, olivo, matorral
    def ramita(hojas, tono, nr, nh, tamh, ancho, abre, comp=False):
        L = lona(T, T); d0 = []
        for i in range(nr): d0.append((i / max(1, nr - 1) * 2 - 1) * abre + r.normal() * 7)
        r.shuffle(d0)
        for i, ang in enumerate(d0):
            largo = T * r.uniform(.62, .92) * (1 - .25 * abs(ang) / 90); n = 40; cur = r.normal() * .4; pts = []; x, y, th = T / 2, T - 10., np.radians(ang) * .35
            for k in range(n): th += (np.radians(ang) * .9 + cur * np.sin(k / 9) - th) * .07; x += np.sin(th) * largo / n; y -= np.cos(th) * largo / n; pts.append((x, y, th))
            im = Image.new('L', (T, T)); dr = ImageDraw.Draw(im)
            for k in range(n - 1): dr.line([pts[k][:2], pts[k + 1][:2]], fill=255, width=max(3, int(11 * (1 - k / n))))
            al = np.asarray(im, np.float32) / 255; tal = np.dstack([np.broadcast_to(srgb(np.array([.09, .065, .04])), (T, T, 3)), al]).astype(np.float32); pega(L, tal, 0, 0)
            for k in range(nh):
                q = 6 + (n - 7) * (k + .5) / nh; x, y, th = pts[int(q)]; lado = 1 if k % 2 else -1; p = hojas[r.integers(len(hojas))]; h = tamh * T * r.uniform(.7, 1.15) * (1.1 - .4 * q / n); w = h * ancho * r.uniform(.75, 1.1)
                p = tam(p, w, h); p = tinta(p, *tono[r.integers(len(tono))], .75); p[..., :3] = (p[..., :3] * r.uniform(.62, 1.12) * (.72 + .4 * i / nr)).clip(0, 1)
                g, R = gira(p, -np.degrees(th) - lado * r.uniform(28, 75), p.shape[1] / 2, p.shape[0] - 2); pega(L, g, x - R, y - R)
        return acaba(L, 512)
    pie = lambda l: [p for p in l if p.shape[0] > p.shape[1]]
    o3, o22, o13 = pie(piezas('LeafSet003')), pie(piezas('LeafSet022')), pie(piezas('LeafSet013')); o2 = pie(piezas('LeafSet002'))
    ter = [((.040, .062, .020), (.075, .110, .032)), ((.050, .070, .022), (.095, .125, .040)), ((.09, .085, .025), (.15, .13, .04))]
    enc = [((.030, .042, .018), (.055, .075, .030)), ((.040, .052, .024), (.075, .092, .040))]; oli = [((.060, .078, .042), (.115, .140, .085)), ((.085, .100, .065), (.17, .19, .13))]
    mat = [((.075, .080, .040), (.15, .15, .075)), ((.11, .095, .05), (.20, .17, .09))]
    a = np.vstack([np.hstack([ramita(o3, ter, 10, 24, .125, .42, 64), ramita(o22, enc, 11, 25, .10, .5, 66)]), np.hstack([ramita(o13, oli, 11, 26, .15, .19, 64), ramita(o2, mat, 10, 13, .12, .5, 66)])])
    guarda(b8(a), 'hojas.webp', quality=86, alpha_quality=90, exact=True)
for q in QUE: globals()[q]()
print('total KB', sum(os.path.getsize(os.path.join(S, f)) for f in os.listdir(S)) // 1024)
