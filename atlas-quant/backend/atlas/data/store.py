"""Lectura y escritura de series. Toda serie conserva su fuente, su calidad y su última actualización."""
from __future__ import annotations

import hashlib
import time
from dataclasses import dataclass, field
from functools import lru_cache

import numpy as np
import pandas as pd
import sqlalchemy as sa

from .. import db, instruments

TF_SECONDS = {"1m": 60, "5m": 300, "15m": 900, "30m": 1800, "1h": 3600, "4h": 14400, "1d": 86400, "1w": 604800}
QUALITY = {
    "ohlc": "Velas OHLC del proveedor",
    "reference_close": "Un solo precio oficial por día: sin máximo, mínimo ni apertura reales",
}
# Orden de preferencia cuando el usuario no elige fuente: primero OHLC, luego fijaciones oficiales.
PREFERENCE = ["oanda", "twelvedata", "csv", "fred", "ecb"]


@dataclass
class Series:
    symbol: str
    tf: str
    source: str
    quality: str
    volume_kind: str
    updated_at: float
    ts: np.ndarray
    o: np.ndarray
    h: np.ndarray
    l: np.ndarray  # noqa: E741
    c: np.ndarray
    v: np.ndarray
    note: str = ""
    _hash: str | None = field(default=None, repr=False)

    def __len__(self) -> int:
        return len(self.ts)

    @property
    def data_hash(self) -> str:
        if self._hash is None:
            m = hashlib.sha256()
            for a in (self.ts, self.o, self.h, self.l, self.c):
                m.update(np.ascontiguousarray(a).tobytes())
            self._hash = m.hexdigest()[:16]
        return self._hash

    def cut(self, start: int | None = None, end: int | None = None) -> "Series":
        i = 0 if start is None else int(np.searchsorted(self.ts, start))
        j = len(self.ts) if end is None else int(np.searchsorted(self.ts, end, side="right"))
        return self.slice(i, j)

    def slice(self, i: int, j: int) -> "Series":
        return Series(self.symbol, self.tf, self.source, self.quality, self.volume_kind, self.updated_at,
                      self.ts[i:j], self.o[i:j], self.h[i:j], self.l[i:j], self.c[i:j], self.v[i:j], self.note)

    def log_returns(self) -> np.ndarray:
        return np.diff(np.log(self.c))

    def meta(self) -> dict:
        now = time.time()
        last = int(self.ts[-1]) if len(self.ts) else None
        return {"symbol": self.symbol, "tf": self.tf, "source": self.source, "quality": self.quality,
                "quality_text": QUALITY.get(self.quality, self.quality), "volume_kind": self.volume_kind,
                "updated_at": self.updated_at, "bars": len(self.ts), "first_ts": int(self.ts[0]) if last else None,
                "last_ts": last, "data_hash": self.data_hash, "note": self.note,
                "freshness": freshness(self.tf, last, now)}


def freshness(tf: str, last: int | None, now: float) -> str:
    """'reciente' o 'histórico'. Nada de lo que se guarda aquí es tiempo real en sentido estricto."""
    if last is None:
        return "sin datos"
    allow = max(TF_SECONDS.get(tf, 86400) * 3, 4 * 86400 if tf in ("1d", "1w") else 0)
    return "reciente" if now - last <= allow else "histórico"


def _stored(q) -> dict[int, tuple]:
    with db.engine().connect() as cx:
        return {r[0]: tuple(r[1:]) for r in cx.execute(q)}


