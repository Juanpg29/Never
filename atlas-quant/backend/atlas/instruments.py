"""Catálogo de instrumentos y matemática de contratos: pips, ticks, lotes, margen y conversión a USD.

Las especificaciones de futuros son las publicadas por CME Group (tamaño y tick). Los márgenes NO se
incluyen como dato: CME y cada bróker los cambian con frecuencia, así que el usuario los configura.
"""
from __future__ import annotations

import math
from dataclasses import asdict, dataclass


@dataclass(frozen=True)
class Instrument:
    symbol: str
    name: str
    cls: str               # forex | future | reference
    tick: float            # pip en forex, tick mínimo en futuros
    unit: float            # unidades por lote estándar o multiplicador del contrato
    step: float            # incremento mínimo de tamaño (lotes o contratos)
    base: str = ""
    quote: str = "USD"
    exchange: str = ""
    months: str = ""       # ciclo principal de vencimientos
    cot: str = ""          # código de contrato en los informes COT de la CFTC
    digits: int = 2
    spread: float = 1.0    # supuesto EDITABLE de spread, en pips/ticks
    commission: float = 0  # supuesto EDITABLE por lote/contrato y lado, en USD
    note: str = ""

    @property
    def tick_value(self) -> float:
        """Valor de un tick/pip por lote o contrato, en la divisa de cotización."""
        return self.tick * self.unit


def _fx(s, name, spread, cot=""):
    q = s[3:]
    jpy = q == "JPY"
    return Instrument(s, name, "forex", 0.01 if jpy else 0.0001, 100_000, 0.01, s[:3], q, "OTC", "", cot,
                      3 if jpy else 5, spread, 3.5)


def _fu(s, name, tick, mult, ex, months, cot="", digits=2, comm=2.25, note=""):
    return Instrument(s, name, "future", tick, mult, 1, "", "USD", ex, months, cot, digits, 1.0, comm, note)


Q, ALL = "HMUZ", "FGHJKMNQUVXZ"
CATALOG: dict[str, Instrument] = {i.symbol: i for i in [
    _fx("EURUSD", "Euro / Dólar", 0.8, "099741"), _fx("GBPUSD", "Libra / Dólar", 1.1, "096742"),
    _fx("USDJPY", "Dólar / Yen", 0.9, "097741"), _fx("USDCHF", "Dólar / Franco suizo", 1.3, "092741"),
    _fx("AUDUSD", "Dólar australiano / Dólar", 1.0, "232741"), _fx("USDCAD", "Dólar / Dólar canadiense", 1.3, "090741"),
    _fx("NZDUSD", "Dólar neozelandés / Dólar", 1.4, "112741"), _fx("EURJPY", "Euro / Yen", 1.4),
    _fx("GBPJPY", "Libra / Yen", 2.0), _fx("EURGBP", "Euro / Libra", 1.1),
    _fu("ES", "E-mini S&P 500", 0.25, 50, "CME", Q, "13874A"), _fu("MES", "Micro E-mini S&P 500", 0.25, 5, "CME", Q, "13874A", comm=0.62),
    _fu("NQ", "E-mini Nasdaq-100", 0.25, 20, "CME", Q, "209742"), _fu("MNQ", "Micro E-mini Nasdaq-100", 0.25, 2, "CME", Q, "209742", comm=0.62),
    _fu("YM", "E-mini Dow", 1, 5, "CBOT", Q, "124603", 0), _fu("MYM", "Micro E-mini Dow", 1, 0.5, "CBOT", Q, "124603", 0, 0.62),
    _fu("RTY", "E-mini Russell 2000", 0.1, 50, "CME", Q, "239742", 1), _fu("M2K", "Micro E-mini Russell 2000", 0.1, 5, "CME", Q, "239742", 1, 0.62),
    _fu("GC", "Oro", 0.1, 100, "COMEX", "GJMQVZ", "088691", 1), _fu("MGC", "Micro oro", 0.1, 10, "COMEX", "GJMQVZ", "088691", 1, 0.85),
    _fu("SI", "Plata", 0.005, 5000, "COMEX", "HKNUZ", "084691", 3),
    _fu("CL", "Petróleo WTI", 0.01, 1000, "NYMEX", ALL, "067651"), _fu("MCL", "Micro petróleo WTI", 0.01, 100, "NYMEX", ALL, "067651", comm=0.85),
    _fu("NG", "Gas natural", 0.001, 10_000, "NYMEX", ALL, "023651", 3),
    _fu("6E", "Futuro del euro", 0.00005, 125_000, "CME", Q, "099741", 5), _fu("6B", "Futuro de la libra", 0.0001, 62_500, "CME", Q, "096742", 4),
    _fu("6J", "Futuro del yen", 0.0000005, 12_500_000, "CME", Q, "097741", 7), _fu("6A", "Futuro del dólar australiano", 0.00005, 100_000, "CME", Q, "232741", 5),
    _fu("6C", "Futuro del dólar canadiense", 0.00005, 100_000, "CME", Q, "090741", 5), _fu("6S", "Futuro del franco suizo", 0.00005, 125_000, "CME", Q, "092741", 5),
    _fu("ZN", "Bono del Tesoro a 10 años", 1 / 64, 1000, "CBOT", Q, "043602", 6), _fu("ZB", "Bono del Tesoro a 30 años", 1 / 32, 1000, "CBOT", Q, "020601", 5),
    _fu("ZF", "Bono del Tesoro a 5 años", 1 / 128, 1000, "CBOT", Q, "044601", 7), _fu("ZT", "Bono del Tesoro a 2 años", 1 / 256, 2000, "CBOT", Q, "042601", 8),
]}

