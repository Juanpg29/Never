"""Consenso multimodelo con evaluación precuencial.

Cada modelo simula trayectorias de rendimientos logarítmicos usando solo el pasado. En cada origen histórico
se mide el CRPS de la distribución a `h` barras; los pesos de un origen dependen solo de los orígenes ya
resueltos. Así el rendimiento que se informa del ensamble es fuera de muestra de verdad.
"""
from __future__ import annotations

import warnings

import numpy as np
from arch import arch_model
from numba import njit
from scipy import stats

from ..data.store import Series

WINDOW = 750
SHRINK = 0.5  # mitad del peso se reparte por igual: los pesos óptimos estimados con pocos datos son inestables


# --- Modelos: f(rendimientos_pasados, h, n, rng) -> (n, h) ------------------------------------------
def random_walk(r, h, n, rng):
    """Referencia: paseo aleatorio sin deriva, volatilidad del último año."""
    return rng.standard_normal((n, h)) * r[-250:].std(ddof=1)


def ewma_t(r, h, n, rng):
    """Volatilidad EWMA (λ=0.94) con colas t de Student."""
    w = 0.94 ** np.arange(len(r))[::-1]
    sd = np.sqrt((w * r**2).sum() / w.sum())
    return rng.standard_t(5, (n, h)) * sd * np.sqrt(3 / 5)


def bootstrap(r, h, n, rng):
    """Remuestreo por bloques de rendimientos centrados: conserva colas y agrupación de volatilidad."""
    x, b = r[-500:] - r[-500:].mean(), 5
    st = rng.integers(0, len(x) - b, (n, int(np.ceil(h / b))))
    return x[(st[:, :, None] + np.arange(b)).reshape(n, -1)[:, :h]]


def garch_t(r, h, n, rng):
    """GARCH(1,1) con innovaciones t; simula la varianza hacia adelante."""
    x = r[-WINDOW:] * 100
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        f = arch_model(x, mean="Zero", vol="GARCH", p=1, q=1, dist="t").fit(disp="off", show_warning=False)
    w, a, b, nu = (float(f.params[k]) for k in ("omega", "alpha[1]", "beta[1]", "nu"))
    if a + b >= 0.9999 or nu <= 2.1:
        nu, (a, b) = max(nu, 2.2), (a, min(b, 0.9999 - a))
    v = np.full(n, w + a * x[-1] ** 2 + b * float(f.conditional_volatility[-1]) ** 2)
    z = rng.standard_t(nu, (n, h)) * np.sqrt((nu - 2) / nu)
    out = np.empty((n, h))
    for j in range(h):
        out[:, j] = np.sqrt(v) * z[:, j]
        v = w + a * out[:, j] ** 2 + b * v
    return out / 100


def ar1(r, h, n, rng):
    """AR(1) sobre rendimientos con residuos remuestreados."""
    x = r[-WINDOW:]
    X = np.c_[np.ones(len(x) - 1), x[:-1]]
    c, p = np.linalg.lstsq(X, x[1:], rcond=None)[0]
    e = x[1:] - X @ (c, p)
    out, prev = np.empty((n, h)), np.full(n, x[-1])
    for j in range(h):
        prev = c + p * prev + e[rng.integers(0, len(e), n)]
        out[:, j] = prev
    return out


def ou_reversion(r, h, n, rng):
    """Ornstein-Uhlenbeck sobre el log-precio (equivale a AR(1) en niveles, transición exacta)."""
    y = np.cumsum(r[-WINDOW:])
    X = np.c_[np.ones(len(y) - 1), y[:-1]]
    c, p = np.linalg.lstsq(X, y[1:], rcond=None)[0]
    p = min(p, 1.0)
    sd = (y[1:] - X @ (c, p)).std(ddof=2)
    mu, out, x = (c / (1 - p) if p < 1 else y[-1]), np.empty((n, h)), np.full(n, y[-1])
    for j in range(h):
        nx = mu + p * (x - mu) + sd * rng.standard_normal(n)
        out[:, j], x = nx - x, nx
    return out


def momentum(r, h, n, rng):
    """Regresión ridge del rendimiento futuro sobre rendimientos de 5, 20, 60 y 120 barras."""
    x = r[-WINDOW * 2:]
    cs = np.r_[0, np.cumsum(x)]
    lags = (5, 20, 60, 120)
    t = np.arange(120, len(cs))
    F = np.c_[tuple((cs[t] - cs[t - k]) / np.sqrt(k) for k in lags)]
    sd = F.std(axis=0) + 1e-12
    Z, m = F / sd, len(t) - h
    if m < 60:
        return random_walk(r, h, n, rng)
    y = cs[t[:m] + h] - cs[t[:m]]
    b = np.linalg.solve(Z[:m].T @ Z[:m] + m * np.eye(4), Z[:m].T @ y)
    return random_walk(r, h, n, rng) + (Z[-1] @ b) / h


