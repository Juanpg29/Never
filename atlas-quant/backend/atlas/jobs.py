"""Cola de trabajos persistente. Lo que muestra la oficina virtual sale de esta tabla y de ningún otro sitio."""
from __future__ import annotations

import logging
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from typing import Any, Callable

import sqlalchemy as sa

from . import __version__, config, db
from .util import clean

log = logging.getLogger("atlas.jobs")
_pool: ThreadPoolExecutor | None = None
_local = threading.local()


def recover() -> None:
    """Tras un reinicio, lo que estaba en marcha se marca como interrumpido en vez de quedar 'trabajando'."""
    db.run(db.jobs.update().where(db.jobs.c.status.in_(["en curso", "en cola"])).values(status="interrumpido", error="El servidor se reinició.", finished_at=time.time()))


def save_run(kind: str, title: str, params: dict, result: dict) -> str:
    rid, d = db.new_id(), result.get("data")
    h = d.get("data_hash") if isinstance(d, dict) else ",".join(x["data_hash"] for x in d)[:64] if isinstance(d, list) and d else None
    db.run(db.runs.insert().values(id=rid, kind=kind, title=title[:200], params=clean(params), data_hash=h, engine_version=__version__, result=clean(result), created_at=time.time()))
    return rid


def _create(agent, tool, title, params, by) -> str:
    jid = db.new_id()
    db.run(db.jobs.insert().values(id=jid, agent=agent, tool=tool, title=title[:200], params=clean(params), status="en cola", progress=0.0, requested_by=by, created_at=time.time()))
    return jid


def _progress(jid: str) -> Callable[[float], None]:
    last = [0.0]

    def f(x: float) -> None:
        if time.monotonic() - last[0] > .4 or x >= 1:
            last[0] = time.monotonic()
            db.run(db.jobs.update().where(db.jobs.c.id == jid).values(progress=float(x)))
    return f


def _run(jid: str, kind: str, title: str, params: dict, fn, summarize, store: bool) -> Any:
    J = db.jobs
    db.run(J.update().where(J.c.id == jid).values(status="en curso", started_at=time.time()))
    try:
        res = clean(fn(params, _progress(jid)))
        rid = save_run(kind, title, params, res) if store else None
        db.run(J.update().where(J.c.id == jid).values(status="terminado", progress=1.0, run_id=rid, summary=(summarize(res) or "")[:1500], finished_at=time.time()))
        return {**res, "run_id": rid} if rid else res
    except Exception as e:  # noqa: BLE001 - el fallo queda registrado y visible
        expected = isinstance(e, (ValueError, RuntimeError))
        if not expected:
            log.exception("Fallo en el trabajo %s (%s)", jid, kind)
        db.run(J.update().where(J.c.id == jid).values(status="fallido", error=(str(e) if expected else f"Error interno ({type(e).__name__}). Quedó registrado en el servidor.")[:1000], finished_at=time.time()))
        raise


def submit(agent, tool, title, params, fn, summarize, by="usuario", store=True) -> str:
    global _pool
    if _pool is None:
        _pool = ThreadPoolExecutor(config.WORKERS, thread_name_prefix="atlas")
    jid = _create(agent, tool, title, params, by)

    def go():
        try:
            _run(jid, tool, title, params, fn, summarize, store)
        except Exception:  # noqa: BLE001 - ya registrado en _run
            pass
    _pool.submit(go)
    return jid


def run_now(agent, tool, title, params, fn, summarize, by="atlas", store=True) -> Any:
    """Ejecuta en el hilo actual, pero deja el mismo rastro que un trabajo en cola."""
    return _run(_create(agent, tool, title, params, by), tool, title, params, fn, summarize, store)


def get(jid: str) -> dict | None:
    return db.one(sa.select(db.jobs).where(db.jobs.c.id == jid))
