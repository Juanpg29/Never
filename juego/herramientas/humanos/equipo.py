"""Calzado, chaleco, casco y accesorios como campos de distancia medidos desde el cuerpo ya vestido: se adaptan solos a cada anatomía.
Diseños propios, sin marcas. Metros; la persona mira a -z."""
import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.spatial import cKDTree
from scipy.ndimage import map_coordinates, gaussian_filter
from skimage.measure import marching_cubes
from ruido import fbm
class Sup:
    """Distancia con signo aproximada a una malla densa (positivo fuera)."""
    def __init__(s, v, f):
        s.v = np.asarray(v, float); n = np.zeros_like(s.v); f = np.asarray(f); t = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]) if f.shape[1] == 4 else f; k = np.cross(s.v[t[:, 1]] - s.v[t[:, 0]], s.v[t[:, 2]] - s.v[t[:, 0]]); [np.add.at(n, t[:, i], k) for i in range(3)]; s.n = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12); a, b, c = t.T; usa = np.unique(t); V, N = [s.v[usa]], [s.n[usa]]
        lado = np.max([np.linalg.norm(s.v[i] - s.v[j], axis=1) for i, j in ((a, b), (b, c), (c, a))], axis=0)  # muestreo denso: separación menor de 5 mm
        for m in range(2, 12):
            q = (np.ceil(lado / .005) if m < 11 else np.minimum(np.ceil(lado / .005), 11)) == m; q = q if m < 11 else lado > .05
            if q.any(): w = np.array([(i, j, m - i - j) for i in range(m + 1) for j in range(m + 1 - i) if max(i, j, m - i - j) < m]) / m; V.append(np.einsum('kq,qtd->ktd', w, np.stack([s.v[a[q]], s.v[b[q]], s.v[c[q]]])).reshape(-1, 3)); N.append(np.einsum('kq,qtd->ktd', w, np.stack([s.n[a[q]], s.n[b[q]], s.n[c[q]]])).reshape(-1, 3))
        s.v = np.concatenate(V); s.n = np.concatenate(N); s.n /= np.maximum(np.linalg.norm(s.n, axis=1, keepdims=True), 1e-12); s.t = cKDTree(s.v)
    def d(s, P, k=4):
        d, i = s.t.query(P, k=k, workers=-1); w = 1 / (d + 1e-4) ** 2; w /= w.sum(1, keepdims=True); return (((P[:, None] - s.v[i]) * s.n[i]).sum(2) * w).sum(1)
    def frente(s, x, y, sg=-1, r=.02):
        """Coordenada z de la superficie delantera (sg=-1) o trasera en (x, y)."""
        k = (np.abs(s.v[:, 0] - x) < r) & (np.abs(s.v[:, 1] - y) < r); return (s.v[k, 2] * sg).max() * sg if k.any() else 0
caja = lambda P, c, m, r=.006: (lambda q: np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r)(np.abs(P - c) - np.asarray(m) + r)
def cap(P, a, b, r): a, b = np.asarray(a, float), np.asarray(b, float); d = b - a; t = np.clip(((P - a) @ d) / (d @ d), 0, 1); return np.linalg.norm(P - a - t[:, None] * d, axis=1) - r
def u(*D, k=.004):
    o = D[0]
    for d in D[1:]: h = np.maximum(k - np.abs(o - d), 0) / k; o = np.minimum(o, d) - h * h * k * .25
    return o
y_ = np.maximum
def cinta(P, C, r, an=None):
    o = np.full(len(P), 9.0)
    for a, b in zip(C[:-1], C[1:]): o = np.minimum(o, cap(P, a, b, r))
    return o
