"""Rostro paramétrico: medidas antropométricas -> coeficientes de forma con norma mínima (la cara más probable que cumple las medidas),
más una variación individual por semilla y un modelo propio de envejecimiento. Unidades: centímetros, eje +z hacia delante."""
import numpy as np, base
L68 = [1225, 1888, 1052, 367, 1719, 1722, 2199, 1447, 966, 3661, 4390, 3927, 3924, 2608, 3272, 4088, 3443, 268, 493, 1914, 2044, 1401, 3615, 4240, 4114, 2734, 2509, 978, 4527, 4942, 4857, 1140, 2075, 1147, 4269, 3360, 1507, 1542, 1537, 1528, 1518, 1511, 3742, 3751, 3756, 3721, 3725, 3732, 5708, 5695, 2081, 0, 4275, 6200, 6213, 6346, 6461, 5518, 5957, 5841, 5702, 5711, 5533, 6216, 6207, 6470, 5517, 5966]
PIEL = 11248  # vértices de cara, cabeza y cuello
# medida: (eje, puntos que suman, puntos que restan)
MEDIDAS = dict(ancho=(0, [15], [1]), mandibula=(0, [12], [4]), alto=(1, [27], [8]), menton=(1, [57], [8]), saliente=(2, [8], [27]), narizAncho=(0, [35], [31]), narizLargo=(1, [27], [33]), narizSale=(2, [30], [31, 35]),
  puente=(2, [28], [39, 42]), ojosSep=(0, [42], [39]), ojosAncho=(0, [45, 39], [42, 36]), ojosAlto=(1, [37, 38, 43, 44], [41, 40, 47, 46]), inclina=(1, [36, 45], [39, 42]), ceja=(1, [19, 24], [37, 44]), arco=(2, [19, 24], [37, 44]), boca=(0, [54], [48]), labioSup=(1, [51], [62]), labioInf=(1, [66], [57]))
# diferencias medias entre rostros masculinos y femeninos, en desviaciones típicas del modelo (dimorfismo descrito en antropometría facial)
DIMORFISMO = dict(ancho=.7, mandibula=1.0, alto=.9, menton=.8, saliente=.4, narizAncho=.6, narizLargo=.6, narizSale=.4, puente=.7, ojosAlto=-.5, ceja=-1.1, arco=1.2, boca=.4, labioSup=-.5, labioInf=-.35)
_c = None
def modelo():
    global _c
    if _c is None:
        _c = base.cabeza(); _c['sd'] = np.ones(100)
    return _c
def matriz():
    c = modelo(); A = []
    for e, p, n in MEDIDAS.values(): A.append(c['ident'][:, [L68[i] for i in p], e].mean(1) - c['ident'][:, [L68[i] for i in n], e].mean(1))
    return np.array(A)
def coeficientes(medidas, genero, semilla, variacion=.55, n=70):
    """medidas en desviaciones típicas respecto a la media; se limita la distancia de Mahalanobis para no salir de lo humano."""
    A = matriz()[:, :n]; s = np.linalg.norm(A, axis=1); A = A / s[:, None]; t = np.array([medidas.get(k, 0) + DIMORFISMO.get(k, 0) * (2 * genero - 1) for k in MEDIDAS]); t = np.clip(t, -2.6, 2.6)
    G = A @ A.T + .06 * np.eye(len(t)); x = A.T @ np.linalg.solve(G, t); r = np.random.default_rng(semilla).normal(size=n) * variacion; r -= A.T @ np.linalg.solve(G, A @ r); x = x + r; m = np.linalg.norm(x) / np.sqrt(n)
    if m > 1.15: x *= 1.15 / m
    return x, m
def bulto(v, c, r, d, asim=1.0):
    """Desplaza d (cm) alrededor de c con radio r (elíptico); en espejo a ambos lados con leve asimetría."""
    o = np.zeros_like(v); r = np.broadcast_to(np.asarray(r, float), 3)
    for s, k in ((1, 1.0), (-1, asim)): q = np.array([c[0] * s, c[1], c[2]]); w = np.exp(-(((v - q) / r) ** 2).sum(1)); o += w[:, None] * np.array([d[0] * s, d[1], d[2]]) * k
    return o if abs(c[0]) > .3 else o / 2
