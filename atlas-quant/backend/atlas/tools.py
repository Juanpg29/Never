"""Herramientas reales. Las usan por igual la interfaz, los agentes y Atlas."""
from __future__ import annotations

import time
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Any, Callable

import numpy as np
import sqlalchemy as sa

from . import db, instruments, jobs, library, paper, predict, security
from .data import providers, store
from .quant import backtest as bt, ensemble, indicators as ind, lab, ml, montecarlo as mc
from .strategy import spec as sp


@dataclass
class Tool:
    name: str
    agent: str
    title: str
    description: str
    schema: dict
    fn: Callable[[dict, Callable], dict]
    summary: Callable[[dict], str]
    store: bool = False   # guarda el resultado como investigación reproducible
    llm: bool = True      # disponible para Atlas
    office: bool = True   # se puede encargar desde la oficina


TOOLS: dict[str, Tool] = {}
nop = lambda x: None  # noqa: E731


def obj(props: dict, required=()) -> dict:
    return {"type": "object", "properties": props, "required": list(required), "additionalProperties": False}


SYM = {"type": "string", "description": "Símbolo, p. ej. EURUSD, GBPJPY, ES, GC, SP500"}
TF = {"type": "string", "enum": list(store.TF_SECONDS), "description": "Temporalidad; por defecto 1d"}
NUM, INT, STR = {"type": "number"}, {"type": "integer"}, {"type": "string"}


def tool(name, agent, title, description, schema=None, summary=lambda r: r.get("text", ""), **kw):
    def deco(fn):
        TOOLS[name] = Tool(name, agent, title, description, schema or obj({}), fn, summary, **kw)
        return fn
    return deco


def check_args(t: Tool, a: Any) -> dict:
    """Validación propia: los argumentos pueden venir de un modelo de lenguaje."""
    if not isinstance(a, dict):
        raise ValueError("Los argumentos deben ser un objeto.")
    p = t.schema["properties"]
    if x := set(a) - set(p):
        raise ValueError("Argumentos desconocidos: " + ", ".join(sorted(x)))
    if x := [k for k in t.schema["required"] if a.get(k) in (None, "")]:
        raise ValueError("Falta: " + ", ".join(x))
    ty = {"string": str, "number": (int, float), "integer": int, "array": list, "object": dict, "boolean": bool}
    for k, v in a.items():
        if v is None:
            continue
        w = p[k].get("type")
        if w == "integer" and isinstance(v, float) and v.is_integer():
            a = {**a, k: int(v)}
        elif w and (not isinstance(v, ty[w]) or (isinstance(v, bool) and w != "boolean")):
            raise ValueError(f"{k}: se esperaba {w}.")
        if "enum" in p[k] and v not in p[k]["enum"]:
            raise ValueError(f"{k}: valor no válido. Opciones: {', '.join(map(str, p[k]['enum']))}")
    return {k: v for k, v in a.items() if v is not None}


def title_for(t: Tool, a: dict) -> str:
    x = a.get("symbol") or ""
    if a.get("strategy"):
        try:
            x = " · ".join(filter(None, (library.find(a["strategy"])["name"], x)))
        except ValueError:
            x = a["strategy"]
    x = x or ", ".join(a.get("symbols", [])[:4]) or a.get("model") or a.get("query") or ""
    if t.name == "lab_model" and a.get("model") in lab.REG:
        x = lab.REG[a["model"]].name + (f" · {', '.join(a['symbols'][:3])}" if a.get("symbols") else "")
    return t.title + (f" · {x}" if x else "")


def call(name: str, args: dict, by: str = "atlas") -> dict:
    t = TOOLS[name]
    a = check_args(t, args)
    return jobs.run_now(t.agent, name, title_for(t, a), a, t.fn, t.summary, by, t.store)


def enqueue(name: str, args: dict, by: str = "usuario") -> str:
    t = TOOLS[name]
    a = check_args(t, args)
    return jobs.submit(t.agent, name, title_for(t, a), a, t.fn, t.summary, by, t.store)


# ================================= Mercado ========================================================
@tool("technical_analysis", "technical", "Análisis técnico", "Último precio con fuente y fecha, rendimientos, volatilidad, estructura de mercado, soportes y resistencias e indicadores.",
      obj({"symbol": SYM, "timeframe": TF}, ["symbol"]))
