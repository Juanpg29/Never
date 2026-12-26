"""Prendas cortadas sobre el cuerpo de cada persona y simuladas con el solucionador de tela de Blender (choque con el cuerpo, gravedad y holgura).
Se simulan en postura relajada; ajuste.a_base las lleva después a la postura base. Metros, y arriba, la persona mira a -z."""
import numpy as np, bpy, bmesh, base, ajuste
from mathutils import Vector
from scipy.spatial import cKDTree
b2 = lambda p: (float(p[0]), -float(p[2]), float(p[1]))   # juego -> Blender
j2 = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1)  # Blender -> juego
TELA = dict(  # masa, tensión, flexión, amortiguación
  algodon=(.18, 14, .25, 6), mezclilla=(.42, 40, 3.5, 12), ripstop=(.24, 25, 1.1, 8), punto=(.32, 7, .5, 8), lana=(.5, 28, 5, 14), cuero=(.7, 60, 12, 18))
def objeto(nombre, v, f, uv=None):
    me = bpy.data.meshes.new(nombre); me.from_pydata([b2(p) for p in v], [], [list(q) for q in f]); o = bpy.data.objects.new(nombre, me); bpy.context.scene.collection.objects.link(o)
    if uv is not None: l = me.uv_layers.new(name='uv'); l.data.foreach_set('uv', np.asarray(uv, np.float32).ravel())
    return o
def cuerpo_quads():
    m = base.malla_mh(); k = (m['fv'] < 13380).all(1); fv, ft = m['fv'][k], m['ft'][k]; return fv, m['vt'][ft]
def recortar(v, W, P, A, pieza, q):
    """Quita del cuerpo lo que la prenda no cubre, con cortes planos limpios en cuello, puños, cintura y bajos."""
    fv, uv = cuerpo_quads(); d = W.argmax(1); arm = np.isin(d, [4, 5, 6, 7, 8, 9]) | (d >= 16); leg = np.isin(d, [10, 11, 12, 13, 14, 15]); R = lambda i: (A[i] @ np.append(P[i], 1))[:3]
    sup = pieza == 'arriba'; k = np.ones(len(fv), bool); mano = np.isin(d, [6, 9]) | (d >= 16)
    if not sup: k &= ~arm[fv].any(1)
    else: k &= ~np.isin(d, [11, 12, 14, 15])[fv].any(1)
    k &= ~(W[:, 3] > .98)[fv].all(1); fv, uv = fv[k], uv[k]; o = objeto(pieza, v, fv, uv.reshape(-1, 2)); bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); [bm.verts.remove(x) for x in [x for x in bm.verts if not x.link_faces]]; bm.verts.ensure_lookup_table()
    vi = bm.verts.layers.int.new('id'); 
    for x in bm.verts: x[vi] = 0
    T = cKDTree(v)
    def corte(p, n, caras): g = [x for x in caras]; ge = list({e for x in g for e in x.edges} | {y for x in g for y in x.verts}) + g; bmesh.ops.bisect_plane(bm, geom=ge, plane_co=b2(p), plane_no=b2(n), clear_outer=True, dist=1e-5)
    dom = lambda x: d[T.query(np.array([[c.co.x, c.co.z, -c.co.y] for c in x.verts]).mean(0))[1]]
    if sup:
        cu = R(3) + [0, q.get('cuello', -.03), 0]; corte(cu, [0, 1, -q.get('escote', .35)], [x for x in bm.faces if dom(x) in (2, 3)]); y = R(10)[1] - q.get('largo', .06); corte([0, y, 0], [0, -1, 0], [x for x in bm.faces if dom(x) in (0, 1, 10, 13)])
        for b in (4, 7): m, c = R(b + 2), R(b + 1); t = q.get('manga', .97); s = m if t > .5 else c; a, z = (c, m) if t > .5 else (R(b), c); tt = t if t > .5 else t * 2; e = a + (z - a) * tt; corte(e, z - a, [x for x in bm.faces if dom(x) in (b, b + 1, b + 2) or dom(x) >= 16 and (dom(x) >= 31) == (b == 7)])
    else: corte([0, R(10)[1] + q.get('cintura', .1), 0], [0, 1, 0], list(bm.faces)); corte([0, R(12)[1] + q.get('bajo', .0), 0], [0, -1, 0], list(bm.faces))
    bmesh.ops.delete(bm, geom=[x for x in bm.verts if not x.link_faces], context='VERTS'); return o, bm, R
