"""API HTTP. Todo exige sesión salvo el estado inicial, el acceso y el webhook con dirección secreta."""
from __future__ import annotations

import hmac
import json
import logging
import os
import secrets as pysecrets
import shutil
import sqlite3
import tempfile
import time
from contextlib import asynccontextmanager
from typing import Annotated, Any, Literal

import numpy as np
import sqlalchemy as sa
from fastapi import Depends, FastAPI, File, Form, HTTPException, Request, Response, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse, PlainTextResponse, StreamingResponse
from pydantic import BaseModel, Field
from starlette.background import BackgroundTask

from .. import __version__, config, db, instruments, integrations, jobs, library, paper, predict, reports, scheduler, security, tools
from ..agents import atlas
from ..agents.roster import AGENTS
from ..data import providers, store
from ..quant import indicators as ind, lab
from ..strategy import spec as sp
from ..util import clean

log = logging.getLogger("atlas.api")
COOKIE = "atlas_session"
LOOPBACK = {"127.0.0.1", "::1", "testclient"}
STARTED = time.time()


@asynccontextmanager
async def lifespan(_: FastAPI):
    db.engine()
    jobs.recover()
    if not db.one(sa.select(db.users.c.id).limit(1)):
        log.warning("Primer uso. Código de configuración (solo se pide desde otro equipo): %s", "el de ATLAS_SETUP_CODE" if len(config.SETUP_CODE) >= 8 else setup_code())
    scheduler.start()
    yield
    scheduler.stop()


app = FastAPI(title="ATLAS QUANT", version=__version__, docs_url=None, redoc_url=None, openapi_url=None, lifespan=lifespan)


def J(o: Any, status: int = 200) -> JSONResponse:
    return JSONResponse(clean(o), status)


CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; frame-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
# Página aislada donde corre Python en el navegador: origen opaco, sin acceso a la sesión ni a la API.
SANDBOX_CSP = "sandbox allow-scripts; default-src 'none'; script-src {o} https://cdn.jsdelivr.net blob: 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval'; worker-src blob:; connect-src {o}/pyodide/ https://cdn.jsdelivr.net; frame-ancestors 'self'"


def _ip(req: Request) -> str:
    h = req.headers.get(config.IP_HEADER, "") if config.IP_HEADER else ""
    return h.split(",")[0].strip()[:45] or (req.client.host if req.client else "?")


@app.middleware("http")
async def guard(req: Request, call_next):
    p = req.url.path
    if p.startswith("/api/"):
        ip = _ip(req)
        if not security.limiter.allow(f"ip:{ip}", 900, 60):
            return J({"detail": "Demasiadas solicitudes. Espere un minuto."}, 429)
        if int(req.headers.get("content-length") or 0) > 60_000_000:
            return J({"detail": "Archivo demasiado grande."}, 413)
        if req.method not in ("GET", "HEAD") and not p.startswith("/api/hooks/tradingview/"):
            # Un formulario de otro sitio no puede añadir esta cabecera: evita peticiones falsificadas.
            if req.headers.get("x-atlas") != "1":
                return J({"detail": "Petición no permitida."}, 403)
            o = req.headers.get("origin")
            if o and o.split("://")[-1] != req.headers.get("host"):
                return J({"detail": "Origen no permitido."}, 403)
    r: Response = await call_next(req)
    h = r.headers
    h["X-Content-Type-Options"], h["Referrer-Policy"] = "nosniff", "no-referrer"
    if p.startswith("/sandbox"):
        h["Content-Security-Policy"] = SANDBOX_CSP.format(o=f"{req.url.scheme if not config.HTTPS_ONLY else 'https'}://{req.headers.get('host', '')}")
    else:
        h["Content-Security-Policy"], h["X-Frame-Options"] = CSP, "DENY"
    h["Permissions-Policy"] = "camera=(), geolocation=(), microphone=(self)"
    if p.startswith("/pyodide/"):
        h["Access-Control-Allow-Origin"] = "*"
        h["Cache-Control"] = "public, max-age=86400"
    if p.startswith("/api/"):
        h["Cache-Control"] = "no-store"
    if config.HTTPS_ONLY:
        h["Strict-Transport-Security"] = "max-age=31536000"
    return r


@app.exception_handler(ValueError)
async def _ve(_, e):
    return J({"detail": str(e)}, 422)


@app.exception_handler(RuntimeError)
async def _re(_, e):
    return J({"detail": str(e)}, 502)


@app.exception_handler(RequestValidationError)
async def _rv(_, e):
    return J({"detail": "; ".join(f"{'.'.join(str(x) for x in x['loc'][1:])}: {x['msg']}" for x in e.errors()[:5])}, 422)


@app.exception_handler(Exception)
async def _ex(req, e):
    log.exception("Error en %s", req.url.path)
    return J({"detail": "Error interno. Quedó registrado en el servidor."}, 500)


