"""Draw the wall tiles: six floors of each building type, with real plaster, brick and concrete photographs as skin.
Writes a strip of colour (alpha = glass) and a strip of normal.xy + shade, one square per type."""
import cv2, numpy as np, sys
from PIL import Image
S = 2048
rng = np.random.default_rng(3)
R = lambda a=0., b=1.: float(rng.uniform(a, b))
P = lambda a: a[int(rng.integers(len(a)))]
hx = lambda s: np.array([int(s[i:i + 2], 16) for i in (5, 3, 1)], "f4") / 255  # BGR


class Tile:
    def __init__(s, w, h, tex, tone, metres=3.0, soften=0.0):
        s.W, s.H = w, h
        s.c = np.zeros((S, S, 3), "f4"); s.z = np.zeros((S, S), "f4"); s.g = np.zeros((S, S), "f4")
        s.fill(0, 0, w, h, tex, tone, 0, metres)
    def px(s, x, y): return int(round(x / s.W * S)), int(round((1 - y / s.H) * S))
    def skin(s, tex, tone, n_w, n_h, metres):
        t = cv2.imread(f"tex/{tex}_diff.jpg").astype("f4") / 255
        t = t / t.reshape(-1, 3).mean(0) if tone is not None else t
        ppm = S / s.W; k = max(8, int(metres * ppm)); t = cv2.resize(t, (k, int(metres * S / s.H)), interpolation=cv2.INTER_AREA)
        t = np.tile(t, (n_h // t.shape[0] + 2, n_w // t.shape[1] + 2, 1)); a, b = int(R(0, k)), int(R(0, k))
        t = np.roll(t, (a, b), (0, 1))[:n_h, :n_w]
        return t * (hx(tone) if tone is not None else 1)
    def fill(s, x0, y0, x1, y1, tex, tone, z, metres=3.0, glass=0.0):
        (a, d), (b, c) = s.px(x0, y0), s.px(x1, y1); a, c = max(a, 0), max(c, 0); b, d = min(b, S), min(d, S)
        if b <= a or d <= c: return
        s.c[c:d, a:b] = s.skin(tex, tone, b - a, d - c, metres) if tex else hx(tone)
        s.z[c:d, a:b] = z; s.g[c:d, a:b] = glass
    def box(s, x0, y0, x1, y1, tone, z, glass=0.0): s.fill(x0, y0, x1, y1, None, tone, z, glass=glass)
    def pane(s, x0, y0, x1, y1, z):
        """Glass with a room behind it: dark, or with curtains and blinds."""
        v = R(0.05, 0.14); (a, d), (b, c) = s.px(x0, y0), s.px(x1, y1); a, c, b, d = max(a, 0), max(c, 0), min(b, S), min(d, S)
        if b <= a or d <= c: return
        g = np.linspace(1.5, 0.7, d - c)[:, None, None] * np.array([1.12, 1.03, 0.92], "f4") * v
        s.c[c:d, a:b] = g; s.z[c:d, a:b] = z; s.g[c:d, a:b] = 1
        q = R()
        if q < 0.42:  # curtains
            col = hx(P(["#c9c0ae", "#b7ad9c", "#d8d2c6", "#a79a86", "#b9b2ac"])) * 0.62; w = R(0.18, 0.5)
            folds = 0.82 + 0.18 * np.sin(np.arange(b - a) / R(3, 6))[None, :, None]
            m = np.zeros((d - c, b - a, 1), "f4"); m[:, :int(w * (b - a))] = 1
            if R() < 0.6: m[:, int((1 - w * 0.8) * (b - a)):] = 1
            s.c[c:d, a:b] = s.c[c:d, a:b] * (1 - m) + m * col * folds
        elif q < 0.55: k = int((d - c) * R(0.2, 0.7)); s.c[c:c + k, a:b] = hx("#c8c4ba") * 0.6 * (0.9 + 0.1 * (np.arange(k) % 8 < 4))[:, None, None]
    def window(s, x0, y0, x1, y1, frame="#d9d6ce", lights=2, z=-0.22, top=0.0, sill="#b5b0a6", fw=0.07):
        s.box(x0, y0, x1, y1, frame, z + 0.05); n = lights; w = (x1 - x0 - fw) / n
        for i in range(n):
            a = x0 + fw + i * w; yt = y1 - fw
            if top: s.pane(a, yt - top, a + w - fw, yt, z); yt -= top + fw
            s.pane(a, y0 + fw, a + w - fw, yt, z)
        if sill: s.box(x0 - 0.06, y0 - 0.08, x1 + 0.06, y0, sill, 0.1)
    def ac(s, x, y):
        s.box(x, y, x + 0.8, y + 0.56, "#cfcdc6", 0.32); s.box(x + 0.02, y + 0.02, x + 0.78, y + 0.54, "#bdbbb4", 0.34)
        (cx, cy) = s.px(x + 0.3, y + 0.28); r = int(0.21 / s.W * S)
        cv2.circle(s.c, (cx, cy), r, (0.2, 0.2, 0.2), -1); cv2.circle(s.c, (cx, cy), r // 2, (0.34, 0.34, 0.34), -1); cv2.circle(s.z, (cx, cy), r, 0.28, -1)
    def streaks(s, n, power, color="#3a332b", span=2.5):
        m = np.zeros((S, S), "f4")
        for _ in range(n):
            x, y, l, w = int(R(0, S)), int(R(0, S)), int(R(0.3, 1) * span / s.H * S), int(R(2, 16)); q = np.linspace(1, 0, l) * R(0.2, 1)
            for k in range(l): m[(y + k) % S, x:x + w] = np.maximum(m[(y + k) % S, x:x + w], q[k])
        m = cv2.GaussianBlur(m, (0, 0), 3)[..., None] * power * (1 - s.g[..., None] * 0.7); s.c = s.c * (1 - m) + hx(color) * m
    def under(s, power=0.45):
        """Dirt and shade that gather below every ledge."""
        l = s.z.copy(); m = np.zeros_like(l)
        for k in range(1, 26): m = np.maximum(m, np.clip(np.roll(l, k * 3, 0) - l - 0.03, 0, 0.25) * 4 * (1 - k / 26))
        s.c *= (1 - power * m)[..., None]
    def done(s, n=1024):
        s.under()
        pad = 128; z = cv2.copyMakeBorder(s.z, pad, pad, pad, pad, cv2.BORDER_WRAP); ppm = S / s.W
        f = cv2.GaussianBlur(z, (0, 0), 1.6) * ppm; gx, gy = np.gradient(f, axis=1), np.gradient(f, axis=0)
        nx, ny = np.clip(-gx * 0.55, -2, 2), np.clip(gy * 0.55, -2, 2); l = np.sqrt(nx * nx + ny * ny + 1)
        ao = np.ones_like(z)
        for r, k in ((6, 1.6), (18, 1.5), (44, 1.1)): ao -= np.clip(cv2.GaussianBlur(z, (0, 0), r) - z, 0, 0.4) * k
        q = np.dstack([ao.clip(0.12, 1), ny / l * 0.5 + 0.5, nx / l * 0.5 + 0.5])[pad:-pad, pad:-pad]
        a = np.dstack([s.c.clip(0, 1) ** 2.2, s.g]); a = cv2.resize(a, (n, n), interpolation=cv2.INTER_AREA); a[..., :3] = a[..., :3] ** (1 / 2.2)
        return (a * 255).astype("u1"), (cv2.resize(q, (n // 2, n // 2), interpolation=cv2.INTER_AREA).clip(0, 1) * 255).astype("u1")


def flats():  # Soviet panel block: visible panel joints, balconies that owners glazed each in their own way
    cw, fh = 3.2, 3.0; t = Tile(cw * 6, fh * 6, "concrete_wall_008", "#b7aa95", metres=4)
    for f in range(6):
        for b in range(6):
            x, y = b * cw, f * fh; k = R(0.88, 1.1); (a, d), (e, c) = t.px(x, y), t.px(x + cw, y + fh); t.c[c:d, a:e] *= k
            if b % 3 == 1:  # loggia
                t.box(x + 0.15, y + 0.12, x + cw - 0.15, y + fh - 0.12, "#4c463d", -0.75); q = R()
                if q < 0.62:
                    fr = P(["#d6d3cb", "#e2dfd8", "#7d6a55", "#8f9a9a", "#c8c2b4"]); t.window(x + 0.15, y + 1.05, x + cw - 0.15, y + fh - 0.12, fr, 4, 0.02, top=0.4 if R() < 0.6 else 0, sill=None, fw=0.06)
                else:
                    t.box(x + 0.3, y + 0.12, x + 1.1, y + 2.2, "#8b8072", -0.7); t.window(x + 1.3, y + 0.95, x + 2.7, y + 2.25, "#b9b4a8", 2, -0.72, sill=None)
                t.fill(x + 0.05, y - 0.02, x + cw - 0.05, y + 1.05, P(["concrete_wall_008", "corrugated_iron_02", "concrete_wall_006"]), P(["#b3a794", "#9aa7a4", "#a9956f", "#bdb4a3", "#8fa3ab", "#b98f73"]), 0.16, 2)
                t.box(x + 0.05, y + 1.02, x + cw - 0.05, y + 1.09, "#cfc9bc", 0.2)
            else:
                t.window(x + 0.8, y + 0.95, x + 2.4, y + 2.4, P(["#dedbd3", "#e6e3dc", "#b8a68a", "#8a7460"]), 2 if R() < 0.6 else 3, top=0.35 if R() < 0.5 else 0)
                if R() < 0.3: t.ac(x + 2.42 if R() < 0.7 else x + 0.02, y + R(0.5, 1.2))
    for f in range(6): t.box(0, f * fh - 0.02, t.W, f * fh + 0.03, "#7f7567", -0.05)
    for b in (0, 2, 3, 5): t.box(b * cw - 0.02, 0, b * cw + 0.02, t.H, "#7f7567", -0.05)
    t.streaks(220, 0.34); return t


def house():  # one and two floor houses: plaster, small windows, a gas pipe along the wall
    cw, fh = 3.4, 3.1; t = Tile(cw * 6, fh * 6, "painted_plaster_wall", "#c3b59d", metres=5)
    for f in range(6):
        t.fill(0, f * fh, t.W, f * fh + 0.5, "concrete_wall_006", "#8d8272", 0.04, 3)
        for b in range(6):
            x, y = b * cw, f * fh; q = R()
            if q < 0.12: t.box(x + 1.1, y + 0.12, x + 2.1, y + 2.25, P(["#5a4433", "#41525a", "#6b5a45"]), -0.12); t.box(x + 1.2, y + 0.3, x + 2.0, y + 2.1, "#4b3a2d", -0.15)
            elif q < 0.84: t.window(x + 0.95, y + 1.0, x + 2.45, y + 2.4, P(["#e4e1da", "#dcd8cf", "#94785c", "#6f8a95"]), 2 if R() < 0.7 else 3, z=-0.16, top=0.35 if R() < 0.4 else 0)
            if R() < 0.16: t.ac(x + 2.55, y + R(1.6, 2.1))
        t.box(0, f * fh + 2.62, t.W, f * fh + 2.67, "#b59a4c", 0.1)
    t.streaks(300, 0.36, "#4a3f33"); return t


def public():  # schools, offices, institutes: pilasters and tall windows
    cw, fh = 3.2, 3.6; t = Tile(cw * 6, fh * 6, "plastered_wall", "#c9b894", metres=5)
    for f in range(6):
        for b in range(6):
            x, y = b * cw, f * fh; t.fill(x + 0.45, y + 0.35, x + cw - 0.45 + 0.4, y + 3.2, "plastered_wall", "#b9a67f", -0.08, 5)
            t.window(x + 0.65, y + 1.0, x + 2.75, y + 3.05, P(["#e6e3dc", "#dedad0"]), 3, z=-0.28, top=0.55)
            if R() < 0.2: t.ac(x + 1.2, y + 0.38)
        t.box(0, f * fh - 0.1, t.W, f * fh + 0.12, "#d8cbb0", 0.12)
    for b in range(6): t.fill(b * cw - 0.2, 0, b * cw + 0.3, t.H, "plastered_wall", "#d8caa9", 0.1, 5)
    t.streaks(160, 0.26); return t


def shed():  # works and stores: ribbed sheet, a high strip of windows
    cw, fh = 6.0, 6.0; t = Tile(cw * 3, fh * 3, "corrugated_iron_02", "#8f938d", metres=2.4)
    rib = (np.arange(S) / S * t.W / 0.3) % 1; t.z += 0.05 * np.where(rib < 0.5, 1, 0).astype("f4")[None]
    for f in range(3):
        for b in range(3):
            x, y = b * cw, f * fh; t.box(x - 0.12, y, x + 0.12, y + fh, "#6d6f69", 0.1)
            for i in range(4): t.window(x + 0.4 + i * 1.35, y + 3.7, x + 1.65 + i * 1.35, y + 4.9, "#777770", 2, z=-0.1, top=0.5, sill=None)
        t.fill(0, f * fh, t.W, f * fh + 1.1, "concrete_wall_006", "#8f877a", 0.08, 3)
    t.streaks(420, 0.55, "#5e3c28", 3.5); return t


def krflat():  # Korean slab: painted concrete, wide glazed balconies on every floor
    cw, fh = 3.9, 2.9; t = Tile(cw * 6, fh * 6, "painted_plaster_wall", "#d3cfc6", metres=6)
    for f in range(6):
        for b in range(6):
            x, y = b * cw, f * fh
            if b % 3 == 2:
                t.fill(x, y, x + cw, y + fh, "painted_plaster_wall", "#a9a59c", -0.12, 6); t.window(x + 0.7, y + 0.95, x + 1.7, y + 2.25, "#cfcdc6", 2, z=-0.24); t.window(x + 2.35, y + 0.95, x + 3.2, y + 2.25, "#cfcdc6", 1, z=-0.24); t.box(x + 1.85, y, x + 1.95, y + fh, "#8f8c84", 0.02)
            else:
                t.box(x + 0.12, y + 0.12, x + cw - 0.12, y + fh - 0.1, "#6b6963", -0.3); t.window(x + 0.12, y + 0.95, x + cw - 0.12, y + fh - 0.12, P(["#dcdad4", "#e4e2dc", "#8b8d8d"]), 4, z=-0.2, sill=None, fw=0.06)
                t.fill(x + 0.12, y + 0.1, x + cw - 0.12, y + 0.95, "painted_plaster_wall", "#c2beb5", -0.02, 6); t.box(x + 0.12, y + 0.98, x + cw - 0.12, y + 1.03, "#9c9a94", 0.05); t.box(x + 0.12, y + 1.25, x + cw - 0.12, y + 1.29, "#9c9a94", 0.05)
                if R() < 0.4: t.ac(x + 0.3 + R(0, 2), y + 0.2)
        t.box(0, f * fh - 0.08, t.W, f * fh + 0.08, "#c9c5bc", 0.05)
    t.streaks(110, 0.2); return t


def villa():  # four floor red-brick houses of Korean back streets
    cw, fh = 3.2, 3.0; t = Tile(cw * 6, fh * 6, "red_brick_03", "#96695a", metres=1.3)
    for f in range(6):
        for b in range(6):
            x, y = b * cw, f * fh
            if (b + 2 * f) % 7 == 3: t.box(x + 0.2, y + 0.1, x + 3.0, y + 2.7, "#5a5049", -0.6); t.window(x + 0.2, y + 1.0, x + 3.0, y + 2.6, "#dcdad4", 4, z=-0.1, sill=None); t.fill(x + 0.2, y, x + 3.0, y + 1.0, "red_brick_03", "#8a5e50", 0.1, 1.3)
            else: t.window(x + 0.7, y + 0.95, x + P([2.0, 2.4]), y + 2.3, P(["#e2e0da", "#d6d4ce"]), 2, z=-0.16, sill="#c9c4ba")
            if R() < 0.22: t.ac(x + 2.35, y + R(0.3, 0.9))
        t.box(0, f * fh - 0.1, t.W, f * fh + 0.1, "#bdb5a8", 0.06)
    for x in (4.75, 14.35): t.box(x, 0, x + 0.09, t.H, "#c9a23f", 0.12)
    t.streaks(200, 0.28); return t


def glass():  # curtain wall
    cw, fh = 1.6, 3.8; t = Tile(cw * 12, fh * 6, None, "#2b2f33", 0)
    for f in range(6):
        for b in range(12): x, y = b * cw, f * fh; t.pane(x + 0.06, y + 0.95, x + cw - 0.04, y + fh - 0.08, -0.05); t.box(x + 0.06, y + 0.06, x + cw - 0.04, y + 0.9, P(["#2a3338", "#303a40", "#262e33"]), -0.05, 0.7)
        t.box(0, f * fh - 0.05, t.W, f * fh + 0.05, "#8d9296", 0.08)
    for b in range(12): t.box(b * cw - 0.04, 0, b * cw + 0.05, t.H, "#9aa0a4", 0.12)
    return t


def ribbon():  # tiled office with ribbon windows
    cw, fh = 3.2, 3.6; t = Tile(cw * 6, fh * 6, "concrete_wall_008", "#b9b4a9", metres=3)
    for f in range(6):
        for b in range(6): x, y = b * cw, f * fh; t.window(x + 0.1, y + 1.15, x + cw - 0.1, y + 2.95, "#6f7274", 3, z=-0.2, sill=None, top=0.5 if b % 2 else 0)
        t.box(0, f * fh + 1.02, t.W, f * fh + 1.14, "#d3cfc6", 0.08)
        for k in range(1, 16): t.box(k * 1.2, f * fh - 0.65, k * 1.2 + 0.02, f * fh + 1.02, "#8f8b82", -0.02)
    for b in range(6): t.fill(b * cw - 0.14, 0, b * cw + 0.14, t.H, "concrete_wall_008", "#c8c3b8", 0.1, 3)
    t.streaks(130, 0.25); return t


KINDS = [flats, house, public, shed, krflat, villa, glass, ribbon]
if __name__ == "__main__":
    from concurrent.futures import ProcessPoolExecutor
    from tex import get
    for n in "concrete_wall_008 concrete_wall_006 painted_plaster_wall plastered_wall corrugated_iron_02 red_brick_03".split(): get(n)
    out = list(ProcessPoolExecutor(4).map(run := None, []) if False else [k().done() for k in KINDS])
    a, b = np.vstack([o[0] for o in out]), np.vstack([o[1] for o in out])
    Image.fromarray(cv2.cvtColor(a[..., :3], cv2.COLOR_BGR2RGB)).save("out/walls.webp", quality=66, method=6)
    Image.fromarray(a[..., 3]).save("out/walls_g.webp", quality=55, method=6)
    Image.fromarray(cv2.cvtColor(b, cv2.COLOR_BGR2RGB)).save("out/walls_n.webp", quality=74, method=6)
    cv2.imwrite("v/wl.jpg", np.vstack([np.hstack([cv2.resize(o[0][..., :3], (480, 480), interpolation=3) for o in out[i:i + 4]]) for i in (0, 4)]))
