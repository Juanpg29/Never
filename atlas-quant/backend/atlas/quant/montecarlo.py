"""Simulación de Monte Carlo del capital operación a operación. Reproducible por semilla."""
from __future__ import annotations

import time
from typing import Literal

import numpy as np
from pydantic import BaseModel, ConfigDict, Field
from scipy import stats


class MCParams(BaseModel):
    model_config = ConfigDict(extra="forbid")
    capital: float = Field(5000, gt=0)
    risk_pct: float = Field(1.0, gt=0, le=100)
    win_rate: float = Field(0.3, ge=0, le=1)
    rr: float = Field(4.0, gt=0, le=100)
    trades: int = Field(200, ge=1, le=2000)
    sims: int = Field(10_000, ge=100, le=1_000_000)
    cost_r: float = Field(0.05, ge=0, le=5, description="costos por operación, en R")
    noise: float = Field(0.0, ge=0, le=3, description="dispersión de cada resultado, en R")
    noise_df: float = Field(4.0, gt=2.05, le=100, description="grados de libertad (menor = colas más pesadas)")
    dependence: float = Field(0.0, ge=-0.9, le=0.9, description="autocorrelación entre ganar/perder y la operación siguiente")
    simultaneous: int = Field(1, ge=1, le=20, description="operaciones abiertas a la vez")
    correlation: float = Field(0.0, ge=0, le=0.99, description="correlación entre operaciones simultáneas")
    compounding: bool = True
    ruin_pct: float = Field(50, gt=0, le=100, description="pérdida del capital inicial que se considera ruina")
    target_pct: float = Field(50, gt=0, description="objetivo de ganancia")
    method: Literal["parametric", "bootstrap", "block"] = "parametric"
    block: int = Field(5, ge=1, le=100)
    seed: int = 42


def _outcomes(p: MCParams, n: int, rng, sample: np.ndarray | None) -> np.ndarray:
    """Matriz (n, trades) de resultados en múltiplos de R, ya con costos."""
    k = p.trades
    if p.method != "parametric":
        b = 1 if p.method == "bootstrap" else min(p.block, len(sample))
        starts = rng.integers(0, len(sample), (n, int(np.ceil(k / b))))
        idx = (starts[:, :, None] + np.arange(b)).reshape(n, -1)[:, :k] % len(sample)
        return sample[idx]
    if p.simultaneous > 1 and p.correlation > 0:
        g = int(np.ceil(k / p.simultaneous))
        common = np.repeat(rng.standard_normal((n, g)), p.simultaneous, axis=1)[:, :k]
        z = np.sqrt(p.correlation) * common + np.sqrt(1 - p.correlation) * rng.standard_normal((n, k))
        win = z < stats.norm.ppf(p.win_rate) if 0 < p.win_rate < 1 else np.full((n, k), p.win_rate == 1)
    elif p.dependence and 0 < p.win_rate < 1:
        # Cadena de Markov de dos estados con probabilidad estacionaria win_rate y autocorrelación `dependence`.
        w, d = p.win_rate, p.dependence
        a, b = np.clip(w + d * (1 - w), 0, 1), np.clip(w - d * w, 0, 1)
        u, win = rng.random((n, k)), np.empty((n, k), bool)
        win[:, 0] = u[:, 0] < w
        for j in range(1, k):
            win[:, j] = u[:, j] < np.where(win[:, j - 1], a, b)
    else:
        win = rng.random((n, k)) < p.win_rate
    r = np.where(win, p.rr, -1.0)
    if p.noise:
        r = r + p.noise * rng.standard_t(p.noise_df, (n, k)) * np.sqrt((p.noise_df - 2) / p.noise_df)
    return r - p.cost_r


def equity_paths(p: MCParams, r: np.ndarray) -> np.ndarray:
    f, m = p.risk_pct / 100, p.simultaneous
    if m > 1:  # las operaciones simultáneas comparten el capital de partida del grupo
        pad = (-r.shape[1]) % m
        r = np.pad(r, ((0, 0), (0, pad))).reshape(len(r), -1, m).sum(axis=2)
    if p.compounding:
        g = np.maximum(1 + f * r, 0.0)
        eq = p.capital * np.cumprod(g, axis=1)
    else:
        eq = p.capital * (1 + f * np.cumsum(r, axis=1))
        dead = np.maximum.accumulate(eq <= 0, axis=1)
        eq = np.where(dead, 0.0, eq)
    return np.concatenate([np.full((len(r), 1), p.capital), eq], axis=1)


