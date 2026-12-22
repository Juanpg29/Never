"""Capa operativa con datos simulados: órdenes, riesgo, predicciones, agentes y seguridad."""
import io
import zipfile
import time

import numpy as np
import pandas as pd
import pytest
import sqlalchemy as sa

from atlas import db, jobs, library, paper, predict, security, tools
from atlas.data import providers, store
from tests.conftest import DAY


def bar(sym, ts, o, h, l, c):
    store.save_bars(sym, "1d", "csv", pd.DataFrame({"ts": [ts], "o": [o], "h": [h], "l": [l], "c": [c]}), "ohlc")


def test_paper_cycle(fx):
    s = store.load("EURUSD")
    px, last = float(s.c[-1]), int(s.ts[-1])
    o = paper.place(symbol="EURUSD", side="long", type_="market", stop=px - .02, target=px + .08)
    assert o["risk_usd"] <= 50 and o["allowed"]
    assert paper.process() == {"filled": 0, "closed": 0, "rejected": 0}  # no se rellena con el pasado
    bar("EURUSD", last + 2 * DAY, px, px + .01, px - .01, px)
    assert paper.process()["filled"] == 1
    a = paper.account()
    assert len(a["positions"]) == 1 and a["open_risk"] > 0
    with pytest.raises(ValueError, match="mismo activo"):
        paper.place(symbol="EURUSD", side="long", type_="market", stop=px - .02)
    bar("EURUSD", last + 3 * DAY, px, px + .1, px - .001, px + .09)
    assert paper.process()["closed"] == 1
    t = db.one(sa.select(db.trades))
    assert t["exit_reason"] == "Take Profit" and t["pnl"] > 0
    assert paper.process() == {"filled": 0, "closed": 0, "rejected": 0}  # idempotente
    assert paper.account()["equity"] == pytest.approx(5000 + t["pnl"])
    assert paper.journal_report()["trades"] == 1


def test_stop_first_and_gap(fx):
    s = store.load("EURUSD")
    px, last = float(s.c[-1]), int(s.ts[-1])
    paper.place(symbol="EURUSD", side="long", type_="market", stop=px - .02, target=px + .02)
    bar("EURUSD", last + 2 * DAY, px, px + .001, px - .001, px)
    bar("EURUSD", last + 3 * DAY, px, px + .05, px - .05, px)  # toca ambos: gana el stop
    paper.process()
    t = db.one(sa.select(db.trades))
    assert t["exit_reason"] == "Stop Loss" and t["pnl"] == pytest.approx(-t["risk_usd"], rel=.05)


def test_risk_limits(fx):
    px = float(store.load("EURUSD").c[-1])
    with pytest.raises(ValueError, match="Riesgo por operación"):
        paper.place(symbol="EURUSD", side="long", type_="market", stop=px - .02, qty=1.0)
    paper.set_rules({"kill_switch": True})
    with pytest.raises(ValueError, match="Interruptor"):
        paper.place(symbol="EURUSD", side="long", type_="market", stop=px - .02)
    for bad in ({"risk_pct": -1}, {"otra": 1}):
        with pytest.raises(ValueError):
            paper.set_rules(bad)


def test_prediction_seal_and_resolve(fx):
    r = tools.call("ensemble_forecast", {"symbol": "EURUSD", "horizon": 3})
    p = db.one(sa.select(db.predictions))
    assert p["id"] == r["prediction_id"] and predict.verify(p) and p["status"] == "abierta"
    s = store.load("EURUSD")
    for k in range(1, 4):
        bar("EURUSD", int(s.ts[-1]) + k * DAY, *[r["price"]] * 4)
    assert predict.resolve()["resolved"] == 1
    p = db.one(sa.select(db.predictions))
    assert p["outcome"]["prospective"] and p["outcome"]["in80"] and predict.verify(p)
    db.run(db.predictions.update().values(payload={**p["payload"], "p_up": .99}))
    assert predict.scorecard()["tampered"] == 1