# Índices y precios al contado de FRED. Sirven para investigar; no son futuros negociables.
REFERENCE = {i.symbol: i for i in [
    Instrument("SP500", "S&P 500 (índice)", "reference", 0.01, 1, 0.01, note="Índice al contado, no el futuro ES"),
    Instrument("NASDAQ100", "Nasdaq-100 (índice)", "reference", 0.01, 1, 0.01, note="Índice al contado, no el futuro NQ"),
    Instrument("DJIA", "Dow Jones Industrial (índice)", "reference", 0.01, 1, 0.01, note="Índice al contado, no el futuro YM"),
    Instrument("VIX", "VIX", "reference", 0.01, 1, 0.01, note="Volatilidad implícita; no se puede comprar directamente"),
    Instrument("USDBROAD", "Dólar ponderado (amplio, Fed)", "reference", 0.0001, 1, 0.01, digits=4, note="Índice de la Reserva Federal; no es el DXY de ICE"),
    Instrument("WTISPOT", "WTI al contado (Cushing)", "reference", 0.01, 1, 0.01, note="Precio al contado de EIA, no el futuro CL"),
    Instrument("NGSPOT", "Gas natural al contado (Henry Hub)", "reference", 0.01, 1, 0.01, note="Precio al contado de EIA, no el futuro NG"),
]}
ALL_INSTRUMENTS = {**CATALOG, **REFERENCE}


def get(symbol: str) -> Instrument:
    s = symbol.upper().replace("/", "").replace("_", "").strip()
    if s not in ALL_INSTRUMENTS:
        raise ValueError(f"Instrumento desconocido: {symbol}")
    return ALL_INSTRUMENTS[s]


def public(i: Instrument) -> dict:
    return {**asdict(i), "tick_value": i.tick_value}


def quote_to_usd(inst: Instrument, price: float, rates: dict[str, float] | None = None) -> float:
    """USD por unidad de la divisa de cotización. `rates` lleva pares al contado, p. ej. {'GBPUSD': 1.27}."""
    if inst.quote == "USD":
        return 1.0
    if inst.base == "USD":
        return 1.0 / price
    rates = rates or {}
    if inst.quote + "USD" in rates:
        return rates[inst.quote + "USD"]
    if "USD" + inst.quote in rates:
        return 1.0 / rates["USD" + inst.quote]
    raise ValueError(f"Hace falta el tipo de cambio {inst.quote}/USD para valorar {inst.symbol} en dólares.")


def conversion_pair(inst: Instrument) -> str | None:
    if inst.quote == "USD" or inst.base == "USD":
        return None
    return inst.quote + "USD" if inst.quote + "USD" in CATALOG else "USD" + inst.quote


def position_size(inst: Instrument, equity: float, risk_pct: float, entry: float, stop: float, q2u: float = 1.0,
                  commission: float | None = None, spread_ticks: float | None = None, max_leverage: float | None = None) -> dict:
    """Tamaño que limita la pérdida (incluidos costos) al riesgo elegido. Siempre redondea hacia abajo."""
    if equity <= 0 or risk_pct <= 0:
        raise ValueError("El capital y el riesgo deben ser positivos.")
    dist = abs(entry - stop)
    if dist <= 0:
        raise ValueError("La entrada y el Stop Loss no pueden ser iguales.")
    commission = inst.commission if commission is None else commission
    spread_ticks = inst.spread if spread_ticks is None else spread_ticks
    budget = equity * risk_pct / 100
    per_unit = (dist + spread_ticks * inst.tick) * inst.unit * q2u + 2 * commission
    raw = budget / per_unit
    capped = False
    notional_1 = entry * inst.unit * q2u
    if max_leverage and raw * notional_1 > equity * max_leverage:
        raw, capped = equity * max_leverage / notional_1, True
    size = math.floor(raw / inst.step + 1e-9) * inst.step
    size = round(size, 8)
    loss = size * per_unit
    return {"size": size, "unit_label": "contratos" if inst.cls == "future" else "lotes", "raw_size": raw,
            "risk_budget_usd": budget, "risk_usd": loss, "risk_pct_effective": 100 * loss / equity,
            "distance_ticks": dist / inst.tick, "tick_value_usd": inst.tick_value * q2u,
            "notional_usd": size * notional_1, "leverage": size * notional_1 / equity, "leverage_capped": capped,
            "tradable": size > 0,
            "min_risk_usd": inst.step * per_unit,
            "message": None if size > 0 else (
                f"El tamaño mínimo ({inst.step:g}) arriesga ${inst.step * per_unit:,.2f}, más que su límite de ${budget:,.2f}. "
                "Con este capital y este stop la operación no cabe en su regla de riesgo.")}
