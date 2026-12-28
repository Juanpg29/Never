"""Esquema y acceso a datos. SQLAlchemy Core: SQLite por defecto, PostgreSQL con ATLAS_DATABASE_URL."""
from __future__ import annotations

import json
import time
import uuid
from contextlib import contextmanager
from typing import Any, Iterable

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql, sqlite

from . import config

md = sa.MetaData()
J, S, T, F = sa.JSON, sa.String, sa.Text, sa.Float
I = sa.BigInteger  # noqa: E741


def C(*a, **k):
    return sa.Column(*a, **k)


schema_version = sa.Table("schema_version", md, C("version", sa.Integer, primary_key=True), C("applied_at", F))
users = sa.Table(
    "users", md, C("id", S(36), primary_key=True), C("email", S(200), unique=True, nullable=False),
    C("name", S(120)), C("role", S(20), nullable=False), C("pw_hash", S(300), nullable=False),
    C("created_at", F), C("active", sa.Boolean, default=True))
sessions = sa.Table(
    "sessions", md, C("token_hash", S(64), primary_key=True), C("user_id", S(36), index=True),
    C("created_at", F), C("expires_at", F), C("ip", S(64)), C("user_agent", S(300)))
audit = sa.Table(
    "audit", md, C("seq", sa.Integer, primary_key=True, autoincrement=True), C("ts", F), C("user_id", S(36)),
    C("action", S(80)), C("detail", J), C("ip", S(64)), C("prev_hash", S(64)), C("hash", S(64)))
secrets = sa.Table("secrets", md, C("name", S(80), primary_key=True), C("ciphertext", T), C("updated_at", F))
settings = sa.Table("settings", md, C("key", S(80), primary_key=True), C("value", J), C("updated_at", F))
bars = sa.Table(
    "bars", md, C("symbol", S(24), primary_key=True), C("tf", S(8), primary_key=True),
    C("source", S(24), primary_key=True), C("ts", I, primary_key=True),
    C("o", F), C("h", F), C("l", F), C("c", F), C("v", F))
bar_sets = sa.Table(
    "bar_sets", md, C("symbol", S(24), primary_key=True), C("tf", S(8), primary_key=True),
    C("source", S(24), primary_key=True), C("quality", S(20)), C("volume_kind", S(20)),
    C("note", T), C("updated_at", F))
macro_series = sa.Table(
    "macro_series", md, C("id", S(60), primary_key=True), C("source", S(40)), C("title", S(200)),
    C("units", S(80)), C("freq", S(20)), C("grp", S(40)), C("updated_at", F))
macro_obs = sa.Table(
    "macro_obs", md, C("series_id", S(60), primary_key=True), C("ts", I, primary_key=True), C("value", F))
news = sa.Table(
    "news", md, C("id", S(64), primary_key=True), C("source", S(60)), C("title", T), C("url", T),
    C("published_at", F, index=True), C("summary", T), C("fetched_at", F))
events = sa.Table(
    "events", md, C("id", S(80), primary_key=True), C("ts", F, index=True), C("name", S(200)),
    C("source", S(60)), C("precision", S(12)), C("importance", S(12)))
strategies = sa.Table(
    "strategies", md, C("id", S(36), primary_key=True), C("name", S(120)), C("created_at", F),
    C("active_version", sa.Integer), C("archived", sa.Boolean, default=False))
strategy_versions = sa.Table(
    "strategy_versions", md, C("strategy_id", S(36), primary_key=True), C("version", sa.Integer, primary_key=True),
    C("spec", J), C("note", T), C("created_at", F), C("created_by", S(36)))
runs = sa.Table(
    "runs", md, C("id", S(36), primary_key=True), C("kind", S(30), index=True), C("title", S(200)),
    C("params", J), C("data_hash", S(64)), C("engine_version", S(20)), C("result", J), C("created_at", F))
jobs = sa.Table(
    "jobs", md, C("id", S(36), primary_key=True), C("agent", S(30), index=True), C("tool", S(60)),
    C("title", S(200)), C("params", J), C("status", S(16), index=True), C("progress", F),
    C("run_id", S(36)), C("summary", T), C("error", T), C("requested_by", S(60)),
    C("created_at", F), C("started_at", F), C("finished_at", F))
predictions = sa.Table(
    "predictions", md, C("id", S(36), primary_key=True), C("created_at", F, index=True), C("symbol", S(24)),
    C("tf", S(8)), C("source", S(24)), C("origin_ts", I), C("horizon", sa.Integer), C("model", S(40)),
    C("payload", J), C("commit_hash", S(64)), C("status", S(16)), C("resolved_at", F), C("outcome", J))
signals = sa.Table(
    "signals", md, C("id", S(36), primary_key=True), C("created_at", F, index=True), C("symbol", S(24)),
    C("origin", S(30)), C("state", S(20)), C("payload", J), C("expires_at", F))
orders = sa.Table(
    "orders", md, C("id", S(36), primary_key=True), C("created_at", F), C("symbol", S(24)), C("tf", S(8)),
    C("source", S(24)), C("side", S(5)), C("type", S(8)), C("qty", F), C("price", F), C("stop", F), C("target", F),
    C("status", S(12), index=True), C("reason", T), C("strategy_id", S(36)), C("last_bar_ts", I), C("note", T),
    C("filled_at", F), C("fill_price", F))
