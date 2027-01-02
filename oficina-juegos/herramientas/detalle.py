"""Piezas de detalle para oficina.py (se ejecuta dentro de su espacio de nombres): tela simulada en Blender, piedra, corteza, tejidos y objetos."""
from mathutils import noise
def _objeto(v, f):
    me = bpy.data.meshes.new('c'); me.from_pydata([tuple(map(float, x)) for x in v], [], f); ob = bpy.data.objects.new('c', me); bpy.context.scene.collection.objects.link(ob); return ob
def simula(v, f, n=24, presion=0., g=0., rig=15., dobla=.5, masa=.3, fijos=None, choques=(), dist=.012):
    """simulación de tela de Blender; devuelve los vértices en reposo"""
    sc = bpy.context.scene; sc.gravity = (0, g, 0); sc.frame_start = 1; sc.frame_end = n; ob = _objeto(v, f); cs = []
    for cv, cf in choques: c = _objeto(cv, cf); c.modifiers.new('k', 'COLLISION'); c.collision.thickness_outer = dist; c.collision.cloth_friction = 12; cs.append(c)
    m = ob.modifiers.new('t', 'CLOTH'); s = m.settings; s.quality = 8; s.mass = masa; s.tension_stiffness = s.compression_stiffness = rig; s.shear_stiffness = rig * .4; s.bending_stiffness = dobla; s.air_damping = 2; m.point_cache.frame_start = 1; m.point_cache.frame_end = n
    if presion: s.use_pressure = True; s.uniform_pressure_force = presion
    if fijos is not None: q = ob.vertex_groups.new(name='p'); q.add([int(i) for i in fijos], 1, 'REPLACE'); s.vertex_group_mass = 'p'
    m.collision_settings.use_collision = bool(cs); m.collision_settings.distance_min = dist; m.collision_settings.collision_quality = 4
    for i in range(1, n + 1): sc.frame_set(i)
    e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()); o = np.empty(len(v) * 3, np.float32); e.data.vertices.foreach_get('co', o); [bpy.data.objects.remove(x) for x in [ob] + cs]; return o.reshape(-1, 3).astype(float)
def tubo(p, r, mat, n=6, cerrado=True):
    """cordón que sigue una lista de puntos"""
    p = np.asarray(p, float); k = len(p); t = np.roll(p, -1, 0) - np.roll(p, 1, 0)
    if not cerrado: t[0] = p[1] - p[0]; t[-1] = p[-1] - p[-2]
    t /= np.linalg.norm(t, axis=1)[:, None] + 1e-9; u = np.cross(t, (0, 1, 0)); m = np.linalg.norm(u, axis=1) < .2; u[m] = np.cross(t[m], (1, 0, 0)); u /= np.linalg.norm(u, axis=1)[:, None]; w = np.cross(u, t); v = np.concatenate([p + r * (math.cos(a) * u + math.sin(a) * w) for a in np.arange(n) / n * math.tau]); f = [[a * k + i, a * k + (i + 1) % k, (a + 1) % n * k + (i + 1) % k, (a + 1) % n * k + i] for i in range(k if cerrado else k - 1) for a in range(n)]; malla(tr(v), f, mat, True)
MOLDE = {}
def _almohada(n, s):
    """dos telas cosidas por el borde e infladas: salen los pliegues de las esquinas"""
    r = random.Random(s); ix = {}; v = []; f = []
    for c in (0, 1):
        for i in range(n + 1):
            for j in range(n + 1):
                b = i in (0, n) or j in (0, n)
                if b and c: ix[c, i, j] = ix[0, i, j]; continue
                x, z = i / n * 2 - 1, j / n * 2 - 1; ix[c, i, j] = len(v); v.append((x * .5, (0 if b else (1 - 2 * c) * (.03 + .03 * (1 - x * x) * (1 - z * z) + r.uniform(0, .006))), z * .5))
        for i in range(n):
            for j in range(n): q = [ix[c, i, j], ix[c, i, j + 1], ix[c, i + 1, j + 1], ix[c, i + 1, j]]; f.append(q if c == 0 else q[::-1])
    a = [ix[0, i, 0] for i in range(n)] + [ix[0, n, j] for j in range(n)] + [ix[0, i, n] for i in range(n, 0, -1)] + [ix[0, 0, j] for j in range(n, 0, -1)]; o = simula(v, f, 26, presion=5., rig=22, dobla=.15); o -= (o.max(0) + o.min(0)) / 2; o /= np.ptp(o, 0); return o, f, a
