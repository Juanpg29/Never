"""Qué lleva cada personaje y de qué está hecho."""
from ropa import *
# nombre: (textura CC0 de ambientCG, tinte lineal, rugosidad, metal, relieve)
MAT = {'t_lana': ('Fabric066', [.50, .385, .26], .95, 0, 1.0), 't_lino': ('Fabric062', [.62, .55, .44], .9, 0, 1), 't_lana_roja': ('Fabric016', [.22, .050, .038], .95, 0, 1), 't_lana_azul': ('Fabric066', [.115, .14, .20], .95, 0, 1), 't_lana_parda': ('Fabric066', [.13, .085, .055], .95, 0, 1), 't_lana_ocre': ('Fabric066', [.25, .145, .06], .95, 0, 1),
 't_cuero': ('Leather037', [.075, .085, .085], .62, 0, 1), 't_cuero_claro': ('Leather023', [.12, .135, .16], .66, 0, 1), 't_purpura': ('Fabric066', [.19, .055, .085], .9, 0, 1), 't_bronce': ('Metal035', [.60, .42, .21], .34, 1, .6), 't_oro': ('Metal035', [.95, .55, .17], .22, 1, .3), 't_escama': None, 't_crin': ('Leather022', [.10, .03, .02], .9, 0, 1)}
def material(g, n, SAL):
    im = lambda p: dict(index=g.imagen(p))
    if n == 't_escama':
        p = SAL + '/escama'
        if not os.path.exists(p + '-orm.webp'): piel.tex_escamas(p)
        return g.material(n, doubleSided=True, pbrMetallicRoughness=dict(baseColorTexture=im(p + '-color.webp'), metallicRoughnessTexture=im(p + '-orm.webp')), normalTexture=im(p + '-normal.webp'))
    tx, col, ru, me, re = MAT[n]; b = f'{SAL}/{tx}'
    if not os.path.exists(b + '-n.webp'):
        import glob; a = lambda k: glob.glob(f'{ACG}{tx}_1K-JPG*_{k}.jpg'); C = np.asarray(Image.open(a('Color')[0]).convert('RGB'), float) / 255; L = C.mean(2, keepdims=True); C = L / L.mean() * .72 if n.startswith(('t_lana', 't_purpura', 't_bronce', 't_oro')) else C / C.mean((0, 1), keepdims=True) * np.clip(C.mean((0, 1), keepdims=True) / C.mean() * .72, 0, 1); piel.guarda(np.broadcast_to(np.clip(C, 0, 1), (*L.shape[:2], 3)), b + '-c.webp', 84); Image.open(a('NormalGL')[0]).convert('RGB').save(b + '-n.webp', quality=86, method=6)
    return g.material(n, doubleSided=n.startswith(('t_lana', 't_lino', 't_purpura')), pbrMetallicRoughness=dict(baseColorTexture=im(b + '-c.webp'), baseColorFactor=[*[min(1, x * 1.35) for x in col], 1], metallicFactor=me, roughnessFactor=ru), normalTexture=dict(**im(b + '-n.webp'), scale=re))
def cubre(q, arriba, abajo, margen=.03, brazo=None):
    """Vértices de piel que la ropa tapa del todo: no se dibujan."""
    X, W, e, J = q['Xc'], q['Wc'], q['e'], q['J']; br = W[:, [H[b] for b in H if b.startswith(('upperarm', 'lowerarm', 'hand', 'index', 'middle', 'ring', 'pinky', 'thumb'))]].sum(1); return (X[:, 1] < arriba - margen * e) & (X[:, 1] > abajo + margen * 2.2 * e) & (br < .35)
