"""HUMAN REALITY FACTORY, etapas 3 a 17: de una ficha (personas/*.json) a mallas, pesos y texturas listas para empaquetar (empaquetar.mjs).
Uso: python persona.py <ficha.json> <carpeta de salida> [--tam 2048]"""
import sys, json, time, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, bpy
from scipy.spatial import cKDTree
from PIL import Image
import base, ajuste, cara, piel, pelo, ropa, equipo, vestir, manos
from ruido import alisar
M = np.array([-.01, .01, -.01])
def limites(q):
    """Combinaciones incoherentes o fuera de lo humano: se corrigen y se anotan."""
    a = []; 
    def f(k, lo, hi, por):
        if k in q and not lo <= q[k] <= hi: a.append(f'{k}: {q[k]} -> {min(max(q[k], lo), hi)} ({por})'); q[k] = min(max(q[k], lo), hi)
    if q['edad'] < 18: raise ValueError('solo personas adultas')
    f('edad', 18, 90, 'rango del modelo'); g = q['genero'] > .5; f('estatura', 1.60 if g else 1.48, 1.98 if g else 1.86, 'percentiles 1-99 aproximados'); f('musculo', 0, 1 - .45 * max(0, (q['edad'] - 45) / 45), 'pérdida de masa muscular con la edad'); f('peso', .12, .95, 'rango del modelo')
    if not g and q['pelo'].get('barba', 0): a.append('barba retirada'); q['pelo']['barba'] = q['pelo']['barba_largo'] = 0
    if q['edad'] < 40 and q['pelo'].get('canas', 0) > .5: a.append('canas reducidas por la edad'); q['pelo']['canas'] = .5
    return a