def _bloque(nx, ny, nz, px, py, pz):
    """cojín de asiento: caja de tela con costura arriba y abajo, inflada"""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bm.free(); v = []; f = []; ix = {}
    def w(i, j, k):
        if (i, j, k) not in ix:
            p = Vector((i / nx - .5, j / ny - .5, k / nz - .5)); q = p.copy(); ex, ez = abs(p.x) * 2, abs(p.z) * 2; c = max(0, ex + ez - 1.72); q.x -= math.copysign(c * .16, p.x) * (ex > .86); q.z -= math.copysign(c * .16, p.z) * (ez > .86); ix[i, j, k] = len(v); v.append((q.x * px, q.y * py, q.z * pz))
        return ix[i, j, k]
    for i in range(nx):
        for k in range(nz): f.append([w(i, ny, k), w(i, ny, k + 1), w(i + 1, ny, k + 1), w(i + 1, ny, k)]); f.append([w(i, 0, k), w(i + 1, 0, k), w(i + 1, 0, k + 1), w(i, 0, k + 1)])
    for j in range(ny):
        for i in range(nx): f.append([w(i, j, 0), w(i, j + 1, 0), w(i + 1, j + 1, 0), w(i + 1, j, 0)]); f.append([w(i, j, nz), w(i + 1, j, nz), w(i + 1, j + 1, nz), w(i, j + 1, nz)])
        for k in range(nz): f.append([w(0, j, k), w(0, j, k + 1), w(0, j + 1, k + 1), w(0, j + 1, k)]); f.append([w(nx, j, k), w(nx, j + 1, k), w(nx, j + 1, k + 1), w(nx, j, k + 1)])
    o = simula(v, f, 18, presion=1.1 if px / pz > 2 else 1.9, rig=60, dobla=4.); o -= (o.max(0) + o.min(0)) / 2; o /= np.ptp(o, 0); an = [[w(i, j, 0) for i in range(nx)] + [w(nx, j, k) for k in range(nz)] + [w(i, j, nz) for i in range(nx, 0, -1)] + [w(0, j, k) for k in range(nz, 0, -1)] for j in (ny, 0)]; return o, f, an
def _pone(o, f, rs, c, t, rot, mat, cordon, gr):
    M = np.array(Matrix.Rotation(rot[1], 3, 'Y') @ Matrix.Rotation(rot[0], 3, 'X') @ Matrix.Rotation(rot[2], 3, 'Z')); v = (o * np.array(t)) @ M.T + np.array(c); malla(tr(v), f, mat, True)
    if cordon: [tubo(v[r], gr, cordon, 5) for r in rs]
def almohada(c, t, mat, rx=0, ry=0, rz=0, cordon=None, n=16):
    """c centro, t (ancho, grosor, alto). El grosor es el eje y local"""
    k = rnd.randrange(3); o, f, a = MOLDE.setdefault(('a', n, k), None) or MOLDE.__setitem__(('a', n, k), _almohada(n, k)) or MOLDE['a', n, k]; _pone(o, f, [a], c, t, (rx, ry, rz), mat, cordon, .006)
def asiento(c, t, mat, rx=0, ry=0, rz=0, cordon=None, hunde=0., n=(12, 3, 12)):
    k = ('b', n, round(t[0] / t[2], 1)); 
    if k not in MOLDE: MOLDE[k] = _bloque(*n, t[0], t[1], t[2])
    o, f, an = MOLDE[k]; o = o.copy(); b = (1 - 4 * o[:, 0] ** 2).clip(0) * (1 - 4 * o[:, 2] ** 2).clip(0); o[:, 1] -= np.where(o[:, 1] > 0, hunde * b, 0); _pone(o, f, an, c, t, (rx, ry, rz), mat, cordon, .007)
def _rueda(n, f): return [[i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k] for i in range(f) for k in range(n)]
def bloque_piedra(cx, cy, cz, sx, sy, sz, mat, cortes=2, tosca=.010, red=.10):
    """piedra labrada a mano: cantos gastados y caras irregulares"""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2); bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=cortes, use_grid_fill=True); d = Vector((rnd.uniform(0, 90), rnd.uniform(0, 90), rnd.uniform(0, 90))); h = Vector((sx / 2, sy / 2, sz / 2)); r = min(h) * red * 2.2
    for v in bm.verts:
        p = Vector((math.copysign(abs(c) ** .7, c) * q for c, q in zip(v.co, h))); i = Vector((max(-q + r, min(q - r, a)) for a, q in zip(p, h))); e = p - i; p = i + (e.normalized() * r if e.length > 1e-6 else e); p += Vector(noise.noise_vector((p + d) * 9.)) * tosca + Vector(noise.noise_vector((p + d) * 27.)) * tosca * .4; v.co = p
    bm_a(bm, mat, True, Matrix.Translation((cx, cy, cz)))
ROCA = ['roca#8f8172#.9#0', 'roca#7a7066#.9#0', 'roca#a09078#.9#0', 'roca#6c6763#.9#0', 'roca#94785c#.9#0', 'roca#857b70#.9#0']
def _trozos(a, b, mi, ma):
    o = [a]
    while b - o[-1] > ma * 1.25: o.append(o[-1] + rnd.uniform(mi, ma))
    if b - o[-1] < mi * .8 and len(o) > 1: o.pop()
    return o + [b]