@njit(cache=True)
def _em(x, iters):
    """Baum-Welch para dos estados gaussianos de media cero (calma y tensión)."""
    n = len(x)
    s = np.array([np.std(x) * 0.6, np.std(x) * 1.6])
    A = np.array([[0.97, 0.03], [0.06, 0.94]])
    pi = np.array([0.6, 0.4])
    al, be, sc = np.empty((n, 2)), np.empty((n, 2)), np.empty(n)
    for _ in range(iters):
        B = np.empty((n, 2))
        for k in range(2):
            B[:, k] = np.exp(-0.5 * (x / s[k]) ** 2) / s[k] + 1e-300
        for t in range(n):
            for k in range(2):
                al[t, k] = (pi[k] if t == 0 else al[t - 1, 0] * A[0, k] + al[t - 1, 1] * A[1, k]) * B[t, k]
            sc[t] = al[t].sum()
            al[t] /= sc[t]
        be[n - 1] = 1.0
        for t in range(n - 2, -1, -1):
            for k in range(2):
                be[t, k] = (A[k, 0] * B[t + 1, 0] * be[t + 1, 0] + A[k, 1] * B[t + 1, 1] * be[t + 1, 1]) / sc[t + 1]
        g = al * be
        xi = np.zeros((2, 2))
        for t in range(n - 1):
            for i in range(2):
                for j in range(2):
                    xi[i, j] += al[t, i] * A[i, j] * B[t + 1, j] * be[t + 1, j] / sc[t + 1]
        for k in range(2):
            A[k] = xi[k] / xi[k].sum()
            s[k] = np.sqrt((g[:, k] * x * x).sum() / g[:, k].sum()) + 1e-10
        pi = g[0] / g[0].sum()
    return s, A, al, np.log(sc).sum()


def fit_regimes(r, iters=60):
    x = r - r.mean()
    s, A, al, ll = _em(x, iters)
    if s[0] > s[1]:
        s, A, al = s[::-1], A[::-1, ::-1], al[:, ::-1]
    return s, A, al, ll - 0.5 * len(x) * np.log(2 * np.pi)


def regimes(r, h, n, rng):
    """Cadena de Markov oculta de dos regímenes de volatilidad."""
    s, A, al, _ = fit_regimes(r[-WINDOW:], 40)
    st = (rng.random(n) > al[-1, 0]).astype(int)
    out = np.empty((n, h))
    for j in range(h):
        st = (rng.random(n) > A[st, 0]).astype(int)
        out[:, j] = s[st] * rng.standard_normal(n)
    return out


MODELS = {"random_walk": ("Paseo aleatorio (referencia)", random_walk), "ewma_t": ("EWMA con colas t", ewma_t), "bootstrap": ("Bootstrap por bloques", bootstrap),
          "garch_t": ("GARCH(1,1)-t", garch_t), "ar1": ("AR(1)", ar1), "ou": ("Reversión Ornstein-Uhlenbeck", ou_reversion),
          "momentum": ("Momento (regresión ridge)", momentum), "regimes": ("Regímenes de Markov", regimes)}
BASE = "random_walk"


def crps(samples: np.ndarray, y: float) -> float:
    """CRPS muestral: E|X−y| − ½E|X−X'|, con la forma ordenada O(n log n)."""
    x, n = np.sort(samples), len(samples)
    return float(np.abs(x - y).mean() - ((2 * np.arange(1, n + 1) - n - 1) * x).sum() / (n * n))


def dm_test(d: np.ndarray, lag: int = 0) -> tuple[float, float]:
    """Diebold-Mariano con corrección de Harvey. d = pérdida del modelo − pérdida de la referencia."""
    n = len(d)
    if n < 10 or np.allclose(d, 0):
        return 0.0, 1.0
    e = d - d.mean()
    v = (e @ e) / n + 2 * sum((1 - k / (lag + 1)) * (e[k:] @ e[:-k]) / n for k in range(1, lag + 1))
    t = d.mean() / np.sqrt(max(v, 1e-300) / n) * np.sqrt((n - 1) / n)
    return float(t), float(2 * stats.t.sf(abs(t), n - 1))


