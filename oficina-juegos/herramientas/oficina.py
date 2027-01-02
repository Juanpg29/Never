"""Edificio y muebles en Blender: geometría, choque, puntos de uso y luz horneada con Cycles.
   python oficina.py <proyecto> geo            -> oficina.glb + oficina.json + partes .blend
   python oficina.py <proyecto> luz <sala> [muestras] [lado]"""
import sys, os, json, math, random, bpy, bmesh, numpy as np
from mathutils import Vector, Matrix
P, MODO = sys.argv[1], sys.argv[2]; TMP = os.environ.get('OF_TMP', '/tmp/oficina'); os.makedirs(TMP, exist_ok=True)
H = 3.25; COL = []; PTS = {}; SALA = None; ACU = {}; rnd = random.Random(4)
# paleta compartida
MET = '#1b1c1f#.42#.85'; CRO = '#b9bcc0#.22#1'; PLN = '#141518#.45#0'; PLG = '#8d9095#.5#0'; BLA = '#dcdad4#.5#0'
def malla(v, f, mat, suave=False, uv=None, uvs=1.):
    """v: vértices, f: caras. uv caja en metros"""
    a = ACU.setdefault(SALA, dict(v=[], f=[], m=[], s=[], uv=[], n=0)); v = np.asarray(v, float); a['v'].append(v); m0 = mat if isinstance(mat, str) else mat[0]; t = 2.0 if m0.startswith(('roble', 'nogal')) else 2.4 if m0.startswith('porcelanato') else 1.6 if m0.startswith('piedra') else 1.0 if m0.startswith(('tela', 'cuero', 'alfombra', 'fieltro')) else 1.3 if m0.startswith('roca') else 2.5
    t *= uvs
    for i, q in enumerate(f):
        p = v[list(q)]; n = np.cross(p[1] - p[0], p[2] - p[0]) if len(q) == 3 else np.cross(p[2] - p[0], p[3] - p[1]); k = np.argmax(np.abs(n)); a['f'].append([j + a['n'] for j in q]); a['m'].append(mat if isinstance(mat, str) else mat[i]); a['s'].append(suave)
        a['uv'].append(uv[i] if uv is not None else [((x[0] if k != 0 else x[2]) / t, (x[2] if k == 1 else x[1]) / t) for x in p] if not VETA[0] else [((x[2] if k != 2 else x[1]) / t, (x[0] if k != 0 else x[1]) / t) for x in p])
    a['n'] += len(v)
VETA = [0]
T = [np.eye(4)]
def tr(p): p = np.asarray(p, float); return (np.c_[p, np.ones(len(p))] @ T[-1].T)[:, :3]
class en:
    """marco local: posición y giro alrededor de y"""
    def __init__(s, x, z, yaw=0, y=0): s.m = T[-1] @ np.array([[math.cos(yaw), 0, math.sin(yaw), x], [0, 1, 0, y], [-math.sin(yaw), 0, math.cos(yaw), z], [0, 0, 0, 1.]])
    def __enter__(s): T.append(s.m)
    def __exit__(s, *a): T.pop()
def bm_a(bm, mat, suave=True, M=None):
    bm.normal_update(); bm.verts.index_update(); v = np.array([x.co for x in bm.verts]); f = [[x.index for x in q.verts] for q in bm.faces]; bm.free(); malla(tr(v if M is None else (np.c_[v, np.ones(len(v))] @ np.array(M).T)[:, :3]), f, mat, suave)
def caja(cx, cy, cz, sx, sy, sz, mat, r=0., seg=2, choque=False, rx=0, rz=0, ry=0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    if r > 0: bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(r, sx * .49, sy * .49, sz * .49), segments=seg, profile=.6, affect='EDGES')
    M = Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Rotation(rz, 4, 'Z'); bm_a(bm, mat, r > 0, M)
    if choque: choca(cx - sx / 2, cx + sx / 2, cz - sz / 2, cz + sz / 2, cy + sy / 2)
def choca(x0, x1, z0, z1, y=3., y0=0.): q = tr([(x0, 0, z0), (x1, 0, z1), (x0, 0, z1), (x1, 0, z0)]); COL.append([round(float(k), 3) for k in (q[:, 0].min(), q[:, 0].max(), q[:, 2].min(), q[:, 2].max(), y, y0)])
def cil(a, b, r, mat, r2=None, n=16, tapa=True):
    a, b = Vector(a), Vector(b); d = b - a; bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=tapa, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=d.length); bm_a(bm, mat, True, Matrix.Translation((a + b) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4())
def torno(pts, mat, n=24, x=0, z=0):
    v = [(x + r * math.cos(k / n * math.tau), y, z + r * math.sin(k / n * math.tau)) for r, y in pts for k in range(n)]; f = [[i * n + k, (i + 1) * n + k, (i + 1) * n + (k + 1) % n, i * n + (k + 1) % n] for i in range(len(pts) - 1) for k in range(n)]; malla(tr(v), f, mat, True)
def cojin(cx, cy, cz, sx, sy, sz, mat, e=.32, n=9, rx=0, ry=0, rz=0, hundido=0.):
    """almohadón: supercubo con costura y centro abombado"""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2); bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=n - 1, use_grid_fill=True)
    for v in bm.verts:
        x, y, z = v.co; l = (abs(x) ** (2 / e) + abs(y) ** (2 / e) + abs(z) ** (2 / e)) ** (e / 2); p = Vector((x, y, z)) / l; b = (1 - x * x) * (1 - z * z); p.y *= .80 + .24 * b; p.y -= hundido * max(0, y) * b; p += Vector((rnd.gauss(0, .003), rnd.gauss(0, .004), rnd.gauss(0, .003))); v.co = (p.x * sx / 2, p.y * sy / 2, p.z * sz / 2)
    bm_a(bm, mat, True, Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Rotation(rz, 4, 'Z'))
def cara(p, mat, uv=((0, 0), (1, 0), (1, 1), (0, 1))): malla(tr(p), [[0, 1, 2, 3]], mat, False, [uv])
def punto(k_, x, z, yaw=0, y=0, **o): q = tr([(x, y, z), (x - math.sin(yaw), y, z - math.cos(yaw))]); d = q[1] - q[0]; PTS.setdefault(SALA, {}).setdefault(k_, []).append(dict(p=[round(float(t), 3) for t in q[0]], yaw=round(math.atan2(-d[0], -d[2]), 4), **o))

