"""Estrategias versionadas, escaneo de señales y comparación."""
from __future__ import annotations

import time

import numpy as np
import sqlalchemy as sa
from pydantic import ValidationError

from . import db, instruments, paper
from .data import store
from .quant import backtest as bt, indicators as ind
from .strategy import spec as sp

S, V = db.strategies, db.strategy_versions


def human_errors(e: ValidationError) -> str:
    return "; ".join(f"{'.'.join(str(x) for x in x['loc'])}: {x['msg'].removeprefix('Value error, ')}" for x in e.errors()[:6])


def parse(d: dict) -> sp.Spec:
    try:
        return sp.Spec.model_validate(d)
    except ValidationError as e:
        raise ValueError(human_errors(e)) from e


def create(d: dict, user: str | None = None, note: str = "Primera versión") -> dict:
    s, sid = parse(d), db.new_id()
    with db.tx() as cx:
        cx.execute(S.insert().values(id=sid, name=s.name, created_at=time.time(), active_version=1, archived=False))
        cx.execute(V.insert().values(strategy_id=sid, version=1, spec=s.model_dump(), note=note, created_at=time.time(), created_by=user))
    return get(sid)


def revise(sid: str, d: dict, note: str, user: str | None = None) -> dict:
    s = parse(d)
    with db.tx() as cx:
        n = cx.execute(sa.select(sa.func.max(V.c.version)).where(V.c.strategy_id == sid)).scalar()
        if n is None:
            raise ValueError("La estrategia no existe.")
        cx.execute(V.insert().values(strategy_id=sid, version=n + 1, spec=s.model_dump(), note=note[:2000], created_at=time.time(), created_by=user))
        cx.execute(S.update().where(S.c.id == sid).values(active_version=n + 1, name=s.name))
    return get(sid)


def activate(sid: str, version: int) -> dict:
    v = db.one(sa.select(V).where(V.c.strategy_id == sid, V.c.version == version))
    if not v:
        raise ValueError("Esa versión no existe.")
    db.run(S.update().where(S.c.id == sid).values(active_version=version, name=v["spec"]["name"]))
    return get(sid)


def get(sid: str) -> dict:
    s = db.one(sa.select(S).where(S.c.id == sid))
    if not s:
        raise ValueError("La estrategia no existe.")
    vs = db.rows(sa.select(V).where(V.c.strategy_id == sid).order_by(V.c.version.desc()))
    cur = next(v for v in vs if v["version"] == s["active_version"])
    m = sp.Spec.model_validate(cur["spec"])
    return {**s, "spec": cur["spec"], "versions": vs, "issues": sp.review(m), "description": sp.describe(m)}


def listing() -> list[dict]:
    return [get(r["id"]) for r in db.rows(sa.select(S.c.id).where(S.c.archived.is_(False)).order_by(S.c.created_at.desc()))]


def find(ref: str) -> dict:
    """Busca por id o por nombre (exacto primero, luego parcial)."""
    al = listing()
    r = ref.strip().lower()
    m = [s for s in al if s["id"] == ref or s["name"].lower() == r] or [s for s in al if r in s["name"].lower()]
    if len(m) != 1:
        raise ValueError(("Hay varias estrategias que coinciden: " if m else "No hay ninguna estrategia que coincida. Existen: ") + (", ".join(s["name"] for s in (m or al)) or "ninguna"))
    return m[0]


def event_times() -> np.ndarray:
    return np.array([e["ts"] for e in db.rows(sa.select(db.events.c.ts).where(db.events.c.importance == "alta"))])


def last_backtest(sid: str, symbol: str) -> dict | None:
    for r in db.rows(sa.select(db.runs).where(db.runs.c.kind == "run_backtest").order_by(db.runs.c.created_at.desc()).limit(60)):
        if r["params"].get("strategy_id") == sid and r["result"]["data"]["symbol"] == symbol:
            return r
    return None


