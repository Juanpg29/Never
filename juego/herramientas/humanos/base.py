"""Bases anatómicas con licencia libre: cuerpo CC0 (malla y objetivos de MakeHuman, sin su código AGPL) y cabeza MIT (USC ICT-FaceKit).
Se leen una vez y quedan en una caché .npz. Rutas por variables de entorno: MH_DATA, ICT_DATA, HUM_CACHE."""
import os, json, glob, re
from concurrent.futures import ProcessPoolExecutor
import numpy as np
MH = os.environ.get('MH_DATA', ''); ICT = os.environ.get('ICT_DATA', ''); CACHE = os.environ.get('HUM_CACHE', '/tmp/humanos')
GIRO = np.array([-1.0, 1.0, -1.0])  # ambos modelos miran a +z; el juego mira a -z

def leer_obj(r, solo_v=False):
    v, vt, fv, ft, g, gs, gn = [], [], [], [], [], [], 0
    with open(r) as h:
        for l in h:
            if l.startswith('v '): v.append([float(x) for x in l.split()[1:4]])
            elif solo_v: continue
            elif l.startswith('vt '): vt.append([float(x) for x in l.split()[1:3]])
            elif l.startswith('g '): gs.append(l[2:].strip()); gn = len(gs) - 1
            elif l.startswith('f '):
                p = [q.split('/') for q in l.split()[1:]]; a = [int(q[0]) - 1 for q in p]; b = [int(q[1]) - 1 if len(q) > 1 and q[1] else 0 for q in p]
                if len(a) == 3: a.append(a[2]); b.append(b[2])
                fv.append(a[:4]); ft.append(b[:4]); g.append(gn)
    if solo_v: return np.array(v, np.float32)
    return dict(v=np.array(v, np.float32), vt=np.array(vt, np.float32), fv=np.array(fv, np.int32), ft=np.array(ft, np.int32), g=np.array(g, np.int32), gs=np.array(gs))

def _v(r): return leer_obj(r, True)
def cabeza():
    f = CACHE + '/ict.npz'
    if not os.path.exists(f):
        os.makedirs(CACHE, exist_ok=True); d = ICT + '/FaceXModel/'; b = leer_obj(d + 'generic_neutral_mesh.obj'); ex = json.load(open(d + 'vertex_indices.json'))['expressions'] + ['PupilDilate_L', 'PupilDilate_R']
        ids = sorted(glob.glob(d + 'identity*.obj')); 
        with ProcessPoolExecutor(4) as p: I = list(p.map(_v, ids, chunksize=4)); X = list(p.map(_v, [d + e + '.obj' for e in ex], chunksize=4))
        n = len(b['v']); np.savez(f, **b, ident=np.stack([i[:n] - b['v'] for i in I]).astype(np.float32), expr=np.stack([x[:n] - b['v'] for x in X]).astype(np.float32), nombres=np.array(ex))
    return dict(np.load(f, allow_pickle=False))

def _objetivo(r):
    with open(r) as h: a = np.array([l.split()[:4] for l in h if l.strip() and l[0] != '#'], np.float64)
    return (a[:, 0].astype(np.int32), a[:, 1:4].astype(np.float32)) if a.size else (np.zeros(0, np.int32), np.zeros((0, 3), np.float32))
_ob = {}
def objetivo(r):
    if r not in _ob:
        f = f'{MH}/targets/{r}.target'; _ob[r] = _objetivo(f) if os.path.exists(f) else None
    return _ob[r]
_mh = None
def malla_mh():
    global _mh
    if _mh is None:
        _mh = leer_obj(MH + '/3dobjs/base.obj'); _mh['rig'] = json.load(open(MH + '/rigs/default.mhskel')); _mh['pesos'] = json.load(open(MH + '/rigs/default_weights.mhw'))['weights']
    return _mh