# --- Sesión ---------------------------------------------------------------------------------------
def user(req: Request) -> dict:
    u = security.session_user(req.cookies.get(COOKIE))
    if not u:
        raise HTTPException(401, "Inicie sesión.")
    return u


def role(min_role: str):
    def dep(u: Annotated[dict, Depends(user)]) -> dict:
        if security.ROLES[u["role"]] < security.ROLES[min_role]:
            raise HTTPException(403, "Su cuenta no tiene permiso para esto.")
        return u
    return dep


U = Annotated[dict, Depends(user)]
A = Annotated[dict, Depends(role("analyst"))]
OW = Annotated[dict, Depends(role("owner"))]


def setup_code() -> str:
    if len(config.SETUP_CODE) >= 8:
        return config.SETUP_CODE
    f = config.DATA_DIR / "setup.code"
    if not f.exists():
        fd = os.open(f, os.O_WRONLY | os.O_CREAT, 0o600)
        os.write(fd, pysecrets.token_hex(4).encode())
        os.close(fd)
    return f.read_text()


def _local(req: Request) -> bool:
    return bool(req.client and req.client.host in LOOPBACK and not req.headers.get("x-forwarded-for") and not req.headers.get("forwarded"))


def _login(req: Request, res: Response, uid: str) -> None:
    t = security.create_session(uid, _ip(req), req.headers.get("user-agent", ""))
    res.set_cookie(COOKIE, t, max_age=config.SESSION_HOURS * 3600, httponly=True, samesite="strict", secure=config.HTTPS_ONLY, path="/")


class Cred(BaseModel):
    email: str = Field(min_length=3, max_length=200, pattern=r"^[^@\s]+@[^@\s]+$")
    password: str = Field(min_length=1, max_length=200)


class NewUser(Cred):
    name: str = Field(min_length=1, max_length=120)
    password: str = Field(min_length=10, max_length=200)
    role: Literal["viewer", "analyst", "owner"] = "analyst"
    code: str = ""


def _add_user(b: NewUser, r: str) -> str:
    uid, em = db.new_id(), b.email.strip().lower()
    if db.one(sa.select(db.users.c.id).where(db.users.c.email == em)):
        raise ValueError("Ese correo ya existe.")
    db.run(db.users.insert().values(id=uid, email=em, name=b.name.strip(), role=r, pw_hash=security.hash_password(b.password), created_at=time.time(), active=True))
    return uid


@app.get("/api/session")
def session(req: Request):
    u = security.session_user(req.cookies.get(COOKIE))
    empty = u is None and db.one(sa.select(db.users.c.id).limit(1)) is None
    return {"user": u, "needs_setup": empty, "needs_code": empty and not _local(req), "ai": bool(atlas.key()) if u else None, "version": __version__}


@app.post("/api/setup")
def setup(b: NewUser, req: Request, res: Response):
    if not security.limiter.allow("setup", 10, 600):
        raise HTTPException(429, "Demasiados intentos.")
    if db.one(sa.select(db.users.c.id).limit(1)):
        raise HTTPException(409, "La plataforma ya está configurada.")
    if not _local(req) and not hmac.compare_digest(b.code.strip().encode(), setup_code().encode()):
        raise HTTPException(403, "El código de configuración no es correcto. Es el que eligió al publicar la app; si no eligió ninguno, está en el registro del servidor.")
    uid = _add_user(b, "owner")
    (config.DATA_DIR / "setup.code").unlink(missing_ok=True)
    security.audit("setup", {}, uid)
    _login(req, res, uid)
    return {"ok": True}


@app.post("/api/login")
def login(b: Cred, req: Request, res: Response):
    ip, em = _ip(req), b.email.strip().lower()
    if not security.limiter.allow(f"login:{ip}", 20, 900) or not security.limiter.allow(f"login:{em}", 8, 900):
        raise HTTPException(429, "Demasiados intentos. Espere 15 minutos.")
    u = db.one(sa.select(db.users).where(db.users.c.email == em, db.users.c.active.is_(True)))
    if not u:
        security.dummy_verify(b.password)
    if not u or not security.verify_password(b.password, u["pw_hash"]):
        security.audit("login_failed", {}, u and u["id"], ip)
        raise HTTPException(401, "Correo o contraseña incorrectos.")
    security.audit("login", {}, u["id"], ip)
    _login(req, res, u["id"])
    return {"ok": True}


@app.post("/api/logout")
def logout(req: Request, res: Response):
    if t := req.cookies.get(COOKIE):
        security.end_session(t)
    res.delete_cookie(COOKIE, path="/")
    return {"ok": True}


class Pw(BaseModel):
    current: str
    new: str = Field(min_length=10, max_length=200)