def scan(sid: str | None = None) -> list[dict]:
    """Evalúa la última vela cerrada. Distingue oportunidad potencial, condición pendiente e invalidada."""
    out, eq = [], paper.account()["equity"]
    for st in ([get(sid)] if sid else listing()):
        m = sp.Spec.model_validate(st["spec"])
        if any(i["level"] == "bloquea" for i in st["issues"]):
            out.append({"strategy": st["name"], "strategy_id": st["id"], "state": "sin evaluar", "detail": "Tiene reglas ambiguas pendientes de aclarar."})
            continue
        for sym in m.symbols:
            base = {"strategy": st["name"], "strategy_id": st["id"], "version": st["active_version"], "symbol": sym, "timeframe": m.timeframe, "generated_at": time.time()}
            try:
                s = store.load(sym, m.timeframe, limit=1200)
                if len(s) < 60:
                    raise ValueError("hay menos de 60 velas")
                sig, ctx = sp.build_signals(m, s, event_times()), sp.Context(m, s)
            except ValueError as e:
                out.append({**base, "state": "sin datos", "detail": str(e)})
                continue
            i, a, meta = instruments.get(sym), ind.atr(s.h, s.l, s.c, 14)[-1], s.meta()
            conds = []
            for side in ("long", "short"):
                r = getattr(m, f"entry_{side}")
                for c in r.all + r.any:
                    conds.append({"side": side, "text": f"{c.left} {c.op} {c.right}", "met": bool(ctx.cond(c)[-1])})
            side = "long" if sig["long"][-1] else "short" if sig["short"][-1] else None
            row = {**base, "price": float(s.c[-1]), "price_ts": int(s.ts[-1]), "source": s.source, "quality": meta["quality"], "freshness": meta["freshness"], "conditions": conds}
            if side is None:
                raw = {k: ctx.rule(getattr(m, f"entry_{k}"))[-1] for k in ("long", "short")}
                blocked = any(raw.values())
                out.append({**row, "state": "invalidada" if blocked else "pendiente", "detail": "Se cumple la entrada, pero la bloquea un filtro (sesión, día, volatilidad o evento)." if blocked else "Aún no se cumplen todas las condiciones de entrada."})
                continue
            d = 1 if side == "long" else -1
            px, dist, tg = float(s.c[-1]), float(sig[f"stop_{side}"][-1]), float(sig[f"target_{side}"][-1])
            stop, target = px - d * dist, px + d * tg if tg > 0 else None
            pos = instruments.position_size(i, eq, m.risk_pct, px, stop, paper._rate(i), max_leverage=m.max_leverage)
            bk = last_backtest(st["id"], sym)
            mt = bk["result"]["metrics"] if bk else None
            ev = {"available": bool(mt and mt["trades"] >= 30), "note": None if mt and mt["trades"] >= 30 else ("Ejecute un backtest para estimar probabilidad y expectativa." if not mt else f"El backtest solo tiene {mt['trades']} operaciones; no se estima probabilidad.")}
            if ev["available"]:
                tp = [t for t in bk["result"]["trades"] if t["reason"] in ("Take Profit", "Stop Loss")]
                from .quant.metrics import wilson
                k = sum(t["reason"] == "Take Profit" for t in tp)
                ev |= {"run_id": bk["id"], "trades": mt["trades"], "expectancy_r": mt["expectancy_r"], "expectancy_r_ci": mt["expectancy_r_ci"], "p_tp_before_sl": k / len(tp) if tp and tg > 0 else None, "p_tp_ci": wilson(k, len(tp)) if tp and tg > 0 else None, "verdict": bk["result"]["verdict"]}
            stale = meta["freshness"] != "reciente"
            out.append({**row, "state": "invalidada" if stale else "potencial", "side": side, "entry_zone": [px - .25 * a, px + .25 * a], "alternative_entry": px - d * .5 * a, "stop": stop, "target": target, "alternative_target": px + d * dist * 2, "rr": tg / dist if tg > 0 else None,
                        "size": pos, "evidence": ev, "invalidation": m.invalidation or f"Precio más allá de {stop:.{i.digits}f} antes de entrar.", "expires_at": float(s.ts[-1] + 2 * store.TF_SECONDS[m.timeframe]),
                        "detail": "La regla se cumplió, pero los datos son antiguos: no describe el mercado actual." if stale else "La regla de entrada se cumplió en la última vela cerrada."})
    return out


