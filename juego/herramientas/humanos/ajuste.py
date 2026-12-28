"""Lleva un cuerpo paramétrico al esqueleto de 46 huesos del juego conservando sus proporciones.
La malla se modela y se viste en su postura de reposo (brazos a 45°) y se deshace la deformación con la inversa exacta de las matrices
mezcladas: cuando el personaje baja los brazos en el juego recupera la forma esculpida, sin pérdida de volumen."""
import re, numpy as np, base
HUESOS = ['cadera', 'abdomen', 'pecho', 'cabeza', 'brazoI', 'antebrazoI', 'manoI', 'brazoD', 'antebrazoD', 'manoD', 'musloI', 'espinillaI', 'pieI', 'musloD', 'espinillaD', 'pieD']
# Mano del juego (debe coincidir con DEDOS en web/js/escena/cuerpo.js): base, dirección, falanges
DEDOS = [((.024, -.008, -.026), (.62, -.18, -.76), (.042, .032, .026)), ((.094, 0, -.03), (1, 0, -.05), (.042, .026, .021)), ((.098, .002, -.009), (1, 0, 0), (.047, .029, .022)), ((.094, 0, .012), (1, 0, .04), (.043, .027, .021)), ((.086, -.003, .031), (1, 0, .09), (.034, .02, .018))]
OJO = np.array([0, .125, -.085])
u = lambda a: a / np.linalg.norm(a)
nh = lambda i, d, f: 16 + 15 * i + d * 3 + f

def marco(d, r):  # base ortonormal con x=d y el segundo eje cercano a r
    d = u(np.asarray(d, float)); z = u(np.cross(d, r)); return np.stack([d, np.cross(z, d), z], 1)
def giro(d0, r0, d, r): return marco(d, r) @ marco(d0, r0).T

def grupo(n):
    """Hueso de la base anatómica -> hueso del juego."""
    lado = 0 if n.endswith('.L') else 1; b = n.split('.')[0]
    if m := re.match(r'finger(\d)-(\d)', b): return nh(lado, int(m[1]) - 1, int(m[2]) - 1)
    for p, k in (('upperleg', 10), ('lowerleg', 11), ('foot', 12), ('toe', 12)):
        if b.startswith(p): return k + 3 * lado
    for p, k in (('upperarm', 4), ('lowerarm', 5), ('wrist', 6), ('metacarpal', 6)):
        if b.startswith(p): return k + 3 * lado
    if b in ('root', 'spine05', 'spine04') or b.startswith('pelvis'): return 0
    if b == 'spine03': return 1
    if b in ('spine02', 'spine01', 'neck01') or b.startswith(('breast', 'clavicle', 'shoulder')): return 2
    return 3

def pesos46():
    m = base.malla_mh(); W = np.zeros((len(m['v']), 46), np.float32)
    for b, l in m['pesos'].items():
        a = np.array(l); W[a[:, 0].astype(int), grupo(b)] += a[:, 1]
    s = W.sum(1, keepdims=True); W[s[:, 0] == 0, 0] = 1; W /= W.sum(1, keepdims=True); return cuatro(W)
def cuatro(W):
    W = W.copy(); c = np.sort(W, 1)[:, -4][:, None]; W[W < c] = 0; W[W < .01] = 0; return W / W.sum(1, keepdims=True)

