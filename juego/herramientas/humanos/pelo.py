"""Peinado por guías: raíces en el cuero cabelludo, campo de dirección por estilo, gravedad y choque con la cabeza; cada guía se convierte en una tarjeta.
Coordenadas de la cabeza media en cm (+y arriba, +z delante). Salida en las mismas unidades."""
import numpy as np, cara
from scipy.spatial import cKDTree
from ruido import fbm, alisar
from PIL import Image, ImageDraw
AZ = np.radians([0, 22, 40, 55, 70, 84, 92, 104, 125, 150, 180]); YB = np.array([9.9, 9.9, 9.4, 7.4, 4.2, .6, 2.6, 6.7, 1.2, -4.2, -5.0])
def nacimiento(P, q):
    """0..1: dónde nace el pelo. entradas y calva retiran la línea frontal y la coronilla."""
    P = np.atleast_2d(P); az = np.arctan2(np.abs(P[:, 0]), P[:, 2] - .5); yb = np.interp(az, AZ, YB); e = q.get('entradas', 0); yb = yb + e * (2.6 * np.exp(-((az - .72) / .33) ** 2) + 1.1 * np.exp(-(az / .5) ** 2)); n = (fbm(P.astype(np.float64), .9, 3, 77) - .5) * 1.6
    w = alisar(-.35, .55, P[:, 1] - yb + n); c = q.get('calva') or 0
    if c: d = np.linalg.norm((P - [0, 13.2, -1.5]) / [5.4, 5.5, 7.6], axis=1); w = w * alisar(.55 * c + .28, .62 * c + .62, d + n * .06)
    return w
def raices(v, f, peso, n, rng):
    """Reparte n raíces sobre triángulos de piel en proporción a área × densidad."""
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]; N = np.cross(b - a, c - a); A = np.linalg.norm(N, axis=1); w = A * peso[f].mean(1); w[peso[f].min(1) < .2] = 0; i = rng.choice(len(f), n, p=w / w.sum()); r = np.sort(rng.random((n, 2)), 1); k = np.stack([r[:, 0], r[:, 1] - r[:, 0], 1 - r[:, 1]], 1)
    return np.einsum('nk,nkd->nd', k, v[f[i]]), N[i] / A[i][:, None], i, k
u = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)
def crecer(P, N, dirc, largo, pasos, arb, vs, ns, grav, rigido, sep, rizo, rng, pega=0.):
    n = len(P); X = np.zeros((n, pasos + 1, 3)); X[:, 0] = P - N * .1; d = u(N * (.55 - .3 * pega) + dirc(P)); p = X[:, 0] + N * .12; paso = largo[:, None] / pasos; fa = rng.random(n) * 6.28; e1 = u(np.cross(N, [0, 1, .01])); e2 = np.cross(N, e1)
    for k in range(pasos):
        c = dirc(p); d = u(d * rigido + c * (1 - rigido) + np.array([0, -grav, 0]) * (k + 1) / pasos); q = p + d * paso
        dd, i = arb.query(q); s = ((q - vs[i]) * ns[i]).sum(1); so = sep * min(1, (k + 1) / 2.5); al = s > so * 1.5 + .15; q[al] -= (ns[i][al] * (s - so * 1.5 - .15)[al][:, None]) * pega; m = s < so; q[m] += ns[i][m] * (so - s)[m][:, None]; d = u(q - p); p = q; t = (k + 1) / pasos; an = fa + t * rizo[1] * 6.28; X[:, k + 1] = q + (e1 * np.cos(an)[:, None] + e2 * np.sin(an)[:, None]) * rizo[0] * min(1, t * 2)
    return X
def direccion(estilo, q):
    px = q.get('raya', 3.0)
    def f(P):
        x, y, z = P.T; o = np.zeros_like(P); lado = np.sign(x - px)
        if estilo == 'atras': o[:] = np.stack([x * .05, .12 + .0 * y, -np.ones_like(x)], 1); o[:, 1] -= np.clip(np.abs(x) - 5, 0, 3) * .22; nu = alisar(-4.5, -8.5, z); o[:, 1] -= 1.6 * nu; o[:, 2] += .95 * nu
        elif estilo == 'raya': o[:] = np.stack([lado * .9, .15 - np.clip(np.abs(x) - 4, 0, 4) * .35 - 1.3 * alisar(-4.5, -8.5, z), -.55 + .5 * alisar(-4.5, -8.5, z)], 1)
        elif estilo == 'corto': t = alisar(5.5, 7.2, np.abs(x)); o[:] = np.stack([x * .05, .55 - 1.2 * t, .55 - .85 * t - .5 * (z < -3)], 1)
        elif estilo == 'melena': o[:] = np.stack([lado * (1 - alisar(4, 7.5, np.abs(x))) * 1.1 * alisar(-9, -1.5, z), -.12 - alisar(4, 8, np.abs(x)) * 1.0 - alisar(-3, -8, z) * .9, -.32 * alisar(-9, 6, z)], 1)
        elif estilo == 'mono': o[:] = u(np.array(q.get('mono', [0, 7.2, -10.4])) - P) * 1.2
        elif estilo == 'rizado': o[:] = np.stack([x * .14, .1 - np.clip(np.abs(x) - 5, 0, 4) * .3 - alisar(-4, -9, z) * .5, -.25 + .04 * z], 1)
        elif estilo == 'barba': o[:] = np.stack([x * .02, -1 + 0 * x, .25 + 0 * x], 1)
        n = fbm(P.astype(np.float64), .35, 2, 5) - .5; m = fbm(P.astype(np.float64) + 40, .35, 2, 6) - .5; o[:, 0] += n * .5; o[:, 2] += m * .5; return u(o)
    return f
