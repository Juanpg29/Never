"""Genera web/recursos/rostro.bin y rostro.jpg a partir de los recursos CC0 de MakeHuman (malla hm08 y objetivos).
Uso: python3 -I rostro.py <makehuman/data> <salida> [ruta de numpy/pillow]
No usa código de MakeHuman (AGPL): solo sus datos, publicados como CC0 1.0."""
import sys, json, struct, os
if len(sys.argv) > 3: sys.path.insert(0, sys.argv[3])
import numpy as np
from PIL import Image, ImageFilter
D, OUT = sys.argv[1], sys.argv[2]; T = D + '/targets/'; rng = np.random.default_rng(7)
V, VT, F, FT, g = [], [], [], [], ''
for l in open(D + '/3dobjs/base.obj'):
    p = l.split()
    if not p: continue
    if p[0] == 'v': V.append([float(x) for x in p[1:4]])
    elif p[0] == 'vt': VT.append([float(x) for x in p[1:3]])
    elif p[0] == 'g': g = p[1]
    elif p[0] == 'f' and (g == 'body' or 'eyelashes-2' in g):
        a = [x.split('/') for x in p[1:]]; F.append([int(x[0]) - 1 for x in a]); FT.append([int(x[1]) - 1 for x in a])
V, VT, F, FT = np.array(V), np.array(VT), np.array(F), np.array(FT)
J = json.load(open(D + '/rigs/default.mhskel'))['joints']
def objetivo(n):
    d = np.zeros_like(V)
    for l in open(T + n + '.target'):
        if l[0] != '#' and l.strip(): i, *q = l.split(); d[int(i)] = [float(x) for x in q]
    return d
M = 'macrodetails/'; X = 'expression/units/caucasian/'
adulto = objetivo(M + 'universal-male-young-averagemuscle-averageweight'); mayor = objetivo(M + 'universal-male-old-averagemuscle-averageweight'); mujer = objetivo(M + 'universal-female-young-averagemuscle-averageweight')
R = {k: objetivo(M + k) for k in ('caucasian-male-young', 'african-male-young', 'asian-male-young', 'caucasian-male-old', 'african-female-young', 'asian-female-young')}
IDS = [('A', adulto + .65 * R['caucasian-male-young'] + .35 * R['asian-male-young']), ('B', adulto + R['african-male-young']), ('C', mujer + .6 * R['african-female-young'] + .4 * R['asian-female-young']), ('D', .5 * adulto + .5 * mayor + .7 * R['caucasian-male-old'] + .3 * R['caucasian-male-young'])]
def suma(*n): return sum(objetivo(X + k) * w for k, w in n)
MORFOS = [('parpI', suma(('eye-left-closure', 1))), ('parpD', suma(('eye-right-closure', 1))), ('cejas', suma(('eyebrows-left-down', 1), ('eyebrows-right-down', 1))), ('alza', suma(('eyebrows-left-inner-up', 1), ('eyebrows-right-inner-up', 1), ('eyebrows-left-up', .4), ('eyebrows-right-up', .4))),
  ('dolor', suma(('eye-left-slit', .8), ('eye-right-slit', .8), ('eyebrows-left-down', .8), ('eyebrows-right-down', .8), ('nose-left-elevation', .7), ('nose-right-elevation', .7), ('mouth-retraction', .8), ('mouth-upward-retraction', .4), ('mouth-parling', .5))), ('boca', suma(('mouth-open', 1))), ('aprieta', suma(('mouth-compression', 1)))]
def ojo(P, s): return P[J['eye.%s____head' % s]].mean(0)
def juego(P):  # decímetros MakeHuman -> metros de la escena, mirando a -Z, relativos al hueso de la cabeza
    m = (ojo(P, 'L') + ojo(P, 'R')) / 2; Q = (P - m) * .1; return np.c_[-Q[:, 0], Q[:, 1] + .125, -Q[:, 2] - .094]
base = juego(V + IDS[0][1])
c = base[F].mean(1); casco = (c[:, 1] > .215) | ((c[:, 1] > .13) & (c[:, 2] > .035)); keep = (c[:, 1] > -.03) & (np.abs(c[:, 0]) < .12) & ~casco
F, FT = F[keep], FT[keep]; print('cuadriláteros', len(F))
pares, inv = np.unique(np.c_[F.ravel(), FT.ravel()], axis=0, return_inverse=True); inv = inv.ravel().reshape(-1, 4); vi, ti = pares.T
tri = np.r_[inv[:, [0, 1, 2]], inv[:, [0, 2, 3]]]; uv = VT[ti]; pest = vi >= 13380
u0, u1 = np.array([.695, .16]), np.array([.9935, .838]); uv = (uv - u0) / (u1 - u0) * [.98, .96] + [.01, .02]; fuera = ((uv < 0) | (uv > 1)).any(1); ft = fuera[tri].any(1) | pest[tri].any(1); print('vértices', len(vi), 'triángulos', len(tri), 'uv', u0, u1)
P0 = base[vi]
# ---- textura horneada: rasteriza posición y normal en UV
N = 1024; pos = np.zeros((N, N, 3)); nor = np.zeros((N, N, 3)); ok = np.zeros((N, N), bool)
def normales(P):
    n = np.zeros_like(base); t = np.r_[F[:, [0, 1, 2]], F[:, [0, 2, 3]]]; q = np.cross(P[t[:, 1]] - P[t[:, 0]], P[t[:, 2]] - P[t[:, 0]]); [np.add.at(n, t[:, k], q) for k in range(3)]; return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
