"""Wider, coarser cloud-free mosaics for the moments between space and the ground; tone comes from Blue Marble."""
import json, os, re, sys
from concurrent.futures import ThreadPoolExecutor
import cv2, mgrs, numpy as np, requests, rasterio
from rasterio.vrt import WarpedVRT
from rasterio.transform import from_bounds
from rasterio.enums import Resampling
B = "https://sentinel-cogs.s3.us-west-2.amazonaws.com"
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif", GDAL_HTTP_MAX_RETRY="4", GDAL_HTTP_RETRY_DELAY="1", CURL_CA_BUNDLE=os.environ.get("AWS_CA_BUNDLE", ""), GDAL_HTTP_PROXY=os.environ["HTTPS_PROXY"])
name, box, W, H, months = sys.argv[1], [float(v) for v in sys.argv[2].split(",")], int(sys.argv[3]), int(sys.argv[4]), sys.argv[5].split(",")
s = requests.Session(); s.mount("https://", requests.adapters.HTTPAdapter(pool_maxsize=64, max_retries=3))
w, so, e, n = box
m = mgrs.MGRS(); sq = set()
for lat in np.arange(so + .1, n, .2):
    for lon in np.arange(w + .1, e, .2):
        c = m.toMGRS(lat, lon, MGRSPrecision=0); sq.add((c[:-3], c[-3], c[-2:]))
def ls(p): return re.findall(r"<Prefix>([^<]+)</Prefix>", s.get(B, params={"list-type": 2, "delimiter": "/", "prefix": p}, timeout=30).text)[1:]
def pick(t):
    out = []
    for mo in months:
        ps = ls(f"sentinel-s2-l2a-cogs/{'/'.join(t)}/{mo}/")
        for p in ps:
            i = p.rstrip("/").split("/")[-1]
            try: j = s.get(f"{B}/{p}{i}.json", timeout=30).json()["properties"]
            except Exception: continue
            nod = j.get("s2:nodata_pixel_percentage") or 0
            out.append((j.get("eo:cloud_cover", 100) + (nod if nod < 99 else 200) * .7, p))
        if len(out) > 14: break
    out = sorted(out)[:7]
    def white(x):
        try:
            with rasterio.open(f"/vsicurl/{B}/{x[1]}TCI.tif") as d: a = d.read(out_shape=(3, 172, 172)).astype(int)
        except Exception: return (9, x[1])
        ok = a.max(0) > 0
        return (float((a.min(0) > 175).sum() / max(ok.sum(), 1) + (~ok).mean() * .7) * 100, x[1])
    return sorted(map(white, out))[:3]
tr = from_bounds(w, so, e, n, W, H)
def read(a):
    try:
        with rasterio.open(f"/vsicurl/{B}/{a[1]}TCI.tif", OVERVIEW_LEVEL=3) as d, WarpedVRT(d, crs="EPSG:4326", transform=tr, width=W, height=H, resampling=Resampling.average, nodata=0) as v: return v.read().transpose(1, 2, 0)
    except Exception as x: print("fail", a[1], str(x)[:80])
with ThreadPoolExecutor(40) as ex: lists = [l for l in ex.map(pick, sorted(sq)) if l]
acc = np.zeros((H, W, 3), "uint8")
with ThreadPoolExecutor(12) as ex:
    for k in (0, 1, 2):
        for a in ex.map(read, [l[k] for l in lists if len(l) > k and l[k][0] < 60]):
            if a is None: continue
            f = (acc.max(2) == 0) & (a.max(2) > 0); acc[f] = a[f]
print(name, len(sq), len(lists), "missing", (acc.max(2) == 0).mean())
cv2.imwrite(f"img/{name}.png", acc[..., ::-1])
cv2.imwrite(f"img/{name}_s.jpg", cv2.resize(acc[..., ::-1], (W // 2, H // 2)))