def technical(a, p=nop):
    s = store.load(a["symbol"], a.get("timeframe", "1d"), limit=800)
    if len(s) < 120:
        raise ValueError("Hacen falta al menos 120 velas.")
    c, i = s.c, instruments.get(s.symbol)
    st, lv = ind.structure(s.h, s.l), ind.levels(s.h[-400:], s.l[-400:], c[-400:])
    at, rs, adx = ind.atr(s.h, s.l, c)[-1], ind.rsi(c)[-1], ind.adx(s.h, s.l, c)[0][-1]
    v = ind.realized_vol(c, 20, ind.PER_YEAR.get(s.tf, 252))
    vp = float((v[~np.isnan(v)] <= v[-1]).mean())
    ch = {str(k): float(c[-1] / c[-1 - k] - 1) for k in (1, 5, 20, 60, 250) if len(c) > k}
    m50, m200 = ind.sma(c, 50)[-1], ind.sma(c, 200)[-1] if len(c) >= 200 else np.nan
    f = f".{i.digits}f"
    t = (f"{s.symbol} cotiza en {c[-1]:{f}} ({time.strftime('%Y-%m-%d', time.gmtime(int(s.ts[-1])))}, {s.source.upper()}). Estructura {st['trend']}; {'sobre' if c[-1] > m50 else 'bajo'} la media de 50"
         + ("" if np.isnan(m200) else f" y {'sobre' if c[-1] > m200 else 'bajo'} la de 200") + f". Volatilidad anualizada {v[-1]:.1f}%, percentil {vp:.0%} de la muestra. RSI {rs:.0f}.")
    if s.quality != "ohlc":
        t += " Solo hay un precio por día: ATR, ADX y niveles usan cierres, no máximos ni mínimos."
    return {"data": s.meta(), "price": c[-1], "changes": ch, "structure": {k: st[k] for k in ("trend", "last_high", "last_low")}, "levels": lv, "atr": at, "rsi": rs, "adx": adx, "volatility": v[-1], "volatility_percentile": vp, "sma50": m50, "sma200": m200, "text": t}


@tool("ensemble_forecast", "quant", "Consenso multimodelo", "Ocho modelos independientes con pesos ganados fuera de muestra: distribución futura, escenarios, probabilidad de tocar objetivo antes que stop, desacuerdo y si hay evidencia suficiente. Sella la predicción.",
      obj({"symbol": SYM, "timeframe": TF, "horizon": {**INT, "description": "barras hacia adelante, 1 a 60"}, "tp_units": {**NUM, "description": "objetivo en múltiplos del rendimiento absoluto medio de 14 barras (4 por defecto)"}, "sl_units": {**NUM, "description": "stop en las mismas unidades (1 por defecto)"}, "seed": INT}, ["symbol"]),
      lambda r: f"{r['data']['symbol']}: {r['conclusion']['state']}. P(sube en {r['horizon']} barras) = {r['forecast']['p_up']:.0%}. " + " ".join(r["conclusion"]["reasons"]), store=True)
def forecast(a, p=nop):
    h = a.get("horizon", 5)
    if not 1 <= h <= 60:
        raise ValueError("El horizonte debe estar entre 1 y 60 barras.")
    tp, sl = a.get("tp_units", 4), a.get("sl_units", 1)
    if tp <= 0 or sl <= 0:
        raise ValueError("Objetivo y stop deben ser positivos.")
    r = ensemble.run(store.load(a["symbol"], a.get("timeframe", "1d")), h, seed=a.get("seed", 0), tp_atr=tp, sl_atr=sl, progress=p)
    r["prediction_id"] = predict.seal(jobs.clean(r))
    return r


@tool("statistics_profile", "stats", "Perfil estadístico", "Colas, normalidad, estacionariedad, agrupación de volatilidad y memoria de una serie.", obj({"symbol": SYM, "timeframe": TF}, ["symbol"]), store=True)
def stat_profile(a, p=nop):
    s, out = store.load(a["symbol"], a.get("timeframe", "1d")), []
    for k, m in enumerate(("distribution", "stationarity", "hurst")):
        out.append(lab.run(m, [s], {}))
        p((k + 1) / 3)
    return {"data": s.meta(), "parts": out, "text": " ".join(x["text"] for x in out)}


@tool("lab_model", "math", "Modelo del Quant Lab", "Ejecuta un modelo matemático. Modelos: " + "; ".join(f"{m.id} ({m.name})" for m in lab.REG.values()),
      obj({"model": {"type": "string", "enum": list(lab.REG)}, "symbols": {"type": "array", "items": STR, "description": "activos; vacío si el modelo es teórico"}, "timeframe": TF, "params": {"type": "object", "description": "parámetros de la ficha"}, "from_date": {**STR, "description": "AAAA-MM-DD"}, "to_date": STR}, ["model"]),
      lambda r: r["name"] + ": " + (r["text"] or "; ".join(f"{k['label']} {k['value']:.4g}" for k in r["summary"][:3] if isinstance(k["value"], (int, float)))), store=True)
def lab_model(a, p=nop):
    d = lambda k: int(datetime.fromisoformat(a[k]).replace(tzinfo=timezone.utc).timestamp()) if a.get(k) else None  # noqa: E731
    ss = [store.load(x, a.get("timeframe", "1d"), start=d("from_date"), end=d("to_date")) for x in a.get("symbols", [])[:12]]
    return lab.run(a["model"], ss, a.get("params", {}))