def envejecer(v, edad, L):
    """Descenso de tejidos, pérdida de volumen en sien y mejilla, bolsas, párpado caído, labio fino y crecimiento de nariz y orejas."""
    a = np.clip((edad - 32) / 45, 0, 1.15); 
    if a <= 0: return v
    o = np.zeros_like(v); P = lambda i: v[L[i]].copy(); com = P(54); ala = P(35); ojo = (P(42) + P(45)) / 2; man = P(11)
    com[0] = abs(com[0]); ala[0] = abs(ala[0]); ojo[0] = abs(ojo[0]); man[0] = abs(man[0])
    o += bulto(v, com + [1.5, -1.6, -1.2], (1.3, 1.5, 1.6), (.10 * a, -.42 * a, .16 * a), .85)   # papada lateral
    o += bulto(v, ala + [1.1, -.9, -.6], (.85, 1.3, 1.1), (0, -.14 * a, .16 * a), .9)            # pliegue nasolabial: volumen por encima
    o += bulto(v, com + [2.6, 1.6, -1.8], (1.4, 1.6, 1.6), (-.16 * a, 0, -.26 * a), 1.1)          # mejilla hundida
    o += bulto(v, ojo + [2.6, 2.2, -2.4], (1.3, 1.8, 1.8), (-.22 * a, 0, -.1 * a))                # sien
    o += bulto(v, ojo + [.1, -1.35, .1], (1.1, .42, .9), (0, -.05 * a, .15 * a), .8)              # bolsa bajo el ojo
    o += bulto(v, ojo + [.7, .95, 0], (1.0, .45, .8), (0, -.16 * a, .03 * a), .8)                 # párpado superior
    o += bulto(v, P(30), (.9, .9, .9), (0, -.12 * a, .1 * a)); o += bulto(v, (P(57) + P(8)) / 2, (1.6, .5, 1), (0, 0, -.05 * a))
    lab = (P(51) + P(62)) / 2; o += bulto(v, [0, lab[1], lab[2]], (1.9, .28, .6), (0, -.03 * a, -.12 * a)); lab = (P(66) + P(57)) / 2; o += bulto(v, [0, lab[1], lab[2]], (1.7, .3, .6), (0, 0, -.12 * a))
    or_ = np.abs(v[:, 0]) > 6.6; w = np.clip((np.abs(v[:, 0]) - 6.6) / .8, 0, 1) * (v[:, 1] > -3) * (v[:, 1] < 7); o[:, 1] += w * (v[:, 1] - 3) * .09 * a * or_
    cu = np.clip((-6 - v[:, 1]) / 3, 0, 1) * np.clip((v[:, 2] - 0) / 4, 0, 1); o[:, 2] += cu * .25 * a * np.exp(-((np.abs(v[:, 0]) - 1.2) / .7) ** 2)  # bandas del cuello
    return v + o
def rostro(genero=1.0, edad=30, semilla=1, medidas=None, variacion=.55, grasa=0.0, escala=None):
    c = modelo(); x, mah = coeficientes(medidas or {}, genero, semilla, variacion); v = c['v'] + np.tensordot(x, c['ident'][:len(x)], 1); v0 = v.copy(); L = L68
    piel = envejecer(v[:PIEL], edad, L)
    if grasa: P = v[L[12]]; piel = piel + bulto(v[:PIEL], [abs(P[0]) - 1, P[1] + 1, P[2] + 2], (2.4, 2.6, 2.6), (.35 * grasa, -.1 * grasa, .2 * grasa)) + bulto(v[:PIEL], v[L[8]] + [0, -1, -2.5], (2.6, 1.3, 2.2), (0, -.45 * grasa, .1 * grasa))
    v[:PIEL] = piel; e = escala or (1.0 if genero > .5 else .965); return dict(v=v * e, escala=e, coef=x, mahalanobis=float(mah), expr=c['expr'] * e)
