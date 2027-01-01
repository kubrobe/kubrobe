"""Even out the tiles of the wide mosaics and give them the tone of the globe around them."""
import cv2, numpy as np, re, sys
src = open('terr.py').read().split("for n,box")[0]; exec(src)
bm = cv2.imread('img/earth_day.jpg').astype('float32')
def globe(box, W, H):
    lo = (np.linspace(box[0], box[2], W) + 180) / 360 * bm.shape[1]; la = (90 - np.linspace(box[3], box[1], H)) / 180 * bm.shape[0]
    x, y = np.meshgrid(lo.astype('float32'), la.astype('float32')); return cv2.remap(bm, x, y, cv2.INTER_CUBIC)
def low(f, m, s):
    q = cv2.resize(f * m[..., None], None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA); w = cv2.resize(m, None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA)
    q = cv2.GaussianBlur(q, (0, 0), s); w = cv2.GaussianBlur(w, (0, 0), s); return cv2.resize(q / (w[..., None] + 1e-3), (f.shape[1], f.shape[0]))
for name, box, z in (('uz_wide', (62, 36.5, 76, 45.5), 6), ('kr_wide', (122.5, 33, 131.5, 42), 7)):
    a = cv2.imread(f'img/{name}.png'); H, W = a.shape[:2]
    hole = a.max(2) == 0; g = cv2.resize(globe(box, W, H), (W, H))
    f = a.astype('float32'); f[hole] = g[hole]
    lum = f @ np.array([.11, .59, .3], 'float32')
    f = np.clip(lum[..., None] + (f - lum[..., None]) * .82, 0, 255); f = 255 * (f / 255) ** 1.35
    if name == 'kr_wide':
        h = grid(box, W, H, z); land = cv2.GaussianBlur((h > 0.5).astype('float32'), (0, 0), .8)
        T = np.array([34, 50, 48], 'float32')
        L = low(f, land, 9) + 4; o = f * (T / L) ** .72
        # quiet autumn hills keep a green cast
        l2 = o @ np.array([.11, .59, .3], 'float32'); w = np.clip((60 - l2) / 30, 0, 1)[..., None] * .7
        o = o * (1 - w) + l2[..., None] * np.array([.70, 1.12, .88], 'float32') * w
        # sea: one depth colour with the real silt near the coast
        near = cv2.GaussianBlur(land, (0, 0), 14); silt = np.clip(near * 3, 0, 1)[..., None]
        turb = np.clip(cv2.GaussianBlur(np.where(f.min(2)[..., None] > 60, 0, f), (0, 0), 2.5), 0, 80)
        sea = np.array([30, 15, 5], 'float32') * (1 - silt * .75) + turb * silt * .9
        o = o * land[..., None] + sea * (1 - land[..., None])
    else:
        one = np.ones((H, W), 'float32'); L = low(f, one, 26) + 4; G = low(g, one, 26); G = 255 * (G / 255) ** 1.2
        o = f * (G * .5 + L.mean((0, 1)) * .4 + 4) ** .5 / L ** .5
    o = np.clip(o, 1, 255).astype('uint8'); cv2.imwrite(f'img/{name}_t.png', o); cv2.imwrite(f'img/{name}_s.jpg', cv2.resize(o, (W // 2, H // 2)))
    cv2.imwrite(f'out/{name}.webp', o, [cv2.IMWRITE_WEBP_QUALITY, 80])
