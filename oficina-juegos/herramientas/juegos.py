# Modelos de los juegos hechos en Blender (bpy). Uso: python herramientas/juegos.py coche|orbita|noche
import bpy, bmesh, math, sys, os
from mathutils import Vector, Matrix
OUT = os.path.join(os.path.dirname(__file__), '../recursos/modelos/')
bpy.ops.wm.read_factory_settings(use_empty=True)
MAT = {}
def mat(n, c=(.8, .8, .8), r=.5, m=0., e=None, cc=0.):
    if n in MAT: return MAT[n]
    M = bpy.data.materials.new(n); M.use_nodes = True; b = M.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = m
    if e: b.inputs['Emission Color'].default_value = (*e, 1); b.inputs['Emission Strength'].default_value = 1
    MAT[n] = M; return M
def obj(n, bm, m, bev=0, seg=2, sub=0, suave=True):
    me = bpy.data.meshes.new(n); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(n, me); bpy.context.collection.objects.link(o); me.materials.append(m)
    if bev: q = o.modifiers.new('b', 'BEVEL'); q.width = bev; q.segments = seg; q.limit_method = 'ANGLE'; q.angle_limit = .6
    if sub: q = o.modifiers.new('s', 'SUBSURF'); q.levels = q.render_levels = sub
    if suave:
        for p in me.polygons: p.use_smooth = True
        if not sub: q = o.modifiers.new('n', 'WEIGHTED_NORMAL'); q.keep_sharp = True
    return o
def caja(n, p, s, m, bev=.01, rot=(0, 0, 0), seg=2):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=s, verts=bm.verts); o = obj(n, bm, m, bev, seg); o.location = p; o.rotation_euler = rot; return o
def cil(n, p, r, h, m, eje='z', seg=32, r2=None, bev=.006):
    bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=h); o = obj(n, bm, m, bev); o.location = p; o.rotation_euler = {'z': (0, 0, 0), 'x': (0, math.pi / 2, 0), 'y': (math.pi / 2, 0, 0)}[eje]; return o
def esf(n, p, r, m, s=(1, 1, 1), seg=32):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=r); o = obj(n, bm, m); o.location = p; o.scale = s; return o
def toro(n, p, R, r, m, eje='z', a=48, b=14):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=a, minor_segments=b, location=p, rotation={'z': (0, 0, 0), 'x': (0, math.pi / 2, 0), 'y': (math.pi / 2, 0, 0)}[eje]); o = bpy.context.object; o.name = n; o.data.materials.append(m); [setattr(f, 'use_smooth', True) for f in o.data.polygons]; return o
def tubo(n, P, r, m, res=8, cierra=False):
    c = bpy.data.curves.new(n, 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 3; c.resolution_u = res; s = c.splines.new('POLY'); s.points.add(len(P) - 1)
    for q, a in zip(s.points, P): q.co = (*a, 1)
    s.use_cyclic_u = cierra; o = bpy.data.objects.new(n, c); bpy.context.collection.objects.link(o); c.materials.append(m); return o
def loft(n, filas, m, sub=2, cierra_ini=True, cierra_fin=True, espejo=True, crease=()):
    bm = bmesh.new(); V = [[bm.verts.new(p) for p in f] for f in filas]
    for a, b in zip(V, V[1:]):
        for i in range(len(a) - 1): bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    o = obj(n, bm, m, 0, 0, 0); o.modifiers.clear()
    if espejo: q = o.modifiers.new('m', 'MIRROR'); q.use_axis = (False, True, False); q.use_clip = True; q.merge_threshold = .002
    q = o.modifiers.new('s', 'SUBSURF'); q.levels = q.render_levels = sub; return o
def aplica(o):
    d = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(d), preserve_all_data_layers=True, depsgraph=d); q = bpy.data.objects.new(o.name, me); q.matrix_world = o.matrix_world.copy(); bpy.context.collection.objects.link(q); bpy.data.objects.remove(o); return q
def junta(nombre, objs, org=(0, 0, 0)):
    objs = [aplica(o) for o in objs]; bpy.context.view_layer.update(); bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.object; o.name = nombre; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); o.data.transform(Matrix.Translation(-Vector(org))); o.location = org; return o
