"""Prendas de época construidas sobre el cuerpo: túnicas, cinto, sandalias, zurrón, armaduras. Formas interpretadas a partir de relieves y textos; no son copia de ninguna pieza."""
from cuerpo import *; import subprocess, piel
from scipy.spatial import cKDTree, ConvexHull
from PIL import Image
SC = os.environ.get('TMPSIM', '/tmp/valle-taller'); ACG = SC + '/tex/acg/'
H = {b: i for i, b in enumerate(HUESOS)}
def su(a, b, x): return piel.suave(a, b, x)

class Rejilla:
    """Tubo de anillos (na x ns). Cierra en ángulo con una columna repetida solo para UV."""
    def __init__(s, P, uv=None): s.P = P; s.na, s.ns = P.shape[:2]
    def caras(s, abierto=False):
        i = np.arange(s.na - 1)[:, None] * s.ns; j = np.arange(s.ns - (1 if abierto else 0))[None]; k = (j + 1) % s.ns; return np.stack([i + j, i + s.ns + j, i + s.ns + k, i + k], 2).reshape(-1, 4)
def rayo_casco(pts, ang, c):
    """Distancia del centro al casco convexo de una sección, por ángulo."""
    q = pts - c
    try: h = q[ConvexHull(q).vertices]
    except Exception: return np.full(len(ang), np.nan)
    r = np.zeros(len(ang)); a = h; b = np.roll(h, -1, 0)
    for i, t in enumerate(ang):
        d = np.array([np.sin(t), np.cos(t)]); den = d[0] * (b - a)[:, 1] - d[1] * (b - a)[:, 0]
        with np.errstate(all='ignore'): u = (a[:, 0] * (b - a)[:, 1] - a[:, 1] * (b - a)[:, 0]) / den; w = (a[:, 0] * d[1] - a[:, 1] * d[0]) / den
        ok = (u > 0) & (w >= -1e-6) & (w <= 1 + 1e-6); r[i] = u[ok].max() if ok.any() else np.nan
    return r
def tronco(q, y0, y1, na, ns, holg, faldon=0., sel=None):
    """Anillos alrededor de tronco y piernas, de y1 (arriba) a y0 (abajo)."""
    X, W, e = q['X'], q['W'], q['e']; br = W[:, [H[b] for b in H if b.startswith(('upperarm', 'lowerarm', 'hand', 'index', 'middle', 'ring', 'pinky', 'thumb'))]].sum(1); cu = X[br < (.55 if sel is None else sel)]; ang = np.linspace(0, 2 * np.pi, ns, endpoint=False); P = np.zeros((na, ns, 3)); cade = q['J'][H['thigh_l']][1]; ant = None
    for i, y in enumerate(np.linspace(y1, y0, na)):
        s = cu[np.abs(cu[:, 1] - y) < .014 * e]; c = np.array([0, (s[:, 2].min() + s[:, 2].max()) / 2]); r = rayo_casco(s[:, [0, 2]], ang, c); r = r + holg * e
        if y < cade and ant is not None: r = np.maximum(r, ant[0]) + faldon * e * (y1 - y0) / na; c = c * .3 + ant[1] * .7
        ant = (r, c) if y < cade + .05 * e else None; P[i] = np.stack([np.sin(ang) * r + c[0], np.full(ns, y), np.cos(ang) * r + c[1]], 1)
    return P
def miembro(q, a, b, t0, t1, na, ns, holg, huesos, abre=0.):
    """Tubo alrededor de un brazo o pierna entre las articulaciones a y b."""
    X, W, e = q['X'], q['W'], q['e']; A, B = q['J'][H[a]], q['J'][H[b]]; d = (B - A) / np.linalg.norm(B - A); L = np.linalg.norm(B - A); f = np.array([0, 0, 1.]) - d * d[2]; f /= np.linalg.norm(f); l = np.cross(d, f); s = X[W[:, [H[h] for h in huesos]].sum(1) > .5]; ang = np.linspace(0, 2 * np.pi, ns, endpoint=False); P = np.zeros((na, ns, 3)); u = (s - A) @ d
    for i, t in enumerate(np.linspace(t0, t1, na)):
        k = s[np.abs(u - t * L) < .016 * e] - A; c = np.array([k @ l, k @ f]).T; m = (c.min(0) + c.max(0)) / 2; r = rayo_casco(c, ang, m) + (holg + abre * i / na) * e; P[i] = A + d * t * L + np.outer(np.sin(ang) * r + m[0], l) + np.outer(np.cos(ang) * r + m[1], f)
    return P
