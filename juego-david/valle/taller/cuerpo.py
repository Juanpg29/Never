"""Cuerpos humanos a partir de los datos CC0 de MakeHuman / MPFB (malla hm08, targets, pesos).
No usa código de MakeHuman: lee sus archivos de datos. Unidades: metros, +Y arriba, mira a +Z."""
import os, json, sys
import numpy as np, scipy.sparse as sp
F = os.environ.get('FUENTES', '/tmp/claude-0/s/868166394722/scratchpad/mh')
MH = F + '/mh_git/makehuman/data'; DEB = F + '/deb/x/usr/share/makehuman/data'; MP = F + '/mpfb2/src/mpfb/data'

def lee_obj(p):
    v, vt, f, ft, g, gn, cur = [], [], [], [], [], [], None
    for l in open(p):
        t = l.split()
        if not t: continue
        if t[0] == 'v': v.append([float(x) for x in t[1:4]])
        elif t[0] == 'vt': vt.append([float(x) for x in t[1:3]])
        elif t[0] == 'g': cur = t[1]
        elif t[0] == 'f':
            a = [x.split('/') for x in t[1:]]
            i = [int(x[0]) - 1 for x in a]; j = [int(x[1]) - 1 if len(x) > 1 and x[1] else 0 for x in a]
            if len(i) == 3: i.append(i[0]); j.append(j[0])
            f.append(i[:4]); ft.append(j[:4]); g.append(cur)
    return np.array(v), np.array(vt), np.array(f), np.array(ft), np.array(g)

V0, VT, FC, FT, FG = lee_obj(MH + '/3dobjs/base.obj'); NV = len(V0)
_t = {}
def target(n):
    if n not in _t:
        d = np.zeros((NV, 3))
        for l in open(f'{MH}/targets/{n}.target'):
            if l[0] == '#': continue
            t = l.split()
            if len(t) >= 4: d[int(t[0])] = [float(x) for x in t[1:4]]
        _t[n] = d
    return _t[n]

def componer(rec):
    """rec: {target: peso}. Un nombre con '*' se aplica a l- y r-."""
    v = V0.copy()
    for n, w in rec.items():
        if w == 0: continue
        for m in ([n.replace('*', 'l'), n.replace('*', 'r')] if '*' in n else [n]): v += w * target(m)
    return v

JO = {g[6:]: np.unique(FC[FG == g]) for g in np.unique(FG) if g.startswith('joint-')}
RIG = json.load(open(MP + '/rigs/standard/rig.game_engine.json')); RIG = RIG.get('bones', RIG)
PES = json.load(open(MP + '/rigs/standard/weights.game_engine.json'))['weights']
_orden = []
def _mete(b):
    if b in _orden: return
    if RIG[b]['parent']: _mete(RIG[b]['parent'])
    _orden.append(b)
for b in RIG: _mete(b)
HUESOS = _orden; PADRE = [HUESOS.index(RIG[b]['parent']) if RIG[b]['parent'] else -1 for b in HUESOS]
W0 = np.zeros((NV, len(HUESOS)))
for b, l in PES.items():
    for i, w in l: W0[i, HUESOS.index(b)] = w
_s = W0.sum(1); W0[_s == 0, HUESOS.index('pelvis')] = 1; W0 /= W0.sum(1, keepdims=True)

def articulaciones(v):
    r = np.zeros((len(HUESOS), 3))
    for i, b in enumerate(HUESOS):
        h = RIG[b]['head']
        if h['strategy'] == 'CUBE': r[i] = v[JO[h['cube_name'][6:]]].mean(0)
        elif h['strategy'] == 'VERTEX': r[i] = v[h['vertex_index']]
        elif h['strategy'] == 'MEAN': r[i] = v[h['vertex_indices']].mean(0)
        else: raise SystemExit(str((b, h)))
    r[HUESOS.index('Root')] = 0
    return r

def mhclo(p, v):
    """Ajusta una prenda/proxy al cuerpo. Devuelve verts, uv, caras, caras uv, pesos."""
    d = os.path.dirname(p); esc = {}; ref = []; obj = None; modo = None; borra = []
    for l in open(p):
        t = l.split()
        if not t or t[0][0] == '#': continue
        if t[0] == 'obj_file': obj = t[1]
        elif t[0] in ('x_scale', 'y_scale', 'z_scale'): esc[t[0][0]] = (int(t[1]), int(t[2]), float(t[3]))
        elif t[0] == 'verts': modo = 'v'
        elif t[0] in ('weights', 'delete_verts', 'material', 'vertexboneweights_file'): modo = None if t[0] != 'delete_verts' else 'd'
        elif modo == 'v' and t[0].lstrip('-').isdigit():
            if len(t) == 1: ref.append((int(t[0]),) * 3 + (1, 0, 0, 0, 0, 0))
            else: ref.append(tuple(int(x) for x in t[:3]) + tuple(float(x) for x in t[3:9]))
    r = np.array(ref); I = r[:, :3].astype(int); B = r[:, 3:6].astype(float); O = r[:, 6:9].astype(float)
    for k, e in enumerate('xyz'):
        if e in esc: a, b, c = esc[e]; O[:, k] *= abs(v[a, k] - v[b, k]) / c
    vv = np.einsum('ij,ijk->ik', B, v[I]) + O
    ww = np.einsum('ij,ijk->ik', np.clip(B, 0, None), W0[I]); ww /= ww.sum(1, keepdims=True)
    q = f'{d}/{obj}'
    if os.path.exists(q): _, vt, f, ft, _g = lee_obj(q)
    else:
        z = np.load(q[:-4] + '.npz', allow_pickle=False)
        f = z['fvert'].astype(int); vt = z['texco']; ft = z['fuvs'].astype(int)
    return dict(v=vv, vt=vt, f=f, ft=ft, w=ww, I=I, B=B)