def cuerpo(genero=1.0, edad=30, musculo=0.5, peso=0.5, altura=0.5, ideal=0.6, mezcla=(1, 0, 0), detalles=None):
    """Interpola los objetivos macro. genero 0 mujer .. 1 hombre; edad en años (solo adultos); musculo, peso, altura e ideal en 0..1."""
    if edad < 18: raise ValueError('El generador solo crea personas adultas (18 años o más)')
    m = malla_mh(); v = m['v'].copy(); vieja = np.clip((edad - 25) / 65, 0, 1); G = [('male', genero), ('female', 1 - genero)]; A = [('young', 1 - vieja), ('old', vieja)]
    tri = lambda x, n: [(f'min{n}', max(0, 1 - 2 * x)), (f'average{n}', 1 - abs(2 * x - 1)), (f'max{n}', max(0, 2 * x - 1))]
    def pon(r, w):
        if w > 1e-4 and (t := objetivo(r)) is not None: v[t[0]] += t[1] * w
    al = [('minheight', max(0, 1 - 2 * altura)), ('maxheight', max(0, 2 * altura - 1))]; pr = [('idealproportions', max(0, 2 * ideal - 1)), ('uncommonproportions', max(0, 1 - 2 * ideal))]
    for g, wg in G:
        for a, wa in A:
            for e, we in zip(('caucasian', 'african', 'asian'), mezcla): pon(f'macrodetails/{e}-{g}-{a}', wg * wa * we / sum(mezcla))
            for mu, wm in tri(musculo, 'muscle'):
                for pe, wp in tri(peso, 'weight'):
                    w = wg * wa * wm * wp
                    if w < 1e-4: continue
                    pon(f'macrodetails/universal-{g}-{a}-{mu}-{pe}', w)
                    for h, wh in al: pon(f'macrodetails/height/{g}-{a}-{mu}-{pe}-{h}', w * wh)
                    for p, wq in pr: pon(f'macrodetails/proportions/{g}-{a}-{mu}-{pe}-{p}', w * wq)
    for r, w in (detalles or {}).items(): pon(r, w)
    return v * GIRO * 0.1  # decímetros a metros

def juntas(v):
    r = malla_mh()['rig']; J = {k: v[i].mean(0) for k, i in r['joints'].items()}; return {b: (J[d['head']], J[d['tail']]) for b, d in r['bones'].items()}

def recordar(nombre, clave, fn, codigo=()):
    import hashlib, pickle; h = hashlib.sha1(json.dumps(clave, sort_keys=True, default=lambda a: np.round(np.asarray(a, float), 5).tolist()).encode())
    for c in codigo: h.update(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), c), 'rb').read())
    f = os.path.join(os.environ.get('HUM_CACHE', '/tmp'), f'{nombre}_{h.hexdigest()[:16]}.pkl')
    if os.path.exists(f): return pickle.load(open(f, 'rb'))
    r = fn(); pickle.dump(r, open(f, 'wb')); return r
def guardar(ruta, **k):
    """Contenedor sencillo para pasar matrices a Node: longitud, cabecera JSON y datos alineados."""
    T = {'float32': 'f32', 'int32': 'i32', 'uint8': 'u8'}; c, b, o = {}, [], 0
    for n, a in k.items():
        a = np.ascontiguousarray(a); a = a.astype(np.uint8 if a.dtype in (bool, np.uint8) else np.int32 if a.dtype.kind in 'iu' else np.float32); d = a.tobytes(); d += b'\0' * (-len(d) % 4); c[n] = [T[str(a.dtype)], o, list(a.shape)]; b.append(d); o += len(d)
    h = json.dumps(c).encode(); h += b' ' * (-len(h) % 4)
    with open(ruta, "wb") as s: s.write(len(h).to_bytes(4, 'little')); s.write(h); [s.write(x) for x in b]
def comun(f):
    """Lo que comparten todas las cabezas: topología, uv y expresiones."""
    import piel; c = cabeza(); uv = piel.a_atlas(c['vt']); ft, fv = c['ft'][:21496], c['fv'][:21496]; us, inv = np.unique(np.stack([ft.ravel(), fv.ravel()], 1), axis=0, return_inverse=True); q = inv.reshape(-1, 4); t = np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]]); reg = np.zeros(21496, int)
    for i, (a, b) in enumerate(piel.REG.values()): reg[a:b] = i
    reg = np.tile(reg, 2); ok = (t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2]); v = us[:, 1]; n = [str(x) for x in c['nombres'] if not str(x).startswith('Pupil')]; guardar(f, v=c['v'][v] * [-.01, .01, -.01], de=v, uv=uv[us[:, 0]], f=t[ok], reg=reg[ok], expr=c['expr'][:len(n)][:, v] * [-.01, .01, -.01]); json.dump(n, open(f + '.json', 'w'))
