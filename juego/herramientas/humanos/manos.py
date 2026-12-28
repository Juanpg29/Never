"""Manos: recorte sobre el cuerpo, piel propia con nudillos, uñas, tendones, venas y pliegues, y guantes sobre la misma forma."""
import numpy as np, base, ajuste
from ruido import fbm, celdas, raster, dilatar, alisar, dist_curva
import piel as S
CAJA = (.5, 1.25 / 1.5, 1.0, 1.0)  # hueco libre del atlas de piel
def recorte(v, W, hasta=.55):
    """Caras de manos y el tramo del antebrazo que tapa la manga. hasta: fracción del antebrazo que se conserva desde la muñeca."""
    m = base.malla_mh(); k = (m['fv'] < 13380).all(1); fv, ft = m['fv'][k], m['ft'][k]; J = base.juntas(v); O = []
    for L, a in (('L', 0), ('R', 1)):
        mu, co = np.asarray(J[f'wrist.{L}'][0]), np.asarray(J[f'lowerarm01.{L}'][0]); e = co - mu; l = np.linalg.norm(e); e /= l; t = (v - mu) @ e; lado = W[:, [5 + 3 * a, 6 + 3 * a] + list(range(16 + 15 * a, 31 + 15 * a))].sum(1) > .5; O.append(((t < l * hasta) & lado)[fv].all(1))
    k = O[0] | O[1]; return fv[k], ft[k], O[1][k]
def uv_caja(ft, der, caja=CAJA):
    """Empaqueta las islas de ambas manos en el hueco del atlas."""
    from vestir import empacar
    vt = base.malla_mh()['vt'].astype(float); x0, y0, x1, y1 = caja; asp = (x1 - x0) / ((y1 - y0) * 1.5); e, uv = empacar(vt, ft, asp, .006); o = np.zeros((len(vt), 2)); o[ft.ravel()] = uv.reshape(-1, 2); o[:, 0] = x0 + o[:, 0] * (x1 - x0); o[:, 1] = y1 - o[:, 1] * (y1 - y0); return o
def marco_mano(P46, Pb, der):
    """Coordenadas anatómicas en postura base: x hacia los dedos desde la muñeca, y dorso, z índice(-)/meñique(+)."""
    m = np.where(der[:, None], P46[9], P46[6]); X = Pb - m; X[:, 0] *= np.where(der, 1, -1); return X
def detalle(X, N, q, P3):
    """Zonas y relieve de la mano. X en metros. Devuelve mel, hem (incrementos), altura en m, uñas."""
    edad = q['edad']; ev = np.clip((edad - 30) / 45, 0, 1); dor = alisar(-.15, .45, N[:, 1]); pal = alisar(-.1, .5, -N[:, 1]); mel = np.zeros(len(X)); hem = np.zeros(len(X)); h = np.zeros(len(X)); u = np.zeros(len(X)); n = fbm(P3 * 100, 1.4, 3, 71) - .5; n2 = fbm(P3 * 100, 6, 3, 72) - .5; mano = alisar(-.035, .0, X[:, 0])
    mel -= .6 * pal * q['mel'] * mano; hem += .28 * pal * mano
    for d, (b, dr, l) in enumerate(ajuste.DEDOS):
        b, dr = np.array(b), np.array(dr); dr = dr / np.linalg.norm(dr); r = X - b; t = r @ dr; per = r - t[:, None] * dr; lat = np.linalg.norm(per, axis=1); arr = np.array([0, 1., 0]) if d else np.array([-.25, .75, -.4]); arr = arr - arr @ dr * dr; arr /= np.linalg.norm(arr); s = np.cross(dr, arr); en = (lat < (.0135 if d else .016)) & (t > -.012); L = sum(l); an = np.arctan2(per @ s, per @ arr)
        js = np.cumsum((0,) + l)[:3]
        for j, tj in enumerate(js):
            w = np.exp(-((t - tj) / (.0075 if j else .010)) ** 2) * en; hem += w * dor * .42; mel += w * dor * (.16 + .5 * q['mel'] * .5) * (j > 0)
            for k in range(-3, 4): h -= en * dor * (j > 0) * np.exp(-((t - tj - k * .0016 - n * .0014) / .00042) ** 2) * .00016 * (1 + 1.2 * ev) * np.exp(-(k / 2.4) ** 2)
            for k in (-.5, .5): h -= en * pal * (j > 0) * np.exp(-((t - tj - k * .0022) / .0005) ** 2) * .00026
        # uña: lecho rosado, lúnula clara, borde libre y surco alrededor
        tu, tl = L - l[2] * .62, L * 1.0 + .0015; ha = alisar(1.02, .86, np.abs(an) / .92); ht = alisar(tu - .0006, tu + .0008, t + .004 * (an / .92) ** 2 * 0 - .0012 * (np.abs(an) / .92) ** 2) ; w = ha * ht * en * (t < tl + .004); u = np.maximum(u, w); borde = np.clip(w * (1 - w) * 4, 0, 1); h -= borde * .00022; h += w * .0002
        hem += en * alisar(L - .012, L, t) * .3
        if d: # tendón y nudillo
            C = np.array([[-.005, .004 * (d - 2.5)], [b[0] * .5, b[2] * .62], [b[0], b[2]]]); D = dist_curva(np.stack([X[:, 0], X[:, 2]], 1) * 100, C * 100); h += np.exp(-(D[:, 0] / .28) ** 2) * dor * mano * np.sin(np.pi * np.clip(D[:, 1], 0, 1)) * (.0004 + .0007 * ev)
    v = np.abs(fbm(np.stack([X[:, 0] * 42, X[:, 2] * 95, X[:, 1] * 10], 1), 1.0, 3, 73) - .5); ve = np.exp(-(v / .035) ** 2) * dor * alisar(.085, .06, X[:, 0]); h += ve * (.00025 + .0008 * ev) * (.6 + .8 * q['genero']) * .7; hem += ve * .16; mel += ve * .06
    for C in ([(.024, -.03), (.05, -.012), (.09, -.012)], [(.02, -.025), (.045, .006), (.055, .034)], [(.012, -.004), (.05, .002), (.088, .012)]): D = dist_curva(np.stack([X[:, 0] + n * .003, X[:, 2]], 1) * 100, np.array(C) * 100); h -= np.exp(-(D[:, 0] / .07) ** 2) * pal * .0005
    return mel * mano, hem, h, u * (1), n, n2, dor
