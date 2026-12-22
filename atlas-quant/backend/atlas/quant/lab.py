"""ATLAS QUANT LAB: catálogo de modelos con ficha científica y ejecución real."""
from __future__ import annotations

import warnings
from dataclasses import dataclass, field
from typing import Callable

import numpy as np
from scipy import optimize, stats


from . import ensemble, indicators as ind, nonlinear as nl, pricing as px




@dataclass
class Model:
    id: str
    name: str
    cat: str
    needs: str                    # none | one | many
    formula: list[str]
    variables: dict[str, str]
    assumptions: list[str]
    use: str
    limits: str
    refs: list[str]
    params: list[dict]
    fn: Callable
    levels: dict[str, str] = field(default_factory=dict)

    def card(self) -> dict:
        return {k: getattr(self, k) for k in ("id", "name", "cat", "needs", "formula", "variables", "assumptions", "use", "limits", "refs", "params", "levels")}


REG: dict[str, Model] = {}


def P(name, label, default, lo, hi, step=None, integer=False, options=None):
    return {"name": name, "label": label, "default": default, "min": lo, "max": hi, "step": step, "integer": integer, "options": options}


def model(id, name, cat, needs="none", formula=(), variables=None, assumptions=(), use="", limits="", refs=(), params=(), levels=None):  # noqa: A002
    def deco(fn):
        REG[id] = Model(id, name, cat, needs, list(formula), variables or {}, list(assumptions), use, limits, list(refs), list(params), fn, levels or {})
        return fn
    return deco


def K(label, value, fmt="num", note=None):
    return {"label": label, "value": value, "fmt": fmt, "note": note}


def line(title, x, series, xtype="num", xlabel="", ylabel="", bands=(), refs=(), log=False, note=None):
    return {"type": "line", "title": title, "x": x, "xtype": xtype, "xlabel": xlabel, "ylabel": ylabel, "bands": list(bands), "refs": list(refs), "log": log, "note": note,
            "series": [{"name": n, "y": y} for n, y in series]}


def hist(title, x, xlabel="", overlay=(), bins=60, refs=()):
    x = np.asarray(x)
    lo, hi = np.quantile(x, [.001, .999])
    c, e = np.histogram(x, bins=bins, range=(lo, hi), density=False)
    g = np.linspace(lo, hi, 200)
    return {"type": "hist", "title": title, "edges": e, "counts": c / (len(x) * np.diff(e)), "xlabel": xlabel, "ylabel": "Densidad", "refs": list(refs),
            "overlay": [{"name": nm, "x": g, "y": f(g)} for nm, f in overlay]}


def bars(title, labels, values, ylabel="", fmt="num", refs=()):
    return {"type": "bar", "title": title, "labels": labels, "values": values, "ylabel": ylabel, "fmt": fmt, "refs": list(refs)}


def heat(title, xs, ys, z, fmt="num", diverging=False, xlabel="", ylabel=""):
    return {"type": "heatmap", "title": title, "xs": xs, "ys": ys, "z": z, "fmt": fmt, "diverging": diverging, "xlabel": xlabel, "ylabel": ylabel}


def scatter(title, x, y, xlabel="", ylabel="", fit=None):
    return {"type": "scatter", "title": title, "x": x, "y": y, "xlabel": xlabel, "ylabel": ylabel, "fit": fit}


def surface(title, x, y, z, xlabel, ylabel, zlabel):
    return {"type": "surface", "title": title, "x": x, "y": y, "z": z, "xlabel": xlabel, "ylabel": ylabel, "zlabel": zlabel}


def out(summary, charts=(), text="", tables=(), warn=()):
    return {"summary": list(summary), "charts": list(charts), "text": text, "tables": list(tables), "warnings": list(warn)}


def thin(a, n=1200):
    return a if len(a) <= n else a[np.unique(np.linspace(0, len(a) - 1, n).astype(int))]


def _r(s):
    if (s.c <= 0).any():
        raise ValueError("Este modelo usa rendimientos logarítmicos y la serie tiene precios nulos o negativos.")
    r = s.log_returns()
    if len(r) < 250:
        raise ValueError(f"Hacen falta al menos 250 rendimientos; hay {len(r)}.")
    return r


def _py(s):
    return ind.PER_YEAR.get(s.tf, 252)


SEED = P("seed", "Semilla", 42, 0, 1_000_000, 1, True)

# ================================ PROBABILIDAD Y ESTADÍSTICA =====================================


@model("distribution", "Distribución de rendimientos", "Probabilidad y estadística", "one",
       [r"f(x)=\frac{\Gamma(\frac{\nu+1}{2})}{\sqrt{\nu\pi}\,\sigma\,\Gamma(\frac{\nu}{2})}\left(1+\frac{(x-\mu)^2}{\nu\sigma^2}\right)^{-\frac{\nu+1}{2}}", r"AIC=2k-2\ln\hat L"],
       {"ν": "grados de libertad: cuanto menor, más pesadas las colas", "μ, σ": "posición y escala"}, ["Observaciones intercambiables: ignora la agrupación de volatilidad"],
       "Decidir si la normal sirve para medir riesgo en este activo.", "Una distribución incondicional no dice nada de la volatilidad de mañana.",
       ["Cont, R. (2001). Empirical properties of asset returns. Quantitative Finance 1, 223–236.", "Jarque, C. y Bera, A. (1987). A test for normality. Int. Statistical Review 55."],
       levels={"intro": "Compara la forma real de los movimientos con la campana de Gauss. Si las colas reales son más gruesas, los días extremos ocurren mucho más de lo que la campana dice.",
               "maestría": "Se ajustan normal, Laplace y t de Student por máxima verosimilitud y se comparan por AIC. Jarque-Bera contrasta asimetría y curtosis conjuntas.",
               "doctorado": "El AIC supone observaciones independientes. Con heterocedasticidad condicional la t incondicional mezcla regímenes: conviene repetir el ajuste sobre residuos estandarizados de un GARCH."})
def _dist(s, p):
    r = _r(s) * 100
    fits = {"Normal": (stats.norm, stats.norm.fit(r)), "Laplace": (stats.laplace, stats.laplace.fit(r)), "t de Student": (stats.t, stats.t.fit(r))}
    rows = [{"Distribución": k, "AIC": 2 * len(a) - 2 * d.logpdf(r, *a).sum(), "KS": stats.kstest(r, d.cdf, args=a).statistic} for k, (d, a) in fits.items()]
    best = min(rows, key=lambda q: q["AIC"])["Distribución"]
    jb, nu, sd = stats.jarque_bera(r), fits["t de Student"][1][0], r.std()
    k4, exp4 = int((np.abs(r - r.mean()) > 4 * sd).sum()), 2 * stats.norm.sf(4) * len(r)
    q = (np.arange(1, len(r) + 1) - .5) / len(r)
    xs, ys = thin(stats.norm.ppf(q), 500), thin(np.sort((r - r.mean()) / sd), 500)
    return out([K("Mejor ajuste", best, "text"), K("Curtosis en exceso", stats.kurtosis(r)), K("Asimetría", stats.skew(r)), K("ν de la t", nu),
                K("Jarque-Bera p", jb.pvalue, "p"), K("Días de más de 4σ", k4, "int", f"la normal esperaría {exp4:.1f}")],
               [hist("Rendimientos y ajustes", r, "Rendimiento (%)", [(k, lambda g, d=d, a=a: d.pdf(g, *a)) for k, (d, a) in fits.items() if k != "Laplace"]),
                scatter("Cuantiles observados frente a los de la normal", xs, ys, "Cuantil normal", "Cuantil observado", {"slope": 1, "intercept": 0})],
               f"{best} describe mejor estos {len(r):,} rendimientos. " + ("La normal queda rechazada: usarla subestima las pérdidas extremas." if jb.pvalue < .01 else "No se rechaza la normalidad."), [{"title": "Comparación", "rows": rows}])


@model("evt", "Valores extremos (GPD)", "Probabilidad y estadística", "one", [r"P(X-u>y\mid X>u)=\left(1+\xi\frac{y}{\beta}\right)^{-1/\xi}", r"VaR_q=u+\frac{\beta}{\xi}\left[\left(\frac{n}{N_u}(1-q)\right)^{-\xi}-1\right]"],
       {"u": "umbral de pérdidas", "ξ": "forma de la cola: mayor que 0 indica cola pesada", "β": "escala"}, ["Excesos aproximadamente independientes sobre un umbral alto"],
       "Estimar pérdidas raras (99.9%) donde casi no hay datos.", "Muy sensible al umbral; los excesos llegan agrupados y la incertidumbre real es mayor que la mostrada.",
       ["McNeil, A. y Frey, R. (2000). Estimation of tail-related risk measures. J. Empirical Finance 7, 271–300."], [P("q", "Umbral (percentil de pérdidas)", 95, 85, 99, .5), SEED])
def _evt(s, p):
    x = -_r(s) * 100
    u = np.percentile(x, p["q"])
    e = x[x > u] - u
    if len(e) < 30:
        raise ValueError(f"Solo hay {len(e)} pérdidas sobre el umbral; baje el percentil (mínimo 30).")

    def risk(e):
        xi, _, b = stats.genpareto.fit(e, floc=0)
        f = lambda q: u + b / xi * ((len(x) / len(e) * (1 - q)) ** (-xi) - 1) if abs(xi) > 1e-6 else u - b * np.log(len(x) / len(e) * (1 - q))  # noqa: E731
        return xi, b, f(.99), f(.999)
    xi, b, v99, v999 = risk(e)
    rng = np.random.default_rng(p["seed"])
    bs = np.array([risk(rng.choice(e, len(e)))[3] for _ in range(200)])
    qs = np.linspace(.95, .9995, 120)
    ev = [u + b / xi * ((len(x) / len(e) * (1 - q)) ** (-xi) - 1) if q > 1 - len(e) / len(x) else np.quantile(x, q) for q in qs]
    return out([K("ξ (forma de cola)", xi), K("VaR 99%", v99 / 100, "pct"), K("VaR 99.9%", v999 / 100, "pct", f"IC 95%: {np.quantile(bs, .025):.2f}% a {np.quantile(bs, .975):.2f}%"),
                K("VaR 99.9% normal", (x.mean() + 3.09 * x.std()) / 100, "pct"), K("Excesos usados", len(e), "int"), K("ES 99%", (v99 + b - xi * u) / (1 - xi) / 100 if xi < 1 else None, "pct")],
               [line("Pérdida según nivel de confianza", qs * 100, [("GPD", ev), ("Normal", x.mean() + x.std() * stats.norm.ppf(qs)), ("Empírico", np.quantile(x, qs))], xlabel="Confianza (%)", ylabel="Pérdida (%)"),
                hist("Excesos sobre el umbral", e, "Exceso (%)", [("GPD ajustada", lambda g: stats.genpareto.pdf(g, xi, 0, b))], 30)],
               "Cola pesada: las pérdidas extremas superan claramente lo que daría una normal." if xi > .05 else "La cola no es claramente más pesada que la exponencial.")