def weights(L: np.ndarray, base: int) -> np.ndarray:
    """Pesos desde las pérdidas pasadas (orígenes × modelos). Excluye lo claramente peor que la referencia,
    penaliza la redundancia entre modelos y encoge hacia pesos iguales."""
    k = L.shape[1]
    if len(L) < 15:
        return np.full(k, 1 / k)
    skill = 1 - L.mean(axis=0) / L[:, base].mean()
    ok = np.array([j == base or dm_test(L[:, j] - L[:, base])[0] < 1.65 for j in range(k)])
    raw = np.where(ok, np.exp(np.clip(skill * 40, -20, 20)), 0)
    D = L - L.mean(axis=1, keepdims=True)
    if len(L) > 30:
        with np.errstate(invalid="ignore", divide="ignore"):
            c = np.nan_to_num(np.corrcoef(D.T), nan=1.0)
        raw = raw / np.maximum(np.clip(c, 0, 1).sum(axis=1), 1)
    w = raw / raw.sum()
    return (1 - SHRINK) * w + SHRINK * ok / ok.sum()


def _pool(paths: list[np.ndarray], w: np.ndarray, m: int, rng) -> np.ndarray:
    n = rng.multinomial(m, w)
    return np.concatenate([p[rng.integers(0, len(p), k)] for p, k in zip(paths, n) if k])


def barrier(paths: np.ndarray, up: float, dn: float) -> tuple[float, float, float]:
    """P(tocar antes +up), P(tocar antes −dn), P(ninguna), en log-rendimiento acumulado."""
    c = np.cumsum(paths, axis=1)
    a, b = c >= up, c <= -dn
    ia = np.where(a.any(axis=1), a.argmax(axis=1), 10**9)
    ib = np.where(b.any(axis=1), b.argmax(axis=1), 10**9)
    return float((ia < ib).mean()), float((ib < ia).mean()), float((ia == ib).mean())


