"""Paper Trading: órdenes simuladas contra precios reales que llegan DESPUÉS de colocar la orden."""
from __future__ import annotations

import threading
import time

import numpy as np
import sqlalchemy as sa

from . import db, instruments
from .data import store
from .quant import indicators as ind
from .quant.backtest import default_costs

O, T = db.orders, db.trades
DEFAULTS = {"capital": 5000.0, "risk_pct": 1.0, "rr": 4.0, "max_daily_loss_pct": 3.0, "max_weekly_loss_pct": 6.0, "max_monthly_loss_pct": 10.0, "max_open_risk_pct": 3.0,
            "max_drawdown_pct": 15.0, "max_leverage": 20.0, "max_positions": 5, "max_per_symbol": 1, "max_correlated_risk_pct": 2.0, "correlation_threshold": 0.7,
            "event_blackout_hours": 0.0, "kill_switch": False, "margins": {}}
BOUNDS = {"capital": (1, 1e9), "risk_pct": (.01, 100), "rr": (.1, 100), "max_daily_loss_pct": (.1, 100), "max_weekly_loss_pct": (.1, 100), "max_monthly_loss_pct": (.1, 100), "max_open_risk_pct": (.1, 100),
          "max_drawdown_pct": (1, 100), "max_leverage": (.1, 500), "max_positions": (1, 100), "max_per_symbol": (1, 20), "max_correlated_risk_pct": (.1, 100), "correlation_threshold": (0, 1), "event_blackout_hours": (0, 72)}
_lock = threading.RLock()


def rules() -> dict:
    return {**DEFAULTS, **(db.get_setting("risk") or {})}


def set_rules(ch: dict) -> dict:
    r = rules()
    for k, v in ch.items():
        if k in BOUNDS:
            v = float(v)
            if not BOUNDS[k][0] <= v <= BOUNDS[k][1]:
                raise ValueError(f"{k} debe estar entre {BOUNDS[k][0]:g} y {BOUNDS[k][1]:g}.")
            r[k] = int(v) if k in ("max_positions", "max_per_symbol") else v
        elif k == "kill_switch":
            r[k] = bool(v)
        elif k == "margins":
            r[k] = {instruments.get(s).symbol: float(m) for s, m in v.items() if float(m) > 0}
        else:
            raise ValueError(f"Regla desconocida: {k}")
    db.set_setting("risk", r)
    return r


FIX_UTC = 47_700  # las fijaciones diarias se conocen hacia las 14:15 CET (13:15 UTC), no a medianoche


def _rate(inst) -> float:
    if inst.quote == "USD":
        return 1.0
    rates = store.rates_now()
    if inst.base == "USD" and inst.symbol not in rates:
        raise ValueError(f"Falta el precio diario de {inst.symbol} para valorar en dólares.")
    return instruments.quote_to_usd(inst, rates.get(inst.symbol, 0.0), rates)


def account() -> dict:
    r, now = rules(), time.time()
    tr = db.rows(sa.select(T).order_by(T.c.exit_ts, T.c.entry_ts))
    closed, op = [t for t in tr if t["status"] == "cerrada"], [t for t in tr if t["status"] == "abierta"]
    cash = r["capital"] + sum(t["pnl"] for t in closed)
    unreal = 0.0
    for t in op:
        i = instruments.get(t["symbol"])
        try:
            px = float(store.load(t["symbol"], t["tf"], t["source"], limit=1).c[-1])
        except (store.NoData, IndexError):
            continue
        d = 1 if t["side"] == "long" else -1
        t["last_price"], t["unrealized"] = px, (px - t["entry"]) * d * t["qty"] * i.unit * _rate(i)
        t["notional"] = px * t["qty"] * i.unit * _rate(i)
        unreal += t["unrealized"]
    eq = np.r_[r["capital"], r["capital"] + np.cumsum([t["pnl"] for t in closed])] if closed else np.array([r["capital"]])
    peak = max(eq.max(), cash + unreal)
    g = time.gmtime(now)
    day = now - now % 86400
    since = {"day": day, "week": day - g.tm_wday * 86400, "month": day - (g.tm_mday - 1) * 86400}
    loss = {k: sum(t["pnl"] for t in closed if t["exit_ts"] >= v) for k, v in since.items()}
    e = cash + unreal
    return {"rules": r, "cash": cash, "equity": e, "unrealized": unreal, "open_risk": sum(t["risk_usd"] for t in op), "drawdown": e / peak - 1, "pnl": loss, "positions": op,
            "leverage": sum(t.get("notional", 0) for t in op) / e if e > 0 else None, "closed": len(closed),
            "curve": {"ts": [closed[0]["entry_ts"]] + [t["exit_ts"] for t in closed] if closed else [], "equity": eq if closed else []}}