def muro_piedra(x0, x1, y0, y1, z0, z1, lados=(1, 1), g=.13, ju=.011):
    """bloque de mampostería: cara hacia -z y costados; núcleo de mortero hundido"""
    caja((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2 + .012, x1 - x0 - .036, y1 - y0, z1 - z0 - .024, '#5d554b#.95#0'); ys = _trozos(y0, y1, .11, .20)
    for a, b in zip(ys, ys[1:]):
        xs = _trozos(x0, x1, .17, .42); m = (a + b) / 2; h = b - a - ju
        for p, q in zip(xs, xs[1:]): j = rnd.uniform(0, .012); bloque_piedra((p + q) / 2, m, z0 + g / 2 - j, q - p - ju, h, g, rnd.choice(ROCA))
        for s, x in ((lados[0], x0), (lados[1], x1)):
            if not s: continue
            zs = _trozos(z0 + g, z1, .15, .34); u = 1 if x == x0 else -1
            for p, q in zip(zs, zs[1:]): bloque_piedra(x + u * (g / 2 - rnd.uniform(0, .008)), m, (p + q) / 2, g, h, q - p - ju, rnd.choice(ROCA))
def viga(cx, cy, cz, sx, sy, sz, mat='nogalm', tosca=.007, n=22):
    """madera maciza con azuela: aristas comidas y cara ondulada"""
    v = []; d = rnd.uniform(0, 50); pr = [(-1, -.8), (-1, 0), (-1, .8), (-.86, 1), (0, 1), (.86, 1), (1, .8), (1, 0), (1, -.8), (.86, -1), (0, -1), (-.86, -1)]; k = len(pr)
    for i in range(n + 1):
        x = (i / n - .5) * sx
        for a, b in pr: w = noise.noise((x * 5 + d, a * 1.5, b * 1.5)) * tosca * 1.6 + noise.noise((x * 17 + d, a * 3, b * 3)) * tosca * .6; v.append((cx + x, cy + a * (sy / 2 + w), cz + b * (sz / 2 + w)))
    f = [[i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j] for i in range(n) for j in range(k)] + [list(range(k))[::-1], [n * k + j for j in range(k)]]; VETA[0] = 0; _tri(v, f, mat)
def _tri(v, f, mat):
    """orienta las normales hacia fuera antes de guardar"""
    bm = bmesh.new(); q = [bm.verts.new(x) for x in v]; [bm.faces.new([q[i] for i in c]) for c in f]; bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bmesh.ops.triangulate(bm, faces=[c for c in bm.faces if len(c.verts) > 4]); bm_a(bm, mat, True, Matrix.Identity(4))
def tronco(a, b, r, mat='#35261b#.95#0', corte='#a07a4e#.85#0', n=16, m=9):
    a, b = Vector(a), Vector(b); q = (b - a).to_track_quat('Z', 'Y'); L = (b - a).length; d = rnd.uniform(0, 90); v = []
    for i in range(m + 1):
        for k in range(n): t = k / n * math.tau; w = r * (1 + .10 * noise.noise((math.cos(t) * 2.2 + d, math.sin(t) * 2.2, i * .5)) - .09 * abs(math.sin(t * 4 + d + i * .25)) + rnd.uniform(-.02, .02)); v.append(a + q @ Vector((w * math.cos(t), w * math.sin(t), L * i / m)))
    _tri(v, [[i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k] for i in range(m) for k in range(n)], mat)
    for p, s in ((a, -1), (b, 1)): e = q @ Vector((0, 0, s)); cil(p - e * .004, p + e * .002, r * .90, corte, n=n)
def tejido(cx, cz, w, d, y, dib, pal, cel=.08, fleco=None, h=.02):
    """alfombra tejida: cada celda es un punto de color; dib(i, j, n, m) da el índice"""
    n, m = round(w / cel), round(d / cel); caja(cx, y + h / 2 - .001, cz, w, h - .002, d, 'alfombra' + pal[0] + '#.95#0', .005, 1); v = [(cx - w / 2 + w * i / n, y + h, cz - d / 2 + d * j / m) for i in range(n + 1) for j in range(m + 1)]; f = []; mt = []
    for i in range(n):
        for j in range(m): k = i * (m + 1) + j; f.append([k, k + 1, k + m + 2, k + m + 1]); mt.append('alfombra' + pal[dib(i, j, n, m)] + '#.95#0')
    malla(tr(v), f, mt, False)
    if fleco:
        for s in (-1, 1):
            for i in range(int(w / .035)): x = cx - w / 2 + .02 + i * .035; z = cz + s * d / 2; cil((x, y + h * .6, z), (x + rnd.uniform(-.008, .008), y + .004, z + s * rnd.uniform(.05, .065)), .0055, fleco, .003, 4, False)
def kilim(i, j, n, m):
    a, b = min(i, n - 1 - i), min(j, m - 1 - j); e = min(a, b)
    if e < 1: return 0
    if e < 2: return 4
    if e < 5: return 1 if ((a if b > a else b) + (i + j)) % 4 else 3
    if e == 5: return 4
    u, w = abs(i - (n - 1) / 2), abs(j - (m - 1) / 2); q = 11; jj = abs((w % (2 * q)) - q); r = u + jj
    if u < 15 and r < 13: return [3, 4, 2, 2, 1, 1, 1, 4, 2, 2, 3, 4, 1][int(r)]
    return 4 if (int(u) + int(w)) % 8 == 0 and int(u) % 4 == 0 else 2
def manta(choques, x0, x1, largo, y, z, mat, n=(24, 44), fleco=True):
    """cae sobre los objetos dados con la simulación de Blender"""
    a, b = n; v = [(x0 + (x1 - x0) * i / a, y + rnd.uniform(0, .004), z + (j / b - .5) * largo) for i in range(a + 1) for j in range(b + 1)]; f = [[i * (b + 1) + j, i * (b + 1) + j + 1, (i + 1) * (b + 1) + j + 1, (i + 1) * (b + 1) + j] for i in range(a) for j in range(b)]; o = simula(v, f, 70, g=-9.8, rig=12, dobla=.25, masa=.35, choques=choques, dist=.008)
    bm = bmesh.new(); q = [bm.verts.new(x) for x in o]; [bm.faces.new([q[i] for i in c]) for c in f]; bm.normal_update(); nn = np.array([x.normal for x in bm.verts]); bm.free(); k = len(o); w = np.concatenate([o + nn * .006, o]); bo = [i * (b + 1) for i in range(a + 1)] + [a * (b + 1) + j for j in range(1, b + 1)] + [i * (b + 1) + b for i in range(a - 1, -1, -1)] + [j for j in range(b - 1, 0, -1)]; g = f + [[i + k for i in c[::-1]] for c in f] + [[bo[i], bo[(i + 1) % len(bo)], bo[(i + 1) % len(bo)] + k, bo[i] + k] for i in range(len(bo))]; malla(tr(w), g, mat, True)
    if fleco:
        for j, s in ((0, -1), (b, 1)):
            for i in range(a + 1): p = o[i * (b + 1) + j]; d = p - o[i * (b + 1) + j - s]; d = d / (np.linalg.norm(d) + 1e-6); cil(p, p + d * .06 + np.array([rnd.uniform(-.006, .006), -.012, 0]), .006, mat, .004, 4, False)
def solido(cx, cy, cz, sx, sy, sz):
    """caja para chocar con la tela"""
    x, y, z = sx / 2, sy / 2, sz / 2; n = 8; bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts); bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(x, y, z) * .6, segments=3, profile=.5, affect='EDGES'); bmesh.ops.translate(bm, vec=(cx, cy, cz), verts=bm.verts); bm.verts.index_update(); v = [tuple(q.co) for q in bm.verts]; f = [[q.index for q in c.verts] for c in bm.faces]; bm.free(); return v, f
