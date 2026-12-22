"""Configuración por variables de entorno. Ningún secreto vive en el código."""
from __future__ import annotations

import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DATA_DIR = Path(os.environ.get("ATLAS_DATA_DIR", ROOT / "data"))


def _db_url(u: str) -> str:
    """Acepta la dirección tal como la copia el proveedor (Neon, Supabase, Render), aunque venga dentro de psql '...'."""
    u = u.strip().removeprefix("psql ").strip().strip("'\"")
    for p in ("postgres://", "postgresql://"):
        if u.startswith(p):
            return "postgresql+psycopg://" + u[len(p):]
    return u or f"sqlite:///{DATA_DIR / 'atlas.db'}"


DATABASE_URL = _db_url(os.environ.get("ATLAS_DATABASE_URL", ""))
FRONTEND_DIST = Path(os.environ.get("ATLAS_FRONTEND_DIST", ROOT / "frontend" / "dist"))
# Código que se pide al crear la cuenta del propietario desde internet. Si falta, se genera uno en el servidor.
SETUP_CODE = os.environ.get("ATLAS_SETUP_CODE", "").strip()
# Cabecera donde el proxy del alojamiento anota la IP del visitante. Vacía si no hay proxy: así nadie puede falsearla.
IP_HEADER = os.environ.get("ATLAS_IP_HEADER", "").strip().lower()
HTTPS_ONLY = os.environ.get("ATLAS_HTTPS", "0") == "1"
SESSION_HOURS = int(os.environ.get("ATLAS_SESSION_HOURS", "12"))
LLM_MODEL = os.environ.get("ATLAS_LLM_MODEL", "claude-opus-5-6")
WORKERS = int(os.environ.get("ATLAS_WORKERS", "3"))
SCHEDULER = os.environ.get("ATLAS_SCHEDULER", "1") == "1"
# La ejecución con dinero real no está implementada. Esta constante existe para que
# cualquier integración futura tenga que cambiarla de forma explícita y auditable.
LIVE_TRADING_ENABLED = False
