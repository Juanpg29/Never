"""Cálculos contra valores publicados, bibliotecas de referencia y propiedades matemáticas."""
import numpy as np
import pytest
from scipy import stats

from atlas import instruments as I, library
from atlas.quant import backtest as bt, ensemble, indicators as ind, metrics, montecarlo as mc, nonlinear, pricing
from atlas.strategy import spec as sp


def spec(**k):
    return library.parse({**library.TEMPLATES[0]["spec"], "market": "reference", "symbols": ["SP500"], **k})


# --- Derivados ---
def test_bsm_hull():
    # Hull, Options, Futures and Other Derivatives: S=42, K=40, r=10%, σ=20%, T=0.5 → 4.76 y 0.81
    assert pricing.black_scholes(42, 40, .5, .1, 0, .2)["price"] == pytest.approx(4.76, abs=.005)
    assert pricing.black_scholes(42, 40, .5, .1, 0, .2, False)["price"] == pytest.approx(.81, abs=.005)


def test_bsm_quantlib():
    import QuantLib as ql
    for K in (80, 100, 125):
        for call in (True, False):
            sd = .25 * np.sqrt(.75)
            q = ql.blackFormula(ql.Option.Call if call else ql.Option.Put, K, 100 * np.exp((.04 - .01) * .75), sd, np.exp(-.04 * .75))
            p = pricing.black_scholes(100, K, .75, .04, .01, .25, call)["price"]
            assert p == pytest.approx(q, abs=1e-10)
            assert pricing.implied_vol(p, 100, K, .75, .04, .01, call) == pytest.approx(.25, abs=1e-6)


def test_heston_quantlib():
    import QuantLib as ql
    t = ql.Date(15, 1, 2024)
    ql.Settings.instance().evaluationDate = t
    dc = ql.Actual365Fixed()
    y = lambda r: ql.YieldTermStructureHandle(ql.FlatForward(t, r, dc))
    m = ql.HestonModel(ql.HestonProcess(y(.03), y(.0), ql.QuoteHandle(ql.SimpleQuote(100)), .04, 1.5, .05, .4, -.6))
    o = ql.VanillaOption(ql.PlainVanillaPayoff(ql.Option.Call, 105), ql.EuropeanExercise(t + 365))
    o.setPricingEngine(ql.AnalyticHestonEngine(m, 192))
    assert pricing.heston_call(100, 105, 1, .03, 0, .04, 1.5, .05, .4, -.6) == pytest.approx(o.NPV(), abs=1e-4)


def test_limits():
    b = pricing.black_scholes(100, 95, 1, .03, 0, .2)["price"]
    assert pricing.merton_jump(100, 95, 1, .03, 0, .2, 0, 0, .1) == pytest.approx(b, abs=1e-9)
    assert pricing.bs_crank_nicolson(100, 95, 1, .03, 0, .2)["price"] == pytest.approx(b, abs=.01)


# --- Indicadores ---
def test_rsi_atr_definition():
    c = np.array([44.34, 44.09, 44.15, 43.61, 44.33, 44.83, 45.10, 45.42, 45.84, 46.08, 45.89, 46.03, 45.61, 46.28, 46.28, 46.00, 46.03, 46.41, 46.22, 45.64])
    r = ind.rsi(c, 14)  # ejemplo publicado de Wilder/StockCharts: 70.46 y 66.25
    assert np.isnan(r[13]) and r[14] == pytest.approx(70.46, abs=.1) and r[15] == pytest.approx(66.25, abs=.1)
    h, l = c + 1, c - 1
    assert ind.atr(h, l, c, 5)[-1] == pytest.approx(2, abs=.1)


def test_indicators_causal(spx):
    s = spx.slice(0, 900)
    for k in ind.REGISTRY:
        full = ind.compute(k, s, {})
        cut = ind.compute(k, s.slice(0, 700), {})
        for n in full:
            np.testing.assert_allclose(cut[n], full[n][:700], rtol=1e-9, atol=1e-9, equal_nan=True, err_msg=f"{k}.{n} mira al futuro")


# --- Tamaños ---
def test_position_size():
    eu, es, jp = I.get("EURUSD"), I.get("ES"), I.get("USDJPY")
    p = I.position_size(eu, 5000, 1, 1.1, 1.095, 1, 0, 0)
    assert p["size"] == pytest.approx(.10) and p["risk_usd"] == pytest.approx(50)
    assert es.tick_value == 12.5 and I.get("MES").tick_value == 1.25 and I.get("GC").tick_value == 10 and I.get("CL").tick_value == 10
    z = I.position_size(es, 5000, 1, 5000, 4990, 1, 0, 0)
    assert z["size"] == 0 and z["message"]
    q = I.quote_to_usd(jp, 150)
    assert I.position_size(jp, 5000, 1, 150, 149, q, 0, 0)["risk_usd"] <= 50