def listones(x0, x1, y0, y1, z, mat, paso=.085, an=.045, gr=.022, fondo='#1d1b19#.95#0'):
    """panel de listones de madera; mira a -z local"""
    cara([(x1, y0, z), (x0, y0, z), (x0, y1, z), (x1, y1, z)], fondo); n = int((x1 - x0) / paso); v = []; f = []; VETA[0] = 1
    for i in range(n):
        a = x0 + (i + .5) * (x1 - x0) / n - an / 2; b = a + an; c = z - gr; k = len(v); v += [(a, y0, z), (a, y0, c), (b, y0, c), (b, y0, z), (a, y1, z), (a, y1, c), (b, y1, c), (b, y1, z)]; f += [[k + 1, k + 5, k + 6, k + 2], [k, k + 4, k + 5, k + 1], [k + 2, k + 6, k + 7, k + 3]]
    malla(tr(v), f, mat, False); VETA[0] = 0
def esfera(c, r, mat, e=(1, 1, 1), n=14, m=9):
    v = []; 
    for i in range(m + 1): t = i / m * math.pi; v += [(c[0] + r * e[0] * math.sin(t) * math.cos(k / n * math.tau), c[1] - r * e[1] * math.cos(t), c[2] + r * e[2] * math.sin(t) * math.sin(k / n * math.tau)) for k in range(n)]
    malla(tr(v), [[i * n + k, (i + 1) * n + k, (i + 1) * n + (k + 1) % n, i * n + (k + 1) % n] for i in range(m) for k in range(n)], mat, True)
ORO = '#b08a4a#.28#1'
# ---------- objetos
def lampara_pie(x, z, h=1.55):
    with en(x, z): torno([(.001, 0), (.15, 0), (.155, .012), (.14, .026), (.018, .034), (.001, .034)], ORO, 26); cil((0, .03, 0), (0, h, 0), .010, ORO, n=10); torno([(.19, h - .22), (.235, h - .22), (.16, h + .10), (.155, h + .10), (.185, h - .20)], 'emi#ffcf96#1.3', 28); choca(-.14, .14, -.14, .14, 1.5)
def aplique(x, y, z):
    cil((x, y, z), (x, y, z - .03), .045, ORO, n=18); cil((x, y, z - .03), (x, y, z - .09), .009, ORO, n=8); torno([(.001, y - .03), (.022, y - .028), (.026, y + .02), (.001, y + .024)], ORO, 14, x, z - .09); esfera((x, y + .07, z - .09), .052, 'emi#ffcf96#9')
def auriculares(x, y, z, c='#1b1c1f#.5#0'):
    cil((x, y, z), (x, y + .012, z), .05, MET, n=18); cil((x, y, z), (x, y + .23, z), .007, MET, n=8); p = [(x + .078 * math.cos(t), y + .155 + .085 * math.sin(t), z) for t in np.linspace(-.25, math.pi + .25, 15)]; tubo(p, .009, c, 6, False)
    for s in (-1, 1): cil((x + s * .060, y + .125, z), (x + s * .092, y + .125, z), .037, c, .033, 16); cil((x + s * .048, y + .125, z), (x + s * .062, y + .125, z), .034, '#3a3632#.9#0', n=16)
def papelera(x, z): torno([(.10, 0), (.13, .28), (.135, .285), (.126, .28), (.097, .012), (.001, .01)], '#3a3d42#.6#.3', 20, x, z); [esfera((x + rnd.uniform(-.05, .05), .18 + .05 * i, z + rnd.uniform(-.05, .05)), .045, '#e6e2d8#.9#0', (1, .8, 1), 7, 5) for i in range(3)]
def torre(x, z, c):
    caja(x, .25, z, .20, .42, .42, '#141518#.35#.3', .012, 2); caja(x, .25, z + .211, .17, .38, .004, '#23252a#.3#.2', .002, 1); cara([(x - .070, .08, z + .2145), (x - .062, .08, z + .2145), (x - .062, .43, z + .2145), (x - .070, .43, z + .2145)], f'emi{c}#1.2')