ESTILOS = dict(  # n, largo cm, variación, pasos, ancho, gravedad, rigidez, separación, rizo (radio, vueltas)
  atras=(1250, 7.5, .3, 5, .6, .22, .5, .4, (.14, .9)), raya=(1300, 6.0, .3, 5, .58, .3, .45, .42, (.1, .7)), corto=(1700, 2.6, .35, 3, .5, .1, .55, .26, (.05, .5)), melena=(950, 23, .12, 8, .95, .75, .55, .75, (.22, 1.1)), mono=(760, 15, .1, 5, .85, 0, .25, .22, (.05, .5)), rizado=(1400, 5.6, .3, 6, .5, .5, .4, .55, (.34, 1.6)), rapado=(0, 0, 0, 1, 0, 0, 0, 0, (0, 0)))
def tarjetas(X, N0, ancho, vs, ns, arb, rng, fila, giro=.35, raiz=.45):
    """Polilíneas -> cintas de triángulos con normal suave (la de la cabeza), dirección del cabello, uv y posición raíz-punta."""
    n, m = X.shape[:2]; T = u(np.gradient(X, axis=1)); _, i = arb.query(X.reshape(-1, 3)); R = ns[i].reshape(n, m, 3); R = u(R + .35 * u(X - np.array([0, 4, 0]))); S = u(np.cross(T, R)); a = rng.normal(size=n)[:, None, None] * giro; S = u(S * np.cos(a) + R * np.sin(a)); t = np.linspace(0, 1, m)[None, :, None]; w = ancho[:, None, None] * (.55 + .75 * np.sin(np.pi * np.clip(t * .8 + .12, 0, 1))) * (1 - .8 * t ** 2.5) * np.clip(raiz + t * 3.5, 0, 1) / 2
    V = np.stack([X - S * w, X + S * w], 2).reshape(-1, 3); Nn = u(np.stack([R - S * .45, R + S * .45], 2)).reshape(-1, 3); Tt = np.repeat(T[:, :, None], 2, 2).reshape(-1, 3); c = rng.integers(0, 4, n) if np.isscalar(fila) else fila; f0 = fila if np.isscalar(fila) else 0
    U = np.stack([np.broadcast_to((c[:, None, None] + np.array([.04, .96])[None, None]) / 4, (n, m, 2)), np.broadcast_to(f0 + t * .5, (n, m, 2))], -1).reshape(-1, 2); az = np.repeat(rng.random(n), m * 2); tt = np.broadcast_to(t, (n, m, 2)).reshape(-1); b = (np.arange(n)[:, None] * m + np.arange(m - 1)[None]) * 2; F = np.stack([np.stack([b, b + 1, b + 2], -1), np.stack([b + 1, b + 3, b + 2], -1)], 2).reshape(-1, 3)
    return dict(v=V, n=Nn, t=Tt, uv=U, f=F, az=az, s=tt, tarj=np.repeat(np.arange(n), (m - 1) * 2))
def unir(L):
    o, b, tb = {}, 0, 0; L = [x for x in L if x is not None and len(x['f'])]
    for k in ('v', 'n', 't', 'uv', 'az', 's'): o[k] = np.concatenate([x[k] for x in L])
    F, J = [], []
    for x in L: F.append(x['f'] + b); b += len(x['v']); J.append(x['tarj'] + tb); tb += x['tarj'].max() + 1
    o['f'] = np.concatenate(F); o['tarj'] = np.concatenate(J); return o