def check(symbol: str, side: str, risk_usd: float, notional: float, acc: dict | None = None) -> list[dict]:
    """Cada control se devuelve con su resultado, no solo los que fallan."""
    a = acc or account()
    r, e, out = a["rules"], a["equity"], []

    def add(name, ok, detail):
        out.append({"name": name, "ok": bool(ok), "detail": detail})
    add("Interruptor de emergencia", not r["kill_switch"], "Activado: no se aceptan órdenes" if r["kill_switch"] else "Desactivado")
    pc = lambda x: 100 * x / e if e > 0 else 1e9  # noqa: E731
    add("Riesgo por operación", pc(risk_usd) <= r["risk_pct"] * 1.0001, f"{pc(risk_usd):.2f}% de {r['risk_pct']:g}%")
    add("Riesgo abierto total", pc(a["open_risk"] + risk_usd) <= r["max_open_risk_pct"] * 1.0001, f"{pc(a['open_risk'] + risk_usd):.2f}% de {r['max_open_risk_pct']:g}%")
    for k, nm in (("day", "diaria"), ("week", "semanal"), ("month", "mensual")):
        lim = r[{"day": "max_daily_loss_pct", "week": "max_weekly_loss_pct", "month": "max_monthly_loss_pct"}[k]]
        ls = max(-a["pnl"][k], 0)
        add(f"Pérdida {nm}", pc(ls) < lim, f"{pc(ls):.2f}% de {lim:g}%")
    add("Drawdown", -100 * a["drawdown"] < r["max_drawdown_pct"], f"{-100 * a['drawdown']:.2f}% de {r['max_drawdown_pct']:g}%")
    lev = (sum(p.get("notional", 0) for p in a["positions"]) + notional) / e if e > 0 else 1e9
    add("Apalancamiento", lev <= r["max_leverage"] * 1.0001, f"{lev:.1f}× de {r['max_leverage']:g}×")
    add("Posiciones abiertas", len(a["positions"]) < r["max_positions"], f"{len(a['positions'])} de {r['max_positions']}")
    same = sum(p["symbol"] == symbol for p in a["positions"])
    add("Posiciones en el mismo activo", same < r["max_per_symbol"], f"{same} de {r['max_per_symbol']}")
    m = r["margins"].get(symbol)
    if m and instruments.get(symbol).cls == "future":
        q = notional / (store.load(symbol, limit=1).c[-1] * instruments.get(symbol).unit) if notional else 0
        add("Margen", q * m <= a["cash"], f"${q * m:,.0f} de ${a['cash']:,.0f}")
    if a["positions"]:
        cr = risk_usd
        for p in a["positions"]:
            c = correlation(symbol, p["symbol"])
            if c is not None and c * (1 if side == p["side"] else -1) >= r["correlation_threshold"]:
                cr += p["risk_usd"]
        add("Riesgo correlacionado", pc(cr) <= r["max_correlated_risk_pct"] * 1.0001, f"{pc(cr):.2f}% de {r['max_correlated_risk_pct']:g}%")
    if r["event_blackout_hours"]:
        w = r["event_blackout_hours"] * 3600
        ev = db.one(sa.select(db.events.c.name).where(db.events.c.importance == "alta", db.events.c.ts.between(time.time() - w - 86400, time.time() + w)))
        add("Noticias económicas", ev is None, ev["name"] if ev else "Sin eventos de importancia alta en el calendario guardado")
    return out