def botella(x, y, z, c): torno([(.001, y), (.032, y), (.034, y + .01), (.034, y + .16), (.018, y + .195), (.016, y + .21), (.021, y + .212), (.021, y + .24), (.001, y + .242)], c, 16, x, z)
def lapicero(x, y, z): torno([(.001, y), (.036, y), (.036, y + .095), (.032, y + .095), (.032, y + .01), (.001, y + .01)], MET, 16, x, z); [cil((x + rnd.uniform(-.012, .012), y + .01, z + rnd.uniform(-.012, .012)), (x + rnd.uniform(-.03, .03), y + .165, z + rnd.uniform(-.03, .03)), .0038, c + '#.5#0', n=6) for c in ('#c98a1e', '#a8201a', '#26434f', '#1b1c1f')]
def suculenta(x, y, z, e=1.):
    torno([(.001, y), (.04 * e, y), (.05 * e, y + .07 * e), (.044 * e, y + .07 * e), (.04 * e, y + .055 * e), (.001, y + .055 * e)], rnd.choice(['#b9b2a4#.6#0', '#8b4a2b#.7#0', '#39505a#.5#0']), 16, x, z)
    for i in range(14): a = i * 2.4; t = i / 14; b = .35 + .9 * t; L = .055 * e * (1.1 - .5 * t); d = Vector((math.cos(a) * math.cos(b), math.sin(b), math.sin(a) * math.cos(b))); p = Vector((x, y + .058 * e, z)); cil(p + d * .008, p + d * L * .6, .007 * e, '#5d7d4a#.55#0', .012 * e, 6); cil(p + d * L * .6, p + d * L, .012 * e, '#6f8f58#.55#0', .001, 6)
def balon(c, r):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1); g = (1 + 5 ** .5) / 2; P12 = [Vector(p).normalized() for a in (-1, 1) for b in (-g, g) for p in ((0, a, b), (a, b, 0), (b, 0, a))]; v = [tuple(x.co * r + Vector(c)) for x in bm.verts]; bm.verts.index_update(); f = []; m = []
    for q in bm.faces: f.append([x.index for x in q.verts]); d = q.calc_center_median().normalized(); m.append('#16171a#.35#0' if max(d.dot(p) for p in P12) > .943 else '#eceae4#.35#0')
    bm.free(); malla(tr(v), f, m, True)
def pedestal(k, c):
    """escultura de cada juego"""
    caja(0, .42, 0, .46, .84, .46, '#e4e1da#.55#0', .008); caja(0, .85, 0, .50, .03, .50, 'nogalm', .006); choca(-.25, .25, -.25, .25, 1.2); y = .865; cara([(.13, .60, -.2335), (-.13, .60, -.2335), (-.13, .66, -.2335), (.13, .66, -.2335)], ORO)
    if k == 0:   # linterna de guardia
        torno([(.001, y), (.10, y), (.105, y + .02), (.085, y + .05), (.06, y + .055), (.001, y + .055)], '#3a2a22#.4#.8', 26); torno([(.055, y + .055), (.075, y + .12), (.072, y + .19), (.05, y + .24)], 'emi#ffb45a#3', 22); torno([(.06, y + .24), (.085, y + .245), (.07, y + .28), (.03, y + .30), (.028, y + .33), (.001, y + .335)], '#3a2a22#.4#.8', 26); [cil((.092 * math.cos(a), y + .04, .092 * math.sin(a)), (.08 * math.cos(a), y + .25, .08 * math.sin(a)), .004, '#3a2a22#.4#.8', n=6) for a in np.arange(6) / 6 * math.tau]; tubo([(.085 * math.cos(t), y + .25 + .17 * math.sin(t), 0) for t in np.linspace(0, math.pi, 15)], .004, '#3a2a22#.4#.8', 6, False)
    if k == 1:   # auto a escala
        q = '#b02318#.12#.35'; st = [(-.205, .05, .045, .040), (-.17, .078, .058, .038), (-.08, .085, .066, .034), (-.02, .083, .112, .034), (.06, .083, .116, .034), (.13, .085, .082, .036), (.19, .080, .076, .042), (.208, .066, .064, .048)]; v = []
        for z, w, t, b in st:
            for a in np.arange(14) / 14 * math.tau: cx, sy_ = math.cos(a), math.sin(a); cab = .72 if sy_ > .3 and t > .1 else 1; v.append((w * math.copysign(abs(cx) ** .55, cx) * cab, y + b + (t - b) * (.5 + .5 * math.copysign(abs(sy_) ** .6, sy_)), z))
        _tri(v, [[i * 14 + j, i * 14 + (j + 1) % 14, (i + 1) * 14 + (j + 1) % 14, (i + 1) * 14 + j] for i in range(7) for j in range(14)] + [list(range(14)), [98 + j for j in range(14)]], q); caja(0, y + .094, .018, .125, .022, .085, '#0c0d10#.06#.2', .006); caja(0, y + .105, .195, .17, .006, .03, '#16171a#.3#0', .002, 1); [cil((s * .06, y + .07, .195), (s * .06, y + .104, .195), .004, '#16171a#.3#0', n=6) for s in (-1, 1)]
        for s in (-1, 1): [cil((s * .066, y + .034, z), (s * .094, y + .034, z), .034, '#121214#.8#0', n=20) or cil((s * .090, y + .034, z), (s * .0955, y + .034, z), .022, CRO, n=10) for z in (-.125, .135)]; esfera((s * .045, y + .052, -.196), .010, 'emi#fff4dc#1', n=8, m=5)
    if k == 2:   # cohete
        torno([(.001, y + .07), (.035, y + .07), (.045, y + .10), (.058, y + .17), (.060, y + .25), (.050, y + .34), (.038, y + .385)], '#ecebe6#.25#.1', 26); torno([(.0385, y + .384), (.018, y + .43), (.001, y + .46)], '#b02318#.25#.1', 26); torno([(.059, y + .19), (.0615, y + .195), (.0615, y + .215), (.059, y + .22)], '#1c3f8c#.3#.1', 26); torno([(.001, y + .07), (.024, y + .07), (.032, y + .045), (.028, y + .045), (.001, y + .062)], MET, 18); cil((0, y + .295, -.046), (0, y + .295, -.060), .020, ORO, n=16); cil((0, y + .295, -.058), (0, y + .295, -.0615), .015, '#1b3a52#.05#.2', n=16)
        for a in np.arange(3) / 3 * math.tau + .52: e = Vector((math.cos(a), 0, math.sin(a))); u = Vector((-e.z, 0, e.x)) * .005; p = [e * .045 + Vector((0, y + .17, 0)), e * .115 + Vector((0, y + .07, 0)), e * .118 + Vector((0, y, 0)), e * .100 + Vector((0, y, 0)), e * .035 + Vector((0, y + .08, 0))]; _tri([t + u for t in p] + [t - u for t in p], [[0, 1, 2, 3, 4], [9, 8, 7, 6, 5]] + [[i, (i + 1) % 5, (i + 1) % 5 + 5, i + 5] for i in range(5)], '#b02318#.25#.1')
    if k == 3:   # azoteas
        for i in range(5):
            for j in range(5): h = .05 + .24 * rnd.random() ** 1.4 + (.10 if i == j == 2 else 0); u, w = -.18 + .09 * i, -.18 + .09 * j; co = rnd.choice(['#c9c0b0#.6#0', '#a8674a#.7#0', '#7d8a8c#.5#0', '#d9d4c8#.6#0']); caja(u, y + h / 2, w, .07, h, .07, co, .002, 1); caja(u, y + h + .004, w, .055, .008, .055, '#4a4d50#.7#0'); rnd.random() < .5 and caja(u + .012, y + h + .016, w, .02, .018, .02, '#8d9095#.5#0'); rnd.random() < .6 and cara([(u + .02, y + h * .3, w - .0365), (u - .02, y + h * .3, w - .0365), (u - .02, y + h * .8, w - .0365), (u + .02, y + h * .8, w - .0365)], 'emi#ffd69a#1')
        cil((0, y + .3, 0), (0, y + .50, 0), .003, MET, n=6); esfera((0, y + .50, 0), .008, 'emi#ff5a3a#2', n=8, m=5)
    if k == 4:   # balón y copa
        torno([(.065, y), (.07, y + .006), (.055, y + .03), (.05, y + .03), (.06, y + .002)], ORO, 26, -.07, .03); balon((-.07, y + .135, .03), .11); torno([(.001, y), (.05, y), (.052, y + .03), (.03, y + .04), (.001, y + .04)], '#16171a#.3#0', 22, .14, -.06); torno([(.028, y + .04), (.010, y + .07), (.012, y + .11), (.040, y + .15), (.058, y + .21), (.060, y + .26), (.055, y + .26), (.05, y + .21), (.03, y + .155), (.001, y + .15)], ORO, 26, .14, -.06); [tubo([(.14 + s * (.054 + .034 * math.sin(t)), y + .20 + .045 * math.cos(t), -.06) for t in np.linspace(.1, 3.0, 9)], .0045, ORO, 6, False) for s in (-1, 1)]
