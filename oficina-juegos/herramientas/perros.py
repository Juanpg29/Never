"""Lana (rottweiler) y Prada (malinois fawn). Anatomía por campos de distancia, limpieza y esqueleto en Blender (bpy), salida GLB.
   python perros.py <carpeta de salida>"""
import sys, numpy as np, bpy
from skimage.measure import marching_cubes
from mathutils import Vector
SAL = sys.argv[1]
def V(*a): return np.array(a, float)
# f: hacia delante, y: arriba, x: lado. En el juego el frente es -z
def cono(P, a, b, ra, rb, ex=1.0):
    q = P.copy(); q[..., 0] = a[0] + (q[..., 0] - a[0]) / ex if a[0] == b[0] else q[..., 0]
    d = b - a; h = np.clip(((q - a) @ d) / max(d @ d, 1e-9), 0, 1); return np.linalg.norm(q - a - h[..., None] * d, axis=-1) - (ra + (rb - ra) * h)
def elip(P, c, r, R=None):
    q = P - c
    if R is not None: q = q @ R
    k0 = np.linalg.norm(q / r, axis=-1); k1 = np.linalg.norm(q / (r * r), axis=-1); return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25
def giro(rx=0, ry=0, rz=0):
    c, s = np.cos, np.sin; X = np.array([[1,0,0],[0,c(rx),-s(rx)],[0,s(rx),c(rx)]]); Y = np.array([[c(ry),0,s(ry)],[0,1,0],[-s(ry),0,c(ry)]]); Z = np.array([[c(rz),-s(rz),0],[s(rz),c(rz),0],[0,0,1]]); return Z @ Y @ X