n0 = normales(base)[vi]
for t in tri[~ft]:
    q = uv[t] * [N, -N] + [0, N]; lo = np.floor(q.min(0) - 1).astype(int).clip(0, N - 1); hi = np.ceil(q.max(0) + 1).astype(int).clip(0, N - 1); xs, ys = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1))
    a, b, d = q; det = (b[0] - a[0]) * (d[1] - a[1]) - (d[0] - a[0]) * (b[1] - a[1])
    if abs(det) < 1e-9: continue
    x, y = xs + .5 - a[0], ys + .5 - a[1]; w1 = (x * (d[1] - a[1]) - (d[0] - a[0]) * y) / det; w2 = ((b[0] - a[0]) * y - x * (b[1] - a[1])) / det; w0 = 1 - w1 - w2; m = (w0 > -.04) & (w1 > -.04) & (w2 > -.04)
    W = np.stack([w0, w1, w2], -1)[m]; yy, xx = ys[m], xs[m]; pos[yy, xx] = W @ P0[t]; nor[yy, xx] = W @ n0[t]; ok[yy, xx] = True
nor /= np.maximum(np.linalg.norm(nor, axis=2, keepdims=True), 1e-9); p = pos[ok]; nn = nor[ok]
# Oclusión: mapas de profundidad desde 96 direcciones
k = np.arange(96) + .5; ph = np.arccos(1 - 2 * k / 96); th = np.pi * (1 + 5 ** .5) * k; dirs = np.c_[np.cos(th) * np.sin(ph), np.cos(ph), np.sin(th) * np.sin(ph)]; ao = np.zeros(len(p)); den = np.zeros(len(p))
for d in dirs:
    a = np.cross(d, [0, 1, 0.01]); a /= np.linalg.norm(a); b = np.cross(d, a); G = 110; ix = ((p @ a + .2) * G / .4).astype(int); iy = ((p @ b + .2) * G / .4).astype(int); id_ = ix.clip(0, G - 1) * G + iy.clip(0, G - 1); h = p @ d; mx = np.full(G * G, -9.); np.maximum.at(mx, id_, h); w = np.maximum(0, nn @ d); ao += w * (h > mx[id_] - .009); den += w
ao = ao / np.maximum(den, 1e-6)
x, y, z = p.T; E = ojo(V + IDS[0][1], 'L'); ax = np.abs(x); g_ = lambda a, s: np.exp(-(a / s) ** 2)
P1 = juego(V + IDS[0][1]); boca = P1[J['oris01____tail']].mean(0) if 'oris01____tail' in J else np.array([0, .05, -.12]); ojoG = P1[J['eye.R____head']].mean(0); print('boca', boca, 'ojo', ojoG)
def ruido(esc, sem):
    r = np.random.default_rng(sem); n = int(.5 / esc) + 3; g3 = r.random((n, n, n)); q = (p + .25) / esc; i = np.floor(q).astype(int); f = q - i; f = f * f * (3 - 2 * f); s = 0
    for a in (0, 1):
        for b in (0, 1):
            for c_ in (0, 1): s = s + g3[(i[:, 0] + a) % n, (i[:, 1] + b) % n, (i[:, 2] + c_) % n] * (f[:, 0] if a else 1 - f[:, 0]) * (f[:, 1] if b else 1 - f[:, 1]) * (f[:, 2] if c_ else 1 - f[:, 2])
    return s - .5
