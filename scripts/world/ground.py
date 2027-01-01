"""Five ground photographs, 512 px each, stacked: lawn, earth, asphalt, paving, clover. Poly Haven and ambientCG, both CC0.
Usage: ground.py POLYHAVEN_FOLDER AMBIENTCG_FOLDER OUT_FOLDER"""
import cv2, glob, numpy as np, sys
ph, ac, out = sys.argv[1:4]
def even(c, k=0.7):
    """Takes out large light and dark areas, so the repeats do not show."""
    c = c.astype("f4"); b = cv2.GaussianBlur(cv2.copyMakeBorder(c, 300, 300, 300, 300, cv2.BORDER_WRAP), (0, 0), 70)[300:-300, 300:-300]; return np.clip(c - (b - c.reshape(-1, 3).mean(0)) * k, 0, 255)
P = lambda n: cv2.imread(f"{ph}/{n}_diff.jpg"); A = lambda n: cv2.imread(glob.glob(f"{ac}/{n}_*Color.jpg")[0])
S = [A("Grass004"), P("forest_ground_04"), P("asphalt_02"), P("concrete_pavement_02"), A("Grass007")]
im = np.vstack([cv2.resize(even(cv2.resize(i, (1024, 1024))), (512, 512), interpolation=cv2.INTER_AREA) for i in S]).round().astype("u1")
for d, q in (("", 80), ("m/", 66)): cv2.imwrite(f"{out}/{d}ground.webp", im, [cv2.IMWRITE_WEBP_QUALITY, q])
for i in S: print((cv2.resize(i, (64, 64)).reshape(-1, 3).mean(0)[::-1] / 255) ** 2.2)