def correlation(a: str, b: str, n: int = 250) -> float | None:
    if a == b:
        return 1.0
    try:
        x, y = store.load(a, "1d", limit=n + 50), store.load(b, "1d", limit=n + 50)
    except store.NoData:
        return None
    c = np.intersect1d(x.ts, y.ts)
    if len(c) < 60:
        return None
    return float(np.corrcoef(np.diff(np.log(x.c[np.searchsorted(x.ts, c)])), np.diff(np.log(y.c[np.searchsorted(y.ts, c)])))[0, 1])


def preview(symbol: str, side: str, type_: str, stop: float, target: float | None = None, price: float | None = None, qty: float | None = None, tf: str = "1d", source: str | None = None) -> dict:
    i = instruments.get(symbol)
    if i.cls == "reference":
        raise ValueError(f"{i.symbol} no se puede operar: {i.note.lower()}.")
    if side not in ("long", "short") or type_ not in ("market", "limit", "stop"):
        raise ValueError("Lado o tipo de orden no válido.")
    s = store.load(i.symbol, tf, source, limit=60)
    last = float(s.c[-1])
    entry = last if type_ == "market" else price
    if not entry or entry <= 0:
        raise ValueError("Indique el precio de la orden.")
    d = 1 if side == "long" else -1
    if (entry - stop) * d <= 0:
        raise ValueError("El Stop Loss debe quedar " + ("por debajo" if d > 0 else "por encima") + " de la entrada.")
    if target is not None and (target - entry) * d <= 0:
        raise ValueError("El Take Profit debe quedar " + ("por encima" if d > 0 else "por debajo") + " de la entrada.")
    if type_ == "limit" and (last - entry) * d < 0:
        raise ValueError("Una orden limitada de " + ("compra debe ir por debajo" if d > 0 else "venta debe ir por encima") + " del último precio.")
    if type_ == "stop" and (entry - last) * d < 0:
        raise ValueError("Una orden Stop de " + ("compra debe ir por encima" if d > 0 else "venta debe ir por debajo") + " del último precio.")
    a = account()
    c = default_costs(i)
    q2u = _rate(i)
    sz = instruments.position_size(i, a["equity"], a["rules"]["risk_pct"], entry, stop, q2u, c["commission"], c["spread_ticks"] + 2 * c["slippage_ticks"], a["rules"]["max_leverage"])
    q = qty if qty is not None else sz["size"]
    if q <= 0:
        raise ValueError(sz["message"] or "El tamaño debe ser positivo.")
    if abs(round(q / i.step) * i.step - q) > 1e-9:
        raise ValueError(f"El tamaño debe ser múltiplo de {i.step:g}.")
    cost = (c["spread_ticks"] + 2 * c["slippage_ticks"]) * i.tick_value * q2u * q + 2 * c["commission"] * q
    risk, noc = abs(entry - stop) * i.unit * q2u * q + cost, entry * i.unit * q2u * q
    gain = abs(target - entry) * i.unit * q2u * q - cost if target is not None else None
    ch = check(i.symbol, side, risk, noc, a)
    return {"symbol": i.symbol, "side": side, "type": type_, "tf": tf, "source": s.source, "entry": entry, "stop": stop, "target": target, "qty": q, "unit_label": sz["unit_label"], "suggested": sz, "risk_usd": risk,
            "gain_usd": gain, "rr_net": gain / risk if gain is not None else None, "breakeven": risk / (risk + gain) if gain and gain > 0 else None, "costs_usd": cost, "notional_usd": noc,
            "last": {"price": last, "ts": int(s.ts[-1]), "source": s.source}, "checks": ch, "allowed": all(x["ok"] for x in ch),
            "fill_note": "Se ejecutará con el siguiente precio que llegue de " + s.source + (" (una fijación diaria)." if s.quality != "ohlc" else ".")}