def malla(f, lo, hi, paso, relieve=None):
    lo, hi = np.asarray(lo, float), np.asarray(hi, float); n = np.ceil((hi - lo) / paso).astype(int) + 1; G = np.stack(np.meshgrid(*[lo[i] + np.arange(n[i]) * paso for i in range(3)], indexing='ij'), -1).reshape(-1, 3); D = f(G).reshape(n).astype(np.float32); V, F, _, _ = marching_cubes(D, 0, spacing=(paso,) * 3); V = V + lo
    fino = D if relieve is None else D - relieve(G).reshape(n).astype(np.float32); return dict(v=V, f=F[:, ::-1].astype(np.int64), campo=fino, lo=lo, paso=paso, base=D)
def grad(campo, lo, paso, P, e=1.0):
    X = ((P - lo) / paso).T; g = np.stack([map_coordinates(campo, X + (np.eye(3)[i] * e)[:, None], order=1, mode='nearest') - map_coordinates(campo, X - (np.eye(3)[i] * e)[:, None], order=1, mode='nearest') for i in range(3)], 1); return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)

def bota(cu, tob, lado, q):
    """cu: Sup del cuerpo; tob: tobillo. Caña, puntera, talón, suela con tacos y cordones."""
    y0 = 0.0; h = q.get('cana', .15); s = lado; X = cu.v[(np.abs(cu.v[:, 0] - tob[0]) < .09) & (cu.v[:, 1] < tob[1] + .02)]; zmin, zmax = X[:, 2].min(), X[:, 2].max(); cx = np.interp(np.linspace(zmin, zmax, 9), *(lambda z: (z, [X[np.abs(X[:, 2] - k) < .02, 0].mean() for k in z]))(np.linspace(zmin, zmax, 9))); an = np.array([np.ptp(X[np.abs(X[:, 2] - k) < .02, 0]) / 2 for k in np.linspace(zmin, zmax, 9)]); Z = np.linspace(zmin, zmax, 9); an[0] = max(an[0], .028); dep = q.get('tipo', 'bota') == 'deportiva'
    pie = cu.v[(np.abs(cu.v[:, 0] - tob[0]) < .1) & (cu.v[:, 1] < tob[1] + h + .06)]; sua = Sup(cu.v, q['caras'])
    def horma(P):  # volumen liso: el calzado no marca los dedos
        t = np.clip(P[:, 2], zmin + .012, zmax - .012); c = np.interp(t, Z, cx); a = np.interp(t, Z, an) + .004; al = np.interp((t - zmin) / (zmax - zmin), [0, .18, .4, .62, .8, 1], [.034, .046, .062, .088, .1, .09]); dz = (P[:, 2] - t) / .03; q2 = np.sqrt(((P[:, 0] - c) / a) ** 2 + (np.maximum(P[:, 1], 0) / al) ** 2 + dz ** 2); return (q2 - 1) * np.minimum(a, al)
    def f(P):
        c = np.interp(np.clip(P[:, 2], zmin, zmax), Z, cx); a = np.interp(np.clip(P[:, 2], zmin, zmax), Z, an); piel = sua.d(P) - .0065; cana = np.maximum(piel, P[:, 1] - tob[1] - h); emp = u(horma(P), np.maximum(piel - .0015, P[:, 1] - tob[1] - min(h, .06)), k=.02); o = u(emp, cana, k=.012); o = np.maximum(o, -P[:, 1] - .004)
        r = np.hypot(np.maximum(np.abs(P[:, 0] - c) - a * .55, 0), np.maximum(np.maximum(zmin - P[:, 2] + a * .5, P[:, 2] - zmax + a * .5), 0)) - a * .47 - .0045; g = q.get('suela', .022); arco = .006 * np.exp(-((P[:, 2] - (zmin + zmax) / 2 - .02) / .03) ** 2); su = np.maximum(r, np.maximum(P[:, 1] - .008 - .004 * (P[:, 2] > zmax - .07), -P[:, 1] - g + arco)); o = u(o, su, k=.003)
        for i in range(6 if h > .08 else 4): y = tob[1] - .012 + i * (.021 if h > .08 else .014); zf = -1e9; w = np.abs(P[:, 0] - tob[0] - .004 * s) < .021; yy = np.abs(P[:, 1] - y - (P[:, 0] - tob[0]) * .35 * (-1) ** i); o = np.where(w & (P[:, 2] < tob[2] + .01), np.minimum(o, np.maximum(o - .0035, yy - .0026)), o)
        return o
    def rel(P):
        g = q.get('suela', .022); t = np.where((P[:, 1] < -.006), .0022 * (np.sin(P[:, 2] * 480) > .2), 0); return t + .001 * (fbm(P * 1.0, 60, 3, 3) - .5) + np.where(np.abs(P[:, 1] - .0125) < .0012, -.0012, 0)
    lo = [tob[0] - .075, -.03, zmin - .03]; hi = [tob[0] + .075, tob[1] + h + .012, zmax + .03]; return malla(f, lo, hi, .0032, rel)