def cabello(r, q):
    """r: rostro ya generado (cm). Devuelve tarjetas de pelo y barba con la dirección del cabello por vértice."""
    c = cara.modelo(); rng = np.random.default_rng(q['semilla'] + 900); M = c['v'][:cara.PIEL]; v = r['v'][:cara.PIEL]; f = c['fv'][:11144]; f = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]); f = f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
    N = np.zeros_like(v); fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); [np.add.at(N, f[:, i], fn) for i in range(3)]; N = u(N); arb = cKDTree(v); O = []; est = q.get('estilo', 'corto'); e = ESTILOS[est]; k = q.get('largo', 1.0); dens = q.get('densidad', 1.0)
    if e[0]:
        w = nacimiento(M, q); P, Nr, i, b = raices(v, f, w, int(e[0] * .85 * dens), rng); az = np.arctan2(np.abs(P[:, 0]), P[:, 2]); largo = e[1] * k * (1 + e[2] * rng.normal(size=len(P))).clip(.45, 1.5)
        if est in ('atras', 'raya', 'corto'): largo *= np.where((P[:, 1] < 8.2) | (P[:, 2] < -5), q.get('lados', .42), 1)
        sep = e[7] * (.3 + 1.2 * rng.random(len(P))) * q.get('volumen', 1); X = crecer(P, Nr, direccion(est, q), largo, e[3], arb, v, N, e[5], e[6], sep, e[8], rng, dict(atras=.6, raya=.55, corto=.3, mono=.5).get(est, 0))
        if est == 'mono': C = np.array(q.get('mono', [0, 7.2, -10.4])); X = np.where((np.linalg.norm(X - C, axis=2) < 1.6)[..., None], C + u(X - C) * 1.6, X)
        O.append(tarjetas(X, Nr, e[4] * (.7 + .6 * rng.random(len(P))) * k ** .5, v, N, arb, rng, 0))
        # capa base: pelo corto pegado al cráneo que tapa la raya, las sienes y el nacimiento; arranca un poco por delante de la línea
        wb = np.maximum(w, .8 * (nacimiento(M + u(np.array([0, 3., 0]) - M) * [0, -.5, 0] + [0, .45, 0], q) > .3)); Pb, Nb, _, _ = raices(v, f, wb, int(2300 * dens), rng); lb = (1.7 if est != 'rizado' else 1.3) * (.7 + .6 * rng.random(len(Pb))); Xb = crecer(Pb, Nb, direccion('atras' if est in ('raya', 'melena') else est, q), lb, 1, arb, v, N, .1, .1, .06 + .08 * rng.random(len(Pb)), (.03, .4), rng, 1.); O.append(tarjetas(Xb, Nb, .26 * (.7 + .6 * rng.random(len(Pb))), v, N, arb, rng, 0, .08, .15)); O[-1]['s'] = .3 + .5 * O[-1]['s']; U_ = O[-1]['uv']; c_ = np.floor(U_[:, 0] * 4); U_[:, 0] = (c_ + .2 + (U_[:, 0] * 4 - c_) * .3 + np.repeat(rng.random(len(Pb)) * .3, 4)) / 4
        if est == 'mono':  # moño: cintas enrolladas sobre un toro
            m = 90; a0 = rng.random(m) * 6.28; b0 = rng.random(m) * 6.28; R, rr = 1.25, 1.15; t = np.linspace(0, 1, 7); A = a0[:, None] + t * 2.6; B = b0[:, None] + t * 1.6; h = (R + rr * np.cos(B)); X = np.stack([h * np.cos(A), h * np.sin(A), -rr * np.sin(B) * .9], -1); y = np.array(q.get('mono', [0, 7.2, -10.4])) - [0, 0, .7]; nn = u(X - np.stack([R * np.cos(A), R * np.sin(A), 0 * A], -1)); T = tarjetas(X + y, None, np.full(m, 1.1), v, N, arb, rng, 0); T['n'] = u(np.repeat(nn[:, :, None], 2, 2).reshape(-1, 3)); O.append(T)
    if q.get('barba_largo', 0) > .15:
        import piel; w = piel.zonas(M, 40)['barba'] * (M[:, 2] > -1) * alisar(1.0, 2.8, M[:, 2]) * alisar(-7.6, -6.2, M[:, 1] + .22 * np.clip(6 - M[:, 2], 0, 9)); lb = np.linalg.norm((M - (M[cara.L68[62]] + M[cara.L68[66]]) / 2) / [2.9, 1.25, 3.2], axis=1); w = np.where(lb < 1, 0, w); P, Nr, i, b = raices(v, f, np.where(w > .45, w, 0), int(3300 * q.get('barba_densidad', 1)), rng); l = q['barba_largo'] * (.7 + .6 * rng.random(len(P))); X = crecer(P, Nr, direccion('barba', q), l, 1, arb, v, N, .1, .45, .12 * (.5 + rng.random(len(P))), (.03, .5), rng); O.append(tarjetas(X, Nr, .11 * (.7 + .6 * rng.random(len(P))), v, N, arb, rng, .5, .5)); O[-1]['s'] = .45 + .55 * O[-1]['s']; U_ = O[-1]['uv']; U_[:, 0] = .76 + (U_[:, 0] * 4 % 1) * .055 + np.repeat(rng.integers(0, 4, len(P)), len(U_) // len(P)) * .055  # una o dos hebras por cinta
    # pestañas: cintas propias a lo largo del borde de los párpados
    for lado, I, J in ((1, [42, 43, 44, 45], [42, 47, 46, 45]), (-1, [39, 38, 37, 36], [39, 40, 41, 36])):
        for K, sg, L0 in ((I, 1, .78), (J, -1, .36)):
            C = v[[cara.L68[x] for x in K]]; ts = np.linspace(.08, .97, 64 if sg > 0 else 40) + rng.normal(size=64 if sg > 0 else 40) * .004; tt = np.linspace(0, 1, 4); from_ = np.stack([np.interp(ts, tt, C[:, a]) for a in range(3)], 1); sm = np.sin(np.pi * ts)[:, None]; mid = C.mean(0); from_ = from_ + (np.array([0, .10 * sg, .05])) * sm
            _, j = arb.query(from_); from_ = v[j] * .75 + from_ * .25; d = np.stack([lado * (ts - .35) * .95, sg * np.full(len(ts), .30), np.full(len(ts), .95)], 1); d = u(d + rng.normal(size=d.shape) * .10); l = L0 * (.7 + .45 * ts)[:, None] * (.75 + .4 * rng.random(len(ts)))[:, None] * (1.0 if q['genero'] < .5 else .8); X = np.stack([from_ - d * .06, from_ + d * l * .5 + [0, .05 * sg, 0], from_ + d * l * .9 + [0, .28 * sg * l.mean(), 0]], 1); T = tarjetas(X, None, np.full(len(ts), .019 if sg > 0 else .012), v, N, arb, rng, .5, .05, 1); T['uv'][:, 0] = T['uv'][:, 0] % .25 + .75; T['n'] = u(np.tile([0, .3, 1.], (len(T['n']), 1))); T['pest'] = True; O.append(T)
    npe = sum(len(o['v']) for o in O if o.get('pest')); R = unir(O); R['pest'] = np.zeros(len(R['v'])); R['pest'][-npe:] = 1; return R
def textura(ruta, n=1024, semilla=4):
    """Atlas 4x2: arriba mechones largos, abajo vello corto y pestañas. Rojo: brillo por pelo; verde: profundidad; alfa: cobertura."""
    rng = np.random.default_rng(semilla); k = 2; W, H = n * k, n * k; A = Image.new('L', (W, H), 0); C = Image.new('RGB', (W, H), (110, 110, 0)); da, dc = ImageDraw.Draw(A), ImageDraw.Draw(C); cw = W // 4; h = H // 2
    for c in range(4):
        for j in range([95, 120, 70, 105][c]):
            x0 = cw * (c + .5) + rng.normal() * cw * .17; x0 = np.clip(x0, cw * (c + .1), cw * (c + .9)); fa, am = rng.random() * 6.28, rng.random() * cw * .04; fin = h * (.72 + .28 * rng.random()); y = np.linspace(-4 if rng.random() < .93 else h * .1, fin, 14); x = x0 + am * np.sin(y / h * 4 + fa) + (x0 - cw * (c + .5)) * (.25 - 1.15 * (y / h) ** 2.2) * .8; b = int(70 + 170 * rng.random()); p = j / 95
            for s in range(13): w = max(1, int(round(7.5 * (1 - (y[s] / fin) ** 3 * .8)))); L = [(x[s], y[s]), (x[s + 1], y[s + 1])]; da.line(L, fill=255, width=w); dc.line(L, fill=(b, int(255 * min(1, .35 + .65 * p)), 0), width=w + 4)
        for j in range([58, 74, 46, 9][c]):
            if c < 3: x0 = cw * (c + .1 + .8 * rng.random()); y0 = h + rng.random() * h * .35; l = h * (.45 + .3 * rng.random()); dx = rng.normal() * cw * .1
            else: x0 = cw * (c + .1 + .8 * (j + .5) / 9); y0 = h + 2; l = h * (.72 + .24 * rng.random()); dx = (x0 - cw * (c + .5)) * .18
            y = np.linspace(0, 1, 9); b = int(80 + 150 * rng.random())
            for s in range(8): L = [(x0 + dx * y[s] ** 1.6, y0 + l * y[s]), (x0 + dx * y[s + 1] ** 1.6, min(y0 + l * y[s + 1], H - 3))]; w = max(1, int((8 if c < 3 else 11) * (1 - y[s]) ** .7)); da.line(L, fill=255, width=w); dc.line(L, fill=(b, 200, 0), width=w + 4)
    a = A.resize((n, n), Image.LANCZOS); c = C.resize((n, n), Image.LANCZOS); c.putalpha(a); c.save(ruta); return c
