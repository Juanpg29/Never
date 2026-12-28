"""Motor de backtesting por eventos.

Convenciones, todas conservadoras:
· La señal se evalúa al cierre de la barra i y se ejecuta en la apertura de la barra i+1.
· Stop y objetivo se vigilan desde la propia barra de entrada. Si una barra toca ambos, se asume el stop.
· Si el precio abre más allá del stop, se ejecuta en la apertura (hueco), no en el nivel del stop.
· El objetivo nunca se ejecuta mejor que su nivel.
· El tamaño sale del capital vigente y se redondea hacia abajo; si no alcanza el mínimo, no se opera.
"""
from __future__ import annotations

import itertools
import time

import numpy as np
from numba import njit

from .. import instruments
from ..data.store import Series, quote_usd_series
from ..strategy.spec import SESSION_NAMES, Spec, build_signals, review, session_mask
from . import indicators as ind
from . import metrics

ENGINE_VERSION = "bt-1"
REASONS = ["Stop Loss", "Take Profit", "Regla de salida", "Límite de tiempo", "Fin de los datos", "Stop móvil"]


@njit(cache=True)
def _core(ts, o, h, l, c, q2u, sl, ss, xl, xs, dl, ds, tl, tsd, capital, risk, max_lev, unit, step,  # noqa: E741
          half_cost, comm, swap_l, swap_s, max_bars, trailing):
    n = len(c)
    eq = np.empty(n)
    T = np.zeros((n, 14))
    k = skipped = ambiguous = 0
    cash, pos = capital, 0
    size = entry = stop = tgt = dist = riskusd = costs = swap = trail = 0.0
    ei = 0
    for i in range(n):
        if i > 0 and pos == 0 and cash > 0 and (sl[i - 1] or ss[i - 1]):
            d = 1 if sl[i - 1] else -1
            dist = dl[i - 1] if d == 1 else ds[i - 1]
            td = tl[i - 1] if d == 1 else tsd[i - 1]
            px = o[i] + d * half_cost
            q = q2u[i - 1]
            per = (dist + 2 * half_cost) * unit * q + 2 * comm
            # Sin distancia de stop (ATR aún sin calcular o precio inválido) no hay riesgo medible: no se opera.
            raw = min(cash * risk / per, cash * max_lev / (px * unit * q)) if dist > 0 and px > 0 and q > 0 else 0.0
            sz = np.floor(raw / step + 1e-9) * step
            if sz <= 0:
                skipped += 1
            else:
                pos, size, entry, ei = d, sz, px, i
                stop = o[i] - d * dist
                tgt = o[i] + d * td if td > 0 else np.nan
                trail = 0.0
                riskusd = sz * per
                costs = half_cost * unit * q * sz + comm * sz
                swap = 0.0
        elif i > 0 and pos != 0 and i > ei:
            days = (ts[i] - ts[i - 1]) / 86400.0
            rate = swap_l if pos == 1 else swap_s
            swap += rate * days / 365.0 * size * unit * c[i - 1] * q2u[i - 1]
        if pos != 0:
            ex, why = np.nan, -1
            if i > ei and ((pos == 1 and xl[i - 1]) or (pos == -1 and xs[i - 1])):
                ex, why = o[i], 2
            elif i > ei and max_bars > 0 and i - ei >= max_bars:
                ex, why = o[i], 3
            if i > ei and (o[i] - stop) * pos <= 0:
                ex, why = o[i], (5 if trail > 0 else 0)
            if why < 0:
                hs = (l[i] <= stop) if pos == 1 else (h[i] >= stop)
                ht = (not np.isnan(tgt)) and ((h[i] >= tgt) if pos == 1 else (l[i] <= tgt))
                if hs and ht:
                    ambiguous += 1
                if hs:
                    ex, why = stop, (5 if trail > 0 else 0)
                elif ht:
                    ex, why = tgt, 1
            if why < 0 and i == n - 1:
                ex, why = c[i], 4
            if why >= 0:
                q = q2u[i]
                gross = (ex - (entry - pos * half_cost)) * pos * unit * size * q
                costs += half_cost * unit * q * size + comm * size
                net = gross - costs + swap
                cash += net
                T[k, 0], T[k, 1], T[k, 2], T[k, 3], T[k, 4] = ei, i, pos, size, entry
                T[k, 5], T[k, 6], T[k, 7], T[k, 8], T[k, 9] = ex - pos * half_cost, why, gross, net, riskusd
                T[k, 10], T[k, 11], T[k, 12], T[k, 13] = net / riskusd, costs, swap, stop
                k += 1
                pos = 0
            elif trailing:
                ns = c[i] - pos * dist
                if (ns - stop) * pos > 0:
                    stop, trail = ns, 1.0
        eq[i] = cash if pos == 0 else cash + (c[i] - entry) * pos * unit * size * q2u[i] - comm * size * 2 + swap
    return eq, T[:k], skipped, ambiguous