def liso(P, s=1.5):
    from scipy.ndimage import gaussian_filter1d as gf; return gf(gf(P, s, axis=0, mode='nearest'), 1, axis=1, mode='wrap')
def pesos(q, V, filtro=None, k=10, suav=0, f=None, falda=None):
    X, W, e = q['X'], q['W'], q['e']; s = np.arange(len(X)) if filtro is None else np.where(filtro)[0]; d, j = cKDTree(X[s]).query(V, k=k); w = 1 / (d + .004 * e); w /= w.sum(1, keepdims=True); R = np.einsum('ij,ijk->ik', w, W[s][j])
    if falda:                                                       # por debajo de la cadera manda el lado, no la pierna más cercana
        y0, y1 = falda; a = su(y1, y0, V[:, 1]); iz = su(-.10 * e, .10 * e, V[:, 0]); F_ = np.zeros_like(R); alto = .72 * a; F_[:, H['pelvis']] = 1 - alto; rod = q['J'][H['calf_l']][1]; ca = su(rod + .05 * e, rod - .20 * e, V[:, 1]) * .5; F_[:, H['thigh_l']] = alto * iz * (1 - ca); F_[:, H['thigh_r']] = alto * (1 - iz) * (1 - ca); F_[:, H['calf_l']] = alto * iz * ca; F_[:, H['calf_r']] = alto * (1 - iz) * ca; m = su(y1 + .06 * e, y1 - .02 * e, V[:, 1])[:, None]; R = R * (1 - m) + F_ * m
    if suav and f is not None:
        E = np.stack([f, np.roll(f, -1, 1)], 2).reshape(-1, 2); n = len(V); A = sp.csr_matrix((np.ones(len(E) * 2), (np.r_[E[:, 0], E[:, 1]], np.r_[E[:, 1], E[:, 0]])), (n, n)); A = sp.diags(1 / np.maximum(np.asarray(A.sum(1)).ravel(), 1)) @ A
        for _ in range(suav): R = R * .4 + .6 * (A @ R)
    return R / R.sum(1, keepdims=True)
def simula(q, V, f, pin, nombre, n=36, rig=.4, enc=0., auto=False):
    X, F_ = q['v'], FC[FG == 'body']; e = q['e']; t0 = f'{SC}/sim_{nombre}'; u, inv = np.unique(F_, return_inverse=True); np.savez(t0 + '.npz', cv=X[u], cf=inv.reshape(-1, 4), v=V, f=f, pin=pin, esc=e, n=n, rig=rig, enc=enc, auto=auto)
    r = subprocess.run([sys.executable, os.path.dirname(os.path.abspath(__file__)) + '/tela_sim.py', t0 + '.npz', t0 + '_o.npz'], capture_output=True, text=True); 
    if r.returncode: raise SystemExit(r.stderr[-1500:])
    print(nombre, r.stdout.strip().splitlines()[-1]); return np.load(t0 + '_o.npz')['v']
def fuera(q, V, d):
    """Saca de la piel los puntos que hayan quedado dentro."""
    for _ in range(3): _, j = q['arbol'].query(V); a = ((V - q['X'][j]) * q['N'][j]).sum(1); V = V + q['N'][j] * np.maximum(d - a, 0)[:, None]
    return V
def vuelto(v, n):
    """1 donde el revés de la tela ha quedado a la vista (pliegues dados la vuelta); ahí no debe llevar la sombra del forro."""
    c = v[:, [0, 2]] - v[:, [0, 2]].mean(0); r = np.hypot(*c.T) + 1e-9; A = ((np.arctan2(c[:, 1], c[:, 0]) / (2 * np.pi) + .5) * 90).astype(int) % 90; y = v[:, 1]; Y = ((y - y.min()) / .02).astype(int); R = np.zeros((90, Y.max() + 1)); np.maximum.at(R, (A, Y), r)
    fuera_ = (n[:, 0] * c[:, 0] + n[:, 2] * c[:, 1]) / r; return su(.1, .45, fuera_) * su(.045, .02, R[A, Y] - r)
