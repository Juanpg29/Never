"""Monta cada personaje y lo exporta a GLB:  python3 personajes.py david [sin_tex]"""
from cuerpo import *; import piel, pelo, sys, time
from fichas_personajes import P as FICHAS
from scipy.spatial import cKDTree
from PIL import Image
SAL = os.environ.get('SALIDA', '/tmp/claude-0/s/868166394722/scratchpad/pj'); os.makedirs(SAL, exist_ok=True)
EXP = {'parpadeo_i': {'eye-left-closure': 1}, 'parpadeo_d': {'eye-right-closure': 1}, 'ojos_abre': {'eye-left-opened-up': 1, 'eye-right-opened-up': 1}, 'ojos_entorna': {'eye-left-slit': 1, 'eye-right-slit': 1},
 'cejas_baja': {'eyebrows-left-down': 1, 'eyebrows-right-down': 1}, 'cejas_sube': {'eyebrows-left-up': 1, 'eyebrows-right-up': 1}, 'cejas_pena': {'eyebrows-left-inner-up': 1, 'eyebrows-right-inner-up': 1},
 'boca_abre': {'mouth-open': 1}, 'boca_u': {'mouth-pursing': 1}, 'boca_i': {'mouth-retraction': 1}, 'sonrisa': {'mouth-corner-puller': 1}, 'boca_triste': {'mouth-depression': 1}, 'labios_prieta': {'mouth-compression': 1}, 'gruñe': {'mouth-upward-retraction': 1, 'nose-left-elevation': .7, 'nose-right-elevation': .7}, 'nariz': {'nose-left-dilatation': 1, 'nose-right-dilatation': 1}, 'cuello': {'neck-platysma': 1}}

def islas(ft):
    n = ft.max() + 1; e = np.stack([ft, np.roll(ft, -1, 1)], 2).reshape(-1, 2); g = sp.csr_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)); return sp.csgraph.connected_components(g, directed=False)[1][ft[:, 0]]
import scipy.sparse.csgraph
def interp(x, t): return np.interp(x, [a for a, _ in t], [b for _, b in t])