def exporta(f):
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, f), export_format='GLB', export_yup=True, export_apply=True, export_tangents=False, export_texcoords=False); print(f, os.path.getsize(os.path.join(OUT, f)) // 1024, 'KB', sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'))
def corta(o, c):
    q = o.modifiers.new('bo', 'BOOLEAN'); q.operation = 'DIFFERENCE'; q.object = c; q.solver = 'EXACT'

def coche():
    P = mat('pintura', (.6, .05, .03), .28, .35); N = mat('negro', (.012, .012, .014), .45); C = mat('cristal', (.01, .013, .017), .04, .2); L = mat('llanta', (.5, .5, .52), .25, 1.); G = mat('goma', (.015, .015, .016), .88); F = mat('faro', (1, 1, 1), .1, 0, (1, .95, .85)); T = mat('piloto', (.5, 0, 0), .2, 0, (1, .03, .02)); K = mat('carbono', (.02, .02, .024), .3, .3); D = mat('disco', (.35, .34, .33), .35, 1.)
    # carrocería: frente en +x. filas = secciones, puntos desde el centro abajo hasta el centro arriba
    def sec(x, w, zb, zs, zc, zt, inn=.72): return [(x, 0, zb), (x, w * .62, zb), (x, w * .93, zb + .03), (x, w, zb + (zs - zb) * .45), (x, w * .985, zs), (x, w * inn, zc), (x, w * .38, zt), (x, 0, zt)]
    F_ = [sec(2.20, .62, .24, .44, .50, .52), sec(2.17, .74, .19, .48, .55, .575), sec(2.02, .86, .17, .55, .62, .635), sec(1.70, .925, .17, .64, .70, .70), sec(1.30, .945, .17, .72, .765, .765), sec(.85, .93, .17, .755, .815, .825), sec(.35, .925, .17, .765, .85, .86), sec(-.30, .925, .17, .775, .87, .88), sec(-.85, .945, .17, .80, .885, .895), sec(-1.35, .965, .17, .835, .90, .90), sec(-1.80, .945, .20, .845, .90, .905), sec(-2.08, .88, .26, .83, .885, .895), sec(-2.17, .80, .33, .80, .86, .87), sec(-2.18, .70, .40, .72, .76, .77)]
    def tapa(r, k, dx): zc = (r[0][2] + r[-1][2]) / 2; return [(x + dx, y * k, zc + (z - zc) * k) for x, y, z in r]
    F_ = [tapa(F_[0], .02, .015), tapa(F_[0], .55, .014)] + F_ + [tapa(F_[-1], .7, -.004), tapa(F_[-1], .02, -.004)]
    cu = loft('cuerpo', F_, P, 3)
    for x in (1.32, -1.30):
        for s in (1, -1): c = cil('corte', (x, s * .82, .335), .385, .5, N, 'y', 48, bev=0); c.hide_render = True; corta(cu, c)
    objs = []; cu2 = aplica(cu); [bpy.data.objects.remove(o) for o in list(bpy.data.objects) if o.name.startswith('corte')]; objs.append(cu2)
    # cabina de cristal + techo pintado
    def cab(x, w, zb, zt, top): return [(x, w, zb), (x, w * .97, zb + (zt - zb) * .5), (x, top, zt - .02), (x, top * .55, zt + .005), (x, 0, zt + .012)]
    CB = [cab(1.02, .70, .78, .805, .60), cab(.62, .76, .80, .99, .60), cab(.22, .775, .82, 1.17, .585), cab(-.10, .78, .83, 1.235, .575), cab(-.50, .78, .84, 1.235, .565), cab(-.95, .765, .85, 1.13, .55), cab(-1.40, .72, .86, .99, .53), cab(-1.78, .66, .84, .88, .50)]
    objs.append(loft('cabina', CB, C, 3))
    def parche(n, p, w, h, m, rot, off=.006, nx=14, ny=8, red=.45):
        bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=nx, y_segments=ny, size=.5)
        for v in bm.verts:  # esquinas redondeadas
            u, q = v.co.x * 2, v.co.y * 2; v.co.x = u * math.sqrt(1 - q * q * red * .5) * w / 2; v.co.y = q * math.sqrt(1 - u * u * red * .5) * h / 2
        o = obj(n, bm, m); o.location = p; o.rotation_euler = rot; bpy.context.view_layer.update(); q = o.modifiers.new('sw', 'SHRINKWRAP'); q.target = cu2; q.wrap_method = 'NEAREST_SURFACEPOINT'; q.offset = off; return o
    for s in (1, -1):
        # marcos, retrovisores, faldones, faros, pilotos
        m = esf('retro', (.52, s * 1.01, .93), .1, P, (.7, 1.15, .72), 20); objs.append(m); objs.append(caja('brazo', (.52, s * .90, .89), (.05, .16, .03), N, .008))
        objs.append(caja('faldon', (.0, s * .925, .175), (1.95, .07, .085), K, .015)); objs.append(parche('farob', (2.02, s * .66, .55), .13, .42, N, (0, math.pi / 2 - .3, s * .5), .005)); objs.append(parche('faro', (2.04, s * .66, .565), .055, .34, F, (0, math.pi / 2 - .3, s * .5), .012))
        objs.append(parche('pilb', (-2.17, s * .50, .74), .14, .56, N, (0, math.pi / 2, s * -.1), .005)); objs.append(parche('pil', (-2.17, s * .52, .755), .05, .48, T, (0, math.pi / 2, s * -.1), .012)); objs.append(caja('toma', (2.13, s * .60, .335), (.14, .20, .12), N, .03, (0, .1, s * -.3))); objs.append(caja('lama', (2.18, s * .60, .335), (.06, .18, .012), K, .004, (0, .1, s * -.3)))
        objs.append(cil('escape', (-2.19, s * .36, .36), .055, .14, L, 'x', 24)); objs.append(cil('escapei', (-2.22, s * .36, .36), .044, .1, N, 'x', 24)); objs.append(caja('soporte', (-1.88, s * .52, 1.0), (.16, .025, .24), K, .008, (0, -.25, 0))); objs.append(parche('rejl', (-.84, s * .95, .60), .30, .15, N, (math.pi / 2, 0, 0)))
        objs += [parche('pu', (x, s * .94, .53), .008, .50, N, (math.pi / 2, 0, 0), .002, 1, 16, 0) for x in (.66, -.46)] + [parche('mani', (-.30, s * .95, .72), .17, .025, N, (math.pi / 2, 0, 0), .006), parche('pf', (.10, s * .95, .30), 1.12, .008, N, (math.pi / 2, 0, 0), .002, 24, 1, 0)]
    objs += [caja('parri', (2.185, 0, .355), (.07, .78, .14), N, .03), caja('parr2', (2.20, 0, .355), (.06, .70, .010), K, .003), caja('parr3', (2.20, 0, .385), (.06, .68, .010), K, .003), caja('parr4', (2.20, 0, .325), (.06, .68, .010), K, .003), caja('split', (2.02, 0, .165), (.30, 1.30, .020), K, .008), caja('dif', (-2.08, 0, .27), (.26, 1.36, .15), N, .02), caja('aleron', (-1.95, 0, 1.13), (.27, 1.62, .026), K, .010, (0, .10, 0)), parche('barra', (-2.19, 0, .755), .02, .66, T, (0, math.pi / 2, 0), .010), parche('placa', (-2.19, 0, .58), .12, .5, N, (0, math.pi / 2, 0), .008)] + [caja('aleta', (-2.12, y, .235), (.24, .014, .13), K, .003) for y in (-.45, -.15, .15, .45)] + [caja('rej', (1.02 - i * .07, 0, .815), (.022, .62, .012), N, .003) for i in range(4)]
    junta('coche', objs)
    # rueda: llanta de 10 radios con disco y pinza
    R = [toro('g1', (0, 0, 0), .262, .078, G, 'y', 56, 16)]; R[0].scale = (1, 1, 1.35); cx = [tubo('g2', [(math.cos(i / 56 * 2 * math.pi) * .285, 0, math.sin(i / 56 * 2 * math.pi) * .285) for i in range(56)], .048, G, 2, True), cil('hu', (0, -.04, 0), .24, .10, N, 'y', 48, bev=.004), cil('d', (0, .045, 0), .17, .02, D, 'y', 48, bev=.003), cil('b', (0, .125, 0), .045, .03, L, 'y', 24)]
    for i in range(10): a = i / 10 * 2 * math.pi; cx.append(caja('r', (math.cos(a) * .135, .115, math.sin(a) * .135), (.20, .026, .034), L, .008, (0, -a + (.09 if i % 2 else -.09), 0)))
    cx[0].scale = (1, 2.1, 1); cx += [toro('aro', (0, .098, 0), .238, .012, L, 'y', 56, 8), caja('pin', (.13, .05, .02), (.06, .06, .14), mat('pinza', (.8, .4, .02), .4), .01)]; bpy.data.objects.remove(R[0]); junta('rueda', cx); exporta('coche.glb')