# Reflectancia relativa: el tono de piel se multiplica en el juego
col = np.ones((len(p), 3)) * .86; col += (ruido(.02, 1) * .09 + ruido(.006, 2) * .07 + ruido(.0022, 3) * .08)[:, None] * [1, .9, .85]
dm = np.sqrt((ax / .029) ** 2 + ((y - boca[1]) / .0125) ** 2 + ((z - boca[2]) / .028) ** 2); rojo = lambda m, a: np.multiply(col, 1 - m[:, None] * np.array(a), out=col)
nar = np.array([0, (ojoG[1] + boca[1]) / 2 + .002, boca[2] - .012]); fr = z < .0
rojo(g_(np.sqrt((ax - .04) ** 2 + (y - nar[1]) ** 2 + (z + .085) ** 2), .024), [0, .13, .11]); rojo(g_(np.sqrt(x ** 2 + (y - nar[1]) ** 2 + (z - nar[2]) ** 2), .02), [0, .13, .1]); rojo(g_(np.sqrt((ax - ojoG[0].__abs__()) ** 2 + (y - ojoG[1] + .012) ** 2 + (z - ojoG[2] + .012) ** 2), .015), [.1, .17, .1])
rojo(np.clip(1.35 - dm, 0, .5) * 2 * (z < boca[2] + .02), [.08, .24, .2])  # labios
barba = np.clip((boca[1] + .017 - y) / .012, 0, 1) * np.clip((-z - .0) / .03, 0, 1); bigote = g_(y - boca[1] - .0135, .0075) * (ax < .034) * (z < boca[2] + .03); bb = np.maximum(barba, bigote) * (1 - np.clip(1.5 - dm, 0, 1)) * fr; pelo = np.clip(ruido(.0016, 9) * 2.6 + .5, 0, 1); BARBA = bb * (.35 + .65 * pelo)
yc = ojoG[1] + .0225 + .0045 * np.sin(np.clip((ax - .012) / .045, 0, 1) * np.pi * .8); ce = np.clip(1 - np.abs(y - yc) / (.006 - .003 * np.clip((ax - .03) / .028, 0, 1)), 0, 1) * np.clip((ax - .011) / .004, 0, 1) * np.clip((.059 - ax) / .01, 0, 1) * (z < -.02); hebra = np.clip(.8 + .18 * np.sin((ax * 1.1 + (y - yc) * 1.7) * 2 * np.pi / .0016) + 1.1 * ruido(.0013, 5), 0, 1); CEJA = np.clip(ce * 1.7, 0, 1) * hebra
rojo(CEJA, [.78, .82, .85]); col *= (.34 + .66 * ao ** .85)[:, None]; col = np.clip(col, 0.02, 1)
img = np.zeros((N, N, 4)); img[ok, :3] = col; img[ok, 3] = BARBA; lleno = ok.copy()
for _ in range(10):  # dilata bordes
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)): r = np.roll(img, (dy, dx), (0, 1)); rk = np.roll(lleno, (dy, dx), (0, 1)); m = rk & ~lleno; img[m] = r[m]; lleno |= m
img[~lleno] = [.6, .5, .45, 0]; img[-12:, :12] = [.12, .03, .03, 0]; img[:12, :12] = [.72, .7, .68, 0]; img[:12, -12:] = [.03, .025, .02, 0]
im = Image.fromarray((img[..., :3] * 255).astype('uint8')); im.resize((512, 1024), Image.LANCZOS).save(OUT + '/rostro.jpg', quality=88); None
bar = np.zeros(len(vi));  # barba y suavidad por vértice
ux = (uv * [N, -N] + [0, N]).astype(int).clip(0, N - 1); suave = np.asarray(Image.fromarray((img[..., 3] * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(5))) / 255; bar = suave[ux[:, 1], ux[:, 0]] * ~pest
# Boca por dentro, cuello y pestañas: un color fijo de una esquina de la textura
usado = np.zeros(len(vi), bool); usado[tri[~ft].ravel()] = True; dentro = (P0[:, 2] < -.02) & (np.abs(P0[:, 1] - boca[1]) < .04) & (np.abs(P0[:, 0]) < .04)
uv[~usado] = np.where(dentro[~usado, None], [.005, .005], [.005, .995]); uv[pest] = [.995, .995]
# ---- binario: cabecera JSON + int16 (décimas de mm / 4) + deltas int16
esc = 1 / 100000; q16 = lambda a: np.round(a / esc).clip(-32767, 32767).astype('<i2').tobytes()
cuerpo = [('pos0', q16(P0))]
for n, d in IDS[1:]: cuerpo.append(('id' + n, q16(juego(V + d)[vi] - P0)))
for n, d in MORFOS: cuerpo.append(('m_' + n, q16(np.c_[-d[:, 0], d[:, 1], -d[:, 2]][vi] * .1)))
cuerpo += [('uv', np.round(np.c_[uv[:, 0], 1 - uv[:, 1]].clip(0, 1) * 65535).astype('<u2').tobytes()), ('idx', tri.astype('<u2').tobytes()), ('barba', np.round(bar * 255 + 0).astype('u1').tobytes()), ('pest', (pest * 255).astype('u1').tobytes())]
rad = float(np.linalg.norm(V[14598:14670] - V[14598:14670].mean(0), axis=1).mean() * .1); off, tab = 0, {}
blob = b''
for n, b in cuerpo: tab[n] = [len(blob), len(b)]; blob += b + b'\0' * (-len(b) % 4)
cab = json.dumps(dict(n=len(vi), t=len(tri), esc=esc, tab=tab, ids=[i[0] for i in IDS], morfos=[m[0] for m in MORFOS], ojos=[[juego(V + d)[J['eye.%s____head' % s]].mean(0).round(5).tolist() for s in 'RL'] for _, d in IDS], radio=rad), separators=(',', ':')).encode(); cab += b' ' * (-len(cab) % 4)
open(OUT + '/rostro.bin', 'wb').write(struct.pack('<I', len(cab)) + cab + blob); print('bin', len(blob) + len(cab), 'radio ojo', rad)