def corcho(w=1.25, h=.85, y=1.95):
    caja(0, y, 0, w + .05, h + .05, .03, 'nogalm', .004, 1); cara([(w / 2, y - h / 2, -.0165), (-w / 2, y - h / 2, -.0165), (-w / 2, y + h / 2, -.0165), (w / 2, y + h / 2, -.0165)], 'fieltro#b08a5e#.95#0')
    for i in range(5):
        for j in range(3):
            if rnd.random() < .85: a = -w / 2 + .14 + i * .24 + rnd.uniform(-.02, .02); b = y - h / 2 + .15 + j * .27 + rnd.uniform(-.02, .02); t = rnd.uniform(-.09, .09); g = rnd.uniform(.045, .065); c, s = math.cos(t) * g, math.sin(t) * g; cara([(a + c + s, b - c + s, -.021), (a - c + s, b - c - s, -.0185), (a - c - s, b + c - s, -.0185), (a + c - s, b + c + s, -.0185)], rnd.choice(['#e8c95a', '#e9e4d6', '#8fb7b0', '#dc8f6a', '#b9c98a']) + '#.85#0'); esfera((a - s, b + c * .8, -.024), .007, rnd.choice(['#a8201a', '#1c3f8c', '#1b1c1f']) + '#.3#0', n=6, m=4)
def conducto(x0, x1, y, z, r=.15):
    cil((x0, y, z), (x1, y, z), r, '#b6b9ba#.38#.75', n=24, tapa=False)
    for x in np.arange(x0 + .4, x1, 1.0): cil((x - .012, y, z), (x + .012, y, z), r + .010, '#a3a6a8#.35#.8', n=24)
    for x in np.arange(x0 + 1.4, x1, 3.0): cil((x, y + r, z), (x, H, z), .005, MET, n=6); caja(x, y - r - .006, z, .30, .014, .10, '#2a2c30#.5#.4', .003, 1)
def banco(w=1.5):
    with en(0, 0): asiento((0, .43, 0), (w, .09, .40), 'cuero#7a4526#.45#0', cordon='cuero#5a3018#.5#0', n=(16, 2, 6)); viga(0, .355, 0, w, .05, .38, 'roblem', .002); [cil((a * (w / 2 - .12), 0, b * .14), (a * (w / 2 - .16), .34, b * .11), .014, MET, n=8) for a in (-1, 1) for b in (-1, 1)]; choca(-w / 2, w / 2, -.20, .20, .45)
