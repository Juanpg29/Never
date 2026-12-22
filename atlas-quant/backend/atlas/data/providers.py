"""Conectores a fuentes reales y autorizadas. Cada uno falla de forma explícita; ninguno inventa datos."""
from __future__ import annotations

import csv
import hashlib
import io
import re
import time
import zipfile
from calendar import timegm
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime

import httpx
import numpy as np
import pandas as pd
import sqlalchemy as sa
from defusedxml import ElementTree as ET

from .. import __version__, db, instruments, security
from . import store

UA = {"User-Agent": f"AtlasQuant/{__version__}"}


class ProviderError(RuntimeError):
    pass


class NeedsKey(ProviderError):
    pass


def _get(provider: str, url: str, params: dict | None = None, headers: dict | None = None, timeout: float = 60) -> httpx.Response:
    t0 = time.perf_counter()
    err = None
    try:
        for attempt in range(3):
            try:
                r = httpx.get(url, params=params, headers={**UA, **(headers or {})}, timeout=timeout, follow_redirects=True)
            except httpx.TransportError as e:
                # Nunca se incluye la URL en el error: puede llevar la clave de API.
                err = f"sin conexión con {httpx.URL(url).host} ({type(e).__name__})"
                if isinstance(e, httpx.ProxyError):
                    break
            else:
                if r.status_code == 200:
                    _log(provider, True, f"{len(r.content)} bytes", t0)
                    return r
                err = f"{httpx.URL(url).host} respondió {r.status_code}"
                if r.status_code not in (429, 500, 502, 503, 504):
                    break
            time.sleep(1.5 * (attempt + 1))
    except Exception as e:  # noqa: BLE001 - se registra y se vuelve a lanzar
        err = type(e).__name__
        raise
    finally:
        if err:
            _log(provider, False, err, t0)
    raise ProviderError(f"{provider}: {err}")


def _log(provider: str, ok: bool, detail: str, t0: float) -> None:
    db.run(db.provider_log.insert().values(provider=provider, ts=time.time(), ok=ok, detail=detail[:300],
                                           ms=(time.perf_counter() - t0) * 1000))


def _day(s: str) -> int:
    return timegm(datetime.strptime(s[:10], "%Y-%m-%d").timetuple())


# --- Banco Central Europeo: tipos de referencia diarios desde 1999 -------------------------------
ECB_CCY = ["USD", "GBP", "JPY", "CHF", "AUD", "CAD", "NZD"]


def parse_ecb(raw: bytes) -> pd.DataFrame:
    """Archivo histórico oficial (eurofxref-hist.zip): una fila por día y una columna por divisa, por euro."""
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        info = z.infolist()[0]
        if info.file_size > 50_000_000:
            raise ProviderError("ecb: archivo demasiado grande.")
        f = pd.read_csv(io.BytesIO(z.read(info)), na_values=["N/A"], skipinitialspace=True)
    f.columns = [c.strip() for c in f.columns]
    return f.set_index("Date")[ECB_CCY].apply(pd.to_numeric, errors="coerce").sort_index()


def ecb_pairs(eur: pd.DataFrame) -> dict[str, pd.Series]:
    """Los cruces se derivan de los tipos del euro del mismo instante (14:15 CET)."""
    e = {**{c: eur[c] for c in eur.columns}, "EUR": pd.Series(1.0, index=eur.index)}
    out = {}
    for i in instruments.CATALOG.values():
        if i.cls == "forex" and i.base in e and i.quote in e:
            out[i.symbol] = (e[i.quote] / e[i.base]).dropna()
    return out