@app.post("/api/password")
def password(b: Pw, u: U, req: Request, res: Response):
    if not security.limiter.allow(f"pw:{u['id']}", 8, 900):
        raise HTTPException(429, "Demasiados intentos.")
    if not security.verify_password(b.current, db.one(sa.select(db.users.c.pw_hash).where(db.users.c.id == u["id"]))["pw_hash"]):
        raise HTTPException(403, "La contraseña actual no es correcta.")
    db.run(db.users.update().where(db.users.c.id == u["id"]).values(pw_hash=security.hash_password(b.new)))
    db.run(db.sessions.delete().where(db.sessions.c.user_id == u["id"]))
    security.audit("password_changed", {}, u["id"])
    _login(req, res, u["id"])
    return {"ok": True}


@app.get("/api/users")
def users(_: OW):
    c = db.users.c
    return db.rows(sa.select(c.id, c.email, c.name, c.role, c.active, c.created_at).order_by(c.created_at))


@app.post("/api/users")
def add_user(b: NewUser, u: OW):
    uid = _add_user(b, b.role)
    security.audit("user_added", {"id": uid, "role": b.role}, u["id"])
    return {"id": uid}


@app.delete("/api/users/{uid}")
def off_user(uid: str, u: OW):
    if uid == u["id"]:
        raise ValueError("No puede desactivar su propia cuenta.")
    db.run(db.users.update().where(db.users.c.id == uid).values(active=False))
    db.run(db.sessions.delete().where(db.sessions.c.user_id == uid))
    security.audit("user_disabled", {"id": uid}, u["id"])
    return {"ok": True}


# --- Mercado --------------------------------------------------------------------------------------
@app.get("/api/instruments")
def insts(_: U):
    have: dict[str, list] = {}
    for a in store.available():
        have.setdefault(a["symbol"], []).append(a)
    return J([{**instruments.public(i), "data": have.get(i.symbol, [])} for i in instruments.ALL_INSTRUMENTS.values()])


@app.get("/api/watch")
def watch(_: U):
    """Último precio y cambio de cada activo con datos diarios."""
    out = []
    for sym in {a["symbol"] for a in store.available() if a["tf"] == "1d"}:
        s = store.load(sym, "1d", limit=61)
        if len(s) > 1:
            out.append({"symbol": sym, "price": s.c[-1], "ts": s.ts[-1], "source": s.source, "d1": s.c[-1] / s.c[-2] - 1 if s.c[-2] else 0, "spark": s.c})
    return J(out)


FROM = {"5m": "1m", "15m": "5m", "30m": "15m", "1h": "30m", "4h": "1h", "1d": "4h", "1w": "1d"}


