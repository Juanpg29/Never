"""Sincronización periódica de fuentes y mantenimiento. Un fallo de una fuente no detiene a las demás."""
from __future__ import annotations

import logging
import threading
import time

import sqlalchemy as sa

from . import config, db, instruments, paper, predict, security
from .data import providers, store

log = logging.getLogger("atlas.scheduler")
EVERY = {"ecb": 6 * 3600, "fred": 12 * 3600, "fred_calendar": 24 * 3600, "cftc": 24 * 3600, "news": 3600}
state = {"running": False, "last_tick": None, "last_error": None, "sources": {}}
_stop, _busy = threading.Event(), threading.Lock()


def sync(name: str, symbol: str | None = None, tf: str = "1d") -> dict:
    """Actualiza una fuente y, si llegan datos, avanza simulación, alertas y predicciones."""
    if name in providers.GLOBAL_SYNC:
        r = providers.GLOBAL_SYNC[name]()
    elif name in providers.SYMBOL_SYNC:
        if tf not in store.TF_SECONDS:
            raise ValueError("Temporalidad no válida.")
        for s in ([instruments.get(symbol).symbol] if symbol else [i.symbol for i in instruments.CATALOG.values() if i.cls == "forex"]):
            r = providers.SYMBOL_SYNC[name](s, tf)
    else:
        raise ValueError("Esa fuente no se puede sincronizar.")
    settle()
    return r


def settle() -> dict:
    return {"paper": paper.process(), "predictions": predict.resolve()}


def tick() -> None:
    auto = db.get_setting("auto_sync", True)
    if not state["sources"]:  # tras un reinicio no se vuelve a descargar lo que aún está vigente
        state["sources"].update(db.get_setting("sync_state") or {})
    for name, every in EVERY.items():
        st = state["sources"].setdefault(name, {"next": 0.0})
        if not auto or time.time() < st["next"] or (name == "fred_calendar" and not security.get_secret("FRED_API_KEY")):
            continue
        try:
            st.update(next=time.time() + every, ok=True, detail=sync(name).get("detail"), at=time.time())
        except Exception as e:  # noqa: BLE001 - se muestra en el panel de estado
            st.update(next=time.time() + 3600, ok=False, detail=str(e)[:300], at=time.time())
        db.set_setting("sync_state", state["sources"])
    settle()
    # Solo se conservan 30 días de registro técnico de proveedores.
    db.run(sa.delete(db.provider_log).where(db.provider_log.c.ts < time.time() - 30 * 86400))


def _loop() -> None:
    while not _stop.is_set():
        try:
            tick()
            state["last_error"] = None
        except Exception as e:  # noqa: BLE001
            log.exception("Fallo en el planificador")
            state["last_error"] = f"{type(e).__name__}: {e}"[:300]
        state["last_tick"] = time.time()
        _stop.wait(60)
    state["running"] = False


def start() -> None:
    if config.SCHEDULER and _busy.acquire(blocking=False):
        _stop.clear()
        state["running"] = True
        threading.Thread(target=_loop, name="atlas-scheduler", daemon=True).start()


def stop() -> None:
    _stop.set()
    if _busy.locked():
        _busy.release()
