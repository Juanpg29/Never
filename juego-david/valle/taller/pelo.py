"""Mechones de pelo y barba como cintas orientadas que siguen la curva del rizo."""
from cuerpo import *
from scipy.spatial import cKDTree

def raices(v, n, f, dens, n_obj, sem=0, sep=.004):
    """Puntos repartidos por la superficie según una densidad por vértice."""
    r = np.random.default_rng(sem); t = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]); d = dens[t].mean(1); ar = np.linalg.norm(np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]), axis=1) * d; k = r.choice(len(t), n_obj * 6, p=ar / ar.sum())
    a, b = r.random((2, len(k))); s = a + b > 1; a[s], b[s] = 1 - a[s], 1 - b[s]; B = np.stack([1 - a - b, a, b], 1); P = np.einsum('ij,ijk->ik', B, v[t[k]]); N = np.einsum('ij,ijk->ik', B, n[t[k]]); D = (B * dens[t[k]]).sum(1); D0 = np.einsum('ij,ijk->ik', B, v[t[k]])
    keep = []; tree = cKDTree(P); viv = np.ones(len(P), bool)
    for i in range(len(P)):
        if not viv[i]: continue
        keep.append(i); viv[tree.query_ball_point(P[i], sep)] = False
        if len(keep) >= n_obj: break
    k = np.array(keep); return P[k], N[k] / np.linalg.norm(N[k], axis=1, keepdims=True), D[k]

def mechones(P, N, D, cfg, sup, sem=1):
    """cfg: largo(P)->m, rizo(radio m, vueltas/m), ancho, seg, flujo(P,N)->dir, peso(gravedad), cruz. sup: (árbol, verts, normales) para no entrar en la piel."""
    r = np.random.default_rng(sem); m = len(P); L = cfg['largo'](P) * r.uniform(.72, 1.2, m) * (.45 + .55 * D); k = cfg['seg']; ds = (L / k)[:, None]; dirn = cfg['flujo'](P, N) + r.normal(0, cfg.get('caos', .35), (m, 3)); dirn += N * cfg.get('alza', .9); dirn /= np.linalg.norm(dirn, axis=1, keepdims=True)
    tree, sv, sn = sup; C = [P - N * .002]; d = dirn
    for i in range(k):
        s = (i + 1) / k; q = C[-1] + d * ds; _, j = tree.query(q, workers=2); al = ((q - sv[j]) * sn[j]).sum(1); mi = cfg.get('aire', .004) * min(1, s * 3); q += sn[j] * np.maximum(mi - al, 0)[:, None]; C.append(q)
        d = d * .8 + cfg['flujo'](q, sn[j]) * .35 * cfg.get('sigue', 1) + np.array([0, -1, 0]) * cfg['peso'] * s; d /= np.linalg.norm(d, axis=1, keepdims=True)
    C = np.stack(C, 1); T = np.gradient(C, axis=1); T /= np.linalg.norm(T, axis=2, keepdims=True) + 1e-9
    A = np.cross(T, np.repeat(N[:, None], k + 1, 1)); A /= np.linalg.norm(A, axis=2, keepdims=True) + 1e-9; B = np.cross(A, T); s = np.linspace(0, 1, k + 1)[None]; rad = cfg['rizo'][0] * r.uniform(.6, 1.35, m)[:, None] * np.clip(s * 2.2, 0, 1); fa = r.uniform(0, 6.28, m)[:, None] + r.choice([-1, 1], m)[:, None] * s * L[:, None] * cfg['rizo'][1] * 6.283 * r.uniform(.8, 1.2, m)[:, None]
    C2 = C + A * (np.cos(fa) * rad)[..., None] + B * (np.sin(fa) * rad + rad * .6)[..., None]
    T = np.gradient(C2, axis=1); T /= np.linalg.norm(T, axis=2, keepdims=True) + 1e-9
    an = cfg['ancho'] * r.uniform(.75, 1.25, m)[:, None] * np.where(s < .12, .6 + s * 3.3, 1) * (1 - .55 * np.clip((s - .55) / .45, 0, 1)); vs, uvs, ns, ts, ro, ta = [], [], [], [], [], []; base = 0; cen = sv.mean(0)
    for x in range(2 if cfg.get('cruz') else 1):
        lado = np.cross(T, np.repeat(N[:, None], k + 1, 1)); lado /= np.linalg.norm(lado, axis=2, keepdims=True) + 1e-9
        if x: lado = np.cross(T, lado)
        v = np.stack([C2 - lado * an[..., None] / 2, C2 + lado * an[..., None] / 2], 2); col = r.choice(4, m, p=cfg.get('atlas', [.4, .3, .2, .1])); fl = r.random(m) < .5
        ul = np.stack([np.where(fl, 1, 0), np.where(fl, 0, 1)], 1) * .96 + .02; U = np.broadcast_to(((col[:, None] + ul) / 4)[:, None], (m, k + 1, 2)); W = np.broadcast_to(s[..., None], (m, k + 1, 2)); _, j = tree.query(C2.reshape(-1, 3), workers=2)
        nn = sn[j].reshape(m, k + 1, 3) * .75 + np.repeat(N[:, None], k + 1, 1) * .35 + B * (np.sin(fa) * .55)[..., None] + A * (np.cos(fa) * .55)[..., None]; nn /= np.linalg.norm(nn, axis=2, keepdims=True)
        vs.append(v.reshape(-1, 3)); uvs.append(np.stack([U, W], 3).reshape(-1, 2)); ns.append(np.repeat(nn[:, :, None], 2, 2).reshape(-1, 3)); ta.append(np.repeat(T[:, :, None], 2, 2).reshape(-1, 3)); ro.append(np.repeat(np.repeat(r.random(m)[:, None], k + 1, 1)[..., None], 2, 2).reshape(-1))
        i = np.arange(m)[:, None] * (k + 1) * 2 + np.arange(k)[None] * 2 + base; ts.append(np.stack([np.stack([i, i + 2, i + 1], 2), np.stack([i + 1, i + 2, i + 3], 2)], 2).reshape(-1, 3)); base += m * (k + 1) * 2
    # orden aleatorio por mechón: permite dibujar solo una parte en niveles bajos
    t = np.concatenate(ts).reshape(-1, k * 2, 3); t = t[r.permutation(len(t))].reshape(-1, 3)
    return dict(v=np.concatenate(vs), uv=np.concatenate(uvs), n=np.concatenate(ns), t=t, tan=np.concatenate(ta), az=np.concatenate(ro))