# ---------- muebles (el frente del mueble mira a -z local)
def silla(tela='tela#26292e#.9#0', brazos=True):
    for k in range(5): a = k / 5 * math.tau + .3; cil((0, .075, 0), (.29 * math.cos(a), .055, .29 * math.sin(a)), .022, MET, .014, 8); torno([(.001, .002), (.024, .004), (.029, .028), (.024, .052), (.001, .054)], PLN, 10, .29 * math.cos(a), .29 * math.sin(a))
    cil((0, .07, 0), (0, .25, 0), .032, PLN, n=12); cil((0, .25, 0), (0, .40, 0), .02, CRO, n=12); caja(0, .395, .02, .26, .03, .26, PLN, .01); cojin(0, .445, 0, .50, .095, .49, tela, .30, 8, hundido=.12)
    cil((0, .40, .20), (0, .56, .285), .022, MET, n=8); n = 9; m = 10
    v = []; 
    for s in (0, 1):
        for i in range(m + 1):
            for j in range(n + 1): u = j / n * 2 - 1; t = i / m; w = .235 * (1 - .10 * t - .10 * max(0, t - .7)); y = .55 + .52 * t; z = .262 + .055 * t - .055 * math.sin(t * 3.0) - .055 * u * u + s * .032 * (1 - (u ** 6)) * (1 - (2 * t - 1) ** 8); v.append((u * w, y, z))
    f = []; k = (m + 1) * (n + 1); ix = lambda s, i, j: s * k + i * (n + 1) + j
    for i in range(m):
        for j in range(n): f.append([ix(0, i, j), ix(0, i + 1, j), ix(0, i + 1, j + 1), ix(0, i, j + 1)]); f.append([ix(1, i, j), ix(1, i, j + 1), ix(1, i + 1, j + 1), ix(1, i + 1, j)])
    for i in range(m): f += [[ix(0, i, 0), ix(1, i, 0), ix(1, i + 1, 0), ix(0, i + 1, 0)], [ix(0, i, n), ix(0, i + 1, n), ix(1, i + 1, n), ix(1, i, n)]]
    for j in range(n): f += [[ix(0, m, j), ix(1, m, j), ix(1, m, j + 1), ix(0, m, j + 1)], [ix(0, 0, j), ix(0, 0, j + 1), ix(1, 0, j + 1), ix(1, 0, j)]]
    malla(tr(v), f, tela, True); tubo([Vector(v[ix(0, i, 0)]) * .5 + Vector(v[ix(1, i, 0)]) * .5 for i in range(m + 1)] + [Vector(v[ix(0, m, j)]) * .5 + Vector(v[ix(1, m, j)]) * .5 for j in range(1, n + 1)] + [Vector(v[ix(0, i, n)]) * .5 + Vector(v[ix(1, i, n)]) * .5 for i in range(m - 1, -1, -1)] + [Vector(v[ix(0, 0, j)]) * .5 + Vector(v[ix(1, 0, j)]) * .5 for j in range(n - 1, 0, -1)], .011, PLN, 5)
    if brazos:
        for s in (-1, 1): cil((s * .20, .40, .04), (s * .285, .43, .06), .014, MET, n=8); cil((s * .285, .42, .06), (s * .285, .63, .05), .015, MET, n=8); caja(s * .285, .645, .0, .07, .028, .25, PLN, .012)
def monitor(w=.60, k='codigo', dx=0, ry=0):
    h = w * .575
    with en(dx, 0, ry):
        caja(0, .775, .05, .24, .012, .17, MET, .005); cil((0, .78, .07), (0, .95, .07), .017, MET, n=10); caja(0, .80 + h / 2 + .06, .035, w, h, .026, PLN, .008); y0 = .80 + .06; cara([(w / 2 - .009, y0 + .011, .0495), (-w / 2 + .009, y0 + .011, .0495), (-w / 2 + .009, y0 + h - .009, .0495), (w / 2 - .009, y0 + h - .009, .0495)][::-1], 'pantalla_' + k, ((0, 1), (1, 1), (1, 0), (0, 0)))
def teclado(x=0, z=.22): 
    caja(x, .770, z, .42, .014, .135, '#2a2c30#.5#0', .005)
    for i in range(4): caja(x, .7785, z - .046 + i * .03, .395, .007, .024, '#3a3d43#.55#0', .003)
    caja(x + .30, .775, z, .06, .024, .10, '#26282c#.4#0', .011, 3)
def taza(x, z, c='#c9c4ba#.35#0'): torno([(.001, .764), (.034, .764), (.038, .775), (.040, .86), (.036, .86), (.034, .775), (.001, .772)], c, 18, x, z); cil((x + .038, .79, z), (x + .066, .815, z), .006, c, n=6); cil((x + .066, .815, z), (x + .04, .845, z), .006, c, n=6); torno([(.001, .845), (.0355, .845)], '#24130a#.2#0', 14, x, z)
def libros(x, y, z, n, alto=.24, prof=.17, inclina=True):
    c = ['#7a2f22', '#26434f', '#c2a878', '#31392f', '#8f8a7e', '#1f2024', '#a8672e', '#53402f', '#d5cfc2', '#40525e']; q = x
    for i in range(n): g = rnd.uniform(.018, .045); a = alto * rnd.uniform(.78, 1.05); caja(q + g / 2, y + a / 2, z + rnd.uniform(-.01, .01), g - .001, a, prof * rnd.uniform(.85, 1), rnd.choice(c) + '#.7#0', .002, 1); q += g
    return q
def mesa(w=1.6, d=.78, mat='roblem', caj=True):
    VETA[0] = 0; caja(0, .745, 0, w, .036, d, mat, .006); 
    for s in (-1, 1):
        x = s * (w / 2 - .09); caja(x, .362, 0, .045, .724, .05, MET, .004) if False else None
        for z in (-d / 2 + .07, d / 2 - .07): caja(x, .364, z, .045, .725, .045, MET, .004)
        caja(x, .02, 0, .045, .03, d - .12, MET, .004); caja(x, .705, 0, .045, .035, d - .12, MET, .004)
    caja(0, .69, -d / 2 + .09, w - .2, .05, .03, MET, .004)
    if caj: caja(-w / 2 + .33, .44, .05, .40, .55, d - .20, BLA, .008); [caja(-w / 2 + .33, .25 + .18 * i, .05 + (d - .20) / 2 + .003, .38, .165, .012, BLA, .004) or caja(-w / 2 + .33, .31 + .18 * i, .05 + (d - .20) / 2 + .016, .13, .010, .014, MET, .004) for i in range(3)]
    choca(-w / 2, w / 2, -d / 2, d / 2, .77)
def lampara(x, z): torno([(.001, .765), (.075, .765), (.075, .775), (.012, .785), (.001, .785)], MET, 20, x, z); cil((x, .78, z), (x + .05, 1.08, z + .02), .008, MET, n=8); cil((x + .05, 1.08, z + .02), (x - .08, 1.24, z), .008, MET, n=8); torno([(.022, 1.262), (.030, 1.25), (.065, 1.185), (.062, 1.185), (.026, 1.245)], MET, 20, x - .08, z); torno([(.001, 1.195), (.056, 1.192)], 'emi#ffd9a0#6', 14, x - .08, z)
def planta(x, z, e=1., n=15, tipo=0, mace='#cfc8bb#.7#0'):
    with en(x, z):
        torno([(.001, .0), (.15 * e, .0), (.20 * e, .30 * e), (.205 * e, .33 * e), (.185 * e, .33 * e), (.17 * e, .28 * e), (.001, .28 * e)], mace, 26); torno([(.001, .285 * e), (.176 * e, .285 * e)], '#1c130c#.95#0', 18); choca(-.17 * e, .17 * e, -.17 * e, .17 * e, 1.2)
        for i in range(n):
            a = i * 2.4 + rnd.uniform(-.3, .3); t = i / n; L = e * rnd.uniform(.55, .85) * (1.05 - .25 * t); al = .55 + .75 * t; W = L * (.17 if tipo == 0 else .055) ; b = Vector((.05 * e * math.cos(a), .28 * e, .05 * e * math.sin(a))); tallo = e * (.32 + .55 * t) if tipo == 0 else 0.02; v = []; f = []; m = 9; p = b.copy(); d = Vector((math.cos(a) * math.cos(al + .35), math.sin(al + .35), math.sin(a) * math.cos(al + .35)))
            q = b + d * tallo
            if tipo == 0: cil(b, q, .007 * e, '#35521f#.6#0', .005 * e, 6)
            la = Vector((-math.sin(a), 0, math.cos(a))); an = al + .1
            for j in range(m + 1):
                u = j / m; w = W * (math.sin(min(1, u * 1.12) * math.pi) ** .62 if u < .9 else W and max(0, (1 - u) * 6) * .55) if tipo == 0 else W * (1 - u) ** .5 * (.5 + 1.0 * min(1, u * 5)); dd = Vector((math.cos(a) * math.cos(an), math.sin(an), math.sin(a) * math.cos(an))); nn = dd.cross(la); v += [q + la * w + nn * -.22 * w, q.copy(), q - la * w + nn * -.22 * w]; q = q + dd * (L * (.62 if tipo == 0 else 1.0) / m); an -= (.17 if tipo == 0 else .10) * (1 + u)
            for j in range(m): k = j * 3; f += [[k, k + 1, k + 4, k + 3], [k + 1, k + 2, k + 5, k + 4]]
            uv = [];
            for j in range(m): u0, u1 = j / m, (j + 1) / m; uv += [[(0, u0), (.5, u0), (.5, u1), (0, u1)], [(.5, u0), (1, u0), (1, u1), (.5, u1)]]
            malla(tr(v), f, 'hoja', True, uv)
