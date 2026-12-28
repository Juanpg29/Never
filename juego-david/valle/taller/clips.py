"""Clips de animación: CMU mocap (BVH) reorientado al esqueleto propio + poses clave propias.
Movimiento: mocap.cs.cmu.edu (libre uso, conversión BVH de B. Hahne / cgspeed). El BVH original no se incluye.
Uso: PYTHONPATH=... python3 clips.py  ->  ../recursos/clips.json + clips.bin"""
import os, json, sys, urllib.request
import numpy as np
from scipy.spatial.transform import Rotation as Rot
from scipy.ndimage import gaussian_filter1d
SC = os.environ.get('SCRATCH', '/tmp/claude-0/s/868166394722/scratchpad')
BVH = SC + '/ani/bvh'; FPS = 30
E = json.load(open(SC + '/esqueleto.json')); POS = {k: np.array(v) for k, v in E['pos'].items()}
HB = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r',
      'lowerarm_r', 'hand_r', 'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r']
PH = {b: E['huesos'][E['padre'][E['huesos'].index(b)]] for b in HB}; N = len(HB); IX = {b: i for i, b in enumerate(HB)}
PA = [IX.get(PH[b], -1) for b in HB]
OFF = np.array([POS[b] - (POS[PH[b]] if PA[i] >= 0 else 0) for i, b in enumerate(HB)])
HC = POS['pelvis'][1]                                   # altura de cadera
PIERNA = np.linalg.norm(POS['calf_l'] - POS['thigh_l']) + np.linalg.norm(POS['foot_l'] - POS['calf_l'])
u = lambda v: v / np.linalg.norm(v, axis=-1, keepdims=True)
def base(d, s):
    """matriz con X=dirección y Z=X×s (s = secundario)"""
    x = u(np.asarray(d, float)); z = u(np.cross(x, s)); return np.stack([x, np.cross(z, x), z], -1)
def lleva(d0, s0, d1, s1): return base(d1, s1) @ np.swapaxes(base(d0, s0), -1, -2)
def suave(x): x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)
def ejes(x=0, y=0, z=0): return Rot.from_euler('YXZ', [y, x, z], degrees=True).as_matrix()

# ---------- lectura ----------
def baja(c):
    p = f'{BVH}/{c}.bvh'
    if not os.path.exists(p):
        os.makedirs(BVH, exist_ok=True); s = int(c.split('_')[0])
        urllib.request.urlretrieve(f'https://raw.githubusercontent.com/una-dinosauria/cmu-mocap/master/data/{s:03d}/{c}.bvh', p)
    return p
_m = {}
def lee(c):
    if c in _m: return _m[c]
    L = open(baja(c)).read().split('\n'); nom, pad, off, pila, fin = [], [], [], [], []
    for k, l in enumerate(L):
        t = l.split()
        if not t: continue
        if t[0] in ('ROOT', 'JOINT'): nom.append(t[1]); pad.append(pila[-1] if pila else -1); off.append(None); ult = len(nom) - 1
        elif t[0] == 'End': ult = -9
        elif t[0] == '{': pila.append(ult)
        elif t[0] == '}': pila.pop()
        elif t[0] == 'OFFSET':
            if ult >= 0: off[ult] = [float(x) for x in t[1:4]]
        elif t[0] == 'MOTION': break
    dt = float(L[k + 2].split()[2]); M = np.array([[float(x) for x in l.split()] for l in L[k + 3:] if l.strip()])
    off = np.array(off); T = len(M); R = Rot.from_euler('ZYX', M[:, 3:].reshape(-1, 3), degrees=True).as_matrix().reshape(T, len(nom), 3, 3)
    G = np.empty_like(R); P = np.empty((T, len(nom), 3))
    for i, p in enumerate(pad):
        if p < 0: G[:, i] = R[:, i]; P[:, i] = M[:, :3]
        else: G[:, i] = G[:, p] @ R[:, i]; P[:, i] = P[:, p] + G[:, p] @ off[i]
    _m[c] = (nom, G, P, dt); return _m[c]

# ---------- reorientación ----------
def _reposo_T():
    """giro global que lleva cada hueso propio (pose A, reposo identidad) a la pose T de CMU"""
    A = {b: np.eye(3) for b in HB}
    for s, sg in (('_l', 1), ('_r', -1)):
        a, b, c = POS['upperarm' + s], POS['lowerarm' + s], POS['hand' + s]; X = np.array([sg, 0, 0.])
        bis = np.cross(b - a, c - b); A['upperarm' + s] = lleva(b - a, bis, X, [0, -sg, 0])
        tr = POS['index_01' + s] - POS['pinky_01' + s]; dm = (POS['middle_01' + s] + POS['ring_01' + s]) / 2 - c
        A['hand' + s] = lleva(dm, tr, X, [0, 0, 1.]); A['lowerarm' + s] = lleva(c - b, tr, X, [0, 0, 1.])
        for k, h in (('thigh', 'calf'), ('calf', 'foot')): A[k + s] = lleva(POS[h + s] - POS[k + s], [1, 0, 0], [0, -1, 0], [1, 0, 0])   # piernas rectas y a plomo
    return A
AT = _reposo_T()
FU = {'pelvis': 'Hips', 'spine_01': 'LowerBack', 'spine_02': 'Spine', 'spine_03': 'Spine1', 'head': 'Head'}
for s, S in (('_l', 'Left'), ('_r', 'Right')):
    FU.update({'clavicle' + s: S + 'Shoulder', 'upperarm' + s: S + 'Arm', 'lowerarm' + s: S + 'ForeArm', 'hand' + s: S + 'Hand', 'thigh' + s: S + 'UpLeg', 'calf' + s: S + 'Leg', 'foot' + s: S + 'Foot', 'ball' + s: S + 'ToeBase'})

def muestrea(G, x):
    """matrices G[t,...] en instantes fraccionarios x"""
    x = np.clip(x, 0, len(G) - 1); i = np.minimum(x.astype(int), len(G) - 2); f = (x - i).reshape((-1,) + (1,) * (G.ndim - 1)); return G[i] * (1 - f) + G[i + 1] * f
def orto(M):
    U, _, V = np.linalg.svd(M); D = np.linalg.det(U @ V); U = U.copy(); U[..., :, 2] *= D[..., None]; return U @ V

class Mov:
    """G: giros globales [t,N,3,3]; p: pelvis en metros propios [t,3]"""
    def __init__(s, G, p): s.G, s.p = G, p
    def __len__(s): return len(s.G)
    def copia(s): return Mov(s.G.copy(), s.p.copy())
    def tramo(s, a, b): return Mov(s.G[a:b].copy(), s.p[a:b].copy())
    def local(s):
        L = s.G.copy()
        for i, p in enumerate(PA):
            if p >= 0: L[:, i] = np.swapaxes(s.G[:, p], 1, 2) @ s.G[:, i]
        return L
    def pon(s, L):
        for i, p in enumerate(PA): s.G[:, i] = L[:, i] if p < 0 else s.G[:, p] @ L[:, i]
        return s
    def fk(s):
        P = np.empty(s.G.shape[:2] + (3,))
        for i, p in enumerate(PA): P[:, i] = s.p if p < 0 else P[:, p] + s.G[:, p] @ OFF[i]
        return P
    def gira(s, ang):
        R = ejes(y=np.degrees(ang)); s.G = R @ s.G; s.p = s.p @ R.T; return s
    def suelo(s):
        """puntos de contacto por pie: talón, metatarso, punta -> [t,2,3,3]"""
        P = s.fk(); r = []
        for l in ('_l', '_r'):
            f, b = IX['foot' + l], IX['ball' + l]; ta = np.array([0, -POS['foot' + l][1], -.045]); pu = np.array([0, -POS['ball' + l][1], .055]); me = np.array([0, -POS['ball' + l][1], 0])
            r.append(np.stack([P[:, f] + s.G[:, f] @ ta, P[:, b] + s.G[:, b] @ me, P[:, b] + s.G[:, b] @ pu], 1))
        return np.stack(r, 1)

