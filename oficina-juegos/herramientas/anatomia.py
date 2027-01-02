# Anatomía funcional en Blender: dobla cada articulación con volumen conservado, contrae los músculos entre su origen y su inserción,
# y guarda por vértice lo que la piel y la ropa cambian frente al doblado simple. Uso: anatomia.py <carpeta con mallas .raw/.json> <salida> [cuerpos…]
import bpy, sys, json, os, math, numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
ENT, SAL = sys.argv[1:3]; IDS = sys.argv[3:] or ['bruno', 'noa', 'anselmo', 'edna', 'marta']
CLAVES = ['codo', 'brazo_abajo', 'brazo_frente', 'cadera', 'rodilla', 'columna', 'codo_medio']
n3 = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
def base(d, r): d = n3(np.array(d, float)); z = n3(np.cross(d, r)); return np.stack([d, n3(np.cross(z, d)), z], 1)
orientar = lambda d0, r0, d, r: base(d, r) @ base(d0, r0).T
def rot(eje, a): return np.array(Matrix.Rotation(a, 3, Vector(eje)))
class Cuerpo:
    def __init__(s, id):
        s.j = json.load(open(f'{ENT}/{id}.json')); r = lambda k, t, c: np.fromfile(f'{ENT}/{id}_ropa_{k}.raw', t).reshape(-1, c) if c else np.fromfile(f'{ENT}/{id}_ropa_{k}.raw', t); s.P = np.array(s.j['P']).reshape(-1, 3); s.p = r('p', np.int16, 4)[:, :3] * s.j['E'] / 32767; s.nor = n3(r('n', np.int8, 4)[:, :3] / 127.); s.si = r('si', np.uint8, 4).astype(int); w = r('sw', np.uint8, 4).astype(float); s.sw = w / w.sum(1, keepdims=True); s.mat = r('x', np.uint8, 4)[:, 0]; tri = r('i0', np.uint16, 0).reshape(-1, 3).astype(int)
        u, ix, inv = np.unique(np.round(s.p, 5), axis=0, return_index=True, return_inverse=True); s.ix = ix; s.inv = inv.reshape(-1); s.v = s.p[ix]; t = s.inv[tri]; s.t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]; P = s.P; s.L1 = np.linalg.norm(P[5] - P[4]); s.L2 = np.linalg.norm(P[6] - P[5]); s.P1 = np.linalg.norm(P[11] - P[10]); s.P2 = np.linalg.norm(P[12] - P[11]); s.k = (s.P1 + s.P2) / .84
    def escena(s):
        bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; me = bpy.data.meshes.new('cuerpo'); me.from_pydata(s.v.tolist(), [], s.t.tolist()); me.update(); s.o = bpy.data.objects.new('cuerpo', me); sc.collection.objects.link(s.o); ar = bpy.data.armatures.new('esqueleto'); s.a = bpy.data.objects.new('esqueleto', ar); sc.collection.objects.link(s.a); bpy.context.view_layer.objects.active = s.a; bpy.ops.object.mode_set(mode='EDIT')
        for i in range(16): b = ar.edit_bones.new(f'h{i}'); b.head = s.P[i]; b.tail = s.P[i] + np.array([0, .06, 0])
        bpy.ops.object.mode_set(mode='POSE'); g = [s.o.vertex_groups.new(name=f'h{i}') for i in range(16)]
        for v, q in enumerate(s.ix):
            for j in range(4):
                h = s.si[q, j]; h = h if h < 16 else (6 if h < 31 else 9)
                if s.sw[q, j] > 0: g[h].add([v], float(s.sw[q, j]), 'ADD')
        m = s.o.modifiers.new('arm', 'ARMATURE'); m.object = s.a; m.use_deform_preserve_volume = True; c = s.o.modifiers.new('suave', 'CORRECTIVE_SMOOTH'); c.rest_source = 'ORCO'; c.smooth_type = 'LENGTH_WEIGHTED'; c.factor = .5; c.iterations = 10
    def pose(s, k, lado, q=1.):
        """matrices (giro, punto) de los 16 huesos para una postura; mismas reglas que js/humanos/cuerpo.js"""
        if k == 'codo_medio': k, q = 'codo', q * .5
        R = [np.eye(3) for _ in range(16)]; P = s.P[:16].copy(); sg = 1 if lado else -1; b = 7 if lado else 4; l = 13 if lado else 10; X = np.array([sg, 0, 0.]); FR = np.array([0, 0, -1.]); AB = np.array([0, -1., 0])
        def brazo(d1, d2, fr):
            R[b] = orientar(X, FR, d1, fr); P[b + 1] = P[b] + n3(np.array(d1, float)) * s.L1; R[b + 1] = orientar(X, FR, d2, fr if k != 'codo' else R[b] @ FR); P[b + 2] = P[b + 1] + n3(np.array(d2, float)) * s.L2; R[b + 2] = R[b + 1]
        if k == 'codo': a = math.radians(88) * q; brazo(X, rot((0, sg, 0), a) @ X, FR)
        if k == 'brazo_abajo': a = math.radians(84) * q; d = rot((0, 0, -sg), a) @ X; brazo(d, d, (-sg * .3, .0, -1))
        if k == 'brazo_frente': a = math.radians(86) * q; d = rot((0, sg, 0), a) @ X; brazo(d, d, (-sg * .55, 1, -.35))
        if k == 'cadera': a = math.radians(88) * q; r = rot((1, 0, 0), a); R[l] = r; P[l + 1] = P[l] + r @ (s.P[l + 1] - s.P[l]); R[l + 1] = r; P[l + 2] = P[l + 1] + r @ (s.P[l + 2] - s.P[l + 1]); R[l + 2] = r
        if k == 'rodilla': a = math.radians(-88) * q; r = rot((1, 0, 0), a); R[l + 1] = r; P[l + 2] = P[l + 1] + r @ (s.P[l + 2] - s.P[l + 1]); R[l + 2] = r
        if k == 'columna':
            a = math.radians(-45) * q; r = rot((1, 0, 0), a); m = rot((1, 0, 0), a / 2); P[2] = P[1] + m @ (s.P[2] - s.P[1]); R[1] = m; R[2] = r; P[3] = P[2] + r @ (s.P[3] - s.P[2]); R[3] = r
            for i in range(4, 10): R[i] = r; P[i] = P[2] + r @ (s.P[i] - s.P[2])
        return R, P
    def musculos(s, lado):
        """[nombre, hueso origen, punto, hueso inserción, punto, hueso del vientre, radio, respuesta, tono por postura]"""
        sg = 1 if lado else -1; b = 7 if lado else 4; l = 13 if lado else 10; P = s.P; k = s.k; H, C, M = P[b], P[b + 1], P[b + 2]; A, O, T = P[l], P[l + 1], P[l + 2]; x = lambda a, t, B, y=0, z=0: a + (B - a) * t + np.array([0, y, z]) * k; q = lambda a, dx, y, z: a + np.array([sg * dx, y, z]) * k; Pe = P[2]
        return [('biceps', b, x(H, .12, C, 0, -.030), b + 1, x(C, .14, M, 0, -.022), b, .036, 1.0, {'codo': .010}), ('triceps', b, x(H, .15, C, 0, .034), b + 1, x(C, -.06, M, 0, .034), b, .036, .8, {'codo': -.003}), ('braquiorradial', b, x(H, .78, C, .015, -.022), b + 1, x(C, .62, M, .012, -.012), b + 1, .026, .8, {'codo': .005}),
            ('deltoides', 2, q(H, -.035, .050, 0), b, x(H, .46, C, .036, 0), b, .045, .5, {'brazo_frente': .007, 'brazo_abajo': .004}), ('pectoral', 2, np.array([sg * .03, H[1] - .10 * k, Pe[2] - .10 * k]), b, x(H, .22, C, 0, -.036), 2, .052, .45, {'brazo_frente': .006}), ('dorsal', 2, np.array([sg * .05, H[1] - .26 * k, Pe[2] + .085 * k]), b, x(H, .18, C, -.01, .034), 2, .055, .35, {}),
            ('gluteo', 0, q(A, -.045, .085, .095), l, x(A, .30, O, 0, .065), 0, .070, .35, {'cadera': -.004}), ('cuadriceps', 0, q(A, .01, .075, -.085), l + 1, x(O, .09, T, 0, -.050), l, .060, .45, {'rodilla': .002, 'cadera': .004}), ('isquiotibiales', 0, q(A, -.02, -.035, .075), l + 1, x(O, .10, T, 0, .045), l, .052, .6, {'rodilla': .006}), ('gemelo', l, x(A, .93, O, 0, .045), l + 2, x(O, .96, T, 0, .050), l + 1, .046, .5, {'rodilla': .004})]
    def huesos_salientes(s, lado):
        """puntas óseas que asoman al doblar: olécranon y rótula"""
        b = 7 if lado else 4; l = 13 if lado else 10; return [('codo', s.P[b + 1] + np.array([0, 0, .035 * s.k]), .034, .009), ('rodilla', s.P[l + 1] + np.array([0, .01, -.050]) * s.k, .046, .008)]
    def doblar(s, R, P):
        for i in range(16):
            pb = s.a.pose.bones[f'h{i}']; m = np.eye(4); m[:3, :3] = R[i]; m[:3, 3] = P[i] - R[i] @ s.P[i]; pb.matrix = Matrix(m.tolist()) @ pb.bone.matrix_local
        bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); e = s.o.evaluated_get(dg); me = e.to_mesh(); v = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', v); n = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('normal', n); e.to_mesh_clear(); return v.reshape(-1, 3), n.reshape(-1, 3)
    def lbs(s, R, P):
        M = np.stack(R); t = np.stack([P[i] - R[i] @ s.P[i] for i in range(16)]); si = np.where(s.si < 16, s.si, np.where(s.si < 31, 6, 9)); A = (M[si] * s.sw[..., None, None]).sum(1); return A, (t[si] * s.sw[..., None]).sum(1)
    def capas(s, v):
        """la prenda de arriba nunca queda por dentro del pantalón: se separa 7 mm de él"""
        h = s.si[s.ix, 0]; m = s.mat[s.ix]; pan = np.bincount(m[(s.v[:, 1] > .2) & (s.v[:, 1] < .4) & (m != 5)]).argmax(); tp = s.t[(m[s.t] == pan).all(1)]
        if not len(tp): return v
        # el empuje se reparte entre vecinos de la misma prenda: la tela se desliza entera en vez de rasgarse
        arr = (m != pan) & (s.v[:, 1] > .3); ar = np.where(arr & (s.v[:, 1] < s.P[1][1] + .06 * s.k))[0]; e = np.concatenate([s.t[:, [0, 1]], s.t[:, [1, 2]], s.t[:, [2, 0]]]); e = e[arr[e].all(1)]; e = np.concatenate([e, e[:, ::-1]]); gr = np.bincount(e[:, 0], minlength=len(v)); v0 = v; D = np.zeros_like(v); bv = BVHTree.FromPolygons(v.tolist(), tp.tolist())
        for _ in range(6):
            w = v0 + D; F = np.zeros_like(v)
            for i in ar:
                q, n, _i, d = bv.find_nearest(Vector(w[i]), .05)
                if q is not None and (g := (Vector(w[i]) - q).dot(n)) < .006 and g > -.04: F[i] = np.array(n) * (.0065 - g)
            D += F
            for _ in range(3): z = np.zeros_like(D); np.add.at(z, e[:, 0], D[e[:, 1]]); D = np.where(gr[:, None] > 0, .4 * D + .6 * z / np.maximum(gr, 1)[:, None], D)
        return v0 + D
    def clave(s, k, lado):
        R, P = s.pose(k, lado); medio = k == 'codo_medio'; k = 'codo' if medio else k; v, n = s.doblar(R, P); v0, n0 = s.reposo; mv = lambda h, p: R[h] @ (p - s.P[h]) + P[h]; dv = np.zeros(len(v)); tela = np.array([.75, .8, .8, .9, .7, .15, 0, 0])[np.minimum(s.mat[s.ix], 7)]
        for nom, ho, po, hi, pi, hv, r, resp, tono in s.musculos(lado):
            L0 = np.linalg.norm(pi - po); L = np.linalg.norm(mv(hi, pi) - mv(ho, po)); r *= s.k; dr = r * (min(1.9, math.sqrt(L0 / max(L, .25 * L0))) - 1) * resp + tono.get(k, 0) * s.k * (.5 if medio else 1)
            if abs(dr) < 2e-4: continue
            d = pi - po; t = np.clip(((v0 - po) @ d) / (L0 * L0), 0, 1); q = v0 - (po + t[:, None] * d); dis = np.linalg.norm(q, axis=1); fu = n3(q); ang = np.clip((fu * n0).sum(1), 0, 1); dv += np.clip(dr, -.012, .024) * np.sin(np.pi * np.clip(t * 1.04 - .02, 0, 1)) ** 1.3 * np.exp(-(dis / (r * 1.9)) ** 2) * (.35 + .65 * ang)
        for kk, p, r, h in s.huesos_salientes(lado):
            if kk == k: dv += (.5 if medio else 1) * h * s.k * np.exp(-(np.linalg.norm(v0 - p, axis=1) / (r * s.k)) ** 2)
        v = s.capas(v + n * (dv * tela)[:, None]) if k in ('cadera', 'columna') else v + n * (dv * tela)[:, None]; me = bpy.data.meshes.new('t'); me.from_pydata(v.tolist(), [], s.t.tolist()); me.update(); n2 = np.empty(len(v) * 3); me.vertices.foreach_get('normal', n2); n2 = n2.reshape(-1, 3); bpy.data.meshes.remove(me)
        # lo que falta, en el marco del hueso principal de cada vértice (giro puro: nunca se dispara aunque el doblado simple colapse)
        A, t = s.lbs(R, P); h = s.si[:, 0]; h = np.where(h < 16, h, np.where(h < 31, 6, 9)); I = np.stack(R)[h].transpose(0, 2, 1); vl = np.einsum('nij,nj->ni', A, s.p) + t; d = np.einsum('nij,nj->ni', I, v[s.inv] - vl)
        nr = lambda q: (lambda me: (me.from_pydata(q.tolist(), [], s.t.tolist()), me.update(), me)[2])(bpy.data.meshes.new('l')); ml = nr(vl[s.ix]); nl = np.empty(len(v) * 3); ml.vertices.foreach_get('normal', nl); nl = nl.reshape(-1, 3); bpy.data.meshes.remove(ml); return d, np.einsum('nij,nj->ni', I, n2[s.inv] - nl[s.inv])
    def hornea(s):
        s.escena(); s.reposo = s.doblar([np.eye(3)] * 16, s.P[:16]); x = s.p[:, 0]; D = []; N = []
        for k in CLAVES:
            if k == 'columna': d, n = s.clave(k, 1)
            else: (d0, e0), (d1, e1) = s.clave(k, 0), s.clave(k, 1); w = np.clip((x + .035) / .07, 0, 1)[:, None]; d = d0 * (1 - w) + d1 * w; n = e0 * (1 - w) + e1 * w
            l = np.linalg.norm(d, axis=1, keepdims=True); d *= np.minimum(1, .07 / (l + 1e-9)); D.append(d); N.append(n); print(f'  {k}: media {l.mean() * 1000:.1f} mm, máxima {l.max() * 1000:.0f} mm, vértices > 3 mm: {(l > .003).sum()}')
        return np.stack(D), np.stack(N)