def sync_ecb() -> dict:
    last = db.one(sa.select(sa.func.max(db.bars.c.ts).label("t")).where(db.bars.c.source == "ecb"))["t"]
    start = "1999-01-04" if not last else time.strftime("%Y-%m-%d", time.gmtime(last - 10 * 86400))
    r = _get("ecb", "https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist.zip")
    f = parse_ecb(r.content)
    n = 0
    for sym, p in ecb_pairs(f[f.index >= start]).items():
        ts = [_day(d) for d in p.index]
        n += store.save_bars(sym, "1d", "ecb", pd.DataFrame({"ts": ts, "o": p.values, "h": p.values, "l": p.values, "c": p.values}),
                             "reference_close", note="Tipo de referencia del BCE (≈14:15 CET). Cruces derivados vía EUR. No es un precio negociable.")
    return {"rows": n, "detail": f"{n} precios de 10 pares"}


# --- FRED ----------------------------------------------------------------------------------------
FRED = [  # id, título, unidades, frecuencia, grupo
    ("DFF", "Tasa efectiva de fondos federales", "%", "diaria", "Tasas"), ("SOFR", "SOFR", "%", "diaria", "Tasas"),
    ("DGS3MO", "Tesoro EE. UU. 3 meses", "%", "diaria", "Curva"), ("DGS1", "Tesoro EE. UU. 1 año", "%", "diaria", "Curva"),
    ("DGS2", "Tesoro EE. UU. 2 años", "%", "diaria", "Curva"), ("DGS5", "Tesoro EE. UU. 5 años", "%", "diaria", "Curva"),
    ("DGS10", "Tesoro EE. UU. 10 años", "%", "diaria", "Curva"), ("DGS30", "Tesoro EE. UU. 30 años", "%", "diaria", "Curva"),
    ("T10Y2Y", "Diferencial 10 años − 2 años", "puntos", "diaria", "Curva"),
    ("T10YIE", "Inflación implícita a 10 años", "%", "diaria", "Expectativas"), ("T5YIFR", "Inflación implícita 5a5a", "%", "diaria", "Expectativas"),
    ("CPIAUCSL", "CPI general", "índice", "mensual", "Inflación"), ("CPILFESL", "CPI subyacente", "índice", "mensual", "Inflación"),
    ("PPIFIS", "PPI demanda final", "índice", "mensual", "Inflación"), ("PCEPI", "PCE", "índice", "mensual", "Inflación"),
    ("PCEPILFE", "PCE subyacente", "índice", "mensual", "Inflación"), ("PAYEMS", "Nóminas no agrícolas (NFP)", "miles", "mensual", "Empleo"),
    ("UNRATE", "Desempleo", "%", "mensual", "Empleo"), ("ICSA", "Solicitudes iniciales de desempleo", "personas", "semanal", "Empleo"),
    ("GDPC1", "PIB real", "miles de millones USD 2017", "trimestral", "Actividad"), ("INDPRO", "Producción industrial", "índice", "mensual", "Actividad"),
    ("RSAFS", "Ventas minoristas", "millones USD", "mensual", "Actividad"), ("UMCSENT", "Confianza del consumidor (Michigan)", "índice", "mensual", "Sentimiento"),
    ("NFCI", "Condiciones financieras (Chicago Fed)", "índice", "semanal", "Sentimiento"), ("BAMLH0A0HYM2", "Diferencial high yield", "%", "diaria", "Sentimiento"),
    ("ECBDFR", "Tasa de depósito del BCE", "%", "diaria", "Tasas"), ("IRSTCI01JPM156N", "Tasa a un día de Japón", "%", "mensual", "Tasas"),
    ("IRSTCI01GBM156N", "Tasa a un día del Reino Unido", "%", "mensual", "Tasas"),
]
FRED_REF = {"SP500": "SP500", "NASDAQ100": "NASDAQ100", "DJIA": "DJIA", "VIXCLS": "VIX", "DTWEXBGS": "USDBROAD",
            "DCOILWTICO": "WTISPOT", "DHHNGSP": "NGSPOT"}


def parse_fred_csv(text: str) -> tuple[list[int], list[float]]:
    ts, vals = [], []
    for row in list(csv.reader(io.StringIO(text)))[1:]:
        if len(row) == 2 and row[1] not in (".", ""):
            ts.append(_day(row[0]))
            vals.append(float(row[1]))
    if not ts:
        raise ProviderError("FRED devolvió una serie vacía.")
    return ts, vals