@model("bayes_winrate", "Tasa de acierto bayesiana", "Probabilidad y estadística", "none", [r"p\mid k,n\sim Beta(\alpha+k,\ \beta+n-k)", r"p^*=\frac{1+c}{1+R}"], {"k": "ganadoras", "n": "operaciones", "R": "relación beneficio-riesgo", "c": "costos en R"},
       ["Operaciones independientes con la misma probabilidad"], "Saber cuánta certeza da un historial corto sobre la tasa de acierto real.", "Si el mercado cambia de régimen, la tasa no es constante.",
       ["Gelman, A. et al. (2013). Bayesian Data Analysis, 3.ª ed., cap. 2."], [P("wins", "Ganadoras", 12, 0, 10000, 1, True), P("n", "Operaciones", 40, 1, 10000, 1, True), P("a", "α previa", 1, .1, 500, .1), P("b", "β previa", 1, .1, 500, .1),
                                                                               P("rr", "Relación R", 4, .1, 50, .1), P("cost", "Costos (R)", .05, 0, 3, .01)],
       levels={"intro": "Con 12 aciertos en 40 operaciones la tasa observada es 30%, pero la verdadera puede ser bastante distinta. Este modelo dibuja qué valores son creíbles.",
               "maestría": "La Beta es conjugada de la binomial: la posterior se obtiene sumando éxitos y fallos a los parámetros previos.",
               "doctorado": "La independencia es el supuesto débil. Con dependencia serial el tamaño muestral efectivo es menor y la posterior queda demasiado estrecha; un modelo jerárquico por régimen sería preferible."})
def _bw(_, p):
    if p["wins"] > p["n"]:
        raise ValueError("Las ganadoras no pueden superar el total.")
    d, be = stats.beta(p["a"] + p["wins"], p["b"] + p["n"] - p["wins"]), (1 + p["cost"]) / (1 + p["rr"])
    g = np.linspace(0, 1, 400)
    pr = float(d.sf(be))
    return out([K("P(expectativa positiva)", pr, "pct"), K("Tasa de equilibrio", be, "pct"), K("Media posterior", d.mean(), "pct"), K("Intervalo creíble 95%", f"{d.ppf(.025):.1%} a {d.ppf(.975):.1%}", "text"), K("Expectativa media", d.mean() * p["rr"] - (1 - d.mean()) - p["cost"], "r")],
               [line("Densidad posterior de la tasa de acierto", g * 100, [("Posterior", d.pdf(g)), ("Previa", stats.beta.pdf(np.clip(g, .003, .997), p["a"], p["b"]))], xlabel="Tasa de acierto (%)", ylabel="Densidad", refs=[{"axis": "x", "value": be * 100, "label": "Equilibrio"}])],
               f"Con estos datos, la probabilidad de que la expectativa sea positiva es {pr:.0%}." + (" Aún no es concluyente." if .05 < pr < .95 else ""))


@model("markov", "Cadena de Markov de direcciones", "Probabilidad y estadística", "one", [r"P_{ij}=P(S_{t+1}=j\mid S_t=i)", r"\chi^2=\sum_{ij}\frac{(O_{ij}-E_{ij})^2}{E_{ij}}"], {"S": "estado: baja, plana, sube"}, ["Orden 1 y probabilidades constantes"],
       "Comprobar si el movimiento de hoy cambia la probabilidad del de mañana.", "Un resultado significativo puede ser demasiado pequeño para cubrir el spread.", ["Norris, J. (1997). Markov Chains. Cambridge."], [P("flat", "Umbral de plano (σ)", .25, 0, 2, .05)])
def _markov(s, p):
    r = _r(s)
    st = np.where(r > p["flat"] * r.std(), 2, np.where(r < -p["flat"] * r.std(), 0, 1))
    if p["flat"] == 0:
        st = np.where(r > 0, 2, 0)
    ids = sorted(set(st.tolist()))
    nm = [["Baja", "Plana", "Sube"][i] for i in ids]
    O = np.array([[((st[:-1] == a) & (st[1:] == b)).sum() for b in ids] for a in ids], float)  # noqa: E741
    pv, T = stats.chi2_contingency(O).pvalue, O / O.sum(axis=1, keepdims=True)
    w, v = np.linalg.eig(T.T)
    pi = np.real(v[:, np.argmax(np.real(w))])
    V = np.sqrt(stats.chi2_contingency(O).statistic / O.sum() / (len(ids) - 1))
    return out([K("p de independencia", pv, "p"), K("V de Cramér", V, "num", "0 = sin relación, 1 = total"), K("Transiciones", O.sum(), "int")], [heat("Probabilidad de transición (hoy → mañana)", nm, nm, T, "pct", xlabel="Mañana", ylabel="Hoy"), bars("Distribución estacionaria", nm, pi / pi.sum(), "Probabilidad", "pct")],
               "No hay evidencia de que la dirección de hoy informe sobre la de mañana." if pv > .05 else f"Hay dependencia estadística, pero su tamaño es {'muy pequeño' if V < .1 else 'apreciable'} (V = {V:.3f}).")


@model("hmm", "Regímenes ocultos de Markov", "Probabilidad y estadística", "one", [r"r_t\mid S_t=k\sim N(0,\sigma_k^2)", r"P(S_{t+1}=j\mid S_t=i)=A_{ij}"], {"σₖ": "volatilidad de cada régimen", "A": "matriz de transición"}, ["Dos regímenes", "Rendimientos gaussianos dentro de cada régimen"],
       "Distinguir periodos de calma y de tensión para ajustar el riesgo.", "La gráfica usa probabilidades filtradas, pero los parámetros se estiman con toda la muestra: no es una señal histórica operable.", ["Hamilton, J. (1989). A new approach to the economic analysis of nonstationary time series. Econometrica 57."])
def _hmm(s, p):
    r = _r(s)
    sg, A, al, ll = ensemble.fit_regimes(r, 150)
    bic = -2 * ll + 5 * np.log(len(r))
    b0 = -2 * stats.norm.logpdf(r, 0, r.std()).sum() + np.log(len(r))
    y = np.sqrt(_py(s))
    ts = s.ts[1:]
    i = np.unique(np.linspace(0, len(ts) - 1, 1200).astype(int))
    return out([K("Volatilidad en calma", sg[0] * y, "pct"), K("Volatilidad en tensión", sg[1] * y, "pct"), K("P(tensión) ahora", al[-1, 1], "pct"), K("Duración media de la calma", 1 / (1 - A[0, 0]), "num", "barras"), K("Duración media de la tensión", 1 / (1 - A[1, 1]), "num", "barras"), K("Mejora de BIC", b0 - bic, "num", "positivo favorece dos regímenes")],
               [line("Probabilidad filtrada de tensión", ts[i], [("P(tensión)", al[i, 1])], "date", ylabel="Probabilidad"), heat("Transición entre regímenes", ["Calma", "Tensión"], ["Calma", "Tensión"], A, "pct", xlabel="Siguiente", ylabel="Actual")],
               f"El mercado está ahora en {'tensión' if al[-1, 1] > .5 else 'calma'} con probabilidad {max(al[-1]):.0%}.")


@model("copula", "Cópula y dependencia en colas", "Probabilidad y estadística", "many", [r"F(x,y)=C(F_X(x),F_Y(y))", r"\lambda=2\,t_{\nu+1}\!\left(-\sqrt{\frac{(\nu+1)(1-\rho)}{1+\rho}}\right)"], {"ρ": "correlación de la cópula", "λ": "probabilidad de extremos conjuntos"}, ["Dependencia constante en el tiempo"],
       "Medir si dos activos se hunden juntos más de lo que indica su correlación.", "Compara solo cópulas gaussiana y t, simétricas en ambas colas.", ["Demarta, S. y McNeil, A. (2005). The t copula and related copulas. Int. Statistical Review 73."])
def _copula(ss, p):
    R, names, _ = _aligned(ss, 2)
    U = stats.rankdata(R, axis=0) / (len(R) + 1)
    rho0 = np.sin(np.pi / 2 * stats.kendalltau(R[:, 0], R[:, 1]).statistic)

    def llt(q):
        rho, nu = np.tanh(q[0]), 2.05 + np.exp(q[1])
        z = stats.t.ppf(U, nu)
        return -(stats.multivariate_t.logpdf(z, [0, 0], [[1, rho], [rho, 1]], nu) - stats.t.logpdf(z, nu).sum(axis=1)).sum()
    f = optimize.minimize(llt, [np.arctanh(np.clip(rho0, -.99, .99)), np.log(4)], method="Nelder-Mead")
    rho, nu = np.tanh(f.x[0]), 2.05 + np.exp(f.x[1])
    z = stats.norm.ppf(U)
    rg = np.corrcoef(z.T)[0, 1]
    lg = (stats.multivariate_normal.logpdf(z, [0, 0], [[1, rg], [rg, 1]]) - stats.norm.logpdf(z).sum(axis=1)).sum()
    lam = 2 * stats.t.cdf(-np.sqrt((nu + 1) * (1 - rho) / (1 + rho)), nu + 1)
    emp = float(((U[:, 0] < .05) & (U[:, 1] < .05)).mean() / .05)
    return out([K("ρ de la cópula t", rho), K("ν", nu), K("Dependencia de cola λ", lam, "pct"), K("P(ambos en su 5% peor | uno lo está)", emp, "pct", "observado"), K("Ventaja de AIC de la t", 2 * (-f.fun - lg) - 2), K("Correlación lineal", np.corrcoef(R.T)[0, 1])],
               [scatter(f"{names[0]} y {names[1]} en rangos uniformes", thin(U[:, 0], 1500), thin(U[:, 1], 1500), names[0], names[1])],
               f"Cuando uno cae al 5% peor, el otro también lo hace el {emp:.0%} de las veces.")


def _aligned(ss, m=None):
    if len(ss) < 2:
        raise ValueError("Elija al menos dos activos.")
    ss = ss[:m] if m else ss
    com = ss[0].ts
    for s in ss[1:]:
        com = np.intersect1d(com, s.ts)
    if len(com) < 250:
        raise ValueError(f"Los activos solo comparten {len(com)} fechas; hacen falta 250.")
    C = np.c_[tuple(s.c[np.searchsorted(s.ts, com)] for s in ss)]
    if (C <= 0).any():
        raise ValueError("Hay precios nulos o negativos en el periodo elegido.")
    return np.diff(np.log(C), axis=0), [s.symbol for s in ss], (com, C)


