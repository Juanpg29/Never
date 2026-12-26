"""Une prendas y equipo en una sola malla con un atlas: retopología, UV, horneado de normales, color de tejido, costuras, desgaste y zonas de suciedad."""
import numpy as np, bpy, bmesh, math
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.spatial import cKDTree
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates
import ajuste, equipo
from ruido import fbm, celdas, raster, dilatar, alisar
from piel import srgb
MATERIAL = dict(algodon=0, mezclilla=1, ripstop=2, punto=3, lana=4, cuero=5, goma=6, metal=7)
u = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-12)
def normales(v, f):
    f = np.asarray(f); k = np.cross(v[f[:, 2]] - v[f[:, 0]], v[f[:, 3]] - v[f[:, 1]]) if f.shape[1] == 4 else np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); n = np.zeros_like(v, dtype=float); [np.add.at(n, f[:, i], k) for i in range(f.shape[1])]; return u(n)
def _obj(v, f, uv=None):
    me = bpy.data.meshes.new('p'); me.from_pydata(np.asarray(v, float).tolist(), [], [list(dict.fromkeys(q)) for q in np.asarray(f).tolist()]); o = bpy.data.objects.new('p', me); bpy.context.scene.collection.objects.link(o)
    if uv is not None: l = me.uv_layers.new(name='uv'); l.data.foreach_set('uv', np.asarray(uv, np.float32).ravel())
    bpy.context.view_layer.objects.active = o; [x.select_set(x == o) for x in bpy.context.scene.objects]; return o
def _lee(o):
    me = o.data; me.calc_loop_triangles(); v = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', v); t = np.array([list(x.vertices) for x in me.loop_triangles]); l = np.array([list(x.loops) for x in me.loop_triangles]); U = np.zeros(len(me.loops) * 2); me.uv_layers[0].data.foreach_get('uv', U) if me.uv_layers else None; return v.reshape(-1, 3), t, U.reshape(-1, 2)[l]
def empacar(vt, ft, asp=1.0, margen=.004, escala=None):
    """Empaqueta islas UV conservando su densidad relativa. ft: caras a vt. Devuelve uv por esquina en 0..1."""
    ft = np.asarray(ft); o = _obj(np.zeros((ft.size, 3)) + np.arange(ft.size)[:, None], np.arange(ft.size).reshape(ft.shape), vt[ft].reshape(-1, 2) / [asp, 1]); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    bm = bmesh.from_edit_mesh(o.data); bm.verts.ensure_lookup_table(); bmesh.update_edit_mesh(o.data); bpy.context.scene.tool_settings.use_uv_select_sync = True
    # las caras separadas perderían la isla: se sueldan por identificador de textura antes de empaquetar
    bpy.ops.object.mode_set(mode='OBJECT'); bpy.data.objects.remove(o); us, inv = np.unique(ft, return_inverse=True); inv = inv.reshape(ft.shape); rng = np.random.default_rng(0); P = np.concatenate([vt[us], rng.random((len(us), 1)) * 1e-3], 1); o = _obj(P, inv, vt[ft].reshape(-1, 2) / [asp, 1])
    if len(o.data.loops) != ft.size: raise RuntimeError('caras degeneradas en el empaquetado')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, margin=margen, shape_method='CONCAVE', margin_method='FRACTION'); bpy.ops.object.mode_set(mode='OBJECT'); U = np.zeros(ft.size * 2); o.data.uv_layers[0].data.foreach_get('uv', U); bpy.data.objects.remove(o); return None, U.reshape(ft.shape + (2,))
def reducir(v, f, uv, n, tri=False):
    o = _obj(v, f, uv); k = 2 if np.asarray(f).shape[1] == 4 else 1; r = min(1, n / (len(f) * k))
    if r < 1: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = r; m.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d')
    R = _lee(o); bpy.data.objects.remove(o); return R
def desplegar(v, f, ang=62):
    o = _obj(v, f); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(ang), island_margin=.003, area_weight=.4); bpy.ops.object.mode_set(mode='OBJECT'); R = _lee(o); bpy.data.objects.remove(o); return R