def puente(v, W):
    """La prenda salva los huecos del tronco: envolvente suave por delante y por detrás, sin el relieve del cuerpo."""
    k = np.flatnonzero((W[:, 1] + W[:, 2] > .55) & (W[:, 16:].sum(1) < .01)); X = v[k]; T = cKDTree(X[:, :2]); o = v.copy(); zm = np.median(X[:, 2])
    for s in (1, -1):
        m = (X[:, 2] - zm) * s > .02; Y = X[m]; T = cKDTree(Y[:, :2]); L = T.query_ball_point(Y[:, :2], .10); h = Y[:, 2] * s
        e = np.array([np.max(h[l] - .32 * np.hypot(*(Y[l, :2] - p[:2]).T)) for p, l in zip(Y, L)]); D = [np.exp(-((Y[l, :2] - p[:2]) ** 2).sum(1) / (2 * .026 ** 2)) for p, l in zip(Y, L)]
        for _ in range(2): e = np.maximum(np.array([(e[l] * d).sum() / d.sum() for l, d in zip(L, D)]), h * 0 + e - .004)
        lado = np.clip((np.abs(Y[:, 2] - zm) - .02) / .05, 0, 1); o[k[m], 2] = s * (h + (np.maximum(e, h - .006) - h) * lado)
    return o
def lazos(bm):
    E = {e for e in bm.edges if len(e.link_faces) == 1}; L = []
    while E:
        e = E.pop(); g = [e]; cola = list(e.verts)
        while cola:
            x = cola.pop()
            for f in [f for f in x.link_edges if f in E]: E.discard(f); g.append(f); cola += list(f.verts)
        L.append(g)
    return L