if __name__ == '__main__':
    for id in IDS:
        s = Cuerpo(id); print(id, len(s.p)); D, N = s.hornea(); esc = np.abs(D).reshape(len(CLAVES), -1).max(1); q = lambda a: np.clip(np.round(a * 127), -127, 127).astype(np.int8); z = lambda a: np.concatenate([a, np.zeros((*a.shape[:2], 1))], 2); cab = np.array([len(s.p), len(CLAVES)], np.uint32).tobytes() + esc.astype(np.float32).tobytes(); open(f'{SAL}/{id}_anat.bin', 'wb').write(cab + q(z(D / esc[:, None, None])).tobytes() + q(z(N / 2)).tobytes())
        for k in CLAVES[:5]:  # comprobación a media flexión: error medio en la zona de la articulación, doblado simple contra corregido
            i = CLAVES.index(k); qq = .75 if k == 'codo' else .5; R, P = s.pose(k, 1, qq); v, n = s.doblar(R, P); A, t = s.lbs(R, P); vl = np.einsum('nij,nj->ni', A, s.p) + t; h = s.si[:, 0]; h = np.where(h < 16, h, np.where(h < 31, 6, 9)); z_ = (np.linalg.norm(D[i], axis=1) > .003) & (s.p[:, 0] > .03); e0 = np.linalg.norm(v[s.inv] - vl, axis=1)[z_]; e1 = np.linalg.norm(v[s.inv] - vl - .5 * np.einsum('nij,nj->ni', np.stack(R)[h], D[i] + (D[6] if k == 'codo' else 0)), axis=1)[z_]; print(f'  media flexión {k}: {e0.mean() * 1000:.1f} -> {e1.mean() * 1000:.1f} mm')
        if os.environ.get('GUARDA'): bpy.ops.wm.save_as_mainfile(filepath=f"{os.environ['GUARDA']}/{id}.blend")