# --- Backtest ---
def test_backtest_accounting(spx):
    r = bt.run(spec(), spx, 5000)
    net = sum(t["net"] for t in r["trades"])
    assert r["metrics"]["capital_final"] == pytest.approx(5000 + net, rel=1e-9)
    free = bt.run(spec(), spx, 5000, {k: 0 for k in r["costs"]})
    assert free["metrics"]["return_net"] > r["metrics"]["return_net"]


def test_backtest_no_lookahead(spx):
    m = spec()
    cut = spx.slice(0, 3000)
    a, b = bt.run(m, spx, timing=False)["trades"], bt.run(m, cut, timing=False)["trades"]
    done = [t for t in b if t["reason"] in ("Take Profit", "Stop Loss")]
    assert len(done) > 5
    for x, y in zip(a, done):
        assert x["entry_ts"] == y["entry_ts"] and x["net"] == pytest.approx(y["net"])


def test_backtest_hand_example():
    """Una operación calculada a mano: entra en la apertura siguiente, sale en el stop."""
    from atlas.data.store import Series
    n = 80
    c = np.full(n, 100.0); c[60] = 103
    o, h, l = np.full(n, 100.0), np.full(n, 100.5), np.full(n, 99.5)
    h[60], o[61], h[61], l[61], c[61] = 103, 103, 104, 102.5, 103
    o[62], h[62], l[62], c[62] = 103, 103, 100, 100
    s = Series("SP500", "1d", "csv", "ohlc", "none", 0, np.arange(n) * 86400, o, h, l, c, np.zeros(n))
    m = library.parse({"name": "mano", "market": "reference", "symbols": ["SP500"], "entry_long": {"all": [{"left": "close", "op": ">", "right": 102}, {"left": "close[1]", "op": "<", "right": 102}]}, "stop": {"type": "pct", "value": 1}, "target": {"type": "rr", "value": 4}})
    r = bt.run(m, s, 5000, {k: 0 for k in bt.default_costs(I.get("SP500"))}, timing=False)
    t = r["trades"][0]
    assert t["entry"] == 103 and t["reason"] == "Stop Loss" and t["r"] == pytest.approx(-1, abs=1e-6)


# --- Métricas y simulación ---
def test_metrics():
    assert metrics.drawdown(np.array([100, 120, 90, 130.0])).min() == pytest.approx(-.25)
    lo, hi = metrics.wilson(50, 100)
    assert (lo, hi) == (pytest.approx(.4038, abs=1e-3), pytest.approx(.5962, abs=1e-3))


def test_montecarlo_expectation():
    r = mc.run(mc.MCParams(sims=40000, trades=50, compounding=False, cost_r=0, win_rate=.3, rr=4))
    assert r["final"]["mean"] == pytest.approx(5000 + 50 * 50 * .5, rel=.01)  # 0.3·4 − 0.7 = 0.5R
    a, b = (mc.run(mc.MCParams(sims=2000, seed=7))["final"]["median"] for _ in range(2))
    assert a == b


def test_statistics():
    x = np.random.default_rng(0).normal(size=20000)
    assert ensemble.crps(x, 0.0) == pytest.approx(2 * stats.norm.pdf(0) - 1 / np.sqrt(np.pi), abs=.01)
    assert nonlinear.permutation_entropy(np.arange(500.0)) == pytest.approx(0, abs=1e-9)
    assert nonlinear.permutation_entropy(x) > .99
    assert ensemble.dm_test(np.random.default_rng(1).normal(-1, 1, 200))[1] < .01


def test_ensemble_is_honest_on_noise():
    from tests.conftest import ohlc
    from atlas.data.store import Series
    a = ohlc(1100, seed=5).to_numpy(float)
    s = Series("EURUSD", "1d", "csv", "ohlc", "none", 0, a[:, 0].astype(int), *(a[:, k].copy() for k in range(1, 5)), np.zeros(1100))
    r = ensemble.run(s, 5, origins=80, sims=800)
    assert r["conclusion"]["state"] == "evidencia insuficiente"
    assert sum(m["weight"] for m in r["models"]) == pytest.approx(1)


def test_all_indicator_refs_and_ambiguity():
    with pytest.raises(ValueError):
        library.parse({**library.TEMPLATES[0]["spec"], "entry_long": {"all": [{"left": "noexiste", "op": ">", "right": 1}]}})
    m = library.parse({"name": "vacía", "symbols": ["EURUSD"]})
    assert any(i["level"] == "bloquea" for i in sp.review(m))