def place(strategy_id: str | None = None, note: str = "", **kw) -> dict:
    with _lock:
        p = preview(**kw)
        if not p["allowed"]:
            raise ValueError("Orden rechazada: " + "; ".join(f"{c['name']} ({c['detail']})" for c in p["checks"] if not c["ok"]))
        oid = db.new_id()
        db.run(O.insert().values(id=oid, created_at=time.time(), symbol=p["symbol"], tf=p["tf"], source=p["source"], side=p["side"], type=p["type"], qty=p["qty"], price=p["entry"], stop=p["stop"], target=p["target"],
                                 status="pendiente", strategy_id=strategy_id, last_bar_ts=p["last"]["ts"], note=note[:2000]))
        return {"id": oid, **p}


def cancel(oid: str) -> bool:
    return bool(db.run(O.update().where(O.c.id == oid, O.c.status == "pendiente").values(status="cancelada", reason="Cancelada por el usuario")))


def request_close(tid: str) -> bool:
    """El cierre manual se ejecuta con el siguiente precio, igual que una orden de mercado."""
    t = db.one(sa.select(T).where(T.c.id == tid, T.c.status == "abierta"))
    if not t:
        return False
    db.run(T.update().where(T.c.id == tid).values(context={**(t["context"] or {}), "close_requested": True}))
    return True


def _context(s: store.Series, i: int) -> dict:
    x = s.slice(max(0, i - 260), i)  # solo barras anteriores a la ejecución
    if len(x) < 60:
        return {}
    v = ind.realized_vol(x.c, 20, ind.PER_YEAR.get(x.tf, 252))
    ok = v[~np.isnan(v)]
    return {"volatility": float(v[-1]), "volatility_percentile": float((ok <= v[-1]).mean()), "structure": ind.structure(x.h, x.l)["trend"], "rsi": float(ind.rsi(x.c)[-1]),
            "above_sma100": bool(x.c[-1] > ind.sma(x.c, min(100, len(x)))[-1])}


