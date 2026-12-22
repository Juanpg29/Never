"""Lenguaje de estrategias: reglas verificables en JSON, sin ejecutar código del usuario."""
from __future__ import annotations

import re
from datetime import datetime, timezone
from typing import Literal, Union
from zoneinfo import ZoneInfo

import numpy as np
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from .. import instruments
from ..data.store import TF_SECONDS, Series
from ..quant import indicators as ind

Op = Literal[">", "<", ">=", "<=", "crosses_above", "crosses_below"]
Operand = Union[float, str]
REF = re.compile(r"^([a-z][a-z0-9_]*)(?:\.([a-z]+))?(?:\[(\d{1,3})\])?$")
PRICE = {"open": "o", "high": "h", "low": "l", "close": "c", "volume": "v"}
SESSIONS = {  # hora local de cada plaza, así el horario de verano queda resuelto
    "asia": ("Asia/Tokyo", 9, 18), "london": ("Europe/London", 8, 17), "newyork": ("America/New_York", 8, 17)}
SESSION_NAMES = {"asia": "Asia", "london": "Londres", "newyork": "Nueva York"}


class M(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Indicator(M):
    id: str = Field(pattern=r"^[a-z][a-z0-9_]{0,30}$")
    type: str
    params: dict[str, float] = {}

    @field_validator("type")
    @classmethod
    def known(cls, v):
        if v not in ind.REGISTRY:
            raise ValueError(f"indicador desconocido «{v}». Disponibles: {', '.join(ind.REGISTRY)}")
        return v


class Condition(M):
    left: Operand
    op: Op
    right: Operand


class Rule(M):
    all: list[Condition] = []
    any: list[Condition] = []

    def empty(self) -> bool:
        return not self.all and not self.any


class Stop(M):
    type: Literal["atr", "pct", "ticks", "swing"] = "atr"
    value: float = Field(2.0, gt=0, description="múltiplo de ATR, % del precio, pips/ticks o barras del último extremo")
    atr_n: int = Field(14, ge=2, le=200)
    trailing: bool = False


class Target(M):
    type: Literal["rr", "atr", "pct", "ticks", "none"] = "rr"
    value: float = Field(4.0, gt=0)


class Filters(M):
    sessions: list[Literal["asia", "london", "newyork"]] = []
    weekdays: list[int] = Field([], description="0 = lunes … 4 = viernes; vacío = todos")
    min_vol: float | None = Field(None, description="volatilidad anualizada mínima (%)")
    max_vol: float | None = None
    event_blackout_hours: float = Field(0, ge=0, le=72, description="no abrir cerca de eventos económicos de importancia alta")


class Spec(M):
    name: str = Field(min_length=2, max_length=120)
    market: Literal["forex", "future", "reference"] = "forex"
    symbols: list[str] = Field(min_length=1, max_length=20)
    timeframe: str = "1d"
    indicators: list[Indicator] = Field([], max_length=20)
    entry_long: Rule = Rule()
    entry_short: Rule = Rule()
    exit_long: Rule = Rule()
    exit_short: Rule = Rule()
    stop: Stop = Stop()
    target: Target = Target()
    max_bars: int = Field(0, ge=0, le=5000, description="salida por tiempo; 0 = sin límite")
    filters: Filters = Filters()
    risk_pct: float = Field(1.0, gt=0, le=10)
    max_leverage: float = Field(30, gt=0, le=500)
    invalidation: str = Field("", max_length=2000)
    notes: str = Field("", max_length=5000)

    @field_validator("symbols")
    @classmethod
    def _sym(cls, v):
        return [instruments.get(s).symbol for s in v]

    @field_validator("timeframe")
    @classmethod
    def _tf(cls, v):
        if v not in TF_SECONDS:
            raise ValueError(f"temporalidad desconocida «{v}»")
        return v

    @model_validator(mode="after")
    def _refs(self):
        ids = {}
        for i in self.indicators:
            if i.id in ids or i.id in PRICE:
                raise ValueError(f"identificador repetido o reservado: «{i.id}»")
            ids[i.id] = ind.REGISTRY[i.type][0]
        for rule in (self.entry_long, self.entry_short, self.exit_long, self.exit_short):
            for c in rule.all + rule.any:
                for x in (c.left, c.right):
                    if isinstance(x, str):
                        m = REF.match(x)
                        if not m or (m[1] not in PRICE and m[1] not in ids):
                            raise ValueError(f"referencia desconocida «{x}»: defina primero el indicador o use open, high, low, close")
                        if m[1] in ids:
                            out = m[2] or "value"
                            if out not in ids[m[1]]:
                                raise ValueError(f"«{m[1]}» no tiene la salida «{out}»; tiene {', '.join(ids[m[1]])}")
                        elif m[2]:
                            raise ValueError(f"«{x}» no es válido")
        return self


def review(spec: Spec) -> list[dict]:
    """Ambigüedades y contradicciones. level='bloquea' impide probar; 'pregunta' conviene aclararlo."""
    out = []

    def add(level, field, text):
        out.append({"level": level, "field": field, "text": text})

    if spec.entry_long.empty() and spec.entry_short.empty():
        add("bloquea", "entry_long", "¿Qué debe ocurrir exactamente para entrar? No hay ninguna condición de entrada.")
    for side, name in (("long", "compra"), ("short", "venta")):
        r = getattr(spec, f"entry_{side}")
        for c in r.all + r.any:
            if not isinstance(c.left, str) and not isinstance(c.right, str):
                add("bloquea", f"entry_{side}", f"Una condición de {name} compara dos números fijos: siempre da el mismo resultado.")
            if c.left == c.right:
                add("bloquea", f"entry_{side}", f"Una condición de {name} compara «{c.left}» consigo mismo.")
        if r.empty() and not getattr(spec, f"exit_{side}").empty():
            add("pregunta", f"exit_{side}", f"Hay regla de salida para {name}, pero ninguna de entrada. ¿Falta la entrada?")
    if not spec.entry_long.empty() and spec.entry_long == spec.entry_short:
        add("bloquea", "entry_short", "La compra y la venta tienen la misma condición. ¿Cuál debe prevalecer?")
    if spec.target.type == "none" and spec.max_bars == 0 and spec.exit_long.empty() and spec.exit_short.empty() and not spec.stop.trailing:
        add("bloquea", "target", "Sin Take Profit, sin salida por regla y sin límite de tiempo, la operación solo puede cerrar con pérdida. ¿Cómo debe salir?")
    if spec.filters.sessions and spec.timeframe in ("1d", "1w", "4h"):
        add("bloquea", "filters", f"El filtro de sesión no tiene sentido en {spec.timeframe}: cada vela abarca varias sesiones.")
    if spec.filters.min_vol and spec.filters.max_vol and spec.filters.min_vol >= spec.filters.max_vol:
        add("bloquea", "filters", "La volatilidad mínima es mayor o igual que la máxima: nunca habría operaciones.")
    n = len(spec.entry_long.all) + len(spec.entry_long.any) + len(spec.entry_short.all) + len(spec.entry_short.any)
    if n > 10:
        add("pregunta", "entry_long", f"Son {n} condiciones de entrada. Cuantas más reglas, más fácil es sobreajustar: ¿son todas necesarias?")
    if not spec.invalidation:
        add("pregunta", "invalidation", "¿Qué haría que descarte la idea antes de entrar? No hay condición de invalidación escrita.")
    if spec.filters.event_blackout_hours:
        add("pregunta", "filters", "El filtro de eventos solo actúa donde hay calendario guardado; en fechas antiguas no se aplicará.")
    if spec.market == "forex" and spec.timeframe not in ("1d", "1w") and not spec.filters.sessions:
        add("pregunta", "filters", "¿Se opera a cualquier hora? El spread real sube fuera de Londres y Nueva York.")
    return out


# --- Evaluación vectorizada -----------------------------------------------------------------------
class Context:
    def __init__(self, spec: Spec, s: Series):
        self.s = s
        self.vals = {i.id: ind.compute(i.type, s, i.params) for i in spec.indicators}

    def operand(self, x: Operand) -> np.ndarray:
        if not isinstance(x, str):
            return np.full(len(self.s), float(x))
        m = REF.match(x)
        a = getattr(self.s, PRICE[m[1]]) if m[1] in PRICE else self.vals[m[1]][m[2] or "value"]
        k = int(m[3] or 0)
        return a if k == 0 else np.r_[np.full(min(k, len(a)), np.nan), a[:-k]][:len(a)]

    def cond(self, c: Condition) -> np.ndarray:
        a, b = self.operand(c.left), self.operand(c.right)
        with np.errstate(invalid="ignore"):
            if c.op == ">":
                return a > b
            if c.op == "<":
                return a < b
            if c.op == ">=":
                return a >= b
            if c.op == "<=":
                return a <= b
            pa, pb = np.r_[np.nan, a[:-1]], np.r_[np.nan, b[:-1]]
            return (a > b) & (pa <= pb) if c.op == "crosses_above" else (a < b) & (pa >= pb)

    def rule(self, r: Rule) -> np.ndarray:
        if r.empty():
            return np.zeros(len(self.s), bool)
        out = np.ones(len(self.s), bool)
        for c in r.all:
            out &= self.cond(c)
        if r.any:
            out &= np.logical_or.reduce([self.cond(c) for c in r.any])
        return out


def session_mask(ts: np.ndarray, names: list[str]) -> np.ndarray:
    """La decisión se toma sobre la hora de apertura de la vela en la que se ejecutaría."""
    out = np.zeros(len(ts), bool)
    if not len(ts):
        return out
    hours, inv = np.unique(ts // 3600, return_inverse=True)
    for n in names:
        z, a, b = SESSIONS[n]
        zone = ZoneInfo(z)
        ok = np.array([a <= datetime.fromtimestamp(int(h) * 3600, zone).hour < b for h in hours])
        out |= ok[inv]
    return out


def build_signals(spec: Spec, s: Series, event_ts: np.ndarray | None = None) -> dict[str, np.ndarray]:
    """Señales evaluadas al CIERRE de cada vela. Los filtros de hora y evento miran la vela siguiente,
    cuya hora de apertura ya se conoce de antemano."""
    ctx = Context(spec, s)
    el, es = ctx.rule(spec.entry_long), ctx.rule(spec.entry_short)
    clash = el & es
    el, es = el & ~clash, es & ~clash
    f, allow = spec.filters, np.ones(len(s), bool)
    nxt = np.r_[s.ts[1:], s.ts[-1:] + TF_SECONDS[s.tf]] if len(s) else s.ts
    if f.sessions:
        allow &= session_mask(nxt, f.sessions)
    if f.weekdays:
        allow &= np.isin((nxt // 86400 + 3) % 7, f.weekdays)
    if f.min_vol is not None or f.max_vol is not None:
        v = ind.compute("volatility", s, {"n": 20})["value"]
        with np.errstate(invalid="ignore"):
            allow &= (v >= (f.min_vol or 0)) & (v <= (f.max_vol or np.inf))
    if f.event_blackout_hours and event_ts is not None and len(event_ts):
        e, w = np.sort(event_ts), f.event_blackout_hours * 3600
        allow &= np.searchsorted(e, nxt + w, side="right") == np.searchsorted(e, nxt - w, side="left")
    a = ind.atr(s.h, s.l, s.c, spec.stop.atr_n)
    st, tick = spec.stop, instruments.get(s.symbol).tick
    if st.type == "atr":
        dl = ds = a * st.value
    elif st.type == "pct":
        dl = ds = s.c * st.value / 100
    elif st.type == "ticks":
        dl = ds = np.full(len(s), st.value * tick)
    else:
        n = max(1, int(st.value))
        dl, ds = s.c - ind.lowest(s.l, n), ind.highest(s.h, n) - s.c
    t = spec.target
    fixed = {"atr": a * t.value, "pct": s.c * t.value / 100, "ticks": np.full(len(s), t.value * tick)}.get(t.type)
    tl = dl * t.value if t.type == "rr" else fixed if fixed is not None else np.zeros(len(s))
    tsd = ds * t.value if t.type == "rr" else fixed if fixed is not None else np.zeros(len(s))
    return {"long": el & allow & (dl > 0), "short": es & allow & (ds > 0), "exit_long": ctx.rule(spec.exit_long),
            "exit_short": ctx.rule(spec.exit_short), "stop_long": dl, "stop_short": ds, "target_long": tl, "target_short": tsd}


def describe(spec: Spec) -> str:
    ops = {"crosses_above": "cruza por encima de", "crosses_below": "cruza por debajo de"}

    def r(rule: Rule) -> str:
        c = lambda x: f"{x.left} {ops.get(x.op, x.op)} {x.right}"  # noqa: E731
        parts = [c(x) for x in rule.all]
        if rule.any:
            parts.append("(" + " o ".join(c(x) for x in rule.any) + ")")
        return " y ".join(parts) or "—"
    return (f"{spec.name} · {', '.join(spec.symbols)} · {spec.timeframe}. Compra: {r(spec.entry_long)}. Venta: {r(spec.entry_short)}. "
            f"Stop {spec.stop.type} {spec.stop.value:g}{' móvil' if spec.stop.trailing else ''}; objetivo {spec.target.type} {spec.target.value:g}; riesgo {spec.risk_pct:g}%.")


def now_ts() -> int:
    return int(datetime.now(timezone.utc).timestamp())