def chaleco(ro, R, q):
    """Portaplacas: paneles delantero y trasero, faja, tirantes, portacargadores, radio y panel superior con cintas."""
    p = R[2]; y0, y1 = p[1] - .175, p[1] + .115; an = q.get('ancho', .148); zf = ro.frente(0, p[1] - .02); zb = ro.frente(0, p[1] - .02, 1)
    k = (np.abs(ro.v[:, 1] - y0 - .08) < .05) & (np.abs(ro.v[:, 0]) > .08) & (ro.n[:, 0] * np.sign(ro.v[:, 0]) > .75); med = np.quantile(np.abs(ro.v[k, 0]), .2)  # costado del tronco, sin contar los brazos
    def f(P):
        d = ro.d(P); x = np.abs(P[:, 0]); y = P[:, 1]; cu = x - (an - .035 * np.clip((y - y1 + .09) / .09, 0, 1)); pan = np.maximum(np.maximum(cu, np.maximum(y0 - y, y - y1)), np.abs(d - .013) - .011) - .002; faja = np.maximum(np.maximum(y0 + .02 - y, y - y0 - .135), np.maximum(np.abs(d - .008) - .006, x - med - .013)); tir = np.maximum(np.maximum(np.abs(x - .098) - .024, y1 - .05 - y), np.abs(d - .009) - .006); o = u(pan, faja, k=.008); o = u(o, tir, k=.008)
        pla = caja(P, [0, p[1] - .02, zf - .02], [.118, .138, .012], .01); o = u(o, pla, k=.012); esp = caja(P, [0, p[1] - .02, zb + .018], [.118, .138, .012], .01); o = u(o, esp, k=.012)
        for i in (-1, 0, 1): z = zf - .046; o = u(o, caja(P, [i * .079, y0 + .07, z], [.034, .062, .017], .007), k=.003); o = u(o, caja(P, [i * .079, y0 + .125, z - .001], [.0355, .018, .0195], .005), k=.002)
        o = u(o, caja(P, [-.085, p[1] + .068, zf - .034], [.024, .044, .014], .006), k=.003); o = np.minimum(o, cap(P, [-.1, p[1] + .1, zf - .034], [-.108, p[1] + .2, zf - .012], .0032)); o = u(o, caja(P, [.05, p[1] + .062, zf - .031], [.05, .03, .006], .004), k=.003)
        if q.get('mochila'): o = u(o, caja(P, [0, p[1] - .03, zb + .075], [.125, .17, .05], .03), k=.01); o = u(o, caja(P, [0, p[1] - .09, zb + .135], [.095, .075, .02], .014), k=.006)
        else: o = u(o, caja(P, [0, p[1] - .02, zb + .036], [.075, .1, .012], .01), k=.004)
        return o
    def rel(P):
        y = (P[:, 1] - p[1]) / .0375; c = np.abs(y - np.round(y)); b = np.where((np.abs(P[:, 0]) < .118) & (c < .34), .0011, 0); x = (P[:, 0]) / .037; cs = np.abs(x - np.round(x)); b = b - np.where((cs < .035) & (b > 0), .0012, 0); return b + .0007 * (fbm(P, 45, 3, 9) - .5)
    return malla(f, [-.27, y0 - .02, zf - .09], [.27, p[1] + .23, zb + (.18 if q.get('mochila') else .075)], .0038, rel)