def default_costs(inst: instruments.Instrument) -> dict:
    return {"spread_ticks": inst.spread, "slippage_ticks": 0.3 if inst.cls == "forex" else 0.5 if inst.cls == "future" else 0.0,
            "commission": inst.commission, "swap_long_pct": -2.0 if inst.cls == "forex" else 0.0,
            "swap_short_pct": -2.0 if inst.cls == "forex" else 0.0}


def execute(spec: Spec, s: Series, capital: float, costs: dict, sig: dict | None = None, event_ts=None, q2u=None):
    inst = instruments.get(s.symbol)
    if len(s) < 60:
        raise ValueError(f"Solo hay {len(s)} velas; hacen falta al menos 60.")
    if (s.c <= 0).any():
        raise ValueError("La serie contiene precios nulos o negativos; elija otro periodo.")
    sig = sig or build_signals(spec, s, event_ts)
    q2u = quote_usd_series(inst, s) if q2u is None else q2u
    half = (costs["spread_ticks"] / 2 + costs["slippage_ticks"]) * inst.tick
    n0 = lambda a: np.nan_to_num(a, nan=0.0)  # noqa: E731
    return _core(s.ts, s.o, s.h, s.l, s.c, q2u, sig["long"], sig["short"], sig["exit_long"], sig["exit_short"], n0(sig["stop_long"]),
                 n0(sig["stop_short"]), n0(sig["target_long"]), n0(sig["target_short"]), float(capital), spec.risk_pct / 100,
                 float(spec.max_leverage), inst.unit, inst.step, half, float(costs["commission"]), costs["swap_long_pct"] / 100,
                 costs["swap_short_pct"] / 100, spec.max_bars, spec.stop.trailing)