def prenda(nombre, mat, P, w, uvm, ab=0., mueve=None, polvo=None, sombra=None, grosor=.0, tapa=False, cierra=True, borde=.0):
    """Convierte una rejilla en malla con UV en metros. uvm: (repeticiones por metro)."""
    na, ns = P.shape[:2]; V = P.reshape(-1, 3); g = Rejilla(P); f = g.caras(abierto=not cierra); n = normales(V, f)
    if cierra: Q = np.concatenate([P, P[:, :1]], 1); idx = np.concatenate([np.arange(na * ns).reshape(na, ns), np.arange(na)[:, None] * ns], 1)
    else: Q = P; idx = np.arange(na * ns).reshape(na, ns)
    du = np.linalg.norm(np.diff(Q, axis=1), axis=2).mean(0); dv = np.linalg.norm(np.diff(Q, axis=0), axis=2).mean(1); U = np.r_[0, np.cumsum(du)]; Vv = np.r_[0, np.cumsum(dv)]; per = U[-1]
    if cierra: U = U / per * max(1, round(per * uvm)) / uvm
    uv = np.stack(np.broadcast_arrays(U[None] * uvm, Vv[:, None] * uvm), 2).reshape(-1, 2); ix = idx.ravel(); nn = Q.shape[1]; i = np.arange(na - 1)[:, None] * nn; j = np.arange(nn - 1)[None]; T = np.concatenate([np.stack([i + j, i + nn + j, i + j + 1], 2).reshape(-1, 3), np.stack([i + j + 1, i + nn + j, i + nn + j + 1], 2).reshape(-1, 3)])
    cr = np.cross(V[ix][T[:, 1]] - V[ix][T[:, 0]], V[ix][T[:, 2]] - V[ix][T[:, 0]]); 
    if (cr * (V[ix][T[:, 0]] - V.mean(0))).sum() < 0: T = T[:, ::-1]; n = -n
    if (n * (V - V.mean(0))).sum() < 0: n = -n
    k = len(V); C = np.stack([np.zeros(k) if mueve is None else mueve, np.ones(k) if sombra is None else sombra, np.full(k, .3) if polvo is None else polvo, np.ones(k)], 1); vv, nv, wv, cv = V[ix], n[ix], w[ix], C[ix]
    if grosor:
        m = len(vv); ci = cv.copy(); ci[:, 1] *= .45 + .55 * (vuelto(vv, -nv) if cierra else 0); vv = np.concatenate([vv, vv - nv * grosor]); T = np.concatenate([T, T[:, ::-1] + m]); 
        for a, b in (((na - 1) * nn, 1), (0, -1)): q_ = a + np.arange(nn - 1); s_ = np.concatenate([np.stack([q_, q_ + m, q_ + 1], 1), np.stack([q_ + 1, q_ + m, q_ + m + 1], 1)]); T = np.concatenate([T, s_ if b > 0 else s_[:, ::-1]])
        if not cierra:
            for a, b in ((0, 1), (nn - 1, -1)): q_ = np.arange(na - 1) * nn + a; s_ = np.concatenate([np.stack([q_, q_ + m, q_ + nn], 1), np.stack([q_ + nn, q_ + m, q_ + nn + m], 1)]); T = np.concatenate([T, s_ if b < 0 else s_[:, ::-1]])
        nv = np.concatenate([nv, -nv]); wv = np.concatenate([wv, wv]); cv = np.concatenate([cv, ci]); uv = np.concatenate([uv, uv])
    if os.environ.get('DEPURA'): cv = cv.copy(); cv[:, 2] = 1. if 'manga' in nombre else 0.; cv[:, 1] = 1
    return dict(nombre=nombre, mat=mat, v=vv, n=nv, w=wv, uv=uv, t=T, c=cv)