def cmu(c, t0=None, t1=None, vel=1., suav=1.0, rumbo=True, n=None):
    """tramo [t0,t1] s de un clip CMU -> Mov a 30 fps, mirando a +Z de media y con los pies calibrados"""
    nom, G, P, dt = lee(c); j = {n: i for i, n in enumerate(nom)}
    t0 = dt if t0 is None else max(t0, dt); t1 = (len(G) - 1) * dt if t1 is None else min(t1, (len(G) - 1) * dt)
    x = (np.linspace(t0, t1, n) if n else np.arange(t0, t1, vel / FPS)) / dt
    lp = lambda a: gaussian_filter1d(a, suav * vel / FPS / dt * .5, axis=0, mode='nearest') if suav else a
    Gs = {}
    def fuente(n):
        if n not in Gs: Gs[n] = orto(muestrea(np.concatenate([G[1:2, j[n]], lp(G[1:, j[n]])]), x)) @ G[0, j[n]].T
        return Gs[n]
    O = np.empty((len(x), N, 3, 3))
    for b, f in FU.items(): O[:, IX[b]] = fuente(f) @ AT[b]
    O[:, IX['neck_01']] = orto(fuente('Neck1') + fuente('Neck'))
    lar = lambda S: np.linalg.norm(P[0, j[S + 'Leg']] - P[0, j[S + 'UpLeg']]) + np.linalg.norm(P[0, j[S + 'Foot']] - P[0, j[S + 'Leg']])
    esc = PIERNA / ((lar('Left') + lar('Right')) / 2)
    # se sigue el centro de caderas (no la pelvis) para igualar proporciones
    cad = muestrea(np.concatenate([P[1:2], lp(P[1:])]), x); cad = (cad[:, j['LeftUpLeg']] + cad[:, j['RightUpLeg']]) / 2 * esc
    rc = (POS['thigh_l'] + POS['thigh_r']) / 2 - POS['pelvis']; m = Mov(O, cad - O[:, 0] @ rc)
    if rumbo:
        d = m.p[-1] - m.p[0]; f = O[:, 0, :, 2].mean(0)
        if np.hypot(d[0], d[2]) > 1.2: f = d
        m.gira(-np.arctan2(f[0], f[2]))
    m.p -= [m.p[0, 0], 0, m.p[0, 2]]
    return m

# ---------- cinemática inversa ----------
UP = np.array([0, 1., 0]); lado = lambda l: 1 if l == '_l' else -1
def bis(l, brazo):
    a, b, c = [POS[k + l] for k in (('upperarm', 'lowerarm', 'hand') if brazo else ('thigh', 'calf', 'foot'))]
    d = u(c - a); p = (b - a) - d * np.dot(b - a, d) if brazo else np.array([0, 0, 1.]); return u(np.cross(p, d))