def casco(ca, ojo, q):
    """ca: Sup de la cabeza en su sitio. Casco de corte alto, raíles, soporte frontal, auriculares y barboquejo."""
    v = ca.v[ca.v[:, 1] > ojo[1] + .02]; c = np.array([0, ojo[1] + .018, (v[:, 2].min() + v[:, 2].max()) / 2]); r = np.array([np.abs(v[:, 0]).clip(0, .085).max() + .019, v[:, 1].max() - c[1] + .021, np.ptp(v[:, 2]) / 2 + .021])
    def elip(P, r): q = (P - c) / r; k = np.linalg.norm(q, axis=1); return (k - 1) * r.min() * np.clip(k, .7, 1.4)
    ex, ez = r[0] - .012, c[2] + .004
    def f(P):
        z = (P[:, 2] - c[2]) / r[2]; bor = ojo[1] + np.interp(z, [-1, -.62, -.38, .1, .42, .62, 1], [.033, .030, .018, .020, -.004, -.038, -.048]); o = np.maximum(np.abs(elip(P, r) + .0045) - .0045, bor - P[:, 1]); o = u(o, np.maximum(np.abs(elip(P, r) + .001) - .004, np.abs(P[:, 1] - bor - .0035) - .0035), k=.003); x = np.abs(P[:, 0]); Q = np.stack([x, P[:, 1], P[:, 2]], 1)
        o = u(o, caja(P, [0, c[1] + r[1] * .52, c[2] - r[2] * .885], [.019, .021, .008], .004), k=.003); o = u(o, np.maximum(caja(Q, [ex + .012, ojo[1] + .05, c[2] + .005], [.007, .0085, .06], .003), 0 * x - 1), k=.002)
        if q.get('auricular', 1): o = u(o, np.maximum(np.hypot((P[:, 1] - ojo[1] + .012) / 1.25, P[:, 2] - ez - .012) - .0255, np.abs(x - ex - .003) - .0125) - .003, k=.004)
        return o
    def rel(P): return .0006 * (fbm(P, 90, 2, 5) - .5) + np.where(np.abs(np.abs(P[:, 0]) - .03) < .0009, -.0009, 0)
    return malla(f, c - r - [.03, .075, .025], c + r + [.03, .012, .02], .0034, rel)
def barboquejo(ca, ojo, menton, q):
    C = []; 
    for s in (-1, 1):
        for a in ((-.055, .022), (.03, .0)):
            A = np.array([s * .078, ojo[1] + a[1], ojo[2] + .085 + a[0]]); B = np.array([s * .066, ojo[1] - .062, ojo[2] + .06]); C.append([A, B]); 
        C.append([B, np.array([s * .035, menton[1] - .004, menton[2] + .03]), np.array([0, menton[1] - .006, menton[2] + .022])])
    def pega(P): _, i = ca.t.query(P); return ca.v[i] + ca.n[i] * .003
    L = []
    for K in C: K = np.array(K); t = np.linspace(0, 1, 14); X = np.stack([np.interp(t, np.linspace(0, 1, len(K)), K[:, i]) for i in range(3)], 1); L.append(pega(X))
    D = [np.concatenate([a + (b - a) * np.linspace(0, 1, 12)[:, None] for a, b in zip(X[:-1], X[1:])]) for X in L]; T = cKDTree(np.concatenate(D)); f = lambda P: np.maximum(T.query(P, workers=-1)[0] - .0062, np.abs(ca.d(P) - .0022) - .0013); V = np.concatenate(L); return malla(f, V.min(0) - .012, V.max(0) + .012, .0023)
def cinturon(ro, y, q):
    zf = ro.frente(0, y); f = lambda P: u(np.maximum(np.abs(P[:, 1] - y) - q.get('alto', .019), np.abs(ro.d(P) - .004) - .003), caja(P, [0, y, zf - .009], [.024, .0185, .004], .003), *([caja(P, [s * .165, y - .055, ro.v[:, 2].mean() * 0 + zf * .15], [.022, .055, .045], .01) for s in (1,)] if q.get('bolsa') else []), k=.003); r = .24; return malla(f, [-r, y - (.12 if q.get('bolsa') else .04), -r], [r, y + .04, r], .0035)
