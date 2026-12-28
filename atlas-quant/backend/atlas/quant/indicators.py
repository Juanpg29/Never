"""Indicadores técnicos. Todos son causales: el valor en la barra i usa solo barras ≤ i."""
from __future__ import annotations

import numpy as np
from numba import njit


def sma(x: np.ndarray, n: int) -> np.ndarray:
    out = np.full(len(x), np.nan)
    if len(x) >= n:
        w = np.lib.stride_tricks.sliding_window_view(x, n)
        out[n - 1:] = w.mean(axis=1)
    return out


def rolling_std(x, n):
    out = np.full(len(x), np.nan)
    if len(x) >= n:
        out[n - 1:] = np.lib.stride_tricks.sliding_window_view(x, n).std(axis=1)
    return out


def highest(x, n):
    out = np.full(len(x), np.nan)
    if len(x) >= n:
        out[n - 1:] = np.lib.stride_tricks.sliding_window_view(x, n).max(axis=1)
    return out


def lowest(x, n):
    return -highest(-x, n)


@njit(cache=True)
def _smooth(x, n, alpha):
    """Media exponencial sembrada con la media simple de los primeros n valores válidos."""
    out = np.full(len(x), np.nan)
    s = 0
    while s < len(x) and np.isnan(x[s]):
        s += 1
    if len(x) - s < n:
        return out
    m = 0.0
    for i in range(s, s + n):
        m += x[i]
    m /= n
    out[s + n - 1] = m
    for i in range(s + n, len(x)):
        m += alpha * (x[i] - m)
        out[i] = m
    return out


def ema(x, n):
    return _smooth(np.asarray(x, float), int(n), 2.0 / (n + 1))


def wilder(x, n):
    return _smooth(np.asarray(x, float), int(n), 1.0 / n)


def rsi(c, n=14):
    d = np.r_[np.nan, np.diff(c)]
    up, dn = wilder(np.where(np.isnan(d), np.nan, np.maximum(d, 0)), n), wilder(np.where(np.isnan(d), np.nan, np.maximum(-d, 0)), n)
    with np.errstate(divide="ignore", invalid="ignore"):
        r = 100 - 100 / (1 + up / dn)
    return np.where((dn == 0) & (up == 0), 50.0, np.where(dn == 0, np.where(np.isnan(dn), np.nan, 100.0), r))


def true_range(h, l, c):  # noqa: E741
    pc = np.r_[np.nan, c[:-1]]
    return np.fmax(h - l, np.fmax(np.abs(h - pc), np.abs(l - pc)))


def atr(h, l, c, n=14):  # noqa: E741
    return wilder(true_range(h, l, c), n)


def macd(c, fast=12, slow=26, signal=9):
    m = ema(c, fast) - ema(c, slow)
    s = ema(m, signal)
    return m, s, m - s


def bollinger(c, n=20, k=2.0):
    m, s = sma(c, n), rolling_std(c, n)
    return m, m + k * s, m - k * s


def stochastic(h, l, c, n=14, d=3):  # noqa: E741
    hh, ll = highest(h, n), lowest(l, n)
    with np.errstate(divide="ignore", invalid="ignore"):
        k = np.where(hh > ll, 100 * (c - ll) / (hh - ll), np.where(np.isnan(hh), np.nan, 50.0))
    kk = np.full(len(c), np.nan)
    if len(c) > n:
        kk[n - 1:] = sma(k[n - 1:], d)
    return k, kk


def adx(h, l, c, n=14):  # noqa: E741
    up, dn = np.r_[np.nan, np.diff(h)], np.r_[np.nan, -np.diff(l)]
    pdm = np.where(np.isnan(up), np.nan, np.where((up > dn) & (up > 0), up, 0.0))
    mdm = np.where(np.isnan(dn), np.nan, np.where((dn > up) & (dn > 0), dn, 0.0))
    tr = true_range(h, l, c)
    tr[0] = np.nan
    a = wilder(tr, n)
    with np.errstate(divide="ignore", invalid="ignore"):
        p, m = 100 * wilder(pdm, n) / a, 100 * wilder(mdm, n) / a
        dx = np.where(p + m > 0, 100 * np.abs(p - m) / (p + m), np.where(np.isnan(p), np.nan, 0.0))
    return wilder(dx, n), p, m


def zscore(c, n=20):
    s = rolling_std(c, n)
    with np.errstate(divide="ignore", invalid="ignore"):
        return np.where(s > 0, (c - sma(c, n)) / s, np.where(np.isnan(s), np.nan, 0.0))


def roc(c, n=10):
    out = np.full(len(c), np.nan)
    out[n:] = 100 * (c[n:] / c[:-n] - 1)
    return out


def realized_vol(c, n=20, per_year=252):
    r = np.r_[np.nan, np.diff(np.log(c))]
    out = np.full(len(c), np.nan)
    if len(c) > n:
        out[n:] = np.lib.stride_tricks.sliding_window_view(r[1:], n).std(axis=1, ddof=1) * np.sqrt(per_year) * 100
    return out


def heikin_ashi(o, h, l, c):  # noqa: E741
    hc = (o + h + l + c) / 4
    ho = np.empty(len(c))
    if len(c):
        ho[0] = (o[0] + c[0]) / 2
    for i in range(1, len(c)):
        ho[i] = (ho[i - 1] + hc[i - 1]) / 2
    return ho, np.maximum.reduce([h, ho, hc]), np.minimum.reduce([l, ho, hc]), hc