# --- subdivisión de Catmull-Clark como operador lineal: sirve igual para posición, pesos y expresiones
def subdividir(f, n):
    """f: caras quad (triángulos con el 4.º = 1.º no admitidos). Devuelve matriz (nuevo x viejo) y caras."""
    m = len(f); E = np.stack([f, np.roll(f, -1, 1)], 2).reshape(-1, 2); Es = np.sort(E, 1)
    u, inv, cnt = np.unique(Es, axis=0, return_inverse=True, return_counts=True); inv = inv.ravel(); ne = len(u)
    cara = np.repeat(np.arange(m), 4)
    P = sp.csr_matrix((np.full(m * 4, .25), (cara, f.ravel())), (m, n))
    M = sp.csr_matrix((np.full(ne * 2, .5), (np.repeat(np.arange(ne), 2), u.ravel())), (ne, n))
    A = sp.csr_matrix((np.ones(m * 4), (inv, cara)), (ne, m)); borde = cnt != 2
    Ed = sp.diags(np.where(borde, 0, .5)) @ (sp.diags(1 / np.maximum(cnt, 1)) @ A @ P) + sp.diags(np.where(borde, 1, .5)) @ M
    VF = sp.csr_matrix((np.ones(m * 4), (f.ravel(), cara)), (n, m)); k = np.asarray(VF.sum(1)).ravel(); k1 = np.maximum(k, 1)
    VE = sp.csr_matrix((np.ones(ne * 2), (u.ravel(), np.repeat(np.arange(ne), 2))), (n, ne)); ke = np.maximum(np.asarray(VE.sum(1)).ravel(), 1)
    eb = np.zeros(n, bool); eb[u[borde].ravel()] = True
    I = sp.identity(n, format='csr')
    gen = sp.diags(1 / k1) @ (sp.diags(1 / k1) @ VF @ P) + sp.diags(2 / k1) @ (sp.diags(1 / ke) @ VE @ M) + sp.diags((k1 - 3) / k1) @ I
    VEb = VE @ sp.diags(borde.astype(float)); kb = np.maximum(np.asarray(VEb.sum(1)).ravel(), 1)
    bor = .5 * I + .5 * (sp.diags(1 / kb) @ VEb @ M)
    VV = sp.diags((~eb).astype(float)) @ gen + sp.diags(eb.astype(float)) @ bor
    e = inv.reshape(m, 4) + n; c = np.arange(m) + n + ne
    nf = np.stack([np.stack([f[:, i], e[:, i], c, e[:, i - 1]], 1) for i in range(4)], 1).reshape(-1, 4)
    return sp.vstack([VV, Ed, P]).tocsr(), nf

def subdividir_uv(ft, vt):
    m = len(ft); n = len(vt); E = np.stack([ft, np.roll(ft, -1, 1)], 2).reshape(-1, 2)
    u, inv = np.unique(np.sort(E, 1), axis=0, return_inverse=True); inv = inv.ravel(); ne = len(u)
    nv = np.concatenate([vt, vt[u].mean(1), vt[ft].mean(1)]); e = inv.reshape(m, 4) + n; c = np.arange(m) + n + ne
    return nv, np.stack([np.stack([ft[:, i], e[:, i], c, e[:, i - 1]], 1) for i in range(4)], 1).reshape(-1, 4)

def normales(v, f):
    a, b, c, d = (v[f[:, i]] for i in range(4)); n = np.cross(c - a, d - b); r = np.zeros_like(v)
    for i in range(4): np.add.at(r, f[:, i], n)
    return r / np.maximum(np.linalg.norm(r, axis=1, keepdims=True), 1e-12)

def soldar(f, ft):
    """Une índices de posición y uv en vértices de GPU. Devuelve (ip, iu, triángulos)."""
    k = f.ravel().astype(np.int64) * 10**7 + ft.ravel(); u, i, inv = np.unique(k, return_index=True, return_inverse=True)
    q = inv.reshape(-1, 4); t = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
    t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
    return f.ravel()[i], ft.ravel()[i], t