def series(symbol: str, tf: str, source: str | None = None, limit: int | None = None) -> store.Series:
    """Si no existe la temporalidad, la construye desde la inmediata inferior disponible."""
    if tf not in store.TF_SECONDS:
        raise ValueError("Temporalidad no válida.")
    try:
        return store.load(symbol, tf, source, limit=limit)
    except store.NoData as e:
        lo = tf
        while lo in FROM:
            lo = FROM[lo]
            try:
                s = store.load(symbol, lo, source, limit=limit and min(limit * store.TF_SECONDS[tf] // store.TF_SECONDS[lo] + 10, 400_000))
            except store.NoData:
                continue
            return store.resample(s, store.TF_SECONDS[tf], tf)
        raise e


@app.get("/api/bars")
def bars(_: U, symbol: str, tf: str = "1d", source: str | None = None, limit: int = 3000, style: str = "candles", ind_: str = "", brick: float = 0):
    s = series(symbol, tf, source, min(max(limit, 10), 20000))
    o, h, l, c = s.o, s.h, s.l, s.c  # noqa: E741
    out: dict = {"meta": s.meta(), "ts": s.ts, "v": s.v if s.volume_kind != "none" else None, "atr": ind.atr(s.h, s.l, s.c, 14)[-1] if len(s) > 15 else None}
    if style == "heikin":
        o, h, l, c = ind.heikin_ashi(o, h, l, c)  # noqa: E741
    if style == "renko":
        a = out["atr"]
        b = brick or float(f"{a:.2g}")
        r = ind.renko(s.ts, s.c, b)
        out |= {"ts": [x["ts"] for x in r], "brick": b, "v": None}
        o, c = [x["o"] for x in r], [x["c"] for x in r]
        h, l = [max(x, y) for x, y in zip(o, c)], [min(x, y) for x, y in zip(o, c)]  # noqa: E741
    out |= {"o": o, "h": h, "l": l, "c": c, "indicators": []}
    if style != "renko":
        for k in [x for x in ind_.split(";") if x][:12]:
            name, _, ps = k.partition(":")
            if name not in ind.REGISTRY:
                raise ValueError(f"Indicador desconocido: {name}")
            pr = {a: float(b) for a, b in (q.split("=") for q in ps.split(",") if q)}
            out["indicators"].append({"key": k, "type": name, "outputs": ind.compute(name, s, pr)})
    return J(out)


@app.get("/api/indicators")
def indicators(_: U):
    return {k: {"outputs": v[0], "params": v[1]} for k, v in ind.REGISTRY.items()}


@app.get("/api/sessions")
def sess(_: U):
    return {k: {"name": sp.SESSION_NAMES[k], "tz": str(v[0]), "start": v[1], "end": v[2]} for k, v in sp.SESSIONS.items()}


@app.get("/api/levels")
def levels(_: U, symbol: str, tf: str = "1d", source: str | None = None):
    s = series(symbol, tf, source, 500)
    st = ind.structure(s.h, s.l)
    return J({"levels": ind.levels(s.h, s.l, s.c), "trend": st["trend"]})


@app.get("/api/drawings")
def get_draw(_: U, symbol: str):
    r = db.one(sa.select(db.drawings.c["items"]).where(db.drawings.c.symbol == instruments.get(symbol).symbol, db.drawings.c.tf == "*"))
    return r["items"] if r else []


@app.put("/api/drawings")
def put_draw(_: A, symbol: str, items: list[dict]):
    if len(items) > 500 or len(json.dumps(items)) > 400_000:
        raise ValueError("Demasiados dibujos.")
    db.upsert(db.drawings, [{"symbol": instruments.get(symbol).symbol, "tf": "*", "items": items, "updated_at": time.time()}])
    return {"ok": True}


class Alert(BaseModel):
    symbol: str
    condition: Literal["above", "below"]
    level: float
    note: str = Field("", max_length=300)


@app.get("/api/alerts")
def alerts(_: U):
    return db.rows(sa.select(db.alerts).order_by(db.alerts.c.created_at.desc()).limit(200))


@app.post("/api/alerts")
def add_alert(b: Alert, _: A):
    aid = db.new_id()
    db.run(db.alerts.insert().values(id=aid, symbol=instruments.get(b.symbol).symbol, condition=b.condition, level=b.level, note=b.note, status="activa", created_at=time.time()))
    return {"id": aid}


@app.delete("/api/alerts/{aid}")
def del_alert(aid: str, _: A):
    db.run(db.alerts.delete().where(db.alerts.c.id == aid))
    return {"ok": True}


# --- Preferencias (solo claves conocidas) -----------------------------------------------------------
PREFS = {"watchlist": list, "layout": dict, "auto_sync": bool, "llm_daily_usd": (int, float)}


@app.get("/api/prefs")
def prefs(_: U):
    return {"watchlist": db.get_setting("watchlist", ["EURUSD", "GBPUSD", "USDJPY", "SP500", "NASDAQ100", "VIX"]), "layout": db.get_setting("layout", {}), "auto_sync": db.get_setting("auto_sync", True),
            "llm_daily_usd": atlas.budget(), "llm_spent_today": atlas.spent_today()}


@app.put("/api/prefs/{key}")
def set_pref(key: str, body: dict, u: A):
    v = body.get("value")
    if key not in PREFS or not isinstance(v, PREFS[key]) or len(json.dumps(v)) > 50_000:
        raise ValueError("Preferencia no válida.")
    if key in ("auto_sync", "llm_daily_usd"):
        if u["role"] != "owner":
            raise HTTPException(403, "Solo el propietario puede cambiar esto.")
        if key == "llm_daily_usd" and not 0 <= v <= 1000:
            raise ValueError("El límite debe estar entre 0 y 1000 USD.")
        security.audit("pref_changed", {"key": key, "value": v}, u["id"])
    if key == "watchlist":
        v = [instruments.get(s).symbol for s in v[:60]]
    db.set_setting(key, v)
    return {"ok": True}


# --- Herramientas, agentes e investigaciones --------------------------------------------------------
@app.get("/api/tools")
def tool_list(_: U):
    return [{"name": t.name, "agent": t.agent, "title": t.title, "description": t.description if t.name not in ("lab_model", "draft_strategy") else "", "schema": t.schema, "store": t.store, "office": t.office} for t in tools.TOOLS.values()]


@app.get("/api/view/{name}")
def view(name: str, _: U, req: Request):
    """Lectura directa para las pantallas; no cuenta como trabajo de un agente."""
    t = tools.TOOLS.get(name)
    if not t or t.store or name in ("remember", "draft_strategy", "propose_paper_order"):
        raise HTTPException(404, "No existe.")
    a: dict = dict(req.query_params)
    for k, v in a.items():
        ty = t.schema["properties"].get(k, {}).get("type")
        a[k] = int(v) if ty == "integer" else float(v) if ty == "number" else v
    r = t.fn(tools.check_args(t, a), tools.nop)
    return J({**r, "summary_text": t.summary(r)})


@app.post("/api/run/{name}")
def run_tool(name: str, args: dict, u: A):
    t = tools.TOOLS.get(name)
    if not t or name == "remember":
        raise HTTPException(404, "No existe.")
    if not security.limiter.allow(f"run:{u['id']}", 60, 60):
        raise HTTPException(429, "Demasiados trabajos seguidos.")
    if db.one(sa.select(sa.func.count().label("n")).where(db.jobs.c.status == "en cola"))["n"] > 50:
        raise HTTPException(429, "La cola está llena. Espere a que terminen los trabajos.")
    if t.store:
        return {"job_id": tools.enqueue(name, args, u["name"] or "usuario")}
    return J({"result": tools.call(name, args, u["name"] or "usuario")})


@app.get("/api/jobs")
def job_list(_: U, agent: str | None = None, limit: int = 60):
    q = sa.select(db.jobs).order_by(db.jobs.c.created_at.desc()).limit(min(limit, 300))
    return db.rows(q.where(db.jobs.c.agent == agent) if agent else q)


@app.get("/api/jobs/{jid}")
def job(jid: str, _: U):
    r = jobs.get(jid)
    if not r:
        raise HTTPException(404, "No existe.")
    return r


@app.get("/api/agents")
def agents(_: U):
    q = db.jobs
    cnt = {r["agent"]: r for r in db.rows(sa.select(q.c.agent, sa.func.count().label("total"), sa.func.sum(sa.case((q.c.status == "fallido", 1), else_=0)).label("failed"),
                                                     sa.func.avg(q.c.finished_at - q.c.started_at).label("avg_s")).group_by(q.c.agent))}
    act = db.rows(sa.select(q).where(q.c.status.in_(["en curso", "en cola"])).order_by(q.c.created_at))
    out = []
    for i, n, a, d in AGENTS:
        out.append({"id": i, "name": n, "area": a, "role": d, "stats": cnt.get(i), "active": [x for x in act if x["agent"] == i], "last": db.one(sa.select(q).where(q.c.agent == i).order_by(q.c.created_at.desc()).limit(1)),
                    "tools": [{"name": t.name, "title": t.title, "description": t.description if t.name != "lab_model" else "Ejecuta cualquiera de los modelos del Quant Lab.", "schema": t.schema, "office": t.office} for t in tools.TOOLS.values() if t.agent == i]})
    return J(out)


@app.get("/api/runs")
def runs(_: U, kind: str | None = None, limit: int = 60):
    r = db.runs.c
    q = sa.select(r.id, r.kind, r.title, r.params, r.data_hash, r.engine_version, r.created_at).order_by(r.created_at.desc()).limit(min(limit, 300))
    return db.rows(q.where(r.kind.in_(kind.split(","))) if kind else q)


@app.get("/api/runs/{rid}")
def run_get(rid: str, _: U):
    r = db.one(sa.select(db.runs).where(db.runs.c.id == rid))
    if not r:
        raise HTTPException(404, "No existe.")
    return r


@app.delete("/api/runs/{rid}")
def run_del(rid: str, u: A):
    db.run(db.runs.delete().where(db.runs.c.id == rid))
    security.audit("run_deleted", {"id": rid}, u["id"])
    return {"ok": True}


@app.get("/api/lab")
def lab_cards(_: U):
    return J([m.card() for m in lab.REG.values()])


@app.get("/api/predictions")
def preds(_: U):
    predict.resolve()
    return J({"rows": [{**p, "valid": predict.verify(p)} for p in db.rows(sa.select(db.predictions).order_by(db.predictions.c.created_at.desc()).limit(200))], "scorecard": predict.scorecard()})


# --- Estrategias ------------------------------------------------------------------------------------
class Strat(BaseModel):
    spec: dict
    note: str = Field("", max_length=2000)


@app.get("/api/strategies")
def strats(_: U):
    return J(library.listing())


@app.get("/api/strategies/templates")
def templates(_: U):
    return library.TEMPLATES


@app.post("/api/strategies/check")
def strat_check(b: Strat, _: U):
    m = library.parse(b.spec)
    return {"spec": m.model_dump(), "issues": sp.review(m), "description": sp.describe(m)}


@app.post("/api/strategies")
def strat_new(b: Strat, u: A):
    r = library.create(b.spec, u["id"], b.note or "Primera versión")
    security.audit("strategy_created", {"id": r["id"]}, u["id"])
    return J(r)


@app.post("/api/strategies/{sid}/versions")
def strat_rev(sid: str, b: Strat, u: A):
    r = library.revise(sid, b.spec, b.note, u["id"])
    security.audit("strategy_revised", {"id": sid, "version": r["active_version"]}, u["id"])
    return J(r)


@app.post("/api/strategies/{sid}/activate/{v}")
def strat_act(sid: str, v: int, u: A):
    r = library.activate(sid, v)
    security.audit("strategy_version_activated", {"id": sid, "version": v}, u["id"])
    return J(r)


@app.delete("/api/strategies/{sid}")
def strat_del(sid: str, u: A):
    db.run(db.strategies.update().where(db.strategies.c.id == sid).values(archived=True))
    security.audit("strategy_archived", {"id": sid}, u["id"])
    return {"ok": True}


# --- Señales externas -------------------------------------------------------------------------------
@app.get("/api/signals")
def signals(_: U):
    return db.rows(sa.select(db.signals).order_by(db.signals.c.created_at.desc()).limit(200))


@app.post("/api/hooks/tradingview/{token}")
async def tv_hook(token: str, req: Request):
    if not security.limiter.allow("hook", 60, 60):
        raise HTTPException(429, "Demasiadas alertas.")
    want = security.get_secret("TRADINGVIEW_HOOK")
    if not want or not hmac.compare_digest(token.encode(), want.encode()):
        raise HTTPException(404, "No existe.")
    raw = (await req.body())[:8000].decode("utf-8", "replace")
    try:
        d = json.loads(raw)
    except ValueError:
        d = {"message": raw}
    d = d if isinstance(d, dict) else {"message": raw}
    try:
        sym = instruments.get(str(d.get("symbol") or d.get("ticker") or "").split(":")[-1].rstrip("!0123456789") or "?").symbol
    except ValueError:
        sym = None
    now = time.time()
    db.run(db.signals.insert().values(id=db.new_id(), created_at=now, symbol=sym, origin="TradingView", state="pendiente", payload={str(k)[:60]: v if isinstance(v, (int, float, bool)) else str(v)[:1000] for k, v in list(d.items())[:30]}, expires_at=now + 86400))
    return {"ok": True}


@app.post("/api/hooks/rotate")
def tv_rotate(u: OW):
    t = pysecrets.token_urlsafe(24)
    security.put_secret("TRADINGVIEW_HOOK", t)
    security.audit("webhook_rotated", {}, u["id"])
    return {"path": f"/api/hooks/tradingview/{t}"}


# --- Paper Trading y riesgo ---------------------------------------------------------------------------
class Order(BaseModel):
    symbol: str
    side: Literal["long", "short"]
    type: Literal["market", "limit", "stop"]
    stop: float
    target: float | None = None
    price: float | None = None
    qty: float | None = None
    tf: str = "1d"
    source: str | None = None
    strategy_id: str | None = None
    note: str = Field("", max_length=2000)

    def kw(self):
        d = self.model_dump()
        return {k: d[k] for k in ("symbol", "side", "stop", "target", "price", "qty", "tf", "source")} | {"type_": d["type"]}


@app.get("/api/paper")
def paper_get(_: U):
    return J({"account": paper.account(), "orders": db.rows(sa.select(db.orders).order_by(db.orders.c.created_at.desc()).limit(200)),
              "trades": db.rows(sa.select(db.trades).order_by(db.trades.c.entry_ts.desc()).limit(500))})


@app.post("/api/paper/preview")
def paper_prev(b: Order, _: U):
    return J(paper.preview(**b.kw()))


@app.post("/api/paper/orders")
def paper_place(b: Order, u: A):
    r = paper.place(strategy_id=b.strategy_id, note=b.note, **b.kw())
    security.audit("paper_order", {"id": r["id"], "symbol": r["symbol"], "side": r["side"], "qty": r["qty"]}, u["id"])
    return J(r)


@app.delete("/api/paper/orders/{oid}")
def paper_cancel(oid: str, _: A):
    if not paper.cancel(oid):
        raise ValueError("La orden ya no está pendiente.")
    return {"ok": True}


@app.post("/api/paper/trades/{tid}/close")
def paper_close(tid: str, _: A):
    if not paper.request_close(tid):
        raise ValueError("La operación ya no está abierta.")
    return {"ok": True}


class Jr(BaseModel):
    followed_rules: bool | None = None
    emotion: str = Field("", max_length=200)
    errors: list[Annotated[str, Field(max_length=80)]] = Field([], max_length=20)
    lesson: str = Field("", max_length=4000)


@app.put("/api/paper/trades/{tid}/journal")
def journal_put(tid: str, b: Jr, _: A):
    if not db.run(db.trades.update().where(db.trades.c.id == tid).values(journal=b.model_dump())):
        raise HTTPException(404, "No existe.")
    return {"ok": True}


@app.get("/api/paper/trades.csv")
def trades_csv(_: U):
    return PlainTextResponse(reports.trades_csv(), media_type="text/csv", headers={"Content-Disposition": "attachment; filename=atlas-operaciones.csv"})


@app.put("/api/risk")
def risk_put(b: dict, u: A):
    r = paper.set_rules(b)
    security.audit("risk_rules", b, u["id"])
    return r


@app.post("/api/risk/kill")
def kill(u: A):
    """Emergencia: bloquea órdenes nuevas, cancela las pendientes y pide el cierre de todo."""
    paper.set_rules({"kill_switch": True})
    o = [x["id"] for x in db.rows(sa.select(db.orders.c.id).where(db.orders.c.status == "pendiente"))]
    t = [x["id"] for x in db.rows(sa.select(db.trades.c.id).where(db.trades.c.status == "abierta"))]
    n = {"cancelled": sum(paper.cancel(x) for x in o), "closing": sum(paper.request_close(x) for x in t)}
    security.audit("kill_switch", n, u["id"])
    return n


# --- Economía, noticias e investigación -----------------------------------------------------------------
@app.get("/api/macro/{sid}")
def macro(sid: str, _: U, years: float = 10):
    m, t, v = store.macro(sid)
    k = t >= time.time() - years * 365.25 * 86400
    t, v = t[k], v[k]
    if len(t) > 1500:
        i = np.unique(np.linspace(0, len(t) - 1, 1500).astype(int))
        t, v = t[i], v[i]
    return J({"meta": m, "ts": t, "values": v})


@app.get("/api/events")
def events(_: U):
    return db.rows(sa.select(db.events).where(db.events.c.ts >= time.time() - 7 * 86400).order_by(db.events.c.ts).limit(200))


@app.get("/api/papers")
def papers(_: U, saved: bool = False):
    q = sa.select(db.papers).order_by(db.papers.c.fetched_at.desc()).limit(200)
    return db.rows(q.where(db.papers.c.status != "nuevo") if saved else q)


class Rev(BaseModel):
    status: Literal["nuevo", "en estudio", "replicado", "descartado"]
    review: dict[str, Annotated[str, Field(max_length=4000)]] = {}


@app.put("/api/papers")
def paper_review(pid: str, b: Rev, _: A):
    if not db.run(db.papers.update().where(db.papers.c.id == pid).values(status=b.status, review=b.review)):
        raise HTTPException(404, "No existe.")
    return {"ok": True}


# --- Atlas ------------------------------------------------------------------------------------------------
CV = db.conversations


def _conv(cid: str, u: dict) -> None:
    if not db.one(sa.select(CV.c.id).where(CV.c.id == cid, CV.c.user_id == u["id"])):
        raise HTTPException(404, "No existe.")


@app.get("/api/conversations")
def convs(u: U):
    return db.rows(sa.select(CV).where(CV.c.user_id == u["id"]).order_by(CV.c.updated_at.desc()).limit(100))


@app.get("/api/conversations/{cid}")
def conv(cid: str, u: U):
    _conv(cid, u)
    out = []
    for m in atlas.history(cid):
        x = m["meta"] or {}
        out.append({"id": m["id"], "role": "tools" if x.get("hidden") else m["role"], "text": x.get("text", ""), "files": x.get("files"), "tools": x.get("tools"), "cards": x.get("cards"), "offline": x.get("offline", False), "created_at": m["created_at"]})
    return out


@app.delete("/api/conversations/{cid}")
def conv_del(cid: str, u: U):
    _conv(cid, u)
    db.run(db.messages.delete().where(db.messages.c.conversation_id == cid))
    db.run(CV.delete().where(CV.c.id == cid))
    return {"ok": True}


@app.post("/api/chat")
async def chat(u: A, text: Annotated[str, Form(min_length=1, max_length=20000)], conversation_id: Annotated[str, Form()] = "", screen: Annotated[str, Form(max_length=200)] = "", files: Annotated[list[UploadFile], File()] = []):  # noqa: B006
    if not security.limiter.allow(f"chat:{u['id']}", 20, 60):
        raise HTTPException(429, "Demasiados mensajes seguidos.")
    if len(files) > 5:
        raise ValueError("Adjunte como máximo 5 archivos.")
    data = [(f.filename or "archivo", await f.read(10_000_001)) for f in files]
    if conversation_id:
        _conv(conversation_id, u)
        cid = conversation_id
    else:
        cid = db.new_id()
        db.run(CV.insert().values(id=cid, user_id=u["id"], title=text[:80], created_at=time.time(), updated_at=time.time()))

    def gen():
        line = lambda e: "data: " + json.dumps(clean(e), ensure_ascii=False) + "\n\n"  # noqa: E731
        yield line({"type": "conversation", "id": cid})
        try:
            for e in atlas.respond(cid, text, data, screen):
                yield line(e)
        except (ValueError, RuntimeError) as e:
            yield line({"type": "error", "detail": str(e)})
        except Exception:  # noqa: BLE001
            log.exception("Fallo en la conversación")
            yield line({"type": "error", "detail": "Error interno. Quedó registrado en el servidor."})
    return StreamingResponse(gen(), media_type="text/event-stream", headers={"X-Accel-Buffering": "no"})


class Mem(BaseModel):
    kind: Literal["preferencia", "objetivo", "decisión", "aprendizaje"]
    text: str = Field(min_length=1, max_length=1000)


@app.get("/api/memories")
def mems(_: U):
    return db.rows(sa.select(db.memories).order_by(db.memories.c.created_at.desc()))


@app.post("/api/memories")
def mem_add(b: Mem, _: A):
    mid = db.new_id()
    db.run(db.memories.insert().values(id=mid, kind=b.kind, text=b.text, created_at=time.time(), origin="usuario"))
    return {"id": mid}


@app.delete("/api/memories/{mid}")
def mem_del(mid: str, _: A):
    db.run(db.memories.delete().where(db.memories.c.id == mid))
    return {"ok": True}


# --- Integraciones ------------------------------------------------------------------------------------------
@app.get("/api/integrations")
def integ(_: U):
    return integrations.status()


class Sync(BaseModel):
    symbol: str | None = None
    tf: str = "1d"


@app.post("/api/integrations/{name}/sync")
def integ_sync(name: str, b: Sync, _: A):
    if not security.limiter.allow(f"sync:{name}", 12, 300):
        raise HTTPException(429, "Esa fuente se actualizó hace muy poco.")
    return J(scheduler.sync(name, b.symbol, b.tf))


class Key(BaseModel):
    value: str = Field(min_length=8, max_length=500, pattern=r"^[\x21-\x7e]+$")


@app.put("/api/keys/{name}")
def key_put(name: str, b: Key, u: OW):
    if name not in integrations.SECRETS:
        raise HTTPException(404, "No existe.")
    security.put_secret(name, b.value)
    security.audit("key_saved", {"name": name}, u["id"])
    return {"ok": True}


@app.delete("/api/keys/{name}")
def key_del(name: str, u: OW):
    if name not in integrations.SECRETS:
        raise HTTPException(404, "No existe.")
    security.delete_secret(name)
    security.audit("key_deleted", {"name": name}, u["id"])
    return {"ok": True}


@app.post("/api/import")
async def imp(u: A, file: UploadFile, symbol: Annotated[str, Form()], tf: Annotated[str, Form()], tz: Annotated[str, Form()] = "UTC"):
    if tf not in store.TF_SECONDS:
        raise ValueError("Temporalidad no válida.")
    r = await _thread(providers.import_csv, symbol, tf, await file.read(), tz)
    security.audit("data_imported", {"symbol": symbol, "tf": tf, "rows": r["rows"]}, u["id"])
    return J(r)


async def _thread(fn, *a):
    from starlette.concurrency import run_in_threadpool
    return await run_in_threadpool(fn, *a)


# --- Informes, estado y copias -------------------------------------------------------------------------------
@app.get("/api/report/{period}")
def report(period: str, _: U):
    return J(reports.build(period))


@app.get("/api/status")
def status(_: U):
    d = shutil.disk_usage(config.DATA_DIR)
    t0 = time.perf_counter()
    n = db.one(sa.select(sa.func.count().label("n")).select_from(db.bars))["n"]
    ms = (time.perf_counter() - t0) * 1000
    errs = db.rows(sa.select(db.jobs.c.tool, db.jobs.c.error, db.jobs.c.finished_at).where(db.jobs.c.status == "fallido").order_by(db.jobs.c.finished_at.desc()).limit(10))
    return J({"version": __version__, "uptime_s": time.time() - STARTED, "database": {"engine": db.engine().dialect.name, "bars": n, "query_ms": ms}, "disk_free_gb": d.free / 1e9,
              "scheduler": scheduler.state, "datasets": store.available(), "errors": errs, "ai": {"configured": bool(atlas.key()), "model": config.LLM_MODEL, "spent_today": atlas.spent_today(), "budget": atlas.budget()},
              "live_trading": config.LIVE_TRADING_ENABLED, "https": config.HTTPS_ONLY})


@app.get("/api/audit")
def audit_log(_: OW):
    return {"check": security.verify_audit(), "rows": db.rows(sa.select(db.audit).order_by(db.audit.c.seq.desc()).limit(200))}


@app.get("/api/backup")
def backup(u: OW):
    if db.engine().dialect.name != "sqlite":
        raise ValueError("Con PostgreSQL use pg_dump para las copias de seguridad.")
    fd, tmp = tempfile.mkstemp(suffix=".db", dir=config.DATA_DIR)
    os.close(fd)
    a, b = sqlite3.connect(db.engine().url.database), sqlite3.connect(tmp)
    with b:
        a.backup(b)
        b.execute("DELETE FROM sessions")
    a.close()
    b.close()
    security.audit("backup", {}, u["id"])
    return FileResponse(tmp, filename=time.strftime("atlas-%Y%m%d.db"), background=BackgroundTask(os.unlink, tmp))


@app.api_route("/api/{rest:path}", methods=["GET", "POST", "PUT", "DELETE"], include_in_schema=False)
def api_404(rest: str):
    raise HTTPException(404, "No existe.")


# --- Interfaz ---------------------------------------------------------------------------------------------------
@app.get("/{path:path}", include_in_schema=False)
def spa(path: str):
    root = config.FRONTEND_DIST.resolve()
    f = (root / path).resolve()
    if path and f.is_relative_to(root) and f.is_file():
        return FileResponse(f, headers={"Cache-Control": "public, max-age=31536000, immutable"} if path.startswith("assets/") else {})
    if not (root / "index.html").exists():
        return PlainTextResponse("La interfaz no está compilada. Ejecute: cd frontend && npm ci && npm run build", 503)
    return FileResponse(root / "index.html", headers={"Cache-Control": "no-cache"})
