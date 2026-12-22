"""Aprendizaje automático con validación temporal purgada y comparación obligatoria contra referencias simples."""
from __future__ import annotations

import numpy as np
from sklearn.ensemble import ExtraTreesClassifier, HistGradientBoostingClassifier, RandomForestClassifier
from sklearn.gaussian_process import GaussianProcessClassifier
from sklearn.gaussian_process.kernels import RBF
from sklearn.inspection import permutation_importance
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
from sklearn.neural_network import MLPClassifier
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC

from ..data.store import Series
from . import indicators as ind
from .ensemble import dm_test

FEATURES = {"ret1": "Rendimiento 1 barra", "ret5": "Rendimiento 5 barras", "ret20": "Rendimiento 20 barras", "ret60": "Rendimiento 60 barras", "vol20": "Volatilidad 20",
            "volratio": "Volatilidad 10/60", "rsi14": "RSI 14", "z20": "Puntuación z 20", "dist100": "Distancia a la media 100", "macdh": "Histograma MACD", "pos55": "Posición en rango 55", "dow": "Día de la semana"}


def features(s: Series) -> np.ndarray:
    lc = np.log(s.c)
    d = lambda k: np.r_[np.full(k, np.nan), lc[k:] - lc[:-k]]  # noqa: E731
    v10, v20, v60 = (ind.realized_vol(s.c, n) for n in (10, 20, 60))
    hi, lo = ind.highest(s.h, 55), ind.lowest(s.l, 55)
    with np.errstate(invalid="ignore", divide="ignore"):
        return np.c_[d(1), d(5), d(20), d(60), v20, v10 / v60, ind.rsi(s.c), ind.zscore(s.c), lc - np.log(ind.sma(s.c, 100)), ind.macd(s.c)[2] / s.c,
                     np.where(hi > lo, (s.c - lo) / (hi - lo), .5), (s.ts // 86400 + 3) % 7]


def models(seed: int) -> dict:
    sc = StandardScaler
    return {"logistic": ("Regresión logística", make_pipeline(sc(), LogisticRegression(alpha=10.0))),
            "forest": ("Random Forest", RandomForestClassifier(200, max_depth=4, min_samples_leaf=40, n_jobs=2, random_state=seed)),
            "extra": ("Extra Trees", ExtraTreesClassifier(200, max_depth=5, min_samples_leaf=40, n_jobs=2, random_state=seed)),
            "gbm": ("Gradient Boosting (histogramas)", HistGradientBoostingClassifier(max_depth=3, learning_rate=.03, max_iter=120, l2_regularization=5, min_samples_leaf=60, random_state=seed)),
            "svm": ("Máquina de vectores de soporte", make_pipeline(sc(), SVC(C=.3))),
            "gp": ("Proceso gaussiano", make_pipeline(sc(), GaussianProcessClassifier(1.0 * RBF(4.0), optimizer=None, random_state=seed))),
            "mlp": ("Red neuronal (2 capas)", make_pipeline(sc(), MLPClassifier((16, 8), alpha=1.0, learning_rate_init=.003, max_iter=120, early_stopping=True, random_state=seed)))}


def _proba(m, name, Xtr, ytr, Xte):
    if name == "gp" and len(Xtr) > 600:  # coste cúbico: usa las 600 observaciones más recientes
        Xtr, ytr = Xtr[-600:], ytr[-600:]
    if name == "svm":
        # Calibración de Platt con el último 20% del entrenamiento, nunca con la prueba.
        k = int(len(Xtr) * .8)
        m.fit(Xtr[:k], ytr[:k])
        cal = LogisticRegression().fit(m.decision_function(Xtr[k:])[:, None], ytr[k:])
        return cal.predict_proba(m.decision_function(Xte)[:, None])[:, 1]
    m.fit(Xtr, ytr)
    return m.predict_proba(Xte)[:, 1]


def run(s: Series, horizon: int = 5, folds: int = 6, chosen: list[str] | None = None, seed: int = 0, progress=lambda x: None) -> dict:
    X, lc = features(s), np.log(s.c)
    fut = np.r_[lc[horizon:] - lc[:-horizon], np.full(horizon, np.nan)]
    ok = np.isfinite(X).all(axis=1) & np.isfinite(fut) & (fut != 0)
    idx = np.flatnonzero(ok)
    X, y, n = X[idx], (fut[idx] > 0).astype(int), len(idx)
    if n < 800:
        raise ValueError(f"Hacen falta al menos 800 observaciones útiles; hay {n}.")
    all_m = models(seed)
    chosen = [c for c in (chosen or ["logistic", "forest", "gbm", "mlp"]) if c in all_m]
    if not chosen:
        raise ValueError("Elija al menos un modelo.")
    start, bounds = int(n * .4), None
    bounds = np.linspace(start, n, folds + 1).astype(int)
    P = {c: np.full(n, np.nan) for c in chosen}
    ref, last, step = np.full(n, np.nan), {}, 0
    for f in range(folds):
        a, b = bounds[f], bounds[f + 1]
        # Purga: se quitan del entrenamiento las etiquetas cuyo futuro alcanza la ventana de prueba.
        tr = np.flatnonzero(idx[:a] + horizon < idx[a])
        ref[a:b] = y[tr].mean()
        for c in chosen:
            m = models(seed)[c][1]
            P[c][a:b] = _proba(m, c, X[tr], y[tr], X[a:b])
            last[c] = (m, a, b)
            step += 1
            progress(step / (folds * len(chosen)))
    T = slice(start, n)
    yt, base = y[T], (ref[T] - y[T]) ** 2
    out = []
    for c in chosen:
        p = np.clip(P[c][T], 1e-6, 1 - 1e-6)
        br = (p - yt) ** 2
        t, pv = dm_test(br - base, lag=horizon - 1)
        hit = ((p > .5) == yt)
        w = max(60, len(hit) // 40)
        roll = np.convolve(br - base, np.ones(w) / w, "valid")
        ii = np.unique(np.linspace(0, len(roll) - 1, 200).astype(int))
        m, a, b = last[c]
        imp = None
        if c not in ("svm", "gp"):
            q = permutation_importance(m, X[a:b], y[a:b], scoring="neg_brier_score", n_repeats=5, random_state=seed)
            imp = sorted(({"feature": nm, "importance": v, "sd": sd} for nm, v, sd in zip(FEATURES.values(), q.importances_mean, q.importances_std)), key=lambda z: -z["importance"])
        k = len(br) // 2
        out.append({"id": c, "name": all_m[c][0], "brier": br.mean(), "brier_reference": base.mean(), "skill": 1 - br.mean() / base.mean(), "p_value": pv, "better": bool(t < 0 and pv < .05),
                    "log_loss": float(-(yt * np.log(p) + (1 - yt) * np.log(1 - p)).mean()), "accuracy": hit.mean(), "auc": roc_auc_score(yt, p) if 0 < yt.mean() < 1 else None,
                    "skill_first_half": 1 - br[:k].mean() / base[:k].mean(), "skill_second_half": 1 - br[k:].mean() / base[k:].mean(),
                    "rolling": {"ts": s.ts[idx[T][ii + w - 1]], "excess_brier": roll[ii]}, "importance": imp})
    good = [m["name"] for m in out if m["better"]]
    naive = max(yt.mean(), 1 - yt.mean())
    return {"data": s.meta(), "horizon": horizon, "folds": folds, "seed": seed, "observations": n, "test_observations": len(yt), "effective_observations": len(yt) // horizon,
            "majority_accuracy": naive, "up_rate": yt.mean(), "models": out, "features": list(FEATURES.values()),
            "verdict": (f"{', '.join(good)} mejora la referencia de forma significativa fuera de muestra. Con {len(out)} modelos probados conviene repetirlo en otro activo antes de confiar." if good
                        else "Ningún modelo mejora de forma significativa a la frecuencia histórica de subidas. No hay base para usarlos como señal."),
            "protocol": f"Ventana creciente de {folds} tramos, purga de {horizon} barras entre entrenamiento y prueba; escalado y calibración ajustados solo con el entrenamiento."}