def viste(id, c, q):
    e, J = q['e'], q['J']; rod, cad = J[H['calf_l']][1], J[H['thigh_l']][1]; cue = J[H['neck_01']][1]; pr = []
    if id == 'david':
        baj = rod + .035 * e; pr += tunica(q, id, baj, holg=.020, faldon=.42, manga=.55); b, p, d = cinto(q, q['cin'], .034, 't_cuero'); pr += b + sandalias(q) + zurron(q); pr += [capa(q, 't_escama', .0, .72, .017, 'cota', uvm=3.4, mueve=False), casco(q, 't_bronce', lambda a: np.interp(a, [0, 30, 48, 70, 95, 130, 180], [19, 17, 3, -22, -26, -30, -34]), .026)]; return pr, cubre(q, cue - .05 * e, baj)
    if id == 'goliat':
        baj = rod + .10 * e; pr += tunica(q, id, baj, remete=True, holg=.022, faldon=.36, manga=.50, mat='t_lana_parda'); b, _, _ = cinto(q, q['cin'], .05); pr.append(capa(q, 't_escama', .0, .80, .010, 'cota', uvm=3.0, mueve=False)); q['tun'] = q['tun'] + 0; X = q['tun']; c_ = X.mean(1, keepdims=True); d = X - c_; d[..., 1] = 0; q['tun'] = X + d / np.linalg.norm(d, axis=2, keepdims=True) * .024 * e; b, _, _ = cinto(q, q['cin'], .055); pr += b
        for l in 'lr': P = miembro(q, f'upperarm_{l}', f'lowerarm_{l}', .0, .42, 16, 44, .014, [f'upperarm_{l}', f'clavicle_{l}', f'lowerarm_{l}'], abre=.045); pr.append(prenda('hombrera', 't_escama', P, pesos(q, P.reshape(-1, 3), suav=6, f=Rejilla(P).caras()), 3.0, grosor=.004 * e)); pr.append(greba(q, l)); B = miembro(q, f'lowerarm_{l}', f'hand_{l}', .45, .92, 10, 32, .005, [f'lowerarm_{l}']); pr.append(prenda('brazal', 't_cuero', B, pesos(q, B.reshape(-1, 3)), 5, grosor=.004 * e))
        pr.append(casco(q, 't_bronce', lambda a: np.interp(a, [0, 30, 48, 70, 95, 130, 180], [17, 15, 2, -32, -36, -40, -44]))); return pr + sandalias(q), cubre(q, cue - .05 * e, baj)
    if id == 'saul':
        baj = J[H['foot_l']][1] + .05 * e; pr += tunica(q, id, baj, remete=True, holg=.024, faldon=.20, manga=1.35, mat='t_lino', dens=.8); b, _, _ = cinto(q, q['cin'], .06, 't_oro'); pr += b; pr.append(capa(q, 't_purpura', .0, .90, .034, 'manto', hueco=.62, pliegue=.016)); b, _, _ = banda(q, 19, .020, 't_oro', .022); pr.append(b); return pr + sandalias(q), cubre(q, cue - .05 * e, baj)
    if id == 'soldado_a':
        baj = rod + .06 * e; pr += tunica(q, id, baj, remete=True, holg=.022, faldon=.40, manga=.55, mat='t_lana_ocre', dens=.6); b, _, _ = cinto(q, q['cin'], .045); pr += b + [capa(q, 't_cuero', .02, .47, .008, 'coraza', mueve=False), casco(q, 't_cuero_claro', lambda a: np.interp(a, [0, 45, 80, 120, 180], [18, 13, -8, -24, -32]), .012, dens=.7)] + sandalias(q); return pr, cubre(q, cue - .05 * e, baj)
    if id == 'soldado_b':
        baj = rod + .10 * e; pr += tunica(q, id, baj, remete=True, holg=.022, faldon=.40, manga=.45, mat='t_lana_roja', dens=.6); b, _, _ = cinto(q, q['cin'], .05); pr += b + [capa(q, 't_escama', .02, .47, .009, 'coraza', uvm=4, mueve=False)] + plumas(q) + [greba(q, l, dens=.6) for l in 'lr'] + sandalias(q); return pr, cubre(q, cue - .05 * e, baj)
    raise SystemExit('sin vestuario: ' + id)