@model("pca", "Correlación y componentes principales", "Probabilidad y estadística", "many", [r"\Sigma=Q\Lambda Q^\top", r"\text{varianza}_k=\lambda_k/\textstyle\sum\lambda"], {"Q": "vectores propios (pesos)", "Λ": "valores propios"}, ["Relaciones lineales y estables"],
       "Ver cuántas apuestas distintas hay de verdad en una cartera.", "Las correlaciones cambian y suben en las crisis.", ["Jolliffe, I. (2002). Principal Component Analysis. Springer."])
def _pca(ss, p):
    R, nm, _ = _aligned(ss)
    C = np.corrcoef(R.T)
    w, v = np.linalg.eigh(C)
    w, v = w[::-1], v[:, ::-1]
    v = v * np.sign(v[np.abs(v).argmax(axis=0), np.arange(len(nm))])
    ex, ef = w / w.sum(), np.exp(-(w / w.sum() * np.log(np.maximum(w / w.sum(), 1e-12))).sum())
    lp = (1 + np.sqrt(len(nm) / len(R))) ** 2
    return out([K("Apuestas efectivas", ef, "num", f"de {len(nm)} activos"), K("Primer componente", ex[0], "pct"), K("Componentes sobre el ruido", int((w > lp).sum()), "int", "límite de Marchenko-Pastur"), K("Observaciones", len(R), "int")],
               [heat("Correlación de rendimientos", nm, nm, C, "num", True), bars("Varianza explicada", [f"CP{i + 1}" for i in range(len(w))], ex, "", "pct"), heat("Pesos de los tres primeros componentes", nm, ["CP1", "CP2", "CP3"][:len(nm)], v[:, :3].T, "num", True)],
               f"{len(nm)} activos equivalen a unas {ef:.1f} apuestas independientes.")

# ===================================== ECONOMETRÍA ==============================================


@model("stationarity", "Estacionariedad y dependencia", "Econometría", "one", [r"\Delta y_t=\alpha+\gamma y_{t-1}+\sum\delta_i\Delta y_{t-i}+\varepsilon_t", r"H_0^{ADF}:\gamma=0\qquad H_0^{KPSS}:\text{estacionaria}"], {"γ": "velocidad de retorno a la media"}, ["Sin rupturas estructurales"],
       "Paso previo a cualquier ARIMA o modelo de reversión.", "ADF tiene poca potencia frente a reversión lenta; una ruptura puede hacer que no rechace.", ["Dickey, D. y Fuller, W. (1979). JASA 74.", "Kwiatkowski, D. et al. (1992). J. Econometrics 54."])
def _stat(s, p):
    from statsmodels.stats.diagnostic import acorr_ljungbox, het_arch
    from statsmodels.tsa.stattools import acf, adfuller, kpss
    r, y = _r(s), np.log(s.c)
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        a1, a2, k1, k2 = adfuller(y)[1], adfuller(r)[1], kpss(y, nlags="auto")[1], kpss(r, nlags="auto")[1]
        lb, ar = float(acorr_ljungbox(r, [10])["lb_pvalue"].iloc[0]), het_arch(r, 10)[1]
    c1, c2, ci = acf(r, nlags=30)[1:], acf(r**2, nlags=30)[1:], 1.96 / np.sqrt(len(r))
    lg = np.arange(1, 31)
    return out([K("ADF precio p", a1, "p", "bajo = estacionario"), K("KPSS precio p", k1, "p", "bajo = no estacionario"), K("ADF rendimientos p", a2, "p"), K("KPSS rendimientos p", k2, "p"), K("Ljung-Box(10) p", lb, "p", "bajo = autocorrelación"), K("ARCH-LM(10) p", ar, "p", "bajo = volatilidad agrupada")],
               [line("Autocorrelación", lg, [("Rendimientos", c1), ("Rendimientos al cuadrado", c2)], xlabel="Retardo", refs=[{"axis": "y", "value": ci, "label": "Límite 95%"}, {"axis": "y", "value": -ci, "label": ""}])],
               ("El precio se comporta como un paseo aleatorio" if a1 > .05 else "El precio muestra reversión a la media") + (", con volatilidad agrupada: corresponde un modelo GARCH." if ar < .05 else "."))


@model("arima", "ARIMA", "Econometría", "one", [r"\phi(L)(1-L)^d y_t=c+\theta(L)\varepsilon_t"], {"p, d, q": "retardos AR, diferencias y retardos MA", "L": "operador retardo"}, ["Serie estacionaria tras diferenciar", "Varianza constante: falsa en rendimientos diarios"],
       "Referencia lineal para pronosticar series económicas.", "En divisas rara vez supera al paseo aleatorio; los intervalos son estrechos si hay GARCH.", ["Box, G. y Jenkins, G. (1970). Time Series Analysis.", "Meese, R. y Rogoff, K. (1983). J. International Economics 14."],
       [P("p", "p máximo", 2, 0, 4, 1, True), P("q", "q máximo", 2, 0, 4, 1, True), P("h", "Horizonte", 20, 1, 100, 1, True), P("n", "Observaciones", 750, 250, 2000, 50, True)])
def _arima(s, p):
    from statsmodels.tsa.arima.model import ARIMA
    _r(s)
    y = np.log(s.c[-p["n"]:]) * 100
    best, rows = None, []
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        for a in range(p["p"] + 1):
            for b in range(p["q"] + 1):
                f = ARIMA(y, order=(a, 1, b)).fit()
                rows.append({"Modelo": f"ARIMA({a},1,{b})", "BIC": f.bic})
                if best is None or f.bic < best[1].bic:
                    best = ((a, 1, b), f)
        # Comparación fuera de muestra a un paso con parámetros congelados
        k = int(len(y) * .8)
        oos = ARIMA(y[:k], order=best[0]).fit().append(y[k:], refit=False)
        e1, e0 = y[k:] - oos.predict(k, len(y) - 1), y[k:] - y[k - 1:-1]
        t, pv = ensemble.dm_test(e1**2 - e0**2)
        fc = best[1].get_forecast(p["h"])
    m, ci = fc.predicted_mean, fc.conf_int(alpha=.05)
    x = np.arange(-60, p["h"] + 1)
    past = np.r_[np.exp(y[-61:] / 100), np.full(p["h"], np.nan)]
    pad = np.full(60, np.nan)
    last = s.c[-1]
    return out([K("Orden elegido", "ARIMA" + str(best[0]).replace(" ", ""), "text", "menor BIC"), K("Error frente al paseo aleatorio", (e1**2).mean() / (e0**2).mean() - 1, "pct", "negativo = mejor"), K("p de Diebold-Mariano", pv, "p"), K("Pronóstico final", np.exp(m[-1] / 100), "price")],
               [line("Pronóstico con intervalo del 95%", x, [("Observado", past), ("ARIMA", np.r_[pad, last, np.exp(m / 100)])], xlabel="Barras desde hoy", bands=[{"name": "Intervalo 95%", "lo": np.r_[pad, last, np.exp(ci[:, 0] / 100)], "hi": np.r_[pad, last, np.exp(ci[:, 1] / 100)]}])],
               "No mejora al paseo aleatorio fuera de muestra: su pronóstico no debe usarse como señal." if not (t < 0 and pv < .05) else "Mejora al paseo aleatorio en el último 20% de los datos.", [{"title": "Selección", "rows": sorted(rows, key=lambda q: q["BIC"])}])


@model("garch", "Familia GARCH", "Econometría", "one", [r"\sigma_t^2=\omega+\alpha\varepsilon_{t-1}^2+\gamma\varepsilon_{t-1}^2\mathbf 1_{\varepsilon<0}+\beta\sigma_{t-1}^2", r"\ln\sigma_t^2=\omega+\alpha(|z|-E|z|)+\gamma z+\beta\ln\sigma_{t-1}^2"],
       {"α": "reacción a sorpresas", "β": "persistencia", "γ": "efecto extra de las caídas"}, ["Innovaciones t de Student", "Parámetros constantes"], "Pronosticar volatilidad para fijar stops y tamaño de posición.", "Predice cuánto se moverá el precio, no hacia dónde.",
       ["Bollerslev, T. (1986). J. Econometrics 31.", "Glosten, L., Jagannathan, R. y Runkle, D. (1993). J. Finance 48.", "Nelson, D. (1991). Econometrica 59."], [P("h", "Horizonte", 20, 1, 120, 1, True)],
       levels={"intro": "Los días agitados suelen venir seguidos de más días agitados. GARCH mide cuánto dura esa agitación y estima cuánto podría moverse el precio en los próximos días.",
               "maestría": "La persistencia α+β (+γ/2) determina la vida media de un choque: ln(0.5)/ln(persistencia).", "doctorado": "La persistencia cercana a 1 suele reflejar rupturas de varianza no modeladas (Lamoureux y Lastrapes, 1990). Contraste con la segmentación de varianza y con regímenes de Markov."})
def _garch(s, p):
    from arch import arch_model
    r = _r(s) * 100
    y, rows, F = np.sqrt(_py(s)) / 100, [], {}
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        for nm, kw in {"GARCH(1,1)": dict(vol="GARCH", p=1, q=1), "GJR-GARCH": dict(vol="GARCH", p=1, o=1, q=1), "EGARCH": dict(vol="EGARCH", p=1, o=1, q=1), "ARCH(5)": dict(vol="ARCH", p=5)}.items():
            f = arch_model(r, mean="Constant", dist="t", **kw).fit(disp="off", show_warning=False)
            F[nm] = f
            rows.append({"Modelo": nm, "BIC": f.bic, "Log-verosimilitud": f.loglikelihood})
        g = F["GJR-GARCH"].params
        best = min(F, key=lambda k: F[k].bic)
        fc = np.sqrt(F[best].forecast(horizon=p["h"], method="simulation" if best == "EGARCH" else "analytic", simulations=4000, random_state=np.random.RandomState(0)).variance.values[-1])
    per = g["alpha[1]"] + g["gamma[1]"] / 2 + g["beta[1]"]
    cv, ts = F[best].conditional_volatility, s.ts[1:]
    i = np.unique(np.linspace(0, len(ts) - 1, 1200).astype(int))
    z = F[best].std_resid
    return out([K("Mejor por BIC", best, "text"), K("Volatilidad actual", cv[-1] * y, "pct", "anualizada"), K(f"Volatilidad a {p['h']} barras", fc[-1] * y, "pct"), K("Persistencia (GJR)", per), K("Vida media de un choque", np.log(.5) / np.log(per) if per < 1 else None, "num", "barras"), K("Asimetría γ", g["gamma[1]"], "num", f"p = {F['GJR-GARCH'].pvalues['gamma[1]']:.3f}")],
               [line("Volatilidad condicional anualizada", ts[i], [(best, cv[i] * y * 100)], "date", ylabel="%"), line("Pronóstico de volatilidad", np.arange(1, p["h"] + 1), [("Pronóstico", fc * y * 100)], xlabel="Barras", ylabel="% anualizado"), hist("Residuos estandarizados", z, "z", [("Normal", stats.norm.pdf)])],
               f"La volatilidad actual es {cv[-1] * y:.1%} anualizada y el modelo la lleva a {fc[-1] * y:.1%}.", [{"title": "Comparación", "rows": sorted(rows, key=lambda q: q["BIC"])}])