def construye(id, tex=True):
    t0 = time.time(); c = dict(FICHAS[id]); v = componer(c['rec']); fb = FC[FG == 'body']; ftb = FT[FG == 'body']; ub = np.unique(fb); esc = c['alto'] / np.ptp(v[ub, 1]); v = v * esc; suelo = v[ub, 1].min(); v[:, 1] -= suelo; J = articulaciones(v); T = lambda n: target(n) * esc
    ojo = v[JO['l-eye']].mean(0); DS, DI = (v[np.unique(FC[FG == 'helper-' + k + '-teeth'])] for k in ('upper', 'lower')); boc = np.array([0, (np.sort(DS[:, 1])[:20].mean() + np.sort(DI[:, 1])[-20:].mean()) / 2, DS[:, 2].max()]); cab = J[HUESOS.index('head')]; hh = v[ub]; med = hh[(np.abs(hh[:, 0]) < .004) & (hh[:, 1] > boc[1] - .02)]
    nar = med[(med[:, 1] < ojo[1]) & (med[:, 1] > boc[1] + .012 * esc * 10)]; nar = nar[np.argmax(nar[:, 2])]; labz = med[np.abs(med[:, 1] - boc[1]) < .015][:, 2].max(); e = esc * 10
    of = hh[(np.abs(hh[:, 1] - ojo[1] + .012 * e) < .03 * e) & (hh[:, 2] < ojo[2] - .05 * e)]; orx = np.abs(of[:, 0]).max(); men = med[(med[:, 1] < boc[1])]; tope = hh[:, 1].max()
    cen = np.array([0, ojo[1] + .030 * e, ojo[2] - .088 * e]); ref = dict(ojo=ojo, boca=np.array([0, boc[1], labz]), nariz=nar, centro=np.array([0, boc[1], cen[2] + .02 * e]), oreja=(orx, ojo[1] - .012 * e))
    barb = hh[(np.abs(hh[:, 0]) < .01 * e) & (hh[:, 1] < boc[1] - .02 * e) & (hh[:, 2] > cen[2] + .05 * e)]; mb = barb[np.argmax(barb[:, 2] + .3 * barb[:, 1])]; chy = boc[1] - .052 * e
    LIN = [(0, 41), (16, 40), (30, 34), (43, 21), (55, 7), (66, -8), (77, -20), (86, 4), (100, 2), (118, -14), (145, -33), (180, -40)]
    def pelo_en(p):
        d = np.asarray(p) - cen; az = np.degrees(np.arctan2(np.abs(d[..., 0]), d[..., 2])); el = np.degrees(np.arctan2(d[..., 1], np.hypot(d[..., 0], d[..., 2])))
        k = piel.suave(-4, 5, el - interp(az, LIN) - 2 * np.sin(az * .35) * (az < 60)); oreja = (np.abs(p[..., 0]) > orx - .017 * e) & (p[..., 1] < ojo[1] + .028 * e); return k * (~oreja) * (p[..., 1] > cen[1] - .11 * e)
    def barba_en(p):
        d = np.asarray(p) - cen; az = np.degrees(np.arctan2(np.abs(d[..., 0]), d[..., 2])); y = p[..., 1]; nb = nar[1] - .010 * e
        al = np.interp(az, [0, 12, 22, 40, 58, 74, 84], [nb, nb, boc[1] + .010 * e, boc[1] + .002 * e, boc[1] + .018 * e, ojo[1] - .02 * e, ojo[1] + .01 * e]); ba = np.interp(az, [0, 40, 70, 90], [chy - .012 * e, chy + .0 * e, chy + .022 * e, chy + .045 * e])
        lab = ((np.abs(p[..., 0]) / (.029 * e)) ** 2 + ((y - boc[1] + .001 * e) / (.0125 * e)) ** 2) > 1.0; hueco = 1 - np.exp(-((np.abs(p[..., 0]) - .017 * e) / (.008 * e)) ** 2 - ((y - boc[1] + .02 * e) / (.006 * e)) ** 2) * .7; oreja = np.abs(p[..., 0]) > orx - .016 * e
        return piel.suave(0, .007 * e, al - y) * piel.suave(0, .010 * e, y - ba) * lab * hueco * (az < 88) * (~oreja)
    c.update(ref=ref, pelo_en=pelo_en, barba_en=barba_en)
    if c.get('cicatriz'): (a, _), (b, _) = c['cicatriz']; c['cicatriz'] = ((a, ojo[1] + .024 * e), (b, ojo[1] + .012 * e))
    # --- malla: se subdivide y se separa por islas UV
    morf = {k: sum(w * T('expression/units/caucasian/' + n) for n, w in r.items()) for k, r in EXP.items()}
    lig = c['malla'] == 0; nsub = 0 if lig else 1; X, W, f, uv, ft = v, W0, fb, VT, ftb; D = morf
    for _ in range(nsub):
        m, nf = subdividir(f, len(X)); uv, ft = subdividir_uv(ft, uv); X = m @ X; W = m @ W; D = {k: m @ d for k, d in D.items()}; f = nf
    N = normales(X, f); isl = islas(ft); u0, v0, du, dv = piel.CAB; cm = uv[ft].mean(1); gr = np.zeros(len(f), int)
    for i in np.unique(isl):
        s = isl == i; mu = uv[ft[s]].reshape(-1, 2)
        if mu[:, 0].min() > u0 - .01 and mu[:, 1].min() > 1 - v0 - dv - .01 and np.ptp(mu[:, 0]) > .3: gr[s] = 1
        elif X[f[s]].reshape(-1, 3)[:, 1].min() > boc[1] - .09 * e: gr[s] = 2
    g = GLB(); g.esqueleto(J); I = lambda n: f'{SAL}/{id}-{n}'
    ip, iu, t = soldar(f[gr == 1], ft[gr == 1]); uvc = np.stack([(uv[iu, 0] - u0) / du, (1 - uv[iu, 1] - v0) / dv], 1)
    if tex:
        import multiprocessing as mp_; x = mp_.get_context('fork'); ps = [x.Process(target=piel.cabeza_tex, args=(c, X[ip], uvc, t, f'{SAL}/{id}')), x.Process(target=piel.cuerpo_tex, args=(c, f'{SAL}/{id}'))]; [p.start() for p in ps]; [p.join() for p in ps]
        if any(p.exitcode for p in ps): raise SystemExit('fallo de texturas')
    im = lambda n: dict(index=g.imagen(n))
    mc = g.material('piel_cabeza', pbrMetallicRoughness=dict(baseColorTexture=im(I('cabeza-color.webp')), metallicRoughnessTexture=im(I('cabeza-orm.webp')), metallicFactor=0), normalTexture=im(I('cabeza-normal.webp')))
    cc = im(I('cuerpo-color.webp')); mp = g.material('piel_cuerpo', pbrMetallicRoughness=dict(baseColorTexture=cc, metallicFactor=0, roughnessFactor=.62), normalTexture=im(I('cuerpo-normal.webp'))); mb_ = g.material('boca', pbrMetallicRoughness=dict(baseColorTexture=cc, metallicFactor=0, roughnessFactor=.3))
    Dn = {k: normales(X + d, f) - N for k, d in D.items()}; usa = {k: (d, Dn[k]) for k, d in D.items()}
    g.malla('cabeza', X[ip], uvc, t, mc, w=W[ip], n=N[ip], morf={k: (a[ip], b[ip]) for k, (a, b) in usa.items()})
    if (gr == 2).any():
        jp, ju, jt = soldar(f[gr == 2], ft[gr == 2]); q = uv[ju].copy(); q[:, 1] = 1 - q[:, 1]; g.malla('boca', X[jp], q, jt, mb_, w=W[jp], n=N[jp], morf={k: (a[jp], None) for k, (a, b) in usa.items()})
    fv = f[gr == 0]; tv = ft[gr == 0]
    import ropa; ex_ = {}
    if lig: m2, f2 = subdividir(fb, NV); Xd = m2 @ v; ex_ = dict(Xd=Xd, Wd=m2 @ W0, Nd=normales(Xd, f2))
    prendas, tapa = ropa.viste(id, c, dict(v=v, X=X, N=N, f=f, W=W, J=J, e=e, cen=cen, ref=ref, SAL=SAL, gr=gr, **ex_))
    vis = ~tapa[fv].all(1); fv, tv = fv[vis], tv[vis]
    jp, ju, jt = soldar(fv, tv); q = uv[ju].copy(); q[:, 1] = 1 - q[:, 1]; g.malla('cuerpo', X[jp], q, jt, mp, w=W[jp], n=N[jp])
    # --- ojos, pestañas, cejas, dientes, lengua (proxies de MakeHuman ajustados a esta cara)
    def proxy(ruta, nombre, mat, sub=0, sel=None, kn=1, lis=EXP):
        h = mhclo(ruta, v); vv, wv, ff, fu, tt = h['v'], h['w'], h['f'].copy(), h['ft'], h['vt']; dd = {k: np.einsum('ij,ijk->ik', h['B'], morf[k][h['I']]) for k in lis}
        if ff.shape[1] == 3: ff = np.concatenate([ff, ff[:, :1]], 1); fu = np.concatenate([fu, fu[:, :1]], 1)
        nn = normales(vv, ff)
        if sel is not None: k = sel(tt[fu].mean(1)); ff, fu = ff[k], fu[k]
        a, b, tr = soldar(ff, fu); q = tt[b].copy(); q[:, 1] = 1 - q[:, 1]; g.malla(nombre, vv[a], q, tr, mat, w=wv[a], n=nn[a], morf={k: (x[a], None) for k, x in dd.items() if np.abs(x).max() > 1e-5} or None); return h
    od = DEB + '/eyes/'; mo = g.material('ojo', pbrMetallicRoughness=dict(baseColorTexture=im(od + 'materials/brown_eye.png' if False else I('ojo.webp')), metallicFactor=0, roughnessFactor=.35)) if ojo_tex(I('ojo.webp'), od) else None; mk = g.material('cornea', alphaMode='BLEND', pbrMetallicRoughness=dict(baseColorFactor=[1, 1, 1, .08], metallicFactor=0, roughnessFactor=.02))
    corn = lambda q: (q[:, 0] > .85) & (q[:, 1] < .2)
    proxy(od + 'high-poly/high-poly.mhclo', 'ojos', mo, sel=lambda q: ~corn(q)); proxy(od + 'high-poly/high-poly.mhclo', 'cornea', mk, sel=corn)
    def alfa(src, dst): a = Image.open(src).convert('RGBA'); a.resize((1024, 1024), Image.LANCZOS).save(dst, quality=88, method=6, exact=True); return dst
    mm = g.material('pestana', alphaMode='BLEND', doubleSided=True, pbrMetallicRoughness=dict(baseColorFactor=[.05, .035, .03, .72], baseColorTexture=im(alfa(DEB + '/eyelashes/eyelashes03/eyelashes03.png', I('pestana.webp'))), metallicFactor=0, roughnessFactor=.6)); proxy(DEB + '/eyelashes/eyelashes03/eyelashes03.mhclo', 'pestanas', mm)
    cj = DEB + f"/eyebrows/{c['ceja']}/{c['ceja']}"; mj = g.material('ceja', alphaMode='BLEND', doubleSided=True, pbrMetallicRoughness=dict(baseColorTexture=im(alfa(cj + '.png', I('ceja.webp'))), metallicFactor=0, roughnessFactor=.7)); proxy(cj + '.mhclo', 'cejas', mj)
    import glob; di = glob.glob(DEB + '/teeth/teeth_base/*.png') or glob.glob(DEB + '/teeth/materials/*.png'); Image.open(di[0]).convert('RGB').resize((512, 512)).save(I('dientes.webp'), quality=85); md = g.material('dientes', pbrMetallicRoughness=dict(baseColorTexture=im(I('dientes.webp')), metallicFactor=0, roughnessFactor=.25)); proxy(DEB + '/teeth/teeth_base/teeth_base.mhclo', 'dientes', md)
    # --- pelo
    s1 = np.unique(f[gr == 1]); sup = (cKDTree(X[s1]), X[s1], N[s1]); fc = f[gr == 1]; piel.tex_pelo(I('pelo.webp'), sem=c['sem'], rizo=1.2 if 'riz' in c['pelo'] else .5)
    mh = g.material('pelo', alphaMode='MASK', alphaCutoff=.4, doubleSided=True, pbrMetallicRoughness=dict(baseColorTexture=im(I('pelo.webp')), baseColorFactor=[*c['color_pelo'], 1], metallicFactor=0, roughnessFactor=.5))
    cor = np.array([0, tope, cen[2] - .015 * e])
    def flujo(p, n): d = (p - cor) * [1.3, .0, 1.] ; d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-6; d = d + ([0, -.75, 0] if c['pelo'] != 'largo' else np.stack([np.sign(p[:, 0] + 1e-9) * 1.5 * np.exp(-(p[:, 0] / (.05 * e)) ** 2), np.full(len(p), -.55), -.8 * piel.suave(cen[2] + .03 * e, cen[2] + .08 * e, p[:, 2])], 1)); d -= n * (d * n).sum(1, keepdims=True); return d / (np.linalg.norm(d, axis=1, keepdims=True) + 1e-6)
    def alta(p): return np.clip((p[:, 1] - ojo[1]) / (.1 * e), 0, 1)
    EST = {'rizos': dict(n=2300, sep=.0039, largo=lambda p: (.046 + .030 * alta(p)) * e, rizo=(.0062 * e, 30 / e), ancho=.0098 * e, seg=18, flujo=flujo, peso=.24, alza=1.15, caos=.45, aire=.007 * e, cruz=True, sigue=.7),
           'rizos_cortos': dict(n=1500, sep=.0045, largo=lambda p: .032 * e, rizo=(.0055 * e, 34 / e), ancho=.011 * e, seg=8, flujo=flujo, peso=.12, alza=1.1, caos=.4, aire=.004 * e, sigue=.7),
           'corto': dict(n=1500, sep=.0045, largo=lambda p: .042 * e, rizo=(.0025 * e, 16 / e), ancho=.013 * e, seg=7, flujo=flujo, peso=.25, alza=.55, caos=.3, aire=.003 * e),
           'largo': dict(n=1700, sep=.0045, largo=lambda p: (.17 + .06 * alta(p)) * e, rizo=(.006 * e, 10 / e), ancho=.017 * e, seg=15, flujo=flujo, peso=.55, alza=.32, caos=.2, aire=.006 * e)}
    dens = np.zeros(len(X)); dens[s1] = pelo_en(X[s1])
    if c.get('yelmo'):                                         # bajo el casco solo asoma el pelo de los lados y la nuca
        d_ = X[s1] - cen; dens[s1] *= np.degrees(np.arctan2(d_[:, 1], np.hypot(d_[:, 0], d_[:, 2]))) < np.interp(np.degrees(np.arctan2(np.abs(d_[:, 0]), d_[:, 2])), *zip(*[(a, b if a > 58 else -90) for a, b in c['yelmo']]))
    es = dict(EST[c['pelo']])
    if lig: es.update(n=es['n'] // 3, ancho=es['ancho'] * 1.9, seg=max(5, es['seg'] // 2), cruz=False)
    Pq, Nq, Dq = pelo.raices(X, N, fc, dens, es['n'], c['sem'], es['sep'] * e); h = pelo.mechones(Pq, Nq, Dq, es, sup, c['sem']); hw = np.zeros((len(h['v']), len(HUESOS))); hw[:, HUESOS.index('head')] = 1
    if c['pelo'] == 'largo': baja = piel.suave(chy + .02 * e, chy - .10 * e, h['v'][:, 1]) * .6; hw[:, HUESOS.index('head')] = 1 - baja; hw[:, HUESOS.index('spine_03')] = baja
    ex = lambda h: dict(COLOR_0=np.stack([h['az'], h['uv'][:, 1], np.zeros(len(h['az'])), np.ones(len(h['az']))], 1), TANGENT=np.concatenate([h['tan'], np.ones((len(h['tan']), 1))], 1)); g.malla('pelo', h['v'], h['uv'], h['t'], mh, w=hw, n=h['n'], extra=ex(h))
    if c.get('barba'):
        fb_ = lambda p, n: (lambda d: d / np.linalg.norm(d, axis=1, keepdims=True))(np.stack([p[:, 0] * 3 / e, np.full(len(p), -1.), (p[:, 2] - cen[2]) * 1.2 / e], 1)); lar = {'corta': .022, 'espesa': .062, 'larga': .095}[c['barba']]
        big = dict(n=1500 if c['barba'] != 'corta' else 1300, sep=.0030, largo=lambda p: lar * e * (.45 + .75 * np.exp(-(p[:, 0] / (.045 * e)) ** 2) * (p[:, 1] < boc[1] + .004 * e) + .1), rizo=(.0035 * e, 24 / e), ancho=.0085 * e, seg=9, flujo=fb_, peso=.35, alza=.65, caos=.32, aire=.003 * e, atlas=[.25, .3, .25, .2])
        dens = np.zeros(len(X)); dens[s1] = barba_en(X[s1])
        if lig: big.update(n=big['n'] // 2, ancho=big['ancho'] * 1.25, seg=5)
        Pq, Nq, Dq = pelo.raices(X, N, fc, dens, big['n'], c['sem'] + 1, big['sep'] * e); b = pelo.mechones(Pq, Nq, Dq, big, sup, c['sem'] + 2); k = 2 * (big['seg'] + 1); rz = np.repeat(Pq, k, 0); _, j = sup[0].query(rz); j = s1[j]
        mbx = g.material('barba', alphaMode='MASK', alphaCutoff=.4, doubleSided=True, pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), baseColorFactor=[*(np.array(c['color_pelo']) * 1.15), 1], metallicFactor=0, roughnessFactor=.55)); g.j['materials'][mbx]['pbrMetallicRoughness']['baseColorTexture'] = g.j['materials'][mh]['pbrMetallicRoughness']['baseColorTexture']
        g.malla('barba', b['v'], b['uv'], b['t'], mbx, w=hw[:1].repeat(len(b['v']), 0) if c['pelo'] != 'largo' else W[j], n=b['n'], morf={q: (D[q][j], None) for q in D if q.startswith(('boca', 'sonr', 'labios', 'gru'))}, extra=ex(b))
    ropa.exporta(g, prendas, SAL); nt = sum(g.j['accessors'][m['primitives'][0]['indices']]['count'] // 3 for m in g.j['meshes']); g.j['asset']['extras'] = dict(alto=c['alto'], ojo=ojo.round(4).tolist(), nota='interpretación artística')
    g.guarda(f'{SAL}/{id}.glb'); print('boca', boc.round(3), 'ojo', ojo.round(3), 'nariz', nar.round(3)); print(id, 'tri', nt, {m['name']: g.j['accessors'][m['primitives'][0]['indices']]['count'] // 3 for m in g.j['meshes']}, os.path.getsize(f'{SAL}/{id}.glb') // 1024, 'KB', round(time.time() - t0), 's')

def ojo_tex(dst, od):
    a = np.asarray(Image.open(od + 'materials/brown_eye.png').convert('RGB'), float) / 255; H = a.shape[0]; im = Image.fromarray((a * 255).astype(np.uint8)).resize((1024, 1024), Image.LANCZOS); a = np.asarray(im, float) / 255; Y, X = np.mgrid[:1024, :1024] / 1024
    for cx, cy in ((.704, .297), (.290, .709)):
        d = np.hypot(X - cx, Y - cy); ang = np.arctan2(Y - cy, X - cx); ir = d < .118; fib = (np.sin(ang * 61 + np.sin(ang * 7) * 3) * .5 + np.sin(ang * 113 + 2) * .3) * .10; r = d / .118
        col = np.array([.23, .125, .055]) * (1 + fib)[..., None] * (1.35 - .55 * np.abs(r - .55) * 2)[..., None] * (1 - piel.suave(.82, 1, r) * .75)[..., None]; col = col * (1 - np.exp(-((r - .42) / .10) ** 2) * .0)[..., None]; col = np.where((r < .36)[..., None], .012, col); m = piel.suave(1.03, .93, r)[..., None]; a = a * (1 - m) + col * m
    a = np.where(((a.mean(2) > .5))[..., None], a * [.90, .86, .82], a); piel.guarda(a, dst, 92); return True
if __name__ == '__main__':
    for i in [x for x in sys.argv[1:] if x in FICHAS]: construye(i, 'sin_tex' not in sys.argv)