def fred_series(sid: str) -> tuple[list[int], list[float]]:
    key = security.get_secret("FRED_API_KEY")
    if key:
        d = _get("fred", "https://api.stlouisfed.org/fred/series/observations",
                 {"series_id": sid, "api_key": key, "file_type": "json"}).json()["observations"]
        pts = [(_day(o["date"]), float(o["value"])) for o in d if o["value"] != "."]
        return [p[0] for p in pts], [p[1] for p in pts]
    return parse_fred_csv(_get("fred", "https://fred.stlouisfed.org/graph/fredgraph.csv", {"id": sid}).text)


def sync_fred() -> dict:
    n, errors = 0, []
    for sid, title, units, freq, grp in FRED:
        try:
            n += store.save_macro(sid, "FRED", title, units, freq, grp, *fred_series(sid))
        except ProviderError as e:
            errors.append(f"{sid}: {e}")
            if "sin conexión" in str(e):
                raise
    for sid, sym in FRED_REF.items():
        try:
            ts, v = fred_series(sid)
            v = np.array(v)
            n += store.save_bars(sym, "1d", "fred", pd.DataFrame({"ts": ts, "o": v, "h": v, "l": v, "c": v}), "reference_close",
                                 note=f"FRED {sid}. Cierre diario; " + instruments.get(sym).note)
        except ProviderError as e:
            errors.append(f"{sid}: {e}")
    if n == 0:
        raise ProviderError("; ".join(errors)[:500])
    return {"rows": n, "detail": f"{n} observaciones", "errors": errors}


def sync_fred_calendar() -> dict:
    """Fechas de publicación oficiales. Este servicio de FRED exige clave (gratuita). No trae hora ni consenso."""
    key = security.get_secret("FRED_API_KEY")
    if not key:
        raise NeedsKey("El calendario usa la API de FRED, que pide una clave gratuita (FRED_API_KEY).")
    want = {10: ("CPI", "alta"), 46: ("PPI", "media"), 50: ("Empleo EE. UU. (NFP)", "alta"), 53: ("PIB", "alta"),
            54: ("PCE e ingresos personales", "alta"), 9: ("Ventas minoristas", "media"), 13: ("Producción industrial", "media"),
            180: ("Solicitudes de desempleo", "media"), 101: ("Comunicado del FOMC", "alta")}
    today = time.strftime("%Y-%m-%d", time.gmtime())
    end = time.strftime("%Y-%m-%d", time.gmtime(time.time() + 60 * 86400))
    recs = []
    for rid, (name, imp) in want.items():
        d = _get("fred", "https://api.stlouisfed.org/fred/release/dates", {
            "release_id": rid, "api_key": key, "file_type": "json", "realtime_start": today, "realtime_end": end,
            "include_release_dates_with_no_data": "true", "sort_order": "asc"}).json()["release_dates"]
        recs += [{"id": f"fred-{rid}-{x['date']}", "ts": _day(x["date"]), "name": name, "source": "FRED",
                  "precision": "día", "importance": imp} for x in d if today <= x["date"] <= end]
    return {"rows": db.upsert(db.events, recs), "detail": f"{len(recs)} publicaciones próximas"}


# --- CFTC: Commitments of Traders (formato legacy, solo futuros) ---------------------------------
COT_FIELDS = {"open_interest_all": "oi", "noncomm_positions_long_all": "spec_long", "noncomm_positions_short_all": "spec_short",
              "comm_positions_long_all": "comm_long", "comm_positions_short_all": "comm_short"}