@model("kalman", "Filtro de Kalman (tendencia local)", "Econometría", "one", [r"y_t=\mu_t+\varepsilon_t", r"\mu_{t+1}=\mu_t+\beta_t+\eta_t,\quad \beta_{t+1}=\beta_t+\zeta_t"], {"μ": "nivel no observado", "β": "pendiente"}, ["Ruidos gaussianos e independientes"], "Separar tendencia y ruido sin elegir la longitud de una media móvil.", "Los parámetros se estiman con toda la muestra; el estado filtrado sí es causal.",
       ["Durbin, J. y Koopman, S. (2012). Time Series Analysis by State Space Methods. Oxford."], [P("n", "Observaciones", 750, 250, 2000, 50, True)])
def _kalman(s, p):
    from statsmodels.tsa.statespace.structural import UnobservedComponents
    _r(s)
    y = np.log(s.c[-p["n"]:]) * 100
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        f = UnobservedComponents(y, "local linear trend").fit(disp=False, maxiter=200)
    st, P_ = f.filtered_state, f.filtered_state_cov
    b, se = st[1, -1], np.sqrt(P_[1, 1, -1])
    lo, hi = st[0] - 1.96 * np.sqrt(P_[0, 0]), st[0] + 1.96 * np.sqrt(P_[0, 0])
    k, ts = slice(20, None), s.ts[-p["n"]:]
    e = lambda q: np.exp(q[k] / 100)  # noqa: E731
    return out([K("Pendiente actual", b / 100, "pct", "por barra"), K("z de la pendiente", b / se if se > 0 else None), K("Ruido de observación σ", np.sqrt(max(f.params[0], 0)) / 100, "pct"), K("Ruido de nivel σ", np.sqrt(max(f.params[1], 0)) / 100, "pct")],
               [line("Precio y nivel filtrado", ts[k], [("Precio", e(y)), ("Nivel filtrado", e(st[0]))], "date", bands=[{"name": "95%", "lo": e(lo), "hi": e(hi)}])],
               "La pendiente es distinguible de cero." if se > 0 and abs(b / se) > 1.96 else "La pendiente no se distingue de cero: no hay tendencia estadísticamente clara.")


@model("cointegration", "Cointegración", "Econometría", "many", [r"y_t=\alpha+\beta x_t+u_t", r"\Delta u_t=\lambda u_{t-1}+e_t,\quad \text{vida media}=-\ln 2/\ln(1+\lambda)"], {"β": "razón de cobertura", "u": "diferencial"}, ["Relación estable en el tiempo"], "Buscar pares cuya diferencia vuelve a un nivel común.", "Probar muchos pares garantiza falsos positivos: 1 de cada 20 pasa por azar al 5%.",
       ["Engle, R. y Granger, C. (1987). Econometrica 55.", "Johansen, S. (1991). Econometrica 59."])
def _coint(ss, p):
    from statsmodels.tsa.stattools import coint
    from statsmodels.tsa.vector_ar.vecm import coint_johansen
    _, nm, (ts, C) = _aligned(ss, 2)
    y, x = np.log(C[:, 0]), np.log(C[:, 1])
    b, a = np.polyfit(x, y, 1)
    u = y - a - b * x
    pv = coint(y, x)[1]
    lam = np.polyfit(u[:-1], np.diff(u), 1)[0]
    j = coint_johansen(np.c_[y, x], 0, 1)
    z = (u - u.mean()) / u.std()
    k = len(y) // 2
    pv2 = [coint(y[:k], x[:k])[1], coint(y[k:], x[k:])[1]]
    i = np.unique(np.linspace(0, len(ts) - 1, 1200).astype(int))
    st = pv < .05 and max(pv2) < .1
    return out([K("Engle-Granger p", pv, "p"), K("p primera mitad", pv2[0], "p"), K("p segunda mitad", pv2[1], "p"), K("Johansen (traza)", j.lr1[0], "num", f"crítico 95%: {j.cvt[0, 1]:.1f}"), K("β de cobertura", b), K("Vida media", -np.log(2) / np.log(1 + lam) if -1 < lam < 0 else None, "num", "barras"), K("z actual", z[-1])],
               [line(f"Diferencial {nm[0]} − β·{nm[1]}, estandarizado", ts[i], [("z", z[i])], "date", refs=[{"axis": "y", "value": 2, "label": "+2"}, {"axis": "y", "value": -2, "label": "−2"}])],
               "Cointegrados, y la relación aparece en ambas mitades de la muestra." if st else "No hay una relación de equilibrio estable: operar este diferencial no tiene respaldo.")


@model("ou", "Ornstein-Uhlenbeck", "Econometría", "one", [r"dX_t=\theta(\mu-X_t)\,dt+\sigma\,dW_t", r"X_{t+\Delta}\sim N\!\left(\mu+(X_t-\mu)e^{-\theta\Delta},\ \tfrac{\sigma^2}{2\theta}(1-e^{-2\theta\Delta})\right)"], {"θ": "velocidad de reversión", "μ": "media de largo plazo"}, ["θ y μ constantes"], "Estimar en cuánto tiempo se cierra una desviación.",
       "En muestras cortas θ está sesgado hacia arriba: siempre parece haber reversión. Por eso se contrasta contra paseos aleatorios simulados.", ["Uhlenbeck, G. y Ornstein, L. (1930). Physical Review 36.", "Phillips, P. y Yu, J. (2005). Review of Financial Studies 18."], [P("n", "Observaciones", 750, 250, 3000, 50, True), P("h", "Horizonte", 60, 5, 250, 5, True), SEED])
def _ou(s, p):
    _r(s)
    y = np.log(s.c[-p["n"]:])

    def ph(z):
        return np.polyfit(z[:-1], z[1:], 1)
    b, a = ph(y)
    rng = np.random.default_rng(p["seed"])
    sd = np.diff(y).std()
    null = np.array([ph(np.cumsum(rng.standard_normal(len(y)) * sd))[0] for _ in range(1000)])
    pv = float((1 + (null <= b).sum()) / 1001)
    th = -np.log(b) if 0 < b < 1 else np.nan
    mu, se = a / (1 - b), (y[1:] - a - b * y[:-1]).std()
    t = np.arange(0, p["h"] + 1)
    m = mu + (y[-1] - mu) * b**t
    v = se * np.sqrt((1 - b ** (2 * t)) / (1 - b * b)) if abs(b) < 1 else se * np.sqrt(t)
    return out([K("Media de largo plazo", np.exp(mu), "price"), K("Vida media", np.log(2) / th, "num", "barras"), K("p frente a paseo aleatorio", pv, "p"), K("φ estimado", b, "num4"), K("φ medio de paseos aleatorios", null.mean(), "num4", "sesgo de muestra finita")],
               [line("Trayectoria esperada", t, [("Media", np.exp(m))], xlabel="Barras", bands=[{"name": "95%", "lo": np.exp(m - 1.96 * v), "hi": np.exp(m + 1.96 * v)}]), hist("φ que produce el puro azar", null, "φ", refs=[{"axis": "x", "value": b, "label": "Este activo"}])],
               "La reversión estimada es indistinguible de la que muestra un paseo aleatorio." if pv > .05 else "La reversión supera lo que explica el azar.")


@model("var_model", "Vector autorregresivo (VAR)", "Econometría", "many", [r"\mathbf r_t=c+\sum_{i=1}^{p}A_i\mathbf r_{t-i}+\varepsilon_t"], {"A": "influencia de cada activo en los demás"}, ["Estabilidad y linealidad"], "Ver si un activo anticipa a otro.", "La causalidad de Granger es precedencia estadística, no causa. Se corrigen las comparaciones múltiples con Holm.", ["Sims, C. (1980). Macroeconomics and Reality. Econometrica 48."])
def _var(ss, p):
    from statsmodels.stats.multitest import multipletests
    from statsmodels.tsa.api import VAR
    R, nm, _ = _aligned(ss, 6)
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        f = VAR(R * 100).fit(maxlags=10, ic="bic")
        if f.k_ar == 0:
            f = VAR(R * 100).fit(1)
    k = len(nm)
    G = np.full((k, k), np.nan)
    for i in range(k):
        for j in range(k):
            if i != j:
                G[i, j] = f.test_causality(i, [j]).pvalue
    m = ~np.isnan(G)
    G[m] = multipletests(G[m], method="holm")[1]
    n = int((G[m] < .05).sum())
    r2 = 1 - np.asarray(f.resid).var(axis=0) / (R[f.k_ar:] * 100).var(axis=0)
    return out([K("Retardos", f.k_ar, "int"), K("Relaciones significativas", n, "int", f"de {int(m.sum())}, corrección de Holm"), K("R² máximo", r2.max(), "pct"), K("Estable", "Sí" if f.is_stable() else "No", "text")], [heat("p de Granger: ¿la columna anticipa a la fila?", nm, nm, G, "p"), bars("Varianza explicada por el pasado", nm, r2, "", "pct")],
               "Ningún activo anticipa a otro." if n == 0 else f"Hay {n} relaciones de precedencia, pero explican como mucho el {r2.max():.1%} de la varianza.")


@model("breaks", "Rupturas de volatilidad", "Econometría", "one", [r"D_k=\left|\frac{\sum_{t\le k}r_t^2}{\sum_t r_t^2}-\frac kn\right|"], {"D": "desviación acumulada de la varianza"}, ["Cambios bruscos, no graduales"], "Decidir desde qué fecha los datos siguen siendo representativos.", "Detecta la fecha con el pasado y el futuro a la vista; no avisa en tiempo real.", ["Inclán, C. y Tiao, G. (1994). JASA 89."], [SEED])
def _breaks(s, p):
    r = _r(s)
    b = nl.cusum_breaks(r, seed=p["seed"])
    y, v = np.sqrt(_py(s)), ind.realized_vol(s.c, 60, _py(s))
    i = np.unique(np.linspace(60, len(s) - 1, 1200).astype(int))
    import time
    d = lambda k: time.strftime("%Y-%m-%d", time.gmtime(int(s.ts[k])))  # noqa: E731
    return out([K("Rupturas", len(b), "int", "p < 0.01"), K("Último cambio", d(b[-1]["index"]) if b else "ninguno", "text"), K("Volatilidad desde entonces", r[b[-1]["index"] if b else 0:].std() * y, "pct")], [line("Volatilidad de 60 barras y rupturas", s.ts[i], [("Volatilidad", v[i])], "date", ylabel="%", refs=[{"axis": "x", "value": int(s.ts[q["index"]]), "label": ""} for q in b])],
               f"Se detectan {len(b)} cambios de régimen de volatilidad.", [{"title": "Fechas", "rows": [{"Fecha": d(q["index"]), "Volatilidad antes": f"{q['vol_before'] * y:.1%}", "Volatilidad después": f"{q['vol_after'] * y:.1%}"} for q in b]}] if b else [])