def aparador(w, h=.62, d=.42, mat='nogalm', p=3):
    caja(0, h / 2 + .06, 0, w, h - .12, d, mat, .008); caja(0, h - .005, 0, w + .03, .025, d + .03, mat, .006); q = (w - .04) / p
    for i in range(p): x = -w / 2 + .02 + (i + .5) * q; listones(x - q / 2 + .008, x + q / 2 - .008, .15, h - .05, -d / 2 - .006, mat, .03, .018, .010); caja(x + q / 2 - .035, h / 2 + .06, -d / 2 - .022, .010, .12, .014, ORO, .003, 1)
    for s in (-1, 1): [cil((s * (w / 2 - .1), 0, b), (s * (w / 2 - .12), .12, b * .9), .012, ORO, .016, 10) for b in (-.14, .14)]
    choca(-w / 2, w / 2, -d / 2, d / 2, h)
def tocadiscos(x, y, z):
    caja(x, y + .045, z, .44, .07, .34, 'nogalm', .008); caja(x, y + .083, z, .43, .008, .33, '#1b1c1f#.3#.2', .003, 1); cil((x - .05, y + .087, z), (x - .05, y + .104, z), .148, CRO, n=40); cil((x - .05, y + .104, z), (x - .05, y + .107, z), .146, '#0b0b0c#.18#0', n=40); cil((x - .05, y + .107, z), (x - .05, y + .1078, z), .048, '#a8532a#.5#0', n=24); cil((x - .05, y + .107, z), (x - .05, y + .116, z), .003, CRO, n=8); cil((x + .165, y + .087, z + .10), (x + .165, y + .125, z + .10), .018, CRO, n=16); tubo([(x + .165, y + .122, z + .11), (x + .165, y + .124, z - .02), (x + .12, y + .118, z - .075), (x + .072, y + .112, z - .085)], .0042, CRO, 6, False); caja(x + .066, y + .111, z - .087, .03, .008, .016, '#16171a#.4#0', .002, 1, ry=.4); cil((x + .17, y + .087, z - .12), (x + .17, y + .10, z - .12), .014, CRO, n=14)
def parlante(x, y, z): caja(x, y + .17, z, .20, .34, .22, 'nogalm', .010); caja(x, y + .17, z - .112, .18, .32, .006, '#1b1c1f#.6#0', .003, 1); [torno_z(x, y + b, z - .115, r) for b, r in ((.11, .066), (.25, .034))]
def torno_z(x, y, z, r): cil((x, y, z), (x, y, z - .008), r, '#2a2c30#.5#.3', r * .92, 24); cil((x, y, z - .0075), (x, y, z - .0085), r * .78, '#0e0f11#.8#0', r * .7, 24); esfera((x, y, z - .006), r * .30, '#26282c#.45#0', (1, 1, .5), 12, 6)
def cesta(x, z, r=.21, h=.32):
    for i in range(9): y = .02 + i * h / 9; q = r * (.86 + .14 * math.sin(i / 9 * 2.6)); tubo([(x + (q + .006 * (-1) ** (k + i)) * math.cos(k / 26 * math.tau), y + .004 * (-1) ** (k + i), z + (q + .006 * (-1) ** (k + i)) * math.sin(k / 26 * math.tau)) for k in range(26)], .019, rnd.choice(['#8a6a42#.8#0', '#7c5d38#.8#0', '#94754c#.8#0']), 5)
    torno([(.001, .03), (r * .85, .03)], '#3a2c1c#.9#0', 20, x, z); choca(x - r, x + r, z - r, z + r, .5)
    for a, b, q in ((-.07, -.05, .05), (.06, -.06, .045), (0, .07, .055), (-.10, .06, .04), (.10, .05, .042)): tronco((x + a, .06, z + b), (x + a * 1.5, .06 + rnd.uniform(.38, .48), z + b * 1.5), q, '#5a4331#.95#0', n=10, m=6)
def cama_perro(c1, c2):
    """borde relleno con entrada baja, cojín simulado y ribete"""
    n, m = 56, 12; v = []; d = rnd.uniform(0, 50)
    for i in range(n):
        a = i / n * math.tau; e = .62; ca, sa = math.cos(a), math.sin(a); R = Vector((.50 * math.copysign(abs(ca) ** e, ca), 0, .365 * math.copysign(abs(sa) ** e, sa))); u = Vector((ca, 0, sa)); en_ = max(0, 1 - abs(ang_(a + math.pi / 2)) / .75); q = .098 * (1 - .42 * en_ * en_ * (3 - 2 * en_)) * (1 + .035 * math.sin(i * math.tau / 7.) )
        for k in range(m): t = k / m * math.tau; w = q * (1 + .06 * noise.noise((ca * 5 + d, sa * 5, k * .9)) + .03 * math.sin(k * 3 + i * .9)); v.append(R + u * w * math.cos(t) + Vector((0, q * .96 + w * math.sin(t), 0)))
    f = [[i * m + k, i * m + (k + 1) % m, (i + 1) % n * m + (k + 1) % m, (i + 1) % n * m + k] for i in range(n) for k in range(m)]; _tri(v, f, c1); tubo([v[i * m + 3] + Vector((0, .003, 0)) for i in range(n)], .0055, c2, 5); almohada((0, .088, 0), (.93, .135, .68), c2, n=22)