def prenda(v, W, P, A, pieza, q, colisionan=(), cuadros=46):
    """q: tela, holgura (m), sobra (fracción de tela extra), cuello, largo, manga, solapa, grosor. Devuelve malla fina en reposo (v, caras, uv por esquina, borde)."""
    v = puente(v, W) if pieza == 'arriba' else v; o, bm, R = recortar(v, W, P, A, pieza, q); hol = q.get('holgura', .014); bm.normal_update()
    # patrón: la tela no copia cada músculo. Se alisa el corte y se separa del cuerpo antes de soltarla
    arb = cKDTree(v); ntri = cuerpo_quads()[0]; Nb = np.zeros_like(v); fn = np.cross(v[ntri[:, 2]] - v[ntri[:, 0]], v[ntri[:, 3]] - v[ntri[:, 1]]); [np.add.at(Nb, ntri[:, i], fn) for i in range(4)]; Nb /= np.maximum(np.linalg.norm(Nb, axis=1, keepdims=True), 1e-12); lib = [x for x in bm.verts if not any(len(e.link_faces) == 1 for e in x.link_edges)]
    for r in range(q.get('alisado', 14)):
        bmesh.ops.smooth_vert(bm, verts=lib, factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        if r % 3 == 2: X = j2(np.array([x.co for x in bm.verts])); X, _ = separar(X, v, Nb, arb, .002); [setattr(x, 'co', Vector(b2(p))) for x, p in zip(bm.verts, X)]
    bm.normal_update(); sup = pieza == 'arriba'
    br = abs(R(5)[0]); q0 = q.get('brazo', .55)  # la manga lleva menos holgura que el tronco
    for x in bm.verts: x.co += x.normal * hol * (1 - (1 - q0) * float(np.clip((abs(x.co.x) - br) / .09, 0, 1)) * sup)
    uvl = bm.loops.layers.uv.active; extra = bm.verts.layers.float.new('extra')
    hj = bm.verts.layers.float.new('hoja'); hoja = []
    def extruir(lz, fn, n, caras=None):
        for i in range(n):
            r = bmesh.ops.extrude_edge_only(bm, edges=lz); vs = [g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)]; nl = [g for g in r['geom'] if isinstance(g, bmesh.types.BMEdge) and len(g.link_faces) == 1]
            c = sum((x.co for x in vs), Vector()) / len(vs)
            for x in vs: x[extra] = 1
            if caras is not None: caras += [g for g in r['geom'] if isinstance(g, bmesh.types.BMFace)]
            for f in {f for g in nl for f in g.link_faces}:  # la tela añadida continúa la textura del borde
                for l in f.loops:
                    if l.vert in vs:
                        m = [k for k in f.loops if k.vert not in vs and k.vert in [e.other_vert(l.vert) for e in l.vert.link_edges]]
                        if m: l[uvl].uv = m[0][uvl].uv + Vector((0, -.012 if (l.vert.co - c).z < 9 else 0))
            for x in vs: x.co += fn(x, c, i)
            lz = nl
        return lz
    for lz in lazos(bm):
        for _ in range(8):  # borde de corte limpio: se suaviza a lo largo del propio lazo
            nu = {}
            for e in lz:
                for x in e.verts: y = e.other_vert(x); t = nu.setdefault(x, [Vector(), 0]); t[0] += y.co; t[1] += 1
            for x, (t, n) in nu.items():
                if n == 2: x.co = x.co.lerp(t / n, .5)
        c = sum((e.verts[0].co for e in lz), Vector()) / len(lz); yc = c.z; ax = abs(c.x)
        if sup and ax < .1 and yc > R(2)[1]:  # cuello
            s = q.get('solapa', 0); h = q.get('alto_cuello', .012); ang = lambda x: abs(np.arctan2(x.co.x - c.x, x.co.y - c.y))  # 0 = delante
            def f(x, c, i): rad = Vector((x.co.x - c.x, x.co.y - c.y, 0)).normalized(); ab = max(0, 1 - ang(x) / .5) * (s > 0); return Vector((0, 0, h / 2 * (1 - .45 * ab))) - rad * h * .16
            lz = extruir(lz, f, 2)
            if s:  # cuello camisero: pie abotonado y hoja que cae abierta por delante
                def g(x, c, i): rad = Vector((x.co.x - c.x, x.co.y - c.y, 0)).normalized(); pico = np.exp(-((ang(x) - .42) / .3) ** 2); return rad * .008 + Vector((0, 0, .001)) if i == 0 else rad * (.010 + .004 * pico) + Vector((0, 0, -s * (.40 + .16 * pico)))
                lz2 = extruir(lz, g, 3, hoja); ab = [y for y in hoja if y.is_valid and abs(y.calc_center_median().x - c.x) < .012 and y.calc_center_median().y > c.y]; hoja = [y for y in hoja if y not in ab]
                for y in hoja:
                    for x in y.verts: x[hj] = 1. if all(k in hoja for k in x.link_faces) else .5
                bmesh.ops.delete(bm, geom=ab, context='FACES'); hoja = [y for y in hoja if y.is_valid]
                bmesh.ops.split(bm, geom=hoja); hoja = [y for y in bm.faces if all(x[hj] > .4 for x in y.verts)]; bmesh.ops.reverse_faces(bm, faces=hoja)  # la cara vista de la hoja es la de fuera
        elif sup and ax < .1 and q.get('faldon', 0): n = max(2, round(q['faldon'] / .035)); extruir(lz, lambda x, c, i: Vector((0, 0, -q['faldon'] / n)) + Vector((x.co.x - c.x, x.co.y - c.y, 0)).normalized() * q.get('vuelo', .004), n)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4]); bm.to_mesh(o.data); bm.free(); me = o.data; o.modifiers.new('s', 'SUBSURF').levels = 1; bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier='s'); me = o.data
    co = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', co); G = j2(co.reshape(-1, 3)); HJ = np.zeros(len(me.vertices), np.float32); me.attributes['hoja'].data.foreach_get('value', HJ); g = o.vertex_groups.new(name='pin')
    if sup: cuello = R(3)[1] + q.get('cuello', -.03); cb = {}; [cb.__setitem__(k, cb.get(k, 0) + 1) for p in me.polygons for k in p.edge_keys]; bo = np.array(sorted({x for k, n in cb.items() if n == 1 for x in k})); bo = bo[(np.abs(G[bo, 0]) < .13) & (G[bo, 1] > R(2)[1])]; w = np.maximum(np.clip((G[:, 1] - cuello + .035) / .03, 0, 1) * (np.abs(G[:, 0]) < .11), np.clip((.05 - cKDTree(G[bo]).query(G)[0]) / .03, 0, 1) if len(bo) else 0); pun = [R(5) + (R(6) - R(5)) * q.get('manga', .97), R(8) + (R(9) - R(8)) * q.get('manga', .97)] if q.get('manga', .97) > .5 and q.get('puno', 1) else []
    else: w = np.clip((G[:, 1] - R(10)[1] - q.get('cintura', .1) + .035) / .03, 0, 1); pun = [R(12) + [0, q.get('bajo', 0), 0], R(15) + [0, q.get('bajo', 0), 0]] if q.get('puno', 0) else []
    for p in pun: w = np.maximum(w, np.clip((.05 - np.linalg.norm(G - p, axis=1) + .022) / .02, 0, 1))
    for i in np.flatnonzero(w > .01): g.add([int(i)], float(w[i]), 'REPLACE')
    cuerpo = objeto('cuerpo_' + pieza, v, cuerpo_quads()[0]); O = [cuerpo] + [objeto('c', a, f) for a, f in colisionan]
    for x in O: x.modifiers.new('c', 'COLLISION'); x.collision.thickness_outer = .0035; x.collision.cloth_friction = 12; x.collision.damping = .6
    m = o.modifiers.new('t', 'CLOTH'); s, k = m.settings, m.collision_settings; ma, te, fl, am = TELA[q.get('tela', 'algodon')]; s.quality = 7; s.mass = ma * .5; s.tension_stiffness = s.compression_stiffness = te; s.shear_stiffness = te * .4; s.bending_stiffness = fl; s.tension_damping = s.compression_damping = am; s.air_damping = 1.5; s.vertex_group_mass = 'pin'; s.pin_stiffness = 1.2; s.shrink_min = -q.get('sobra', .05); k.collision_quality = 3; k.distance_min = .0035; k.use_self_collision = bool(q.get('auto', 0)); k.self_distance_min = .004
    sc = bpy.context.scene; sc.frame_start = 1; sc.frame_end = cuadros; m.point_cache.frame_start = 1; m.point_cache.frame_end = cuadros
    for i in range(1, cuadros + 1): sc.frame_set(i)
    ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = ev.to_mesh(); n = len(me.vertices); co = np.zeros(n * 3); me.vertices.foreach_get('co', co); V = j2(co.reshape(-1, 3)); F = np.array([list(p.vertices) for p in me.polygons]); U = np.zeros(len(me.loops) * 2); me.uv_layers[0].data.foreach_get('uv', U); U = U.reshape(-1, 4, 2)
    if HJ.max() > .5:  # la hoja del cuello descansa sobre la prenda, no dentro
        cu = np.flatnonzero(HJ < .05); T3 = np.concatenate([[p[0], p[i], p[i + 1]] for p in F for i in range(1, len(p) - 1)]).reshape(-1, 3); n = np.zeros_like(V); fn = np.cross(V[T3[:, 1]] - V[T3[:, 0]], V[T3[:, 2]] - V[T3[:, 0]]); [np.add.at(n, T3[:, i], fn) for i in range(3)]; n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12); bajo = cu[V[cu, 1] < np.quantile(V[HJ > .5, 1], .97)]; ar = cKDTree(V[bajo]); h = np.flatnonzero(HJ > .05)
        for _ in range(4): _, i = ar.query(V[h]); i = bajo[i]; s_ = ((V[h] - V[i]) * n[i]).sum(1); d_ = .010 * np.clip(HJ[h] * 1.6, 0, 1); k_ = s_ < d_; V[h[k_]] += n[i][k_] * (d_ - s_)[k_][:, None]
    ev.to_mesh_clear(); [bpy.data.objects.remove(x) for x in O + [o]]; return dict(v=V, f=F, uv=U, tela=q.get('tela', 'algodon'), pieza=pieza, q=q)