def orbita():
    B = mat('casco', (.62, .62, .60), .5, .3); N = mat('oscuro', (.05, .055, .06), .5, .5); O = mat('aviso', (.85, .30, .03), .45, .1); C = mat('cristal', (.01, .02, .03), .05, .1); L = mat('luzc', (1, 1, 1), .2, 0, (.5, .9, 1)); M = mat('metal', (.35, .36, .38), .32, 1.); R = mat('rojo', (.4, 0, 0), .2, 0, (1, .04, .02)); A = mat('oro', (.75, .48, .14), .35, 1.)
    # remolcador, frente en +x
    o = [loft('cab', [[(x, 0, -h), (x, w * .7, -h), (x, w, -h * .4), (x, w, h * .35), (x, w * .72, t), (x, 0, t)] for x, w, h, t in ((2.9, .34, .30, .12), (2.75, .62, .52, .34), (2.2, .95, .72, .78), (1.5, 1.05, .8, .95), (.7, 1.05, .82, .98), (.2, .98, .78, .92))], B, 2)]
    o += [loft('vis', [[(x, w, z0), (x, w * .97, (z0 + z1) / 2), (x, w * .6, z1), (x, 0, z1 + .02)] for x, w, z0, z1 in ((2.80, .52, .20, .24), (2.45, .78, .28, .62), (1.95, .90, .38, .90), (1.45, .84, .55, .99))], C, 2), caja('cuello', (-.1, 0, 0), (.9, 1.5, 1.35), N, .06), caja('cel', (-1.35, 0, 0), (2.1, 1.05, .9), M, .04)]
    for s in (1, -1):
        for k in (1, -1): o += [cil('tq', (-1.3, s * .78, k * .42), .36, 1.7, A if k > 0 else B, 'x', 32, bev=.05), esf('tq1', (-.45, s * .78, k * .42), .36, A if k > 0 else B), esf('tq2', (-2.15, s * .78, k * .42), .36, A if k > 0 else B)] + [toro('ab', (-1.3 + d, s * .78, k * .42), .365, .022, N, 'x', 32, 6) for d in (-.55, 0, .55)]
        o += [tubo('per', [(.1, s * .5, -.7), (-.9, s * 1.6, -.25), (-2.1, s * 1.65, -.1)], .06, M), loft('gon', [[(-1.2 - i * .32, s * (1.72) + r * math.cos(a), r * math.sin(a)) for a in [j / 12 * 2 * math.pi for j in range(13)]] for i, r in enumerate((.16, .30, .37, .38, .36, .30, .26))], B, 1, espejo=False), cil('tob', (-3.28, s * 1.72, 0), .27, .55, N, 'x', 32, .40), cil('tobi', (-3.40, s * 1.72, 0), .23, .5, L, 'x', 32, .33), toro('aa', (-1.9, s * 1.72, 0), .40, .035, O, 'x'), caja('ala', (-1.75, s * 1.15, 0), (.9, .9, .10), N, .03), caja('raya', (1.1, s * 1.045, .1), (1.3, .02, .16), O, .005), cil('rcs', (1.9, s * 1.0, -.35), .07, .2, N, 'y', 16), cil('faro', (2.5, s * .62, -.52), .10, .2, N, 'x', 20), cil('farol', (2.6, s * .62, -.52), .08, .03, L, 'x', 20)]
        # garras
        o += [tubo('gar', [(1.0, s * .55, -.85), (2.2, s * .95, -1.15), (3.3, s * .80, -.95), (3.85, s * .42, -.8)], .075, O), esf('art', (2.2, s * .95, -1.15), .14, N), esf('art2', (3.3, s * .80, -.95), .11, N), caja('pal', (3.92, s * .34, -.79), (.12, .26, .28), N, .03)]
        o += [caja('rad', (-1.2, s * 0 + s * .02, .95 + 0), (1.5, .012, .9), N, .004)] if s > 0 else []
    import random; r = random.Random(4)
    for i in range(46): x = r.uniform(-2.2, -.4); s = r.choice((1, -1)); o.append(caja('g', (x, r.uniform(-.45, .45), s * .47), (r.uniform(.06, .28), r.uniform(.05, .22), r.uniform(.05, .16)), r.choice((M, N, N, B)), .008))
    o += [tubo('ant', [(.4, .5, .9), (.3, .55, 1.7)], .014, M), esf('antb', (.3, .55, 1.72), .035, R, seg=12), cil('disco', (.35, -.45, 1.10), .05, .3, M), cil('disco2', (.35, -.45, 1.28), .06, .12, B, 'z', 32, .34)]
    junta('nave', o)
    # dron
    d = [esf('n', (0, 0, 0), .55, N, (1.2, 1, .8)), toro('t', (0, 0, 0), .72, .09, B, 'z'), cil('ojo0', (.58, 0, 0), .24, .18, M, 'x'), esf('ojo', (.64, 0, 0), .19, R, (.6, 1, 1)), toro('ojr', (.68, 0, 0), .22, .03, O, 'x')]
    for i in range(3): a = math.pi / 3 + i * 2 * math.pi / 3; d += [tubo('br', [(math.cos(a) * .6, math.sin(a) * .6, 0), (math.cos(a) * 1.15, math.sin(a) * 1.15, .22), (math.cos(a) * 1.5 + .35, math.sin(a) * 1.5, 0)], .05, M), caja('al', (math.cos(a) * 1.05, math.sin(a) * 1.05, .1), (.55, .06, .4), B, .02, (0, 0, a)), cil('ca', (math.cos(a) * 1.5 + .45, math.sin(a) * 1.5, 0), .05, .55, N, 'x', 16)]
    junta('dron', d)
    # carga a rescatar y estación
    c = [cil('c', (0, 0, 0), .7, 1.7, B, 'x', 40, bev=.06), toro('c1', (.55, 0, 0), .71, .06, O, 'x'), toro('c2', (-.55, 0, 0), .71, .06, O, 'x'), cil('c3', (.9, 0, 0), .4, .16, N, 'x'), cil('c4', (-.9, 0, 0), .4, .16, N, 'x'), cil('c5', (0, 0, .68), .12, .12, L)] + [caja('cp', (0, math.cos(a) * .73, math.sin(a) * .73), (.8, .12, .12), M, .02, (a, 0, 0)) for a in [i * math.pi / 3 for i in range(6)]]
    junta('carga', c)
    e = [toro('ani', (0, 0, 0), 9, 1.1, B, 'x', 96, 24), toro('ani2', (0, 0, 0), 9, 1.15, N, 'x', 96, 6), cil('eje', (0, 0, 0), 1.7, 12, B, 'x', 48, bev=.12), cil('eje2', (0, 0, 0), 2.1, 3, M, 'x', 48, bev=.1), cil('mue', (6.6, 0, 0), 1.35, 1.4, N, 'x', 40), toro('muel', (7.3, 0, 0), 1.4, .10, L, 'x', 64, 10), cil('muh', (7.32, 0, 0), 1.2, .05, L, 'x', 40, bev=0)] + [cil('ray', (0, math.cos(a) * 4.9, math.sin(a) * 4.9), .45, 7, B, 'z', 24) for a in [i * math.pi / 2 for i in range(4)]]
    for i, q in enumerate(e[-4:]): q.rotation_euler = (math.pi / 2 - i * math.pi / 2, 0, 0) if True else 0; a = i * math.pi / 2; q.rotation_euler = Vector((0, math.cos(a), math.sin(a))).to_track_quat('Z', 'Y').to_euler()
    for i in range(48): a = i / 48 * 2 * math.pi; e.append(caja('ven', (1.08, math.cos(a) * 9, math.sin(a) * 9), (.08, .5, .28), L if i % 3 else N, .02, (a + math.pi / 2, 0, 0)))
    for s in (1, -1): e += [caja('pan', (-5, s * 7.2, 0), (2.6, 9, .06), C, .01), caja('panm', (-5, s * 7.2, 0), (.12, 9.2, .14), M, .01)] + [caja('pl', (-5, s * (3 + k * 1.05), .02), (2.62, .04, .08), A, .004) for k in range(9)] + [caja('gr', (r.uniform(-5, 5), 0, 0), (.2, .2, .2), N, .01)]
    for i in range(70): a = r.uniform(0, 6.28); x = r.uniform(-5.6, 5.4); e.append(caja('g', (x, math.cos(a) * 1.72, math.sin(a) * 1.72), (r.uniform(.2, .9), r.uniform(.15, .6), r.uniform(.15, .4)), r.choice((M, N, B, B)), .02, (a - math.pi / 2, 0, 0)))
    junta('estacion', e)
    # asteroides
    from mathutils import noise
    RO = mat('roca', (.23, .20, .175), .95)
    for k in range(3):
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=5, radius=1); of = Vector((k * 17.3, 5, 2)); cr = [(Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1))).normalized(), r.uniform(.18, .5)) for _ in range(16)]
        for v in bm.verts:
            n = v.co.normalized(); f = 1 + .34 * noise.fractal(n * 1.1 + of, 1, 2, 3) + .11 * noise.fractal(n * 4 + of, .8, 2, 4)
            for c_, R_ in cr:
                d_ = (n - c_).length / R_
                if d_ < 1.25: f += (-.10 * R_ * 2 * (1 - d_ * d_) if d_ < 1 else 0) + .05 * R_ * math.exp(-((d_ - 1) / .13) ** 2)
            v.co = n * f; v.co.x *= 1.25
        obj('roca%d' % k, bm, RO)
    exporta('orbita.glb')