def regimes(s: Series) -> tuple[np.ndarray, np.ndarray]:
    """Volatilidad (terciles calculados solo con el pasado) y tendencia frente a la media de 100 barras."""
    v = ind.compute("volatility", s, {"n": 20})["value"]
    vol = np.full(len(s), -1)
    past = np.sort(v[20:220])
    for i in range(220, len(v)):
        vol[i] = np.searchsorted([past[len(past) // 3], past[2 * len(past) // 3]], v[i])
        past = np.insert(past, np.searchsorted(past, v[i]), v[i])
    m = ind.sma(s.c, min(100, max(2, len(s) // 4)))
    with np.errstate(invalid="ignore"):
        return vol, np.where(np.isnan(m), -1, (s.c > m).astype(int))


def _groups(T, keys, labels) -> list[dict]:
    out = []
    for k in sorted(set(int(x) for x in keys)):
        m = keys == k
        x = T[m]
        w = int((x[:, 8] > 0).sum())
        out.append({"label": labels(k), "trades": int(m.sum()), "win_rate": w / int(m.sum()), "expectancy_r": float(x[:, 10].mean()),
                    "pnl": float(x[:, 8].sum()), "small": bool(m.sum() < 30)})
    return out


def breakdown(s: Series, T: np.ndarray) -> dict:
    if not len(T):
        return {}
    e = T[:, 0].astype(int)
    sigbar = np.maximum(e - 1, 0)
    vol, trend = regimes(s)
    out = {"Año": _groups(T, np.array([time.gmtime(int(t)).tm_year for t in s.ts[e]]), str),
           "Dirección": _groups(T, T[:, 2].astype(int), lambda k: "Compra" if k == 1 else "Venta"),
           "Volatilidad previa": _groups(T, vol[sigbar], lambda k: {-1: "Sin historia", 0: "Baja", 1: "Media", 2: "Alta"}[k]),
           "Tendencia previa": _groups(T, trend[sigbar], lambda k: {-1: "Sin historia", 0: "Bajo la media", 1: "Sobre la media"}[k]),
           "Día de entrada": _groups(T, (s.ts[e] // 86400 + 3) % 7, lambda k: ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"][k]),
           "Motivo de salida": _groups(T, T[:, 6].astype(int), lambda k: REASONS[k])}
    if s.tf not in ("1d", "1w", "4h"):
        ses = []
        for n, name in SESSION_NAMES.items():
            m = session_mask(s.ts[e], [n])
            if m.any():
                ses += _groups(T[m], np.zeros(m.sum(), int), lambda k, name=name: name)
        out["Sesión"] = ses
    return out


def trades_out(s: Series, T: np.ndarray) -> list[dict]:
    return [{"entry_ts": int(s.ts[int(r[0])]), "exit_ts": int(s.ts[int(r[1])]), "side": "long" if r[2] > 0 else "short", "size": r[3],
             "entry": r[4], "exit": r[5], "reason": REASONS[int(r[6])], "gross": r[7], "net": r[8], "risk": r[9], "r": r[10],
             "costs": r[11], "swap": r[12], "bars": int(r[1] - r[0])} for r in T.tolist()]


def _shift(sig: dict, k: int) -> dict:
    return {**sig, **{x: np.roll(sig[x], k) for x in ("long", "short", "exit_long", "exit_short")}}


def timing_test(spec, s, capital, costs, sig, q2u, actual_r: float, n: int = 300, seed: int = 0) -> dict | None:
    """¿El momento de entrada aporta algo? Desplaza las señales al azar (conserva su número y su agrupación)
    y mide cuántas versiones aleatorias igualan o superan la expectativa real."""
    m = len(s)
    if m < 200:
        return None
    rng, null = np.random.default_rng(seed), []
    for k in rng.integers(50, m - 50, n):
        T = execute(spec, s, capital, costs, _shift(sig, int(k)), q2u=q2u)[1]
        if len(T) >= 5:
            null.append(T[:, 10].mean())
    if len(null) < 50:
        return None
    null = np.array(null)
    return {"p_value": float((1 + (null >= actual_r).sum()) / (1 + len(null))), "null_mean": float(null.mean()),
            "null_q95": float(np.quantile(null, .95)), "sims": len(null)}


def _thin(ts, *arrs, n=1500):
    idx = np.unique(np.linspace(0, len(ts) - 1, min(n, len(ts))).astype(int))
    return [ts[idx].tolist()] + [np.asarray(a)[idx].tolist() for a in arrs]


def verdict(m: dict, timing: dict | None, issues: list[str]) -> dict:
    ci = m["expectancy_r_ci"]
    if m["trades"] < 30:
        return {"level": "insuficiente", "text": f"Solo {m['trades']} operaciones: no alcanza para distinguir habilidad de suerte."}
    if m["return_net"] <= 0 or (ci and ci[1] <= 0):
        return {"level": "negativo", "text": "Después de costos la estrategia no gana dinero en este periodo."}
    if ci and ci[0] <= 0:
        return {"level": "insuficiente", "text": f"Gana en la muestra, pero el intervalo de la expectativa ({ci[0]:+.2f}R a {ci[1]:+.2f}R) incluye el cero."}
    if timing and timing["p_value"] > 0.05:
        return {"level": "insuficiente", "text": f"Entrar en momentos al azar rinde parecido (p = {timing['p_value']:.2f}): la ganancia puede venir de la tendencia del activo, no de la regla."}
    return {"level": "prometedor", "text": "Supera los costos, el intervalo excluye el cero y el momento de entrada aporta. Falta confirmarlo fuera de muestra y en Paper Trading."}


def run(spec: Spec, s: Series, capital: float = 5000, costs: dict | None = None, seed: int = 0, event_ts=None, timing: bool = True) -> dict:
    bad = [i for i in review(spec) if i["level"] == "bloquea"]
    if bad:
        raise ValueError("La estrategia necesita aclaraciones antes de probarla: " + " ".join(i["text"] for i in bad))
    inst = instruments.get(s.symbol)
    costs = {**default_costs(inst), **{k: v for k, v in (costs or {}).items() if v is not None}}
    q2u = quote_usd_series(inst, s)
    sig = build_signals(spec, s, event_ts)
    eq, T, skipped, amb = execute(spec, s, capital, costs, sig, q2u=q2u)
    m = metrics.summary(s.ts, eq, T[:, 8], T[:, 7], T[:, 10], capital, spec.risk_pct, seed)
    tt = timing_test(spec, s, capital, costs, sig, q2u, m["expectancy_r"], seed=seed) if timing and len(T) >= 10 else None
    warn = []
    if s.quality != "ohlc":
        warn.append("Los datos tienen un solo precio por día. El stop y el objetivo solo se comprueban en ese precio: los toques durante el día no se ven y las pérdidas pueden superar 1R.")
    if inst.cls == "reference":
        warn.append(f"{inst.note}. El resultado sirve para investigar, no representa una operación ejecutable.")
    if inst.cls == "future" and s.source == "csv":
        warn.append("El archivo importado debe ser un contrato continuo ajustado: el motor no detecta por sí mismo los saltos de vencimiento.")
    if skipped:
        warn.append(f"{skipped} señales no se operaron: el tamaño mínimo arriesgaba más que el {spec.risk_pct:g}% del capital.")
    if amb:
        warn.append(f"{amb} operaciones tocaron stop y objetivo en la misma vela; se contaron como stop.")
    if inst.cls == "forex":
        warn.append("El costo de financiación es un supuesto fijo y editable, no el swap histórico del bróker.")
    bh = capital * s.c / s.c[0]
    ts, e, d, b = _thin(s.ts, eq, metrics.drawdown(eq), bh)
    return {"engine": ENGINE_VERSION, "spec": spec.model_dump(), "data": s.meta(), "costs": costs, "seed": seed, "metrics": m, "timing_test": tt,
            "verdict": verdict(m, tt, warn), "warnings": warn, "skipped": int(skipped), "ambiguous": int(amb),
            "curve": {"ts": ts, "equity": e, "drawdown": d, "buy_hold": b}, "breakdown": breakdown(s, T), "trades": trades_out(s, T)}


# --- Validación ------------------------------------------------------------------------------------
def with_params(spec: Spec, changes: dict[str, float]) -> Spec:
    """Claves: 'ema20.n' (indicador), 'stop.value', 'target.value', 'max_bars'."""
    d = spec.model_dump()
    for k, v in changes.items():
        head, _, tail = k.partition(".")
        if head in ("stop", "target") and tail == "value":
            d[head]["value"] = v
        elif head == "max_bars" and not tail:
            d["max_bars"] = int(v)
        else:
            i = next((x for x in d["indicators"] if x["id"] == head), None)
            if i is None or tail not in ind.REGISTRY[i["type"]][1]:
                raise ValueError(f"Parámetro desconocido: {k}")
            i["params"][tail] = v
    return Spec.model_validate(d)


def grid(params: dict[str, list[float]], limit: int = 200) -> list[dict]:
    combos = [dict(zip(params, v)) for v in itertools.product(*params.values())]
    if not params or not combos:
        raise ValueError("Indique al menos un parámetro y sus valores.")
    if len(combos) > limit:
        raise ValueError(f"Son {len(combos)} combinaciones; el máximo es {limit}.")
    return combos


def _sr(ts, eq):
    r, py = metrics.periodic_returns(ts, eq)
    return float(r.mean() / r.std(ddof=1) * np.sqrt(py)) if len(r) > 5 and r.std(ddof=1) > 0 else 0.0


def sensitivity(spec: Spec, s: Series, params: dict[str, list[float]], capital=5000, costs=None, progress=lambda x: None) -> dict:
    inst = instruments.get(s.symbol)
    costs = {**default_costs(inst), **(costs or {})}
    q2u, combos, out = quote_usd_series(inst, s), grid(params), []
    srs = []
    for j, ch in enumerate(combos):
        eq, T, *_ = execute(with_params(spec, ch), s, capital, costs, q2u=q2u)
        srs.append(_sr(s.ts, eq))
        out.append({"params": ch, "sharpe": srs[-1], "return_net": float(eq[-1] / capital - 1), "trades": len(T),
                    "expectancy_r": float(T[:, 10].mean()) if len(T) else None, "max_drawdown": float(metrics.drawdown(eq).min())})
        progress((j + 1) / len(combos))
    srs = np.array(srs)
    best = int(srs.argmax())
    _, py = metrics.periodic_returns(s.ts, s.c)
    sr0 = metrics.expected_max_sharpe(srs.std(ddof=1), len(srs)) if len(srs) > 1 else 0.0
    eq, *_ = execute(with_params(spec, combos[best]), s, capital, costs, q2u=q2u)
    r, _ = metrics.periodic_returns(s.ts, eq)
    dsr = metrics.psr(r, sr0 / np.sqrt(py))
    pos = float((srs > 0).mean())
    return {"data": s.meta(), "rows": out, "best": out[best], "trials": len(combos), "share_positive": pos, "median_sharpe": float(np.median(srs)),
            "expected_max_sharpe_by_luck": sr0, "deflated_sharpe": dsr,
            "verdict": ("Estable: la mayoría de las combinaciones gana y la mejor supera lo que explicaría el azar." if pos > 0.7 and dsr > 0.95 else
                        "Frágil: el resultado depende de acertar los parámetros o no supera al azar tras contar las pruebas.")}


def walk_forward(spec: Spec, s: Series, params: dict[str, list[float]], folds: int = 6, train_ratio: float = 3.0, capital=5000, costs=None,
                 progress=lambda x: None) -> dict:
    """Optimiza en cada ventana de entrenamiento y mide en la siguiente, que no se ha tocado."""
    inst = instruments.get(s.symbol)
    costs = {**default_costs(inst), **(costs or {})}
    combos, n = grid(params), len(s)
    test = int(n / (folds + train_ratio))
    train = int(test * train_ratio)
    if test < 60:
        raise ValueError(f"No hay datos suficientes: cada ventana de prueba tendría {test} velas (mínimo 60).")
    q2u = quote_usd_series(inst, s)
    # Las señales son causales, así que se calculan una vez sobre toda la serie y luego se recortan.
    specs = [with_params(spec, c) for c in combos]
    sigs = [build_signals(x, s) for x in specs]
    cap, eqs, tss, R, rows = capital, [], [], [], []

    def window(j, a, b, k0):
        cut = {x: v[a:b] for x, v in sigs[j].items()}
        return execute(specs[j], s.slice(a, b), k0, costs, cut, q2u=q2u[a:b])
    for f in range(folds):
        a = f * test
        b, c = a + train, min(a + train + test, n)
        scores = [_sr(s.ts[a:b], window(j, a, b, capital)[0]) for j in range(len(combos))]
        j = int(np.argmax(scores))
        eq, T, *_ = window(j, b, c, cap)
        rows.append({"train_from": int(s.ts[a]), "test_from": int(s.ts[b]), "test_to": int(s.ts[c - 1]), "params": combos[j], "sharpe_train": scores[j],
                     "sharpe_test": _sr(s.ts[b:c], eq), "return_test": float(eq[-1] / cap - 1), "trades": len(T)})
        cap = float(eq[-1])
        eqs.append(eq)
        tss.append(s.ts[b:c])
        R.append(T)
        progress((f + 1) / folds)
    eq, ts, T = np.concatenate(eqs), np.concatenate(tss), np.concatenate(R)
    m = metrics.summary(ts, eq, T[:, 8], T[:, 7], T[:, 10], capital, spec.risk_pct)
    is_, oos = float(np.mean([r["sharpe_train"] for r in rows])), m["sharpe"] or 0.0
    t, e = _thin(ts, eq)
    ok = m["return_net"] > 0 and (m["expectancy_r_ci"] or [-1])[0] > 0
    return {"data": s.meta(), "folds": rows, "metrics": m, "sharpe_in_sample": is_, "sharpe_out_of_sample": oos, "efficiency": oos / is_ if is_ > 0 else None,
            "trials": len(combos), "curve": {"ts": t, "equity": e}, "costs": costs,
            "verdict": "La ventaja se mantiene fuera de muestra." if ok else "No hay evidencia de ventaja fuera de muestra: no conviene operar esta configuración."}


CRISES = [("Crisis financiera global", "2008-09-01", "2009-03-31"), ("Crisis de deuda del euro", "2011-07-01", "2012-07-31"), ("Franco suizo sin suelo", "2015-01-10", "2015-02-28"),
          ("Referéndum del Brexit", "2016-06-15", "2016-10-31"), ("COVID-19", "2020-02-15", "2020-05-31"), ("Alzas de la Fed", "2022-03-01", "2022-11-30")]


def stress(spec: Spec, s: Series, capital=5000, costs=None, seed=0) -> dict:
    inst = instruments.get(s.symbol)
    base = {**default_costs(inst), **(costs or {})}
    q2u, sig = quote_usd_series(inst, s), build_signals(spec, s)

    def line(name, cst, sg=sig, x=s, q=q2u):
        eq, T, *_ = execute(spec, x, capital, cst, sg, q2u=q)
        return {"name": name, "return_net": float(eq[-1] / capital - 1), "max_drawdown": float(metrics.drawdown(eq).min()), "trades": len(T),
                "expectancy_r": float(T[:, 10].mean()) if len(T) else None}
    out = [line("Costos base", base)]
    for k in (2, 3, 5):
        out.append(line(f"Spread y deslizamiento ×{k}", {**base, "spread_ticks": base["spread_ticks"] * k, "slippage_ticks": base["slippage_ticks"] * k}))
    delay = {**sig, **{x: np.r_[False, sig[x][:-1]] for x in ("long", "short", "exit_long", "exit_short")},
             **{x: np.r_[np.nan, sig[x][:-1]] for x in ("stop_long", "stop_short", "target_long", "target_short")}}
    out.append(line("Entrada una vela más tarde", base, delay))
    rng = np.random.default_rng(seed)
    keep = rng.random(len(s)) > 0.2
    out.append(line("Se pierde el 20% de las señales", base, {**sig, "long": sig["long"] & keep, "short": sig["short"] & keep}))
    for name, a, b in CRISES:
        i, j = (int(np.searchsorted(s.ts, np.datetime64(d).astype("datetime64[s]").astype(int))) for d in (a, b))
        if j - i >= 60 or (j - i >= 25 and s.tf == "1d"):
            i = max(0, j - 60) if j - i < 60 else i
            out.append(line(f"{name} ({a[:7]} a {b[:7]})", base, {x: v[i:j] for x, v in sig.items()}, s.slice(i, j), q2u[i:j]))
    return {"data": s.meta(), "rows": out, "costs": base}