def save_bars(symbol: str, tf: str, source: str, frame: pd.DataFrame, quality: str, volume_kind: str = "none",
              note: str = "") -> int:
    """`frame`: columnas ts (segundos UTC), o, h, l, c y opcional v. Rechaza filas incoherentes."""
    f = frame.copy()
    if "v" not in f:
        f["v"] = 0.0
    f = f[["ts", "o", "h", "l", "c", "v"]].dropna(subset=["ts", "o", "h", "l", "c"])
    f["v"] = f["v"].fillna(0.0)
    f = f.drop_duplicates("ts", keep="last").sort_values("ts")
    p = f[["o", "h", "l", "c"]]
    # WTI cotizó en negativo en abril de 2020: se admite el dato, pero los modelos logarítmicos lo rechazan luego.
    ok = (f["h"] + 1e-12 >= p.max(axis=1)) & (f["l"] - 1e-12 <= p.min(axis=1))
    bad = int((~ok).sum())
    if bad > 0.01 * len(f):
        raise ValueError(f"{bad} de {len(f)} velas son incoherentes (máximo menor que el mínimo o la apertura/cierre).")
    f = f[ok]
    recs = [{"symbol": symbol, "tf": tf, "source": source, "ts": int(r.ts), "o": float(r.o), "h": float(r.h),
             "l": float(r.l), "c": float(r.c), "v": float(r.v)} for r in f.itertuples()]
    b = db.bars
    old = _stored(sa.select(b.c.ts, b.c.o, b.c.h, b.c.l, b.c.c, b.c.v).where(b.c.symbol == symbol, b.c.tf == tf, b.c.source == source))
    db.upsert(b, [r for r in recs if old.get(r["ts"]) != (r["o"], r["h"], r["l"], r["c"], r["v"])])
    n = len(recs)
    db.upsert(db.bar_sets, [{"symbol": symbol, "tf": tf, "source": source, "quality": quality,
                             "volume_kind": volume_kind, "note": note, "updated_at": time.time()}])
    return n


def available(symbol: str | None = None) -> list[dict]:
    b = db.bars
    q = sa.select(b.c.symbol, b.c.tf, b.c.source, sa.func.count().label("bars"), sa.func.min(b.c.ts).label("first_ts"),
                  sa.func.max(b.c.ts).label("last_ts")).group_by(b.c.symbol, b.c.tf, b.c.source)
    if symbol:
        q = q.where(b.c.symbol == symbol)
    meta = {(m["symbol"], m["tf"], m["source"]): m for m in db.rows(sa.select(db.bar_sets))}
    out = []
    for r in db.rows(q):
        m = meta.get((r["symbol"], r["tf"], r["source"]), {})
        out.append({**r, "quality": m.get("quality"), "volume_kind": m.get("volume_kind"),
                    "updated_at": m.get("updated_at"), "freshness": freshness(r["tf"], r["last_ts"], time.time())})
    return out


class NoData(ValueError):
    pass


def load(symbol: str, tf: str = "1d", source: str | None = None, start: int | None = None, end: int | None = None,
         limit: int | None = None) -> Series:
    symbol = instruments.get(symbol).symbol
    sets = {m["source"]: m for m in db.rows(
        sa.select(db.bar_sets).where(db.bar_sets.c.symbol == symbol, db.bar_sets.c.tf == tf))}
    if source is None:
        source = next((s for s in PREFERENCE if s in sets), next(iter(sets), None))
    if source not in sets:
        raise NoData(f"No hay datos de {symbol} en {tf}" + (f" de {source}" if source else "") +
                     ". Actualice las fuentes o importe un CSV en Integraciones.")
    b = db.bars
    q = sa.select(b.c.ts, b.c.o, b.c.h, b.c.l, b.c.c, b.c.v).where(b.c.symbol == symbol, b.c.tf == tf, b.c.source == source)
    if start is not None:
        q = q.where(b.c.ts >= start)
    if end is not None:
        q = q.where(b.c.ts <= end)
    q = q.order_by(b.c.ts.desc() if limit else b.c.ts)
    if limit:
        q = q.limit(limit)
    with db.engine().connect() as cx:
        data = cx.execute(q).fetchall()
    if limit:
        data = data[::-1]
    a = np.array(data, dtype=float).reshape(-1, 6)
    m = sets[source]
    return Series(symbol, tf, source, m["quality"], m["volume_kind"], m["updated_at"], a[:, 0].astype(np.int64),
                  a[:, 1].copy(), a[:, 2].copy(), a[:, 3].copy(), a[:, 4].copy(), a[:, 5].copy(), m["note"] or "")


