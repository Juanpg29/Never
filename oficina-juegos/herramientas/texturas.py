"""Texturas repetibles hechas desde cero (color + normal con rugosidad en alfa). python texturas.py <salida>"""
import sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as gf, map_coordinates
from concurrent.futures import ProcessPoolExecutor
O = sys.argv[1]; N = int(sys.argv[2]) if len(sys.argv) > 2 else 1024
def ru(f, s, asp=1.0, oct=5):
    r = np.random.default_rng(s); y, x = np.mgrid[0:N, 0:N] / N; o = np.zeros((N, N)); a = 1; t = 0
    for i in range(oct):
        fx = max(1, int(f * 2 ** i)); fy = max(1, int(f * asp * 2 ** i)); g = r.random((fy, fx)); u = x * fx; v = y * fy; x0 = u.astype(int) % fx; y0 = v.astype(int) % fy; p = u % 1; q = v % 1; p = p * p * (3 - 2 * p); q = q * q * (3 - 2 * q); x1 = (x0 + 1) % fx; y1 = (y0 + 1) % fy
        o += a * ((g[y0, x0] * (1 - p) + g[y0, x1] * p) * (1 - q) + (g[y1, x0] * (1 - p) + g[y1, x1] * p) * q); t += a; a *= .5
    return o / t
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def sal(n, c, h, r, f=3., cal=86):
    f = f * N / 1024
    c = np.clip(c, 0, 1); Image.fromarray((np.where(c < .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055) * 255).astype(np.uint8)).save(f'{O}/{n}_c.webp', quality=cal)
    dx = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * f; dy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * f; l = 1 / np.sqrt(dx * dx + dy * dy + 1); Image.fromarray((np.stack([dx * l * .5 + .5, -dy * l * .5 + .5, np.clip(r, 0, 1)], -1) * 255).astype(np.uint8)).save(f'{O}/{n}_n.webp', quality=90)
C = lambda *a: np.array(a)
def mezc(a, b, w): return a * (1 - w[..., None]) + b * w[..., None]
def madera(n, claro, osc, tab, s, junta=1):
    y, x = np.mgrid[0:N, 0:N] / N; k = np.floor(y * tab).astype(int) % tab; r = np.random.default_rng(s); d = r.random((tab, 3)); g = ru(3, s, 26, 6); w = ru(2, s + 1, 6, 4); xs = (x + d[k, 0]) % 1; g = map_coordinates(g, [(y * N), xs * N], order=1, mode='wrap'); anillo = .5 + .5 * np.sin((y * tab * 5 + d[k, 1] * 9 + w * 7) * 6.283); t = .5 * g + .32 * anillo * ru(5, s + 2, 9, 3) + .3 * (d[k, 2] - .5) + .1; e = np.minimum(y * tab % 1, 1 - y * tab % 1); corte = np.abs(((x + d[k, 0]) % 1) - .5) < .0012; j = (1 - ss(.0, .018, e)) * junta; j = np.maximum(j, corte * junta); por = ss(.62, .75, ru(12, s + 5, 22, 3)); c = mezc(C(*osc), C(*claro), np.clip(t * 1.25, 0, 1)); c *= (1 - .75 * j - .16 * por)[..., None]; sal(n, c, .25 * g - 1. * j - .25 * por, .42 + .2 * g + .25 * j, 1.8)
def porcelanato():
    y, x = np.mgrid[0:N, 0:N] / N; w = ru(3, 7, 1, 6); v = np.abs(ru(3, 8, 1, 6) - .5 + .25 * (w - .5)); ve = 1 - ss(0, .035, v); v2 = 1 - ss(0, .02, np.abs(ru(5, 11, 1, 6) - .5)); t = 2; e = np.minimum.reduce([x * t % 1, 1 - x * t % 1, y * t % 1, 1 - y * t % 1]); j = 1 - ss(.0015, .004, e); c = np.ones((N, N, 3)) * C(.68, .655, .615) * (.93 + .12 * w)[..., None]; c = mezc(c, C(.50, .46, .41), .42 * ve * w + .16 * v2); c = mezc(c, C(.38, .36, .33), j * .85); sal('porcelanato', c, -j * 1. + .04 * w, .16 + .12 * w + .5 * j, 1.4, 90)
def alfombra():
    r = np.random.default_rng(1); h = gf(r.random((N, N)), 1.1, mode='wrap'); h = (h - h.min()) / np.ptp(h); w = ru(6, 3, 1, 4); sal('alfombra', np.ones((N, N, 3)) * C(.5, .5, .5) * (.55 + .7 * h + .25 * w)[..., None], h, np.full((N, N), .95), 4.)
def tela():
    y, x = np.mgrid[0:N, 0:N] / N; n = 96; a = np.sin(x * 6.283 * n); b = np.sin(y * 6.283 * n); q = ((x * n).astype(int) + (y * n).astype(int)) % 2; h = np.where(q, np.abs(a), np.abs(b)); w = ru(8, 5, 1, 5); f = ru(200, 6, 1, 2); sal('tela', np.ones((N, N, 3)) * .5 * (.72 + .3 * h + .25 * (w - .5) + .35 * (f - .5))[..., None], .5 * h + .4 * f, np.full((N, N), .92), 1.6)
def yeso():
    w = ru(5, 21, 1, 6); f = ru(60, 22, 1, 3); sal('yeso', np.ones((N, N, 3)) * C(.72, .70, .665) * (.96 + .05 * w + .03 * f)[..., None], .4 * f + .3 * w, .82 + .1 * f, 1.)