trades = sa.Table(
    "trades", md, C("id", S(36), primary_key=True), C("order_id", S(36)), C("symbol", S(24)), C("tf", S(8)),
    C("source", S(24)), C("side", S(5)), C("qty", F), C("entry", F), C("entry_ts", I), C("stop", F), C("target", F),
    C("exit", F), C("exit_ts", I), C("exit_reason", S(20)), C("pnl", F), C("costs", F), C("risk_usd", F),
    C("status", S(8), index=True), C("strategy_id", S(36)), C("last_bar_ts", I), C("context", J), C("journal", J))
conversations = sa.Table(
    "conversations", md, C("id", S(36), primary_key=True), C("user_id", S(36), index=True), C("title", S(200)),
    C("created_at", F), C("updated_at", F))
messages = sa.Table(
    "messages", md, C("id", sa.Integer, primary_key=True, autoincrement=True),
    C("conversation_id", S(36), index=True), C("role", S(12)), C("content", J), C("meta", J), C("created_at", F))
memories = sa.Table(
    "memories", md, C("id", S(36), primary_key=True), C("kind", S(30)), C("text", T), C("created_at", F),
    C("origin", S(20)))
papers = sa.Table(
    "papers", md, C("id", S(80), primary_key=True), C("source", S(20)), C("title", T), C("authors", J),
    C("published", S(30)), C("url", T), C("abstract", T), C("review", J), C("status", S(20)), C("fetched_at", F))
drawings = sa.Table("drawings", md, C("symbol", S(24), primary_key=True), C("tf", S(8), primary_key=True),
                    C("items", J), C("updated_at", F))
alerts = sa.Table(
    "alerts", md, C("id", S(36), primary_key=True), C("symbol", S(24)), C("condition", S(12)), C("level", F),
    C("note", T), C("status", S(12)), C("created_at", F), C("triggered_at", F), C("triggered_value", F))
provider_log = sa.Table(
    "provider_log", md, C("id", sa.Integer, primary_key=True, autoincrement=True), C("provider", S(40), index=True),
    C("ts", F), C("ok", sa.Boolean), C("detail", T), C("ms", F))

SCHEMA_VERSION = 1
_engine: sa.Engine | None = None


def engine() -> sa.Engine:
    global _engine
    if _engine is None:
        config.DATA_DIR.mkdir(parents=True, exist_ok=True)
        kw: dict[str, Any] = {"pool_pre_ping": True}
        if config.DATABASE_URL.startswith("sqlite"):
            kw["connect_args"] = {"check_same_thread": False, "timeout": 30}
        else:  # los agrupadores de conexiones gratuitos no admiten sentencias preparadas y cierran las inactivas
            kw |= {"connect_args": {"prepare_threshold": None, "connect_timeout": 30}, "pool_size": 4, "max_overflow": 4, "pool_recycle": 240}
        _engine = sa.create_engine(config.DATABASE_URL, **kw)
        if _engine.dialect.name == "sqlite":
            @sa.event.listens_for(_engine, "connect")
            def _pragma(conn, _):
                cur = conn.cursor()
                cur.execute("PRAGMA journal_mode=WAL")
                cur.execute("PRAGMA synchronous=NORMAL")
                cur.close()
        md.create_all(_engine)
        with _engine.begin() as cx:
            v = cx.execute(sa.select(sa.func.max(schema_version.c.version))).scalar()
            if v is None:
                cx.execute(schema_version.insert().values(version=SCHEMA_VERSION, applied_at=time.time()))
            elif v > SCHEMA_VERSION:
                raise RuntimeError(f"La base de datos es de una versión más nueva ({v}) que este código.")
    return _engine


def reset_engine() -> None:
    """Para pruebas: suelta la conexión para poder apuntar a otra base."""
    global _engine
    if _engine is not None:
        _engine.dispose()
    _engine = None


@contextmanager
def tx():
    with engine().begin() as cx:
        yield cx


def new_id() -> str:
    return str(uuid.uuid4())


def rows(q) -> list[dict]:
    with engine().connect() as cx:
        return [dict(r) for r in cx.execute(q).mappings()]


def one(q) -> dict | None:
    with engine().connect() as cx:
        r = cx.execute(q).mappings().first()
        return dict(r) if r else None


def run(q) -> int:
    with tx() as cx:
        return cx.execute(q).rowcount


def upsert(table: sa.Table, values: Iterable[dict], chunk: int = 2000) -> int:
    values = list(values)
    if not values:
        return 0
    pk = [c.name for c in table.primary_key.columns]
    dialect = sqlite if engine().dialect.name == "sqlite" else postgresql
    step = max(1, min(chunk, 30000 // max(1, len(values[0]))))
    with tx() as cx:
        for i in range(0, len(values), step):
            part = values[i:i + step]
            st = dialect.insert(table).values(part)
            upd = {k: st.excluded[k] for k in part[0] if k not in pk}
            st = st.on_conflict_do_update(index_elements=pk, set_=upd) if upd else st.on_conflict_do_nothing()
            cx.execute(st)
    return len(values)


def get_setting(key: str, default: Any = None) -> Any:
    r = one(sa.select(settings.c.value).where(settings.c.key == key))
    return default if r is None else r["value"]


def set_setting(key: str, value: Any) -> None:
    upsert(settings, [{"key": key, "value": value, "updated_at": time.time()}])


def dumps(o: Any) -> str:
    return json.dumps(o, sort_keys=True, ensure_ascii=False, default=str, separators=(",", ":"))