def sofa(w=2.0, tela='tela#6e6455#.9#0', patas=True, cordon=None):
    c = cordon or tela; caja(0, .20, .04, w, .20, .88, tela, .05, 3); n = 2 if w < 2.1 else 3; g = (w - .40) / n
    for i in range(n): x = (i - (n - 1) / 2) * g; asiento((x, .385, -.05), (g * .995, .19, .74), tela, cordon=c, hunde=.05); asiento((x, .645, .30), (g * .985, .20, .50), tela, rx=-math.pi / 2 - .17 + math.pi, cordon=c, hunde=-.06, n=(12, 3, 10))
    caja(0, .47, .42, w - .06, .62, .15, tela, .06, 3); tubo([(-w / 2 + .09, .775, .485), (w / 2 - .09, .775, .485)], .006, c, 5, False)
    for s in (-1, 1): caja(s * (w / 2 - .09), .36, .02, .19, .50, .90, tela, .075, 4); tubo([(s * (w / 2 - .09) + .070 * math.cos(t), .36 + .225 * (1 if k < 6 else -1) * (1 if math.sin(t) >= 0 else 1), -.425) for k, t in enumerate(np.linspace(0, math.pi, 6))], .005, c, 5, False)
    for s in (-1, 1): [cil((s * (w / 2 - .12), .0, z), (s * (w / 2 - .12), .11, z), .018, 'nogalm', .024, 10) for z in (-.33, .40)]
    choca(-w / 2, w / 2, -.44, .50, .5)
def butaca(tela, cordon=None):
    c = cordon or tela; caja(0, .22, .02, .80, .18, .78, tela, .06, 3); asiento((0, .39, -.05), (.57, .19, .68), tela, cordon=c, hunde=.05); asiento((0, .68, .27), (.57, .21, .60), tela, rx=-math.pi / 2 - .2 + math.pi, cordon=c, hunde=-.05); caja(0, .52, .38, .72, .66, .13, tela, .06, 3)
    for s in (-1, 1): caja(s * .355, .40, .0, .15, .42, .76, tela, .065, 4); [cil((s * .30, 0, z), (s * .30, .14, z), .015, 'nogalm', .022, 10) for z in (-.28, .32)]
    choca(-.42, .42, -.40, .46, .5)
def estante(w=1.8, h=2.1, d=.34, mat='nogalm'):
    for s in (-1, 1): caja(s * (w / 2 - .018), h / 2, 0, .036, h, d, mat, .003, 1)
    n = 5; caja(0, h / 2, d / 2 - .01, w - .04, h - .02, .014, mat)
    for i in range(n + 1): caja(0, .06 + i * (h - .08) / n, 0, w - .05, .03, d - .02, mat, .003, 1)
    for i in range(n):
        y = .075 + i * (h - .08) / n; x = -w / 2 + .06
        while x < w / 2 - .3:
            if rnd.random() < .72: x = libros(x, y, .0, rnd.randint(4, 9), .27) + rnd.uniform(.02, .12)
            else: torno([(.001, y), (.05, y), (.07, y + .06), (.045, y + .15), (.028, y + .17), (.034, y + .20), (.028, y + .20)], rnd.choice(['#b9a184#.6#0', '#39505a#.4#0', '#d8d2c6#.5#0', '#8b4a2b#.6#0']), 18, x + .09, 0); x += .24
    choca(-w / 2, w / 2, -d / 2, d / 2, h)
def cuadro(x, y, z, w, h, i, yaw=0):
    with en(x, z, yaw): caja(0, y, 0, w + .06, h + .06, .035, 'nogalm', .004, 1); cara([(w / 2, y - h / 2, -.0185), (-w / 2, y - h / 2, -.0185), (-w / 2, y + h / 2, -.0185), (w / 2, y + h / 2, -.0185)], f'cuadro{i}', ((0, 0), (1, 0), (1, 1), (0, 1)))
def tele(w, y, k, marco=.018):
    h = w * .5625; caja(0, y, 0, w + marco * 2, h + marco * 2, .045, PLN, .006); cara([(w / 2, y - h / 2, -.0235), (-w / 2, y - h / 2, -.0235), (-w / 2, y + h / 2, -.0235), (w / 2, y + h / 2, -.0235)], 'pantalla_' + k, ((0, 1), (1, 1), (1, 0), (0, 0))); punto('tele_' + k, 0, -.024, 0, y, w=w, h=h)