def pintar(mapas, W, tri, uv, vr, Pb, N, der, P46, q):
    """Añade las manos a los mapas de la cara (mismo atlas)."""
    H = W * 3 // 2; at = np.concatenate([Pb, N, der[:, None].astype(float), vr], 1).astype(np.float64); R = raster(uv.astype(np.float64), tri, at, W, H); m = R[..., -1] > .5; i = np.flatnonzero(m.ravel()); T = R.reshape(-1, R.shape[-1])[i].astype(np.float64); d = T[:, 6] > .5; X = marco_mano(P46, T[:, :3], d); Nn = T[:, 3:6] / np.linalg.norm(T[:, 3:6], axis=1, keepdims=True); P3 = T[:, 7:10] + q['semilla']
    dm, dh, h, u, n, n2, dor = detalle(X, Nn, q, P3); mel = q['mel'] * (1.04 + .35 * n + .25 * n2) + dm; hem = q['hem'] * (.86 + .8 * n + .5 * n2) + dh
    if q.get('manchas'): C = celdas(P3 * 100, .9, 74); r = .05 + .22 * C[:, 2]; mel += (C[:, 2] < .4) * alisar(1.2, .6, C[:, 0] / r) * .4 * q['manchas'] * dor
    col = S.tono(np.clip(mel, .03, 4), np.clip(hem, .05, 3)); un = S.tono(np.full(len(mel), min(q['mel'] * .35, .5)), np.full(len(mel), .75)) * 1.05; ba = u[:, None]; col = col * (1 - ba) + un * ba; C = celdas(P3 * 100, .075, 75); h = h - (1 - np.clip((C[:, 1] - C[:, 0]) / .025, 0, 1)) * .00006 * (1 - u) + n2 * .00008; rug = (.58 + .1 * n2) * (1 - u) + .28 * u
    A = np.zeros((H, W), np.float32); A.ravel()[i] = h; P = R[..., 7:10]; du = np.linalg.norm(np.roll(P, -1, 1) - np.roll(P, 1, 1), axis=2) / 2; dv = np.linalg.norm(np.roll(P, -1, 0) - np.roll(P, 1, 0), axis=2) / 2; ok = m & np.roll(m, 1, 0) & np.roll(m, -1, 0) & np.roll(m, 1, 1) & np.roll(m, -1, 1); du = np.where(ok, np.clip(du, 4e-5, 2e-3), 1); dv = np.where(ok, np.clip(dv, 4e-5, 2e-3), 1); nx = -(np.roll(A, -1, 1) - np.roll(A, 1, 1)) / 2 / du * ok; ny = (np.roll(A, -1, 0) - np.roll(A, 1, 0)) / 2 / dv * ok; l = 1 / np.sqrt(nx * nx + ny * ny + 1); NN = np.stack([nx * l, ny * l, l], 2) * .5 + .5
    x0, y0 = int(CAJA[0] * W), int(CAJA[1] * H); u8 = lambda x: (np.clip(x, 0, 1) * 255 + .5).astype(np.uint8); mm = m[y0:, x0:]; B = np.zeros((H, W, 3), np.float32); B.reshape(-1, 3)[i] = S.srgb(col); Rg = np.zeros((H, W), np.float32); Rg.ravel()[i] = rug
    for k, x in (('color', B), ('normal', NN), ('rug', Rg), ('trans', Rg * 0 + .12)): mapas[k][y0:, x0:] = u8(dilatar(x[y0:, x0:], mm, 0))
    return mapas