def ang_(d): return math.atan2(math.sin(d), math.cos(d))
def hueso(x, y, z, ry=0, c='#d9cdb2#.75#0'):
    a = Vector((math.cos(ry), 0, math.sin(ry))); b = Vector((-a.z, 0, a.x)); p = Vector((x, y + .022, z)); cil(p - a * .06, p + a * .06, .014, c, n=10); [esfera(tuple(p + a * s * .068 + b * t * .016), .021, c, n=10, m=6) for s in (-1, 1) for t in (-1, 1)]
# ---------- billar: superficie ±1.115 x ±.545 a .802 de alto; las bolas y el taco son objetos vivos (js/billar.js)
TRON = [(sx * 1.137, sz * .567, .066) for sx in (-1, 1) for sz in (-1, 1)] + [(0, sz * .592, .060) for sz in (-1, 1)]
def resta(c, mat, r=0., hoyos=TRON, y0=.55, y1=.95, hueco=None):
    """caja con agujeros de verdad (booleano de Blender)"""
    def ob_(bm): me = bpy.data.meshes.new('b'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('b', me); bpy.context.scene.collection.objects.link(o); return o
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=c[3:], verts=bm.verts); r and bmesh.ops.bevel(bm, geom=list(bm.edges), offset=r, segments=3, profile=.55, affect='EDGES'); bmesh.ops.translate(bm, vec=c[:3], verts=bm.verts); o = ob_(bm); L = [o]
    def quita(bm): q = ob_(bm); L.append(q); m = o.modifiers.new('r', 'BOOLEAN'); m.operation = 'DIFFERENCE'; m.solver = 'EXACT'; m.object = q
    if hueco: bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=hueco[3:], verts=bm.verts); bmesh.ops.translate(bm, vec=hueco[:3], verts=bm.verts); quita(bm)
    for x, z, q in hoyos: bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=28, radius1=q, radius2=q, depth=y1 - y0, matrix=Matrix.Translation((x, (y0 + y1) / 2, z)) @ Matrix.Rotation(math.pi / 2, 4, 'X')); quita(bm)
    bpy.context.view_layer.update(); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); bm = bmesh.new(); bm.from_mesh(e.data); bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4]); [bpy.data.objects.remove(x) for x in L]; bm_a(bm, mat, True, Matrix.Identity(4))
def mesa_billar():
    resta((0, .792, 0, 2.44, .02, 1.30), 'fieltro#1c5a3c#.95#0'); resta((0, .795, 0, 2.54, .095, 1.40), 'nogalm', .018, hueco=(0, .80, 0, 2.31, .3, 1.17)); resta((0, .70, 0, 2.46, .15, 1.32), 'nogalm', .012, y0=.66); caja(0, .628, 0, 2.38, .03, 1.24, 'nogalm', .01)
    P_ = [((-1.045, -.545), (-.060, -.545), (-.085, -.592), (-1.095, -.592)), ((.060, -.545), (1.045, -.545), (1.095, -.592), (.085, -.592))]; P_ += [tuple((-x, -z) for x, z in q) for q in P_]; P_ += [((1.115, -.475), (1.115, .475), (1.162, .525), (1.162, -.525)), ((-1.115, .475), (-1.115, -.475), (-1.162, -.525), (-1.162, .525))]
    for a, b, c, d in P_:  # bandas de goma forradas
        v = [(x, y, z) for (x, z), y in ((a, .826), (b, .826), (c, .842), (d, .842), (a, .836), (b, .836))]; n = Vector((a[0] - d[0], 0, a[1] - d[1])).normalized() * .012; v += [(a[0] - n.x * 0 - (n.x if abs(a[0]) > 1.1 else 0), .802, a[1] - (n.z if abs(a[1]) < .6 and abs(a[0]) < 1.1 else 0)), (b[0] - (n.x if abs(b[0]) > 1.1 else 0), .802, b[1] - (n.z if abs(b[0]) < 1.1 else 0)), (c[0], .802, c[1]), (d[0], .802, d[1])]
        _tri(v, [[4, 5, 2, 3], [0, 1, 5, 4], [6, 7, 1, 0], [6, 0, 4, 3, 9], [1, 7, 8, 2, 5], [7, 6, 9, 8]], 'fieltro#17492f#.95#0')
    for x, z, r in TRON: cil((x, .66, z), (x, .8405, z), r + .0005, '#14100d#.8#0', n=28, tapa=False); torno([(.001, .655), (r, .662)], '#0b0908#.9#0', 20, x, z); tubo([(x + (r + .002) * math.cos(t), .842, z + (r + .002) * math.sin(t)) for t in np.arange(28) / 28 * math.tau], .0045, '#1a1512#.5#0', 6)
    for a in range(-3, 4):
        if a: [caja(a * .28, .8432, s * .655, .012, .0016, .012, '#e9e0c8#.3#0', ry=math.pi / 4) for s in (-1, 1)]
    for a in (-1, 0, 1): [caja(s * 1.222, .8432, a * .27, .012, .0016, .012, '#e9e0c8#.3#0', ry=math.pi / 4) for s in (-1, 1)]
    for a in (-1, 1): [torno([(.001, 0), (.045, 0), (.05, .03), (.035, .10), (.055, .30), (.075, .60), (.08, .64)], 'nogalm', 20, a * 1.07, b * .50) for b in (-1, 1)]
    caja(-.72, .8485, .655, .022, .013, .022, '#2f6fa8#.9#0', .002)