def sync_cot() -> dict:
    codes = sorted({i.cot for i in instruments.CATALOG.values() if i.cot})
    quoted = ",".join(f"'{c}'" for c in codes)
    data = _get("cftc", "https://publicreporting.cftc.gov/resource/6dca-aqww.json", {
        "$select": "report_date_as_yyyy_mm_dd,cftc_contract_market_code,contract_market_name," + ",".join(COT_FIELDS),
        "$where": f"cftc_contract_market_code in ({quoted}) AND report_date_as_yyyy_mm_dd > '2006-01-01'",
        "$limit": 60000, "$order": "report_date_as_yyyy_mm_dd"}, timeout=120).json()
    if not data:
        raise ProviderError("CFTC no devolvió registros.")
    f = pd.DataFrame(data)
    n = 0
    for code, g in f.groupby("cftc_contract_market_code"):
        ts = [_day(d) for d in g["report_date_as_yyyy_mm_dd"]]
        name = g["contract_market_name"].iloc[-1]
        for col, k in COT_FIELDS.items():
            n += store.save_macro(f"COT:{code}:{k}", "CFTC", f"{name} · {k}", "contratos", "semanal", "COT", ts,
                                  pd.to_numeric(g[col], errors="coerce").values)
    return {"rows": n, "detail": f"{f['cftc_contract_market_code'].nunique()} contratos, hasta {max(f['report_date_as_yyyy_mm_dd'])[:10]}"}


# --- Noticias: comunicados oficiales de bancos centrales -----------------------------------------
FEEDS = {"Reserva Federal": "https://www.federalreserve.gov/feeds/press_all.xml",
         "Banco Central Europeo": "https://www.ecb.europa.eu/rss/press.html",
         "Banco de Inglaterra": "https://www.bankofengland.co.uk/rss/news"}


def parse_rss(xml: str, source: str) -> list[dict]:
    out = []
    for it in ET.fromstring(xml).iter():
        if it.tag.split("}")[-1] != "item":
            continue
        d = {c.tag.split("}")[-1]: (c.text or "").strip() for c in it}
        url = d.get("link", "")
        if not d.get("title") or not url.startswith("https://"):
            continue
        try:
            when = parsedate_to_datetime(d["pubDate"]).timestamp() if d.get("pubDate") else \
                datetime.fromisoformat(d["date"].replace("Z", "+00:00")).timestamp()
        except (KeyError, ValueError, TypeError):
            continue
        out.append({"id": hashlib.sha256(url.encode()).hexdigest(), "source": source, "title": d["title"][:500], "url": url[:900],
                    "published_at": when, "summary": re.sub(r"<[^>]+>", "", d.get("description", ""))[:1000], "fetched_at": time.time()})
    return out


def sync_news() -> dict:
    n, errors = 0, []
    for name, url in FEEDS.items():
        try:
            n += db.upsert(db.news, parse_rss(_get("news", url).text, name))
        except (ProviderError, ET.ParseError) as e:
            errors.append(f"{name}: {e}")
    if n == 0:
        raise ProviderError("; ".join(errors)[:500])
    return {"rows": n, "detail": f"{n} comunicados", "errors": errors}


# --- arXiv ---------------------------------------------------------------------------------------
def parse_arxiv(xml: str) -> list[dict]:
    a = "{http://www.w3.org/2005/Atom}"
    out = []
    for e in ET.fromstring(xml).iter(a + "entry"):
        url = (e.findtext(a + "id") or "").replace("http://", "https://")
        if "/abs/" not in url:
            continue
        out.append({"id": "arxiv:" + url.split("/abs/")[1], "source": "arXiv", "title": " ".join((e.findtext(a + "title") or "").split()),
                    "authors": [x.findtext(a + "name") for x in e.iter(a + "author")], "published": (e.findtext(a + "published") or "")[:10],
                    "url": url, "abstract": " ".join((e.findtext(a + "summary") or "").split()), "fetched_at": time.time()})
    return out


def search_arxiv(query: str = "", limit: int = 25) -> list[dict]:
    cats = "(cat:q-fin.ST OR cat:q-fin.TR OR cat:q-fin.PM OR cat:q-fin.RM OR cat:q-fin.CP OR cat:q-fin.MF)"
    words = re.findall(r"[\w-]+", query)[:8]
    q = cats + "".join(f" AND all:{w}" for w in words)
    res = parse_arxiv(_get("arxiv", "https://export.arxiv.org/api/query", {
        "search_query": q, "max_results": min(limit, 50), "sortBy": "relevance" if words else "submittedDate", "sortOrder": "descending"}).text)
    known = {p["id"] for p in db.rows(sa.select(db.papers.c.id))}
    db.upsert(db.papers, [{**p, "review": None, "status": "nuevo"} for p in res if p["id"] not in known])
    return res