def test_strategy_lifecycle_and_tools(fx):
    for t in library.TEMPLATES:
        library.create(t["spec"])
    st = library.find("cruce")
    v2 = library.revise(st["id"], {**st["spec"], "stop": {"type": "atr", "value": 2}}, "Stop más corto")
    assert v2["active_version"] == 2 and library.activate(st["id"], 1)["spec"]["stop"]["value"] == 3
    args = {"run_backtest": {"strategy": st["name"]}, "stress_test": {"strategy": st["name"]}, "sensitivity": {"strategy": st["name"], "grid": {"rapida.n": [10, 20], "stop.value": [2, 3]}},
            "walk_forward": {"strategy": st["name"], "grid": {"rapida.n": [10, 20]}, "folds": 3}, "compare_strategies": {}, "monte_carlo": {"strategy": st["name"], "sims": 500}, "technical_analysis": {"symbol": "EURUSD"},
            "statistics_profile": {"symbol": "EURUSD"}, "forex_overview": {}, "futures_overview": {"symbol": "ES"}, "scan_signals": {}, "risk_status": {}, "position_size": {"symbol": "EURGBP", "entry": .86, "stop": .85},
            "journal_review": {}, "prediction_scorecard": {}, "audit_system": {}, "security_check": {}, "list_strategies": {}, "lab_model": {"model": "hurst", "symbols": ["EURUSD"]}, "news_recent": {}}
    for n, a in args.items():
        r = tools.call(n, a)
        assert isinstance(tools.TOOLS[n].summary(r), str), n
    au = tools.call("audit_system", {})
    assert not [c for c in au["checks"] if c["ok"] is False], au["checks"]
    assert db.one(sa.select(sa.func.count().label("n")).where(db.jobs.c.status == "fallido"))["n"] == 0


def test_tool_args_rejected(fx):
    for n, a in (("technical_analysis", {}), ("technical_analysis", {"symbol": 5}), ("technical_analysis", {"symbol": "EURUSD", "x": 1}), ("lab_model", {"model": "no"})):
        with pytest.raises(ValueError):
            tools.call(n, a)


def test_full_review_reports_failures(fx):
    r = tools.call("full_review", {"symbol": "EURUSD"})
    ok = {p["tool"]: p["ok"] for p in r["parts"]}
    assert ok["ensemble_forecast"] and not ok["macro_snapshot"]  # sin FRED: lo dice, no lo inventa


def test_macro_event_impact(fx):
    s = store.load("EURUSD")
    v = np.cumsum(np.where(np.arange(len(s)) % 60 == 0, .25, 0))
    store.save_macro("DFF", "FRED", "Fondos", "%", "diaria", "Tasas", s.ts, v)
    assert tools.call("event_impact", {"symbol": "EURUSD", "series": "DFF"})["events"] >= 10
    assert tools.call("macro_snapshot", {})["rows"][0]["id"] == "DFF"


def test_security(fresh):
    h = security.hash_password("una clave larga")
    assert security.verify_password("una clave larga", h) and not security.verify_password("otra", h)
    security.put_secret("X", "secreto-123")
    assert security.get_secret("X") == "secreto-123" and "secreto" not in db.one(sa.select(db.secrets))["ciphertext"]
    for k in range(3):
        security.audit("prueba", {"k": k})
    assert security.verify_audit()["ok"]
    db.run(db.audit.update().where(db.audit.c.seq == 2).values(detail={"k": 9}))
    assert not security.verify_audit()["ok"]