# ======================================= SEÑALES =================================================


@model("fourier", "Espectro de Fourier", "Señales", "one", [r"P(f)=\left|\sum_t w_t r_t e^{-2\pi i f t}\right|^2", r"P_{AR1}(f)=\frac{\sigma^2(1-a^2)}{1+a^2-2a\cos 2\pi f}"], {"f": "frecuencia (ciclos por barra)", "w": "ventana de Hann"}, ["Ciclos de periodo constante"], "Buscar ciclos reales, no aparentes.", "Todo espectro tiene picos. Solo importan los que superan el umbral del ruido; aun así, un ciclo pasado puede desaparecer.",
       ["Torrence, C. y Compo, G. (1998). Bull. American Meteorological Society 79."], [P("vol", "Analizar", "rendimientos", 0, 0, options=["rendimientos", "volatilidad"]), SEED])
def _fft(s, p):
    r = _r(s)
    x = r if p["vol"] == "rendimientos" else np.log(np.abs(r) + r.std() * .05)
    q = nl.periodogram(x, seed=p["seed"])
    per, k = 1 / q["freq"], q["significant"]
    sel = np.flatnonzero(per <= len(x) / 4)
    i = sel[np.unique(np.linspace(0, len(sel) - 1, 900).astype(int))]
    top = sorted(np.flatnonzero(k & (per <= len(x) / 4)), key=lambda z: -q["power"][z] / q["threshold"][z])[:6]
    return out([K("Ciclos significativos", len(top), "int", "95%, corregido por buscar en todas las frecuencias"), K("Autocorrelación", q["ar1"])], [line("Espectro", q["freq"][i], [("Potencia", q["power"][i]), ("Umbral del 95%", q["threshold"][i])], xlabel="Frecuencia (ciclos por barra)", log=True, note="Escala logarítmica")],
               "No hay ciclos que se distingan del ruido." if not top else "Periodos que superan al ruido: " + ", ".join(f"{per[z]:.1f} barras" for z in top))


@model("wavelet", "Descomposición wavelet", "Señales", "one", [r"r_t=\sum_{j=1}^{J}D_{j,t}+S_{J,t}"], {"Dⱼ": "movimiento a escala 2ʲ barras"}, ["Ondículas de Daubechies (db4)"], "Ver en qué horizonte se concentra la varianza.", "Los extremos de la serie sufren efecto de borde: no usar los últimos valores como señal.", ["Percival, D. y Walden, A. (2000). Wavelet Methods for Time Series Analysis."], [P("lev", "Niveles", 6, 2, 9, 1, True)])
def _wave(s, p):
    import pywt
    r = _r(s)
    n = min(len(r), 2048)
    c = pywt.wavedec(r[-n:], "db4", level=min(p["lev"], pywt.dwt_max_level(n, "db4")), mode="periodization")
    E = np.array([(d**2).sum() for d in c[1:]][::-1])
    J, wn = len(E), np.array([2.0 ** -(j + 1) for j in range(len(E))])
    den = pywt.waverec([c[0]] + [np.zeros_like(d) if j >= J - 2 else d for j, d in enumerate(c[1:])], "db4", mode="periodization")[:n]
    lab = [f"{2**(j + 1)}–{2**(j + 2)}" for j in range(J)]
    sh = E / (E.sum() + (c[0] ** 2).sum())
    return out([K("Varianza en la escala más corta", sh[0], "pct", "ruido blanco: 50%"), K("Observaciones", n, "int")], [{"type": "bar", "title": "Varianza por escala (barras)", "labels": lab, "values": sh, "values2": wn, "names": ["Observada", "Ruido blanco"], "ylabel": "", "fmt": "pct", "refs": []},
               line("Trayectoria sin las dos escalas más rápidas", s.ts[-n:], [("Precio", np.cumsum(r[-n:]) * 100), ("Suavizada", np.cumsum(den) * 100)], "date", ylabel="Rendimiento acumulado (%)")], "Si las barras coinciden con el ruido blanco, no hay estructura por horizonte que explotar.")


@model("seasonality", "Estacionalidad", "Señales", "one", [r"t_k=\frac{\bar r_k-\bar r}{s_k/\sqrt{n_k}}"], {"k": "mes o día de la semana"}, ["Efectos estables entre años"], "Comprobar mitos de calendario.", "Con 12 meses y 5 días, algún p < 0.05 aparece por azar; por eso se corrige con Holm.", ["Sullivan, R., Timmermann, A. y White, H. (2001). J. Econometrics 105."])
def _season(s, p):
    from statsmodels.stats.multitest import multipletests
    r, d = _r(s) * 100, s.ts[1:]
    mo = np.array([int(str(x)[5:7]) for x in d.astype("datetime64[s]").astype("datetime64[M]")])
    wd = (d // 86400 + 3) % 7
    rows, ch, sig = [], [], 0
    for key, nm, T in ((mo, ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"], "Mes"), (wd, ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"], "Día")):
        ks = [k for k in sorted(set(key.tolist())) if (key == k).sum() >= 20]
        lab = [nm[k - (1 if T == "Mes" else 0)] for k in ks]
        pv = [stats.ttest_ind(r[key == k], r[key != k], equal_var=False).pvalue for k in ks]
        adj = multipletests(pv, method="holm")[1]
        sig += int((adj < .05).sum())
        ch.append(bars(f"Rendimiento medio por {T.lower()} (%)", lab, [r[key == k].mean() for k in ks], "%", "num4"))
        rows += [{T if T == "Mes" else "Día": a, "Media (%)": r[key == k].mean(), "p corregido": q, "n": int((key == k).sum())} for a, k, q in zip(lab, ks, adj)]
    return out([K("Efectos significativos", sig, "int", "tras corregir por comparaciones múltiples")], ch, "Ningún mes ni día se distingue del resto." if not sig else "Hay efectos de calendario que resisten la corrección. Compruebe que superan los costos.")

# ==================================== MATEMÁTICA NO LINEAL =======================================


@model("hurst", "Exponente de Hurst (DFA)", "No lineal", "one", [r"F(n)\sim n^{H}"], {"H": "0.5 sin memoria; >0.5 persistencia; <0.5 antipersistencia"}, ["Ley de potencia entre escalas"], "Contrastar si hay memoria larga antes de usar tendencia o reversión.", "Las colas pesadas y la volatilidad agrupada mueven H. Se compara con la misma serie desordenada.",
       ["Peng, C.-K. et al. (1994). Physical Review E 49.", "Lo, A. (1991). Long-term memory in stock market prices. Econometrica 59."], [SEED], {"intro": "H = 0.5 significa que el pasado no ayuda. Por encima, los movimientos tienden a continuar; por debajo, a revertir.",
        "maestría": "DFA elimina la tendencia local en cada ventana y mide cómo crece la fluctuación con el tamaño de ventana.", "doctorado": "El estadístico R/S clásico confunde memoria corta con larga (Lo, 1991). El contraste por bloques de signos aleatorios conserva la dependencia de la volatilidad y solo destruye la de la dirección."})
def _hurst(s, p):
    r = _r(s)
    q = nl.dfa(r)
    rng = np.random.default_rng(p["seed"])
    # Signos aleatorios: conserva la volatilidad agrupada y elimina solo la memoria direccional.
    null = np.array([nl.dfa(r * rng.choice([-1, 1], len(r)))["h"] for _ in range(300)])
    lo, hi = np.quantile(null, [.025, .975])
    v = nl.dfa(np.abs(r))["h"]
    ins = lo <= q["h"] <= hi
    return out([K("H de los rendimientos", q["h"]), K("Rango sin memoria 95%", f"{lo:.3f} a {hi:.3f}", "text"), K("H de la volatilidad", v, "num", "suele ser alto: la volatilidad sí tiene memoria")], [line("Fluctuación por escala", np.log10(q["scales"]), [("Observada", np.log10(q["F"])), ("Ajuste", np.log10(q["fit"]))], xlabel="log₁₀ barras", ylabel="log₁₀ F"), hist("H cuando no hay memoria", null, "H", bins=30, refs=[{"axis": "x", "value": q["h"], "label": "Este activo"}])],
               "Compatible con ausencia de memoria direccional." if ins else f"{'Persistencia' if q['h'] > hi else 'Antipersistencia'} que no se explica por azar.")


