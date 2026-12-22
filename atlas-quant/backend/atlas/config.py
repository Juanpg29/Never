"""Configuración por variables de entorno. Ningún secreto vive en el código."""
from __future__ import annotations

import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DATA_DIR = Path(os.environ.get("ATLAS_DATA_DIR", ROOT / "data"))
DATABASE_URL = os.environ.get("ATLAS_DATABASE_URL", f"sqlite:///{DATA_DIR / 'atlas.db'}")
FRONTEND_DIST = Path(os.environ.get("ATLAS_FRONTEND_DIST", ROOT / "frontend" / "dist"))
HTTPS_ONLY = os.environ.get("ATLAS_HTTPS", "0") == "1"
SESSION_HOURS = int(os.environ.get("ATLAS_SESSION_HOURS", "12"))
LLM_MODEL = os.environ.get("ATLAS_LLM_MODEL", "claude-opus-5-6")
WORKERS = int(os.environ.get("ATLAS_WORKERS", "3"))
SCHEDULER = os.environ.get("ATLAS_SCHEDULER", "1") == "1"
# La ejecución con dinero real no está implementada. Esta constante existe para que
# cualquier integración futura tenga que cambiarla de forma explícita y auditable.
LIVE_TRADING_ENABLED = False