# --- Proveedores OHLC con cuenta del usuario ------------------------------------------------------
TD_TF = {"1m": "1min", "5m": "5min", "15m": "15min", "30m": "30min", "1h": "1h", "4h": "4h", "1d": "1day", "1w": "1week"}


def sync_twelvedata(symbol: str, tf: str) -> dict:
    key = security.get_secret("TWELVEDATA_API_KEY")
    if not key:
        raise NeedsKey("Twelve Data necesita TWELVEDATA_API_KEY (hay plan gratuito con límites).")
    i = instruments.get(symbol)
    if i.cls != "forex":
        raise ProviderError("Este conector de Twelve Data solo cubre Forex; los futuros de CME requieren un proveedor con licencia.")
    d = _get("twelvedata", "https://api.twelvedata.com/time_series", {
        "symbol": f"{i.base}/{i.quote}", "interval": TD_TF[tf], "outputsize": 5000, "timezone": "UTC", "order": "ASC"},
        headers={"Authorization": f"apikey {key}"}).json()
    if d.get("status") != "ok":
        raise ProviderError("Twelve Data: " + str(d.get("message", "respuesta inesperada")).replace(key, "***")[:300])
    f = pd.DataFrame(d["values"])
    f["ts"] = [timegm(pd.Timestamp(x).timetuple()) for x in f["datetime"]]
    f = f.rename(columns={"open": "o", "high": "h", "low": "l", "close": "c"}).astype({k: float for k in "ohlc"})
    f = f[f["ts"] + store.TF_SECONDS[tf] <= time.time()]  # descarta la vela aún abierta
    return {"rows": store.save_bars(i.symbol, tf, "twelvedata", f, "ohlc", note="Twelve Data, precio medio indicativo"), "detail": f"{i.symbol} {tf}"}


OA_TF = {"1m": "M1", "5m": "M5", "15m": "M15", "30m": "M30", "1h": "H1", "4h": "H4", "1d": "D", "1w": "W"}


def sync_oanda(symbol: str, tf: str) -> dict:
    tok = security.get_secret("OANDA_TOKEN")
    if not tok:
        raise NeedsKey("OANDA necesita OANDA_TOKEN de una cuenta demo (gratuita).")
    i = instruments.get(symbol)
    if i.cls != "forex":
        raise ProviderError("Este conector de OANDA solo cubre Forex.")
    d = _get("oanda", f"https://api-fxpractice.oanda.com/v3/instruments/{i.base}_{i.quote}/candles",
             {"granularity": OA_TF[tf], "count": 5000, "price": "M", "alignmentTimezone": "UTC", "dailyAlignment": 0},
             headers={"Authorization": f"Bearer {tok}"}).json()
    f = pd.DataFrame([{"ts": int(datetime.fromisoformat(c["time"][:19]).replace(tzinfo=timezone.utc).timestamp()),
                       **{k: float(c["mid"][k]) for k in "ohlc"}, "v": c["volume"]} for c in d["candles"] if c["complete"]])
    return {"rows": store.save_bars(i.symbol, tf, "oanda", f, "ohlc", "tick", "OANDA demo, precio medio. El volumen es número de cotizaciones, no volumen real."),
            "detail": f"{i.symbol} {tf}"}