def esqueleto(J, ojos):
    """Devuelve P (46 articulaciones en la postura base del juego) y A (46 matrices base->reposo)."""
    P = np.zeros((46, 3)); A = np.repeat(np.eye(4)[None], 46, 0); h = lambda b: np.asarray(J[b][0], float); t = lambda b: np.asarray(J[b][1], float)
    cad = (h('upperleg01.L') + h('upperleg01.R')) / 2; hom = (h('upperarm01.L') + h('upperarm01.R')) / 2; k = (hom[1] - cad[1]) / .51
    P[0] = cad + [0, .05 * k, 0]; P[1] = cad + [0, .19 * k, 0]; P[2] = cad + [0, .39 * k, 0]; P[3] = ojos - OJO
    def pon(i, R, q, s=1.0): A[i, :3, :3] = R * s; A[i, :3, 3] = q - A[i, :3, :3] @ P[i]
    for L, s, a in (('L', -1, 0), ('R', 1, 1)):
        S = lambda n: h(f'{n}.{L}'); X = np.array([s, 0, 0.]); F = np.array([0, 0, -1.]); Y = np.array([0, -1., 0])
        ho, co, mu = S('upperarm01'), S('lowerarm01'), S('wrist'); b = 4 + 3 * a
        nud = [h(f'finger{d}-1.{L}') for d in range(1, 6)]; dm = u(nud[2] - mu); tr = nud[1] - nud[4]; tr = u(tr - tr @ dm * dm); pal = np.cross(dm, tr) * s; pal = pal if pal @ (cad - mu) > 0 or True else -pal
        Rm = giro(X, F, dm, tr); polo = co - (ho + mu) / 2; polo = polo - polo @ u(co - ho) * u(co - ho); fr = -u(polo) if np.linalg.norm(polo) > .004 else F
        if fr @ F < .2: fr = u(fr + F)
        L1, L2 = np.linalg.norm(co - ho), np.linalg.norm(mu - co)
        P[b] = ho; P[b + 1] = ho + X * L1; P[b + 2] = P[b + 1] + X * L2
        pon(b, giro(X, F, co - ho, fr), ho); pon(b + 1, giro(X, F, mu - co, u(Rm @ F * .65 + fr * .35)), co); sm = np.linalg.norm(nud[2] - mu) / np.hypot(.098, .009); pon(b + 2, Rm, mu, sm)
        for d, (q, dr, l) in enumerate(DEDOS):
            dr = u(np.array([dr[0] * s, dr[1], dr[2]])); p = P[b + 2] + np.array([q[0] * s, q[1], q[2]]); ref = F if d else np.array([0, 1., 0])
            for f in range(3):
                i = nh(a, d, f); P[i] = p; p = p + dr * l[f]; H, T = h(f'finger{d + 1}-{f + 1}.{L}'), t(f'finger{d + 1}-{f + 1}.{L}'); dd = u(T - H); e = np.linalg.norm(T - H) / l[f]
                R = giro(dr, ref, dd, Rm @ ref); lat = sm; pon(i, R @ (np.outer(dr, dr) * e + (np.eye(3) - np.outer(dr, dr)) * lat), H)
        ca, ro, to = S('upperleg01'), S('lowerleg01'), S('foot'); b = 10 + 3 * a; P1, P2 = np.linalg.norm(ro - ca), np.linalg.norm(to - ro)
        P[b] = ca; P[b + 1] = ca + Y * P1; P[b + 2] = P[b + 1] + Y * P2; pon(b, giro(Y, F, ro - ca, F), ca); pon(b + 1, giro(Y, F, to - ro, F), ro); pon(b + 2, np.eye(3), to)
    return P, A

def a_base(v, W, A):  # reposo -> postura base
    M = np.einsum('vb,bij->vij', W.astype(float), A); return np.linalg.solve(M[:, :3, :3], (v - M[:, :3, 3])[..., None])[..., 0].astype(np.float32)
def a_reposo(v, W, A): M = np.einsum('vb,bij->vij', W.astype(float), A); return (np.einsum('vij,vj->vi', M[:, :3, :3], v) + M[:, :3, 3]).astype(np.float32)

def persona(estatura=1.75, **k):
    """Cuerpo en metros con los pies en y=0. La estatura se reparte entre proporción (objetivo anatómico) y escala."""
    lo, hi = .2, .72
    for _ in range(7):
        a = (lo + hi) / 2; v = base.cuerpo(altura=a, **k); e = np.ptp(v[:13380, 1]); lo, hi = (a, hi) if e < estatura else (lo, a)
    v = v * (estatura / e); v[:, 1] -= v[:13380, 1].min(); J = base.juntas(v); return v, J, (np.asarray(J['eye.L'][0]) + J['eye.R'][0]) / 2
