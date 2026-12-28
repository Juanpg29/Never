import time

import numpy as np
import pandas as pd
import pytest

from atlas import config, db
from atlas.data import store

DAY = 86400


@pytest.fixture()
def fresh(tmp_path, monkeypatch):
    """Base vacía y aislada por prueba. Con ATLAS_TEST_URL se usa PostgreSQL."""
    import os
    url = os.environ.get("ATLAS_TEST_URL")
    monkeypatch.setattr(config, "DATA_DIR", tmp_path)
    monkeypatch.setattr(config, "DATABASE_URL", url or f"sqlite:///{tmp_path / 't.db'}")
    db.reset_engine()
    if url:
        db.md.drop_all(db.engine())
        db.reset_engine()
    yield tmp_path
    db.reset_engine()


def ohlc(n=2600, seed=1, start=1.1, vol=.006, end=None, tf=DAY):
    """Velas SIMULADAS, solo para pruebas."""
    r = np.random.default_rng(seed)
    steps = r.normal(0, vol / 4, (n, 16))
    p = np.exp(np.log(start) + steps.ravel().cumsum()).reshape(n, 16)
    end = end or int(time.time()) // DAY * DAY - DAY
    o = np.r_[start, p[:-1, -1]]
    return pd.DataFrame({"ts": end - tf * np.arange(n)[::-1], "o": o, "h": np.maximum(p.max(1), o), "l": np.minimum(p.min(1), o), "c": p[:, -1]})


@pytest.fixture()
def fx(fresh):
    for k, (s, px) in enumerate({"EURUSD": 1.1, "GBPUSD": 1.27, "USDJPY": 150.0, "EURGBP": .86}.items()):
        store.save_bars(s, "1d", "csv", ohlc(seed=k, start=px), "ohlc")
    return fresh


@pytest.fixture(scope="session")
def spx():
    """S&P 500 real 1999-2018, incluido en el paquete arch."""
    from arch.data import sp500
    f = sp500.load()
    f = pd.DataFrame({"ts": [int(x.timestamp()) for x in f.index], "o": f["Open"].values, "h": f["High"].values, "l": f["Low"].values, "c": f["Close"].values, "v": f["Volume"].values.astype(float)})
    a = f.to_numpy(float)
    return store.Series("SP500", "1d", "csv", "ohlc", "real", 0.0, a[:, 0].astype(np.int64), *(a[:, k].copy() for k in range(1, 6)))