def cinta(q, pts, normal, ancho, grosor, w, mat, nombre, uvm=8):
    """Correa: barrido de una sección rectangular redondeada a lo largo de una curva cerrada o abierta."""
    pts = np.asarray(pts); T = np.gradient(pts, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); N = np.asarray(normal); N = N - T * (N * T).sum(1, keepdims=True); N /= np.linalg.norm(N, axis=1, keepdims=True); L = np.cross(T, N); a = np.linspace(0, 2 * np.pi, 10, endpoint=False); cs = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .35 * ancho / 2; sn = np.sign(np.sin(a)) * np.abs(np.sin(a)) ** .6 * grosor / 2; P = pts[:, None] + L[:, None] * cs[None, :, None] + N[:, None] * sn[None, :, None]; return prenda(nombre, mat, P, np.repeat(w, 10, 0), uvm)
def rigido(n, h): w = np.zeros((n, len(HUESOS))); w[:, H[h]] = 1; return w

def tunica(q, id, bajo, holg=.022, faldon=.55, manga=.62, mat='t_lana', escote=1., ns=150, n=34, cintura=True, uvm=4, na=None, rig=.4, dens=1., remete=False):
    e, J = q['e'], q['J']; ns = int(ns * dens); cue = J[H['neck_01']][1] - .020 * e; cin = (J[H['spine_01']][1] + J[H['spine_02']][1]) / 2; y0 = bajo; na = na or int((cue - y0) / (.0088 * e) * dens); P = tronco(q, y0, cue, na, ns, holg, faldon); y = P[..., 1]; pr = []
    ang = np.linspace(0, 2 * np.pi, ns, endpoint=False); baja = np.exp(-(np.minimum(ang, 2 * np.pi - ang) / .33) ** 2) * .045 * e * escote; hom = su(cue - .10 * e, cue, y); P[..., 1] -= baja[None] * hom
    if cintura: k = np.exp(-((y - cin) / (.028 * e)) ** 2); c = P.mean(1, keepdims=True); d = P - c; d[..., 1] = 0; ln = np.linalg.norm(d, axis=2, keepdims=True); P = P - d / ln * (k * (holg - .004) * e)[..., None]
    rg = np.random.default_rng(5); on = sum(np.sin(ang * m + rg.uniform(0, 6)) * rg.uniform(.4, 1) / m ** .4 for m in (7, 11, 17, 23)); c = P.mean(1, keepdims=True); d = P - c; d[..., 1] = 0; d /= np.linalg.norm(d, axis=2, keepdims=True); P = P + d * (on[None] * .0042 * e * su(cin, y0, y) * 1.8)[..., None]
    f = Rejilla(P).caras(); pin = np.maximum(su(cue - .085 * e, cue - .03 * e, y), np.exp(-((y - cin) / (.016 * e)) ** 2) * (1. if cintura else 0)).ravel(); V0_ = fuera(q, P.reshape(-1, 3), .006 * e); V = simula(q, V0_, f, pin, id + '_tunica', n=n, rig=rig); V = fuera(q, V, .0045 * e); cad = J[H['thigh_l']][1] + .03 * e; br = q['W'][:, [H[b] for b in H if b.startswith(('lowerarm', 'hand'))]].sum(1) < .2; w = pesos(q, V, br, falda=(y0, cad), suav=14, f=f)
    yy = V[:, 1]; mv = su(cad, y0, yy) ** 1.4; som = 1 - .28 * np.exp(-((yy - cin + .02 * e) / (.03 * e)) ** 2); pol = .12 + .6 * su(y0 + .22 * e, y0, yy); pr.append(prenda('tunica', mat, V.reshape(P.shape), w, uvm, mueve=mv, polvo=pol, sombra=som, grosor=.0028 * e))
    if manga:
        for l in 'lr':
            nm = max(14, int(26 * dens)); km = max(28, int(56 * dens)); Q = miembro(q, f'upperarm_{l}', f'lowerarm_{l}', .0, manga, nm, km, .006, [f'upperarm_{l}', f'clavicle_{l}', f'lowerarm_{l}'], abre=.040); t = np.repeat(np.linspace(0, 1, nm), km); a_ = np.tile(np.linspace(0, 2 * np.pi, km, endpoint=False), nm); fm = Rejilla(Q).caras(); Vm = Q.reshape(-1, 3); nq = normales(Vm, fm); ct = Q.mean(1).repeat(km, 0); nq *= np.sign((nq * (Vm - ct)).sum(1, keepdims=True))
            Vm = Vm + nq * ((np.sin(a_ * 5 + t * 2 + (l == 'l')) * .5 + np.sin(a_ * 9 + 1 - t * 3) * .3 + np.sin(t * 19 + np.sin(a_ * 2) * 2) * .35) * .006 * e * t)[:, None]; Vm[:, 1] -= (np.clip(-nq[:, 1], 0, 1) * t ** 1.5) * .030 * e; Vm = fuera(q, Vm, .004 * e); Vm = ct + (Vm - ct) * np.interp(t, [0, .05, .16] if remete else [0, .03, .08], [.50, .80, 1.] if remete else [.72, .96, 1.03])[:, None]; wm = pesos(q, Vm, suav=6, f=fm); pr.append(prenda('manga_' + l, mat, Vm.reshape(Q.shape), wm, uvm, mueve=su(.5, 1, t) * .35, grosor=.0026 * e))
    q['cin'] = cin; q['tun'] = V.reshape(P.shape); q['ang'] = ang; return pr
