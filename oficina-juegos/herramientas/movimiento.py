"""Convierte los clips CMU a pistas del rig de control (mira a -z, medidas en alturas de cadera).
Fuente: CMU Graphics Lab Motion Capture Database, mocap.cs.cmu.edu (financiada por NSF EIA-0196217), uso libre también comercial."""
import sys, json, numpy as np
J = json.load(open(sys.argv[1] + '.json')); D = np.fromfile(sys.argv[1] + '.bin', np.int16); H = J['huesos']; n = len(H); e = 3 + 4 * n; re = J['reposo']; ix = {h: i for i, h in enumerate(H)}
P0 = np.array([re[h][1:] for h in H], float); pa = [ix.get(re[h][0], -1) for h in H]; O = np.array([P0[i] - (P0[pa[i]] if pa[i] >= 0 else 0) for i in range(n)])
def mul(a, b): ax, ay, az, aw = np.moveaxis(a, -1, 0); bx, by, bz, bw = np.moveaxis(b, -1, 0); return np.stack([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz], -1)
def rot(q, v): t = 2 * np.cross(q[..., :3], v); return v + q[..., 3:] * t + np.cross(q[..., :3], t)
fl = lambda v: v * np.array([-1, 1, -1]); fq = lambda q: q * np.array([-1, 1, -1, 1]); HC = J['cadera']; r = lambda a: np.round(a, 4).tolist()
sal = {}
for c in 'andar andar_pesado marchar trotar correr huir trepar quieto quieto2 agacharse_recoger hablar1 hablar2 hablar3 desafio'.split():
    C = J['clips'][c]; N = C['n']; d = D[C['o']:C['o'] + N * e].reshape(N, e); p = d[:, :3] / J['escP'] * J['cadera']; q = d[:, 3:].reshape(N, n, 4) / 32767; q /= np.linalg.norm(q, axis=-1, keepdims=True); G = np.zeros((N, n, 4)); P = np.zeros((N, n, 3))
    for i in range(n): 
        if pa[i] < 0: G[:, i] = q[:, i]; P[:, i] = O[i] + p
        else: G[:, i] = mul(G[:, pa[i]], q[:, i]); P[:, i] = P[:, pa[i]] + rot(G[:, pa[i]], O[i][None])
    g = lambda h: G[:, ix[h]]; P /= HC; pos = lambda h: P[:, ix[h]]; f = dict(n=N, fps=J['fps'], bucle=C['bucle'], zanc=C.get('zanc', 0), cad=r(fl(pos('pelvis'))), qc=r(fq(g('pelvis'))), qp=r(fq(g('spine_03'))), qh=r(fq(g('head'))))
    for s, l in (('I', '_l'), ('D', '_r')):  # izquierda del clip = izquierda del cuerpo (x negativa tras girar 180°)
        f['pie' + s] = r(fl(pos('foot' + l))); f['qf' + s] = r(fq(g('foot' + l))); f['rod' + s] = r(fl(pos('calf' + l))); f['cod' + s] = r(fl(pos('lowerarm' + l))); f['hom' + s] = r(fl(pos('upperarm' + l))); f['man' + s] = r(fl(pos('hand' + l)))
        ant = P0[ix['hand' + l]] - P0[ix['lowerarm' + l]]; ant /= np.linalg.norm(ant); f['ded' + s] = r(fl(rot(g('hand' + l), ant[None]))); sg = 1 if l == '_l' else -1; pal = np.array([-sg * .75, -.35, .0]); pal -= ant * pal.dot(ant); pal /= np.linalg.norm(pal); f['pal' + s] = r(fl(rot(g('hand' + l), pal[None])))
    sal[c] = f; print(c, N, C.get('zanc'), 'pie min', np.round(P[:, ix['foot_l'], 1].min(), 3), 'cad', np.round(P[:, 0].mean(0), 3), 'vel', C.get('zanc', 0) * C.get('ciclos', 1) / ((N - 1) / 30))
json.dump(dict(hombro=[abs(P0[ix['upperarm_l']][0]) / HC, (P0[ix['upperarm_l']][1]) / HC], brazo=float(sum(np.linalg.norm(O[ix[h]]) for h in ('lowerarm_l', 'hand_l')) / HC), tob=P0[ix['foot_l']][1] / HC, clips=sal), open(sys.argv[2], 'w'), separators=(',', ':'))