def test_parsers(fresh):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr("eurofxref-hist.csv", "Date,USD,JPY,GBP,CHF,AUD,CAD,NZD,CYP,\n2024-01-03,1.09,155.0,0.86,0.93,1.62,1.45,1.74,N/A,\n2024-01-02,1.0956,155.74,0.86645,0.9305,1.6147,1.4565,1.7497,N/A,\n")
    f = providers.parse_ecb(buf.getvalue())
    assert list(f.index) == ["2024-01-02", "2024-01-03"]
    p = providers.ecb_pairs(f)
    assert p["USDJPY"].iloc[0] == pytest.approx(155.74 / 1.0956) and p["GBPUSD"].iloc[0] == pytest.approx(1.0956 / .86645)
    assert providers.parse_fred_csv("observation_date,DFF\n2024-01-01,5.33\n2024-01-02,.\n") == ([1704067200], [5.33])
    x = providers.parse_rss("<rss><channel><item><title>Hola</title><link>https://a.b/c</link><pubDate>Tue, 02 Jan 2024 10:00:00 GMT</pubDate></item><item><title>x</title><link>javascript:alert(1)</link></item></channel></rss>", "T")
    assert len(x) == 1
    with pytest.raises(Exception):
        providers.parse_rss('<!DOCTYPE a [<!ENTITY x "y">]><rss>&x;</rss>', "T")


def test_import_csv_formats(fresh):
    mt5 = "<DATE>\t<TIME>\t<OPEN>\t<HIGH>\t<LOW>\t<CLOSE>\t<TICKVOL>\t<VOL>\t<SPREAD>\n2024.01.02\t00:00:00\t1.1\t1.2\t1.0\t1.15\t100\t0\t1\n2024.01.02\t01:00:00\t1.15\t1.2\t1.1\t1.12\t90\t0\t1\n"
    assert providers.import_csv("EURUSD", "1h", mt5.encode())["rows"] == 2
    assert store.load("EURUSD", "1h").ts[0] == 1704153600 and store.load("EURUSD", "1h").volume_kind == "tick"
    with pytest.raises(ValueError):
        providers.import_csv("EURUSD", "1h", b"a,b\n1,2\n")


def test_jobs_failure_visible(fresh):
    jid = tools.enqueue("technical_analysis", {"symbol": "EURUSD"})
    for _ in range(100):
        j = jobs.get(jid)
        if j["status"] in ("fallido", "terminado"):
            break
        time.sleep(.05)
    assert j["status"] == "fallido" and "No hay datos" in j["error"]


def test_free_hosting_config(fresh, monkeypatch):
    from atlas import config
    assert config._db_url("psql 'postgresql://u:p@h/d?sslmode=require'") == "postgresql+psycopg://u:p@h/d?sslmode=require"
    assert config._db_url("").startswith("sqlite:///")
    monkeypatch.setenv("ATLAS_MASTER_KEY", "x+/" * 15)  # formato que genera el alojamiento
    security.put_secret("X", "secreto-123")
    assert security.get_secret("X") == "secreto-123"
    monkeypatch.setenv("ATLAS_MASTER_KEY", "corta")
    with pytest.raises(ValueError):
        security.get_secret("X")


def test_only_changes_are_written(fresh, monkeypatch):
    args = ("Z", "T", "t", "%", "diaria", "g")
    store.save_macro(*args, [1, 2, 3], [1.0, 2.0, 3.0])
    seen, real = [], db.upsert
    monkeypatch.setattr(db, "upsert", lambda t, v, *k: (seen.append((t.name, len(list(v)))), real(t, v, *k))[1])
    assert store.save_macro(*args, [1, 2, 3, 4], [1.0, 2.5, 3.0, 4.0]) == 4
    assert ("macro_obs", 2) in seen and store.macro("Z")[2].tolist() == [1.0, 2.5, 3.0, 4.0]


def test_restart_keeps_sync_state(fresh, monkeypatch):
    from atlas import scheduler
    calls = []
    monkeypatch.setattr(scheduler, "sync", lambda n: calls.append(n) or {"detail": "ok"})
    monkeypatch.setitem(scheduler.state, "sources", {})
    scheduler.tick()
    first = len(calls)
    scheduler.state["sources"] = {}  # como si el servidor se hubiera dormido y despertado
    scheduler.tick()
    assert first >= 4 and len(calls) == first