def cinto(q, y, ancho, mat='t_cuero', dx=0.):
    e = q['e']; T = q['tun']; i = np.abs(T[..., 1].mean(1) - y).argmin(); a = T[max(i - 2, 0):i + 3].mean(0); c = a.mean(0); d = a - c; d[:, 1] = 0; r = np.linalg.norm(d, axis=1); d /= r[:, None]; r = np.maximum(r, (np.roll(r, 1) + np.roll(r, -1)) / 2); r = np.convolve(np.r_[r[-4:], r, r[:4]], np.ones(9) / 9, 'valid') + .005 * e; p = c + d * r[:, None]; p[:, 1] = y; w = pesos(q, p); k = np.r_[np.arange(len(p)), 0]; b = cinta(q, p[k], d[k], ancho * e, .0045 * e, w[k], mat, 'cinto'); return [b], p, d
def sandalias(q, mat='t_cuero'):
    e, J, pr = q['e'], q['J'], []
    for l, s in (('l', 1), ('r', -1)):
        X = q['X'][q['W'][:, [H['foot_' + l], H['ball_' + l]]].sum(1) > .55]; X = X[X[:, 1] < .09 * e]; P = []; z0, z1 = X[:, 2].min() - .004 * e, X[:, 2].max() + .006 * e
        for z in np.linspace(z0, z1, 30): k = X[(np.abs(X[:, 2] - z) < .012 * e) & (X[:, 1] < .035 * e)]; k = k if len(k) else X[np.argsort(np.abs(X[:, 2] - z))[:6]]; m, a = (k[:, 0].min() + k[:, 0].max()) / 2, (k[:, 0].max() - k[:, 0].min()) / 2 + .005 * e; t = (z - z0) / (z1 - z0); a *= min(1, (np.sin(np.pi * np.clip(t, .02, .98)) ** .33)); P.append([[m + a * u, h * e, z] for u, h in ((-1, .000), (-1, -.006), (-.96, -.011), (-.4, -.012), (.4, -.012), (.96, -.011), (1, -.006), (1, .000), (.4, .001), (-.4, .001))])
        P = np.array(P); w = np.zeros((P.shape[0] * 10, len(HUESOS))); b = su(J[H['ball_' + l]][2] - .02 * e, J[H['ball_' + l]][2] + .02 * e, P[..., 2].ravel()); w[:, H['ball_' + l]] = b; w[:, H['foot_' + l]] = 1 - b; so = prenda('suela_' + l, mat, P, w, 9, polvo=np.full(len(w), .7)); pr.append(so)
        tob = J[H['foot_' + l]]
        for (c, inc, an) in (((None, .010, J[H['ball_' + l]][2] - .004 * e), .10, .016), ((None, .03, (J[H['ball_' + l]][2] * .55 + tob[2] * .45)), .45, .011), ((None, .075, tob[2] + .003 * e), 1.35, .011)):
            K = q['X'][q['W'][:, [H['foot_' + l], H['ball_' + l], H['calf_' + l]]].sum(1) > .5]; n = np.array([0, np.sin(inc), np.cos(inc)]); o = np.array([0, c[1] * (e if inc < 1 else e), c[2]]); D = (K - o) @ n; sec = K[np.abs(D) < .009 * e]; sec = sec[sec[:, 1] < (.10 if inc < 1 else .16) * e]; m = sec.mean(0); u = np.array([1., 0, 0]); v = np.cross(n, u); cc = np.stack([(sec - m) @ u, (sec - m) @ v], 1); a = np.linspace(0, 2 * np.pi, 41); r = rayo_casco(cc, a, np.zeros(2)); r = np.where(np.isnan(r), np.nanmean(r), r) + .003 * e; p = m + np.outer(np.sin(a) * r, u) + np.outer(np.cos(a) * r, v); p[:, 1] = np.maximum(p[:, 1], .001 * e); nn = np.outer(np.sin(a), u) + np.outer(np.cos(a), v); pr.append(cinta(q, p, nn, an * e, .0032 * e, pesos(q, p), mat, 'correa_' + l))
    return pr
