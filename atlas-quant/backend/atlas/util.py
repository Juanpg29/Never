from __future__ import annotations

import math
from typing import Any

import numpy as np


def clean(o: Any) -> Any:
    """Convierte a tipos JSON; NaN e infinito pasan a null para no mostrar números falsos."""
    if isinstance(o, dict):
        return {str(k): clean(v) for k, v in o.items()}
    if isinstance(o, (list, tuple)):
        return [clean(v) for v in o]
    if isinstance(o, np.ndarray):
        return clean(o.tolist())
    if isinstance(o, np.generic):
        return clean(o.item())
    if isinstance(o, float) and not math.isfinite(o):
        return None
    return o