def planchar(V, F, vueltas=22):
    """Alisa solo donde la tela quedó arrugada sobre sí misma (codo, axila, ingle, cintura): ahí el relieve horneado sería ruido."""
    F = np.asarray(F); n = len(V); E = np.unique(np.sort(np.concatenate([F[:, [i, (i + 1) % F.shape[1]]] for i in range(F.shape[1])]), 1), axis=0); E = E[E[:, 0] != E[:, 1]]; g = np.maximum(np.bincount(E.ravel(), minlength=n), 1)[:, None]
    def med(x): o = np.zeros_like(x); np.add.at(o, E[:, 0], x[E[:, 1]]); np.add.at(o, E[:, 1], x[E[:, 0]]); return o / g
    ed = np.concatenate([F[:, [i, (i + 1) % F.shape[1]]] for i in range(F.shape[1])]); k, c = np.unique(np.sort(ed, 1), axis=0, return_counts=True); borde = np.zeros(n, bool); borde[k[c == 1].ravel()] = True; V = V.astype(float).copy(); total = 0
    for _ in range(3):
        fn = np.cross(V[F[:, 2]] - V[F[:, 0]], V[F[:, -1]] - V[F[:, 1]]); N = np.zeros_like(V); [np.add.at(N, F[:, i], fn) for i in range(F.shape[1])]; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12); L = N
        for _ in range(3): L = med(L)
        r = np.clip((.80 - np.linalg.norm(L, axis=1)) / .22, 0, 1)[:, None]; total = max(total, int((r > .3).sum()))
        for _ in range(4): r = np.maximum(r, med(r) * 1.05)
        r = np.clip(r, 0, 1) * (~borde)[:, None]
        for _ in range(vueltas): V += (med(V) - V) * r * .7
    return V, total
def separar(V, v_piel, N_piel, arb, d):
    """Última garantía contra la piel atravesada: empuja hacia fuera lo que quede a menos de d."""
    for _ in range(3): _, i = arb.query(V); s = ((V - v_piel[i]) * N_piel[i]).sum(1); m = s < d; V[m] += N_piel[i][m] * (d - s)[m][:, None]
    return V, int(m.sum())