def process() -> dict:
    """Avanza órdenes y posiciones con las barras nuevas. Es idempotente."""
    n = {"filled": 0, "closed": 0, "rejected": 0}
    with _lock:
        for o in db.rows(sa.select(O).where(O.c.status == "pendiente").order_by(O.c.created_at)):
            s = store.load(o["symbol"], o["tf"], o["source"])
            i = instruments.get(o["symbol"])
            c, d = default_costs(i), 1 if o["side"] == "long" else -1
            half = (c["spread_ticks"] / 2 + c["slippage_ticks"]) * i.tick
            # Solo barras que abren después de crear la orden; en fijaciones diarias, las publicadas después.
            k0 = int(np.searchsorted(s.ts, o["last_bar_ts"], side="right"))
            for k in range(k0, len(s)):
                if s.ts[k] + (0 if s.quality == "ohlc" else FIX_UTC) < o["created_at"]:
                    continue
                if o["type"] == "market":
                    px = s.o[k]
                elif o["type"] == "limit":
                    hit = s.l[k] <= o["price"] if d > 0 else s.h[k] >= o["price"]
                    px = o["price"] if hit else None
                else:
                    hit = s.h[k] >= o["price"] if d > 0 else s.l[k] <= o["price"]
                    px = (max(s.o[k], o["price"]) if d > 0 else min(s.o[k], o["price"])) if hit else None
                if px is None:
                    continue
                px = float(px)
                why = None
                if (px - o["stop"]) * d <= 0:
                    why = "El precio ya había superado el Stop Loss al llegar la ejecución."
                else:
                    cost = 2 * (half * i.tick_value / i.tick + c["commission"]) * o["qty"]
                    risk = abs(px - o["stop"]) * i.unit * _rate(i) * o["qty"] + cost
                    # Se tolera hasta un 25% más de riesgo por el movimiento entre la orden y su ejecución.
                    bad = [x for x in check(o["symbol"], o["side"], risk / 1.25, px * i.unit * _rate(i) * o["qty"]) if not x["ok"]]
                    if bad:
                        why = "Límites de riesgo al ejecutar: " + "; ".join(x["name"] for x in bad)
                if why:
                    db.run(O.update().where(O.c.id == o["id"]).values(status="rechazada", reason=why, last_bar_ts=int(s.ts[k])))
                    n["rejected"] += 1
                    break
                fp = px + d * half
                db.run(O.update().where(O.c.id == o["id"]).values(status="ejecutada", filled_at=float(s.ts[k]), fill_price=fp))
                db.run(T.insert().values(id=db.new_id(), order_id=o["id"], symbol=o["symbol"], tf=o["tf"], source=o["source"], side=o["side"], qty=o["qty"], entry=fp, entry_ts=int(s.ts[k]), stop=o["stop"], target=o["target"],
                                         risk_usd=risk, status="abierta", strategy_id=o["strategy_id"], last_bar_ts=int(s.ts[k]) - 1, context={**_context(s, k), "note": o["note"], "planned_entry": o["price"]}, journal={}))
                n["filled"] += 1
                break
        for t in db.rows(sa.select(T).where(T.c.status == "abierta")):
            s = store.load(t["symbol"], t["tf"], t["source"])
            i = instruments.get(t["symbol"])
            c, d = default_costs(i), 1 if t["side"] == "long" else -1
            half, last = (c["spread_ticks"] / 2 + c["slippage_ticks"]) * i.tick, t["last_bar_ts"]
            for k in range(int(np.searchsorted(s.ts, last, side="right")), len(s)):
                ex = why = None
                fresh = s.ts[k] > t["entry_ts"]
                if fresh and (s.o[k] - t["stop"]) * d <= 0:
                    ex, why = s.o[k], "Stop Loss"
                elif fresh and (t["context"] or {}).get("close_requested"):
                    ex, why = s.o[k], "Cierre manual"
                elif (s.l[k] <= t["stop"]) if d > 0 else (s.h[k] >= t["stop"]):
                    ex, why = t["stop"], "Stop Loss"
                elif t["target"] is not None and ((s.h[k] >= t["target"]) if d > 0 else (s.l[k] <= t["target"])):
                    ex, why = t["target"], "Take Profit"
                last = int(s.ts[k])
                if ex is None:
                    continue
                q, ex = _rate(i), float(ex)
                swap = c["swap_long_pct" if d > 0 else "swap_short_pct"] / 100 * (last - t["entry_ts"]) / 86400 / 365 * t["entry"] * i.unit * t["qty"] * q
                cost = 2 * half * i.unit * t["qty"] * q + 2 * c["commission"] * t["qty"] - swap
                pnl = (ex - (t["entry"] - d * half)) * d * i.unit * t["qty"] * q - cost
                db.run(T.update().where(T.c.id == t["id"]).values(status="cerrada", exit=ex - d * half, exit_ts=last, exit_reason=why, pnl=pnl, costs=cost, last_bar_ts=last))
                n["closed"] += 1
                break
            else:
                if last != t["last_bar_ts"]:
                    db.run(T.update().where(T.c.id == t["id"]).values(last_bar_ts=last))
    check_alerts()
    return n