def color_pelo(q): t = q['pelo'].get('tono', 'castano'); c = np.array(dict(negro=(.006, .005, .005), castanoOscuro=(.018, .011, .008), castano=(.045, .026, .016), rubio=(.23, .14, .065), rojizo=(.12, .036, .014))[t]); k = q['pelo'].get('canas', 0); return c * (1 - k) + np.array([.27, .265, .255]) * k
def main(ficha, sal, T=2048):
    t0 = time.time(); inf = dict(ficha=os.path.basename(ficha)); q = json.load(open(ficha)); inf['correcciones'] = limites(q); os.makedirs(sal, exist_ok=True); reloj = lambda k: inf.setdefault('segundos', {}).__setitem__(k, round(time.time() - t0, 1))
    c = q['cuerpo'] = q.get('cuerpo', {}); v, J, ojos = ajuste.persona(q['estatura'], genero=q['genero'], edad=q['edad'], musculo=q['musculo'], peso=q['peso'], mezcla=q.get('mezcla', [1, 1, 1]), detalles=c.get('detalles')); W = ajuste.pesos46()
    P, A = ajuste.esqueleto(J, ojos); fq = ropa.cuerpo_quads()[0]; Nb = vestir.normales(np.asarray(v, float), fq); R = lambda i: (A[i] @ np.append(P[i], 1))[:3]; bpy.ops.wm.read_factory_settings(use_empty=True); reloj('cuerpo')
    # cabeza
    r = cara.rostro(q['genero'], q['edad'], q['semilla'], q['cara'].get('medidas'), q['cara'].get('variacion', .8), q['cara'].get('grasa', 0)); inf['mahalanobis'] = round(r['mahalanobis'], 2); hv = r['v']; oc = np.stack([esfera(hv[21451:22221]), esfera(hv[23021:23791])]); mid = oc.mean(0); cab = lambda x: (x - mid) * M + ojos; H = cab(hv); mc = cara.modelo(); fc = mc['fv'][:11144]
    q2 = dict(q['piel']); q2.update(q['pelo']); q2.update(edad=q['edad'], genero=q['genero'], semilla=q['semilla'], pelo=color_pelo(q).tolist()); q2['calva'] = q['pelo'].get('calva', 0); q2['pelo_ceja'] = (color_pelo(dict(pelo=dict(q['pelo'], canas=.45 * q['pelo'].get('canas', 0)))) * .8).tolist()
    # prendas
    PZ = []; S = {}; botas = [(i, equipo.bota(cu0, R(i), s, dict(caras=fq, cana=d.get('cana', .15 if d['pieza'] == 'bota' else .02), tipo=d['pieza'], suela=d.get('suela', .022))), d) for cu0 in [equipo.Sup(v[:13380], fq)] for d in q.get('equipo', []) if d['pieza'] in ('bota', 'deportiva') for i, s in ((12, -1), (15, 1))]
    for d in q['ropa']:
        k = d['pieza']
        if k in ('arriba', 'abajo'):
            cu_ = {a: b for a, b in d.items() if a not in ('color', 'detalles', 'boton', 'hilo', 'tris', 'costura')}; g = base.recordar('prenda', [k, cu_, v[::97], [S[x]['v'][::97] for x in S]], lambda: ropa.prenda(v, W, P, A, k, d, [(S[x]['v'], S[x]['f']) for x in S]), ['ropa.py']); g['v'], inf.setdefault('tela_planchada', {})[k] = ropa.planchar(g['v'], g['f']); g['v'], n = ropa.separar(g['v'], v[:13380], Nb[:13380], cKDTree(v[:13380]), .0035); inf.setdefault('piel_atravesada', {})[k] = n; k == 'abajo' and fuera_de_bota(g, botas); S[k] = g; d = dict(d, detalles=list(d.get('detalles', [])) + ([dict(t='liso', y=['rodilla', 0])] if k == 'abajo' else [])); PZ.append(vestir.pieza(g['v'], g['f'], g['uv'], d.get('tris', 5200 if k == 'arriba' else 3600), d['tela'], d['color'], 'cuerpo', costura=d.get('costura', 1), detalles=[resolver(x, R, S, k) for x in d.get('detalles', [])], doble=True, nombre=k, dens=1.12 if k == 'arriba' else .95))
            for y in ('hilo', 'boton'):
                if y in d: PZ[-1][y] = d[y]
    reloj('prendas'); vv = [S[k]['v'] for k in S]; ff = []; b = 0
    for k in S: ff.append(S[k]['f'] + b); b += len(S[k]['v'])
    # solo el tronco: brazos aparte para que chaleco y cinturón no se peguen a ellos
    VV, FF = np.concatenate(vv), np.concatenate(ff); arb = cKDTree(v[:13380]); dom = W[:13380].argmax(1)[arb.query(VV)[1]]; tr = np.isin(dom, [0, 1, 2, 10, 13])[FF].all(1); ro = equipo.Sup(VV, FF[tr]); cu = equipo.Sup(v[:13380], fq); ca = equipo.Sup(H[:11248], fc); men = H[cara.L68[8]]; RR = [R(i) for i in range(16)]
    for d in q.get('equipo', []):
        k = d['pieza']; col = d.get('color', [.1, .1, .1]); ma = d.get('material', 'ripstop')
        def add(m, tris, W_, **o): PZ.append(vestir.pieza(m['v'], m['f'], None, tris, o.pop('mat', ma), o.pop('col', col), W_, m, nombre=k, **o))
        if k in ('bota', 'deportiva'):
            for i, m, d_ in botas:
                if d_ is d: add(m, 1500, i, mat=d.get('material', 'cuero'), dens=1.0)
        elif k == 'chaleco': add(equipo.chaleco(ro, RR, d), 4200, 'torso', dens=1.0)
        elif k == 'casco': add(equipo.casco(ca, ojos, d), 2200, 3, mat='goma', dens=1.15); add(equipo.barboquejo(ca, ojos, men, d), 420, 3, col=[.02, .02, .018])
        elif k == 'cinturon': add(equipo.cinturon(ro, RR[10][1] + d.get('y', .078), d), 700, 'torso', mat=d.get('material', 'cuero'))
        elif k == 'bufanda': add(equipo.bufanda(ro, RR, ojos, d), 1700, 'cuello', mat='punto')
        elif k == 'gafas': add(equipo.gafas(ca, ojos, d), 1100, 3, mat='goma', dens=2.2)
    if q.get('guantes'):
        fv, ft, de = manos.recorte(v, W, .16); g = v.astype(float) + Nb * .0016; PZ.append(vestir.pieza(g, fv, base.malla_mh()['vt'][ft], 3600, q['guantes'].get('material', 'ripstop'), q['guantes']['color'], 'cuerpo', costura=.7, nombre='guantes', dens=1.5))
    reloj('equipo'); arbW = cKDTree(v[:13380])
    def pesos(p, X):
        k = p['W']
        if isinstance(k, int) and k in (3,): w = np.zeros((len(X), 46), np.float32); w[:, k] = 1; return w
        d, i = arbW.query(X, k=20 if k == 'cuerpo' else 6); g = 1 / (d + .003) ** 2
        if k == 'cuerpo': g = g * np.clip((p['nb'](X)[:, None] * Nb[:13380][i]).sum(2), .01, 1) ** 2 * (d < d[:, :1] * 1.6 + .02)  # un faldón junto al antebrazo mira hacia fuera: no se pega al brazo
        w = (W[:13380][i] * g[..., None]).sum(1) / g.sum(1)[:, None]
        if isinstance(k, int): L = [k - 1, k]; z = np.zeros_like(w); z[:, L] = w[:, L] + 1e-6; w = z
        elif k == 'torso': z = np.zeros_like(w); z[:, [0, 1, 2]] = w[:, [0, 1, 2]] + 1e-6; a = np.clip((X[:, 1] - RR[1][1]) / (RR[2][1] - RR[1][1]) * 1.1 + .15, 0, 1); 
        if k == 'torso': o = p['nombre'] == 'chaleco'; z = z / z.sum(1, keepdims=True); z = z * (.25 if o else 1); z[:, 2] += (.75 * a if o else 0); z[:, 1] += (.75 * (1 - a) if o else 0); w = z
        elif p['nombre'] == 'arriba':  # el faldón reparte el paso entre cadera y muslos sin saltos en el centro
            t = np.clip((RR[10][1] + .02 - X[:, 1]) / .16, 0, 1) * (np.abs(X[:, 0]) < .34) * (w[:, :3].sum(1) + w[:, 10:16].sum(1) > .5); z = np.zeros_like(w); m = alisar(-.075, .075, X[:, 0]); z[:, 10] = .92 * (1 - m); z[:, 13] = .92 * m; z[:, 0] = .08; t = t[:, None]; w = w / w.sum(1, keepdims=True) * (1 - t) + z * t
        elif k == 'cuello': z = np.zeros_like(w); a = np.clip((X[:, 1] - RR[3][1] + .11) / .1, 0, 1) * .45; z[:, 3] = a; z[:, 2] = 1 - a; w = z
        return ajuste.cuatro(w / w.sum(1, keepdims=True))
    fa = next((d for d in q['ropa'] if d['pieza'] == 'arriba' and d.get('faldon')), None)
    if fa:  # lo que el abrigo tapa siempre no se dibuja: así la pierna no lo atraviesa al andar
        p = next(p for p in PZ if p['nombre'] == 'abajo'); a_ = next(p for p in PZ if p['nombre'] == 'arriba'); y = a_['v'][:, 1].min() + .012; k = (p['v'][p['f']][:, :, 1] < y).any(1); p['f'], p['uv'] = p['f'][k], p['uv'][k]
    U = vestir.unir(PZ, pesos); reloj('atlas'); oy = cKDTree(VV); 
    # el cuello y los hombros de la cabeza se recogen bajo la ropa
    cy = P[3][1] - .035; bj = np.flatnonzero(H[:11248, 1] < cy); d, i = ro.t.query(H[bj]); s = ((H[bj] - ro.v[i]) * ro.n[i]).sum(1); mete = (s > -.006) & (d < .06); H[bj[mete]] -= ro.n[i][mete] * (s[mete] + .006)[:, None]; H[bj[mete & (H[bj, 1] < cy - .05)], 1] -= .0
    occ = [(H[:13294], mc['fv'][:13226]), (U['v'], U['f'])]; ao = vestir.oclusion(U['v'], U['n'], occ, 28); reloj('oclusion'); X = vestir.hornear(U, PZ, T, ao, q['semilla']); inf['usoAtlasRopa'] = round(X['uso'], 2); reloj('horneado ropa')
    for k in ('color', 'normal', 'orm'): Image.fromarray(X[k]).save(f'{sal}/ropa_{k}.png')
    # piel de cara y manos
    mp = base.recordar('piel', [q2, hv[::53], T], lambda: piel.piel(hv, q2, T), ['piel.py', 'ruido.py']); fv, ft, de = manos.recorte(v, W, .02 if q.get('guantes') else .3); hm = None
    if not q.get('guantes'):
        uvh = manos.uv_caja(ft, de); us, inv = np.unique(np.stack([ft.ravel(), fv.ravel()], 1), axis=0, return_inverse=True); inv = inv.reshape(-1, 4); Fh = np.concatenate([inv[:, [0, 1, 2]], inv[:, [0, 2, 3]]]); hv_ = v[us[:, 1]].astype(float); Wh = W[us[:, 1]]; Pb = ajuste.a_base(hv_, Wh, A).astype(float); nb = vestir.normales(ajuste.a_base(v, W, A).astype(float), fq)[us[:, 1]]; dv = np.zeros(len(us), bool); dv[inv.ravel()] = np.repeat(de, 4); mp = manos.pintar(mp, T, Fh, uvh[us[:, 0]], hv_, Pb, nb, dv, P, q2); hm = dict(v=Pb, n=nb, uv=uvh[us[:, 0]], f=Fh, W=Wh, ao=vestir.oclusion(hv_, Nb[us[:, 1]], occ, 24, .12))
    reloj('piel'); W_ = np.dstack([mp['rug'], mp['trans'], mp['rug'] * 0]); Image.fromarray(mp['color']).save(f'{sal}/piel_color.png'); Image.fromarray(mp['normal']).save(f'{sal}/piel_normal.png'); Image.fromarray(W_).save(f'{sal}/piel_mapa.png')
    # cabello
    pe = pelo.cabello(r, q2); X_ = cab(pe['v']); con = [d for d in q.get('equipo', []) if d['pieza'] == 'casco']
    if con:  # bajo el casco solo queda el pelo que asoma
        zc = (X_[:, 2] - ojos[2] - .075) / .1; bor = ojos[1] + np.interp(zc, [-1, -.62, -.38, .1, .42, .62, 1], [.05, .046, .03, .03, .0, -.035, -.045]) - .004; alto = X_[:, 1] - bor; m = pe['pest'] == 0; vt = np.zeros(len(X_), bool); f = pe['f']; mal = ((alto[f] > .0).any(1) & m[f].all(1)); pe['f'] = f[~mal]; pe['tarj'] = pe['tarj'][~mal]
    d, i = cKDTree(VV).query(X_); n_ = vestir.normales(VV, FF)[i]; s = ((X_ - VV[i]) * n_).sum(1); k = (s < .006) & (d < .05); k &= s > -.012; X_[k] += n_[k] * (.006 - s[k])[:, None]
    g3 = lambda n: vestir.u(n * np.sign(M)); base.guardar(f'{sal}/malla.raw', P=P, ojos=(oc - mid) * M + ajuste.OJO + P[3], radio=np.median(np.linalg.norm(hv[21451:22221] - oc[0], axis=1)) * .01, escala=r['escala'],
        cara=H[:21451].astype(np.float32), cara_ao=vestir.oclusion(H[:21451], vestir.normales(H, mc['fv'][:21496])[:21451], occ[:1] + [(H, mc['fv'][11144:21496])], 24, .1), **{'ropa_' + k: U[k] for k in ('uv', 'f', 'pz')}, ropa_v=ajuste.a_base(U['v'], U['W'], A), ropa_n=normal_base(U['v'], U['n'], U['W'], A), ropa_W=U['W'], ropa_ao=ao, ropa_mat=np.array([p['mat'] for p in PZ])[U['pz']], ropa_doble=np.array([p['doble'] for p in PZ])[U['pz']],
        **({'mano_' + k: hm[k] for k in hm} if hm else {}), pelo_v=X_, pelo_n=g3(pe['n']), pelo_t=g3(pe['t']), pelo_uv=pe['uv'], pelo_f=pe['f'], pelo_az=pe['az'], pelo_s=pe['s'], pelo_tarj=pe['tarj'], pelo_pest=pe['pest'])
    inf.update(estatura=q['estatura'], alta=int(sum(p['alta'] for p in PZ) + len(mc['fv']) * 2), ropaTris=len(U['f']), peloTris=len(pe['f']), piezas=[p['nombre'] for p in PZ]); reloj('total'); json.dump(dict(inf, id=q['id'], nombre=q['nombre'], pelo=color_pelo(q).tolist(), iris=q['ojos']['iris'], estilo=q.get('estilo', {}), color=q.get('acento')), open(f'{sal}/informe.json', 'w'), ensure_ascii=False, indent=1); print(json.dumps(inf, ensure_ascii=False))