def bufanda(ro, R, ojo, q):
    """Rosca de punto que rodea el cuello por fuera de la prenda: el radio se mide en cada ángulo."""
    c = np.array([0, ojo[1] - .176, R[3][2] + .010]); N = 48; X = ro.v - c; an = np.arctan2(X[:, 0], -X[:, 2]); r = np.hypot(X[:, 0], X[:, 2]); b = ((an / (2 * np.pi) + .5) * N).astype(int) % N
    def radio(y0, y1, tope): m = (X[:, 1] > y0) & (X[:, 1] < y1) & (r < tope); e = np.array([np.quantile(r[m & (b == i)], .85) if (m & (b == i)).any() else .07 for i in range(N)]); return np.clip(gaussian_filter1d(e, 2.5, mode='wrap'), .058, tope)
    ra, rb = radio(-.005, .045, .115), radio(-.05, .0, .135); I = lambda t, a: np.interp((a / (2 * np.pi) + .5) * N - .5, np.arange(-1, N + 1), np.r_[t[-1], t, t[0]])
    def f(P):
        X = P - c; an = np.arctan2(X[:, 0], -X[:, 2]); rr = np.hypot(X[:, 0], X[:, 2]); y = X[:, 1] + .014 * np.cos(an + np.pi); plg = .003 * np.sin(an * 5 + X[:, 1] * 160) + .002 * np.sin(an * 11 - X[:, 1] * 240 + 1)
        return u(np.hypot((rr - I(ra, an) - .008) / .8, (y - .010) / 1.1) - .021 - plg, np.hypot((rr - I(rb, an) - .010) / .85, y + .026) - .021 - plg * .8, k=.010)
    return malla(f, c - [.19, .11, .20], c + [.19, .08, .19], .0036, lambda P: .0009 * np.sin(P[:, 1] * 900) * np.sin(np.arctan2(P[:, 0], P[:, 2]) * 90))
def gafas(ca, ojo, q):
    m_ = (np.abs(ca.v[:, 0]) > .016) & (np.abs(ca.v[:, 0]) < .052) & (np.abs(ca.v[:, 1] - ojo[1] + .003) < .023); e = .032; z = min(ojo[2] - .0295, float((ca.v[m_, 2] - np.abs(ca.v[m_, 0]) * .1).min()) - .0025)
    si = (np.abs(ca.v[:, 1] - ojo[1]) < .012) & (ca.v[:, 2] > ojo[2] + .02) & (ca.v[:, 2] < ojo[2] + .06); xs = float(np.abs(ca.v[si, 0]).max()) + .002
    def f(P):
        x = np.abs(P[:, 0]); X = np.stack([x, P[:, 1], P[:, 2]], 1); r = np.maximum(np.abs(np.abs(np.maximum(np.abs(x - e) - .0245 + .011, 0) * 0 + np.hypot(np.maximum(np.abs(x - e) - .012, 0), np.maximum(np.abs(P[:, 1] - ojo[1] + .003) - .0075, 0)) - .0125)) - .0015, np.abs(P[:, 2] - z - x * .1) - .0019); return np.minimum(np.minimum(r, cap(X, [0, ojo[1] + .004, z - .0015], [.008, ojo[1] + .002, z], .0019)), np.minimum(cap(X, [e + .024, ojo[1] + .004, z + .0058], [xs, ojo[1] + .002, ojo[2] + .045], .0017), cap(X, [xs, ojo[1] + .002, ojo[2] + .045], [xs + .002, ojo[1] - .002, ojo[2] + .09], .0017)))
    return malla(f, [-xs - .008, ojo[1] - .03, z - .01], [xs + .008, ojo[1] + .025, ojo[2] + .095], .0011)