def sin_agujas(v, f, uv):
    """Triángulos que la simplificación estira de una punta a otra de la textura: pasan a ser islas propias con su tamaño real."""
    L = np.linalg.norm(v[f] - v[np.roll(f, -1, 1)], axis=2).max(1); D = np.linalg.norm(uv - np.roll(uv, -1, 1), axis=2).max(1); k = D / np.maximum(L, 1e-5); m = np.flatnonzero(k > 4 * np.median(k)); uv = uv.copy(); g = np.median(k)
    for i in m: a, b, c = v[f[i]]; e = b - a; l = max(np.linalg.norm(e), 1e-6); e = e / l; h = c - a; x = h @ e; y = max(np.linalg.norm(h - x * e), 1e-5); uv[i] = uv[i, 0] + np.array([[0, 0], [l, 0], [x, y]]) * g
    return uv
def area_uv(v, f, uv): a = np.linalg.norm(np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), axis=1).sum(); e = uv[:, 1] - uv[:, 0]; g = uv[:, 2] - uv[:, 0]; return a, np.abs(e[:, 0] * g[:, 1] - e[:, 1] * g[:, 0]).sum()

def pieza(v, f, uv=None, tris=4000, mat='algodon', color=(.2, .2, .2), W=None, campo=None, dens=1.0, detalles=(), costura=0, doble=False, nombre=''):
    """Prepara una pieza: baja resolución con UV y función de normal de alta resolución."""
    v = np.asarray(v, float); lv, lf, lu = reducir(v, f, uv, tris)
    if uv is None: lv, lf, lu = desplegar(lv, lf)
    else: lu = sin_agujas(lv, lf, lu)
    if campo is None:
        hv, hf = v, np.asarray(f); t = np.concatenate([hf[:, [0, 1, 2]], hf[:, [0, 2, 3]]]) if hf.shape[1] == 4 else hf; hn = normales(hv, hf); b = np.array([(1, 0, 0), (0, 1, 0), (0, 0, 1), (.5, .5, 0), (0, .5, .5), (.5, 0, .5), (.34, .33, .33)]); D = np.einsum('kq,tqd->tkd', b, hv[t]).reshape(-1, 3); Dn = u(np.einsum('kq,tqd->tkd', b, hn[t]).reshape(-1, 3)); arb = cKDTree(D)
        def nf(P, k=6, guia=None):
            d, i = arb.query(P, k=k, workers=-1); w = 1 / (d + 6e-4) ** 2
            if guia is None: return u((Dn[i] * w[..., None]).sum(1))
            c = (Dn[i] * guia[:, None]).sum(2); w = w * alisar(.15, .5, c); s = (Dn[i] * w[..., None]).sum(1); a = np.linalg.norm(s, axis=1) / np.maximum(w.sum(1), 1e-9); q = alisar(.6, .9, a)[:, None] * (w.sum(1) > 1e-6)[:, None]; return u(u(s) * q + guia * (1 - q))
    else: nf = lambda P: equipo.grad(campo['campo'], campo['lo'], campo['paso'], P, .8); 
    nb = nf if campo is None else (lambda P: equipo.grad(campo['base'], campo['lo'], campo['paso'], P, 1.6))
    a, b = area_uv(lv, lf, lu); lu = lu * math.sqrt(a / max(b, 1e-9)) * dens
    return dict(v=lv, f=lf, uv=lu, nf=nf, nb=nb, mat=MATERIAL[mat], tela=mat, color=np.array(color, float), W=W, costura=costura, detalles=detalles, doble=doble, nombre=nombre, alta=len(f) * (2 if np.asarray(f).shape[1] == 4 else 1))