class GLB:
    def __init__(s): s.b = bytearray(); s.j = dict(asset=dict(version='2.0', generator='David - taller/cuerpo.py'), scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], accessors=[], bufferViews=[], materials=[], images=[], textures=[], samplers=[dict(magFilter=9729, minFilter=9987)])
    def bv(s, d, tgt=None):
        while len(s.b) % 4: s.b.append(0)
        r = dict(buffer=0, byteOffset=len(s.b), byteLength=len(d)); s.b += d
        if tgt: r['target'] = tgt
        s.j['bufferViews'].append(r); return len(s.j['bufferViews']) - 1
    def acc(s, a, tipo, comp=None, tgt=None, mm=False):
        ct = {np.float32: 5126, np.uint32: 5125, np.uint16: 5123, np.uint8: 5121}[a.dtype.type]
        r = dict(bufferView=s.bv(a.tobytes(), tgt), componentType=ct, count=len(a), type=tipo)
        if mm: r['min'] = a.min(0).tolist(); r['max'] = a.max(0).tolist()
        s.j['accessors'].append(r); return len(s.j['accessors']) - 1
    def imagen(s, ruta):
        m = 'image/png' if ruta.endswith('png') else 'image/jpeg' if ruta.endswith('jpg') else 'image/webp'
        s.j['images'].append(dict(bufferView=s.bv(open(ruta, 'rb').read()), mimeType=m, name=os.path.basename(ruta)))
        s.j['textures'].append(dict(sampler=0, source=len(s.j['images']) - 1)); return len(s.j['textures']) - 1
    def esqueleto(s, pos):
        b0 = len(s.j['nodes'])
        for i, b in enumerate(HUESOS):
            p = pos[i] - (pos[PADRE[i]] if PADRE[i] >= 0 else 0)
            s.j['nodes'].append(dict(name=b, translation=[float(x) for x in p], children=[b0 + k for k in range(len(HUESOS)) if PADRE[k] == i]))
        for n in s.j['nodes']:
            if not n.get('children'): n.pop('children', None)
        ib = np.tile(np.eye(4, dtype=np.float32), (len(HUESOS), 1, 1)); ib[:, 3, :3] = -pos
        s.j['skins'] = [dict(joints=list(range(b0, b0 + len(HUESOS))), inverseBindMatrices=s.acc(ib.reshape(-1, 16).astype(np.float32), 'MAT4'), skeleton=b0)]
        s.j['scenes'][0]['nodes'].append(b0)
    def malla(s, nombre, v, uv, t, mat, w=None, n=None, morf=None, extra=None):
        """v,uv,w por vértice de GPU; morf {nombre: delta}."""
        A = dict(POSITION=s.acc(v.astype(np.float32), 'VEC3', tgt=34962, mm=True), TEXCOORD_0=s.acc(uv.astype(np.float32), 'VEC2', tgt=34962))
        if n is not None: A['NORMAL'] = s.acc(n.astype(np.float32), 'VEC3', tgt=34962)
        if w is not None:
            o = np.argsort(-w, 1)[:, :4]; x = np.take_along_axis(w, o, 1); x /= x.sum(1, keepdims=True); o[x < 1e-4] = 0
            A['JOINTS_0'] = s.acc(o.astype(np.uint8), 'VEC4', tgt=34962); A['WEIGHTS_0'] = s.acc(x.astype(np.float32), 'VEC4', tgt=34962)
        for k, a in (extra or {}).items(): A[k] = s.acc(a.astype(np.float32), {1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4'}[a.shape[1]], tgt=34962)
        p = dict(attributes=A, indices=s.acc(t.ravel().astype(np.uint32), 'SCALAR', tgt=34963), material=mat); m = dict(name=nombre, primitives=[p])
        if morf:
            p['targets'] = [dict(POSITION=s.acc(d.astype(np.float32), 'VEC3', mm=True), **({'NORMAL': s.acc(dn.astype(np.float32), 'VEC3')} if dn is not None else {})) for d, dn in morf.values()]
            m['weights'] = [0.] * len(morf); m['extras'] = dict(targetNames=list(morf))
        s.j['meshes'].append(m); nd = dict(name=nombre, mesh=len(s.j['meshes']) - 1)
        if w is not None: nd['skin'] = 0
        s.j['nodes'].append(nd); s.j['scenes'][0]['nodes'].append(len(s.j['nodes']) - 1)
    def material(s, nombre, **k):
        s.j['materials'].append(dict(name=nombre, **k)); return len(s.j['materials']) - 1
    def guarda(s, p):
        import struct
        s.j = {k: v for k, v in s.j.items() if v != []}
        while len(s.b) % 4: s.b.append(0)
        s.j['buffers'] = [dict(byteLength=len(s.b))]; js = json.dumps(s.j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
        open(p, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(s.b)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(s.b), 0x004E4942) + bytes(s.b))
