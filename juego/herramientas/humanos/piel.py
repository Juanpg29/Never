"""Síntesis de piel de la cara, el cuello y el interior de la boca, sin fotografías: mapas de melanina y hemoglobina convertidos en color
por absorción, poros, microrrelieve, arrugas por edad, pecas, lunares, cicatrices, barba incipiente y cejas. Salida: color, normal+rugosidad, oclusión+translucidez."""
import numpy as np, base, cara
from ruido import fbm, celdas, raster, dilatar, dist_curva, alisar
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter
L = cara.L68
REG = dict(cara=(0, 9230), cuello=(9230, 11144), boca=(11144, 13226), cuencas=(13226, 14034), encias=(14034, 17006), dientes=(17006, 21496))
def a_atlas(vt):
    """Atlas de 1 x 1,5: arriba la cara; abajo cuello, encías y dientes. v hacia abajo."""
    t = np.floor(vt[:, 0] + 1e-6).clip(0, 3).astype(int); x = vt[:, 0] - t; y = 1 - vt[:, 1]; o = np.zeros_like(vt)
    s = np.array([1, .5, .25, .25])[t]; ox = np.array([0, 0, .5, .75])[t]; oy = np.array([0, 1, 1, 1])[t]; o[:, 0] = ox + x * s; o[:, 1] = (oy + y * s) / 1.5; return o
COLOR0 = np.array([.80, .72, .50]); MEL = np.array([1, 1.35, 1.75]) * .55; HEM = np.array([.06, .62, .52])
def tono(mel, hem): return COLOR0 * np.exp(-(np.asarray(mel)[..., None] * MEL + np.asarray(hem)[..., None] * HEM))
srgb = lambda c: np.where(c < .0031308, c * 12.92, 1.055 * np.clip(c, 1e-6, 1) ** (1 / 2.4) - .055)
g = lambda P, c, r: np.exp(-(((P - np.asarray(c)) / np.asarray(r)) ** 2).sum(-1))
def ambos(P, c, r): return g(P, c, r) + g(P, np.asarray(c) * [-1, 1, 1], r)

_b = {}
def preparar(W):
    """Mapas comunes a todas las identidades: comparten topología, así que las zonas se calculan una vez sobre la cara media."""
    if W in _b: return _b[W]
    c = cara.modelo(); H = W * 3 // 2; uv = a_atlas(c['vt']).astype(np.float64); ft, fv = c['ft'], c['fv']; vt2v = np.zeros(len(uv), int); vt2v[ft.ravel()] = fv.ravel(); T = lambda f: np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]])
    reg = np.full(len(uv), -1.0); 
    for i, (a, b) in enumerate(REG.values()): reg[ft[a:b].ravel()] = i
    tri = T(ft[:21496]); at = np.concatenate([c['v'][vt2v], reg[:, None]], 1).astype(np.float64); R = raster(uv, tri, at, W, H); m = R[..., 4] > .5; o = dict(W=W, H=H, uv=uv, tri=tri, vt2v=vt2v, m=m, reg=np.round(R[..., 3]).astype(int), P=R[..., :3]); _b[W] = o; return o

