"""Pasa la luz horneada (.npy) a webp: raíz cuadrada de (radiancia / rango)."""
import sys, json, pyoidn, numpy as np
from PIL import Image
from scipy.ndimage import median_filter
D, O = sys.argv[1:3]; R = 5.; j = json.load(open(O + '/oficina.json')); j['rango'] = R
for s in sys.argv[3:] or ['mio', 'reunion', 'pasillo', 'estudio1', 'estudio2', 'estudio3', 'estudio4', 'estudio5']:
    a = np.load(f'{D}/{s}.npy').astype(np.float32); a = pyoidn.denoise(np.ascontiguousarray(a), filter_type='RTLightmap'); l = a.mean(-1); m = median_filter(l, 3); f = l > m * 1.25 + .02; k = np.where(l > 1e-5, m / np.maximum(l, 1e-5), 1); a = np.where(f[..., None], a * k[..., None], a)
    Image.fromarray((np.sqrt(np.clip(a / R, 0, 1)) * 255 + .5).astype(np.uint8)[::-1]).save(f'{O}/luz_{s}.webp', quality=88, method=6); print(s, a.mean(), a.max())
json.dump(j, open(O + '/oficina.json', 'w'), separators=(',', ':'))