def perro(t):
    r = t == 'lana'; m = 1.16 if r else .84  # masa
    # huesos: nombre -> (cabeza, cola, padre). coordenadas x, y, z (z = -frente)
    H = {}
    def h(n, a, b, p=None): H[n] = (V(a[0], a[1], -a[2]), V(b[0], b[1], -b[2]), p)
    lomo = .60 if r else .575; fr = .27 if r else .25; tr = -.29 if r else -.29; ax = .108 if r else .078
    h('pelvis', (0, lomo - .02, tr), (0, lomo, tr + .18)); h('lomo', (0, lomo, tr + .18), (0, lomo + .005, fr - .12), 'pelvis'); h('pecho', (0, lomo + .005, fr - .12), (0, lomo + .03, fr + .04), 'lomo')
    cab = (0, lomo + (.195 if r else .27), fr + (.165 if r else .15)); h('cuello', (0, lomo + .03, fr + .04), cab, 'pecho'); h('cabeza', cab, (0, cab[1] - .035, cab[2] + (.215 if r else .225)), 'cuello')
    h('mandibula', (0, cab[1] - .035, cab[2] + .035), (0, cab[1] - .062, cab[2] + (.19 if r else .205)), 'cabeza')
    cb = (0, lomo - .012, tr - .085); L = .095
    pts = [cb]; 
    for i in range(4): a = (-.9 - .12 * i if r else -1.15 + .16 * i); pts.append((0, pts[-1][1] + np.sin(a) * L, pts[-1][2] - np.cos(a) * L))
    for i in range(4): h(f'cola{i}', pts[i], pts[i + 1], f'cola{i-1}' if i else 'pelvis')
    for s, k in ((-1, 'I'), (1, 'D')):
        x = s * ax; h('hombro' + k, (x, lomo - .10, fr + .02), (x, lomo - .235, fr - .065), 'pecho'); h('codo' + k, (x, lomo - .235, fr - .065), (x, .135, fr - .045), 'hombro' + k); h('mano' + k, (x, .135, fr - .045), (x, .022, fr + .012), 'codo' + k)
        x2 = s * (ax - .004); h('cadera' + k, (x2, lomo - .055, tr - .005), (x2, .345, tr + .085), 'pelvis'); h('rodilla' + k, (x2, .345, tr + .085), (x2, .172, tr - .105), 'cadera' + k); h('pie' + k, (x2, .172, tr - .105), (x2, .022, tr - .06), 'rodilla' + k)
        ox = .072 if r else .043; oy = cab[1] + (.060 if r else .062); oz = cab[2] + (.03 if r else .012)
        h('oreja' + k, (s * ox, oy, oz), (s * (ox + (.045 if r else .018)), oy - (.055 if r else -.10), oz + (.012 if r else -.004)), 'cabeza')
    N = list(H); P0 = []
    def add(hu, f, k=.03): P0.append((N.index(hu), f, k))
    A = lambda n: H[n][0]; B = lambda n: H[n][1]
    c = lambda hu, a, b, ra, rb, k=.03, ex=1.0: add(hu, (lambda P: cono(P, V(*a) if not isinstance(a, np.ndarray) else a, V(*b) if not isinstance(b, np.ndarray) else b, ra, rb, ex)), k)
    e = lambda hu, ce, ra, k=.03, R=None: add(hu, (lambda P: elip(P, V(ce[0], ce[1], -ce[2]), V(*ra), R)), k)
    # tronco: caja torácica profunda, vientre recogido, grupa
    e('pecho', (0, lomo - .085, fr - .07), (.128 * m ** .6, .172 if r else .158, .205), .05); e('lomo', (0, lomo - .055, -.02), (.112 * m ** .6, .125 if r else .105, .21), .06); e('pelvis', (0, lomo - .055, tr + .01), (.108 * m ** .6, .115 if r else .10, .145), .06)
    e('pecho', (0, lomo - .115, fr + .075), (.085 * m, .10, .075), .05); e('pecho', (0, lomo + .005, fr - .03), (.06 * m, .055, .12), .05)
    # cuello y cabeza
    c('cuello', A('cuello') + V(0, -.05, .01), B('cuello') + V(0, -.015, .015), .112 * m, (.092 if r else .073 * m ** .7), .06); c('cuello', A('cuello') + V(0, -.12, -.03), B('cuello') + V(0, -.045, -.0), .075 * m, .05 * m, .05)
    q = cab; w = 1.2 if r else .86
    e('cabeza', (0, q[1] + .018, q[2] + .03), (.078 * w, .078 if r else .06, .092 if r else .085), .03); 
    for s in (-1, 1): e('cabeza', (s * .043 * w, q[1] - .012, q[2] + .04), (.042 * w, .046, .062), .03); e('cabeza', (s * .033 * w, q[1] + .036, q[2] + .078), (.024, .016, .026), .02)
    mo = q[2] + (.196 if r else .222); my = q[1] - (.022 if r else .024)
    c('cabeza', V(0, q[1] - .008, -(q[2] + .085)), V(0, my + (.004 if r else 0), -(mo - .026)), .050 * w, (.040 if r else .034) * w ** .5, .03); 
    for s in (-1, 1): c('cabeza', V(s * .024 * w, q[1] - .030, -(q[2] + .09)), V(s * .019 * w, my - .017, -(mo - .030)), .030 * w, .024 * w, .018)
    tr_y = my + (.022 if r else .016); e('cabeza', (0, tr_y, mo - .002), (.021 if r else .017, .0145, .014), .005)
    for s in (-1, 1): e('cabeza', (s * (.0105 if r else .0085), tr_y + .001, mo + .009), (.0052, .0042, .006), .002)
    c('mandibula', V(0, q[1] - .050, -(q[2] + .045)), V(0, my - .038, -(mo - .040)), .030 * w, .017 * w, .012)
    # orejas
    for s, k in ((-1, 'I'), (1, 'D')):
        a, b = A('oreja' + k), B('oreja' + k)
        if r: e('oreja' + k, ((a[0] + b[0]) / 2 + s * .004, (a[1] + b[1]) / 2, -(a[2] + b[2]) / 2), (.0095, .056, .042), .010, giro(0, s * .25, s * .55)); e('oreja' + k, (a[0] + s * .004, a[1] + .002, -a[2] ), (.022, .011, .03), .014, giro(0, 0, -s * .35))
        else:
            d = b - a
            for i in range(9): u = i / 8; p = a + d * (u * 1.0 - .05); w_ = .031 * (1 - u) ** .72 + .0035; e('oreja' + k, (p[0], p[1], -p[2]), (w_, .015, .0085 + .006 * (1 - u)), .012, giro(-.15, s * -.55, 0))
        # patas
        x = s
        c('hombro' + k, A('hombro' + k) + V(0, .05, .035), B('hombro' + k), .072 * m, .048 * m, .05); c('codo' + k, A('codo' + k), B('codo' + k), .042 * m, .025 * m ** .7, .03); c('mano' + k, A('mano' + k), B('mano' + k) + V(0, .018, .012), .0255 * m ** .7, .024 * m ** .6, .02)
        p = B('mano' + k)
        for j in range(4): dx = (j - 1.5) * .0165 * m ** .5; c('mano' + k, V(p[0] + dx * .8, .034, p[2] - .004), V(p[0] + dx * 1.15, .017, p[2] - (.042 if j in (1, 2) else .032)), .0165 * m ** .5, .0135 * m ** .5, .008)
        c('cadera' + k, A('cadera' + k) + V(0, .0, .01), B('cadera' + k), .098 * m, .058 * m, .05); c('cadera' + k, A('cadera' + k) + V(0, -.02, .055), B('cadera' + k) + V(0, .0, .04), .062 * m, .044 * m, .05); c('rodilla' + k, A('rodilla' + k), B('rodilla' + k), .052 * m, .023 * m ** .6, .03); c('pie' + k, A('pie' + k), B('pie' + k) + V(0, .02, .008), .0235 * m ** .6, .0215 * m ** .6, .015)
        p = B('pie' + k)
        for j in range(4): dx = (j - 1.5) * .015 * m ** .5; c('pie' + k, V(p[0] + dx * .8, .032, p[2] - .002), V(p[0] + dx * 1.12, .016, p[2] - (.040 if j in (1, 2) else .031)), .0155 * m ** .5, .0125 * m ** .5, .008)
    rc = [.030, .025, .021, .016, .009] if r else [.030, .034, .033, .026, .010]
    for i in range(4): c(f'cola{i}', A(f'cola{i}'), B(f'cola{i}'), rc[i], rc[i + 1], .02)
    # campo y malla
    lo = V(-.26, -.008, -(mo + .04)); hi = V(.26, cab[1] + .20, -(pts[-1][2] - .05)); pa = .0052; n = np.ceil((hi - lo) / pa).astype(int) + 1; G = np.stack(np.meshgrid(*[lo[i] + np.arange(n[i]) * pa for i in range(3)], indexing='ij'), -1).astype(np.float32); F = np.full(n, 1., np.float32)
    for _, f, k in P0: F = smin(F, f(G).astype(np.float32), k)
    F = np.maximum(F, .004 - G[..., 1]); v, tri, _, _ = marching_cubes(F, 0, spacing=(pa,) * 3); v += lo
    # Blender: suaviza y reduce
    bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new(t); me.from_pydata(v.tolist(), [], tri[:, ::-1].tolist()); ob = bpy.data.objects.new(t, me); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    md = ob.modifiers.new('s', 'SMOOTH'); md.factor = .5; md.iterations = 3; bpy.ops.object.modifier_apply(modifier='s'); md = ob.modifiers.new('d', 'DECIMATE'); md.ratio = 17000 / len(me.polygons); bpy.ops.object.modifier_apply(modifier='d')
    if sum(p.normal.dot(p.center - Vector((0, .5, 0))) for p in me.polygons) < 0: me.flip_normals()
    for p in me.polygons: p.use_smooth = True
    X = np.array([w.co for w in me.vertices]); NO = np.array([w.normal for w in me.vertices])
    # pesos por cercanía a la primitiva de cada hueso
    D = np.full((len(X), len(N)), 9.)
    for i, f, k in P0: D[:, i] = np.minimum(D[:, i], f(X))
    W = np.exp(-(D - D.min(1, keepdims=True)) / .016); W[:, [N.index(b) for b in N if b.endswith('I')]] *= (X[:, 0] < .012)[:, None]; W[:, [N.index(b) for b in N if b.endswith('D')]] *= (X[:, 0] > -.012)[:, None]
    o = np.argsort(-W, 1)[:, 4:]; np.put_along_axis(W, o, 0, 1); W /= W.sum(1, keepdims=True)
    # manto
    x, y, z = X[:, 0], X[:, 1], -X[:, 2]; ss = lambda a, b, t_: (lambda u: u * u * (3 - 2 * u))(np.clip((t_ - a) / (b - a), 0, 1)); mix = lambda a, b, w_: a * (1 - w_[:, None]) + b * w_[:, None]; bola = lambda c0, r0, bl=.012: 1 - ss(r0 - bl, r0 + bl, np.linalg.norm((X * V(1, 1, -1) - V(*c0)), axis=1)); own = np.argmin(D, 1); es = lambda *b: np.isin(own, [N.index(q_) for q_ in b]).astype(float); ru = np.random.default_rng(3).normal(0, .006, len(X))
    if r:
        neg = V(.0125, .011, .0105); fu = V(.27, .105, .032); C = np.tile(neg, (len(X), 1)); w_ = np.zeros(len(X))
        for s in (-1, 1): w_ = np.maximum(w_, bola((s * .038, q[1] + .062, q[2] + .098), .0145, .006)); w_ = np.maximum(w_, bola((s * .052, q[1] - .040, q[2] + .075), .030)); w_ = np.maximum(w_, es('cabeza', 'mandibula') * ss(q[2] + .055, q[2] + .09, z) * (1 - ss(my + .000, my + .018, y + .25 * (.03 - np.abs(x)) + ru * .4))); w_ = np.maximum(w_, bola((s * .052, lomo - .15, fr + .125), .045, .015))
        pat = es('codoI', 'codoD', 'manoI', 'manoD') * (1 - ss(.20, .27, y + ru)); ptr = es('rodillaI', 'rodillaD', 'pieI', 'pieD') * (1 - ss(.19, .30, y + ru + .35 * (z - tr))); w_ = np.maximum.reduce([w_, pat, ptr, bola((0, lomo - .07, tr - .15), .05, .015)]); C = mix(C, fu, w_)
        w_ = es('manoI', 'manoD', 'pieI', 'pieD') * (1 - ss(.018, .034, y)); C = mix(C, neg * 1.4, w_ * .6)
    else:
        fa = V(.40, .205, .085); osc = V(.018, .014, .012); cla = V(.55, .36, .20); C = np.tile(fa, (len(X), 1)); vi = ss(-.2, -.8, NO[:, 1]) * (1 - es('cabeza', 'mandibula')); C = mix(C, cla, vi * .7); C = mix(C, cla, (es('codoI', 'codoD', 'rodillaI', 'rodillaD', 'pieI', 'pieD') * .35))
        lomo_ = ss(.35, .95, NO[:, 1]) * es('pecho', 'lomo', 'pelvis', 'cuello'); C = mix(C, osc, lomo_ * .42); cola = es('cola2', 'cola3') * ss(-.62, -.72, z); C = mix(C, osc, np.clip(cola, 0, 1))
        cz = np.linalg.norm((X * V(1, 1, -1) - V(0, my, mo - .035)) * V(1, 1, .72), axis=1); mask = (1 - ss(.075, .135, cz + ru)) * es('cabeza', 'mandibula'); 
        for s in (-1, 1): mask = np.maximum(mask, bola((s * .036, q[1] + .033, q[2] + .09), .024, .012))
        C = mix(C, osc, np.clip(mask, 0, 1)); C = mix(C, osc, es('orejaI', 'orejaD') * .85)
    tru = bola((0, tr_y, mo + .002), .0225 if r else .019, .003); C = mix(C, V(.016, .015, .017), tru)
    boca = (1 - ss(.0, .0045, np.abs(D[:, N.index('cabeza')] - D[:, N.index('mandibula')]))) * (z > q[2] + .075); C = mix(C, V(.012, .007, .007), boca)
    largo = np.ones(len(X)) * (1 - tru) * (1 - boca); largo *= 1 - .75 * ss(q[2] + .06, q[2] + .13, z) * es('cabeza', 'mandibula'); largo *= 1 - .6 * es('manoI', 'manoD', 'pieI', 'pieD', 'orejaI', 'orejaD'); 
    if not r: largo *= 1 + .9 * es('cola0', 'cola1', 'cola2', 'cola3') + .6 * es('cuello')
    ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.concatenate([np.clip(C, 0, 1), np.clip(largo / 2, 0, 1)[:, None]], 1).astype(np.float32).ravel()); me.color_attributes.active_color = ca; me.color_attributes.render_color_index = 0
    mt = bpy.data.materials.new('manto'); me.materials.append(mt); mt.use_nodes = True; nt = mt.node_tree; vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Color'; bs = [k for k in nt.nodes if k.type == 'BSDF_PRINCIPLED'][0]; nt.links.new(vc.outputs[0], bs.inputs['Base Color']); nt.links.new(vc.outputs[1], bs.inputs['Alpha'])
    # esqueleto sin giro en reposo: en el juego cada hueso parte de la identidad
    ar = bpy.data.armatures.new('esq'); ao = bpy.data.objects.new('esq', ar); bpy.context.scene.collection.objects.link(ao); bpy.context.view_layer.objects.active = ao; bpy.ops.object.mode_set(mode='EDIT')
    for nme, (a, b, p) in H.items(): eb = ar.edit_bones.new(nme); eb.head = a; eb.tail = Vector(a) + Vector((0, .05, 0)); eb.roll = 0; eb.parent = ar.edit_bones[p] if p else None
    bpy.ops.object.mode_set(mode='OBJECT'); ob.parent = ao; ob.modifiers.new('a', 'ARMATURE').object = ao
    for i, nme in enumerate(N):
        g = ob.vertex_groups.new(name=nme)
        for j in np.flatnonzero(W[:, i] > .004): g.add([int(j)], float(W[j, i]), 'REPLACE')
    exo, ey = (.040, q[1] + .036) if r else (.0325, q[1] + .026); lz = np.linspace(q[2] + .02, q[2] + .2, 400); co = np.stack([np.full(400, exo), np.full(400, ey), -lz], 1); fv = np.full(400, 1.)
    for _, f, k in P0: fv = smin(fv, f(co), k)
    ez = lz[np.argmax(fv > 0)]; ao['ojo'] = [exo, ey, float(-(ez - .0068))]; ao['radio'] = .0125; ao['trufa'] = [0, tr_y, -(mo + .008)]; ao['puntas'] = [float(k) for nme in ('manoI', 'manoD', 'pieI', 'pieD') for k in H[nme][1]]
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.export_scene.gltf(filepath=f'{SAL}/{t}.glb', export_format='GLB', export_yup=False, export_extras=True, export_animations=False, export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_influence_nb=4)
    print(t, len(me.vertices), len(me.polygons), N)
for t in sys.argv[2:] or ('lana', 'prada'): perro(t)