def zurron(q, lado=-1, mat='t_cuero_claro'):
    """Bolsa pastoril colgada en bandolera (1 S. 17.40)."""
    e, J = q['e'], q['J']; T, D = q['tun'], None; y = q['cin'] - .16 * e; ho = J[H['clavicle_l' if lado < 0 else 'clavicle_r']] + [(-.07 * e) * lado, .03 * e, 0]; X = q['tun'].reshape(-1, 3); arb = cKDTree(X); N = normales(X, Rejilla(q['tun']).caras()); N = N if (N * (X - X.mean(0))).sum() > 0 else -N; k = X[(np.abs(X[:, 0] - ho[0]) < .03 * e) & (np.abs(X[:, 2] - ho[2]) < .05 * e)]; ho = k[k[:, 1].argmax()] + [0, .004 * e, 0]; k = X[np.abs(X[:, 1] - y) < .02 * e]; bx = np.array([lado * (np.abs(k[:, 0]).max() + .022 * e), y, .015 * e])
    pr = []; u = np.linspace(0, 1, 60); 
    for z in (1, -1):
        m = np.array([0, (ho[1] + y) / 2, z * .35 * e]); p = ((1 - u) ** 2)[:, None] * ho + (2 * u * (1 - u))[:, None] * m + (u ** 2)[:, None] * (bx + [0, .07 * e, z * .05 * e])
        for _ in range(14): _, j = arb.query(p); a = ((p - X[j]) * N[j]).sum(1); p = p - N[j] * (a - .006 * e)[:, None] * np.sin(np.pi * np.clip(u, .0, .97))[:, None]; p[1:-1] = p[1:-1] * .5 + (p[:-2] + p[2:]) * .25
        _, j = arb.query(p); pr.append(cinta(q, p, N[j], .024 * e, .004 * e, pesos(q, p), mat, 'correa_zurron'))
    a = np.linspace(0, 2 * np.pi, 40, endpoint=False); t = np.linspace(0, 1, 18); P = np.zeros((18, 40, 3)); rg = np.sin(a * 5) * .003
    for i, s in enumerate(t): an = np.sin(np.pi * np.clip(.16 + s * .80, 0, 1)) ** .5; P[i] = bx + np.stack([np.cos(a) * (.030 * an + .006) * e + .012 * e * lado * s, np.full(40, (.075 - .17 * s) * e), np.sign(np.sin(a)) * np.abs(np.sin(a)) ** .75 * (.088 * an + rg * s) * e], 1)
    P = np.concatenate([P, P[-1:].mean(1, keepdims=True).repeat(40, 1)]); w = rigido(P.shape[0] * 40, 'pelvis'); pr.append(prenda('zurron', mat, P, w, 6)); s = np.linspace(-1.15, .75, 14)[:, None]; b = np.linspace(-1, 1, 16)[None]; cx = np.cos(s * 1.5); F_ = np.stack([bx[0] + lado * (.043 * e * np.clip(np.cos((s - .1) * .9), 0, 1) * np.ones_like(b)) - lado * .060 * e * (s < -.6) * (-s - .6), bx[1] + (.083 - .075 * np.clip(s + .35, 0, 2)) * e * np.ones_like(b), bx[2] + b * (.086 - .012 * np.clip(s, 0, 1) ** 2) * e], 2); pr.append(prenda('solapa', mat, F_, rigido(F_.shape[0] * 16, 'pelvis'), 6, cierra=False, grosor=.004 * e)); return pr
