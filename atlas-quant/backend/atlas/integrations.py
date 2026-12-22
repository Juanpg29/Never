"""Catálogo de integraciones: qué está conectado de verdad, qué falta y qué exige cada proveedor."""
from __future__ import annotations

import sqlalchemy as sa

from . import db, security

# Precios consultados el 22-dic-2026 mediante buscador, no en la página de cada proveedor: confirme antes de pagar.
ITEMS = [
    {"id": "ecb", "name": "Banco Central Europeo", "state": "implementada", "covers": "Tipos de referencia diarios de los 10 pares desde 1999", "auth": "Ninguna", "cost": "Gratis", "license": "Reutilización libre citando la fuente",
     "limits": "Una fijación al día (≈14:15 CET). No es un precio negociable ni trae máximos y mínimos.", "url": "https://data.ecb.europa.eu"},
    {"id": "fred", "name": "FRED (Fed de San Luis)", "state": "implementada", "covers": "Tasas, inflación, empleo, curva, índices de referencia", "auth": "Opcional: FRED_API_KEY", "key": "FRED_API_KEY", "cost": "Gratis", "license": "Algunas series (S&P, ICE) tienen derechos de terceros: uso personal",
     "limits": "120 solicitudes por minuto con clave", "url": "https://fred.stlouisfed.org/docs/api/api_key.html"},
    {"id": "fred_calendar", "name": "Calendario de publicaciones (FRED)", "state": "implementada", "covers": "Fechas oficiales de CPI, NFP, PIB, PCE, FOMC", "auth": "FRED_API_KEY (gratuita)", "key": "FRED_API_KEY", "cost": "Gratis", "license": "Uso personal", "limits": "Solo el día: no trae hora ni consenso", "url": "https://fred.stlouisfed.org/docs/api/api_key.html"},
    {"id": "cftc", "name": "CFTC · Commitments of Traders", "state": "implementada", "covers": "Posicionamiento semanal y Open Interest de futuros", "auth": "Ninguna", "cost": "Gratis", "license": "Dominio público", "limits": "Semanal, con tres días de retraso", "url": "https://publicreporting.cftc.gov"},
    {"id": "news", "name": "Fed, BCE y Banco de Inglaterra (RSS)", "state": "implementada", "covers": "Comunicados y discursos oficiales", "auth": "Ninguna", "cost": "Gratis", "license": "Reutilización citando la fuente", "limits": "Solo fuentes oficiales, no prensa", "url": "https://www.federalreserve.gov/feeds/feeds.htm"},
    {"id": "arxiv", "name": "arXiv", "state": "implementada", "covers": "Publicaciones de finanzas cuantitativas", "auth": "Ninguna", "cost": "Gratis", "license": "Metadatos CC0", "limits": "Una solicitud cada 3 segundos", "url": "https://info.arxiv.org/help/api"},
    {"id": "twelvedata", "name": "Twelve Data", "state": "implementada", "covers": "Forex OHLC desde 1 minuto", "auth": "TWELVEDATA_API_KEY", "key": "TWELVEDATA_API_KEY", "cost": "Gratis con 800 créditos al día y 8 por minuto. El primer plan de pago aparece entre 29 y 79 USD al mes según la fuente", "license": "Uso personal en el plan gratuito", "limits": "5000 velas por solicitud", "url": "https://twelvedata.com/pricing"},
    {"id": "oanda", "name": "OANDA (cuenta demo)", "state": "implementada", "covers": "Forex OHLC desde 1 minuto, con volumen de cotizaciones", "auth": "OANDA_TOKEN", "key": "OANDA_TOKEN", "cost": "Gratis con cuenta demo", "license": "Según el contrato de su cuenta; disponibilidad por país", "limits": "Solo lectura de datos: no envía órdenes", "url": "https://developer.oanda.com"},
    {"id": "anthropic", "name": "Anthropic (cerebro conversacional de Atlas)", "state": "implementada", "covers": "Conversación, lectura de PDF e imágenes, traducción de estrategias", "auth": "ANTHROPIC_API_KEY", "key": "ANTHROPIC_API_KEY", "cost": "Por uso: 4 USD por millón de tokens de entrada y 20 USD por millón de salida", "license": "Contrato de Anthropic; retención de 30 días", "limits": "Tope diario de gasto configurable", "url": "https://platform.claude.com"},
    {"id": "csv", "name": "Archivos de MetaTrader 5, NinjaTrader e HistData", "state": "implementada", "covers": "Historial OHLCV exportado por usted, incluidos futuros", "auth": "Ninguna", "cost": "Gratis", "license": "La de su proveedor de datos", "limits": "Los futuros deben venir como contrato continuo ajustado", "url": ""},
    {"id": "tradingview", "name": "Alertas de TradingView (webhook)", "state": "implementada", "covers": "Recibe alertas de sus indicadores y las guarda como señales pendientes", "auth": "Dirección secreta propia", "cost": "Exige plan de pago: Essential, unos 15 USD al mes", "license": "Contrato de TradingView", "limits": "Requiere que ATLAS sea accesible desde internet con HTTPS", "url": "https://www.tradingview.com/pricing/"},
    {"id": "databento", "name": "Databento", "state": "no implementada", "covers": "Futuros CME en tiempo real e históricos, incluida profundidad", "auth": "Clave de API", "cost": "Unos 199 USD al mes el plan Standard con tiempo real; el histórico suelto se paga por uso", "license": "Exige aceptar la licencia de CME", "limits": "Recomendada para futuros cuando autorice el gasto", "url": "https://databento.com/pricing"},
    {"id": "ib", "name": "Interactive Brokers", "state": "no implementada", "covers": "Datos y órdenes en Forex y futuros", "auth": "Cuenta y TWS o IB Gateway en su equipo", "cost": "Sin costo por la API; los datos de CME se cobran cada mes (la tasa de la bolsa para particulares ronda 1,55 USD por mercado, sin contar el recargo del bróker)", "license": "Contrato de cliente", "limits": "Necesita un programa abierto en su equipo", "url": "https://www.interactivebrokers.com/en/trading/ib-api.php"},
    {"id": "mt5", "name": "MetaTrader 5 en vivo", "state": "no implementada", "covers": "Datos y órdenes del bróker", "auth": "Terminal MT5 en Windows", "cost": "Gratis", "license": "La de su bróker", "limits": "La biblioteca oficial solo funciona en Windows. Use la importación de archivos.", "url": "https://www.mql5.com/en/docs/python_metatrader5"},
    {"id": "tradovate", "name": "Tradovate", "state": "no implementada", "covers": "Futuros: datos y órdenes", "auth": "Cuenta con acceso a la API", "cost": "Unos 25 USD al mes por la API; los datos por API exigen licencia de CME, entre 290 y 500 USD al mes según usuarios", "license": "Contrato de cliente", "limits": "", "url": "https://api.tradovate.com"},
    {"id": "ninjatrader", "name": "NinjaTrader en vivo", "state": "no implementada", "covers": "Futuros", "auth": "Programa de escritorio en Windows", "cost": "Según licencia", "license": "Contrato de cliente", "limits": "Use la importación de archivos.", "url": "https://ninjatrader.com"},
    {"id": "consensus", "name": "Consenso de economistas", "state": "no implementada", "covers": "Pronóstico y dato anterior de cada publicación, para medir sorpresas", "auth": "Clave de API", "cost": "Desde unos 149 USD al mes en Trading Economics; confirme que el plan incluya el calendario", "license": "Comercial", "limits": "Sin este dato no se calcula la sorpresa económica", "url": "https://tradingeconomics.com/api/pricing.aspx"},
]
SECRETS = {i["key"] for i in ITEMS if i.get("key")}


def status() -> list[dict]:
    L = db.provider_log
    out = []
    for i in ITEMS:
        r = db.one(sa.select(L).where(L.c.provider == {"fred_calendar": "fred"}.get(i["id"], i["id"])).order_by(L.c.id.desc()).limit(1))
        ok = db.one(sa.select(sa.func.max(L.c.ts).label("t")).where(L.c.provider == {"fred_calendar": "fred"}.get(i["id"], i["id"]), L.c.ok.is_(True)))["t"]
        has = bool(security.get_secret(i["key"])) if i.get("key") else None
        need = i["id"] in ("fred_calendar", "twelvedata", "oanda", "anthropic") and not has
        st = "no implementada" if i["state"] != "implementada" else "falta clave" if need else "sin comprobar" if r is None else "funcionando" if r["ok"] else "con error"
        if i["id"] in ("csv", "tradingview"):
            st = "disponible"
        if i["id"] == "anthropic" and has:
            m = db.one(sa.select(db.messages.c.created_at).where(db.messages.c.role == "assistant", db.messages.c.meta["model"].as_string().is_not(None)).limit(1))
            st = "funcionando" if m else "sin comprobar"
        out.append({**i, "status": st, "has_key": has, "last": r, "last_ok": ok})
    return out