def unir(piezas, W46):
    """Atlas común. Devuelve malla soldada por (vértice, uv) y datos para hornear."""
    vt, ft, b = [], [], 0; ox = 0
    for p in piezas:  # suelda las esquinas que comparten vértice y uv
        c = np.concatenate([p['f'].reshape(-1, 1), np.round(p['uv'].reshape(-1, 2), 6)], 1); _, i, inv = np.unique(c, axis=0, return_index=True, return_inverse=True); p['i'] = p['f'].reshape(-1)[i]; p['fw'] = inv.reshape(-1, 3); q = p['uv'].reshape(-1, 2)[i]; q = q - q.min(0) + [ox, 0]; ox = q[:, 0].max() + .02; vt.append(q); ft.append(p['fw'] + b); b += len(i)
    vt = np.concatenate(vt); ft = np.concatenate(ft); ok = (ft[:, 0] != ft[:, 1]) & (ft[:, 1] != ft[:, 2]) & (ft[:, 0] != ft[:, 2]); ft = ft[ok]; de = np.concatenate([np.full(len(p['fw']), k) for k, p in enumerate(piezas)])[ok]; _, uv = empacar(vt, ft, 1.0, .0025); U = np.zeros((len(vt), 2)); U[ft.ravel()] = uv.reshape(-1, 2); U[:, 1] = 1 - U[:, 1]
    V = np.concatenate([p['v'][p['i']] for p in piezas]); N = np.concatenate([p['nb'](p['v'][p['i']]) for p in piezas]); K = np.concatenate([np.full(len(p['i']), k) for k, p in enumerate(piezas)]); Wt = np.concatenate([W46(p, p['v'][p['i']]) for p in piezas]); return dict(v=V, n=N, uv=U, f=ft, de=de, pz=K, W=Wt)
def oclusion(V, N, mallas, rayos=40, lejos=.28):
    T = [BVHTree.FromPolygons(np.asarray(v, float).tolist(), np.asarray(f).tolist()) for v, f in mallas]; i = np.arange(rayos); z = np.sqrt((i + .5) / rayos); r = np.sqrt(1 - z * z); a = i * 2.39996; D = np.stack([np.cos(a) * r, np.sin(a) * r, z], 1); P, inv = np.unique(np.round(V, 4), axis=0, return_inverse=True); inv = inv.ravel(); Nn = np.zeros_like(P); np.add.at(Nn, inv, N); Nn = u(Nn); o = np.zeros(len(P)); h = np.where(np.abs(Nn[:, :1]) < .9, [[1., 0, 0]], [[0, 1., 0]]); A = u(np.cross(h, Nn)); B = np.cross(Nn, A)
    for k in range(len(P)):
        R = D[:, :1] * A[k] + D[:, 1:2] * B[k] + D[:, 2:] * Nn[k]; s = Vector(P[k] + Nn[k] * .003); c = 0
        for d in R:
            q = min((t.ray_cast(s, d, lejos)[3] or lejos) for t in T); c += min(1, q / lejos) ** .6
        o[k] = c / rayos
    return o[inv]