def casco_en(q, holg, alto, na=26, ns=64):
    """Superficie que envuelve el cráneo, por rayos desde el centro de la cabeza. alto(az)->elevación mínima en grados."""
    e, c = q['e'], q['cen']; X = q['X'][q['W'][:, H['head']] > .8]; X = X[~((np.abs(X[:, 0]) > q['ref']['oreja'][0] - .016 * e) & (X[:, 1] < c[1] + .01 * e))]; d = X - c; r = np.linalg.norm(d, axis=1); t = cKDTree(d / r[:, None]); a = np.linspace(0, 2 * np.pi, ns, endpoint=False); mi = np.radians([alto(np.degrees(min(x, 2 * np.pi - x))) for x in a]); P = np.zeros((na, ns, 3)); R = np.zeros((na, ns))
    for i, s in enumerate(np.linspace(0, 1, na)): el = np.pi / 2 - (np.pi / 2 - mi) * s; dd = np.stack([np.sin(a) * np.cos(el), np.sin(el), np.cos(a) * np.cos(el)], 1); _, j = t.query(dd, k=6); R[i] = r[j].mean(1); P[i] = dd
    from scipy.ndimage import gaussian_filter; R = np.maximum(R, gaussian_filter(R, (2, 4), mode=('nearest', 'wrap'))); return c + P * (R + holg * e)[..., None]
def capa(q, mat, dy0, dy1, holg, nombre, uvm=4, hueco=0., pliegue=.0, mueve=True, polvo=None, extra=None):
    """Segunda capa a partir de la túnica: cota de escamas, coraza o manto. dy0/dy1: fracción de altura de la túnica (0 arriba, 1 abajo)."""
    T, e = q['tun'], q['e']; na, ns = T.shape[:2]; a, b = int(dy0 * (na - 1)), int(dy1 * (na - 1)) + 1; P = T[a:b].copy(); from scipy.ndimage import gaussian_filter1d as gf; from scipy.ndimage import maximum_filter; ye = gf(gf(P[..., 1], 4, axis=1, mode='wrap'), 2, axis=0, mode='nearest'); c = P.mean(1, keepdims=True); d = P - c; d[..., 1] = 0; r = np.linalg.norm(d, axis=2); th = q['ang'][None]; d = np.stack([np.sin(th) * np.ones_like(r), 0 * r, np.cos(th) * np.ones_like(r)], 2); r = maximum_filter(r, (3, max(3, int(ns * .07))), mode=('nearest', 'wrap')); r = gf(gf(r, 2, axis=1, mode='wrap'), 1.5, axis=0, mode='nearest'); P = c + d * r[..., None]; P[..., 1] = ye; an = q['ang'][None]; t = np.linspace(0, 1, len(P))[:, None]; h = holg * e + pliegue * e * t * (np.sin(an * 9 + 1) * .5 + np.sin(an * 14) * .35 + .6)
    if extra is not None: h = h + extra(t, an) * e
    P = P + d * h[..., None]; arr = np.clip(1 - t * len(P) / 5, 0, 1); P[..., 1] += (arr * holg * .7 * e)
    if hueco: k = np.where((q['ang'] > hueco) & (q['ang'] < 2 * np.pi - hueco))[0]; P = P[:, k]
    n = P.shape[0] * P.shape[1]; V = P.reshape(-1, 3); cad = q['J'][H['thigh_l']][1] + .03 * e; br = q['W'][:, [H[x] for x in H if x.startswith(('lowerarm', 'hand'))]].sum(1) < .2; w = pesos(q, V, br, falda=(T[-1, :, 1].mean(), cad), suav=10, f=Rejilla(P).caras(abierto=bool(hueco))); tt = np.repeat(t, P.shape[1], 1).ravel(); return prenda(nombre, mat, P, w, uvm, mueve=su(.35, 1, tt) * (1. if mueve else .12), polvo=polvo, grosor=.004 * e, cierra=not hueco)
