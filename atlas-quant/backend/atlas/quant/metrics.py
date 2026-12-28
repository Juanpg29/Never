"""Métricas de rendimiento con su incertidumbre."""
from __future__ import annotations

import numpy as np
from scipy import stats

YEAR = 365.25 * 86400


def drawdown(eq: np.ndarray) -> np.ndarray:
    pk = np.maximum.accumulate(eq)
    return np.where(pk > 0, eq / pk - 1, 0.0)


def _streak(mask: np.ndarray) -> int:
    best = cur = 0
    for m in mask:
        cur = cur + 1 if m else 0
        best = max(best, cur)
    return best


def periodic_returns(ts: np.ndarray, eq: np.ndarray) -> tuple[np.ndarray, float]:
    """Rentabilidades por día con datos; para velas semanales, por semana. Devuelve también periodos/año."""
    day = ts // 86400
    last = np.flatnonzero(np.r_[day[1:] != day[:-1], True])
    e = eq[last]
    if len(e) < 3:
        return np.array([]), 252.0
    yrs = max((ts[last[-1]] - ts[last[0]]) / YEAR, 1e-9)
    prev = e[:-1]
    r = np.where(prev > 0, e[1:] / np.where(prev > 0, prev, 1) - 1, 0.0)
    return r, len(r) / yrs


def psr(r: np.ndarray, benchmark_sr: float = 0.0) -> float:
    """Probabilistic Sharpe Ratio (Bailey y López de Prado, 2012): P(SR verdadero > referencia)."""
    n = len(r)
    if n < 10 or r.std(ddof=1) == 0:
        return float("nan")
    sr = r.mean() / r.std(ddof=1)
    g3, g4 = stats.skew(r), stats.kurtosis(r, fisher=False)
    den = 1 - g3 * sr + (g4 - 1) / 4 * sr**2
    return float(stats.norm.cdf((sr - benchmark_sr) * np.sqrt(n - 1) / np.sqrt(max(den, 1e-12))))


def expected_max_sharpe(sr_std: float, trials: int) -> float:
    """Sharpe máximo esperado por azar tras probar `trials` configuraciones sin ventaja."""
    if trials < 2:
        return 0.0
    g = 0.5772156649
    return float(sr_std * ((1 - g) * stats.norm.ppf(1 - 1 / trials) + g * stats.norm.ppf(1 - 1 / (trials * np.e))))


def bootstrap_ci(x: np.ndarray, fn=np.mean, n: int = 4000, seed: int = 0, level: float = 0.95) -> list[float] | None:
    if len(x) < 5:
        return None
    rng = np.random.default_rng(seed)
    b = fn(x[rng.integers(0, len(x), (n, len(x)))], axis=1)
    a = (1 - level) / 2
    return [float(np.quantile(b, a)), float(np.quantile(b, 1 - a))]


def wilson(k: int, n: int, z: float = 1.96) -> list[float]:
    if n == 0:
        return [0.0, 1.0]
    p, d = k / n, 1 + z * z / n
    m, h = (p + z * z / (2 * n)) / d, z * np.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return [float(max(0, m - h)), float(min(1, m + h))]


def risk_of_ruin(r_mult: np.ndarray, risk_pct: float, ruin_dd: float = 0.5, horizon: int = 500, sims: int = 5000, seed: int = 0) -> float | None:
    """P(caer `ruin_dd` desde el capital inicial en `horizon` operaciones), remuestreando los múltiplos R obtenidos."""
    if len(r_mult) < 10:
        return None
    rng = np.random.default_rng(seed)
    g = np.maximum(1 + r_mult[rng.integers(0, len(r_mult), (sims, horizon))] * risk_pct / 100, 1e-9)
    return float((np.cumsum(np.log(g), axis=1).min(axis=1) <= np.log(1 - ruin_dd)).mean())


def summary(ts, eq, pnl_net, pnl_gross, r_mult, capital0: float, risk_pct: float, seed: int = 0) -> dict:
    n = len(pnl_net)
    r, py = periodic_returns(ts, eq)
    dd = drawdown(eq)
    yrs = max((ts[-1] - ts[0]) / YEAR, 1e-9) if len(ts) > 1 else 0
    sd = r.std(ddof=1) if len(r) > 2 else 0
    dn = np.sqrt(np.mean(np.minimum(r, 0) ** 2)) if len(r) else 0
    cagr = (eq[-1] / capital0) ** (1 / yrs) - 1 if yrs > 0.25 and eq[-1] > 0 else None
    mdd = float(dd.min()) if len(dd) else 0.0
    wins, losses = pnl_net[pnl_net > 0], pnl_net[pnl_net <= 0]
    under, rec, start = dd < -1e-12, 0.0, None
    for i, u in enumerate(under):
        if u and start is None:
            start = i
        if start is not None and (not u or i == len(under) - 1):
            rec = max(rec, (ts[i] - ts[start - 1 if start else 0]) / 86400)
            start = None if not u else start
    return {
        "capital_initial": capital0, "capital_final": float(eq[-1]), "return_gross": float(pnl_gross.sum() / capital0),
        "return_net": float(eq[-1] / capital0 - 1), "costs": float(pnl_gross.sum() - pnl_net.sum()), "years": yrs, "cagr": cagr,
        "trades": n, "win_rate": len(wins) / n if n else None, "win_rate_ci": wilson(len(wins), n) if n else None,
        "loss_rate": len(losses) / n if n else None,
        "profit_factor": float(wins.sum() / -losses.sum()) if len(losses) and losses.sum() < 0 else None,
        "max_drawdown": mdd, "sharpe": float(r.mean() / sd * np.sqrt(py)) if sd > 0 else None,
        "sharpe_se": float(np.sqrt((1 + 0.5 * (r.mean() / sd) ** 2) / len(r) * py)) if sd > 0 else None,
        "sortino": float(r.mean() / dn * np.sqrt(py)) if dn > 0 else None,
        "calmar": float(cagr / -mdd) if cagr is not None and mdd < 0 else None, "psr": psr(r) if len(r) else None,
        "expectancy_usd": float(pnl_net.mean()) if n else None, "expectancy_r": float(r_mult.mean()) if n else None,
        "expectancy_r_ci": bootstrap_ci(r_mult, seed=seed), "avg_win": float(wins.mean()) if len(wins) else None,
        "avg_loss": float(losses.mean()) if len(losses) else None, "max_win_streak": _streak(pnl_net > 0),
        "max_loss_streak": _streak(pnl_net <= 0), "recovery_days": float(rec), "recovering": bool(len(dd) and dd[-1] < -1e-12),
        "risk_of_ruin": risk_of_ruin(r_mult, risk_pct, seed=seed)}