def costuras_y_bolsillos(p, P, dist, frente):
    """Altura en metros de costuras, tapetas, bolsillos y botones sobre la prenda; también devuelve máscara de botón y de hilo."""
    h = np.zeros(len(P)); bot = np.zeros(len(P)); hilo = np.zeros(len(P)); x, y, z = P.T
    if p['costura']:
        s = p['costura'] * np.prod([alisar(.018, .045, np.abs(y - d['y'])) for d in p['detalles'] if d['t'] == 'liso'] or [np.ones(len(y))], axis=0); h -= np.exp(-(dist / .0009) ** 2) * .0011 * s; h += alisar(.0075, .0062, dist) * .0004 * s; pu = np.abs(dist - .0046) < .0007; r = (np.sin((x + y + z) * 2 * np.pi / .0034) > -.35); hilo = np.maximum(hilo, pu * r * s); h += pu * r * .0005 * s - pu * (1 - r) * .0003 * s
    def rect(c, m, r=.006): q = np.stack([np.abs(x - c[0]) - m[0] + r, np.abs(y - c[1]) - m[1] + r], 1); return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r
    for d in p['detalles']:
        t = d['t']; cara = frente > .15 if d.get('cara', 1) > 0 else frente < -.15
        if t == 'tapeta': w = np.abs(x - d.get('x', 0)); on = cara & (y > d['y0']) & (y < d['y1']); a = d.get('ancho', .016); h += on * alisar(a + .0006, a - .0006, w) * .0011; l = on & (np.abs(w - a + .0035) < .0006) & (np.sin(y * 2 * np.pi / .0034) > -.35); hilo = np.maximum(hilo, l); yy = (y - d['y1'] + .02) / d.get('paso', .085); r = np.hypot(w, (yy - np.round(yy)) * d.get('paso', .085)); b = on & (r < .0062) & (np.round(yy) <= 0); bot = np.maximum(bot, b); h += np.where(b, .0013 - .0007 * (r < .0035) - .0006 * (np.abs(np.hypot(w - .0013, (yy - np.round(yy)) * d.get('paso', .085))) < .0008), 0)
        if t == 'cierre': w = np.abs(x - d.get('x', 0)); on = cara & (y > d['y0']) & (y < d['y1']); h += on * (alisar(.019, .0175, w) * .0009 - alisar(.0052, .0045, w) * .0014); di = on & (w < .0032) & (np.sin(y * 2 * np.pi / .0036) > -.1); h += di * .0011; bot = np.maximum(bot, di * .99); l = on & (np.abs(w - .0145) < .0006) & (np.sin(y * 2 * np.pi / .0034) > -.35); hilo = np.maximum(hilo, l)
        if t == 'bolsillo':
            q = rect(d['c'], d['m']); on = cara * (np.abs(P[:, 0] - d['c'][0]) < .2); h += on * alisar(.0005, -.0005, q) * .0013; l = on & (np.abs(q + .0035) < .0006) & (np.sin((x + y) * 2 * np.pi / .0034) > -.35); hilo = np.maximum(hilo, l)
            if d.get('tapa'): q = rect([d['c'][0], d['c'][1] + d['m'][1] - d['tapa'] * .5], [d['m'][0] + .003, d['tapa'] * .5]); h += on * alisar(.0005, -.0005, q) * .0014; r = np.hypot(x - d['c'][0], y - d['c'][1] - d['m'][1] + d['tapa'] * .72); b = on & (r < .006); bot = np.maximum(bot, b); h += b * .001
        if t == 'linea': q = np.abs(y - d['y']); on = np.ones(len(x), bool); h += -np.exp(-(q / .0009) ** 2) * .0008; l = (np.abs(q - .003) < .0006) & (np.sin(np.arctan2(x, z) * .14 * 2 * np.pi / .0034) > -.35); hilo = np.maximum(hilo, l)
        if t == 'canale': on = (y > d['y0']) & (y < d['y1']); h += on * (np.sin(np.arctan2(x, z) * d.get('n', 110)) * .0007)
    return h, bot, hilo
