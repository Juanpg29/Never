"""Ruido, celdas y rasterizado en espacio de textura (numba)."""
import numpy as np
from numba import njit, prange
@njit(inline='always', cache=True)
def _h(x, y, z, s):
    h = np.uint32(x * 374761393 + y * 668265263 + z * 2147483647 + s * 1274126177); h = np.uint32((h ^ (h >> np.uint32(13))) * np.uint32(1274126177)); return np.uint32(h ^ (h >> np.uint32(16))) / 4294967296.0
@njit(cache=True)
def _v(x, y, z, s):
    i, j, k = int(np.floor(x)), int(np.floor(y)), int(np.floor(z)); a, b, c = x - i, y - j, z - k; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c); r = 0.0
    for d in range(2):
        for e in range(2):
            for f in range(2): r += _h(i + d, j + e, k + f, s) * (a if d else 1 - a) * (b if e else 1 - b) * (c if f else 1 - c)
    return r
@njit(parallel=True, cache=True)
def fbm(P, frec, oct, s):
    o = np.empty(len(P), np.float32)
    for n in prange(len(P)):
        t = 0.0; a = .5; f = frec; q = 0.0
        for k in range(oct): t += a * _v(P[n, 0] * f, P[n, 1] * f, P[n, 2] * f, s + k); q += a; a *= .5; f *= 2.03
        o[n] = t / q
    return o
@njit(parallel=True, cache=True)
def celdas(P, tam, s):
    """Distancias a la 1.ª y 2.ª semilla (en unidades de P) y un azar propio de la celda."""
    o = np.empty((len(P), 3), np.float32)
    for n in prange(len(P)):
        x, y, z = P[n, 0] / tam, P[n, 1] / tam, P[n, 2] / tam; i, j, k = int(np.floor(x)), int(np.floor(y)), int(np.floor(z)); a = b = 9.0; r = 0.0
        for d in range(-1, 2):
            for e in range(-1, 2):
                for f in range(-1, 2):
                    p, q, w = i + d, j + e, k + f; D = np.sqrt((p + _h(p, q, w, s) - x) ** 2 + (q + _h(p, q, w, s + 1) - y) ** 2 + (w + _h(p, q, w, s + 2) - z) ** 2)
                    if D < a: b = a; a = D; r = _h(p, q, w, s + 3)
                    elif D < b: b = D
        o[n, 0] = a * tam; o[n, 1] = b * tam; o[n, 2] = r
    return o
@njit(cache=True)
def raster(uv, tri, at, w, h):
    """Interpola atributos por texel; el canal extra vale 1 donde hay triángulo. uv con v hacia abajo, en 0..1."""
    k = at.shape[1]; o = np.zeros((h, w, k + 1), np.float32)
    for t in range(len(tri)):
        a, b, c = tri[t]; ax, ay, bx, by, cx, cy = uv[a, 0] * w - .5, uv[a, 1] * h - .5, uv[b, 0] * w - .5, uv[b, 1] * h - .5, uv[c, 0] * w - .5, uv[c, 1] * h - .5; ar = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
        if abs(ar) < 1e-9: continue
        for j in range(max(0, int(min(ay, by, cy)) - 1), min(h, int(max(ay, by, cy)) + 3)):
            for i in range(max(0, int(min(ax, bx, cx)) - 1), min(w, int(max(ax, bx, cx)) + 3)):
                w1 = ((i - ax) * (cy - ay) - (j - ay) * (cx - ax)) / ar; w2 = ((bx - ax) * (j - ay) - (by - ay) * (i - ax)) / ar; w0 = 1 - w1 - w2; e = -1e-4
                if w0 < e or w1 < e or w2 < e: continue
                for q in range(k): o[j, i, q] = w0 * at[a, q] + w1 * at[b, q] + w2 * at[c, q]
                o[j, i, k] = 1
    return o
def dilatar(o, m, n):
    """Extiende el color más allá del borde de cada isla para que los niveles de mipmap no mezclen fondo."""
    from scipy.ndimage import distance_transform_edt
    i = distance_transform_edt(~m, return_distances=False, return_indices=True); return o[i[0], i[1]]
@njit(parallel=True, cache=True)
def dist_curva(X, C):
    """Distancia de cada punto 2D a la polilínea C y posición relativa 0..1 a lo largo de ella."""
    o = np.empty((len(X), 2), np.float32); m = len(C) - 1; x0, x1, y0, y1 = C[:, 0].min() - .6, C[:, 0].max() + .6, C[:, 1].min() - .6, C[:, 1].max() + .6
    for n in prange(len(X)):
        x, y = X[n, 0], X[n, 1]; o[n, 0] = 9.; o[n, 1] = 0.
        if x < x0 or x > x1 or y < y0 or y > y1: continue
        for i in range(m):
            dx, dy = C[i + 1, 0] - C[i, 0], C[i + 1, 1] - C[i, 1]; t = ((x - C[i, 0]) * dx + (y - C[i, 1]) * dy) / (dx * dx + dy * dy + 1e-9); t = min(1., max(0., t)); d = np.sqrt((x - C[i, 0] - dx * t) ** 2 + (y - C[i, 1] - dy * t) ** 2)
            if d < o[n, 0]: o[n, 0] = d; o[n, 1] = (i + t) / m
    return o
def alisar(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
