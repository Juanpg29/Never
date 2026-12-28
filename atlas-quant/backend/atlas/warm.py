"""Compila por adelantado las funciones numéricas (se usa al construir la imagen)."""
import numpy as np
import pandas as pd

from . import library, tools
from .data import store

if __name__ == "__main__":
    r = np.random.default_rng(0)
    c = np.exp(np.cumsum(r.normal(0, .006, 1200)))  # serie inventada que se borra al terminar
    o = np.r_[1, c[:-1]]
    ts = 1_600_000_000 // 86400 * 86400 + 86400 * np.arange(1200)
    store.save_bars("EURUSD", "1d", "csv", pd.DataFrame({"ts": ts, "o": o, "h": np.maximum(o, c) * 1.002, "l": np.minimum(o, c) * .998, "c": c}), "ohlc")
    for name in ("technical_analysis", "ensemble_forecast"):
        tools.TOOLS[name].fn({"symbol": "EURUSD"})
    tpl = library.TEMPLATES[0]
    st = library.create(tpl.get("spec", tpl))
    tools.TOOLS["run_backtest"].fn({"strategy": st["id"], "symbol": "EURUSD"})
    print("listo")
