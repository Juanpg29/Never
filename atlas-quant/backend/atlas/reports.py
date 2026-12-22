"""Informes por periodo, construidos solo con registros de la plataforma."""
from __future__ import annotations

import csv
import io
import time

import sqlalchemy as sa

from . import db, paper, predict, tools

PERIODS = {"diario": 1, "semanal": 7, "mensual": 30, "anual": 365}


def build(period: str) -> dict:
    if period not in PERIODS:
        raise ValueError("Periodo no válido.")
    since = time.time() - PERIODS[period] * 86400
    acc = paper.account()

    def safe(n, a=None):
        try:
            r = tools.TOOLS[n].fn(a or {}, tools.nop)
            return {"text": tools.TOOLS[n].summary(r)}
        except (ValueError, RuntimeError) as e:
            return {"text": str(e), "missing": True}
    J, R = db.jobs, db.runs
    return {"period": period, "from": since, "to": time.time(), "account": {k: acc[k] for k in ("equity", "cash", "unrealized", "open_risk", "drawdown", "pnl", "leverage")}, "positions": acc["positions"],
            "journal": paper.journal_report(PERIODS[period]), "forex": safe("forex_overview"), "macro": safe("macro_snapshot"), "futures": safe("futures_overview"), "signals": safe("scan_signals"),
            "predictions": predict.scorecard(), "news": db.rows(sa.select(db.news).where(db.news.c.published_at >= since).order_by(db.news.c.published_at.desc()).limit(12)),
            "events": db.rows(sa.select(db.events).where(db.events.c.ts >= time.time() - 86400).order_by(db.events.c.ts).limit(12)),
            "research": db.rows(sa.select(R.c.id, R.c.kind, R.c.title, R.c.created_at, R.c.data_hash).where(R.c.created_at >= since).order_by(R.c.created_at.desc()).limit(40)),
            "agents": db.rows(sa.select(J.c.agent, sa.func.count().label("jobs"), sa.func.sum(sa.case((J.c.status == "fallido", 1), else_=0)).label("failed")).where(J.c.created_at >= since).group_by(J.c.agent))}


def trades_csv() -> str:
    cols = ["id", "symbol", "tf", "source", "side", "qty", "entry_ts", "entry", "stop", "target", "exit_ts", "exit", "exit_reason", "risk_usd", "costs", "pnl", "status"]
    f = io.StringIO()
    w = csv.writer(f)
    w.writerow(cols)
    for t in db.rows(sa.select(db.trades).order_by(db.trades.c.entry_ts)):
        w.writerow([t[c] for c in cols])
    return f.getvalue()