def noche():
    H = mat('hierro', (.42, .44, .42), .55, .4); O = mat('oxido', (.24, .11, .05), .85, .2); C = mat('colchon', (.42, .38, .28), .95); N = mat('negro', (.02, .02, .022), .6); V_ = mat('verde', (.10, .19, .16), .5, .2); W = mat('madera', (.22, .12, .06), .7); X = mat('cristal', (.02, .03, .03), .06); R = mat('rojo', (.45, .03, .02), .4); L = mat('luz', (.9, .8, .4), .3, 0, (1, .75, .3)); Y = mat('cobre', (.75, .36, .14), .3, 1.)
    def malla(n, x, y, z, w, l, t=.05):  # colchón hundido
        bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=16, y_segments=26, size=.5)
        for v in bm.verts: u = v.co.copy(); v.co = Vector((u.x * w, u.y * l, .07 - .045 * math.exp(-(u.x * u.x * 9 + (u.y) ** 2 * 5)) + .008 * math.sin(u.x * 31) * math.sin(u.y * 43)))
        g = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:]); [setattr(v.co, 'z', -.06) for v in g['geom'] if isinstance(v, bmesh.types.BMVert)]; o = obj(n, bm, C, 0); o.location = (x, y, z); return o
    o = [malla('col', 0, 0, .55, .84, 1.9)]
    for s in (1, -1): o += [tubo('lat', [(s * .44, -1, .46), (s * .44, 1, .46)], .02, H)] + [tubo('cab', [(s * .44, k * 1.0, .06), (s * .44, k * 1.0, h)], .018, H) for k, h in ((1, 1.05), (-1, .85))] + [cil('ru', (s * .44, k, .05), .05, .03, N, 'x', 16) for k in (1, -1)]
    for k, h in ((1, 1.05), (-1, .85)): o += [tubo('tr', [(-.44, k, h), (.44, k, h)], .018, H), tubo('tr2', [(-.44, k, .62), (.44, k, .62)], .012, H)] + [tubo('v', [(x, k, .62), (x, k, h)], .008, H) for x in (-.25, 0, .25)]
    junta('cama', o)
    t = [caja('c', (0, 0, .95), (.9, .45, 1.8), V_, .01)] + [caja('p', (s * .225, -.232, .95), (.435, .02, 1.72), V_, .006) for s in (1, -1)] + [caja('m', (s * .05, -.25, 1.0), (.02, .02, .14), H, .004) for s in (1, -1)] + [caja('r', (s * .225, -.244, 1.6 - i * .05), (.26, .006, .014), N, .001) for s in (1, -1) for i in range(4)]
    junta('taquilla', t)
    m = [caja('t', (0, 0, .75), (1.4, .7, .04), W, .006)] + [caja('l', (s * .5, 0, .37), (.38, .64, .72), W, .006) for s in (1, -1)] + [caja('k', (s * .5, -.325, .2 + i * .22), (.34, .02, .19), W, .006) for s in (1, -1) for i in range(3)] + [caja('ti', (s * .5, -.345, .2 + i * .22), (.1, .02, .015), H, .003) for s in (1, -1) for i in range(3)]
    junta('mesa', m)
    w = [toro('ra', (s * .31, .05, .31), .29, .018, N, 'x', 40, 8) for s in (1, -1)] + [toro('rb', (s * .35, .05, .31), .25, .009, H, 'x', 40, 6) for s in (1, -1)] + [caja('as', (0, .02, .5), (.5, .46, .04), N, .015), caja('re', (0, .27, .78), (.48, .03, .5), N, .015, (-.12, 0, 0))] + [tubo('es', [(s * .28, -.32, .12), (s * .28, -.25, .48), (s * .28, .25, .48), (s * .28, .34, 1.02), (s * .28, .46, 1.04)], .013, H) for s in (1, -1)] + [tubo('br', [(s * .28, .25, .72), (s * .28, -.2, .72), (s * .28, -.22, .5)], .013, H) for s in (1, -1)] + [caja('pi', (s * .15, -.42, .12), (.15, .2, .015), N, .004) for s in (1, -1)] + [cil('rq', (s * .28, -.3, .07), .07, .03, N, 'x', 20) for s in (1, -1)] + [tubo('ry', [(s * .31, .05 - math.cos(a) * .28, .31 - math.sin(a) * .28), (s * .31, .05 + math.cos(a) * .28, .31 + math.sin(a) * .28)], .003, H) for s in (1, -1) for a in [i * math.pi / 6 for i in range(6)]]
    junta('silla', w)
    g = [caja('b', (0, 0, .12), (2.2, 1.0, .24), N, .02), cil('mo', (-.35, 0, .72), .42, 1.1, V_, 'x', 40, bev=.04), caja('bl', (.62, 0, .72), (.7, .74, .9), V_, .04), caja('pa', (.62, -.40, .95), (.5, .06, .4), H, .015), cil('es', (.75, .2, 1.45), .06, .7, O), cil('rad', (-.98, 0, .72), .38, .1, N, 'x', 32)] + [toro('al', (-.35 + d, 0, .72), .43, .018, N, 'x', 40, 6) for d in (-.4, -.2, 0, .2, .4)] + [cil('ind', (.46 + i * .16, -.44, 1.03), .05, .02, X, 'y', 24) for i in range(3)] + [caja('pq', (.62, -.44, .87), (.36, .02, .1), N, .004), caja('pal', (.84, -.46, .72), (.05, .12, .22), R, .01, (.5, 0, 0)), tubo('cb', [(-.9, .45, .3), (0, .62, .1), (1.4, .5, .05)], .03, N)]
    junta('generador', g)
    f = [caja('c', (0, 0, 1.45), (.52, .16, .72), H, .012), caja('i', (0, -.075, 1.45), (.44, .02, .62), N, .004)] + [caja('so', (-.14 + (i % 3) * .14, -.09, 1.62 - (i // 3) * .3), (.09, .03, .2), H, .004) for i in range(6)] + [tubo('tu', [(s * .15, 0, 1.8), (s * .15, 0, 2.8)], .02, H) for s in (1, -1)]
    junta('caja', f)
    u = [cil('v', (0, 0, 0), .028, .10, X, 'x', 20), cil('a', (.055, 0, 0), .031, .03, Y, 'x', 20), cil('b', (-.055, 0, 0), .031, .03, Y, 'x', 20), cil('h', (0, 0, 0), .006, .1, L, 'x', 8)]
    junta('fusible', u)
    d = [caja('h', (.5, 0, 1.04), (1.0, .05, 2.06), V_, .006), caja('v', (.5, 0, 1.5), (.28, .056, .5), X, .004), caja('ch', (.5, 0, .22), (.8, .056, .26), H, .004), cil('po', (.9, -.05, 1.0), .03, .06, H, 'y', 16), cil('po2', (.9, .05, 1.0), .03, .06, H, 'y', 16)]
    junta('puerta', d)
    k = [cil('ba', (0, 0, .03), .22, .05, H, 'z', 24), tubo('p', [(0, 0, .05), (0, 0, 1.75)], .012, H), tubo('g', [(-.12, 0, 1.70), (0, 0, 1.76), (.12, 0, 1.70)], .008, H), esf('bo', (.12, 0, 1.52), .07, C, (1, .45, 1.6), 16)]
    junta('gotero', k); exporta('noche.glb')
globals()[sys.argv[1]]()