def cejas_y_vello(b, q, rng):
    """Dibuja cejas pelo a pelo en el espacio de la textura."""
    W, H = b['W'], b['H']; k = 2; im = Image.new('L', (W * k, H * k // 3 * 2 // 2), 0); im = Image.new('L', (W * k, W * k), 0); d = ImageDraw.Draw(im); c = cara.modelo(); uv = b['uv']; inv = {}
    ff = c['ft'][:9230]; vv = c['fv'][:9230]; 
    for a, t in zip(vv.ravel(), ff.ravel()): inv.setdefault(int(a), int(t))
    esp = q.get('ceja', 1.0); 
    for lado, I in ((-1, [17, 18, 19, 20, 21]), (1, [26, 25, 24, 23, 22])):
        C = np.array([uv[inv[L[i]]] for i in I]) * [W * k, H * k]; t = np.linspace(0, 1, 5); n = int(430 * esp)
        for _ in range(n):
            s = rng.beta(1.5, 1.1); p = np.array([np.interp(s, t, C[:, 0]), np.interp(s, t, C[:, 1])]); an = (11 + 9 * np.sin(np.clip(s * 1.25, 0, 1) * np.pi * .75)) * W / 2048 * k * (.7 + .3 * esp); p[1] += rng.normal() * an * .55 + 2 * k * W / 2048
            ext = np.array([C[0, 0] - C[-1, 0], 0]); ext = ext / abs(ext[0]); a = np.interp(s, [0, .5, .85, 1], [.35, .1, -.75, -1.35]) + rng.normal() * .22; dr = np.array([ext[0] * np.cos(a), np.sin(a)]); l = (20 + 16 * rng.random()) * W / 2048 * k; p2 = p + dr * l * .55; p3 = p2 + (dr + [ext[0] * .35, .12]) * l * .5
            d.line([tuple(p), tuple(p2), tuple(p3)], fill=int(110 + 130 * rng.random()), width=max(1, round(1.15 * k * W / 2048)))
    a = np.asarray(im.resize((W, W), Image.LANCZOS), np.float32) / 255; o = np.zeros((H, W), np.float32); o[:W] = a; return o

def zonas(P, edad):
    X = cara.modelo()['v']; p = lambda i: X[L[i]]; lat = lambda v: np.array([abs(v[0]), v[1], v[2]]); Z = {}
    pom = lat((p(45) + p(54)) / 2) + [1.0, -.4, -.6]; Z['pomulo'] = ambos(P, pom, (2.1, 1.7, 2.4)); Z['nariz'] = g(P, p(30) + [0, .1, -.3], (1.25, 1.1, 1.4)); Z['aleta'] = ambos(P, lat(p(35)) + [.25, .35, -.3], (.75, .8, .9)); Z['menton'] = g(P, p(8) + [0, .9, .3], (1.8, 1.2, 1.4)); Z['frente'] = g(P, p(27) + [0, 4.4, -1.4], (4.6, 2.6, 3)); oj = lat((p(42) + p(45)) / 2)
    Z['ojera'] = ambos(P, oj + [-.35, -1.05, .1], (1.35, .55, 1.1)); Z['parpado'] = ambos(P, oj + [0, .55, 0], (1.7, .6, 1.2)); Z['oreja'] = alisar(6.7, 7.6, np.abs(P[..., 0])) * alisar(-3, -1, P[..., 1]) * alisar(8, 6, P[..., 1]) * alisar(6.5, 4, P[..., 2]); Z['cuello'] = alisar(-7.6, -9.5, P[..., 1])
    lz = p(33); bo = p(51); Z['bigote'] = np.exp(-(np.abs(P[..., 0]) / 2.75) ** 2.6) * alisar(bo[1] - .15, bo[1] + .35, P[..., 1] + .06 * np.abs(P[..., 0]) ** 1.5) * alisar(lz[1] + .2, lz[1] - .65, P[..., 1] + .10 * np.abs(P[..., 0]) ** 1.3) * (.6 + .4 * alisar(.0, .35, np.abs(P[..., 0]))) * (P[..., 2] > 5)
    ax = np.abs(P[..., 0]); borde = np.interp(ax, [0, 2.6, 4.2, 5.8, 6.8, 7.6], [bo[1] - 1.6, bo[1] - .3, bo[1] - .1, bo[1] + .7, bo[1] + 2.6, 5.2]); Z['barba'] = np.maximum(alisar(1.3, -1.3, P[..., 1] - borde) * alisar(-10.2, -8.2, P[..., 1] + .22 * np.clip(6 - P[..., 2], 0, 9)) * alisar(-1.2, .3, P[..., 2]) * (1 - np.clip(Z['oreja'] * 2, 0, 1)), Z['bigote'])
    return Z

def surcos(P, q, edad, rng):
    """Arrugas: curvas ancladas a los puntos faciales, con ondulación e intensidad irregular. Devuelve altura (cm) y zona de arrugas de expresión."""
    X = cara.modelo()['v']; p = lambda i: X[L[i]]; a = np.clip((edad - 24) / 48, 0, 1.1) * q.get('arrugas', 1); fr = P[:, 2] > 3; h = np.zeros(len(P), np.float32); on = (fbm(P, .55, 2, 91) - .5) * .7 + (fbm(P, 2.2, 2, 92) - .5) * .07; mod = .35 + 1.1 * fbm(P, .9, 2, 93)
    fro = np.stack([P[:, 0], P[:, 1] + on], 1); lad = np.stack([P[:, 2], P[:, 1] + on], 1)
    def linea(E, C, an, pr, filtro=None):
        nonlocal h
        t = np.linspace(0, 1, 14); C = np.asarray(C, float); u = np.linspace(0, 1, len(C)); K = np.stack([np.interp(t, u, C[:, 0]), np.interp(t, u, C[:, 1])], 1); K = np.stack([np.convolve(np.pad(K[:, i], 1, 'edge'), [.25, .5, .25], 'valid') for i in (0, 1)], 1); D = dist_curva(E, K); f = np.sin(np.pi * np.clip(D[:, 1], .02, .98)) ** .6 * mod; r = D[:, 0] / an; s = pr * f * (-np.exp(-r * r) + .32 * np.exp(-((r - 1.9) ** 2))); h += np.where(filtro if filtro is not None else fr, s, 0).astype(np.float32)
    yc = p(21)[1]
    for i in range(6): y = yc + 1.5 + i * .82 + rng.normal() * .1; l = 4.3 - .28 * i + rng.normal() * .5; linea(fro, [(-l, y - .25), (-l * .5, y + .22), (rng.normal() * .3, y + rng.normal() * .1), (l * .5, y + .2), (l, y - .3)], .055 + .02 * rng.random(), (.006 + .05 * a ** 1.3) * (.6 + .6 * rng.random()))
    for s in (-1, 1): linea(fro, [(s * .62, yc - .75), (s * .5, yc + .3), (s * .72, yc + 1.15)], .075, .006 + .05 * a ** 1.4)
    com, ala = p(54), p(35)
    for s in (-1, 1):
        linea(fro, [(s * (abs(ala[0]) + .15), ala[1] + .75), (s * (abs(ala[0]) + 1.0), ala[1] - .35), (s * (abs(com[0]) + .62), com[1] + .35), (s * (abs(com[0]) + .78), com[1] - .55)], .13, .012 + .075 * a)
        linea(fro, [(s * (abs(com[0]) + .1), com[1] - .1), (s * (abs(com[0]) + .28), com[1] - .85), (s * (abs(com[0]) + .2), com[1] - 1.6)], .1, .055 * a ** 1.5)
        ex = p(45)
        for i in range(5): an = (i - 1.7) * .27 + rng.normal() * .05; l = 1.1 + 1.0 * rng.random() + .7 * a; z0, y0 = ex[2] - .55, ex[1] + (i - 2) * .16; linea(lad, [(z0, y0), (z0 - l * .5, y0 + np.sin(an) * l * .5), (z0 - l, y0 + np.sin(an) * l - .06)], .04, (.004 + .036 * a ** 1.2) * (.6 + .6 * rng.random()), (np.sign(P[:, 0]) == s) & (np.abs(P[:, 0]) > 4))
        oj = (p(42) + p(45)) / 2
        for i in range(4): y = oj[1] - .75 - .24 * i; linea(fro, [(s * (oj[0] - 1.1), y + .28), (s * (oj[0] - .2), y - .06), (s * (oj[0] + 1.0), y + .16)], .035, (.004 + .02 * a) * (.6 + .6 * rng.random()))
        for i in range(int(16 * a)): x = s * (4.2 + 2.2 * rng.random()); y = com[1] - 1 + 4 * rng.random(); linea(fro, [(x, y + .7), (x + s * .12, y), (x + s * .05, y - .8)], .03, .014 * a * rng.random())
    if a > .25:
        for i in range(13): x = -2.1 + i * .35 + rng.normal() * .06; y = p(51)[1] + .12; linea(fro, [(x, y + .55), (x * .98, y + .1), (x * .96, y - .18)], .03, .024 * a * (.4 + .8 * rng.random()))
    for i in range(3): y = -9.4 - 1.35 * i + rng.normal() * .2; z = 5; linea(fro, [(-5.5, y + 1.3), (-2.5, y + .15), (0, y), (2.5, y + .2), (5.5, y + 1.2)], .09, .006 + .042 * a, P[:, 2] > -1)
    return h

def piel(v, q, W=2048):
    """q: mel, hem, edad, genero, semilla, pecas, lunares, barba (sombra 0..1), pelo (color lineal), ceja, cicatriz, manchas, grasa."""
    b = preparar(W); rng = np.random.default_rng(q['semilla'] + 500); m = b['m']; idx = np.flatnonzero(m.ravel()); P = b['P'].reshape(-1, 3)[idx].astype(np.float64); reg = b['reg'].ravel()[idx]; edad = q['edad']; H = b['H']; Pn = P + q['semilla'] * 7.31
    Z = zonas(P, edad); esp = lambda x: np.zeros(W * H, np.float32); pl = reg <= 1
    n1 = fbm(Pn, .35, 4, 1) - .5; n2 = fbm(Pn, 1.6, 4, 2) - .5; n3 = fbm(Pn, 7, 3, 3) - .5; n4 = fbm(Pn, 26, 2, 4) - .5
    ex = np.clip(1.15 - q['mel'], .25, 1); hem = q['hem'] * (1 + .62 * n2 + .5 * n1 + .4 * n3) + ex * (.42 * Z['pomulo'] + .5 * Z['nariz'] + .42 * Z['aleta'] + .2 * Z['menton'] + .55 * Z['oreja'] + .16 * Z['parpado'] - .14 * Z['frente'] + .12 * Z['cuello'] * (n1 + .5)); mel = q['mel'] * (1 + .42 * n1 + .34 * n2 + .22 * n3 + .12 * n4) + q['mel'] * (.16 * Z['frente'] - .1 * Z['pomulo'] + .28 * Z['parpado'] + .1 * Z['cuello'])
    oj = Z['ojera'] * q.get('ojeras', .5); mel += oj * (.1 + .16 * q['mel']); hem += oj * .34
    # capilares junto a la nariz y en las mejillas
    cap = np.abs(fbm(Pn, 2.6, 4, 7) - .5); hem += (np.exp(-(cap / .012) ** 2) * (Z['aleta'] * .5 + Z['pomulo'] * .22) * (.25 + .9 * np.clip((edad - 30) / 40, 0, 1)) * ex)
    # pecas, lunares y manchas de la edad
    def motas(tam, prob, r0, r1, s, peso):
        nonlocal mel
        C = celdas(Pn, tam, s); r = r0 + (r1 - r0) * (C[:, 2] / max(prob, 1e-3)) ** 1.6; d = C[:, 0] * (1 + .5 * n3 * 2); mel += np.where(C[:, 2] < prob, peso * alisar(1.25, .55, d / r), 0)
    sol = np.clip(Z['pomulo'] + Z['nariz'] + .55 * Z['frente'] + .12, 0, 1) * pl
    if q.get('pecas', 0): motas(.2, .5, .022, .07, 11, .75 * q['pecas'] * sol); motas(.42, .4, .03, .1, 12, .5 * q['pecas'] * sol)
    if q.get('manchas', 0): motas(1.7, .45, .1, .42, 13, .42 * q['manchas'] * np.clip(sol + .3, 0, 1) * pl); motas(.8, .3, .04, .14, 14, .5 * q['manchas'] * pl)
    alt = np.zeros(len(P), np.float32)
    for i in range(int(q.get('lunares', 3))): k = rng.choice(np.flatnonzero(pl & (P[:, 2] > 1) & (P[:, 1] < 9))); r = .06 + .1 * rng.random(); w = alisar(1.2, .6, np.linalg.norm(P - P[k], axis=1) / r * (1 + n3)); mel += w * (1.2 + rng.random()); alt += w * .02
    # labios: contorno suave en el espacio de la textura
    c = cara.modelo(); inv = dict(zip(c['fv'][:9230].ravel().tolist(), c['ft'][:9230].ravel().tolist())); K = b['uv'][[inv[L[i]] for i in list(range(48, 60))]] * [W, H]; Kc = np.vstack([K, K[:1]]); t = np.linspace(0, 12, 12 * 10 + 1)[:-1]; i = t.astype(int); f = (t - i)[:, None]; cr = lambda j: K[j % 12]; Q = .5 * (2 * cr(i) + (cr(i + 1) - cr(i - 1)) * f + (2 * cr(i - 1) - 5 * cr(i) + 4 * cr(i + 1) - cr(i + 2)) * f ** 2 + (-cr(i - 1) + 3 * cr(i) - 3 * cr(i + 1) + cr(i + 2)) * f ** 3)
    im = Image.new('L', (W, H), 0); ImageDraw.Draw(im).polygon([tuple(x) for x in Q], fill=255); lb = gaussian_filter(np.asarray(im, np.float32) / 255, 3.6 * W / 2048).ravel()[idx] * (reg == 0); lb = alisar(.18, .8, lb + n3 * .3); lab = q.get('labio', .5)
    hem = hem * (1 - lb) + lb * (q['hem'] * .9 + .75 + .75 * lab + .7 * n2); mel = mel * (1 - lb) + lb * (q['mel'] * 1.02 + .1 + .25 * n2)
    col = tono(np.clip(mel, .02, 4), np.clip(hem, .05, 3))
    # relieve
    edv = np.clip((edad - 25) / 50, 0, 1); poro = np.clip(.45 + .8 * Z['nariz'] + .7 * Z['aleta'] + .55 * Z['pomulo'] + .4 * Z['menton'] + .3 * Z['frente'] - .8 * Z['parpado'] - .7 * Z['ojera'], .08, 1.5) * (1 - lb) * pl * (.8 + .4 * q['genero']); C = celdas(Pn, .1, 21); r = .015 + .012 * C[:, 2]; po = np.exp(-(C[:, 0] / r) ** 2) * (C[:, 2] < .85) * poro; alt -= po * .013; C2 = celdas(Pn, .058, 31); red = np.clip((C2[:, 1] - C2[:, 0]) / .02, 0, 1); alt += (red - 1) * .0035 * (1 - lb) * pl * (.8 + .7 * edv); alt += (n4 * .006 + n3 * .012 + n2 * .012 * (1 + edv)) * pl
    es = np.stack([P[:, 0] * 1.0 + n2 * .35, P[:, 1] * .16, P[:, 2] * .2], 1); gr = np.abs(fbm(es * 1.0, 4.6, 3, 41) - .5); alt -= lb * (np.exp(-(gr / .05) ** 2) * .02 + n3 * .01)
    su = np.zeros(len(P), np.float32); su[pl] = surcos(P[pl], q, edad, rng); alt += su * (1 - .8 * lb); col *= (1 - np.clip(-su * 5.5, 0, .3) * pl)[:, None] * (1 - .16 * po)[:, None]
    if q.get('cicatriz'):  # línea clara, lisa y algo hundida
        A, B = [cara.modelo()['v'][L[i]] + np.array(d) for i, d in q['cicatriz']]; D = dist_curva(np.stack([P[:, 0] + n2 * .12, P[:, 1]], 1), np.array([A[:2], (A[:2] + B[:2]) / 2 + [.12, 0], B[:2]])); w = np.exp(-(D[:, 0] / .07) ** 2) * (P[:, 2] > 3) * pl; col = col * (1 - .55 * w[:, None]) + w[:, None] * .55 * (tono(q['mel'] * .55, q['hem'] * 1.25)); alt -= w * .02; po = po * (1 - w)
    # vello: barba incipiente y cejas
    pelo = np.array(q['pelo']); ba = np.zeros(len(P), np.float32)
    if q.get('barba', 0): C = celdas(Pn, .062, 51); ba = Z['barba'] * (1 - lb) * (reg <= 1) * alisar(.15, .75, Z['barba'] + n2 * 1.1); pt = np.exp(-(C[:, 0] / .017) ** 2) * ba * (.4 + .8 * C[:, 2]); pt = np.clip(pt * 1.5 * q['barba'] + .52 * ba * q['barba'], 0, .93); col = col * (1 - pt[:, None]) + pt[:, None] * (pelo * .75 + .012); alt += np.exp(-(C[:, 0] / .02) ** 2) * ba * .008 * q['barba']
    ce = cejas_y_vello(b, q, rng).ravel()[idx] * (reg == 0); cb = gaussian_filter(cejas_y_vello(b, q, np.random.default_rng(1)), 7 * W / 2048).ravel()[idx]; cc = np.clip(ce * 1.5 + cb * .85, 0, .95); col = col * (1 - cc[:, None]) + cc[:, None] * np.array(q.get('pelo_ceja', q['pelo'])); alt += ce * .012
    if q.get('calva') is not None or q.get('raiz', 0): import pelo as PE; w = PE.nacimiento(P, q) * pl; C = celdas(Pn, .075, 61); pt = np.clip(w * (q.get('raiz', .6) * 1.0 + np.exp(-(C[:, 0] / .02) ** 2) * .5), 0, .93); col = col * (1 - pt[:, None]) + pt[:, None] * (pelo * .8 + .004); cuero = pt
    # interior de la boca y dientes
    for i, (a, d) in {2: (.5, (.30, .07, .06)), 3: (.4, (.42, .16, .13)), 4: (.4, (.46, .13, .12))}.items(): w = reg == i; col[w] = np.array(d) * (1 + a * (n2[w] + n3[w]))[:, None]
    w = reg == 5; dz = np.array(q.get('diente', (.70, .65, .55))); col[w] = dz * (1 + .16 * n2[w] + .1 * n3[w])[:, None]
    cuero = locals().get('cuero', 0)
    rug = np.full(len(P), .56); rug -= .13 * np.clip(Z['nariz'] + .8 * Z['frente'] + .4 * Z['menton'], 0, 1) * q.get('grasa', .6); rug += .05 * Z['pomulo'] + .07 * po + n2 * .12 - .03 * (red - 1) + .05 * edv; rug = rug * (1 - lb) + lb * (.42 + .12 * n3); rug = rug * (1 - .5 * ba * q.get('barba', 0)) + .5 * ba * q.get('barba', 0) * .75; rug = rug + (.95 - rug) * cuero; rug = np.where(reg == 5, .22, np.where(reg >= 2, .28, rug))
    tr = np.clip(Z['oreja'] * 1.0 + .75 * Z['aleta'] + .35 * Z['nariz'] + .3 * lb + .2 * Z['parpado'], 0, 1) * pl
    # altura -> normal, con la escala real de la cara de esta identidad
    A = np.zeros((H, W), np.float32); A.ravel()[idx] = alt; RP = raster(b['uv'], b['tri'], v[b['vt2v']].astype(np.float64), W, H)[..., :3]; du = np.linalg.norm(np.roll(RP, -1, 1) - np.roll(RP, 1, 1), axis=2) / 2; dv = np.linalg.norm(np.roll(RP, -1, 0) - np.roll(RP, 1, 0), axis=2) / 2
    ok = m & np.roll(m, 1, 0) & np.roll(m, -1, 0) & np.roll(m, 1, 1) & np.roll(m, -1, 1); du = np.where(ok, np.clip(du, .004, .2), 1); dv = np.where(ok, np.clip(dv, .004, .2), 1); nx = -(np.roll(A, -1, 1) - np.roll(A, 1, 1)) / 2 / du * ok; ny = (np.roll(A, -1, 0) - np.roll(A, 1, 0)) / 2 / dv * ok; nl = 1 / np.sqrt(nx ** 2 + ny ** 2 + 1); N = np.stack([nx * nl, ny * nl, nl], 2)
    pon = lambda x: (lambda o: dilatar(o, m, 0))(np.concatenate([x], 0)); f = lambda a, k: np.zeros((H, W, k), np.float32)
    C = f(0, 3); C.reshape(-1, 3)[idx] = srgb(col); Rg = np.zeros((H, W), np.float32); Rg.ravel()[idx] = rug; Tr = np.zeros((H, W), np.float32); Tr.ravel()[idx] = tr
    u8 = lambda x: (np.clip(x, 0, 1) * 255 + .5).astype(np.uint8); return dict(color=u8(dilatar(C, m, 0)), normal=u8(dilatar(N, m, 0) * .5 + .5), rug=u8(dilatar(Rg, m, 0)), trans=u8(dilatar(Tr, m, 0)), P=b['P'], m=m)