def fuera_de_bota(g, botas):
    """El bajo del pantalón cae por fuera de la caña baja: se separa 4 mm de la bota y se alisa el contorno."""
    V = g['v'].astype(float)
    for i, m, d in botas:
        if d.get('cana', .15) > .09: continue
        B = m['v']; B = B[B[:, 1] > .045]; alto = B[:, 1].max() + .02; eje = B[B[:, 1] > alto - .05].mean(0); k = np.flatnonzero((V[:, 1] < alto) & (np.abs(V[:, 0] - eje[0]) < .1)); pol = lambda X: (lambda r: (np.arctan2(r[:, 0], r[:, 2]), np.hypot(r[:, 0], r[:, 2])))(X - eje)
        an, ra = pol(V[k]); ab, rb = pol(B); yb = B[:, 1]; nec = np.zeros(len(k)); dif = lambda x, y: np.abs((x - y + np.pi) % (2 * np.pi) - np.pi)
        for j in range(len(k)): c = (dif(ab, an[j]) < .22) & (np.abs(yb - V[k[j], 1]) < .012); nec[j] = rb[c].max() + .005 if c.any() else 0
        d_ = np.clip(nec - ra, 0, .022); D = np.exp(-(dif(an[:, None], an) / .25) ** 2 - ((V[k, 1][:, None] - V[k, 1]) / .012) ** 2); d_ = np.maximum(d_ * .6, (D * d_).sum(1) / D.sum(1)); V[k, 0] += np.sin(an) * d_; V[k, 2] += np.cos(an) * d_
    g['v'] = V
def esfera(p): A = np.c_[2 * p, np.ones(len(p))]; return np.linalg.lstsq(A, (p ** 2).sum(1), rcond=None)[0][:3]
def normal_base(v, n, W, A): B = np.einsum('vb,bij->vij', W.astype(float), A[:, :3, :3]); return vestir.u(np.einsum('vji,vj->vi', B, n))
def resolver(d, R, S, k):
    """Los detalles se anclan a articulaciones, no a metros fijos: valen para cualquier estatura."""
    d = dict(d); y = lambda s: R(dict(cadera=10, abdomen=1, pecho=2, cuello=3, rodilla=11, tobillo=12)[s[0]])[1] + s[1]
    for c in ('y0', 'y1', 'y'):
        if c in d: d[c] = y(d[c])
    if 'c' in d: d['c'] = [d['c'][0], y(d['c'][1])]
    return d
if __name__ == '__main__': a = sys.argv; main(a[1], a[2], int(a[a.index('--tam') + 1]) if '--tam' in a else 2048)
