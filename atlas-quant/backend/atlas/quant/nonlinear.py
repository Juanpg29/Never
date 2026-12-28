"""Fractales, caos, entropía y análisis de señales."""
from __future__ import annotations

from math import factorial

import numpy as np
from scipy.spatial import cKDTree


def dfa(x: np.ndarray, n_scales: int = 18) -> dict:
    """Análisis de fluctuación sin tendencia. H≈0.5: sin memoria; >0.5 persistente; <0.5 antipersistente."""
    y = np.cumsum(x - x.mean())
    sc = np.unique(np.geomspace(10, len(x) // 5, n_scales).astype(int))
    F = []
    for s in sc:
        k = len(y) // s
        z = np.r_[y[:k * s], y[-k * s:]].reshape(-1, s)
        t = np.arange(s) - (s - 1) / 2
        b = (z @ t) / (t @ t)
        F.append(np.sqrt(((z - z.mean(axis=1, keepdims=True) - b[:, None] * t) ** 2).mean()))
    c = np.polyfit(np.log(sc), np.log(F), 1)
    return {"h": float(c[0]), "scales": sc, "F": np.array(F), "fit": np.exp(np.polyval(c, np.log(sc)))}


def permutation_entropy(x: np.ndarray, m: int = 4, tau: int = 1) -> float:
    w = np.lib.stride_tricks.sliding_window_view(x, (m - 1) * tau + 1)[:, ::tau]
    _, c = np.unique(np.argsort(w, axis=1, kind="stable") @ (m ** np.arange(m)), return_counts=True)
    p = c / c.sum()
    return float(-(p * np.log(p)).sum() / np.log(factorial(m)))


def lyapunov_rosenstein(x: np.ndarray, m: int = 5, tau: int = 1, theiler: int = 20, steps: int = 20) -> dict:
    """Divergencia media de vecinos cercanos en el espacio de fases reconstruido (Rosenstein et al., 1993)."""
    k = len(x) - (m - 1) * tau
    E = np.c_[tuple(x[i * tau:i * tau + k] for i in range(m))]
    M = k - steps
    tree = cKDTree(E[:M])
    d, j = tree.query(E[:M], k=2 * theiler + 3)
    far = (np.abs(j - np.arange(M)[:, None]) > theiler) & (d > 0)
    has = far.any(axis=1)
    i, nn = np.flatnonzero(has), j[np.arange(M), far.argmax(axis=1)][has]
    out = []
    for s in range(steps + 1):
        e = np.linalg.norm(E[i + s] - E[nn + s], axis=1)
        out.append(np.log(e[e > 0]).mean())
    return {"steps": np.arange(steps + 1), "divergence": np.array(out)}


def periodogram(x: np.ndarray, sims: int = 400, seed: int = 0) -> dict:
    """Periodograma de Hann comparado con ruido AR(1): solo cuentan los picos que ese ruido casi nunca produce."""
    x = x - x.mean()
    n, w = len(x), np.hanning(len(x))
    P = lambda z: np.abs(np.fft.rfft(z * w, axis=-1))[..., 1:] ** 2 / (w**2).sum()  # noqa: E731
    p, f = P(x), np.fft.rfftfreq(n)[1:]
    a = float(np.corrcoef(x[1:], x[:-1])[0, 1])
    rng, sd = np.random.default_rng(seed), x.std() * np.sqrt(1 - a * a)
    th = (1 - a * a) / (1 + a * a - 2 * a * np.cos(2 * np.pi * f)) * x.var()
    mx = []
    for _ in range(sims):
        e = rng.standard_normal(n) * sd
        from scipy.signal import lfilter
        mx.append((P(lfilter([1], [1, -a], e)) / th).max())
    k = float(np.quantile(mx, .95))
    return {"freq": f, "power": p, "noise": th, "threshold": th * k, "significant": p > th * k, "ar1": a}


def cusum_breaks(x: np.ndarray, min_size: int = 60, max_breaks: int = 8, sims: int = 400, seed: int = 0) -> list[dict]:
    """Segmentación binaria sobre la varianza (estadístico de Inclán-Tiao) con umbral por permutación en bloques."""
    rng, out = np.random.default_rng(seed), []

    def stat(z):
        q = z * z
        c = np.cumsum(q) / q.sum()
        D = np.abs(c - np.arange(1, len(q) + 1) / len(q))
        D[:min_size] = D[-min_size:] = 0
        k = int(D.argmax())
        return D[k], k

    def rec(a, b):
        if b - a < 3 * min_size or len(out) >= max_breaks:
            return
        z = x[a:b]
        d, k = stat(z)
        m, bl = len(z), 20
        null = []
        for _ in range(sims):
            st = rng.integers(0, m - bl, m // bl + 1)
            null.append(stat(z[(st[:, None] + np.arange(bl)).ravel()[:m]])[0])
        p = (1 + sum(v >= d for v in null)) / (1 + sims)
        if p < .01:
            out.append({"index": a + k + 1, "p_value": p, "vol_before": float(z[:k + 1].std()), "vol_after": float(z[k + 1:].std())})
            rec(a, a + k + 1)
            rec(a + k + 1, b)
    rec(0, len(x))
    return sorted(out, key=lambda r: r["index"])
