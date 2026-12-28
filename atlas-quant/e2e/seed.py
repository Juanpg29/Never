"""Siembra una base TEMPORAL con precios y series SIMULADOS para la prueba de navegador. Nunca se usa en producción."""
import os
import sys
import time
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from atlas import config, db  # noqa: E402
from atlas.data import providers, store  # noqa: E402
from tests.conftest import DAY, ohlc  # noqa: E402

if "ATLAS_DATA_DIR" not in os.environ:
    sys.exit("Defina ATLAS_DATA_DIR con una carpeta temporal.")
config.DATA_DIR.mkdir(parents=True, exist_ok=True)
for k, (s, px) in enumerate({"EURUSD": 1.1, "GBPUSD": 1.27, "USDJPY": 150.0, "USDCHF": .88, "USDCAD": 1.36, "AUDUSD": .66, "NZDUSD": .6, "EURGBP": .86, "EURJPY": 164.0, "GBPJPY": 190.0, "ES": 5000.0, "SP500": 5000.0}.items()):
    store.save_bars(s, "1d", "csv", ohlc(1500, seed=k, start=px, vol=.006 if px < 500 else .01), "ohlc")
now = int(time.time()) // 3600 * 3600
store.save_bars("EURUSD", "1h", "csv", ohlc(1500, seed=50, vol=.0015, end=now - 3600, tf=3600), "ohlc")
r = np.random.default_rng(0)
for x in providers.FRED:
    sid, title, units, freq, grp = x[:5]
    st = {"diaria": 1, "semanal": 7, "mensual": 30.4, "trimestral": 91.3}[freq]
    n = int(4000 / st)
    base = 300 if "ndice" in units else 4
    store.save_macro(sid, "SIMULADO", title, units, freq, grp, (now // DAY * DAY - DAY * st * np.arange(n)[::-1]).astype(int), np.abs(base + np.cumsum(r.normal(0, base / 300, n))))
db.upsert(db.news, [{"id": str(k), "source": "Prueba", "title": f"Comunicado de prueba {k}", "url": "https://example.com", "published_at": time.time() - k * 7000, "summary": "", "fetched_at": time.time()} for k in range(6)])
print("ok")