def run(p: MCParams, sample: list[float] | None = None, progress=lambda x: None) -> dict:
    if p.method != "parametric":
        sample = np.asarray(sample if sample is not None else [], float)
        if len(sample) < 20:
            raise ValueError("El método no paramétrico necesita al menos 20 operaciones reales de un backtest.")
    if p.sims * p.trades > 400_000_000:
        raise ValueError("Demasiado trabajo para este equipo: baje las simulaciones o las operaciones (máximo 400 millones de resultados).")
    t0, ss = time.perf_counter(), np.random.SeedSequence(p.seed)
    chunk = max(100, min(p.sims, 4_000_000 // p.trades))
    sizes = [chunk] * (p.sims // chunk) + ([p.sims % chunk] if p.sims % chunk else [])
    final, mdd, low, hit, fan, paths = [], [], [], 0, None, None
    ruin_level, goal = p.capital * (1 - p.ruin_pct / 100), p.capital * (1 + p.target_pct / 100)
    for j, (n, child) in enumerate(zip(sizes, ss.spawn(len(sizes)))):
        eq = equity_paths(p, _outcomes(p, n, np.random.default_rng(child), sample))
        pk = np.maximum.accumulate(eq, axis=1)
        final.append(eq[:, -1])
        mdd.append((eq / pk - 1).min(axis=1))
        low.append(eq.min(axis=1))
        hit += int((eq.max(axis=1) >= goal).sum())
        if fan is None:
            fan, paths, fan_n = np.quantile(eq, [.05, .25, .5, .75, .95], axis=0), eq[:40], n
        progress((j + 1) / len(sizes))
    final, mdd, low = np.concatenate(final), np.concatenate(mdd), np.concatenate(low)
    q = [1, 5, 10, 25, 50, 75, 90, 95, 99]
    pr = lambda k: {"value": float(k), "se": float(np.sqrt(max(k * (1 - k), 0) / p.sims))}  # noqa: E731
    hi = np.quantile(final, .99)
    counts, edges = np.histogram(final[final <= hi], bins=50)
    dc, de = np.histogram(mdd * 100, bins=40)
    if p.method == "parametric":
        exp_r = p.win_rate * p.rr - (1 - p.win_rate) - p.cost_r
        be = (1 + p.cost_r) / (1 + p.rr)
    else:
        exp_r, be = float(np.mean(sample)), None
    return {"params": p.model_dump(), "seconds": time.perf_counter() - t0, "expectancy_r": exp_r, "breakeven_win_rate": be,
            "final": {"mean": final.mean(), "median": np.median(final), "percentiles": {str(k): v for k, v in zip(q, np.percentile(final, q))}},
            "scenarios": {"pesimista (percentil 10)": np.percentile(final, 10), "moderado (mediana)": np.median(final), "optimista (percentil 90)": np.percentile(final, 90)},
            "drawdown": {"mean": mdd.mean(), "median": np.median(mdd), "p95": np.percentile(mdd, 5)},
            "prob_loss": pr((final < p.capital).mean()), "prob_ruin": pr((low <= ruin_level).mean()), "prob_target": pr(hit / p.sims),
            "hist_final": {"edges": edges, "counts": counts}, "hist_drawdown": {"edges": de, "counts": dc},
            "fan": {"x": np.arange(fan.shape[1]) * p.simultaneous, "p5": fan[0], "p25": fan[1], "p50": fan[2], "p75": fan[3], "p95": fan[4], "from_sims": fan_n},
            "paths": paths}


def sensitivity(p: MCParams) -> dict:
    """Mediana final y riesgo de ruina al mover riesgo y tasa de acierto, con los mismos números aleatorios."""
    base = p.model_copy(update={"sims": 4000, "method": "parametric"})
    risks = sorted({0.5, 1.0, 2.0, 3.0, 5.0, round(p.risk_pct, 2)})
    wrs = [float(np.clip(p.win_rate + d, 0, 1)) for d in (-.1, -.05, 0, .05, .1)]
    med, ruin = [], []
    for w in wrs:
        res = [run(base.model_copy(update={"risk_pct": r, "win_rate": w})) for r in risks]
        med.append([float(x["final"]["median"]) for x in res])
        ruin.append([x["prob_ruin"]["value"] for x in res])
    return {"risks": risks, "win_rates": wrs, "median": med, "ruin": ruin}