@model("entropy", "Entropía de permutación", "No lineal", "one", [r"H=-\frac{1}{\ln m!}\sum_\pi p(\pi)\ln p(\pi)"], {"π": "orden relativo de m valores consecutivos"}, ["Serie estacionaria"], "Medir cuánta previsibilidad ordinal contiene la serie.", "Baja entropía no equivale a beneficio: los costos pueden absorberla.", ["Bandt, C. y Pompe, B. (2002). Physical Review Letters 88."], [P("m", "Orden m", 4, 3, 6, 1, True), SEED])
def _entropy(s, p):
    r = _r(s)
    h, rng = nl.permutation_entropy(r, p["m"]), np.random.default_rng(p["seed"])
    null = np.array([nl.permutation_entropy(rng.permutation(r), p["m"]) for _ in range(400)])
    pv = float((1 + (null <= h).sum()) / 401)
    w = 250
    idx = np.arange(w, len(r), max(1, len(r) // 400))
    return out([K("Entropía normalizada", h, "num4", "1 = azar puro"), K("Entropía media al desordenar", null.mean(), "num4"), K("p", pv, "p")], [line("Entropía móvil (250 barras)", s.ts[idx], [("H", [nl.permutation_entropy(r[i - w:i], p["m"]) for i in idx])], "date")], "Indistinguible del azar." if pv > .05 else "Hay estructura ordinal, aunque puede ser pequeña.")


@model("lyapunov", "Caos: exponente de Lyapunov", "No lineal", "one", [r"d(t)\approx d_0e^{\lambda t}"], {"λ": "ritmo al que se separan trayectorias casi iguales"}, ["Sistema determinista de baja dimensión"], "Contrastar la hipótesis de caos determinista.", "El ruido también separa trayectorias: λ positivo por sí solo no prueba caos. Se compara con el mapa logístico, que sí es caótico.",
       ["Rosenstein, M., Collins, J. y De Luca, C. (1993). Physica D 65."], [P("m", "Dimensión", 5, 2, 10, 1, True), SEED])
def _lyap(s, p):
    r = _r(s)[-3000:]
    z, rng = (r - r.mean()) / r.std(), np.random.default_rng(p["seed"])
    x = np.empty(3000)
    x[0] = .37
    for i in range(2999):
        x[i + 1] = 4 * x[i] * (1 - x[i])
    a, b, c = (nl.lyapunov_rosenstein(q, p["m"], 1) for q in (z, rng.permutation(z), (x - x.mean()) / x.std()))
    sl = lambda d: float(np.polyfit(d["steps"][:4], d["divergence"][:4], 1)[0])  # noqa: E731
    sat = lambda d: float((d["divergence"][1] - d["divergence"][0]) / (d["divergence"][-1] - d["divergence"][0]))  # noqa: E731
    return out([K("Pendiente inicial del activo", sl(a)), K("Misma serie desordenada", sl(b)), K("Mapa logístico (caos real)", sl(c), "num", "teórico: ln 2 = 0.693"), K("Separación tras 1 paso", sat(a), "pct", "ruido: casi total de inmediato")], [line("Divergencia media de vecinos", a["steps"], [("Activo", a["divergence"]), ("Desordenada", b["divergence"]), ("Mapa logístico", c["divergence"])], xlabel="Pasos", ylabel="ln distancia")],
               "El activo se comporta como su versión desordenada, no como un sistema caótico." if abs(sl(a) - sl(b)) < .5 * max(abs(sl(b)), .05) else "Difiere de la versión desordenada, pero la volatilidad agrupada basta para producirlo; no prueba caos.")

# ==================================== ECUACIONES DIFERENCIALES ===================================


@model("ode", "EDO: Euler frente a Runge-Kutta", "Ecuaciones diferenciales", "none", [r"\ddot x+2\zeta\omega\dot x+\omega^2x=0", r"y_{n+1}=y_n+\tfrac h6(k_1+2k_2+2k_3+k_4)"], {"ζ": "amortiguación", "ω": "frecuencia natural", "h": "paso"}, ["Solución suave"], "Elegir método numérico y paso; base de los modelos dinámicos.", "Es un estudio numérico, no un modelo de precios.", ["Hairer, E., Nørsett, S. y Wanner, G. (1993). Solving Ordinary Differential Equations I."],
       [P("zeta", "Amortiguación ζ", .1, 0, .95, .05), P("omega", "Frecuencia ω", 2, .1, 10, .1), P("h", "Paso h", .1, .005, .5, .005)])
def _ode(_, p):
    z, w = p["zeta"], p["omega"]
    A, wd = np.array([[0, 1], [-w * w, -2 * z * w]]), w * np.sqrt(1 - z * z)
    ex = lambda t: np.exp(-z * w * t) * (np.cos(wd * t) + z * w / wd * np.sin(wd * t))  # noqa: E731

    def solve(h, rk):
        m = int(round(10 / h))
        y = np.empty((m + 1, 2))
        y[0] = 1, 0
        for i in range(m):
            k1 = A @ y[i]
            if rk:
                k2 = A @ (y[i] + h / 2 * k1)
                k3 = A @ (y[i] + h / 2 * k2)
                y[i + 1] = y[i] + h / 6 * (k1 + 2 * k2 + 2 * k3 + A @ (y[i] + h * k3))
            else:
                y[i + 1] = y[i] + h * k1
        return np.arange(m + 1) * h, y[:, 0]
    t, e = solve(p["h"], False)
    _, r = solve(p["h"], True)
    hs = np.array([.1, .05, .025, .0125, .00625]) / max(w / 2, 1)
    er = {k: np.array([np.abs(solve(h, k)[1] - ex(solve(h, k)[0])).max() for h in hs]) for k in (False, True)}
    o = {k: np.polyfit(np.log(hs), np.log(er[k]), 1)[0] for k in er}
    stable = np.abs(1 + p["h"] * np.linalg.eigvals(A)).max() <= 1
    return out([K("Orden observado Euler", o[False], "num", "teórico: 1"), K("Orden observado RK4", o[True], "num", "teórico: 4"), K("Error máximo Euler", np.abs(e - ex(t)).max(), "sci"), K("Error máximo RK4", np.abs(r - ex(t)).max(), "sci"), K("Euler estable con este paso", "Sí" if stable else "No", "text")],
               [line("Soluciones", t, [("Exacta", ex(t)), ("Euler", np.clip(e, -5, 5)), ("RK4", r)], xlabel="t"), line("Convergencia", np.log10(hs), [("Euler", np.log10(er[False])), ("RK4", np.log10(er[True]))], xlabel="log₁₀ h", ylabel="log₁₀ error")], "RK4 alcanza la misma precisión que Euler con pasos mucho mayores.")


@model("sde", "EDE: Euler-Maruyama y Milstein", "Ecuaciones diferenciales", "none", [r"dS=\mu S\,dt+\sigma S\,dW", r"S_{n+1}=S_n+\mu S_n\Delta t+\sigma S_n\Delta W+\tfrac12\sigma^2S_n(\Delta W^2-\Delta t)"], {"μ": "deriva", "σ": "volatilidad"}, ["Browniano geométrico"], "Verificar el error de discretización antes de simular precios.", "Aquí existe solución exacta; en Heston o SABR no, y el error solo puede acotarse refinando.",
       ["Kloeden, P. y Platen, E. (1992). Numerical Solution of Stochastic Differential Equations.", "Higham, D. (2001). SIAM Review 43."], [P("mu", "μ anual", .05, -1, 1, .01), P("sigma", "σ anual", .4, .01, 2, .01), SEED])
def _sde(_, p):
    rng, M, Nf = np.random.default_rng(p["seed"]), 4000, 512
    dW, mu, sg = rng.standard_normal((M, Nf)) / np.sqrt(Nf), p["mu"], p["sigma"]
    ex, es, hs = np.exp((mu - sg**2 / 2) + sg * dW.sum(axis=1)), {"Euler": [], "Milstein": []}, []
    for k in (4, 8, 16, 32, 64):
        W, h = dW.reshape(M, -1, k).sum(axis=2), k / Nf
        for nm in es:
            S = np.ones(M)
            for j in range(W.shape[1]):
                S = S * (1 + mu * h + sg * W[:, j] + (.5 * sg**2 * (W[:, j] ** 2 - h) if nm == "Milstein" else 0))
            es[nm].append(np.abs(S - ex).mean())
        hs.append(h)
    o = {k: np.polyfit(np.log(hs), np.log(v), 1)[0] for k, v in es.items()}
    t = np.linspace(0, 1, Nf + 1)
    pa = 100 * np.exp((mu - sg**2 / 2) * t + sg * np.c_[np.zeros(6), np.cumsum(dW[:6], axis=1)])
    return out([K("Orden fuerte Euler", o["Euler"], "num", "teórico: 0.5"), K("Orden fuerte Milstein", o["Milstein"], "num", "teórico: 1.0"), K("Media final simulada", 100 * ex.mean(), "num", f"teórica: {100 * np.exp(mu):.2f}")], [line("Seis trayectorias simuladas", t, [(f"Trayectoria {i + 1}", pa[i]) for i in range(6)], xlabel="Años"), line("Error fuerte", np.log10(hs), [(k, np.log10(v)) for k, v in es.items()], xlabel="log₁₀ Δt", ylabel="log₁₀ error")], "Datos simulados. Milstein converge con el doble de orden que Euler-Maruyama.")


@model("pde", "EDP de Black-Scholes por Crank-Nicolson", "Ecuaciones diferenciales", "none", [r"\frac{\partial V}{\partial t}+\tfrac12\sigma^2S^2\frac{\partial^2V}{\partial S^2}+(r-q)S\frac{\partial V}{\partial S}-rV=0"], {"V": "valor de la opción"}, ["Volatilidad y tasas constantes"], "Comprobar el esquema numérico contra la solución cerrada.", "Para opciones europeas la fórmula basta; el esquema importa en contratos sin solución cerrada.", ["Crank, J. y Nicolson, P. (1947).", "Rannacher, R. (1984). Numerische Mathematik 43."],
       [P("S", "Precio", 100, 1, 1e5), P("K", "Strike", 100, 1, 1e5), P("T", "Plazo (años)", 1, .02, 10, .01), P("r", "Tasa r", .04, -.05, .3, .005), P("q", "Tasa q", .02, -.05, .3, .005), P("sigma", "σ", .2, .01, 2, .01)])
def _pde(_, p):
    a = (p["S"], p["K"], p["T"], p["r"], p["q"], p["sigma"])
    f = float(px.black_scholes(*a)["price"])
    ms = [50, 100, 200, 400, 800]
    e = [abs(px.bs_crank_nicolson(*a, space=m, steps=m)["price"] - f) for m in ms]
    g = px.bs_crank_nicolson(*a)
    k = (g["S"] > p["S"] * .4) & (g["S"] < p["S"] * 2)
    return out([K("Precio por diferencias finitas", g["price"], "num4"), K("Precio analítico", f, "num4"), K("Error", abs(g["price"] - f), "sci"), K("Orden observado", -np.polyfit(np.log(ms), np.log(np.maximum(e, 1e-14)), 1)[0], "num", "teórico: 2")], [line("Valor hoy según el precio", g["S"][k], [("Crank-Nicolson", g["V"][k]), ("Pago al vencimiento", np.maximum(g["S"][k] - p["K"], 0))], xlabel="Precio del subyacente")])

# ==================================== MATEMÁTICA FINANCIERA ======================================
OPT = [P("S", "Precio", 1.10, 1e-4, 1e6), P("K", "Strike", 1.10, 1e-4, 1e6), P("T", "Plazo (años)", .25, .003, 30, .01), P("r", "Tasa doméstica", .04, -.05, .5, .005), P("q", "Tasa extranjera o dividendo", .02, -.05, .5, .005)]


@model("black_scholes", "Black-Scholes-Merton y griegas", "Matemática financiera", "none", [r"C=Se^{-qT}N(d_1)-Ke^{-rT}N(d_2)", r"d_{1,2}=\frac{\ln(S/K)+(r-q\pm\sigma^2/2)T}{\sigma\sqrt T}"], {"N": "normal acumulada", "σ": "volatilidad"}, ["Volatilidad constante", "Sin saltos", "Cobertura continua sin costos"], "Valorar opciones europeas y medir sensibilidades. En Forex, q es la tasa extranjera.",
       "No predice la dirección del precio. N(d₂) es una probabilidad neutral al riesgo, no la real.", ["Black, F. y Scholes, M. (1973). J. Political Economy 81.", "Garman, M. y Kohlhagen, S. (1983). J. International Money and Finance 2."], OPT + [P("sigma", "σ", .08, .001, 5, .005)])
def _bs(_, p):
    a = (p["K"], p["T"], p["r"], p["q"], p["sigma"])
    c, u = px.black_scholes(p["S"], *a), px.black_scholes(p["S"], *a, call=False)
    w = 4 * p["sigma"] * np.sqrt(p["T"])
    S = p["K"] * np.exp(np.linspace(-w, w, 200))
    C, U = px.black_scholes(S, *a), px.black_scholes(S, *a, call=False)
    par = float(c["price"] - u["price"] - p["S"] * np.exp(-p["q"] * p["T"]) + p["K"] * np.exp(-p["r"] * p["T"]))
    rows = [{"Griega": k.capitalize() if k != "price" else "Precio", "Call": float(c[k]), "Put": float(u[k])} for k in c]
    return out([K("Call", c["price"], "num6"), K("Put", u["price"], "num6"), K("Delta call", c["delta"]), K("Error de paridad", abs(par), "sci", "debe ser ≈ 0")], [line("Precio de las opciones", S, [("Call", C["price"]), ("Put", U["price"])], xlabel="Precio"), line("Delta", S, [("Call", C["delta"]), ("Put", U["delta"])], xlabel="Precio")], "", [{"title": "Sensibilidades (vega y rho por punto porcentual, theta por día)", "rows": rows}])


@model("heston", "Heston: volatilidad estocástica", "Matemática financiera", "none", [r"dS=(r-q)S\,dt+\sqrt v\,S\,dW_1", r"dv=\kappa(\theta-v)\,dt+\xi\sqrt v\,dW_2,\quad dW_1dW_2=\rho\,dt"], {"κ": "velocidad de reversión", "θ": "varianza de largo plazo", "ξ": "volatilidad de la varianza", "ρ": "correlación precio-volatilidad"}, ["Varianza con reversión a la media"],
       "Reproducir la sonrisa de volatilidad del mercado de opciones.", "Los parámetros aquí son hipotéticos: calibrarlos exige cotizaciones de opciones, que requieren un proveedor con licencia.", ["Heston, S. (1993). Review of Financial Studies 6.", "Albrecher, H. et al. (2007). The little Heston trap. Wilmott."],
       [P("v0", "Volatilidad inicial", .2, .02, 1, .01), P("theta", "Volatilidad de largo plazo", .2, .02, 1, .01), P("kappa", "κ", 2, .1, 10, .1), P("xi", "ξ", .5, .05, 2, .05), P("rho", "ρ", -.6, -.95, .95, .05), P("r", "Tasa", .03, -.02, .2, .005)])
def _heston(_, p):
    ks, ts = np.linspace(.8, 1.2, 13), np.array([.1, .25, .5, 1, 1.5, 2])
    v0, th = p["v0"] ** 2, p["theta"] ** 2
    Z = [[px.implied_vol(px.heston_call(1, k, t, p["r"], 0, v0, p["kappa"], th, p["xi"], p["rho"]), 1, k, t, p["r"], 0) * 100 for k in ks] for t in ts]
    fel = 2 * p["kappa"] * th / p["xi"] ** 2
    return out([K("Condición de Feller", fel, "num", "≥ 1 evita que la varianza toque cero"), K("Vol. implícita a 1 año en el dinero", Z[3][6] / 100, "pct"), K("Inclinación a 1 año", (Z[3][2] - Z[3][10]) / 100, "pct", "strike 87% menos 113%")], [surface("Superficie de volatilidad implícita (%)", ks * 100, ts, Z, "Strike (%)", "Plazo (años)", "Vol. (%)"), line("Sonrisas", ks * 100, [(f"{t:g} años", z) for t, z in zip(ts, Z) if t in (.1, .5, 2)], xlabel="Strike (% del precio)", ylabel="Vol. implícita (%)")],
               "Superficie de modelo con parámetros elegidos por usted, no cotizaciones de mercado.", warn=[] if fel >= 1 else ["No se cumple Feller: la varianza puede tocar cero y una simulación directa necesitaría un esquema especial."])


@model("merton", "Merton: difusión con saltos", "Matemática financiera", "none", [r"C=\sum_{n=0}^\infty\frac{e^{-\lambda'T}(\lambda'T)^n}{n!}C_{BS}(\sigma_n,r_n)"], {"λ": "saltos por año", "μⱼ, σⱼ": "tamaño medio y dispersión del salto"}, ["Saltos independientes del mercado y diversificables"], "Entender por qué las opciones de corto plazo lejanas valen más que en Black-Scholes.", "El riesgo de salto no se puede cubrir; parámetros hipotéticos salvo que se calibren.", ["Merton, R. (1976). J. Financial Economics 3."],
       OPT + [P("sigma", "σ", .08, .001, 3, .005), P("lam", "Saltos por año λ", 1, 0, 50, .1), P("mu_j", "Salto medio", -.03, -1, 1, .01), P("sig_j", "Dispersión del salto", .05, .001, 1, .01)])
def _merton(_, p):
    a = [p[k] for k in ("T", "r", "q", "sigma", "lam", "mu_j", "sig_j")]
    m, b = px.merton_jump(p["S"], p["K"], *a), float(px.black_scholes(p["S"], p["K"], *a[:4])["price"])
    ks = p["S"] * np.exp(np.linspace(-2.5, 2.5, 21) * p["sigma"] * np.sqrt(p["T"]))
    iv = [px.implied_vol(px.merton_jump(p["S"], k, *a), p["S"], k, *a[:3]) * 100 for k in ks]
    return out([K("Call con saltos", m, "num6"), K("Call Black-Scholes", b, "num6"), K("Prima por saltos", m / b - 1 if b > 0 else None, "pct")], [line("Volatilidad implícita que generan los saltos", ks, [("Merton", iv), ("Black-Scholes", np.full(len(ks), p["sigma"] * 100))], xlabel="Strike", ylabel="%")])


@model("sabr", "SABR", "Matemática financiera", "none", [r"dF=\alpha F^\beta dW_1,\quad d\alpha=\nu\alpha\,dW_2,\quad dW_1dW_2=\rho\,dt"], {"α": "nivel", "β": "elasticidad", "ρ": "inclinación", "ν": "curvatura"}, ["Aproximación asintótica para plazos cortos"], "Interpolar sonrisas de volatilidad en divisas y tasas.", "La fórmula de Hagan puede dar densidades negativas en strikes muy bajos y plazos largos.", ["Hagan, P. et al. (2002). Managing smile risk. Wilmott."],
       [P("F", "Forward", 1.1, 1e-4, 1e6), P("T", "Plazo", 1, .01, 30, .05), P("alpha", "α", .1, .001, 5, .005), P("beta", "β", 1, 0, 1, .05), P("rho", "ρ", -.2, -.95, .95, .05), P("nu", "ν", .5, .01, 3, .05)])
def _sabr(_, p):
    ks = p["F"] * np.exp(np.linspace(-.35, .35, 81))
    f = lambda **o: px.sabr_vol(p["F"], ks, p["T"], **{**{k: p[k] for k in ("alpha", "beta", "rho", "nu")}, **o}) * 100  # noqa: E731
    v = f()
    return out([K("Vol. en el dinero", v[40] / 100, "pct"), K("Vol. mínima", v.min() / 100, "pct"), K("Strike del mínimo", ks[v.argmin()], "num4")], [line("Sonrisa SABR", ks, [("Parámetros elegidos", v), ("ρ + 0.3", f(rho=min(.95, p["rho"] + .3))), ("ν × 1.5", f(nu=p["nu"] * 1.5))], xlabel="Strike", ylabel="Vol. implícita (%)")])


@model("short_rate", "Vasicek y Cox-Ingersoll-Ross", "Matemática financiera", "none", [r"dr=a(b-r)\,dt+\sigma\,dW", r"dr=a(b-r)\,dt+\sigma\sqrt r\,dW"], {"a": "velocidad", "b": "tasa de largo plazo"}, ["Un solo factor de riesgo"], "Entender la forma de la curva y simular escenarios de tasas.", "Un factor no reproduce la curva observada con exactitud; Hull-White lo corrige con una deriva dependiente del tiempo.", ["Vasicek, O. (1977). J. Financial Economics 5.", "Cox, J., Ingersoll, J. y Ross, S. (1985). Econometrica 53."],
       [P("r0", "Tasa actual", .04, 0, .3, .0025), P("a", "a", .3, .01, 5, .01), P("b", "Tasa de largo plazo", .035, 0, .3, .0025), P("sigma", "σ Vasicek", .01, .0005, .1, .0005), SEED])
def _rates(_, p):
    T, sc = np.linspace(.1, 30, 120), p["sigma"] / np.sqrt(max(p["b"], 1e-4))
    v, c = px.vasicek_yield(p["r0"], p["a"], p["b"], p["sigma"], T), px.cir_yield(p["r0"], p["a"], max(p["b"], 1e-6), sc, T)
    rng, n, dt = np.random.default_rng(p["seed"]), 2000, 1 / 12
    e = np.exp(-p["a"] * dt)
    r, P_ = np.full(n, p["r0"]), [np.full(5, p["r0"])]
    for _i in range(120):
        r = p["b"] + (r - p["b"]) * e + p["sigma"] * np.sqrt((1 - e * e) / (2 * p["a"])) * rng.standard_normal(n)
        P_.append(np.quantile(r, [.05, .25, .5, .75, .95]))
    P_ = np.array(P_) * 100
    return out([K("Rendimiento a 10 años (Vasicek)", np.interp(10, T, v), "pct2"), K("Rendimiento a 10 años (CIR)", np.interp(10, T, c), "pct2"), K("P(tasa negativa en 10 años)", (r < 0).mean(), "pct", "Vasicek; en CIR es cero")], [line("Curva de rendimientos implícita", T, [("Vasicek", v * 100), ("CIR", c * 100)], xlabel="Años", ylabel="%"), line("Tasa corta simulada (Vasicek)", np.arange(121) / 12, [("Mediana", P_[:, 2])], xlabel="Años", ylabel="%", bands=[{"name": "90%", "lo": P_[:, 0], "hi": P_[:, 4]}, {"name": "50%", "lo": P_[:, 1], "hi": P_[:, 3]}])], "Escenarios simulados.")


@model("markowitz", "Frontera eficiente de Markowitz", "Matemática financiera", "many", [r"\min_w\ w^\top\Sigma w\quad\text{s.a. } w^\top\mu=m,\ \mathbf 1^\top w=1,\ w\ge0"], {"w": "pesos", "Σ": "covarianzas (encogidas)", "μ": "rendimientos medios"}, ["El futuro se parece al pasado"], "Comparar carteras y ver el valor de diversificar.", "Los rendimientos medios se estiman muy mal; la cartera de máximo Sharpe suele decepcionar. La prueba fuera de muestra lo muestra.",
       ["Markowitz, H. (1952). J. Finance 7.", "Ledoit, O. y Wolf, M. (2004). J. Multivariate Analysis 88.", "DeMiguel, V., Garlappi, L. y Uppal, R. (2009). RFS 22."])
def _mark(ss, p):
    from sklearn.covariance import LedoitWolf
    R, nm, _ = _aligned(ss)
    y, k = _py(ss[0]), len(nm)

    def solve(X, target=None, sharpe=False):
        mu, S = X.mean(axis=0) * y, LedoitWolf().fit(X).covariance_ * y
        con = [{"type": "eq", "fun": lambda w: w.sum() - 1}]
        if target is not None:
            con.append({"type": "eq", "fun": lambda w: w @ mu - target})
        f = (lambda w: -(w @ mu) / np.sqrt(w @ S @ w)) if sharpe else (lambda w: 100 * w @ S @ w)
        return optimize.minimize(f, np.full(k, 1 / k), bounds=[(0, 1)] * k, constraints=con, method="SLSQP", options={"maxiter": 300}).x, mu, S
    mv, mu, S = solve(R)
    ms, *_ = solve(R, sharpe=True)
    vol = lambda w: np.sqrt(w @ S @ w)  # noqa: E731
    F = [solve(R, t)[0] for t in np.linspace(mv @ mu, mu.max(), 20)]
    h = len(R) // 2
    A, B = R[:h], R[h:]
    W = {"Mínima varianza": solve(A)[0], "Máximo Sharpe": solve(A, sharpe=True)[0], "Pesos iguales": np.full(k, 1 / k)}
    rows = [{"Cartera": a, "Sharpe en muestra": (A @ w).mean() / (A @ w).std() * np.sqrt(y), "Sharpe fuera de muestra": (B @ w).mean() / (B @ w).std() * np.sqrt(y), "Volatilidad fuera de muestra": f"{(B @ w).std() * np.sqrt(y):.1%}"} for a, w in W.items()]
    return out([K("Volatilidad mínima", vol(mv), "pct"), K("Volatilidad con pesos iguales", vol(np.full(k, 1 / k)), "pct")], [line("Frontera eficiente", [vol(w) * 100 for w in F], [("Frontera", [w @ mu * 100 for w in F])], xlabel="Volatilidad (%)", ylabel="Rendimiento medio histórico (%)"), {"type": "bar", "title": "Pesos", "labels": nm, "values": mv, "values2": ms, "names": ["Mínima varianza", "Máximo Sharpe"], "ylabel": "", "fmt": "pct", "refs": []}],
               "Compare las columnas dentro y fuera de muestra antes de confiar en la cartera óptima.", [{"title": "Optimizada con la primera mitad, medida en la segunda", "rows": rows}])


@model("var_es", "VaR y Expected Shortfall con contraste", "Matemática financiera", "one", [r"VaR_q=-F^{-1}(1-q),\qquad ES_q=E[L\mid L\ge VaR_q]", r"LR_{uc}=-2\ln\frac{(1-p)^{n-x}p^x}{(1-\hat\pi)^{n-x}\hat\pi^x}"], {"q": "confianza", "x": "excepciones"}, ["Depende del método"], "Fijar límites de pérdida y verificar que se cumplen.", "El VaR no dice cuánto se pierde cuando se supera; por eso se acompaña del ES.", ["Kupiec, P. (1995). J. Derivatives 3.", "Christoffersen, P. (1998). International Economic Review 39.", "Acerbi, C. y Tasche, D. (2002). J. Banking & Finance 26."], [P("q", "Confianza (%)", 99, 90, 99.9, .1), P("w", "Ventana", 500, 250, 2000, 50, True)])
def _vares(s, p):
    r, q, w = _r(s), p["q"] / 100, p["w"]
    if len(r) < w + 250:
        raise ValueError(f"Con ventana {w} hacen falta {w + 250} rendimientos; hay {len(r)}.")
    X = np.lib.stride_tricks.sliding_window_view(r, w)[:-1]
    y, z = r[w:], stats.norm.ppf(q)
    e = np.empty(len(r))
    e[0] = r[:50].var()
    for i in range(1, len(r)):
        e[i] = .94 * e[i - 1] + .06 * r[i - 1] ** 2
    sd = np.sqrt(e)
    st = r / sd
    fz = -np.quantile(np.lib.stride_tricks.sliding_window_view(st, w)[:-1], 1 - q, axis=1)
    V = {"Histórico": -np.quantile(X, 1 - q, axis=1), "Normal": z * X.std(axis=1) - X.mean(axis=1), "Histórico filtrado (EWMA)": fz * sd[w:]}
    rows = []
    for k, v in V.items():
        I = -y > v  # noqa: E741
        n, x, pp = len(y), int(I.sum()), 1 - q
        ph = x / n
        ll = lambda a: (n - x) * np.log(1 - a) + (x * np.log(a) if x else 0)  # noqa: E731
        kup = stats.chi2.sf(-2 * (ll(pp) - (ll(ph) if 0 < ph < 1 else 0)), 1)
        a, b = I[:-1], I[1:]
        n00, n01, n10, n11 = (int(((a == i) & (b == j)).sum()) for i, j in ((0, 0), (0, 1), (1, 0), (1, 1)))
        lg = lambda c, m: c * np.log(c / m) if c else 0  # noqa: E731
        lr = 2 * (lg(n00, n00 + n01) + lg(n01, n00 + n01) + lg(n10, n10 + n11) + lg(n11, n10 + n11) - lg(n01 + n11, n - 1) - lg(n00 + n10, n - 1))
        rows.append({"Método": k, "VaR hoy": f"{v[-1]:.2%}", "ES observado": f"{-y[I].mean():.2%}" if x else "—", "Excepciones": x, "Esperadas": round(n * pp, 1), "Kupiec p": kup, "Independencia p": stats.chi2.sf(max(lr, 0), 1)})
    good = [k["Método"] for k in rows if k["Kupiec p"] > .05 and k["Independencia p"] > .05]
    i = np.unique(np.linspace(0, len(y) - 1, 1200).astype(int))
    return out([K("VaR filtrado hoy", V["Histórico filtrado (EWMA)"][-1], "pct2"), K("ES histórico", -r[-w:][-r[-w:] >= V["Histórico"][-1]].mean(), "pct2"), K("Métodos que pasan", len(good), "int", "de 3")], [line(f"Pérdida diaria y VaR {p['q']:g}%", s.ts[1:][w:][i], [("Rendimiento", y[i] * 100), *[(k, -v[i] * 100) for k, v in V.items()]], "date", ylabel="%")],
               ("Pasan ambos contrastes: " + ", ".join(good) + ".") if good else "Ningún método pasa ambos contrastes en este activo: use márgenes de seguridad mayores.", [{"title": "Contraste histórico", "rows": rows}])


@model("kelly", "Criterio de Kelly", "Matemática financiera", "none", [r"f^*=p-\frac{1-p}{R}", r"g(f)=p\ln(1+fR)+(1-p)\ln(1-f)"], {"f": "fracción del capital arriesgada", "g": "crecimiento logarítmico"}, ["Probabilidad y pago conocidos con exactitud"], "Conocer el riesgo máximo racional; en la práctica se usa una fracción.", "Con p estimada de pocas operaciones, Kelly completo sobreapuesta. El cálculo robusto promedia esa incertidumbre.", ["Kelly, J. (1956). Bell System Technical Journal 35.", "Thorp, E. (2006). The Kelly criterion in blackjack, sports betting and the stock market."], [P("p", "Tasa de acierto", .3, .01, .99, .01), P("rr", "Relación R neta", 4, .1, 50, .1), P("n", "Operaciones con que se estimó", 50, 5, 10000, 5, True)],
       {"intro": "Dice qué parte del capital arriesgar para que crezca lo más rápido posible a largo plazo. Pasarse es peor que quedarse corto.", "maestría": "Maximiza el valor esperado del logaritmo de la riqueza; duplicar f* deja el crecimiento aproximadamente en cero.", "doctorado": "El valor robusto maximiza E[g] bajo la posterior Beta de p, que coincide con usar la media posterior; la penalización por incertidumbre aparece al exigir una probabilidad mínima de crecimiento positivo."})
def _kelly(_, p):
    q, R = p["p"], p["rr"]
    f = max(q - (1 - q) / R, 0)
    d = stats.beta(1 + q * p["n"], 1 + (1 - q) * p["n"])
    lo = d.ppf(.2)
    fr = max(lo - (1 - lo) / R, 0)
    x = np.linspace(0, min(.95, max(3 * f, .1)), 200)
    g = lambda pr, y: pr * np.log1p(y * R) + (1 - pr) * np.log1p(-y)  # noqa: E731
    return out([K("Kelly completo", f, "pct"), K("Medio Kelly", f / 2, "pct"), K("Kelly prudente", fr, "pct", "con el percentil 20 de la tasa de acierto"), K("Crecimiento por operación", g(q, f), "pct2")], [line("Crecimiento según el riesgo", x * 100, [("Tasa estimada", g(q, x) * 100), ("Tasa pesimista (percentil 20)", g(lo, x) * 100)], xlabel="Riesgo por operación (%)", ylabel="% por operación", refs=[{"axis": "x", "value": f * 100, "label": "Kelly"}])],
               "Sin ventaja no hay tamaño óptimo distinto de cero." if f == 0 else f"Con una tasa estimada en {p['n']} operaciones, arriesgar más del {fr:.1%} no es prudente." if fr else "Con tan pocas operaciones, la versión prudente recomienda no apostar todavía.")


def run(mid: str, series: list, params: dict) -> dict:
    if mid not in REG:
        raise ValueError(f"Modelo desconocido: {mid}")
    m, p = REG[mid], {}
    for d in m.params:
        v = params.get(d["name"], d["default"])
        if d["options"]:
            if v not in d["options"]:
                raise ValueError(f"{d['label']}: valor no válido.")
        else:
            try:
                v = int(v) if d["integer"] else float(v)
            except (TypeError, ValueError) as e:
                raise ValueError(f"{d['label']}: escriba un número.") from e
            if not d["min"] <= v <= d["max"]:
                raise ValueError(f"{d['label']} debe estar entre {d['min']:g} y {d['max']:g}.")
        p[d["name"]] = v
    if m.needs != "none" and not series:
        raise ValueError("Elija al menos un activo.")
    arg = None if m.needs == "none" else series[0] if m.needs == "one" else series
    res = m.fn(arg, p)
    used = [] if m.needs == "none" else series if m.needs == "many" else series[:1]
    return {**res, "model": mid, "name": m.name, "params": p, "data": [s.meta() for s in used], "simulated": m.needs == "none"}


