"""Roof and ground photographs, and the sky bands, packed for the site."""
import cv2, numpy as np
from PIL import Image
from tex import get
def save(p, a, q): Image.fromarray(cv2.cvtColor(a, cv2.COLOR_BGR2RGB)).save(p, quality=q, method=6)
def tile(n, gain=1.0, tone=None):
    a = cv2.resize(get(n), (512, 512), interpolation=cv2.INTER_AREA).astype("f4")
    if tone is not None:
        a = a / a.reshape(-1, 3).mean(0) * np.array(tone[::-1], "f4")
    return np.clip(a * gain, 0, 255).astype("u1")
# roofs: old slate, red metal, green metal, clay tile, gravel, worn concrete
save("out/roofs.webp", np.vstack([tile("asbestos_sheet", tone=(132, 130, 124)), tile("box_profile_metal_sheet", 0.95), tile("corrugated_iron_02", tone=(92, 112, 100)), tile("clay_roof_tiles_02", 0.8), tile("tarred_gravel", 1.35), tile("concrete_floor_worn_001", 1.1)]), 62)
# ground: grass, bare earth, asphalt, paving (the site only uses how they vary, not their colour)
save("out/ground.webp", np.vstack([tile("sparse_grass"), tile("dirt_aerial_03"), tile("asphalt_02"), tile("concrete_pavement")]), 70)
for name, src in (("sunrise", "kloppenheim_06"), ("day", "table_mountain_1"), ("sunset", "belfast_sunset"), ("dusk", "qwantani_dusk_2")):
    a = cv2.imread(f"sk/{src}_cut.png")
    save(f"out/sky_{name}.webp", cv2.resize(a, (2048, 376), interpolation=cv2.INTER_AREA), 78)