@tool("forex_overview", "forex", "Panorama Forex", "Movimiento de los 10 pares, correlaciones de 120 días, sesiones abiertas ahora y diferenciales de tasas a un día.")
def forex(a, p=nop):
    rows, by = [], {}
    for i in instruments.CATALOG.values():
        if i.cls != "forex":
            continue
        try:
            s = store.load(i.symbol, "1d", limit=300)
        except store.NoData:
            continue
        c = s.c
        rows.append({"symbol": i.symbol, "price": c[-1], "ts": int(s.ts[-1]), "source": s.source, **{f"d{k}": c[-1] / c[-1 - k] - 1 for k in (1, 5, 20) if len(c) > k}, "vol": float(np.diff(np.log(c[-61:])).std() * np.sqrt(252))})
        by.setdefault(s.source, {})[i.symbol] = s
    if not rows:
        raise store.NoData("No hay datos de Forex. Actualice el BCE en Integraciones.")
    # Solo se correlacionan series de la misma fuente y en fechas comunes: cierres a horas distintas falsean el resultado.
    grp = max(by.values(), key=len)
    nm, days = list(grp), sorted(set.intersection(*(set(s.ts.tolist()) for s in grp.values())))[-121:]
    M = np.corrcoef([np.diff(np.log(s.c[np.searchsorted(s.ts, days)])) for s in grp.values()]) if len(grp) > 1 and len(days) > 30 else np.eye(len(grp))
    op = [sp.SESSION_NAMES[n] for n in sp.SESSIONS if sp.session_mask(np.array([sp.now_ts()]), [n])[0]] if datetime.now(timezone.utc).weekday() < 5 else []
    rates = {}
    for ccy, sid in {"USD": "DFF", "EUR": "ECBDFR", "JPY": "IRSTCI01JPM156N", "GBP": "IRSTCI01GBM156N"}.items():
        try:
            _, t, v = store.macro(sid)
            rates[ccy] = {"rate": v[-1], "ts": int(t[-1]), "series": sid}
        except store.NoData:
            pass
    mv = max(rows, key=lambda r: abs(r.get("d5", 0)))
    return {"rows": rows, "correlation": {"names": nm, "matrix": M}, "sessions_open": op, "rates": rates, "text": f"Mayor movimiento de 5 días: {mv['symbol']} ({mv.get('d5', 0):+.2%}). Sesiones abiertas: {', '.join(op) or 'ninguna'}."}


MONTHS = "FGHJKMNQUVXZ"


def expiries(i: instruments.Instrument, n: int = 3) -> list[dict]:
    """Próximos códigos de contrato. La fecha exacta solo se calcula donde la regla es el tercer viernes (índices)."""
    now, out = datetime.now(timezone.utc), []
    for k in range(24):
        m = (now.month - 1 + k) % 12
        y = now.year + (now.month - 1 + k) // 12
        if MONTHS[m] not in i.months:
            continue
        exp = None
        if i.symbol in ("ES", "MES", "NQ", "MNQ", "YM", "MYM", "RTY", "M2K"):
            d = datetime(y, m + 1, 1, tzinfo=timezone.utc)
            d += timedelta(days=(4 - d.weekday()) % 7 + 14)
            if d < now:
                continue
            exp = d.strftime("%Y-%m-%d")
        out.append({"code": f"{i.symbol}{MONTHS[m]}{y % 10}", "month": f"{y}-{m + 1:02d}", "expiry": exp})
        if len(out) == n:
            break
    return out


@tool("futures_overview", "futures", "Futuros y posicionamiento COT", "Especificaciones de contrato, próximos vencimientos y posicionamiento semanal de especuladores y comerciales (CFTC), con Open Interest.", obj({"symbol": SYM}))
def futures(a, p=nop):
    out = []
    for i in instruments.CATALOG.values():
        if i.cls != "future" or (a.get("symbol") and i.symbol != instruments.get(a["symbol"]).symbol):
            continue
        r = {**instruments.public(i), "expiries": expiries(i), "cot_data": None}
        try:
            _, t, oi = store.macro(f"COT:{i.cot}:oi")
            _, _, lo = store.macro(f"COT:{i.cot}:spec_long")
            _, _, sh = store.macro(f"COT:{i.cot}:spec_short")
            net = (lo - sh) / np.maximum(oi, 1)
            w = net[-156:]
            r["cot_data"] = {"ts": int(t[-1]), "open_interest": oi[-1], "net_spec": lo[-1] - sh[-1], "net_change": (lo - sh)[-1] - (lo - sh)[-2], "percentile_3y": float((w <= w[-1]).mean()),
                             "history": {"ts": t[-156:], "net": (lo - sh)[-156:], "oi": oi[-156:]}}
        except (store.NoData, ValueError, IndexError):
            pass
        out.append(r)
    if not out:
        raise ValueError("Ese símbolo no es un futuro del catálogo.")
    ext = [r for r in out if r["cot_data"] and not .1 <= r["cot_data"]["percentile_3y"] <= .9 and not r["symbol"].startswith("M")]
    return {"rows": out, "text": ("Posicionamiento especulativo extremo (3 años): " + ", ".join(f"{r['symbol']} (percentil {r['cot_data']['percentile_3y']:.0%})" for r in ext) if ext else "Sin extremos de posicionamiento." if any(r["cot_data"] for r in out) else "Faltan los informes COT: actualice la CFTC en Integraciones.")
            + (" El margen vigente debe confirmarlo con su bróker." if a.get("symbol") else "")}