def greba(q, l, mat='t_bronce', dens=1.):
    e = q['e']; P = miembro(q, 'calf_' + l, 'foot_' + l, -.02, .90, int(26 * dens), int(44 * dens), .007, ['calf_' + l]); P = liso(P, 2); P = fuera(q, P.reshape(-1, 3), .004 * e).reshape(P.shape); a = np.linspace(0, 2 * np.pi, P.shape[1], endpoint=False); t = np.linspace(0, 1, len(P))[:, None]; c = P.mean(1, keepdims=True); d = P - c; d[..., 1] = 0; d /= np.linalg.norm(d, axis=2, keepdims=True); P = P + d * ((np.exp(-(np.minimum(a, 2 * np.pi - a) / .16) ** 2)[None] * .008 + np.exp(-(t / .05) ** 2) * .006 + np.exp(-((t - 1) / .05) ** 2) * .005 + np.exp(-((t - .10) / .02) ** 2) * .003) * e)[..., None]; return prenda('greba_' + l, mat, P, rigido(P.shape[0] * P.shape[1], 'calf_' + l), 3, grosor=.004 * e, polvo=np.full(P.shape[0] * P.shape[1], .35))
def casco(q, mat, alto, holg=.016, cresta=0., dens=1.):
    e = q['e']; P = casco_en(q, holg, alto, int(26 * dens), int(64 * dens)); a = np.linspace(0, 2 * np.pi, P.shape[1], endpoint=False); t = np.linspace(0, 1, len(P))[:, None]; c = q['cen']; d = P - c; r = np.linalg.norm(d, axis=2, keepdims=True); ab = np.exp(-((t - 1) / .035) ** 2) * .007 + np.exp(-((t - .84) / .012) ** 2) * .003 + np.abs(np.cos(a))[None] ** 60 * .006 * (t < .85); P = P + d / r * (ab * e)[..., None]; P[..., 1] += (np.exp(-(t / .16) ** 2) * .018 * e); return prenda('casco', mat, P, rigido(P.shape[0] * P.shape[1], 'head'), 5, grosor=.004 * e, polvo=np.full(P.shape[0] * P.shape[1], .2))
def banda(q, el, alto, mat, holg=.012, nombre='banda'):
    e = q['e']; P = casco_en(q, holg, lambda a: el, 24, 72)[-1]; d = P - q['cen']; d[:, 1] = 0; d /= np.linalg.norm(d, axis=1, keepdims=True); k = np.r_[np.arange(72), 0]; return cinta(q, P[k], d[k], alto * e, .004 * e, rigido(73, 'head'), mat, nombre), P, d
def plumas(q, el=17, n=46):
    """Tocado de tiras verticales, como el de los guerreros de los relieves de Medinet Habu."""
    e = q['e']; b, P, d = banda(q, el, .035, 't_bronce', .014); pr = [b]; r = np.random.default_rng(2); k = np.linspace(0, 72, n, endpoint=False); V = []
    for x in k: i = int(x) % 72; o = P[i] - d[i] * .009 * e; t = np.array([-d[i][2], 0, d[i][0]]); al = r.uniform(.105, .125) * e; V.append(np.stack([[o + t * s * (.0075 * (1 + .5 * u) * (1 - .6 * max(0, u - .8) / .2)) * e + np.array([0, u * al, 0]) + d[i] * (.022 * u * u * e) for s in (-1, 1)] for u in np.linspace(0, 1, 6)]))
    for v in V: pr.append(prenda('pluma', 't_crin', v, rigido(12, 'head'), 8, cierra=False, grosor=.002 * e))
    return pr
def viste(id, c, q):
    q['Xc'], q['Wc'] = q['X'], q['W']
    if 'Xd' in q: q['X'], q['W'], q['N'] = q['Xd'], q['Wd'], q['Nd']
    q['arbol'] = cKDTree(q['X']); e, J, X = q['e'], q['J'], q['X']; rod, cad, tob = J[H['calf_l']][1], J[H['thigh_l']][1], J[H['foot_l']][1]; import vestuario; return vestuario.viste(id, c, q)
_mats = {}
def exporta(g, prendas, SAL):
    import vestuario; mats = {}
    for p in prendas:
        if p['mat'] not in mats: mats[p['mat']] = vestuario.material(g, p['mat'], SAL)
    for k in mats:
        ps = [p for p in prendas if p['mat'] == k]; o = 0; T = []
        for p in ps: T.append(p['t'] + o); o += len(p['v'])
        cat = lambda n: np.concatenate([p[n] for p in ps]); g.malla('ropa_' + k, cat('v'), cat('uv'), np.concatenate(T), mats[k], w=cat('w'), n=cat('n'), extra=dict(COLOR_0=cat('c')))
