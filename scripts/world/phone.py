"""Smaller copies of the pictures for phones: public/world/*.webp -> public/world/m/*.webp. Run after any picture changes."""
import glob, os
from PIL import Image
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/world/"); os.makedirs(D + "m", exist_ok=True)
# stacked pictures keep square layers, so they are given by layer size
STACK = {"roofs.webp": 256, "ground.webp": 512, "skins.webp": 512, "skins_n.webp": 256, "skins_r.webp": 256}
KEEP = {"trees.webp": 1280, "trees_n.webp": 640, "sprigs.webp": 1280}
total = 0
for f in sorted(glob.glob(D + "*.webp")):
    n = os.path.basename(f); im = Image.open(f); w, h = im.size
    if n.startswith("sky_"): size = (w, h)
    elif n in STACK: size = (STACK[n], STACK[n] * (h // w))
    else:
        k = min(1, KEEP.get(n, 1024) / max(w, h)); size = (round(w * k), round(h * k))
    exact = n.endswith("_n.webp") or n.endswith("_m.webp") or n == "skins_r.webp"
    im.resize(size, Image.LANCZOS).save(D + "m/" + n, quality=90 if exact else 70 if n in KEEP else 82, alpha_quality=90, method=6, exact=True)
    total += os.path.getsize(D + "m/" + n)
print(f"{total / 1e6:.1f} MB")