def vec(x, T): return np.broadcast_to(np.asarray(x, float), (T, 3))
def ik(m, l, brazo, obj, polo=None, peso=1.):
    """dos huesos; obj [t,3] mundo; polo = dirección hacia la que apunta codo/rodilla. Conserva el giro global de mano/pie."""
    a, b, c = [IX[k + l] for k in (('upperarm', 'lowerarm', 'hand') if brazo else ('thigh', 'calf', 'foot'))]
    P = m.fk(); A, B, Cc = P[:, a], P[:, b], P[:, c]; T = len(m); peso = np.broadcast_to(peso, (T,)).reshape(-1, 1)
    o1, o2 = OFF[b], OFF[c]; l1, l2 = np.linalg.norm(o1), np.linalg.norm(o2); obj = Cc * (1 - peso) + obj * peso
    d = obj - A; L = np.linalg.norm(d, axis=1, keepdims=True); d = d / L; mx = (l1 + l2) * .9997; k = mx * .994
    L = np.where(L > k, k + (mx - k) * (1 - np.exp(-(L - k) / (mx - k))), L); L = np.maximum(L, abs(l1 - l2) + .03)
    h0 = bis(l, brazo); act = u(np.cross(d, m.G[:, a] @ h0))      # codo actual según el eje de bisagra del hueso
    if polo is None: p = act
    else: p = vec(polo, T); p = u(p - d * (p * d).sum(1, keepdims=True)); p = u(act * (1 - peso) + p * peso)
    ca = np.clip((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1); B2 = A + d * ca * l1 + p * np.sqrt(1 - ca * ca) * l1; C2 = A + d * L; h = u(np.cross(p, d))
    resto = {}
    if brazo: resto[c] = m.G[:, c].copy()
    else:
        z = IX['ball' + l]; resto[c] = m.G[:, c].copy(); resto[z] = m.G[:, z].copy()
    m.G[:, a] = lleva(vec(o1, T), vec(h0, T), B2 - A, h); m.G[:, b] = lleva(vec(o2, T), vec(h0, T), C2 - B2, h)
    for k_, g in resto.items(): m.G[:, k_] = g
    return m
def reparte(m, l, frac=.55):
    """traslada parte de la pronación de la mano al antebrazo"""
    f, h = IX['lowerarm' + l], IX['hand' + l]; e = u(OFF[h]); R = np.swapaxes(m.G[:, f], 1, 2) @ m.G[:, h]; q = Rot.from_matrix(R).as_quat(); s = q[:, :3] @ e
    ang = 2 * np.arctan2(s, q[:, 3]); ang = (ang + np.pi) % (2 * np.pi) - np.pi; m.G[:, f] = m.G[:, f] @ Rot.from_rotvec(ang[:, None] * frac * e).as_matrix(); return m
def _mano0(l):
    dm = (POS['middle_01' + l] + POS['ring_01' + l]) / 2 - POS['hand' + l]; tr = POS['index_01' + l] - POS['pinky_01' + l]; return dm, np.cross(dm, tr) * lado(l)
def orienta(m, l, dedos, palma, peso=1.):
    T = len(m); d, n = _mano0(l); G = lleva(vec(d, T), vec(n, T), vec(dedos, T), vec(palma, T)); h = IX['hand' + l]; w = np.broadcast_to(peso, (T,)).reshape(-1, 1, 1)
    w = w[..., 0]; m.G[:, h] = m.G[:, h] @ Rot.from_rotvec(Rot.from_matrix(np.swapaxes(m.G[:, h], 1, 2) @ G).as_rotvec() * w).as_matrix(); return m
def clava(P0, G0, m, pesos=(1, 1)):
    """devuelve los pies a su sitio de mundo (P0,G0) tras mover la pelvis"""
    for l in ('_l', '_r'):
        f, b = IX['foot' + l], IX['ball' + l]; m.G[:, f] = G0[:, f]; m.G[:, b] = G0[:, b]; ik(m, l, False, P0[:, f])
    return m

# ---------- limpieza ----------
def calibra(m, alt=.05, vmax=.35):
    """planta plana en apoyo, suelo a 0"""
    for l in ('_l', '_r'):
        f, b = IX['foot' + l], IX['ball' + l]; P = m.fk()[:, b]; v = np.linalg.norm(np.gradient(P, axis=0), axis=1) * FPS
        q = np.where((v < max(vmax, np.percentile(v, 15))) & (P[:, 1] < np.percentile(P[:, 1], 5) + alt))[0]
        fy = m.G[:, f, 1, 2]                               # inclinación de la planta
        if len(q) > 4: q = q[np.abs(fy[q] - np.median(fy[q])) < .12]
        for i in (f, b):
            n = u(np.median(m.G[q, i, 1, :], axis=0)); m.G[:, i] = m.G[:, i] @ lleva(UP, [1, 0, 0], n, [1, 0, 0])
    y = m.suelo()[:, :, 1, 1]; m.p[:, 1] -= np.percentile(y.min(1), 12); return m
def yergue(m, q=85, ext=.9965):
    """quita la flexión de rodilla constante del marcaje: sube la pelvis (solo de pie) hasta casi extender la pierna de apoyo"""
    P = m.fk(); w = suave((m.p[:, 1] - .62) / .22); F = [P[:, IX['foot' + l]].copy() for l in ('_l', '_r')]; H = [P[:, IX['thigh' + l]] for l in ('_l', '_r')]
    e = lambda d: np.percentile(np.max([np.linalg.norm(h + d * w[:, None] * UP - f, axis=1) for h, f in zip(H, F)], 0), q) / PIERNA
    a, b = -.05, .09
    for _ in range(30): c = (a + b) / 2; a, b = (c, b) if e(c) < ext else (a, c)
    m.p[:, 1] += a * w
    for l, f in zip(('_l', '_r'), F): ik(m, l, False, f)
    return m
def corte(c, a, b, vel=1., suav=1.):
    """tramo [a,b] s con el calzado calibrado sobre la toma entera; mira a +Z"""
    m = yergue(calibra(cmu(c, suav=suav))); m = m.tramo(int(a * FPS), min(len(m), int(b * FPS) + 1)); m = estira(m, int(round((len(m) - 1) / vel)) + 1) if vel != 1 else m
    f = m.G[:, 0, :, 2].mean(0); return m.gira(-np.arctan2(f[0], f[2]))
def fija_pies(m, vmax=.55, alt=.045, borde=3, avance=None):
    """bloquea el metatarso mientras apoya; avance: velocidad [3] de la raíz si el clip está en el sitio"""
    T = len(m); P = m.fk().copy()
    if avance is not None: P = P + (np.arange(T)[:, None] * np.asarray(avance) / FPS)[:, None]
    for l in ('_l', '_r'):
        f, b = IX['foot' + l], IX['ball' + l]; B = P[:, b]; h = POS['ball' + l][1]
        v = np.linalg.norm(np.gradient(gaussian_filter1d(B, 1, axis=0), axis=0), axis=1) * FPS; c = (v < vmax) & (B[:, 1] < h + alt)
        t = B.copy(); w = np.zeros(T); i = 0
        while i < T:
            if not c[i]: i += 1; continue
            j = i
            while j < T and c[j]: j += 1
            if j - i >= 3:
                q = np.median(B[i:j], axis=0); q[1] = h; a, z = max(0, i - borde), min(T, j + borde)
                e = np.array([1 if i <= k < j else suave(1 - (i - k if k < i else k - j + 1) / (borde + 1)) for k in range(a, z)])
                g = e >= w[a:z]; t[a:z][g] = q; w[a:z][g] = e[g]
            i = j
        dst = B * (1 - w[:, None]) + t * w[:, None] - P[:, b]; obj = P[:, f] + dst
        if avance is not None: obj = obj - np.arange(T)[:, None] * np.asarray(avance) / FPS
        ik(m, l, False, obj)
        for _ in range(2):                                  # nada bajo el suelo
            k = 0 if l == '_l' else 1; s = m.suelo()[:, k, :, 1].min(1); q = m.fk()[:, f].copy(); q[:, 1] += np.maximum(0, .0 - s); ik(m, l, False, q)
    return m
def cierra(m, K=None):
    """último fotograma = primero: reparte la deriva (K: solo en los últimos K)"""
    T = len(m) - 1; L = m.local(); t = np.arange(T + 1) / T if K is None else suave((np.arange(T + 1) - (T - K)) / K)
    for i in range(N):
        d = Rot.from_matrix(L[-1, i].T @ L[0, i]).as_rotvec(); L[:, i] = L[:, i] @ Rot.from_rotvec(t[:, None] * d).as_matrix()
    m.p = m.p + t[:, None] * (m.p[0] - m.p[-1]); return m.pon(L)
def ciclo(c, t0=None, t1=None, dur=(.55, 1.4), suav=1., vel=1.):
    """un ciclo de marcha en el sitio; fase 0 = apoyo del talón izquierdo. -> Mov (n+1 fotogramas), zancada (m)"""
    m = yergue(calibra(cmu(c, t0, t1, vel, suav))); P = m.fk(); z = P[:, IX['foot_l'], 2] - m.p[:, 2]; T = len(m); Lc = m.local().reshape(T, -1); mejor = None
    for a in range(1, T - 1):
        for n in range(int(dur[0] * FPS), min(int(dur[1] * FPS), T - a - 1) + 1):
            e = ((Lc[a] - Lc[a + n]) ** 2).sum() + ((Lc[a + 1] - Lc[a + n + 1 if a + n + 1 < T else a + n]) ** 2).sum()
            if mejor is None or e < mejor[0]: mejor = (e, a, n)
    e, a, n = mejor; m = fija_pies(m); m = m.tramo(a, a + n + 1); d = m.p[-1] - m.p[0]; m.gira(-np.arctan2(d[0], d[2])); av = (m.p[-1] - m.p[0]) * [0, 0, 1]
    m.p -= np.arange(n + 1)[:, None] / n * (m.p[-1] - m.p[0]) * [1, 0, 1]; m.p[:, [0, 2]] -= m.p[:, [0, 2]].mean(0) - [0, POS['pelvis'][2]]
    cierra(m); k = int(np.argmax(m.fk()[:n, IX['foot_l'], 2] - m.p[:n, 2])); o = (np.arange(n + 1) + k) % n; m = Mov(m.G[o], m.p[o])
    fija_pies(m, avance=av / n * FPS); cierra(m, 3); return m, av[2], e
def bucle(m, K=20):
    """bucle de un clip quieto por fundido con su comienzo"""
    X = m.fk()[:, :, :].reshape(len(m), -1); n = len(m); V = np.gradient(X, axis=0) * 4      # mejor par de cortes
    a, b = min(((((X[i] - X[j - K]) ** 2).sum() + ((V[i] - V[j - K]) ** 2).sum(), (i, j)) for i in range(0, int(n * .08) + 1, 2) for j in range(max(int(n * .88), i + 2 * K), n + 1, 2)), key=lambda t: t[0])[1]
    m = m.tramo(a, b); T = len(m) - K; L = m.local(); w = suave(np.arange(K) / K)[:, None, None, None]; R = L[:T].copy(); R[:K] = orto(L[T:] * (1 - w) + L[:K] * w); p = m.p[:T].copy()
    p[:K] = m.p[T:] * (1 - w[..., 0, 0]) + m.p[:K] * w[..., 0, 0]; o = Mov(np.concatenate([R, R[:1]]), np.concatenate([p, p[:1]])); return o.pon(np.concatenate([R, R[:1]]))
def centra(m, i=0): m.p -= [m.p[i, 0], 0, m.p[i, 2] - POS['pelvis'][2]]; return m

# ---------- construcción por poses clave ----------
from scipy.interpolate import PchipInterpolator, CubicSpline
def K(T, *claves, per=False):
    """pista: K(T,(t_seg,valor),...) -> [T] o [T,d]; per: bucle periódico"""
    t = np.array([c[0] for c in claves], float); v = np.array([c[1] for c in claves], float); x = np.arange(T) / FPS
    if len(t) == 1: return np.broadcast_to(v[0], (T,) + v.shape[1:]).copy()
    if per: return CubicSpline(t, v, axis=0, bc_type='periodic')(x)
    return PchipInterpolator(t, v, axis=0)(np.clip(x, t[0], t[-1]))
def quieto_de(m, i, T, resp=1.):
    """pose fija del fotograma i con respiración y balanceo sintéticos, en bucle"""
    o = Mov(np.repeat(m.G[i:i + 1], T, 0), np.repeat(m.p[i:i + 1], T, 0)); f = 2 * np.pi * np.arange(T) / (T - 1); return o
def dobla(m, columna=None, cabeza=None, pelvis=None, clav_l=None, clav_r=None):
    """giros añadidos en ejes del cuerpo (pitch+, guiñada, alabeo en grados; [T,3]); la columna se reparte"""
    L = m.local(); E3 = lambda a: Rot.from_euler('YXZ', np.asarray(a)[:, [1, 0, 2]], degrees=True).as_matrix(); T = len(m); v = lambda a: np.broadcast_to(np.asarray(a, float), (T, 3))
    if pelvis is not None: L[:, 0] = L[:, 0] @ E3(v(pelvis))
    if columna is not None:
        for b, k in (('spine_01', .4), ('spine_02', .32), ('spine_03', .28)): L[:, IX[b]] = L[:, IX[b]] @ E3(v(columna) * k)
    if cabeza is not None:
        for b, k in (('neck_01', .45), ('head', .55)): L[:, IX[b]] = L[:, IX[b]] @ E3(v(cabeza) * k)
    for l, a in (('_l', clav_l), ('_r', clav_r)):
        if a is not None: L[:, IX['clavicle' + l]] = L[:, IX['clavicle' + l]] @ E3(v(a))
    return m.pon(L)
def brazo(m, l, obj, codo, dedos=None, palma=None, ref='mundo', peso=1., sube=True, frac=.55):
    """mano por IK. ref 'pecho': objetivo y direcciones relativos a la columna alta (origen a la altura de los hombros)"""
    T = len(m); obj = vec(obj, T); P = m.fk(); s3 = IX['spine_03']
    if ref == 'pecho':
        g = m.G[:, s3]; o = P[:, s3] + np.einsum('tij,j->ti', g, [0, 1.40 - POS['spine_03'][1], 0]); w = lambda x: np.einsum('tij,tj->ti', g, vec(x, T))
        obj = o + w(obj); codo = w(codo); dedos = None if dedos is None else w(dedos); palma = None if palma is None else w(palma)
    if sube:                                                # la clavícula acompaña al brazo que se eleva o se adelanta
        A = P[:, IX['upperarm' + l]]; e = obj - A; g = np.swapaxes(m.G[:, s3], 1, 2); e = np.einsum('tij,tj->ti', g, e); q = np.clip(e[:, 1] / .45, -.2, 1) * peso; ad = np.clip(e[:, 2] / .5, -.6, 1) * peso
        dobla(m, **{'clav' + l: np.stack([0 * q, -lado(l) * ad * 9, lado(l) * (np.maximum(q, 0) * 17 + np.minimum(q, 0) * 10)], 1)})
    ik(m, l, True, obj, codo, peso)
    if dedos is not None: orienta(m, l, dedos, palma, peso); reparte(m, l, frac)
    return m
def dirs(m, l, i=0):
    d, n = _mano0(l); g = m.G[i, IX['hand' + l]]; return u(g @ d), u(g @ n)
def pies_a(m, l, pos, guin=0, cab=0, polo=None):
    """pie: pos = tobillo mundo [T,3]; guin: rumbo; cab: cabeceo (+ punta abajo)"""
    T = len(m); a = np.stack([np.broadcast_to(guin, (T,)), np.broadcast_to(cab, (T,)), np.zeros(T)], 1); G = Rot.from_euler('YXZ', a, degrees=True).as_matrix()
    m.G[:, IX['foot' + l]] = G; b = a.copy(); b[:, 1] = np.interp(a[:, 1], [-90, 0, 60, 100, 140, 180], [-90, 0, 0, 18, 125, 175]) * (a[:, 1] > 0) + a[:, 1] * (a[:, 1] <= 0); m.G[:, IX['ball' + l]] = Rot.from_euler('YXZ', b, degrees=True).as_matrix()   # los dedos se quedan en el suelo de puntillas
    p = np.stack([np.sin(np.radians(a[:, 0])), 0 * a[:, 0], np.cos(np.radians(a[:, 0]))], 1) if polo is None else polo; return ik(m, l, False, vec(pos, T), p)
def capa(m, otro, huesos, w=1.):
    """sustituye los giros locales de unos huesos por los de otro clip (o su media)"""
    L, O = m.local(), otro.local(); w = np.broadcast_to(w, (len(m),)).reshape(-1, 1, 1)
    for b in huesos: L[:, IX[b]] = orto(L[:, IX[b]] * (1 - w) + O[:len(m), IX[b]] * w)
    return m.pon(L)
TRO = ['spine_01', 'spine_02', 'spine_03', 'neck_01', 'head']; BR = lambda l: [b + l for b in ('clavicle', 'upperarm', 'lowerarm', 'hand')]
def estira(m, T):
    x = np.linspace(0, len(m) - 1, T); return Mov(orto(muestrea(m.G, x)), muestrea(m.p, x))
def une(*ms):
    G = [ms[0].G]; p = [ms[0].p]
    for m in ms[1:]: G.append(m.G[1:]); p.append(m.p[1:])
    return Mov(np.concatenate(G), np.concatenate(p))
def seno(T, n, fase=0): return np.sin(2 * np.pi * (n * np.arange(T) / (T - 1) + fase))

CL = {}; MANTIENE = {'caer_de_bruces', 'arrodillarse', 'sentarse', 'honda_preparar', 'levantar_espada'}
def pon(nombre, m, bucle_=False, zanc=0, ev=None, dedos=None, fuente='', suelo=True):
    if suelo:
        y = m.suelo()[..., 1].min(); 
        if y < -.004: print(f'  aviso {nombre}: suelo {y:.3f}')
    CL[nombre] = dict(m=m, bucle=bucle_, zanc=zanc, ev=ev or {}, dedos=dedos or {}, fuente=fuente)

def cuerpo(q, T, i=0, p=None, r=None, columna=None, cabeza=None):
    """cuerpo de un clip real (desde el fotograma i, sin su traslado de pelvis) con pelvis p [T,3] y giro r (cabeceo, guiñada, alabeo) propios"""
    m = estira(q.tramo(i, min(len(q), i + T)), T); L = m.local(); 
    if r is not None: L[:, 0] = Rot.from_euler('YXZ', r[:, [1, 0, 2]], degrees=True).as_matrix()
    m.pon(L)
    if p is not None: m.p = np.array(p, float)
    return dobla(m, columna=columna, cabeza=cabeza)
def mirada(m, guin=0., cab=0., peso=1., alab=0.):
    """cabeza con rumbo de mundo; el cuello queda a medio camino"""
    T = len(m); a = np.stack([np.broadcast_to(x, (T,)) for x in (guin, cab, alab)], 1); w = np.broadcast_to(peso, (T,)).reshape(-1, 1, 1); G = Rot.from_euler('YXZ', a, degrees=True).as_matrix()
    h, n, s3 = IX['head'], IX['neck_01'], IX['spine_03']; m.G[:, h] = orto(m.G[:, h] * (1 - w) + G * w); m.G[:, n] = orto(m.G[:, n] * (1 - w) + (m.G[:, h] + m.G[:, s3]) / 2 * w); return m
AL = POS['foot_l'][1]; PY = POS['pelvis'][1]

def honda(q):
    """honda bíblica a derechas: carga, volteo sobre la cabeza con la muñeca por delante de la bolsa, y suelta con paso"""
    C0 = np.array([-.33, 1.70, -.13]); rx, rz = .10, .12
    circ = lambda f, k=1.: np.stack([C0[0] - rx * k * np.cos(f), C0[1] + .035 * np.sin(f - .5), C0[2] + rz * k * np.sin(f)], 1)
    ded = lambda f: np.stack([-.45 * np.cos(f - .9) - .1, 0 * f + .8, .45 * np.sin(f - .9) + .15], 1); PAL = np.array([.55, -.1, .85]); COD = [-.85, -.55, -.25]
    LF, RF = np.array([.10, AL, .30]), np.array([-.20, AL, -.30]); yl, yr = 8., -58.; PEL = np.array([-.03, PY - .055, -.06]); IZQ = np.array([.19, 1.30, .42])
    def monta(T, p, yaw, col, pl, pr, gl, gr, cl, cr, md, mi, dd, dp, wi=1., wd=1., mir=1., mc=0., ci=(.6, -.8, -.1)):
        m = cuerpo(q, T, 0, p, np.stack([0 * yaw + 3, yaw, 0 * yaw], 1), columna=col); mirada(m, 0, mc, mir)
        pies_a(m, '_l', pl, gl, cl); pies_a(m, '_r', pr, gr, cr)
        brazo(m, '_r', md, COD, dd, dp, peso=wd); brazo(m, '_l', mi, ci, u(np.asarray(mi) - m.fk()[:, IX['lowerarm_l']]) + [0, .15, 0], [-.35, -.9, 0], peso=wi); return m
    # carga: pies en guardia, mete la piedra en la bolsa, alza la mano
    T = 52; P0 = q.fk()[0]; l0, r0 = P0[IX['foot_l']], P0[IX['foot_r']]; g0 = [np.degrees(np.arctan2(q.G[0, IX['foot' + l], 0, 2], q.G[0, IX['foot' + l], 2, 2])) for l in ('_l', '_r')]
    p = K(T, (0, q.p[0]), (.35, [.02, PY - .035, -.02]), (.75, [-.04, PY - .05, -.09]), (1.15, PEL), (1.7, PEL)); yaw = K(T, (0, 0), (.55, -30), (1., -42), (1.7, -42))
    col = K(T, (0, [0, 0, 0]), (.55, [10, 0, 0]), (.95, [8, 0, 0]), (1.4, [-4, -14, 0]), (1.7, [-3, -12, 0]))
    pr = K(T, (0, r0), (.08, r0), (.3, (r0 + RF) / 2 + [0, .07, 0]), (.5, RF), (1.7, RF)); pl = K(T, (0, l0), (.55, l0), (.75, (l0 + LF) / 2 + [0, .06, 0]), (.95, LF), (1.7, LF))
    f1 = circ(np.array([0.]))[0]; f0 = circ(np.array([-1.4]), 1.)[0]
    md = K(T, (0, P0[IX['hand_r']]), (.4, [-.10, 1.12, .27]), (.6, [-.045, 1.17, .30]), (.8, [-.05, 1.15, .30]), (.95, [-.07, 1.16, .29]), (1.25, [-.36, 1.45, .10]), (1.5, f0 + [-.02, -.02, -.03]), (1.7, f1))
    mi = K(T, (0, P0[IX['hand_l']]), (.35, [.12, 1.08, .28]), (.6, [.055, 1.12, .33]), (.8, [.05, 1.10, .32]), (.98, [.06, 1.12, .33]), (1.35, [.13, 1.34, .42]), (1.7, IZQ))
    dd = K(T, (0, [0, -.6, .8]), (.5, [.75, .1, .65]), (.95, [.75, .1, .65]), (1.3, [-.2, .7, .3]), (1.7, ded(np.array([0.]))[0])); dp = K(T, (0, [1, 0, 0]), (.5, [.3, .3, -.9]), (.95, [.3, .3, -.9]), (1.15, [.9, -.2, .1]), (1.7, PAL))
    w0 = K(T, (0, 0), (.25, 1), (1.7, 1)); a = monta(T, p, yaw, col, pl, pr, K(T, (0, g0[0]), (.55, g0[0]), (.95, yl), (1.7, yl)), K(T, (0, g0[1]), (.1, g0[1]), (.5, yr), (1.7, yr)), 0, 0, md, mi, dd, dp, w0, w0, w0, K(T, (0, 0), (.35, 22), (.9, 24), (1.2, 2), (1.7, 0)))
    # volteo: una vuelta = 0,6 s
    T = 19; f = 2 * np.pi * np.arange(T) / (T - 1); c, s = np.cos, np.sin
    p = PEL + np.stack([.014 * c(f + .6), .008 * s(2 * f), .018 * s(f + .6)], 1); p -= p[0] - PEL; dy = lambda x: x - x[0]
    b = monta(T, p, -42 + dy(3.5 * s(f - .3)), np.stack([-3 + dy(2.5 * s(f + .4)), -12 + dy(4 * s(f - .7)), dy(2.5 * c(f))], 1), LF, RF, yl, yr, 0, 0, circ(f), IZQ + dy(np.stack([.012 * s(f + 2), .012 * c(f), .01 * s(f)], 1)), ded(f), PAL); cierra(b)
    # suelta: última vuelta amplia, paso izquierdo, cadera -> tronco -> brazo, acompañamiento
    T = 49; g = K(T, (0, 0), (.12, 1.35), (.24, 2.9), (.36, 4.45), (T / FPS, 4.45)); an = circ(g, 1.) + np.clip(g / 4.45, 0, 1)[:, None] ** 2 * [-.06, -.06, -.16]
    tr = K(T, (.36, [0, 0, 0]), (.36 + 1e-3, [0, 0, 0]), (T / FPS, [0, 0, 0])); obj = K(T, (.33, an[10]), (.40, [-.46, 1.60, -.16]), (.47, [-.42, 1.80, .20]), (.533, [-.24, 1.86, .52]), (.62, [.02, 1.52, .78]), (.76, [.22, 1.06, .72]), (.95, [.27, .93, .60]), (1.25, [.12, .95, .66]), (1.6, [-.14, .96, .66]))
    w = suave((np.arange(T) / FPS - .30) / .08)[:, None]; md = an * (1 - w) + obj * w; L2 = LF + [.02, 0, .34]; R2 = np.array([-.17, AL, .22])
    p = K(T, (0, PEL), (.2, PEL + [0, -.02, -.02]), (.4, PEL + [.02, -.055, .15]), (.55, PEL + [.05, -.05, .30]), (.9, PEL + [.05, -.045, .44]), (1.6, [0, PY - .03, .40]))
    yaw = K(T, (0, -42), (.25, -46), (.42, -18), (.55, 14), (.75, 26), (1.05, 20), (1.6, 4)); col = K(T, (0, [-3, -12, 0]), (.3, [-9, -24, 0]), (.44, [-8, -14, 2]), (.55, [6, 6, 4]), (.75, [20, 20, 4]), (1., [17, 16, 2]), (1.6, [5, 2, 0]))
    pl = K(T, (0, LF), (.08, LF), (.24, (LF + L2) / 2 + [0, .09, 0]), (.39, L2), (1.6, L2)); RT = RF + [.05, .035, .07]
    pr = K(T, (0, RF), (.36, RF), (.52, RT), (.66, RT + [.02, .05, .10]), (.85, (RT + R2) / 2 + [0, .10, .08]), (1.08, R2), (1.6, R2))
    mi = K(T, (0, IZQ), (.2, IZQ + [0, .03, .06]), (.42, [.30, 1.22, .38]), (.56, [.36, 1.06, .16]), (.9, [.40, .98, .26]), (1.6, [.30, .98, .52]))
    dd = ded(g) * (1 - w) + w * K(T, (.36, [-.4, .75, -.45]), (.46, [-.2, .9, -.25]), (.533, [.05, .8, .55]), (.62, [.15, -.1, 1]), (.76, [.25, -.75, .6]), (1.6, [.1, -.7, .7])); dp = K(T, (0, PAL), (.36, [.5, .1, .85]), (.533, [.3, -.5, .8]), (.65, [.6, -.75, -.1]), (.9, [.8, 0, -.6]), (1.6, [.95, 0, -.3]))
    e = monta(T, p, yaw, col, pl, pr, yl, K(T, (0, yr), (.36, yr), (.55, -28), (1.05, -12), (1.6, -12)), K(T, (0, 0), (.1, 0), (.25, -12), (.36, -14), (.43, 0), (1.6, 0)), K(T, (0, 0), (.36, 0), (.52, 42), (.68, 62), (.9, 15), (1.08, 0), (1.6, 0)), md, mi, dd, dp, mc=K(T, (0, 0), (.6, 4), (1.6, 0)), ci=(.7, -.7, -.35))
    for x in (a, b, e): sube(x)
    D = {'r': ['puno', .9], 'l': ['relajado', .5]}; pon('honda_preparar', a, dedos={'r': ['pinza', .9], 'l': ['pinza', .6]}, ev={'carga': .7, 'alza': 1.}, fuente='claves sobre 113_21')
    pon('honda_giro', b, True, dedos=D, fuente='claves sobre 113_21'); pon('honda_suelta', e, dedos=D, ev={'suelta': .533}, fuente='claves sobre 113_21')
    pon('lanzar_honda', une(a, b, b, e), dedos=D, ev={'carga': .7, 'alza': 1., 'suelta': round((51 + 36) / 30 + .533, 3)}, fuente='claves sobre 113_21')
def sube(m):
    """ningún punto de apoyo bajo el suelo"""
    for k, l in enumerate(('_l', '_r')):
        for _ in range(2):
            s = m.suelo()[:, k, :, 1].min(1); q = m.fk()[:, IX['foot' + l]].copy(); q[:, 1] += np.maximum(0, -s); ik(m, l, False, q)
    return m

def caida(qp):
    """golpe en la frente, vacila, ceden las rodillas y cae de bruces sin protegerse"""
    T = 90; P0 = qp.fk()[0]; l0, r0 = P0[IX['foot_l']], P0[IX['foot_r']]; g0 = [np.degrees(np.arctan2(qp.G[0, IX['foot' + l], 0, 2], qp.G[0, IX['foot' + l], 2, 2])) for l in ('_l', '_r')]; z0 = (l0[2] + r0[2]) / 2
    th = K(T, (1.3, 0), (1.45, 12), (1.6, 38), (1.75, 78), (1.8, 86), (3, 86)); kz = z0 + .50; t = np.radians(th); bajo = np.stack([0 * t + .02, .065 + .425 * np.cos(t) + .035 * np.sin(t), kz + .425 * np.sin(t)], 1)
    p = K(T, (0, qp.p[0]), (.1, qp.p[0] + [0, -.01, -.03]), (.4, [-.03, PY - .07, z0 - .13]), (.75, [.01, PY - .08, z0 + .0]), (1.05, [.03, PY - .24, z0 + .22]), (1.3, bajo[39]), (3, bajo[39])); w = (np.arange(T) >= 39)[:, None]; p = np.where(w, bajo, p)
    r = K(T, (0, [0, 0, 0]), (.12, [-7, 3, 0]), (.4, [-5, 6, 2]), (.75, [9, 3, -2]), (1.1, [8, 0, -3]), (1.3, [10, 0, -3]), (1.5, [30, 2, -4]), (1.68, [68, 4, -3]), (1.8, [91, 4, 0]), (1.9, [87, 4, 0]), (2.05, [89, 4, 0]), (3, [89, 4, 0]))
    col = K(T, (0, [0, 0, 0]), (.1, [-15, 5, 0]), (.4, [-6, 8, 3]), (.75, [20, 2, -4]), (1.1, [26, -2, -5]), (1.32, [34, -3, -5]), (1.55, [18, 0, -2]), (1.75, [-4, 3, 0]), (1.85, [-9, 3, 0]), (2.0, [-4, 3, 0]), (3, [-4, 3, 0]))
    cab = K(T, (0, [0, 0, 0]), (.07, [-40, 8, 5]), (.2, [-34, 10, 6]), (.5, [6, 6, 4]), (.8, [34, -4, -4]), (1.2, [26, -8, -6]), (1.36, [40, -8, -4]), (1.6, [4, 10, 0]), (1.76, [-26, 24, 0]), (1.86, [-8, 34, 0]), (2.0, [-16, 38, 0]), (3, [-16, 38, 0]))
    m = cuerpo(qp, T, 0, p, r, col, cab)
    r1 = r0 + [-.03, 0, -.20]; f = lambda s, x: np.array([s * x, .155, z0 + .09])
    pr = K(T, (0, r0), (.28, r0), (.42, (r0 + r1) / 2 + [0, .06, 0]), (.56, r1), (.8, r1), (1.05, [r1[0], .12, z0 - .02]), (1.3, f(-1, .17)), (1.6, f(-1, .17)), (1.85, [-.18, .085, z0 + .08]), (3, [-.18, .085, z0 + .08]))
    pl = K(T, (0, l0), (.8, l0), (1.05, [l0[0], .115, l0[2] + .03]), (1.3, f(1, .18)), (1.6, f(1, .18)), (1.85, [.19, .085, z0 + .07]), (3, [.19, .085, z0 + .07]))
    cl = K(T, (0, 0), (.8, 0), (1.05, 38), (1.3, 88), (1.6, 100), (1.85, 142), (3, 142)); cr = K(T, (0, 0), (.6, 0), (.8, 12), (1.05, 50), (1.3, 88), (1.6, 100), (1.85, 146), (3, 146))
    pies_a(m, '_l', pl, K(T, (0, g0[0]), (1.3, 6), (3, 14)), cl, polo=[.1, 0, 1]); pies_a(m, '_r', pr, K(T, (0, g0[1]), (1.3, -6), (3, -12)), cr, polo=[-.1, 0, 1])
    sube(m)
    zc = kz + .425; h0 = P0[IX['hand_r']]; h1 = P0[IX['hand_l']]
    md = K(T, (0, h0), (.12, [-.46, 1.05, .16 + z0]), (.36, [-.30, 1.16, .26 + z0]), (.75, [-.36, .82, .28 + z0]), (1.1, [-.33, .60, .66 + z0]), (1.32, [-.36, .36, kz + .10]), (1.55, [-.42, .30, kz + .42]), (1.74, [-.52, .10, zc + .16]), (1.84, [-.53, .055, zc + .22]), (3, [-.53, .05, zc + .23]))
    mi = K(T, (0, h1), (.12, [.50, 1.0, .10 + z0]), (.4, [.47, .92, .02 + z0]), (.75, [.37, .78, .16 + z0]), (1.1, [.35, .55, .5 + z0]), (1.32, [.36, .33, kz + .12]), (1.58, [.40, .26, kz + .34]), (1.78, [.38, .06, zc + .02]), (3, [.38, .05, zc + .02]))
    we = K(T, (0, 0), (.1, 1), (3, 1)); wm = K(T, (0, 0), (.3, .6), (1.3, 1), (3, 1))
    cd = K(T, (0, [-.6, -.3, -.8]), (1.2, [-.8, .1, -.6]), (1.7, [-.9, .35, .3]), (3, [-.9, .3, .3])); ci = K(T, (0, [.6, -.3, -.8]), (1.2, [.8, .2, -.6]), (1.7, [.8, .6, .3]), (3, [.8, .6, .3]))
    brazo(m, '_r', md, cd, K(T, (0, [0, -.9, .3]), (1.3, [0, -.8, .5]), (1.55, [-.1, -.5, -.6]), (1.74, [-.35, -.05, -.9]), (3, [-.35, 0, -.9])), K(T, (0, [1, 0, 0]), (1.3, [.6, -.2, -.8]), (1.74, [0, 1, 0]), (3, [0, 1, 0])), peso=we)
    brazo(m, '_l', mi, ci, K(T, (0, [0, -.9, .2]), (1.3, [0, -.9, .2]), (1.76, [.1, 0, -1]), (3, [.1, 0, -1])), K(T, (0, [-1, 0, 0]), (1.3, [-.6, 0, -.8]), (1.76, [-.2, 1, 0]), (3, [-.2, 1, 0])), peso=we)
    pon('caer_de_bruces', m, ev={'golpe': .05, 'rodillas': 1.3, 'impacto': 1.78}, dedos={'r': ['relajado', .5], 'l': ['relajado', .4]}, fuente='claves sobre 137_41')

def espada(q):
    T = 84; m = q.tramo(0, T); P0, G0 = m.fk(), m.G.copy(); m.p += K(T, (0, [0, 0, 0]), (.55, [0, -.13, .02]), (1.05, [0, .0, .02]), (1.2, [0, -.01, .02]), (2.8, [0, -.012, .02]))
    dobla(m, pelvis=K(T, (0, [0, 0, 0]), (.55, [14, 8, 0]), (1.1, [-2, -4, 0]), (2.8, [-2, -4, 0]))); clava(P0, G0, m)
    dobla(m, columna=K(T, (0, [0, 0, 0]), (.55, [24, 14, 0]), (1.0, [-9, -6, 5]), (1.25, [-11, -8, 6]), (2.8, [-10, -7, 6]))); mirada(m, K(T, (0, 0), (.55, 10), (1.1, -5), (2.8, -3)), K(T, (0, 0), (.55, 28), (1.15, -22), (2.8, -18)), .9)
    o = np.stack([.012 * seno(T, 2), .008 * seno(T, 3, .2), .012 * seno(T, 2, .3)], 1) * K(T, (0, 0), (1.2, 0), (1.8, 1), (2.8, 1))[:, None]; h, g = P0[0, IX['hand_r']], P0[0, IX['hand_l']]
    md = K(T, (0, h), (.3, [-.18, .85, .30]), (.55, [-.04, .74, .40]), (.75, [-.06, 1.10, .46]), (.95, [-.13, 1.65, .32]), (1.15, [-.21, 1.93, .08]), (1.3, [-.21, 1.91, .06]), (2.8, [-.21, 1.90, .07])) + o
    mi = K(T, (0, g), (.3, [.16, .80, .30]), (.55, [.03, .66, .40]), (.75, [.02, 1.0, .46]), (.92, [.05, 1.30, .38]), (1.25, [.40, 1.08, .16]), (1.45, [.42, 1.02, .10]), (2.8, [.42, 1.02, .10]))
    w = K(T, (0, 0), (.22, 1), (2.8, 1)); brazo(m, '_r', md, K(T, (0, [-.7, -.5, -.4]), (1.1, [-.8, .1, .3]), (2.8, [-.8, .1, .3])), K(T, (0, [0, -.7, .7]), (.55, [.35, -.5, .8]), (.8, [.1, .2, 1]), (1.15, [.05, .45, .9]), (2.8, [.05, .45, .9])), K(T, (0, [1, 0, 0]), (.55, [.8, -.2, -.5]), (1.15, [1, 0, 0]), (2.8, [1, 0, 0])), peso=w)
    brazo(m, '_l', mi, [.8, -.4, -.5], K(T, (0, [0, -.7, .7]), (.55, [-.35, -.5, .8]), (.95, [0, 0, 1]), (1.4, [.1, -.7, .7]), (2.8, [.1, -.7, .7])), K(T, (0, [-1, 0, 0]), (2.8, [-1, 0, 0])), peso=w)
    pon('levantar_espada', m, ev={'alza': 1.1}, dedos={'r': ['asta', 1], 'l': ['puno', .8]}, fuente='claves sobre 113_21')

def vitoreo(q):
    T = 73; m = quieto_de(q, 0, T); m.p += np.stack([.02 * seno(T, 1), -.035 + .035 * seno(T, 4, -.1), 0 * seno(T, 1)], 1); P0, G0 = quieto_de(q, 0, T).fk(), m.G.copy()
    dobla(m, pelvis=np.stack([2 + 0 * seno(T, 1), 5 * seno(T, 1), 2 * seno(T, 1, .1)], 1))
    for k, l in enumerate(('_l', '_r')):                    # talones que despegan con cada grito
        h = np.maximum(0, seno(T, 4, -.1)) * 14 * (.75 + .25 * seno(T, 1, k * .5)); f, b = IX['foot' + l], IX['ball' + l]; G0[:, f] = G0[:, f] @ Rot.from_euler('X', h[:, None], degrees=True).as_matrix(); P0[:, f] = P0[:, b] - np.einsum('tij,j->ti', G0[:, f], OFF[b])
    clava(P0, G0, m); dobla(m, columna=np.stack([-7 + 4 * seno(T, 4, .1), 9 * seno(T, 1, -.05), 4 * seno(T, 1)], 1)); mirada(m, 7 * seno(T, 1, .1), -13 + 4 * seno(T, 4, .2), .85)
    y = seno(T, 4, -.18); a = seno(T, 1, -.05); D = lambda s: np.stack([0 * y + s * .1, .55 + .15 * y, .75 - .2 * y], 1)
    brazo(m, '_r', np.stack([-.27 + .02 * a, 1.74 + .13 * y, .12 - .05 * y], 1), [-1, -.25, .25], D(1), [1, 0, .1]); brazo(m, '_l', np.stack([.38 + .02 * a, 1.62 + .10 * np.roll(y[:-1], 3)[np.arange(T) % (T - 1)], .17 + 0 * y], 1), [1, -.35, .2], D(-1), [-1, 0, .1])
    cierra(m); sube(m); pon('vitorear', m, True, dedos={'r': ['puno', 1], 'l': ['puno', 1]}, fuente='claves sobre 113_21')

def puerta(q):
    """aparta la cortina de la tienda con la derecha y se inclina para pasar"""
    T = 66; m = q.tramo(0, T); P0, G0 = m.fk(), m.G.copy(); m.p += K(T, (0, [0, 0, 0]), (.55, [.02, -.02, .06]), (1.2, [.0, -.05, .07]), (1.6, [0, -.05, .07]), (2.2, [0, 0, 0]))
    dobla(m, pelvis=K(T, (0, [0, 0, 0]), (.5, [3, 10, 0]), (1.15, [6, -10, 0]), (1.6, [6, -10, 0]), (2.2, [0, 0, 0]))); clava(P0, G0, m); dobla(m, columna=K(T, (0, [0, 0, 0]), (.5, [4, 14, 0]), (1.15, [14, -14, -5]), (1.6, [14, -14, -5]), (2.2, [0, 0, 0]))); mirada(m, 0, K(T, (0, 0), (1.1, 10), (1.6, 10), (2.2, 0)), .8)
    a0, n0 = dirs(q, '_r'); h = P0[0, IX['hand_r']]; md = K(T, (0, h), (.3, [-.20, 1.15, .34]), (.52, [.08, 1.36, .56]), (.66, [.05, 1.37, .56]), (1.15, [-.52, 1.42, .44]), (1.6, [-.55, 1.42, .40]), (2.2, h)); w = K(T, (0, 0), (.25, 1), (1.7, 1), (2.2, 0))
    brazo(m, '_r', md, [-.6, -.8, 0], K(T, (0, a0), (.52, [.2, .55, .8]), (1.15, [-.3, .7, .65]), (1.6, [-.3, .7, .65]), (2.2, a0)), K(T, (0, n0), (.3, [.8, -.35, .4]), (.52, [.35, -.45, .85]), (1.15, [-.35, -.5, .8]), (1.6, [-.35, -.5, .8]), (1.9, [.75, -.35, .5]), (2.2, n0)), peso=w)
    pon('abrir_puerta', m, ev={'agarra': .6, 'abierta': 1.15}, dedos={'r': ['relajado', .5]}, fuente='claves sobre 113_21')

def rodillas(m, l):
    P = m.fk(); return P[:, IX['calf' + l]], P[:, IX['thigh' + l]]
def en_muslos(m, w, k=.72):
    for l in ('_l', '_r'):
        R, H = rodillas(m, l); d = u(R - H); n = u(np.cross(d, [1., 0, 0]) * -1); n = n * np.sign(n[:, 2:] + n[:, 1:2]); obj = H + (R - H) * k + n * .095 - d * .10 + [lado(l) * .025, 0, 0]
        brazo(m, l, obj, [lado(l) * .5, -.2, -.85], d + [-lado(l) * .2, 0, 0] - n * .1, -n, peso=w, sube=False)
    return m
def sienta():
    s = corte('143_18', .55, 3.4, vel=.5); centra(s); fija_pies(s); n = 78; a = s.tramo(0, n + 1); T = len(a)      # (archivo a 60 Hz)
    b = quieto_de(s, 92, 181); 
    r = s.tramo(108, 160); en_muslos(a, K(T, (0, 0), (1.5, 0), (2.3, 1), (3, 1))); en_muslos(r, K(len(r), (0, 1), (.15, 1), (.7, 0), (2, 0)))
    pon('sentarse', a, fuente='143_18'); pon('levantarse', r, fuente='143_18')
    f = seno(181, 2); dobla(b, columna=np.stack([3 + 1. * f, 2.5 * seno(181, 1), 1. * seno(181, 1, .3)], 1), cabeza=np.stack([-2 + 2 * seno(181, 1, .4), 6 * seno(181, 1, .1), 0 * f], 1)); en_muslos(b, 1.); cierra(b); pon('sentado', b, True, fuente='143_18')
    c = bucle(centra(fija_pies(corte('22_03', .1, 5.5))), 24); L = c.local(); L[:, IX['ball_l']] = L[:, IX['ball_r']] = np.eye(3); c.pon(L); pon('sentado_cansado', c, True, fuente='22_03')
    pon('sentado_', quieto_de(s, 92, 181), True)

def arpa():
    """lira apoyada en el muslo y hombro izquierdos; la izquierda puntea, la derecha rasguea con púa"""
    m = CL.pop('sentado_')['m']; T = len(m); f = np.arange(T) / (T - 1) * 2 * np.pi
    dobla(m, columna=np.stack([5 + 1.5 * np.sin(2 * f), 5 + 3 * np.sin(f), -3 + 2 * np.sin(f + 1)], 1)); dobla(m, cabeza=np.stack([13 + 4 * np.sin(2 * f + .5), 13 + 6 * np.sin(f + .6), -5 + 3 * np.sin(f)], 1))
    g = 8 * f; pul = np.sin(g) + .35 * np.sin(2 * g); fr = .6 + .4 * np.sin(f + .3)
    md = np.stack([.03 + .035 * np.cos(g) * fr, -.18 + .06 * pul * fr + .03 * np.sin(2 * f), .36 + .02 * np.sin(g + 1)], 1); mi = np.stack([.23 + .012 * np.sin(6 * f), -.08 + .035 * np.sin(3 * f), .33 + .02 * np.sin(5 * f)], 1)
    dr = np.stack([.45 + .1 * np.cos(g), .05 + .25 * np.sin(g + .8) * fr, 0 * f + .9], 1); di = np.stack([-.25 + 0 * f, .55 + .15 * np.sin(6 * f), 0 * f + .8], 1)
    brazo(m, '_r', md, [-.8, -.6, -.2], dr, [.75, -.25, -.55], ref='pecho'); brazo(m, '_l', mi, [.7, -.75, -.1], di, [-.95, 0, -.25], ref='pecho'); cierra(m); pon('tocar_arpa', m, True, dedos={'r': ['pinza', .8], 'l': ['relajado', .55]}, ev={'pulso': .75}, fuente='claves sobre 143_18')

def orar():
    """de rodillas, manos alzadas con las palmas abiertas"""
    T = 181; f = np.arange(T) / (T - 1) * 2 * np.pi; q = CL['quieto']['m']; y = .485
    m = cuerpo(quieto_de(q, 0, T), T, 0, np.stack([.004 * np.sin(f), y + .002 * np.sin(2 * f), .0 + .006 * np.sin(f + 1)], 1), np.stack([0 * f - 1, 0 * f, 0 * f], 1), columna=np.stack([1 + 1.6 * np.sin(2 * f), 1.2 * np.sin(f), .8 * np.sin(f + 1)], 1))
    mirada(m, 3 * np.sin(f), -13 + 6 * np.sin(f + .4))
    for l in ('_l', '_r'): s = lado(l); pies_a(m, l, [s * .13, .08, -.415], -s * 6, 166, polo=[s * .12, -.2, 1])
    e = .02 * np.sin(2 * f)
    for l in ('_l', '_r'): s = lado(l); brazo(m, l, np.stack([s * (.27 + e * .4), -.03 + e + .015 * np.sin(f), .34 + 0 * f], 1), [s * .45, -.9, -.1], [s * .22, .62, .72], [-s * .15, .75, -.62], ref='pecho')
    return cierra(m)
def recoge():
    m = centra(fija_pies(corte('69_71', 2.75, 4.85))); T = len(m); P = m.fk(); y = P[:, 0, 1]; w = suave((.62 - y) / .2)
    m.p[:, 1] += w * .06; dobla(m, columna=w[:, None] * [10, 0, 0])
    for l in ('_l', '_r'):                                  # rodillas al frente, no en rana
        ik(m, l, False, P[:, IX['foot' + l]], np.array([lado(l) * .42, 0, 1.]))
    P = m.fk(); h = P[:, IX['hand_r']]; g = K(T, (0, 0), (.45, 0), (1.0, 1), (1.22, 1), (1.7, 0), (3, 0)); brazo(m, '_r', h * (1 - g[:, None]) + g[:, None] * [-.05, .12, .42], [-.8, -.2, -.5], K(T, (0, [0, -.8, .6]), (1.1, [.15, -.85, .5]), (1.7, [.3, -.2, .9])), K(T, (0, [.8, 0, -.6]), (1.1, [.1, -.5, -.85]), (1.7, [.6, .3, -.7])), peso=g)
    k, _ = rodillas(m, '_l'); h = P[:, IX['hand_l']]; g = K(T, (0, 0), (.4, 0), (.85, 1), (1.3, 1), (1.7, 0), (3, 0)); brazo(m, '_l', h * (1 - g[:, None]) + g[:, None] * (k + [.0, .08, -.06]), [.8, .1, -.5], [-.25, -.3, .9], [0, -1, -.3], peso=g)
    mirada(m, 0, K(T, (0, 20), (1.1, 48), (1.7, 25), (2.1, 5)), .6); return m
def arrodilla():
    m = corte('23_03', 0, 3.35, suav=1.6); T = len(m); centra(m); fija_pies(m); dobla(m, columna=K(T, (0, [0, 0, 0]), (1.2, [-4, 0, 0]), (2.4, [-14, -4, 0]), (3.4, [-14, -4, 0])), cabeza=K(T, (0, [0, 0, 0]), (2.2, [0, 0, 0]), (3.4, [6, 0, 0])))
    k, h = rodillas(m, '_l'); w = K(T, (0, 1), (3.4, 1)); P = m.fk(); s = P[:, IX['upperarm_r']]
    libre = s + [-.10, -.47, .10]; a = suave((np.arange(T) / FPS - .5) / .9)[:, None]
    brazo(m, '_l', P[:, IX['hand_l']] * (1 - a) + (k + [.0, .075, -.035]) * a, [.8, -.4, -.4], [-.35, -.35, .85], [-.1, -1, -.2]); brazo(m, '_r', libre * (1 - a) + (k + [-.05, .115, -.02]) * a, [-.7, -.6, -.3], np.array([.0, -.9, .4]) * (1 - a) + np.array([.8, -.3, .5]) * a, np.array([1, 0, 0]) * (1 - a) + np.array([0, -1, -.25]) * a); return m

def cayado(q):
    """marcha con cayado en la derecha: se planta con el pie izquierdo y se adelanta en el vuelo"""
    c = CL['andar']; m = c['m'].copia(); T = len(m); d = c['zanc'] / (T - 1); x = np.arange(T) / (T - 1); ap = .6; z1 = .44; z0 = z1 - c['zanc'] * ap
    z0 = max(z0, .0); f = np.where(x < ap, x / ap, (x - ap) / (1 - ap)); z = np.where(x < ap, z1 + (z0 - z1) * f, z0 + (z1 - z0) * suave(f)); y = 1.03 + np.where(x < ap, .02 * np.sin(np.pi * f), .07 * np.sin(np.pi * f)); z, y = [np.append(gaussian_filter1d(v[:-1], 1.3, mode='wrap'), 0) for v in (z, y)]; z[-1], y[-1] = z[0], y[0]
    brazo(m, '_r', np.stack([0 * x - .33, y, z], 1), [-.45, -.6, -.7], [.2, .05, 1], [.95, -.1, -.2]); cierra(m); pon('andar_cayado', m, True, c['zanc'], dedos={'r': ['asta', 1]}, ev={'planta': 0}, fuente='35_01 + claves')
    g = bucle(centra(corte('80_19', 5.1, 9.2)), 20); g = capa(estira(CL['quieto2']['m'], len(g)), g, TRO + BR('_l') + BR('_r'));      # los pies de ese sujeto no son fiables
    pon('empujar_guiar', g, True, dedos={'r': ['asta', 1], 'l': ['asta', 1]}, fuente='80_19')

def trepa():
    m = cmu('13_33', 2., 6.4, suav=2); T = len(m); L = m.local().reshape(T, -1)
    e, a, n = min((((L[a] - L[a + n]) ** 2).sum() + ((L[a + 2] - L[a + n + 2]) ** 2).sum(), a, n) for n in range(38, 100) for a in range(0, T - n - 2)); m = m.tramo(a, a + n + 1); d = m.p[-1] - m.p[0]; m.p -= np.arange(n + 1)[:, None] / n * d
    cierra(m); m.p += [-m.p[:, 0].mean(), PY + .06 - m.p[:, 1].mean(), -m.p[:, 2].mean()]; print('  trepa', n, 'err', round(e, 2), 'sube', d.round(2)); pon('trepar', m, True, dedos={'r': ['asta', .9], 'l': ['asta', .9]}, fuente='13_33', suelo=False); CL['trepar']['sube'] = float(d[1])

def construye():
    ALT = POS['foot_l'][1]
    # --- locomoción
    for nom, a, f in (('andar', ('35_01', None, None, (.9, 1.3)), 1), ('trotar', ('35_17', None, None, (.6, .9)), 1), ('correr', ('16_46', None, None, (.6, .85)), 1), ('andar_pesado', ('137_42', 8.4, 12.6, (1.4, 2.2)), 1), ('marchar', ('08_01', None, None, (.9, 1.2)), 1)):
        m, z, e = ciclo(*a)
        if nom == 'marchar':                                # paso de tropa: brazos contenidos, tronco erguido
            L = m.local()
            for b in BR('_l') + BR('_r'):
                i = IX[b]; med = orto(L[:-1, i].mean(0)); L[:, i] = orto(L[:, i] * .5 + med * .5)
            m.pon(L); dobla(m, columna=[-3, 0, 0], cabeza=[2, 0, 0])
        pon(nom, m, True, z, fuente=a[0], dedos={'r': ['puno', .75], 'l': ['puno', .6]} if nom in ('correr', 'trotar') else {})
    m, z, e = ciclo('143_01', dur=(.6, .8), vel=.5)                 # (archivo a 60 Hz rotulado a 120); n = len(m)             # huida: el mismo ciclo dos veces, mirando atrás en la segunda
    m2 = une(m, m); T = len(m2); w = K(T, (0, 0), (.45, 0), (.75, 1), (1.05, 1), (1.35, 0), (T / FPS, 0)); dobla(m2, columna=w[:, None] * [2, 26, 0], cabeza=w[:, None] * [4, 52, 0]); pon('huir', m2, True, z * 2, fuente='143_01', dedos={'r': ['relajado', .6], 'l': ['relajado', .6]})
    CL['huir']['ciclos'] = 2
    # --- en pie
    q = bucle(centra(fija_pies(corte('113_21', .1, 9.6))), 24); mirada(q, 0, 2, .6); pon('quieto', q, True, fuente='113_21')
    q2 = bucle(centra(fija_pies(corte('18_08', 3.2, 9.4))), 24); mirada(q2, 0, 3, .5); pon('quieto2', q2, True, fuente='18_08')
    qp = bucle(centra(fija_pies(corte('137_41', 18.8, 25.8, vel=.9))), 30); pon('quieto_pesado', qp, True, fuente='137_41')
    # --- hablar
    for nom, c, a, b in (('hablar1', '19_08', 1.1, 6.2), ('hablar2', '18_08', 9.6, 13.8), ('hablar3', '19_08', 9.9, 14.3)):
        m = bucle(centra(fija_pies(corte(c, a, b))), 24); b = estira(q2, len(m))
        capa(m, b, BR('_l') + BR('_r'), .28)                               # ademán algo más contenido
        pon(nom, m, True, fuente=c)
    # --- desafío del gigante: riña real, más lenta y con el tronco echado atrás
    m = centra(fija_pies(corte('18_10', .7, 3.62, vel=.62, suav=2))); T = len(m); dobla(m, columna=K(T, (0, [0, 0, 0]), (1., [-5, 0, 0]), (T / FPS - 1, [-5, 0, 0]), (T / FPS, [0, 0, 0]))); pon('desafio', m, ev={'grito': 1.2}, fuente='18_10', dedos={'r': ['relajado', .4], 'l': ['relajado', .4]})
    # --- recoger, arrodillarse, reverencia, sentarse
    m = recoge(); pon('agacharse_recoger', m, ev={'coge': 1.13}, dedos={'r': ['pinza', .7]}, fuente='69_71')
    m = arrodilla(); pon('arrodillarse', m, fuente='23_03 + 113_21', ev={'rodilla': 1.2})
    pon('orar', orar(), True, fuente='claves', dedos={'r': ['palma', 1], 'l': ['palma', 1]})
    m = centra(fija_pies(corte('113_02', .15, 3.4))); b = estira(q.tramo(0, 90), len(m)); P0, G0 = m.fk(), m.G.copy(); capa(m, b, BR('_l') + BR('_r')); capa(m, b, ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head'], .45)
    clava(P0, G0, m); w = suave((m.G[:, IX['spine_03'], 1, 2] * -1 - .15) / .3); en_muslos(m, w, .78); pon('reverencia', m, fuente='113_02 + 113_21')
    sienta()
    # --- resto
    honda(q); caida(qp); espada(q); vitoreo(q); puerta(q); arpa(); cayado(q); trepa()

def exporta(sal):
    """recursos/clips.bin (int16: por fotograma pelvis xyz + 22 cuaterniones locales) y clips.json"""
    J = dict(fps=FPS, huesos=HB, cadera=HC, escP=8192, fuente='CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu), BVH de B. Hahne/cgspeed; reorientado y retocado; claves propias', clips={},
        reposo={h: [E['huesos'][E['padre'][i]] if i else ''] + E['pos'][h] for i, h in enumerate(E['huesos'])}); B = []; o = 0
    for n, c in CL.items():
        m = c['m']; T = len(m); q = Rot.from_matrix(m.local().reshape(-1, 3, 3)).as_quat().reshape(T, N, 4); q *= np.sign(q[:1, :, 3:] + 1e-9)
        for t in range(1, T): q[t] *= np.where((q[t] * q[t - 1]).sum(1, keepdims=True) < 0, -1, 1)
        p = (m.p - POS['pelvis']) / HC; a = np.concatenate([np.round(p * 8192), np.round(q.reshape(T, -1) * 32767)], 1); assert np.abs(a).max() <= 32767; a = a.astype('<i2')
        if c['bucle']: a[-1, :3] = a[0, :3]
        d = dict(o=o, n=T, bucle=int(c['bucle']), fuente=c['fuente']); d.update({k: v for k, v in (('ev', c['ev']), ('dedos', c['dedos'])) if v})
        if c['zanc']: d['zanc'] = round(c['zanc'] / c.get('ciclos', 1) / HC, 4); d['ciclos'] = c.get('ciclos', 1)
        if 'sube' in c: d['sube'] = round(c['sube'] / HC, 4)
        if n in MANTIENE: d['mantiene'] = 1
        X = m.fk()[[0, -1]][:, [IX['ball_l'], IX['ball_r']]].mean(1); f = (X[1] - X[0])[[0, 2]] / HC      # cuánto han avanzado los pies
        if not c['bucle'] and n not in MANTIENE and np.hypot(*f) > .08: d['fin'] = [round(float(x), 4) for x in f]
        J['clips'][n] = d; B.append(a.tobytes()); o += a.size
    os.makedirs(sal, exist_ok=True); open(sal + '/clips.bin', 'wb').write(b''.join(B)); json.dump(J, open(sal + '/clips.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print('clips', len(CL), 'bytes', sum(map(len, B)))
if __name__ == '__main__':
    construye(); exporta(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'recursos'))