exec(compile(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'detalle.py')).read(), 'detalle.py', 'exec'))
# ---------- arquitectura
def muro(x0, z0, x1, z1, y0=0, y1=H, mat='yeso', g=.14, zoc=True, choque=True):
    w, d = abs(x1 - x0) + (g if x0 == x1 else 0), abs(z1 - z0) + (g if z0 == z1 else 0); caja((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, w, y1 - y0, d, mat)
    if zoc and y0 == 0: caja((x0 + x1) / 2, .05, (z0 + z1) / 2, w + .02 * (x0 == x1) , .10, d + .02 * (z0 == z1), BLA)
    if choque: choca((x0 + x1) / 2 - w / 2, (x0 + x1) / 2 + w / 2, (z0 + z1) / 2 - d / 2, (z0 + z1) / 2 + d / 2, y1, y0)
def ventanal(x0, x1, z, s):
    muro(x0, z, x1, z, 0, .42); muro(x0, z, x1, z, 2.78, H, zoc=False); n = round((x1 - x0) / 2); q = (x1 - x0) / n
    for i in range(n + 1): caja(x0 + i * q, 1.6, z, .07, 2.36, .10, MET, .004, 1)
    for y in (.445, 2.755): caja((x0 + x1) / 2, y, z, x1 - x0, .06, .12, MET, .004, 1)
    caja((x0 + x1) / 2, .435, z - s * .13, x1 - x0, .035, .20, 'roblem', .005); cara([(x0, .46, z), (x1, .46, z), (x1, 2.74, z), (x0, 2.74, z)], 'vidrio')
def cristal(x0, x1, z, pu):
    """pared de vidrio al pasillo con hueco de puerta centrado en pu"""
    a, b = pu - .85, pu + .85; caja((x0 + x1) / 2, H - .12, z, x1 - x0, .24, .10, MET, .004, 1)
    for u, v in ((x0, a), (b, x1)):
        n = max(1, round((v - u) / 1.9)); q = (v - u) / n; caja((u + v) / 2, .04, z, v - u, .08, .10, MET, .004, 1); choca(u, v, z - .06, z + .06)
        for i in range(n + 1): caja(u + i * q, 1.55, z, .055, 3.0, .09, MET, .004, 1)
        cara([(u, .08, z), (v, .08, z), (v, H - .24, z), (u, H - .24, z)], 'vidrio'); cara([(u + .05, 1.18, z + .004), (v - .05, 1.18, z + .004), (v - .05, 1.32, z + .004), (u + .05, 1.32, z + .004)], 'vinilo')
    caja(pu, 2.35, z, 1.7, .05, .09, MET, .004, 1); cara([(a, 2.37, z), (b, 2.37, z), (b, H - .24, z), (a, H - .24, z)], 'vidrio')
def techo(x0, x1, z0, z1, filas, eje='x', emi='emi#fff1dc#5'):
    cara([(x0, H, z0), (x1, H, z0), (x1, H, z1), (x0, H, z1)], 'yeso#ffffff#.9#0', ((0, 0), (4, 0), (4, 4), (0, 4)))
    for x, z, L in filas:
        a, b = (L, .11) if eje == 'x' else (.11, L); caja(x, H - .045, z, a + .03, .09, b + .03, MET, .004, 1); cara([(x - a / 2, H - .092, z - b / 2), (x + a / 2, H - .092, z - b / 2), (x + a / 2, H - .092, z + b / 2), (x - a / 2, H - .092, z + b / 2)], emi)
def suelo(x0, x1, z0, z1, mat): cara([(x0, 0, z1), (x1, 0, z1), (x1, 0, z0), (x0, 0, z0)], mat, tuple((x / t_, z / t_) for x, z in ((x0, z1), (x1, z1), (x1, z0), (x0, z0))) if (t_ := (2.4 if mat.startswith('porc') else 2.0)) else None)

ACENTO = ['#5c2a24', '#a8532a', '#27405c', '#2f5a52', '#3d5a34']
JUEGO = ['noche', 'asfalto', 'orbita', 'azotea', 'penal']
def estudio(i, x0, x1, s):
    global SALA; SALA = f'estudio{i + 1}'; cx = (x0 + x1) / 2; w = x1 - x0; m = w / 2; acc = 'yeso' + ACENTO[i] + '#.85#0'; suelo(x0, x1, *((2, 14) if s > 0 else (-14, -2)), 'roble' if i % 2 else 'porcelanato')
    ventanal(x0, x1, s * 14, s); cristal(x0, x1, s * 2, cx); L = [(cx + u, s * (2 + v), 3.0) for u in ((-w / 4, w / 4) if w < 14 else (-5, 0, 5)) for v in (3.2, 7.2, 10.2)]; techo(x0, x1, *sorted((s * 2, s * 14)), L)
    PTS.setdefault(SALA, {}).update(caja=[x0, x1, *sorted((s * 2, s * 14))], puerta=[cx, s * 2])
    with en(cx, 0, 0 if s < 0 else math.pi):   # local: z=-2 pasillo, z=-14 ventana; +x a la derecha al entrar
        # puestos: dos delante, tres detrás. Quien trabaja mira hacia la puerta
        ps = [(-m * .36, -6.1), (m * .30, -6.1), (-m * .52, -10.2), (0, -10.6), (m * .50, -10.2)]
        for k, (u, z) in enumerate(ps):
            with en(u, z, math.pi):
                mesa(1.65, .80, 'roblem' if i % 2 == 0 else 'nogalm'); 
                with en(0, 0, 0): monitor(.60, ['codigo', 'anima', 'github', 'prueba', 'arte'][k], -.44, .42); monitor(.60, ['codigo', 'anima', 'github', 'prueba', 'arte'][k], .50, -.40) if k in (0, 1, 4) else lampara(.62, -.18)
                teclado(0, .20); taza(-.68, .22, rnd.choice(['#c9c4ba#.35#0', ACENTO[i] + '#.35#0', '#2b3036#.35#0'])); caja(.62, .768, .22, .21, .008, .29, '#e6e2d8#.8#0', .001, 1, ry=.2); caja(.60, .776, .24, .21, .008, .29, '#cfc9bb#.8#0', .001, 1, ry=-.12)
                caja(0, .7655, .16, .92, .005, .40, 'fieltro' + ['#3a3330', '#2c2f34', '#2b3648', '#2f403b', '#33402e'][i] + '#.95#0', .002, 1); auriculares(.70, .763, -.20, ['#1b1c1f#.5#0', '#d8d5cc#.4#0', ACENTO[i] + '#.4#0'][k % 3]) if k % 2 == 0 else suculenta(-.70, .763, -.18, 1.1); lapicero(-.72, .763, -.02) if k in (1, 2, 4) else botella(-.74, .763, .02, ['#2f5a6b#.25#.4', ACENTO[i] + '#.3#.4'][k % 2]); papelera(.95, .12); torre(.62, .05, ['#ff8a5a', '#ff9a3a', '#6ab4ff', '#6affc8', '#a8ff7a'][i])
                with en(0, .80, 0): silla(['tela#2b2f36#.9#0', 'tela#5a4a3a#.9#0', 'tela#2f3b46#.9#0', 'tela#3a4a40#.9#0', 'tela#444038#.9#0'][i]); punto('puesto', 0, 0, 0, k=k)
                punto('visita', .0, -.95, math.pi, k=k)
        # tablero de estado (pared izquierda) y puesto de juego (pared derecha)
        with en(-m + .10, -6.1, -math.pi / 2): tele(3.0, 1.72, 'tablero'); punto('pizarra', 0, -1.5, math.pi)
        with en(m - .10, -5.3, math.pi / 2):
            tele(2.3, 1.50, 'juego'); caja(0, .26, -.20, 2.2, .34, .38, 'nogalm', .008); choca(-1.1, 1.1, -.4, 0, .45); caja(-.5, .46, -.2, .30, .06, .22, PLN, .01); caja(.4, .455, -.2, .16, .04, .11, '#d8d8d8#.4#0', .018, 3)
        with en(m - .10 - 2.45, -5.3, -math.pi / 2): sofa(1.9, ['tela#6b5a48#.9#0', 'tela#7a4a34#.9#0', 'tela#44546a#.9#0', 'tela#4c645c#.9#0', 'tela#56684a#.9#0'][i]); punto('jugar', 0, -.95, math.pi)
        tejido(m - 1.6, -5.3, 2.4, 2.9, 0, lambda a, b, n, q: 1 if min(a, n - 1 - a, b, q - 1 - b) == 2 else (2 if (a // 2 + b // 2) % 4 == 0 and min(a, n - 1 - a, b, q - 1 - b) > 3 else 0), [['#7d5b50', '#8a6a52', '#5a6b80', '#5d7a72', '#6d7f5a'][i], '#cbbfa8', ['#6a473d', '#775840', '#4a5a6e', '#4d6a62', '#5c6e4a'][i]], .10, h=.016); almohada((m - 2.50, .60, -4.62), (.40, .15, .40), 'tela' + ACENTO[i] + '#.9#0', rx=.2, rz=1.15, cordon='tela#cbbfa8#.9#0'); almohada((m - 2.50, .60, -5.95), (.38, .15, .38), 'tela#cbbfa8#.9#0', rx=-.2, rz=1.15)
        with en(-m + .29, -11.9, -math.pi / 2): estante(1.9, 2.1, .34, 'nogalm' if i % 2 else 'roblem')
        with en(-m + .0788, -5.9, -math.pi / 2): listones(-2.5, 2.5, .10, H - .01, 0, 'roblem' if i % 2 == 0 else 'nogalm')
        with en(-m + .42, -9.25, -math.pi / 2): pedestal(i, ACENTO[i])
        with en(-m + .10, -9.25, -math.pi / 2): corcho()
        conducto(-m + .08, m - .08, 2.93, -7.4); aparejo = [(m - 2.0, -5.3)]
        for a, b in aparejo: cil((a, 2.15, b), (a, H, b), .004, MET, n=6); torno([(.03, 2.16), (.05, 2.15), (.17, 2.03), (.165, 2.03), (.045, 2.14)], ['#26282c#.4#.3', ACENTO[i] + '#.4#.1'][1], 26, a, b); torno([(.001, 2.045), (.10, 2.04)], 'emi#ffd9a0#5', 20, a, b)
        planta(m - .5, -13.2, 1.25, 16); planta(-m + .5, -13.3, 1.0, 22, 1); planta(-m + .55, -2.7, 1.1, 14)
        with en(m - .1, -10.2, math.pi / 2): cuadro(0, 1.75, 0, 1.15, 1.15, i)
        caja(m - .072, H / 2, -8, .012, H, 11.9, acc); caja(-m + .072, H / 2, -8, .012, H, 11.9, 'yeso')
def pasillo():
    global SALA; SALA = 'pasillo'; suelo(-24, 24, -2, 2, 'porcelanato'); techo(-24, 24, -2, 2, [(x, 0, 2.6) for x in range(-22, 24, 4)]); PTS.setdefault(SALA, {}).update(caja=[-24, 24, -2, 2])
    for s in (-1, 1): caja(s * 24, H - .12, 0, .10, .24, 4, MET); caja(s * 24, .04, 0, .1, .08, 4, MET); choca(s * 24 - .06, s * 24 + .06, -2, 2); [caja(s * 24, 1.6, z, .09, 3, .06, MET) for z in (-1.97, -.66, .66, 1.97)]; cara([(s * 24, .08, -2), (s * 24, .08, 2), (s * 24, H - .24, 2), (s * 24, H - .24, -2)], 'vidrio')
    for x in (-8, 8): planta(x, -1.62, 1.05, 14); 
    planta(-23.4, 1.5, 1.2, 15); planta(23.4, -1.5, 1.2, 22, 1); planta(-12.1, 1.55, 1.0, 20, 1); planta(12.1, 1.55, 1.0, 14)
    for z in (.55, .85, 1.15, 1.45, 1.75): [caja(0, H - .07, s * z, 47.9, .14, .035, 'roblem') for s in (-1, 1)]
    for x in (-4.5, 4.5, -12.0, 12.0):
        with en(x, -1.68, math.pi): banco(1.5)
    with en(-22.6, -1.55, math.pi):  # café
        caja(0, .45, 0, 2.2, .90, .62, 'nogalm', .006, choque=True); caja(0, .915, 0, 2.26, .03, .68, 'porcelanato#ffffff#.2#0', .006); caja(-.55, 1.12, .05, .30, .38, .36, '#1a1b1e#.3#.6', .02, 3); cil((-.55, 1.0, -.16), (-.55, 1.04, -.16), .03, CRO, n=12); torno([(.001, .932), (.045, .932), (.05, 1.02), (.045, 1.02), (.04, .94), (.001, .938)], BLA, 14, -.05, -.05); torno([(.001, .932), (.045, .932), (.05, 1.02), (.045, 1.02), (.04, .94), (.001, .938)], BLA, 14, .1, .08); torno([(.001, .932), (.16, .935), (.20, 1.0), (.19, 1.0), (.14, .945), (.001, .942)], 'roblem', 22, .65, 0); [torno([(.001, .95), (.036, .965), (.044, .99), (.036, 1.02), (.001, 1.03)], c, 14, .65 + dx, dz) for c, dx, dz in (('#a8301c#.4#0', -.06, .02), ('#c98a1e#.45#0', .05, .05), ('#7e9a2c#.45#0', .02, -.07))]; punto('cafe', -.3, -.75, math.pi)
    for x in (-17.5, 17.5):
        with en(x, 1.60, 0 if x > 0 else 0):
            pass
def mio():
    global SALA; SALA = 'mio'; x0, x1 = -12, 2; suelo(x0, x1, 2, 14, 'nogal'); ventanal(x0, x1, 14, 1); cristal(x0, x1, 2, -5); techo(x0, x1, 2, 14, [(-8.5, 6, 2.2), (-1.5, 6, 2.2), (-8.5, 11, 2.2), (-1.5, 11, 2.2)], emi='emi#ffdcb0#2.4'); PTS.setdefault(SALA, {}).update(caja=[x0, x1, 2, 14], puerta=[-5, 2])
    for x in np.arange(x0 + 1, x1, 1.0): caja(x, H - .055, 8, .07, .11, 11.8, 'nogalm', .004, 1)
    caja(x0 + .078, H / 2, 8, .012, H, 11.9, 'nogal', 0); caja(x1 - .078, H / 2, 8, .012, H, 11.9, 'yeso#6e5a48#.85#0')
    # chimenea en la pared izquierda (oeste)
    with en(x0 + .07, 8, -math.pi / 2):   # frente local -z hacia la sala
        for a, b in ((-1.26, -.70), (.70, 1.26)): muro_piedra(a, b, .12, 1.24, -.60, 0)
        muro_piedra(-1.26, 1.26, 1.36, 1.82, -.60, 0); muro_piedra(-1.05, 1.05, 1.82, H, -.50, 0); viga(0, 1.30, -.36, 2.86, .13, .78, 'nogalm', .009, 34); caja(0, 1.20, -.30, 1.42, .09, .54, '#26211d#.95#0')
        caja(0, .045, -.62, 2.88, .09, 1.23, '#4d463e#.95#0'); xs = [-1.45, -.84, -.20, .38, .93, 1.45]; [bloque_piedra((a + b) / 2, .065, z, b - a - .012, .11, d_, ROCA[(k * 2 + q) % 6], 3, .004, .14) for k, (a, b) in enumerate(zip(xs, xs[1:])) for q, (z, d_) in enumerate(((-.96, .56), (-.335, .66)))]
        caja(0, .66, -.03, 1.42, 1.10, .05, '#15110e#.95#0'); caja(0, .125, -.32, 1.40, .01, .56, '#1d1713#.95#0')
        for s in (-1, 1): cil((s * .42, .16, -.18), (s * .42, .16, -.55), .014, MET, n=8); cil((s * .42, .16, -.55), (s * .42, .34, -.57), .014, MET, n=8); esfera((s * .42, .355, -.57), .024, ORO, n=12, m=7)
        for a, b, r in (((-.52, .22, -.26), (.50, .23, -.30), .066), ((-.48, .23, -.44), (.52, .21, -.42), .058), ((-.36, .33, -.40), (.40, .35, -.28), .052), ((-.12, .24, -.22), (.18, .44, -.38), .042)): tronco(a, b, r, '#2a1b12#.95#0', '#6b4a2c#.9#0')
        for _ in range(26): esfera((rnd.uniform(-.42, .42), .145, rnd.uniform(-.48, -.20)), rnd.uniform(.012, .028), rnd.choice(['emi#ff6a20#5', 'emi#ff4a10#4', '#1a1412#.95#0', '#3a302a#.95#0']), (1.3, .7, 1), 6, 4)
        [aplique(s * .84, 2.28, -.515) for s in (-1, 1)]; cesta(1.62, -.34)
        choca(-1.28, 1.28, -.62, 0, 3); punto('fuego', 0, -.36, 0, .28); cuadro(0, 2.35, -.52, 1.25, .85, 5); cil((-1.28, .12, -.95), (-1.28, .78, -.95), .012, MET, n=8); [cil((-1.28 + d, .16, -.95 + e), (-1.28 + d * .6, .80, -.95 + e * .6), .007, MET, n=6) for d, e in ((.07, 0), (-.05, .05), (0, -.07))]
        torno([(.001, 1.36), (.05, 1.36), (.075, 1.44), (.04, 1.55), (.05, 1.60), (.045, 1.60)], '#d8d2c6#.5#0', 20, -1.05, -.40); torno([(.001, 1.36), (.045, 1.36), (.045, 1.50), (.001, 1.50)], '#e8dfcc#.6#0', 16, 1.0, -.40); torno([(.001, 1.36), (.035, 1.36), (.035, 1.46), (.001, 1.46)], '#e8dfcc#.6#0', 16, 1.12, -.48)
    # salón junto al fuego
    tejido(-9.0, 8, 4.0, 3.6, 0, kilim, ['#6b5844', '#303a40', '#5c2d24', '#94704a', '#b5a486'], .08, '#d3c6a8#.95#0')
    with en(-7.35, 8, math.pi / 2):
        sofa(2.4, 'cuero#7a4526#.45#0', cordon='cuero#5a3018#.5#0'); [almohada((a, .60, .09), (.44, .17, .44), t, rx=-math.pi / 2 - .30 + math.pi, rz=b, cordon=c) for a, b, t, c in ((-.83, .12, 'tela#c9b48e#.9#0', 'tela#8a7350#.9#0'), (-.50, -.10, 'tela#5d3126#.9#0', None), (.84, -.1, 'tela#2f4048#.9#0', 'tela#c9b48e#.9#0'))]
        manta([solido(0, .47, .42, 2.34, .62, .17), solido(.2, .66, .29, 1.8, .52, .22), solido(.2, .375, -.05, 2.0, .22, .76), solido(0, .01, 0, 4, .02, 4)], .12, .74, 1.75, .97, .25, 'tela#cfc3a8#.95#0'); punto('sofa', .3, -.05, 0)
    with en(-9.3, 5.95, math.pi - .35): butaca('tela#5e6652#.9#0', 'tela#454c3b#.9#0'); almohada((.02, .58, .07), (.38, .15, .38), 'tela#b8863f#.9#0', rx=-math.pi / 2 - .32 + math.pi, rz=.2)
    with en(-8.95, 8): caja(0, .36, 0, .62, .05, 1.15, 'nogalm', .012); [cil((a, 0, b), (a * .9, .34, b * .92), .016, MET, n=8) for a in (-.24, .24) for b in (-.48, .48)]; choca(-.31, .31, -.58, .58, .4); caja(.05, .40, .2, .22, .028, .30, '#26434f#.6#0', .003, 1, ry=.3); caja(.04, .424, .2, .20, .02, .27, '#c2a878#.6#0', .003, 1, ry=.05); torno([(.001, .386), (.09, .388), (.13, .44), (.12, .44), (.08, .398), (.001, .395)], '#39505a#.35#0', 22, -.05, -.25)
    lampara_pie(-11.3, 3.75); [torno([(.001, .385), (r, .385), (r, .385 + h), (.001, .387 + h)], '#e9dfc8#.6#0', 18, -9.1 + a, 8.35 + b) for a, b, r, h in ((0, 0, .032, .09), (.07, .05, .026, .06))]
    # asiento en la ventana
    with en(-7.0, 13.46):
        aparador(4.6, .36, .58, 'nogalm', 5); [asiento((-1.53 + k * 1.53, .415, -.01), (1.51, .10, .57), 'tela#b7a88c#.9#0', cordon='tela#7a6a4e#.9#0', hunde=.15, n=(14, 2, 8)) for k in range(3)]
        [almohada((a, .62, .16), (.42, .16, .42), t, rx=math.pi / 2 - .22, rz=b) for a, b, t in ((-2.0, .1, 'tela#5d3126#.9#0'), (-1.62, -.12, 'tela#c9b48e#.9#0'), (1.95, -.1, 'tela#2f4048#.9#0'), (1.55, .14, 'tela#b8863f#.9#0'))]
        with en(.55, -.02, .25, .47): libros(-.1, .0, 0, 0); caja(0, .015, 0, .17, .028, .24, '#7a2f22#.7#0', .003, 1); caja(.01, .042, .005, .16, .024, .22, '#26434f#.7#0', .003, 1, ry=.25)
    # música bajo la pantalla
    with en(x1 - .32, 8.6, math.pi / 2):
        aparador(1.75); tocadiscos(.05, .62, 0); parlante(-.68, .62, .02); parlante(.72, .62, .02); suculenta(-.42, .62, .02, 1.2); [caja(-.36 + k * .012, .78, .13 - k * .004, .31, .31, .005, c + '#.6#0', 0, rx=-.12) for k, c in enumerate(('#a8532a', '#26434f'))]
    with en(x1 - .10, 5.7, math.pi / 2):   # taquera
        caja(0, 1.15, 0, .50, .07, .05, 'nogalm', .008); caja(0, 1.95, 0, .50, .05, .05, 'nogalm', .008); [cil((a, .52, -.045), (a, 1.98, -.045), .0135, 'nogalm', .006, 8) or cil((a, 1.98, -.045), (a, 1.995, -.045), .006, '#e6e0d0#.5#0', n=8) for a in (-.18, -.06, .06, .18)]
    # escritorio propio: mira a la puerta, ventana detrás
    with en(-2.2, 11.2, 0):
        caja(0, .745, 0, 2.3, .055, 1.0, 'nogalm', .012); caja(-.95, .36, 0, .34, .72, .86, 'nogalm', .008); caja(.95, .36, 0, .34, .72, .86, 'nogalm', .008); caja(0, .45, -.40, 1.6, .52, .03, 'nogalm', .004); choca(-1.15, 1.15, -.5, .5, .78)
        with en(0, .1, 0): monitor(.78, 'jefe', .55, -.38)
        teclado(-.02, .22); lampara(-.95, -.25); taza(-.55, .1, '#7a2f22#.35#0'); caja(-.45, .785, -.22, .24, .03, .32, '#1f2024#.6#0', .004, 1, ry=.15); cil((-.2, .775, -.33), (.28, .775, -.33), .001, PLN, n=4); caja(.02, .80, -.36, .34, .07, .05, 'nogalm', .008); cara([(.17, .775, -.386), (-.13, .775, -.386), (-.13, .825, -.386), (.17, .825, -.386)][::1], 'placa', ((0, 0), (1, 0), (1, 1), (0, 1)))
        with en(0, .95, 0): silla('cuero#3a2418#.4#0'); punto('mipuesto', 0, 0, 0)
    with en(-2.2, 11.2, 0): caja(0, .776, .17, .80, .005, .42, 'cuero#3a2418#.5#0', .002, 1); lapicero(-.72, .773, -.02); suculenta(.95, .773, .22, 1.3); auriculares(.98, .773, -.30, '#3a2418#.5#0'); papelera(1.35, .25)
    for a in (-2.85, -1.45):
        with en(a, 9.6, math.pi + (a + 2.15) * .3): silla('tela#6b5a48#.9#0', False); choca(-.25, .25, -.25, .25, .5)
    with en(x1 - .29, 11.4, math.pi / 2): estante(2.6, 2.35, .36, 'nogalm')
    # mesa de billar
    with en(-1.9, 5.7, 0):
        mesa_billar(); punto('billar', 0, 0, 0)
        choca(-1.27, 1.27, -.7, .7, .85); caja(0, 2.05, 0, 1.5, .10, .28, MET, .02); cara([(-.7, 1.998, -.1), (.7, 1.998, -.1), (.7, 1.998, .1), (-.7, 1.998, .1)], 'emi#ffe2b8#7'); [cil((a, 2.1, 0), (a, H, 0), .006, MET, n=6) for a in (-.5, .5)]
    # rincón de Lana y Prada
    for k, (z, c) in enumerate(((12.6, '#5b4636'), (11.2, '#6f6250'))):
        with en(-11.0, z, -math.pi / 2):
            cama_perro(f'tela{c}#.95#0', ['tela#cdbd9e#.95#0', 'tela#a89878#.95#0'][k]); hueso(.30, .15, -.12, .6) if k else esfera((.30, .185, -.10), .034, '#b6d13a#.9#0'); punto('cama', 0, 0, 0, k=k)
    for k, z in enumerate((9.95, 9.55)):
        with en(-11.55, z): torno([(.001, .003), (.125, .003), (.135, .02), (.112, .075), (.104, .075), (.095, .03), (.001, .024)], ['#8a2f22#.35#0', '#c08a3a#.35#0'][k], 26); punto('plato', 0, 0, math.pi / 2, k=k)
    with en(-11.62, 10.35): torno([(.001, 0), (.15, 0), (.16, .46), (.165, .47), (.165, .50), (.001, .515)], '#d9d3c6#.4#0', 26); cil((-.04, .52, 0), (.04, .52, 0), .012, 'roblem', n=8); choca(-.16, .16, -.16, .16, .5); punto('comida', 0, 0, 0)
    planta(-11.4, 13.4, 1.2, 15); planta(1.4, 13.4, 1.25, 16); planta(-11.4, 2.7, 1.1, 20, 1); planta(1.35, 2.7, 1.0, 13)
    with en(x1 - .10, 5.7, math.pi / 2): cuadro(-.95, 1.75, 0, 1.0, 1.0, 3); cuadro(.95, 1.75, 0, 1.0, 1.0, 1)
    with en(x1 - .1, 8.6, math.pi / 2): tele(1.7, 1.75, 'resumen')
    punto('entrada', -5, 3.4, math.pi)
def reunion():
    global SALA; SALA = 'reunion'; x0, x1 = 2, 12; cx = 7; suelo(x0, x1, 2, 14, 'porcelanato'); ventanal(x0, x1, 14, 1); cristal(x0, x1, 2, cx); techo(x0, x1, 2, 14, [(cx - 1.1, z, 5.6) for z in (8,)] + [(cx + 1.1, 8, 5.6)], 'z'); PTS.setdefault(SALA, {}).update(caja=[x0, x1, 2, 14], puerta=[cx, 2]); caja(x0 + .078, H / 2, 8, .012, H, 11.9, 'yeso#40505a#.85#0'); caja(x1 - .078, H / 2, 8, .012, H, 11.9, 'roblem')
    tejido(cx, 8, 4.4, 7.6, 0, lambda a, b, n, q: (1 if min(a, n - 1 - a, b, q - 1 - b) in (1, 3) else 2 if (a * 3 + b) % 7 == 0 else 0), ['#5f666d', '#a89c86', '#545b63'], .20);
    with en(x1 - .0848, 8, math.pi / 2): listones(-5.95, 5.95, .10, H - .01, 0, 'roblem')
    with en(cx, 13.58, 0): aparador(3.4, .66, .42, 'roblem', 5); suculenta(-1.4, .66, 0, 1.8); torno([(.001, .66), (.16, .665), (.20, .73), (.19, .73), (.14, .675), (.001, .67)], ORO, 26, 1.1, 0); libros(-.3, .66, 0, 5); [botella(a, .66, .02, '#8fb0b4#.1#.1') for a in (.55, .66)]
    torno([(.001, .765), (.085, .765), (.09, .78), (.05, .80), (.001, .802)], '#1b1c1f#.4#0', 28, cx, 6.9); VETA[0] = 1; caja(cx, .735, 8, 1.7, .06, 5.8, 'nogalm', .02); VETA[0] = 0; [caja(cx, .355, z, .9, .70, .14, MET, .01) for z in (6.2, 9.8)]; choca(cx - .85, cx + .85, 5.1, 10.9, .78)
    k = 0
    for s in (-1, 1):
        for i in range(6): 
            with en(cx + s * 1.32, 5.75 + i * .90, s * math.pi / 2): silla('cuero#23262a#.45#0'); punto('asiento', 0, 0, 0, k=k); k += 1
    with en(cx, 4.45, math.pi): silla('cuero#7a4526#.45#0'); punto('misitio', 0, 0, 0)
    for s in (-1, 1): 
        for i in range(5): punto('depie', cx + s * 3.35, 5.6 + i * 1.05, s * math.pi / 2, k=k); k += 1
    for i in range(4): punto('depie', cx - 1.8 + i * 1.2, 12.1, 0, k=k); k += 1
    for i in range(4): caja(cx + rnd.uniform(-.45, .45), .770, 6 + i * 1.3, .21, .008, .29, '#e6e2d8#.8#0', .001, 1, ry=rnd.uniform(-.3, .3))
    [taza(cx + a, b, c) for a, b, c in ((-.62, 6.3, '#c9c4ba#.35#0'), (.6, 7.4, '#2b3036#.35#0'), (-.6, 9.2, '#7a2f22#.35#0'), (.62, 9.9, '#c9c4ba#.35#0'))]; torno([(.001, .765), (.06, .765), (.10, .82), (.03, .94), (.045, .97), (.04, .97)], '#39505a#.3#0', 22, cx, 8)
    with en(x1 - .12, 8, math.pi / 2): tele(3.6, 1.72, 'reunion')
    with en(x0 + .10, 8, -math.pi / 2): cuadro(-2.2, 1.75, 0, 1.1, 1.1, 0); cuadro(0, 1.75, 0, 1.1, 1.1, 2); cuadro(2.2, 1.75, 0, 1.1, 1.1, 4)
    planta(x0 + .55, 13.3, 1.2, 15); planta(x1 - .55, 13.3, 1.2, 22, 1); planta(x0 + .55, 2.7, 1.05, 14); planta(x1 - .55, 2.7, 1.05, 14)
def cascara():
    """muros entre salas y fachada: pertenecen a la sala que los ve; se duplican por lado con su grosor"""
    global SALA
    for sala, l in (('estudio1', [(-24, -14, -24, -2), (-8, -14, -8, -2)]), ('estudio3', [(24, -14, 24, -2), (8, -14, 8, -2)]), ('estudio4', [(-24, 2, -24, 14), (-12, 2, -12, 14)]), ('estudio5', [(24, 2, 24, 14), (12, 2, 12, 14)]), ('reunion', [(2, 2, 2, 14)])):
        SALA = sala; [muro(*q) for q in l]
def construir():
    estudio(0, -24, -8, -1); estudio(1, -8, 8, -1); estudio(2, 8, 24, -1); estudio(3, -24, -12, 1); estudio(4, 12, 24, 1); pasillo(); mio(); reunion(); cascara()

def a_blender():
    bpy.ops.wm.read_factory_settings(use_empty=True); mats = {}
    for sala, a in ACU.items():
        me = bpy.data.meshes.new(sala); v = np.concatenate(a['v']); 
        me.from_pydata(v.tolist(), [], a['f']); ns = list(dict.fromkeys(a['m'])); 
        for n in ns: mats.setdefault(n, None) or mats.__setitem__(n, bpy.data.materials.new(n)); me.materials.append(mats[n])
        me.polygons.foreach_set('material_index', [ns.index(k) for k in a['m']]); me.polygons.foreach_set('use_smooth', a['s']); u = me.uv_layers.new(name='UVMap'); u.data.foreach_set('uv', np.array([c for q in a['uv'] for c in q], np.float32).ravel()); ob = bpy.data.objects.new(sala, me); bpy.context.scene.collection.objects.link(ob); me.validate(); print(sala, len(v), len(a['f']), len(ns))
    return mats
def normales(ob):
    bpy.context.view_layer.objects.active = ob; [o.select_set(o == ob) for o in bpy.context.scene.objects]; bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38), keep_sharp_edges=False)
LADO = dict(mio=3072, reunion=2048, pasillo=2048)
if MODO == 'geo':
    construir(); a_blender()
    for ob in list(bpy.context.scene.objects):
        normales(ob)
        # coordenadas de luz: islas propias, sin solapes; vidrio y pantallas no ocupan
        me = ob.data; me.uv_layers.new(name='Luz'); me.uv_layers.active_index = 1; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(70), island_margin=.0, area_weight=0, correct_aspect=True, scale_to_bounds=False); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(rotate=True, margin=.0011, shape_method='AABB', margin_method='FRACTION'); bpy.ops.object.mode_set(mode='OBJECT'); print('uv', ob.name, flush=True)
    bpy.ops.wm.save_as_mainfile(filepath=TMP + '/oficina.blend'); json.dump(dict(col=COL, pts=PTS, alto=H), open(P + '/recursos/oficina/oficina.json', 'w'), separators=(',', ':'))
    bpy.ops.export_scene.gltf(filepath=P + '/recursos/oficina/oficina.glb', export_format='GLB', export_yup=False, export_animations=False, export_materials='PLACEHOLDER' if False else 'EXPORT', export_image_format='NONE')
if MODO == 'luz':
    sala = sys.argv[3]; ms = int(sys.argv[4]) if len(sys.argv) > 4 else 48; lado = int(sys.argv[5]) if len(sys.argv) > 5 else LADO.get(sala, 2048); bpy.ops.wm.open_mainfile(filepath=TMP + '/oficina.blend'); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; cy = sc.cycles; cy.device = 'CPU'; cy.samples = ms; cy.max_bounces = 6; cy.diffuse_bounces = 5; cy.caustics_reflective = cy.caustics_refractive = False; cy.sample_clamp_indirect = 6; sc.render.threads_mode = 'FIXED'; sc.render.threads = int(os.environ.get('HILOS', '4'))
    hx = lambda s: tuple((int(s[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)) + (1,); BASE = dict(roblem=(.44, .29, .16, 1), nogalm=(.17, .09, .05, 1), roble=(.42, .27, .15, 1), nogal=(.15, .08, .045, 1), porcelanato=(.62, .59, .55, 1), yeso=(.70, .68, .64, 1), piedra=(.36, .32, .27, 1), hoja=(.08, .16, .05, 1))
    for m in bpy.data.materials:
        m.use_nodes = True; t = m.node_tree; t.nodes.clear(); o = t.nodes.new('ShaderNodeOutputMaterial'); k = m.name.split('.')[0] if '#' not in m.name else m.name; p = k.split('#'); col = '#' + (p[1] if len(p) > 1 else 'ffffff')
        if p[0] == 'emi': s = t.nodes.new('ShaderNodeEmission'); s.inputs[0].default_value = hx(col); s.inputs[1].default_value = float(p[2]) * 3.2
        elif p[0].startswith('vidrio'): s = t.nodes.new('ShaderNodeBsdfTransparent'); s.inputs[0].default_value = (.93, .95, .94, 1)
        elif p[0].startswith('vinilo'): s = t.nodes.new('ShaderNodeBsdfTransparent')
        elif p[0].startswith('pantalla'): s = t.nodes.new('ShaderNodeEmission'); s.inputs[0].default_value = (.35, .5, .75, 1); s.inputs[1].default_value = .7
        else: s = t.nodes.new('ShaderNodeBsdfDiffuse'); s.inputs[0].default_value = BASE[p[0]] if p[0] in BASE and len(p) == 1 else hx(col) if len(p) > 1 else (.35, .3, .25, 1)
        t.links.new(s.outputs[0], o.inputs[0]); n = t.nodes.new('ShaderNodeTexImage'); t.nodes.active = n
    w = bpy.data.worlds.new('cielo'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .72, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 3.4
    L = bpy.data.lights.new('sol', 'SUN'); L.energy = 15; L.angle = .02; L.color = (1, .86, .68); so = bpy.data.objects.new('sol', L); sc.collection.objects.link(so); so.rotation_euler = Vector((-.38, -.52, -.78)).to_track_quat('-Z', 'Y').to_euler()
    me = bpy.data.meshes.new('tierra'); me.from_pydata([(-80, -.06, 80), (80, -.06, 80), (80, -.06, -80), (-80, -.06, -80)], [], [[0, 1, 2, 3]]); g = bpy.data.objects.new('tierra', me); sc.collection.objects.link(g); mt = bpy.data.materials.new('pasto'); mt.use_nodes = True; mt.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (.12, .17, .06, 1); me.materials.append(mt)
    if sala == 'mio':
        pl = bpy.data.lights.new('f', 'AREA'); pl.energy = 60; pl.color = (1, .42, .12); pl.size = .9; po = bpy.data.objects.new('f', pl); sc.collection.objects.link(po); po.location = (-11.45, .5, 8); po.rotation_euler = Vector((1, .05, 0)).to_track_quat('-Z', 'Y').to_euler()
    ob = bpy.data.objects[sala]; im = bpy.data.images.new('luz', lado, lado, float_buffer=True, alpha=False)
    for sl in ob.material_slots: sl.material.node_tree.nodes.active.image = im
    [x.select_set(x == ob) for x in sc.objects]; bpy.context.view_layer.objects.active = ob; ob.data.uv_layers.active_index = 1; ob.data.uv_layers['Luz'].active_render = False
    bk = sc.render.bake; bk.use_pass_direct = bk.use_pass_indirect = True; bk.use_pass_color = False; bk.margin = 3; bk.margin_type = 'EXTEND'; import time; t0 = time.time(); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=3, uv_layer='Luz')
    a = np.empty(lado * lado * 4, np.float32); im.pixels.foreach_get(a); np.save(f'{TMP}/{sala}.npy', a.reshape(lado, lado, 4)[..., :3].astype(np.float16)); print('luz', sala, lado, round(time.time() - t0), 's media', a.reshape(-1, 4)[:, :3].mean(0), 'p99', np.percentile(a.reshape(-1, 4)[:, :3], 99), flush=True)