def piedra():
    r = np.random.default_rng(9); y, x = np.mgrid[0:N, 0:N] / N; wx = (ru(4, 30, 1, 4) - .5) * .05; wy = (ru(4, 31, 1, 4) - .5) * .05; fil = 9; Y = (y + wy) % 1; k = (Y * fil).astype(int) % fil; col = r.integers(3, 5, fil); of = r.random(fil); X = ((x + wx) % 1 + of[k]) % 1; n = col[k]; i = (X * n).astype(int) % n; ex = np.minimum(X * n % 1, 1 - X * n % 1) / n; ey = np.minimum(Y * fil % 1, 1 - Y * fil % 1) / fil; e = np.minimum(ex, ey); j = 1 - ss(.004, .013, e); t = r.random((fil, 5, 3)); w = ru(8, 32, 1, 6); f = ru(40, 33, 1, 4); base = mezc(C(.36, .31, .26), C(.52, .47, .40), t[k, i, 0]); base = mezc(base, C(.26, .25, .25), .5 * (t[k, i, 1] > .7)); c = base * (.68 + .5 * w + .25 * f)[..., None]; c = mezc(c, C(.20, .185, .165), j * .9); sal('piedra', c, (1 - j) * 1.2 + .7 * w + .3 * f + .5 * t[k, i, 2], .8 + .15 * f, 4.)
def roca():
    w = ru(3, 71, 1, 7); f = ru(28, 72, 1, 5); g = ru(110, 73, 1, 2); k = np.abs(ru(5, 74, 1, 6) - .5) * 2; gri = 1 - ss(0, .05, k); li = ss(.56, .66, ru(7, 75, 1, 6)); c = np.ones((N, N, 3)) * .5 * (.55 + .55 * w + .30 * f + .18 * (g - .5))[..., None] * C(1.02, 1., .97); c = mezc(c, C(.24, .22, .20), .55 * gri); c = mezc(c, c * C(.86, .92, .74), .35 * li); sal('roca', c, 1.6 * w + .75 * f + .25 * g - .35 * gri, .80 + .15 * f, 4.5)
def cuero():
    r = np.random.default_rng(4); from scipy.spatial import cKDTree; p = r.random((5200, 2)); q = np.concatenate([p + [i, j] for i in (-1, 0, 1) for j in (-1, 0, 1)]); y, x = np.mgrid[0:N, 0:N] / N; d, _ = cKDTree(q).query(np.stack([x, y], -1), k=2, workers=1); h = ss(0, .006, d[..., 1] - d[..., 0]); w = ru(5, 41, 1, 5); sal('cuero', np.ones((N, N, 3)) * .5 * (.82 + .16 * h + .3 * (w - .5))[..., None], h, .42 + .2 * w + .1 * (1 - h), 1.4)
def fieltro():
    f = ru(180, 51, 1, 3); w = ru(6, 52, 1, 4); sal('fieltro', np.ones((N, N, 3)) * .5 * (.85 + .3 * (f - .5) + .1 * w)[..., None], f, np.full((N, N), .95), 1.)
def cuadros():
    for i in range(6):
        r = np.random.default_rng(100 + i); y, x = np.mgrid[0:N, 0:N] / N; pal = [[(.78, .72, .62), (.55, .22, .10), (.12, .16, .20), (.75, .50, .22)], [(.80, .78, .72), (.10, .22, .24), (.55, .60, .55), (.80, .42, .18)], [(.82, .76, .66), (.32, .10, .08), (.70, .42, .20), (.08, .08, .09)], [(.76, .77, .75), (.14, .20, .32), (.60, .64, .68), (.78, .58, .30)], [(.84, .80, .70), (.20, .26, .16), (.52, .55, .34), (.70, .34, .16)], [(.12, .13, .15), (.70, .50, .24), (.44, .20, .12), (.80, .76, .68)]][i]; c = np.ones((N, N, 3)) * pal[0]; h = np.zeros((N, N)); 
        for q in range(7): yy = r.uniform(.12, .95) + .16 * (ru(2, 200 + i * 9 + q, 1, 4) - .5) * (1 + q % 3); m = ss(0, .006, y - yy) * (1 - ss(0, .006, y - yy - r.uniform(.04, .2))); c = mezc(c, C(*pal[1 + q % 3]), m * .92); h += m * .3
        cx, cy, ra = r.uniform(.3, .7), r.uniform(.2, .45), r.uniform(.08, .15); m = 1 - ss(ra, ra + .004, np.hypot(x - cx, y - cy)); c = mezc(c, C(*pal[3 if i != 5 else 1]), m); tx = ru(20, 300 + i, 4, 4); c *= (.86 + .28 * tx)[..., None]; Image.fromarray((np.clip(c, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).resize((1024, 1024), 1).save(f'{O}/cuadro{i}.webp', quality=84)
def corre(i): [porcelanato, alfombra, tela, yeso, piedra, cuero, fieltro, cuadros, lambda: madera('roble', (.62, .43, .26), (.36, .22, .12), 6, 3), lambda: madera('nogal', (.25, .135, .07), (.10, .05, .027), 5, 13), roca, lambda: madera('roblem', (.60, .42, .255), (.40, .25, .14), 5, 23, 0), lambda: madera('nogalm', (.25, .135, .07), (.12, .06, .032), 4, 33, 0)][i]()
if __name__ == '__main__':
    with ProcessPoolExecutor(4) as p: list(p.map(corre, [int(i) for i in sys.argv[3:]] or range(13)))
