"""Eight wall skins from Poly Haven photographs (CC0): colour with its own average taken out (the site tints it) + roughness in alpha, and surface directions.
Usage: skins.py TEX_FOLDER OUT_FOLDER"""
import sys, cv2, numpy as np, os, requests
B = "https://huggingface.co/datasets/hanshuo123i/polyhaven-textures-1k/resolve/main/"
SK = ["painted_plaster_wall", "white_plaster_02", "concrete_wall_008", "brick_wall_13", "red_brick_03", "long_white_tiles", "granite_tile_03", "box_profile_metal_sheet"]
src, out = sys.argv[1:3]
def get(n, kinds):
    for k in kinds:
        f = f"{src}/{n}_{k}.jpg"
        if not os.path.exists(f):
            r = requests.get(f"{B}{n}/{n}_{k}_1k.jpg", timeout=60)
            if not r.ok: continue
            open(f, "wb").write(r.content)
        return cv2.imread(f)
    raise SystemExit(f"{n} has none of {kinds}")
cols, nors, rou = [], [], []
for n in SK:
    c = get(n, ["diff"]).astype("f4") / 255; c = c ** 2.2; m = c.reshape(-1, 3).mean(0)
    soft = cv2.GaussianBlur(cv2.copyMakeBorder(c, 256, 256, 256, 256, cv2.BORDER_WRAP), (0, 0), 90)[256:-256, 256:-256]
    c = c / (soft * 0.75 + m * 0.25)  # even out large blotches, so repeats do not show
    c = c.mean(2, keepdims=True) * 0.55 + c * 0.45 if n not in ("red_brick_03",) else c * 0.75 + c.mean(2, keepdims=True) * 0.25
    c = np.clip(c * 0.62, 0, 1) ** (1 / 2.2)  # 0.62 stands for 1
    N = get(n, ["nor_gl"]); R = get(n, ["rough", "arm"]); r = R[..., 1]
    cols.append((c * 255).astype("u1")); nors.append(N); rou.append(cv2.cvtColor(r, cv2.COLOR_GRAY2BGR))
for d, s, sn in (("", 1024, 512), ("m/", 512, 256)):
    f = lambda L, k: np.vstack([cv2.resize(i, (k, k), interpolation=cv2.INTER_AREA) for i in L])
    cv2.imwrite(f"{out}/{d}skins.webp", f(cols, s), [cv2.IMWRITE_WEBP_QUALITY, 82]); cv2.imwrite(f"{out}/{d}skins_r.webp", f(rou, sn), [cv2.IMWRITE_WEBP_QUALITY, 60]); cv2.imwrite(f"{out}/{d}skins_n.webp", f(nors, sn), [cv2.IMWRITE_WEBP_QUALITY, 82])