def compare(ids: list[str], symbol: str | None = None, capital: float = 5000, progress=lambda x: None) -> dict:
    rows, data = [], None
    for k, sid in enumerate(ids):
        st = get(sid)
        m = sp.Spec.model_validate(st["spec"])
        try:
            s = store.load(symbol or m.symbols[0], m.timeframe)
            r = bt.run(m, s, capital, event_ts=event_times())
            data = r["data"]
            rows.append({"id": sid, "name": st["name"], "symbol": s.symbol, "metrics": r["metrics"], "verdict": r["verdict"], "curve": r["curve"]})
        except ValueError as e:
            rows.append({"id": sid, "name": st["name"], "error": str(e)})
        progress((k + 1) / len(ids))
    ok = [r for r in rows if r.get("metrics") and r["verdict"]["level"] == "prometedor"]
    return {"rows": rows, "data": data, "text": (max(ok, key=lambda r: r["metrics"]["expectancy_r"])["name"] + " es la que tiene mejor evidencia.") if ok else "Ninguna estrategia muestra hoy evidencia suficiente de ventaja.", "note": f"Comparar {len(ids)} estrategias y quedarse con la mejor también sobreajusta."}


TEMPLATES = [
    {"name": "Cruce de medias con stop ATR", "why": "Seguimiento de tendencia clásico. Sirve como referencia para comparar ideas propias.",
     "spec": {"name": "Cruce de medias 20/50", "market": "forex", "symbols": ["EURUSD"], "timeframe": "1d", "indicators": [{"id": "rapida", "type": "ema", "params": {"n": 20}}, {"id": "lenta", "type": "ema", "params": {"n": 50}}],
              "entry_long": {"all": [{"left": "rapida", "op": "crosses_above", "right": "lenta"}]}, "entry_short": {"all": [{"left": "rapida", "op": "crosses_below", "right": "lenta"}]},
              "stop": {"type": "atr", "value": 3}, "target": {"type": "rr", "value": 4}, "risk_pct": 1, "invalidation": "Las medias vuelven a cruzarse antes de entrar."}},
    {"name": "Ruptura de canal de 55 días", "why": "Regla tipo Donchian con salida por el canal contrario de 20 barras.",
     "spec": {"name": "Ruptura Donchian 55/20", "market": "forex", "symbols": ["EURUSD"], "timeframe": "1d", "indicators": [{"id": "canal", "type": "donchian", "params": {"n": 55}}, {"id": "salida", "type": "donchian", "params": {"n": 20}}],
              "entry_long": {"all": [{"left": "close", "op": ">", "right": "canal.upper[1]"}]}, "entry_short": {"all": [{"left": "close", "op": "<", "right": "canal.lower[1]"}]},
              "exit_long": {"all": [{"left": "close", "op": "<", "right": "salida.lower[1]"}]}, "exit_short": {"all": [{"left": "close", "op": ">", "right": "salida.upper[1]"}]},
              "stop": {"type": "atr", "value": 4}, "target": {"type": "none", "value": 1}, "risk_pct": 1, "invalidation": "El precio vuelve dentro del canal."}},
    {"name": "Reversión por desviación extrema", "why": "Compra debilidad y vende fortaleza extremas, solo con volatilidad contenida.",
     "spec": {"name": "Reversión z-score", "market": "forex", "symbols": ["EURGBP"], "timeframe": "1d", "indicators": [{"id": "z", "type": "zscore", "params": {"n": 20}}],
              "entry_long": {"all": [{"left": "z", "op": "<", "right": -2}]}, "entry_short": {"all": [{"left": "z", "op": ">", "right": 2}]}, "exit_long": {"all": [{"left": "z", "op": ">", "right": 0}]}, "exit_short": {"all": [{"left": "z", "op": "<", "right": 0}]},
              "stop": {"type": "atr", "value": 4}, "target": {"type": "none", "value": 1}, "max_bars": 20, "filters": {"max_vol": 15}, "risk_pct": 1, "invalidation": "La volatilidad anualizada supera el 15%."}},
]