# --- Importación de archivos del usuario (MetaTrader 5, NinjaTrader, HistData, genérico) -----------
def import_csv(symbol: str, tf: str, raw: bytes, tz: str = "UTC", volume_kind: str = "real") -> dict:
    i = instruments.get(symbol)
    if tf not in store.TF_SECONDS:
        raise ValueError(f"Temporalidad no reconocida: {tf}")
    text = raw.decode("utf-8-sig", errors="replace") if raw[:2] not in (b"\xff\xfe", b"\xfe\xff") else raw.decode("utf-16")
    first = text.strip().splitlines()[0] if text.strip() else ""
    if not first:
        raise ValueError("El archivo está vacío.")
    sep = max(",;\t", key=first.count)
    has_header = bool(re.search(r"open|close|apertura|cierre", first, re.I))
    f = pd.read_csv(io.StringIO(text), sep=sep, header=0 if has_header else None, dtype=str)
    if has_header:
        f.columns = [re.sub(r"[<>\s]", "", str(c)).lower() for c in f.columns]
        alias = {"date": "date", "fecha": "date", "time": "time", "hora": "time", "datetime": "date", "timestamp": "date",
                 "open": "o", "apertura": "o", "high": "h", "maximo": "h", "máximo": "h", "low": "l", "minimo": "l", "mínimo": "l",
                 "close": "c", "cierre": "c", "volume": "v", "vol": "v", "volumen": "v", "tickvol": "tv"}
        f = f.rename(columns={c: alias[c] for c in f.columns if c in alias})
        if "date" not in f and "time" in f:
            f = f.rename(columns={"time": "date"})
    else:  # HistData: fecha;o;h;l;c;v  ·  MT4: fecha,hora,o,h,l,c,v
        n = f.shape[1]
        f.columns = (["date", "o", "h", "l", "c", "v"] if n == 6 else ["date", "time", "o", "h", "l", "c", "v"] if n == 7 else ["date", "o", "h", "l", "c"] if n == 5 else [str(k) for k in range(n)])
    miss = [k for k in ("date", "o", "h", "l", "c") if k not in f]
    if miss:
        raise ValueError("Faltan columnas: " + ", ".join({"date": "fecha", "o": "apertura", "h": "máximo", "l": "mínimo", "c": "cierre"}[k] for k in miss))
    when = f["date"].str.strip() + ((" " + f["time"].str.strip()) if "time" in f else "")
    if when.str.fullmatch(r"\d{10}").all():
        ts = when.astype(np.int64)
    else:
        sample = when.iloc[0]
        fmt = "%Y%m%d %H%M%S" if re.fullmatch(r"\d{8} \d{6}", sample) else None
        dt = pd.to_datetime(when.str.replace(".", "-", regex=False) if fmt is None else when, format=fmt or "mixed", errors="coerce", yearfirst=True)
        if dt.isna().mean() > 0.01:
            raise ValueError("No se reconoce el formato de fecha. Use AAAA-MM-DD HH:MM.")
        if dt.dt.tz is None:
            dt = dt.dt.tz_localize(tz, ambiguous="NaT", nonexistent="NaT")
        dt = dt.dt.tz_convert("UTC")
        ts = (dt - pd.Timestamp("1970-01-01", tz="UTC")) // pd.Timedelta(seconds=1)
    g = pd.DataFrame({"ts": ts, **{k: pd.to_numeric(f[k], errors="coerce") for k in "ohlc"}})
    kind = "none"
    if "v" in f and pd.to_numeric(f["v"], errors="coerce").fillna(0).sum() > 0:
        g["v"], kind = pd.to_numeric(f["v"], errors="coerce"), volume_kind if i.cls == "future" else "tick"
    elif "tv" in f:
        g["v"], kind = pd.to_numeric(f["tv"], errors="coerce"), "tick"
    flat = bool((g["h"] == g["l"]).mean() > 0.9)
    n = store.save_bars(i.symbol, tf, "csv", g, "reference_close" if flat else "ohlc", kind, "Archivo importado por el usuario")
    return {"rows": n, "detail": f"{n} velas de {i.symbol} {tf}", "discarded": len(f) - n}


GLOBAL_SYNC = {"ecb": sync_ecb, "fred": sync_fred, "fred_calendar": sync_fred_calendar, "cftc": sync_cot, "news": sync_news}
SYMBOL_SYNC = {"twelvedata": sync_twelvedata, "oanda": sync_oanda}
