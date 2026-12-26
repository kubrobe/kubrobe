"""Twigs with leaves, put together from photographed leaves and bark (ambientCG, CC0; huggingface.co/datasets/nyuuzyou/ambientcg).
Usage: sprigs.py FOLDER_WITH_PHOTOS OUT_FOLDER   -> sprigs.webp, m/sprigs.webp: 4 x 4 squares."""
import cv2, numpy as np, glob, sys, os
src, out = sys.argv[1:3]; S = 1024; rng = np.random.default_rng(4); R = lambda a, b: float(rng.uniform(a, b))
def leaves(name, least=0.004):
    """Every leaf of a set as its own picture, stem down."""
    c = cv2.imread(glob.glob(f"{src}/*{name}_1K-JPG_Color.jpg")[0]).astype("f4") / 255; a = cv2.imread(glob.glob(f"{src}/*{name}_1K-JPG_Opacity.jpg")[0], 0).astype("f4") / 255
    n, lab, st, _ = cv2.connectedComponentsWithStats((a > 0.5).astype("u1")); L = []
    for i in range(1, n):
        x, y, w, h, ar = st[i]
        if ar < least * a.size: continue
        m = (cv2.dilate((lab == i).astype("u1"), np.ones((5, 5))) * a)[y:y + h, x:x + w]; p = c[y:y + h, x:x + w]
        if w > h * 1.15: m, p = np.rot90(m), np.rot90(p)
        half = m.shape[0] // 2  # the wide half is up when the stem is down
        if m[-m.shape[0] // 6:].sum() > m[:m.shape[0] // 6].sum() * 1.05: m, p = m[::-1], p[::-1]
        L.append((p.copy(), m.copy()))
    return L
def put(C, A, leaf, x, y, ang, size, squash, light, tint):
    p, m = leaf; h, w = m.shape; k = size / h
    M = np.array([[1, 0, -w / 2], [0, 1, -h], [0, 0, 1]], "f4"); K = np.diag([k * squash, k, 1]).astype("f4"); c, s = np.cos(ang), np.sin(ang)
    T = np.array([[c, -s, x], [s, c, y], [0, 0, 1]], "f4") @ K @ M
    q = cv2.warpAffine(p, T[:2], (S, S), flags=cv2.INTER_AREA); a = cv2.warpAffine(m, T[:2], (S, S), flags=cv2.INTER_AREA)[..., None]
    sh = cv2.GaussianBlur(cv2.warpAffine(a[..., 0], np.float32([[1, 0, 5], [0, 1, 9]]), (S, S)), (0, 0), 7)[..., None]
    C *= 1 - 0.42 * sh; C[:] = C * (1 - a) + q * a * light * np.float32(tint); A[:] = A + a * (1 - A)
def twig(C, A, pts, w0, w1, col):
    for i in range(len(pts) - 1):
        w = w0 + (w1 - w0) * i / len(pts); l = np.zeros((S, S), "f4"); cv2.line(l, tuple(int(v * 16) for v in pts[i]), tuple(int(v * 16) for v in pts[i + 1]), 1.0, max(1, int(round(w))), cv2.LINE_AA, 4)
        l = l[..., None]; C[:] = C * (1 - l) + np.float32(col) * l; A[:] = A + l * (1 - A)
def path(x, y, ang, n, step, bend):
    P = [(x, y)]
    for _ in range(n): ang += R(-bend, bend); x += np.sin(ang) * step; y -= np.cos(ang) * step; P.append((x, y))
    return P, ang
def sprig(sets, count, size, squash=(0.55, 1.0), tint=(1, 1, 1), arms=5, gain=1.0, bark=(0.10, 0.13, 0.17)):
    L = sum((leaves(s) for s in sets), []); C = np.zeros((S, S, 3), "f4"); A = np.zeros((S, S, 1), "f4"); spots = []
    main, _ = path(S / 2, S - 6, R(-.1, .1), 14, 58, 0.1); twig(C, A, main, 11, 4, bark); spots += main[2:]
    for k in range(arms):
        i = 2 + int(k * 10 / arms); side = 1 if k % 2 else -1; P, _ = path(*main[i], side * R(0.55, 1.0), 9, R(38, 52) * (1 - 0.045 * i), 0.12); twig(C, A, P, 6, 2, bark); spots += P[2:]
    order = []
    for _ in range(count):
        x, y = spots[int(rng.integers(len(spots)))]; order.append((x + R(-14, 14), y + R(-14, 14)))
    for j, (x, y) in enumerate(order):
        ang = np.arctan2(x - S / 2, S * 0.93 - y) * 1.1 + R(-1.15, 1.15); d = 0.62 + 0.38 * j / count
        g = R(0.86, 1.16); put(C, A, L[int(rng.integers(len(L)))], x, y, ang, size * R(0.72, 1.15), R(*squash), d * gain * g, np.float32(tint) * np.float32([R(.94, 1.06), 1, R(.92, 1.1)]))
    return C, A
def needles(length, count, tint, spread=1.0, bark=(0.09, 0.14, 0.24)):  # long pine needles in tufts
    C = np.zeros((S, S, 3), "f4"); A = np.zeros((S, S, 1), "f4"); main, _ = path(S / 2, S - 6, 0, 13, 58, 0.08); twig(C, A, main, 13, 7, bark); tips = [(p, 0.0) for p in main[4:]]
    for k in range(9): i = 2 + k; P, a = path(*main[i], (1 if k % 2 else -1) * R(0.6, 1.0), 6, 46 - i, 0.1); twig(C, A, P, 8, 4, bark); tips += [(p, a) for p in P[2:]]
    for t in range(count):
        (x, y), a = tips[int(rng.integers(len(tips)))]; b = a * 0.8 + R(-1.25, 1.25) * spread; l = length * R(0.7, 1.1); v = (0.45 + 0.75 * t / count) * R(0.8, 1.15); m = np.zeros((S, S), "u1"); bow = R(-.25, .25)
        P = [(x + np.sin(b + bow * q) * l * q, y - np.cos(b + bow * q) * l * q) for q in np.linspace(0, 1, 6)]
        x0, x1, y0, y1 = [int(np.clip(f, 0, S)) for f in (min(p[0] for p in P) - 4, max(p[0] for p in P) + 5, min(p[1] for p in P) - 4, max(p[1] for p in P) + 5)]
        if x1 <= x0 or y1 <= y0: continue
        cv2.polylines(m, [np.int32(np.float32(P) * 16)], False, 255, 2, cv2.LINE_AA, 4); a_ = m[y0:y1, x0:x1, None].astype("f4") / 255
        C[y0:y1, x0:x1] = C[y0:y1, x0:x1] * (1 - a_) + np.float32(tint) * v * a_; A[y0:y1, x0:x1] += a_ * (1 - A[y0:y1, x0:x1])
    return C, A
def fir(tint, gain):  # sprays of a real fir twig
    L = leaves("LeafSet019", 0.01); L = [(p[::1], m) for p, m in L]; C = np.zeros((S, S, 3), "f4"); A = np.zeros((S, S, 1), "f4"); main, _ = path(S / 2, S - 4, 0, 14, 60, 0.05); twig(C, A, main, 12, 5, (0.08, 0.11, 0.15))
    for k in range(20): i = min(12, 1 + k * 12 // 20); put(C, A, L[k % len(L)], *main[i], (1 if k % 2 else -1) * R(0.6, 1.05), 470 * (1.05 - i / 19) * R(0.85, 1.1), R(0.8, 1.05), gain * R(0.7, 1.05), tint)
    put(C, A, L[0], *main[10], 0.0, 420, 1, gain, tint); return C, A
def bare():
    C = np.zeros((S, S, 3), "f4"); A = np.zeros((S, S, 1), "f4")
    def grow(x, y, a, l, w, d):
        P, b = path(x, y, a, 7, l / 7, 0.13); twig(C, A, P, w, w * 0.55, np.float32((0.17, 0.2, 0.235)) * R(0.7, 1.2))
        if d: [grow(*P[int(rng.integers(2, 8))], b + (1 if j % 2 else -1) * R(0.3, 0.8), l * R(0.42, 0.66), w * 0.55, d - 1) for j in range(6 if d > 1 else 5)]
    grow(S / 2, S - 4, 0, 820, 10, 3); return C, A
def tuft(count, height, hues, wide=11, bend=0.5, weeds=0):
    """Grass blades fanning out of the ground, each a curved wedge: dark at the root, light at the tip."""
    C = np.zeros((S, S, 3), "f4"); A = np.zeros((S, S, 1), "f4"); W = leaves("Leaf003") + leaves("LeafSet020") if weeds else []
    for j in range(count):
        q = j / count; x = S / 2 + R(-1, 1) * S * 0.36; l = S * height * R(0.4, 1.0); a = (x - S / 2) / S * 1.3 + R(-0.32, 0.32); k = R(-1, 1) * bend + a * 0.7; w = wide * R(0.55, 1.25); left, right = [], []
        for t in np.linspace(0, 1, 9): X = x + np.sin(a + k * t) * l * t; Y = S - 1 - np.cos((a + k * t) * 0.8) * l * t; h = w * (1 - t ** 1.6) * (0.7 + 0.6 * min(t * 3, 1)) * 0.5; left.append((X - h, Y)); right.append((X + h, Y))
        P = np.float32(left + right[::-1]); x0, y0 = np.clip(np.floor(P.min(0)) - 2, 0, S).astype(int); x1, y1 = np.clip(np.ceil(P.max(0)) + 3, 0, S).astype(int)
        if x1 <= x0 or y1 <= y0: continue
        m = np.zeros((y1 - y0, x1 - x0), "u1"); cv2.fillPoly(m, [np.int32((P - (x0, y0)) * 16)], 255, cv2.LINE_AA, 4); m = m[..., None].astype("f4") / 255
        up = 1 - (np.arange(y0, y1, dtype="f4")[:, None, None]) / S; col = np.float32(hues[int(rng.integers(len(hues)))])[::-1] * R(0.8, 1.2) * (0.45 + 0.6 * q) * (0.42 + 0.95 * np.clip(up / height, 0, 1))
        C[y0:y1, x0:x1] = C[y0:y1, x0:x1] * (1 - m) + col * m; A[y0:y1, x0:x1] += m * (1 - A[y0:y1, x0:x1])
    for j in range(weeds): put(C, A, W[int(rng.integers(len(W)))], S / 2 + R(-0.33, 0.33) * S, S - 2, R(-0.9, 0.9), S * R(0.25, 0.5), R(0.8, 1.1), R(0.55, 0.95), np.float32((0.7, 0.85, 0.85)))
    return C, A
def bark(name, tone):
    c = cv2.imread(glob.glob(f"{src}/*{name}_1K-JPG_Color.jpg")[0]).astype("f4") / 255; c = cv2.resize(c, (S, S)); c = c / c.reshape(-1, 3).mean(0) * np.float32(tone); return c, np.ones((S, S, 1), "f4")
# BGR tints: photographs of single leaves are paler than leaves on a tree
JOBS = [lambda: sprig(["LeafSet005", "LeafSet024", "LeafSet001"], 230, 120, tint=(0.62, 0.84, 0.80), arms=9), lambda: sprig(["LeafSet010", "LeafSet016"], 150, 160, tint=(0.75, 0.82, 0.86), gain=0.86, arms=8), lambda: sprig(["LeafSet023", "LeafSet004"], 230, 105, tint=(0.7, 0.86, 0.9), gain=0.95, arms=9), lambda: needles(105, 2300, (0.17, 0.35, 0.27)),
    lambda: sprig(["LeafSet007", "LeafSet008", "LeafSet006", "LeafSet021"], 220, 120, tint=(0.8, 0.86, 0.92), arms=9), lambda: sprig(["LeafSet027", "LeafSet028"], 170, 150, tint=(0.8, 0.85, 0.95), arms=8), lambda: sprig(["LeafSet002", "LeafSet001"], 230, 125, tint=(0.6, 0.82, 0.76), arms=10), lambda: fir((0.95, 0.9, 1.1), 0.8),
    bare, lambda: bark("Bark012", (0.26, 0.30, 0.34)), lambda: bark("Bark006", (0.40, 0.44, 0.46)), lambda: bark("Bark007", (0.20, 0.27, 0.40)),
    lambda: tuft(420, 0.92, [(0.42, 0.55, 0.20), (0.36, 0.50, 0.18), (0.50, 0.58, 0.24)]), lambda: tuft(520, 0.6, [(0.38, 0.52, 0.19), (0.46, 0.55, 0.24), (0.56, 0.55, 0.30)], 9), lambda: tuft(360, 0.95, [(0.66, 0.58, 0.38), (0.58, 0.50, 0.30), (0.48, 0.50, 0.26)], 8, 0.7), lambda: tuft(260, 0.5, [(0.40, 0.52, 0.20), (0.45, 0.50, 0.24)], 10, 0.6, 26)]
def job(i):
    global rng
    rng = np.random.default_rng(40 + i); cv2.setNumThreads(1); return JOBS[i]()
from multiprocessing import Pool
with Pool(8) as P: cells = P.map(job, range(16), chunksize=1)
def finish(c, a, n):
    """Smaller, with colour carried past the edges and the coverage kept."""
    q = cv2.resize(c * a, (n, n), interpolation=cv2.INTER_AREA); w = cv2.resize(a[..., 0], (n, n), interpolation=cv2.INTER_AREA); acc, ww = q.copy(), w.copy()
    for sg in (1.5, 4, 14, 50):
        bx, bw = cv2.GaussianBlur(q, (0, 0), sg), cv2.GaussianBlur(w, (0, 0), sg); u = ww < 0.05; acc[u] = bx[u]; ww[u] = bw[u]
    return np.dstack([np.clip(acc / np.maximum(ww, 1e-4)[..., None], 0, 1), np.clip(w, 0, 1)])
from PIL import Image
for d, n in (("", 512), ("m/", 320)):
    t = [finish(c, a, n) for c, a in cells]
    im = np.vstack([np.hstack(t[r * 4:r * 4 + 4]) for r in range(4)]); im = (im * 255).round().astype("u1")[..., [2, 1, 0, 3]]
    Image.fromarray(im).save(f"{out}/{d}sprigs.webp", quality=80, alpha_quality=80, method=5); print(d, os.path.getsize(f"{out}/{d}sprigs.webp"))
v = im[..., :3] * (im[..., 3:] / 255) + np.float32([150, 175, 205]) * (1 - im[..., 3:] / 255); Image.fromarray(v.astype("u1")).save("/root/w/out/sprigs.jpg")