def renko(ts, c, brick: float) -> list[dict]:
    """Ladrillos sobre cierres; el giro exige dos ladrillos. Varios ladrillos pueden caer en la misma barra."""
    if brick <= 0:
        raise ValueError("El tamaño del ladrillo debe ser positivo.")
    out: list[dict] = []
    base = round(c[0] / brick) * brick
    lo = hi = base
    for t, p in zip(ts, c):
        while p >= hi + brick:
            out.append({"ts": int(t), "o": hi, "c": hi + brick})
            lo, hi = hi, hi + brick
        while p <= lo - brick:
            out.append({"ts": int(t), "o": lo, "c": lo - brick})
            hi, lo = lo, lo - brick
    return out


def swings(h, l, k=3):  # noqa: E741
    """Giros confirmados k barras después. `confirmed` es la barra en la que el giro pasa a ser conocido."""
    out = []
    for i in range(k, len(h) - k):
        if h[i] == h[i - k:i + k + 1].max() and h[i] > h[i - k:i].max():
            out.append({"i": i, "confirmed": i + k, "kind": "H", "price": float(h[i])})
        if l[i] == l[i - k:i + k + 1].min() and l[i] < l[i - k:i].min():
            out.append({"i": i, "confirmed": i + k, "kind": "L", "price": float(l[i])})
    return out


def structure(h, l, k=5) -> dict:  # noqa: E741
    """Etiqueta HH/HL/LH/LL y resume la estructura de los dos últimos giros de cada tipo."""
    sw, last = swings(h, l, k), {}
    for s in sw:
        p = last.get(s["kind"])
        s["label"] = None if p is None else (("HH" if s["price"] > p else "LH") if s["kind"] == "H" else ("HL" if s["price"] > p else "LL"))
        last[s["kind"]] = s["price"]
    lh = next((s["label"] for s in reversed(sw) if s["kind"] == "H" and s["label"]), None)
    ll = next((s["label"] for s in reversed(sw) if s["kind"] == "L" and s["label"]), None)
    trend = "alcista" if (lh, ll) == ("HH", "HL") else "bajista" if (lh, ll) == ("LH", "LL") else "mixta"
    return {"trend": trend, "last_high": lh, "last_low": ll, "swings": sw}


def levels(h, l, c, k=5, tol_atr=0.5, top=6) -> list[dict]:  # noqa: E741
    """Zonas de soporte y resistencia: agrupa giros a menos de tol·ATR y cuenta los toques."""
    a = atr(h, l, c, 14)
    if len(a) == 0 or np.isnan(a[-1]) or a[-1] == 0:
        return []
    tol, groups = tol_atr * a[-1], []
    for s in sorted(swings(h, l, k), key=lambda s: s["price"]):
        if groups and s["price"] - np.mean(groups[-1]) <= tol:
            groups[-1].append(s["price"])
        else:
            groups.append([s["price"]])
    z = [{"price": float(np.mean(g)), "low": float(min(g)), "high": float(max(g)), "touches": len(g),
          "kind": "soporte" if np.mean(g) < c[-1] else "resistencia"} for g in groups if len(g) >= 2]
    z.sort(key=lambda x: (-x["touches"], abs(x["price"] - c[-1])))
    return z[:top]


PER_YEAR = {"1w": 52, "1d": 252, "4h": 252 * 6, "1h": 252 * 24, "30m": 252 * 48, "15m": 252 * 96, "5m": 252 * 288, "1m": 252 * 1440}


# Registro que usan las estrategias y la terminal: tipo → (salidas, parámetros por defecto, función)
def _reg():
    return {
        "sma": (["value"], {"n": 20}, lambda s, x, p: [sma(x, p["n"])]),
        "ema": (["value"], {"n": 20}, lambda s, x, p: [ema(x, p["n"])]),
        "rsi": (["value"], {"n": 14}, lambda s, x, p: [rsi(x, p["n"])]),
        "atr": (["value"], {"n": 14}, lambda s, x, p: [atr(s.h, s.l, s.c, p["n"])]),
        "macd": (["value", "signal", "hist"], {"fast": 12, "slow": 26, "signal": 9}, lambda s, x, p: list(macd(x, p["fast"], p["slow"], p["signal"]))),
        "bollinger": (["value", "upper", "lower"], {"n": 20, "k": 2.0}, lambda s, x, p: list(bollinger(x, p["n"], p["k"]))),
        "stochastic": (["value", "signal"], {"n": 14, "d": 3}, lambda s, x, p: list(stochastic(s.h, s.l, s.c, p["n"], p["d"]))),
        "adx": (["value", "plus", "minus"], {"n": 14}, lambda s, x, p: list(adx(s.h, s.l, s.c, p["n"]))),
        "donchian": (["upper", "lower"], {"n": 20}, lambda s, x, p: [highest(s.h, p["n"]), lowest(s.l, p["n"])]),
        "zscore": (["value"], {"n": 20}, lambda s, x, p: [zscore(x, p["n"])]),
        "roc": (["value"], {"n": 10}, lambda s, x, p: [roc(x, p["n"])]),
        "volatility": (["value"], {"n": 20}, lambda s, x, p: [realized_vol(x, p["n"], PER_YEAR.get(s.tf, 252))]),
    }


REGISTRY = _reg()


def compute(kind: str, s, params: dict | None = None) -> dict[str, np.ndarray]:
    if kind not in REGISTRY:
        raise ValueError(f"Indicador desconocido: {kind}")
    names, default, fn = REGISTRY[kind]
    p = {**default, **{k: v for k, v in (params or {}).items() if k in default}}
    for k, v in p.items():
        if k != "k":
            p[k] = int(v)
            if not 1 <= p[k] <= 1000:
                raise ValueError(f"El parámetro {k} de {kind} debe estar entre 1 y 1000.")
    return dict(zip(names, fn(s, s.c, p)))