def quote_usd_series(inst: instruments.Instrument, s: Series) -> np.ndarray:
    """USD por unidad de cotización, alineado sin mirar al futuro (último valor conocido)."""
    if inst.quote == "USD":
        return np.ones(len(s))
    if inst.base == "USD":
        return 1.0 / s.c
    pair = instruments.conversion_pair(inst)
    fx = load(pair, "1d")
    # Un cierre diario fechado en D solo se conoce al terminar D: se usa el del día anterior.
    idx = np.searchsorted(fx.ts + 86400, s.ts, side="right") - 1
    if (idx < 0).any():
        if (idx < 0).all():
            raise NoData(f"No hay datos de {pair} para convertir {inst.symbol} a dólares.")
        idx = np.maximum(idx, 0)
    r = fx.c[idx]
    return r if pair.endswith("USD") else 1.0 / r


def rates_now() -> dict[str, float]:
    out = {}
    for p in ("EURUSD", "GBPUSD", "USDJPY", "USDCHF", "AUDUSD", "USDCAD", "NZDUSD"):
        try:
            out[p] = float(load(p, "1d", limit=1).c[-1])
        except (ValueError, IndexError):
            pass
    return out


def resample(s: Series, rule_seconds: int, tf: str) -> Series:
    b = (s.ts // rule_seconds) * rule_seconds
    if tf == "1w":  # semanas que empiezan en lunes (1970-01-01 fue jueves)
        b = ((s.ts + 3 * 86400) // 604800) * 604800 - 3 * 86400
    starts = np.flatnonzero(np.r_[True, b[1:] != b[:-1]])
    ends = np.r_[starts[1:], len(b)]
    return Series(s.symbol, tf, s.source, "ohlc" if s.quality == "ohlc" else "reference_close", s.volume_kind,
                  s.updated_at, b[starts], s.o[starts], np.maximum.reduceat(s.h, starts),
                  np.minimum.reduceat(s.l, starts), s.c[ends - 1], np.add.reduceat(s.v, starts), s.note)


def macro(series_id: str) -> tuple[dict, np.ndarray, np.ndarray]:
    m = db.one(sa.select(db.macro_series).where(db.macro_series.c.id == series_id))
    if not m:
        raise NoData(f"No hay datos de la serie {series_id}. Actualice FRED en Integraciones.")
    return m, *_macro_obs(str(db.engine().url), series_id, m["updated_at"])


@lru_cache(maxsize=256)
def _macro_obs(url: str, series_id: str, version: float) -> tuple[np.ndarray, np.ndarray]:
    """La fecha de actualización forma parte de la clave: al guardar datos nuevos, la copia anterior deja de usarse."""
    o = db.macro_obs
    with db.engine().connect() as cx:
        d = cx.execute(sa.select(o.c.ts, o.c.value).where(o.c.series_id == series_id).order_by(o.c.ts)).fetchall()
    ts, v = np.fromiter((r[0] for r in d), np.int64, len(d)), np.fromiter((r[1] for r in d), float, len(d))
    ts.flags.writeable = v.flags.writeable = False  # se comparten entre peticiones
    return ts, v


def save_macro(series_id: str, source: str, title: str, units: str, freq: str, grp: str, ts, values) -> int:
    recs = [{"series_id": series_id, "ts": int(t), "value": float(v)} for t, v in zip(ts, values) if v == v]
    o = db.macro_obs
    old = _stored(sa.select(o.c.ts, o.c.value).where(o.c.series_id == series_id))
    db.upsert(o, [r for r in recs if old.get(r["ts"]) != (r["value"],)])  # solo lo nuevo o revisado
    n = len(recs)
    db.upsert(db.macro_series, [{"id": series_id, "source": source, "title": title, "units": units, "freq": freq,
                                 "grp": grp, "updated_at": time.time()}])
    return n