def hornear(M, piezas, T=2048, ocl=None, semilla=0):
    """Texturas: color (alfa = metal/hilo no usado), normal, y mapa con oclusión, rugosidad y exposición al roce."""
    at = np.concatenate([M['v'], M['n'], ocl[:, None]], 1).astype(np.float64); R = raster(M['uv'].astype(np.float64), M['f'], at, T, T); m = R[..., -1] > .5; idx = np.flatnonzero(m.ravel()); X = R.reshape(-1, R.shape[-1])[idx].astype(np.float64); pz = np.zeros((T, T), np.float32); pz = raster(M['uv'].astype(np.float64), M['f'], M['pz'][:, None].astype(np.float64), T, T)[..., 0]; kp = np.round(pz.ravel()[idx]).astype(int); P, Nl, oc = X[:, :3], u(X[:, 3:6]), X[:, 6]
    esc = np.linalg.norm(np.roll(R[..., :3], -1, 1) - np.roll(R[..., :3], 1, 1), axis=2) / 2; ed = distance_transform_edt(m).ravel()[idx]; mm = np.median(esc.ravel()[idx]); dist = ed * mm; col = np.zeros((len(P), 3)); rug = np.zeros(len(P)); h = np.zeros(len(P)); Nh = np.zeros_like(P); roce = np.zeros(len(P)); Pn = P * 100 + semilla
    n1 = fbm(Pn, .09, 4, 81) - .5; n2 = fbm(Pn, .7, 3, 82) - .5; n3 = fbm(Pn, 3.5, 3, 83) - .5
    for k, p in enumerate(piezas):
        s = np.flatnonzero(kp == k)
        if not len(s): continue
        Nh[s] = p['nf'](P[s], guia=Nl[s]) if p['nf'].__name__ == 'nf' else p['nf'](P[s]); hh, bot, hilo = costuras_y_bolsillos(p, P[s], dist[s], -Nl[s][:, 2]); h[s] += hh; c = np.repeat(p['color'][None], len(s), 0) * (1 + .16 * n1[s] + .07 * n2[s] + .05 * n3[s])[:, None]; t = p['tela']; r = dict(algodon=.86, mezclilla=.8, ripstop=.72, punto=.92, lana=.95, cuero=.46, goma=.62, metal=.34)[t]
        cv = np.clip(-(Nh[s] * Nl[s]).sum(1) + 1, 0, 1); des = np.clip(.5 + 2.2 * n2[s] + 1.2 * n1[s], 0, 1)
        if t == 'mezclilla': lav = .5 * np.clip(alisar(.3, 1, oc[s]) * (.62 + .12 * des) * (.55 + .9 * np.exp(-((P[s][:, 1] - .62) / .22) ** 2)), 0, 1); c = c * (1 - .55 * lav[:, None]) + lav[:, None] * .55 * np.array([.30, .36, .43]) * (p['color'].mean() / .07) ** .4; bo = alisar(.004, .001, dist[s]) * p['costura']; c = c * (1 + .5 * bo[:, None])
        elif t in ('cuero', 'goma'): ro = alisar(.72, 1, oc[s]) * alisar(.5, .9, des); c = c * (1 + .22 * ro[:, None] * (t == 'cuero')); r = r + .16 * n2[s] + .12 * ro
        else: c = c * (1 + .16 * alisar(.7, 1, oc[s])[:, None] * des[:, None])
        hc = np.array(p.get('hilo', p['color'] * 1.5 + .02)) if t != 'mezclilla' else np.array([.34, .19, .07]); c = c * (1 - .75 * hilo[:, None]) + hc * .75 * hilo[:, None]; bc = np.array(p.get('boton', (.06, .05, .045))); bm = bot > .3; c[bm] = bc; rr = np.full(len(s), 1.0) * r; rr[bm] = .38; col[s] = c * (1 - .35 * np.clip(-hh / .0009, 0, 1))[:, None]; rug[s] = rr; roce[s] = np.clip(alisar(.6, 1, oc[s]) * (.5 + n2[s] + .6 * n3[s]) + .25, 0, 1)
    # base tangente igual que la que usará el motor (derivadas de posición y uv)
    G = np.zeros((T, T, 3)); G.reshape(-1, 3)[idx] = P; ok = m & np.roll(m, 1, 0) & np.roll(m, -1, 0) & np.roll(m, 1, 1) & np.roll(m, -1, 1); Tu = (np.roll(G, -1, 1) - np.roll(G, 1, 1)).reshape(-1, 3)[idx] / 2; Tv = -(np.roll(G, -1, 0) - np.roll(G, 1, 0)).reshape(-1, 3)[idx] / 2; o = ok.ravel()[idx]; A = np.zeros((T, T), np.float32); A.ravel()[idx] = h; dx = ((np.roll(A, -1, 1) - np.roll(A, 1, 1)) / 2).ravel()[idx]; dy = (-(np.roll(A, -1, 0) - np.roll(A, 1, 0)) / 2).ravel()[idx]
    lu, lv = np.maximum(np.linalg.norm(Tu, axis=1), 1e-5), np.maximum(np.linalg.norm(Tv, axis=1), 1e-5); t1 = u(Tu - (Tu * Nl).sum(1, keepdims=True) * Nl); t2 = u(Tv - (Tv * Nl).sum(1, keepdims=True) * Nl); n = np.stack([(Nh * t1).sum(1), (Nh * t2).sum(1), np.maximum((Nh * Nl).sum(1), .25)], 1); n[~o] = [0, 0, 1]; n = u(n); n[:, 0] -= np.where(o, dx / lu, 0); n[:, 1] -= np.where(o, dy / lv, 0); n = u(n)
    u8 = lambda x: (np.clip(x, 0, 1) * 255 + .5).astype(np.uint8); f = lambda x: (lambda B: (B.__setitem__(m, x), dilatar(B, m, 0))[1])(np.zeros((T, T, 3), np.float32)); return dict(color=u8(f(srgb(col))), normal=u8(f(n * .5 + .5)), orm=u8(f(np.stack([oc, rug, roce], 1))), uso=float(m.mean()))