def run(s: Series, horizon: int = 5, origins: int = 150, sims: int = 2000, seed: int = 0, tp_atr: float = 4.0, sl_atr: float = 1.0,
        progress=lambda x: None) -> dict:
    if (s.c <= 0).any():
        raise ValueError("La serie contiene precios nulos o negativos.")
    r = s.log_returns()
    need = WINDOW + 60
    if len(r) < need + 30 * horizon:
        raise ValueError(f"Hacen falta al menos {need + 30 * horizon} velas; hay {len(r)}.")
    # Orígenes separados por h para que los resultados no se solapen.
    pts = np.arange(len(r) - horizon, need, -horizon)[:origins][::-1]
    names, base = list(MODELS), list(MODELS).index(BASE)
    K, N = len(names), len(pts)
    L, P, y = np.empty((N, K)), np.empty((N, K)), np.empty(N)
    EL, EP, PIT, W = np.empty(N), np.empty(N), np.empty(N), np.empty((N, K))
    BP, BY, BN = np.empty(N), np.empty(N), np.empty(N)
    ss = np.random.SeedSequence(seed).spawn(N + 1)
    fails = np.zeros(K, int)

    def simulate(hist, rng, count):
        out = []
        for j, nm in enumerate(names):
            try:
                p = MODELS[nm][1](hist, horizon, count, rng)
                if not np.isfinite(p).all():
                    raise ValueError("no finito")
            except (ValueError, np.linalg.LinAlgError, ZeroDivisionError):
                fails[j] += 1
                p = random_walk(hist, horizon, count, rng)
            out.append(p)
        return out
    for i, t in enumerate(pts):
        rng, hist = np.random.default_rng(ss[i]), r[:t]
        sims_i = simulate(hist, rng, sims)
        fut = r[t:t + horizon]
        y[i] = fut.sum()
        for j, p in enumerate(sims_i):
            tot = p.sum(axis=1)
            L[i, j], P[i, j] = crps(tot, y[i]), (tot > 0).mean()
        W[i] = weights(L[:i], base)
        pool = _pool(sims_i, W[i], sims, rng)
        tot = pool.sum(axis=1)
        EL[i], EP[i], PIT[i] = crps(tot, y[i]), (tot > 0).mean(), (tot <= y[i]).mean()
        u = np.abs(hist[-14:]).mean()
        BP[i], *_ = barrier(pool, tp_atr * u, sl_atr * u)
        BY[i] = barrier(fut[None], tp_atr * u, sl_atr * u)[0]
        BN[i] = barrier(sims_i[base], tp_atr * u, sl_atr * u)[0]
        progress((i + 1) / (N + 1))
    # Los primeros orígenes solo sirven para aprender pesos.
    burn = 30
    up = (y > 0).astype(float)
    e_t, e_p = dm_test(EL[burn:] - L[burn:, base])
    b_ens, b_ref = (EP - up) ** 2, np.full(N, 0.25)
    d_t, d_p = dm_test(b_ens[burn:] - b_ref[burn:])
    bs, bs0 = (BP - BY) ** 2, (BN - BY) ** 2
    cov = {q: float(((PIT[burn:] > (1 - q) / 2) & (PIT[burn:] < (1 + q) / 2)).mean()) for q in (.5, .8, .95)}
    # Pronóstico actual
    rng = np.random.default_rng(ss[N])
    big = max(sims, 10_000)
    now = simulate(r, rng, big)
    w = weights(L, base)
    pool = _pool(now, w, big, rng)
    px, cum = float(s.c[-1]), np.cumsum(pool, axis=1)
    tot = cum[:, -1]
    u = float(np.abs(r[-14:]).mean())
    pu, pd_, pn = barrier(pool, tp_atr * u, sl_atr * u)
    band = 0.5 * float(np.std(tot))
    q = np.quantile(cum, [.025, .1, .25, .5, .75, .9, .975], axis=0)
    pups = np.array([(p.sum(axis=1) > 0).mean() for p in now])
    models = []
    for j, nm in enumerate(names):
        t_, p_ = dm_test(L[burn:, j] - L[burn:, base])
        half = L[-40:, j].mean() / L[-40:, base].mean()
        models.append({"id": nm, "name": MODELS[nm][0], "weight": w[j], "crps": L[burn:, j].mean(), "skill": 1 - L[burn:, j].mean() / L[burn:, base].mean(),
                       "p_value": p_, "better": bool(t_ < 0 and p_ < .05), "recent_skill": 1 - half, "p_up": pups[j], "vol": float(now[j].sum(axis=1).std()),
                       "median": float(px * np.exp(np.median(now[j].sum(axis=1)))), "failures": int(fails[j])})
    p_up = float((tot > 0).mean())
    dir_ok, disagreement = bool(d_t < 0 and d_p < .05), float(pups.std())
    reasons = []
    if not dir_ok:
        reasons.append(f"El ensamble no ha acertado la dirección mejor que una moneda (Brier {b_ens[burn:].mean():.4f} frente a 0.2500; p = {d_p:.2f}).")
    if abs(p_up - .5) < .05:
        reasons.append(f"La probabilidad de subida ({p_up:.0%}) está demasiado cerca del 50%.")
    if disagreement > .08:
        reasons.append("Los modelos discrepan entre sí sobre la dirección.")
    state = "evidencia insuficiente" if reasons else ("sesgo alcista" if p_up > .5 else "sesgo bajista")
    calib = []
    for a, b in zip(*(lambda e: (e[:-1], e[1:]))(np.quantile(BP[burn:], np.linspace(0, 1, 6)))):
        m = (BP[burn:] >= a) & (BP[burn:] <= b)
        if m.sum():
            calib.append({"predicted": BP[burn:][m].mean(), "observed": BY[burn:][m].mean(), "n": int(m.sum())})
    return {"data": s.meta(), "horizon": horizon, "origins": N, "burn_in": burn, "seed": seed, "price": px, "origin_ts": int(s.ts[-1]), "models": models,
            "forecast": {"steps": list(range(1, horizon + 1)), "quantiles": {k: px * np.exp(v) for k, v in zip(["2.5", "10", "25", "50", "75", "90", "97.5"], q)},
                         "expected_vol": float(tot.std()), "p_up": p_up},
            "scenarios": {"alcista": float((tot > band).mean()), "lateral": float((np.abs(tot) <= band).mean()), "bajista": float((tot < -band).mean()),
                          "threshold_pct": float(np.expm1(band) * 100)},
            "barrier": {"unit": "rendimiento absoluto medio de 14 barras", "unit_pct": u * 100, "tp": tp_atr, "sl": sl_atr, "tp_price": px * np.exp(tp_atr * u), "sl_price": px * np.exp(-sl_atr * u),
                        "p_tp_first": pu, "p_sl_first": pd_, "p_none": pn, "ev_r": pu * tp_atr / sl_atr - pd_, "brier": bs[burn:].mean(), "brier_reference": bs0[burn:].mean(),
                        "base_rate": BY[burn:].mean(), "calibration": calib},
            "evaluation": {"crps_skill": 1 - EL[burn:].mean() / L[burn:, base].mean(), "crps_p": e_p, "brier": b_ens[burn:].mean(), "brier_p": d_p, "directional_skill": dir_ok,
                           "hit_rate": float(((EP[burn:] > .5) == (up[burn:] > .5)).mean()), "coverage": cov, "n": N - burn},
            "disagreement": disagreement, "conclusion": {"state": state, "reasons": reasons}}
