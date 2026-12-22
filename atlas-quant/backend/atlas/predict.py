"""Registro de predicciones. Se sellan antes de conocer el resultado y se evalúan cuando llegan los datos."""
from __future__ import annotations

import hashlib
import time

import numpy as np
import sqlalchemy as sa

from . import db
from .data import store
from .quant import ensemble, metrics

P = db.predictions


def seal(res: dict) -> str | None:
    """Guarda el pronóstico de un ensamble. La misma serie, origen y horizonte no se registra dos veces."""
    d, h = res["data"], res["horizon"]
    dup = db.one(sa.select(P.c.id).where(P.c.symbol == d["symbol"], P.c.tf == d["tf"], P.c.source == d["source"], P.c.origin_ts == res["origin_ts"], P.c.horizon == h, P.c.model == "ensemble"))
    if dup:
        return dup["id"]
    f = res["forecast"]
    ref = next(m for m in res["models"] if m["id"] == ensemble.BASE)
    pay = {"price": res["price"], "p_up": f["p_up"], "quantiles": {k: v[-1] for k, v in f["quantiles"].items()}, "reference_vol": ref["vol"], "state": res["conclusion"]["state"],
           "weights": {m["id"]: m["weight"] for m in res["models"]}, "data_hash": d["data_hash"], "seed": res["seed"]}
    now, pid = time.time(), db.new_id()
    commit = hashlib.sha256(db.dumps({"created_at": now, "symbol": d["symbol"], "tf": d["tf"], "origin_ts": res["origin_ts"], "horizon": h, "payload": pay}).encode()).hexdigest()
    db.run(P.insert().values(id=pid, created_at=now, symbol=d["symbol"], tf=d["tf"], source=d["source"], origin_ts=res["origin_ts"], horizon=h, model="ensemble", payload=pay, commit_hash=commit, status="abierta"))
    return pid


def _pinball(q: dict, y: float) -> float:
    """Aproximación del CRPS relativo al precio, desde los cuantiles guardados."""
    return float(np.mean([2 * ((y - v) * a if y >= v else (v - y) * (1 - a)) for a, v in ((float(k) / 100, v) for k, v in q.items())]))


def resolve() -> dict:
    n = 0
    for p in db.rows(sa.select(P).where(P.c.status == "abierta")):
        try:
            s = store.load(p["symbol"], p["tf"], p["source"], start=p["origin_ts"])
        except store.NoData:
            continue
        if len(s) <= p["horizon"] or s.ts[0] != p["origin_ts"]:
            continue
        y, q, px = float(s.c[p["horizon"]]), p["payload"]["quantiles"], p["payload"]["price"]
        from scipy import stats
        rq = {k: px * float(np.exp(stats.norm.ppf(float(k) / 100) * p["payload"]["reference_vol"])) for k in q}
        up = y > px
        # Una predicción creada cuando el resultado ya existía no cuenta como evidencia prospectiva.
        end = int(s.ts[p["horizon"]])
        out = {"price": y, "return": y / px - 1, "resolved_bar_ts": end, "brier": (p["payload"]["p_up"] - up) ** 2, "loss": _pinball(q, y) / px, "loss_reference": _pinball(rq, y) / px,
               "in80": bool(q["10"] <= y <= q["90"]), "in95": bool(q["2.5"] <= y <= q["97.5"]), "prospective": bool(p["created_at"] < end + store.TF_SECONDS[p["tf"]])}
        db.run(P.update().where(P.c.id == p["id"]).values(status="resuelta", resolved_at=time.time(), outcome=out))
        n += 1
    return {"resolved": n}


def verify(p: dict) -> bool:
    return p["commit_hash"] == hashlib.sha256(db.dumps({"created_at": p["created_at"], "symbol": p["symbol"], "tf": p["tf"], "origin_ts": p["origin_ts"], "horizon": p["horizon"], "payload": p["payload"]}).encode()).hexdigest()


def scorecard() -> dict:
    al = db.rows(sa.select(P).order_by(P.c.created_at.desc()))
    r = [p for p in al if p["status"] == "resuelta" and p["outcome"].get("prospective")]
    out = {"total": len(al), "open": sum(p["status"] == "abierta" for p in al), "resolved": len(r), "tampered": sum(not verify(p) for p in al), "minimum": 30}
    if r:
        d = np.array([p["outcome"]["loss"] - p["outcome"]["loss_reference"] for p in r])
        b = np.array([p["outcome"]["brier"] for p in r])
        k80 = sum(p["outcome"]["in80"] for p in r)
        out |= {"brier": b.mean(), "coverage80": k80 / len(r), "coverage80_ci": metrics.wilson(k80, len(r)), "loss_difference": d.mean(), "dm": ensemble.dm_test(d)}
    if len(r) < 30:
        out["conclusion"] = f"Hay {len(r)} predicciones resueltas; hacen falta 30 para juzgar el sistema."
        out["proposals"] = []
    else:
        t, pv = out["dm"]
        out["proposals"] = []
        lo, hi = out["coverage80_ci"]
        if t > 0 and pv < .05:
            out["proposals"].append("El ensamble rinde peor que el paseo aleatorio. Proponer: usar solo la referencia hasta revalidar los modelos.")
        if hi < .8:
            out["proposals"].append("Los intervalos del 80% contienen el precio menos de lo prometido. Proponer: ampliar los intervalos y volver a calibrar.")
        if lo > .8:
            out["proposals"].append("Los intervalos del 80% son demasiado anchos. Proponer: recalibrar la volatilidad.")
        out["conclusion"] = "El rendimiento prospectivo es coherente con lo esperado." if not out["proposals"] else "Hay desviaciones estadísticamente claras. Los cambios requieren su autorización."
    return out
