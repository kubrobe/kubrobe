"""Cloud-free Sentinel-2 true-colour mosaics for a lon/lat box (sentinel-cogs, open data)."""
import json, os, re, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np, requests, rasterio
from rasterio.vrt import WarpedVRT
from rasterio.transform import from_bounds
from rasterio.enums import Resampling
from PIL import Image
B = "https://sentinel-cogs.s3.us-west-2.amazonaws.com"
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif", GDAL_HTTP_MAX_RETRY="4", GDAL_HTTP_RETRY_DELAY="1", CURL_CA_BUNDLE=os.environ.get("AWS_CA_BUNDLE", ""), GDAL_HTTP_PROXY=os.environ["HTTPS_PROXY"], VSI_CACHE="TRUE")
s = requests.Session()
def ls(prefix):
    return re.findall(r"<Prefix>([^<]+)</Prefix>", s.get(B, params={"list-type": 2, "delimiter": "/", "prefix": prefix}).text)[1:]
def scenes(z, l, sq, months):
    out = []
    for m in months:
        for p in ls(f"sentinel-s2-l2a-cogs/{z}/{l}/{sq}/{m}/"):
            i = p.rstrip("/").split("/")[-1]
            try: j = s.get(f"{B}/{p}{i}.json", timeout=30).json()["properties"]
            except Exception: continue
            nod = j.get("s2:nodata_pixel_percentage", j.get("sentinel:data_coverage") and 100 - j["sentinel:data_coverage"]) or 0
            out.append((j.get("eo:cloud_cover", 100) + (nod if nod < 99 else 200) * 0.6, i, p, round(j.get("eo:cloud_cover", 100), 2), round(nod)))
    return sorted(o for o in out if o[3] < spec.get("cloud", 101))
def mosaic(spec):
    w, so, e, n = spec["box"]; W, H = spec["size"]
    tr = from_bounds(w, so, e, n, W, H)
    acc = np.zeros((H, W, 3), "uint8"); have = np.zeros((H, W), bool)
    with ThreadPoolExecutor(8) as ex: lists = list(ex.map(lambda t: scenes(*t.split("/"), spec["months"]), spec["tiles"]))
    k = spec.get("layers", 2)
    if spec.get("look"):  # the catalogue's cloud number misses cloud over sea: look at a thumbnail instead
        def bright(x):
            try:
                with rasterio.open(f"/vsicurl/{B}/{x[2]}TCI.tif") as d: a = d.read(out_shape=(3, 172, 172)).astype(int)
            except Exception: return (9, *x[1:])
            ok = a.max(0) > 0
            return (float((a.min(0) > 150).sum() / max(ok.sum(), 1) + (~ok).mean() * 0.7), *x[1:])
        with ThreadPoolExecutor(24) as ex: lists = [sorted(ex.map(bright, l[:9])) for l in lists]
        for l in lists: print(l[0][:2])
    todo = [x for d in range(k) for x in [l[d] for l in lists if len(l) > d]]
    for x in todo[: len(spec["tiles"])]: print(x[1], x[3], x[4])
    def read(x):
        try:
            with rasterio.open(f"/vsicurl/{B}/{x[2]}TCI.tif") as d, WarpedVRT(d, crs="EPSG:4326", transform=tr, width=W, height=H, resampling=Resampling.bilinear if spec.get("fine") else Resampling.average, nodata=0) as v:
                return v.read().transpose(1, 2, 0)
        except Exception as err: print("fail", x[1], err); return None
    with ThreadPoolExecutor(6) as ex:
        for a in ex.map(read, todo):
            if a is None: continue
            m = (a.max(2) > 0) & ~have
            o = (a.max(2) > 0) & have & (a.max(2) < 235) & (acc.max(2) < 235)
            if spec.get("match") and o.sum() > 4000:
                g = np.clip((np.median(acc[o], 0) + 9) / (np.median(a[o], 0) + 9), 0.6, 1.7)
                if spec.get("grey"): g = g.mean() * (g / g.mean()) ** 0.25
                a = np.clip(a * g, 1, 255).astype("uint8")
            acc[m] = a[m]; have |= m
    print(spec["out"], "missing", round(100 * (1 - have.mean()), 2), "%")
    Image.fromarray(acc).save(spec["out"])
spec = json.loads(sys.argv[1])
mosaic(spec)