# ================================= Economía =======================================================
def _macro_row(sid) -> dict | None:
    try:
        m, t, v = store.macro(sid)
    except store.NoData:
        return None
    r = {"id": sid, "title": m["title"], "units": m["units"], "freq": m["freq"], "grp": m["grp"], "source": m["source"], "updated_at": m["updated_at"], "ts": int(t[-1]), "value": v[-1], "previous": v[-2] if len(v) > 1 else None}
    k = {"mensual": 12, "trimestral": 4}.get(m["freq"])
    if k and len(v) > k and m["units"] not in ("%",):
        r["yoy"] = v[-1] / v[-1 - k] - 1
    n = {"diaria": 260, "semanal": 104, "mensual": 60, "trimestral": 40}[m["freq"]]
    r["spark"] = v[-n:][:: max(1, n // 60)]
    return r


@tool("macro_snapshot", "macro", "Panorama macroeconómico", "Tasas, inflación, empleo, actividad, curva de rendimientos y sentimiento desde FRED, con fecha de cada dato y próximos eventos.")
def macro(a, p=nop):
    rows = [r for r in (_macro_row(x[0]) for x in providers.FRED) if r]
    if not rows:
        raise store.NoData("No hay datos macroeconómicos. Actualice FRED en Integraciones.")
    by, bits = {r["id"]: r for r in rows}, []
    if "DFF" in by:
        bits.append(f"Fondos federales en {by['DFF']['value']:.2f}%.")
    if "CPIAUCSL" in by:
        bits.append(f"CPI interanual {by['CPIAUCSL']['yoy']:.1%} ({time.strftime('%Y-%m', time.gmtime(by['CPIAUCSL']['ts']))}).")
    if "UNRATE" in by:
        bits.append(f"Desempleo {by['UNRATE']['value']:.1f}%.")
    if "T10Y2Y" in by:
        bits.append(f"Curva 10−2 años en {by['T10Y2Y']['value']:+.2f} puntos{' (invertida)' if by['T10Y2Y']['value'] < 0 else ''}.")
    cur = {}
    for sid, y in (("DGS3MO", .25), ("DGS1", 1), ("DGS2", 2), ("DGS5", 5), ("DGS10", 10), ("DGS30", 30)):
        if sid in by:
            _, t, v = store.macro(sid)
            cur[sid] = {"years": y, "now": v[-1], "month": v[-22] if len(v) > 22 else None, "year": v[-252] if len(v) > 252 else None}
    ev = db.rows(sa.select(db.events).where(db.events.c.ts >= time.time() - 86400).order_by(db.events.c.ts).limit(12))
    return {"rows": rows, "curve": list(cur.values()), "events": ev, "text": " ".join(bits) + ("" if ev else " No hay calendario guardado (FRED pide una clave gratuita).")}


@tool("event_impact", "macro", "Reacción a publicaciones", "Mide con datos reales cómo se movió un activo en días de cambio de una serie económica diaria (p. ej. DFF para decisiones de la Fed) frente a días normales.",
      obj({"symbol": SYM, "series": {**STR, "description": "serie diaria de FRED: DFF, ECBDFR, DGS2, DGS10…"}, "min_change": {**NUM, "description": "cambio mínimo de la serie para contar como evento (0.10 por defecto)"}}, ["symbol", "series"]))
def event_impact(a, p=nop):
    from scipy import stats
    m, t, v = store.macro(a["series"])
    if m["freq"] != "diaria":
        raise ValueError("Se necesita una serie diaria: las mensuales están fechadas por periodo, no por día de publicación, y medirían otra cosa.")
    s = store.load(a["symbol"], "1d")
    dv, r = np.diff(v), np.diff(np.log(s.c)) * 100
    days = t[1:][np.abs(dv) >= a.get("min_change", .1)]
    sg = dict(zip(t[1:].tolist(), np.sign(dv)))
    m_ = np.isin(s.ts[1:], days)
    if m_.sum() < 10:
        raise ValueError(f"Solo hay {int(m_.sum())} días comparables; hacen falta 10.")
    al = np.array([sg[x] for x in s.ts[1:][m_].tolist()]) * r[m_]
    pv, pd_ = stats.mannwhitneyu(np.abs(r[m_]), np.abs(r[~m_])).pvalue, stats.ttest_1samp(al, 0).pvalue
    return {"data": s.meta(), "events": int(m_.sum()), "abs_event": np.abs(r[m_]).mean(), "abs_normal": np.abs(r[~m_]).mean(), "p_size": pv, "aligned_mean": al.mean(), "p_direction": pd_,
            "text": f"En {int(m_.sum())} días con cambios de {m['title']}, {s.symbol} se movió {np.abs(r[m_]).mean():.2f}% frente a {np.abs(r[~m_]).mean():.2f}% en días normales (p = {pv:.3f}). "
            + ("La dirección sí se asocia con el signo del cambio." if pd_ < .05 else "La dirección no se asocia de forma clara con el signo del cambio.") + " Es una asociación del mismo día: no mide la sorpresa frente al consenso, que requiere un proveedor de pago."}


@tool("news_recent", "news", "Noticias oficiales", "Comunicados recientes de la Reserva Federal, el BCE y el Banco de Inglaterra guardados en la plataforma.", obj({"query": {**STR, "description": "texto a buscar en el título"}, "limit": INT}))
def news(a, p=nop):
    q = sa.select(db.news).order_by(db.news.c.published_at.desc()).limit(min(max(a.get("limit", 20), 1), 60))
    if a.get("query"):
        q = q.where(db.news.c.title.ilike(f"%{a['query'][:80]}%"))
    r = db.rows(q)
    return {"rows": r, "text": f"{len(r)} comunicados. El más reciente: «{r[0]['title']}» ({r[0]['source']})." if r else "No hay noticias guardadas con ese criterio."}


@tool("research_search", "research", "Búsqueda científica", "Busca publicaciones de finanzas cuantitativas en arXiv. Usar términos en inglés.", obj({"query": STR}, ["query"]))
def research(a, p=nop):
    r = providers.search_arxiv(a["query"])
    return {"rows": r, "text": f"{len(r)} publicaciones para «{a['query']}». Aparecer en arXiv no implica revisión por pares."}


# ================================= Estrategias y validación =======================================
STRAT = {**STR, "description": "nombre o id de una estrategia guardada"}


def _strategy(a) -> tuple[dict, sp.Spec, store.Series]:
    st = library.find(a["strategy"])
    m = sp.Spec.model_validate(st["spec"])
    y = a.get("years")
    if y is not None and not 0 < y <= 60:
        raise ValueError("El periodo debe estar entre 0 y 60 años.")
    s = store.load(a.get("symbol") or m.symbols[0], m.timeframe, a.get("source"), start=int(time.time() - y * 365.25 * 86400) if y else None)
    return st, m, s


@tool("list_strategies", "quant", "Estrategias guardadas", "Lista las estrategias del usuario con sus reglas, versión y preguntas pendientes.", office=False)
def strategies(a, p=nop):
    r = [{k: s[k] for k in ("id", "name", "active_version", "description", "issues")} for s in library.listing()]
    return {"rows": r, "text": f"{len(r)} estrategias guardadas."}


@tool("scan_signals", "quant", "Escaneo de señales", "Evalúa las estrategias guardadas en la última vela cerrada: oportunidad potencial, condición pendiente o invalidada, con entrada, stop, objetivo y tamaño.")
def scan(a, p=nop):
    r = library.scan()
    n = sum(x["state"] == "potencial" for x in r)
    return {"rows": r, "text": f"{n} oportunidades potenciales en {len(r)} combinaciones de estrategia y activo." if r else "No hay estrategias guardadas."}


BT = {"strategy": STRAT, "symbol": SYM, "years": {**NUM, "description": "últimos años; omitir = todo el historial"}, "source": STR, "capital": NUM}
COST = {"spread_ticks": NUM, "slippage_ticks": NUM, "commission": NUM, "swap_long_pct": NUM, "swap_short_pct": NUM}


def _cost(a):
    c = {k: float(a[k]) for k in COST if k in a}
    if any(v < 0 for k, v in c.items() if not k.startswith("swap")):
        raise ValueError("Los costos no pueden ser negativos.")
    return c


@tool("run_backtest", "backtest", "Backtest", "Prueba una estrategia guardada con costos, prueba de azar en el momento de entrada y desglose por régimen.", obj({**BT, **COST, "seed": INT}, ["strategy"]),
      lambda r: f"{r['spec']['name']} en {r['data']['symbol']}: {r['metrics']['trades']} operaciones, neto {r['metrics']['return_net']:+.1%}, drawdown {r['metrics']['max_drawdown']:.1%}. {r['verdict']['text']}", store=True)
def backtest(a, p=nop):
    st, m, s = _strategy(a)
    r = bt.run(m, s, a.get("capital", paper.rules()["capital"]), _cost(a), a.get("seed", 0), library.event_times())
    a["strategy_id"], a["version"] = st["id"], st["active_version"]
    return r


@tool("stress_test", "backtest", "Prueba de estrés", "Repite la estrategia con costos multiplicados, entradas tardías, señales perdidas y crisis históricas.", obj(BT, ["strategy"]), lambda r: f"Peor caso: {min(r['rows'], key=lambda x: x['return_net'])['name']} ({min(x['return_net'] for x in r['rows']):+.1%}).", store=True)
def stress(a, p=nop):
    _, m, s = _strategy(a)
    return bt.stress(m, s, a.get("capital", paper.rules()["capital"]))


GRID = {"type": "object", "description": "parámetros y valores, p. ej. {\"rapida.n\": [10,20,30], \"stop.value\": [2,3]}"}


def _grid(a):
    g = a["grid"]
    if not all(isinstance(v, list) and v and all(isinstance(x, (int, float)) and not isinstance(x, bool) for x in v) for v in g.values()):
        raise ValueError("Cada parámetro necesita una lista de números.")
    return g


@tool("sensitivity", "optimizer", "Sensibilidad de parámetros", "Recorre combinaciones de parámetros y descuenta la suerte por probar muchas (Sharpe deflactado).", obj({**BT, "grid": GRID}, ["strategy", "grid"]), lambda r: f"{r['trials']} combinaciones, {r['share_positive']:.0%} positivas. {r['verdict']}", store=True)
def sens(a, p=nop):
    _, m, s = _strategy(a)
    return bt.sensitivity(m, s, _grid(a), a.get("capital", paper.rules()["capital"]), progress=p)


@tool("walk_forward", "optimizer", "Walk-forward", "Optimiza en ventanas pasadas y mide en la siguiente ventana sin tocar.", obj({**BT, "grid": GRID, "folds": INT}, ["strategy", "grid"]), lambda r: f"Sharpe {r['sharpe_in_sample']:.2f} en muestra y {r['sharpe_out_of_sample']:.2f} fuera. {r['verdict']}", store=True)
def wf(a, p=nop):
    _, m, s = _strategy(a)
    k = a.get("folds", 6)
    if not 2 <= k <= 20:
        raise ValueError("Use entre 2 y 20 tramos.")
    return bt.walk_forward(m, s, _grid(a), k, capital=a.get("capital", paper.rules()["capital"]), progress=p)


@tool("compare_strategies", "optimizer", "Comparar estrategias", "Backtest de todas las estrategias guardadas (o las indicadas) y cuál tiene mejor evidencia.", obj({"strategies": {"type": "array", "items": STR}, "symbol": SYM}), store=True)
def comp(a, p=nop):
    ids = [library.find(x)["id"] for x in a["strategies"]] if a.get("strategies") else [s["id"] for s in library.listing()]
    if not ids:
        raise ValueError("No hay estrategias guardadas.")
    return library.compare(ids[:12], a.get("symbol"), paper.rules()["capital"], p)


@tool("monte_carlo", "montecarlo", "Monte Carlo", "Simula el capital operación a operación: percentiles, drawdown, riesgo de ruina y probabilidad de objetivo. Con strategy remuestrea las operaciones de su último backtest.",
      obj({**{k: {"type": "integer" if f.annotation is int else "boolean" if f.annotation is bool else "string" if k == "method" else "number", **({"enum": ["parametric", "bootstrap", "block"]} if k == "method" else {})} for k, f in mc.MCParams.model_fields.items()}, "strategy": STRAT}),
      lambda r: f"Mediana final ${r['final']['median']:,.0f}; P(pérdida) {r['prob_loss']['value']:.1%}; P(ruina) {r['prob_ruin']['value']:.2%}; drawdown medio {r['drawdown']['mean']:.1%}.", store=True)
def montecarlo(a, p=nop):
    from pydantic import ValidationError
    k, smp = {x: v for x, v in a.items() if x != "strategy"}, None
    if a.get("strategy"):
        st = library.find(a["strategy"])
        b = next((r for r in db.rows(sa.select(db.runs).where(db.runs.c.kind == "run_backtest").order_by(db.runs.c.created_at.desc()).limit(80)) if r["params"].get("strategy_id") == st["id"]), None)
        if not b:
            raise ValueError("Esa estrategia no tiene backtests guardados. Ejecute uno primero.")
        smp = [t["r"] for t in b["result"]["trades"]]
        k.setdefault("method", "bootstrap")
    try:
        m = mc.MCParams(**{"capital": paper.rules()["capital"], **k})
    except ValidationError as e:
        raise ValueError(library.human_errors(e)) from e
    r = mc.run(m, smp, lambda x: p(x * .8))
    r["sensitivity"] = mc.sensitivity(m) if m.method == "parametric" else None
    r["sample_size"] = len(smp) if smp else None
    return r


@tool("ml_experiment", "ml", "Experimento de Machine Learning", "Entrena clasificadores de dirección con validación temporal purgada y los compara con la frecuencia histórica.",
      obj({"symbol": SYM, "timeframe": TF, "horizon": INT, "models": {"type": "array", "items": {"type": "string", "enum": ["logistic", "forest", "extra", "gbm", "svm", "gp", "mlp"]}}, "folds": INT, "seed": INT}, ["symbol"]), lambda r: r["verdict"], store=True)
def mlx(a, p=nop):
    h, k = a.get("horizon", 5), a.get("folds", 6)
    if not (1 <= h <= 60 and 3 <= k <= 12):
        raise ValueError("Horizonte entre 1 y 60, tramos entre 3 y 12.")
    return ml.run(store.load(a["symbol"], a.get("timeframe", "1d")), h, k, a.get("models"), a.get("seed", 0), p)


# ================================= Control ========================================================
@tool("risk_status", "risk", "Estado de riesgo", "Capital simulado, exposición, pérdidas del día, semana y mes, límites y posiciones abiertas en Paper Trading.")
def risk(a, p=nop):
    x = paper.account()
    return {**x, "text": f"Capital ${x['equity']:,.2f}; riesgo abierto ${x['open_risk']:,.2f} en {len(x['positions'])} posiciones; drawdown {x['drawdown']:.1%}."
            + (" El interruptor de emergencia está activado." if x["rules"]["kill_switch"] else "")}


@tool("position_size", "risk", "Tamaño de posición", "Calcula lotes o contratos para no superar el riesgo configurado, con costos incluidos.", obj({"symbol": SYM, "entry": NUM, "stop": NUM, "risk_pct": NUM, "equity": NUM}, ["symbol", "entry", "stop"]), lambda r: r["message"] or f"{r['size']:g} {r['unit_label']}: arriesga ${r['risk_usd']:,.2f} ({r['risk_pct_effective']:.2f}%).", office=False)
def size(a, p=nop):
    i, r = instruments.get(a["symbol"]), paper.rules()
    return instruments.position_size(i, a.get("equity") or paper.account()["equity"], a.get("risk_pct") or r["risk_pct"], a["entry"], a["stop"], paper._rate(i), max_leverage=r["max_leverage"])


@tool("propose_paper_order", "risk", "Propuesta de orden simulada", "Prepara una orden de Paper Trading y comprueba los límites. NO la coloca: el usuario debe confirmarla en pantalla.",
      obj({"symbol": SYM, "side": {"type": "string", "enum": ["long", "short"]}, "type": {"type": "string", "enum": ["market", "limit", "stop"]}, "stop": NUM, "target": NUM, "price": NUM, "timeframe": TF}, ["symbol", "side", "type", "stop"]),
      lambda r: f"{r['symbol']} {r['side']} {r['qty']:g}: {'pasa' if r['allowed'] else 'no pasa'} los controles de riesgo.", office=False)
def propose(a, p=nop):
    return {**paper.preview(a["symbol"], a["side"], a["type"], a["stop"], a.get("target"), a.get("price"), tf=a.get("timeframe", "1d")), "proposal": True}


@tool("journal_review", "psychology", "Revisión del diario", "Resultados por activo, estrategia y régimen, e incumplimientos de las reglas propias.", obj({"days": {**INT, "description": "últimos días; omitir = todo"}}))
def journal(a, p=nop):
    r = paper.journal_report(a.get("days"))
    if r["trades"]:
        r["text"] = f"{r['trades']} operaciones, {r['pnl']:+,.2f} USD, expectativa {r['expectancy_r']:+.2f}R. " + (" ".join(r["patterns"]) or "Sin incumplimientos detectados.") + " " + r["text"]
    return r


@tool("prediction_scorecard", "auditor", "Marcador de predicciones", "Compara las predicciones selladas con lo ocurrido: Brier, cobertura de intervalos y propuestas de mejora.", summary=lambda r: r["conclusion"])
def score(a, p=nop):
    predict.resolve()
    return predict.scorecard()


@tool("audit_system", "auditor", "Auditoría", "Repite un cálculo guardado, comprueba que las estrategias no miran al futuro, revisa la antigüedad de los datos y los sellos de las predicciones.")
def audit(a, p=nop):
    out = []

    def add(n, ok, d):
        out.append({"name": n, "ok": ok, "detail": d})
    R = db.runs
    last = db.one(sa.select(R).where(R.c.kind == "run_backtest").order_by(R.c.created_at.desc()))
    if last:
        x = last["result"]
        try:
            s = store.load(x["data"]["symbol"], x["data"]["tf"], x["data"]["source"], start=x["data"]["first_ts"], end=x["data"]["last_ts"])
            if s.data_hash != x["data"]["data_hash"]:
                add("Reproducibilidad", None, "Los datos históricos cambiaron desde ese backtest (revisión del proveedor); no es comparable.")
            else:
                r2 = bt.run(sp.Spec.model_validate(x["spec"]), s, x["metrics"]["capital_initial"], x["costs"], x["seed"], library.event_times(), timing=False)
                ok = abs(r2["metrics"]["capital_final"] - x["metrics"]["capital_final"]) < 1e-6
                add("Reproducibilidad", ok, f"El último backtest {'da' if ok else 'NO da'} el mismo capital final al repetirlo.")
        except ValueError as e:
            add("Reproducibilidad", None, str(e))
    else:
        add("Reproducibilidad", None, "Aún no hay backtests guardados.")
    p(.4)
    for st in library.listing()[:10]:
        m = sp.Spec.model_validate(st["spec"])
        try:
            s = store.load(m.symbols[0], m.timeframe, limit=900)
            bad, full = 0, sp.build_signals(m, s)
            for k in range(300, len(s), 97):
                q = sp.build_signals(m, s.slice(0, k))
                # El último valor recortado depende del horario de la vela siguiente, que sí se conoce.
                bad += sum(int((q[z][:k - 1] != full[z][:k - 1]).sum()) for z in ("long", "short", "exit_long", "exit_short"))
            add(f"Sin sesgo de anticipación · {st['name']}", bad == 0, "Las señales pasadas no cambian al añadir datos futuros." if not bad else f"{bad} señales cambian al añadir datos futuros.")
        except ValueError as e:
            add(f"Sin sesgo de anticipación · {st['name']}", None, str(e))
    old = [f"{x['symbol']} {x['tf']}" for x in store.available() if x["freshness"] != "reciente"]
    add("Actualidad de los datos", not old if store.available() else None, "Todas las series son recientes." if not old else f"{len(old)} series sin actualizar: {', '.join(old[:6])}")
    sc = predict.scorecard()
    add("Sellos de predicciones", sc["tampered"] == 0 if sc["total"] else None, f"{sc['total']} registradas, {sc['tampered']} alteradas.")
    f = sum(x["ok"] is False for x in out)
    return {"checks": out, "text": f"{len(out)} comprobaciones, {f} con problemas." + ("" if not f else " " + "; ".join(x["name"] for x in out if x["ok"] is False))}


@tool("security_check", "security", "Revisión de seguridad", "Integridad del registro de auditoría, intentos fallidos de acceso, permisos de la clave maestra y cifrado de credenciales.")
def sec(a, p=nop):
    import os
    from . import config
    au, k = security.verify_audit(), config.DATA_DIR / "master.key"
    fl = db.one(sa.select(sa.func.count().label("n")).where(db.audit.c.action == "login_failed", db.audit.c.ts > time.time() - 86400))["n"]
    out = [{"name": "Registro de auditoría", "ok": au["ok"], "detail": f"{au['records']} registros encadenados" + ("" if au["ok"] else f"; la cadena se rompe en el {au['broken_at']}")},
           {"name": "Intentos fallidos (24 h)", "ok": fl < 10, "detail": str(fl)},
           {"name": "Clave maestra", "ok": bool(os.environ.get("ATLAS_MASTER_KEY")) or (k.exists() and not k.stat().st_mode & 0o077) or not k.exists(), "detail": "En variable de entorno" if os.environ.get("ATLAS_MASTER_KEY") else "Archivo local con permiso solo del propietario. Guarde una copia aparte." if k.exists() else "Se creará al guardar la primera credencial"},
           {"name": "HTTPS", "ok": True if config.HTTPS_ONLY else None, "detail": "Cookies solo por HTTPS" if config.HTTPS_ONLY else "Uso local sin HTTPS. Antes de exponerlo a internet, active ATLAS_HTTPS detrás de un proxy TLS."},
           {"name": "Operativa con dinero real", "ok": not config.LIVE_TRADING_ENABLED, "detail": "No implementada y desactivada"}]
    return {"checks": out, "text": f"{sum(x['ok'] is False for x in out)} problemas en {len(out)} comprobaciones."}


@tool("remember", "ceo", "Guardar en memoria", "Guarda una preferencia, objetivo o decisión que el usuario pidió recordar.", obj({"text": STR, "kind": {"type": "string", "enum": ["preferencia", "objetivo", "decisión", "aprendizaje"]}}, ["text", "kind"]), lambda r: "Guardado.", office=False)
def remember(a, p=nop):
    if len(a["text"]) > 1000:
        raise ValueError("Demasiado largo: resuma en menos de 1000 caracteres.")
    mid = db.new_id()
    db.run(db.memories.insert().values(id=mid, kind=a["kind"], text=a["text"], created_at=time.time(), origin="atlas"))
    return {"id": mid}


@tool("draft_strategy", "quant", "Traducir estrategia a reglas", "Valida una estrategia escrita en el lenguaje de reglas y devuelve ambigüedades como preguntas. No la guarda: el usuario la revisa y confirma. Esquema: "
      "{name, market: forex|future|reference, symbols:[..], timeframe, indicators:[{id,type,params}], entry_long:{all:[{left,op,right}],any:[]}, entry_short, exit_long, exit_short, stop:{type:atr|pct|ticks|swing,value,trailing}, target:{type:rr|atr|pct|ticks|none,value}, max_bars, filters:{sessions:[asia|london|newyork],weekdays,min_vol,max_vol,event_blackout_hours}, risk_pct, invalidation, notes}. "
      "op: > < >= <= crosses_above crosses_below. Operandos: número, open/high/low/close/volume, id de indicador, id.salida, con [n] para n barras atrás. Indicadores: " + ", ".join(f"{k}{v[1]}→{'/'.join(v[0])}" for k, v in ind.REGISTRY.items()),
      obj({"spec": {"type": "object"}}, ["spec"]), lambda r: r["description"], office=False)
def draft(a, p=nop):
    m = library.parse(a["spec"])
    return {"draft": True, "spec": m.model_dump(), "description": sp.describe(m), "issues": sp.review(m)}


@tool("full_review", "ceo", "Revisión completa", "Atlas encarga a varios agentes el estudio de un activo (técnico, estadístico, consenso, economía y noticias) y pasa el resultado por auditoría.", obj({"symbol": SYM}, ["symbol"]), store=True)
def review(a, p=nop):
    sym, parts = instruments.get(a["symbol"]).symbol, []
    plan = [("technical_analysis", {"symbol": sym}), ("statistics_profile", {"symbol": sym}), ("ensemble_forecast", {"symbol": sym}), ("macro_snapshot", {}), ("news_recent", {"limit": 5}), ("scan_signals", {}), ("risk_status", {}), ("audit_system", {})]
    for k, (n, x) in enumerate(plan):
        try:
            r = call(n, x, "Atlas CEO")
            parts.append({"tool": n, "agent": TOOLS[n].agent, "title": TOOLS[n].title, "text": TOOLS[n].summary(r), "run_id": r.get("run_id"), "ok": True})
            if n == "ensemble_forecast":
                con, data = r["conclusion"], r["data"]
        except (ValueError, RuntimeError) as e:
            parts.append({"tool": n, "agent": TOOLS[n].agent, "title": TOOLS[n].title, "text": str(e), "ok": False})
        p((k + 1) / len(plan))
    ok = {x["tool"]: x["ok"] for x in parts}
    if ok["ensemble_forecast"]:
        t = f"{sym}: {con['state']}. " + ("No hay base cuantitativa para considerar una operación por dirección." if con["state"] == "evidencia insuficiente" else "El consenso muestra un sesgo con respaldo fuera de muestra; confirme con una estrategia validada.")
    else:
        t, data = f"{sym}: no se pudo calcular el consenso. " + next(x["text"] for x in parts if x["tool"] == "ensemble_forecast"), []
    return {"symbol": sym, "parts": parts, "data": data, "text": t}