def check_alerts() -> int:
    A, n = db.alerts, 0
    for a in db.rows(sa.select(A).where(A.c.status == "activa")):
        for tf in ("1m", "5m", "15m", "1h", "4h", "1d"):
            try:
                s = store.load(a["symbol"], tf, start=int(a["created_at"]) - (86400 if tf == "1d" else 0))
            except store.NoData:
                continue
            hit = s.h >= a["level"] if a["condition"] == "above" else s.l <= a["level"]
            if len(s) and hit.any():
                k = int(hit.argmax())
                db.run(A.update().where(A.c.id == a["id"]).values(status="disparada", triggered_at=float(s.ts[k]), triggered_value=float(s.c[k])))
                n += 1
                break
    return n


def journal_report(days: int | None = None) -> dict:
    q = sa.select(T).where(T.c.status == "cerrada").order_by(T.c.exit_ts)
    if days:
        q = q.where(T.c.exit_ts >= time.time() - days * 86400)
    from .quant import metrics
    tr = db.rows(q)
    n = len(tr)
    if not n:
        return {"trades": 0, "text": "No hay operaciones cerradas en este periodo.", "patterns": [], "groups": {}}
    R = np.array([t["pnl"] / t["risk_usd"] for t in tr])
    pnl = np.array([t["pnl"] for t in tr])
    J = [t["journal"] or {} for t in tr]
    names = {s["id"]: s["name"] for s in db.rows(sa.select(db.strategies))}
    keys = {"Activo": [t["symbol"] for t in tr], "Estrategia": [names.get(t["strategy_id"], "Sin estrategia") for t in tr], "Dirección": ["Compra" if t["side"] == "long" else "Venta" for t in tr],
            "Salida": [t["exit_reason"] for t in tr], "Estructura previa": [(t["context"] or {}).get("structure", "sin dato") for t in tr], "Reglas cumplidas": [{True: "Sí", False: "No"}.get(j.get("followed_rules"), "Sin anotar") for j in J]}
    G = {k: [{"label": v, "trades": int(m.sum()), "expectancy_r": R[m].mean(), "pnl": pnl[m].sum(), "win_rate": (pnl[m] > 0).mean(), "small": bool(m.sum() < 30)} for v in sorted(set(vs)) for m in [np.array([x == v for x in vs])]] for k, vs in keys.items()}
    pat = []
    ent = sorted(tr, key=lambda t: t["entry_ts"])
    for a, b in zip(ent, ent[1:]):
        if a["exit_ts"] and a["pnl"] < 0 and 0 <= b["entry_ts"] - a["exit_ts"] <= 86400 and b["risk_usd"] > 1.2 * a["risk_usd"]:
            pat.append("Aumentó el riesgo dentro de las 24 horas posteriores a una pérdida.")
    no = sum(j.get("followed_rules") is False for j in J)
    if no:
        pat.append(f"Anotó {no} de {n} operaciones como fuera de sus propias reglas.")
    man = [r for r, t in zip(R, tr) if t["exit_reason"] == "Cierre manual"]
    if len(man) >= 3:
        pat.append(f"Cerró {len(man)} operaciones a mano antes del stop o el objetivo (promedio {np.mean(man):+.2f}R).")
    ns = sum(t["strategy_id"] is None for t in tr)
    if ns:
        pat.append(f"{ns} de {n} operaciones no pertenecen a ninguna estrategia registrada: no se pueden comparar con un backtest.")
    err: dict[str, int] = {}
    for j in J:
        for e in j.get("errors", []):
            err[e] = err.get(e, 0) + 1
    return {"trades": n, "pnl": pnl.sum(), "expectancy_r": R.mean(), "expectancy_r_ci": metrics.bootstrap_ci(R), "win_rate": (pnl > 0).mean(), "win_rate_ci": metrics.wilson(int((pnl > 0).sum()), n), "groups": G, "patterns": list(dict.fromkeys(pat)), "errors": err,
            "text": "Las diferencias entre grupos son asociaciones, no causas. Los grupos con menos de 30 operaciones no permiten concluir nada."}
