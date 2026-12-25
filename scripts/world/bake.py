"""Bake the map data behind the 3D journey into small files the site can stream.

Inputs (see README.md in this folder): Sentinel-2 mosaics, terrain heights and
Overture Maps features for each area. Outputs, per area: a colour image, a mask
image (red = water, green = trees, blue = street light), a height grid and a list
of building footprints.

All positions are metres in one flat system per country: x east, z south, with
x = (lon - lon0) * cos(lat) * K, so local scale is true at every latitude.
"""
import gzip, json, math, struct, sys
import cv2
import numpy as np
from shapely import wkb
from shapely.geometry import LineString, Polygon, box
from shapely.ops import substring, unary_union

K = 111319.49
ORIGIN = {"uz": (69.30, 40.75), "kr": (127.05, 37.40)}
SRC, OUT = "img", "out"
rng = np.random.default_rng(7)

# name: country, source image + lon/lat box, output rectangle in km (x0, x1, z0, z1), pixels
SAT = {
    "uz_region": ("uz", (67.5, 39.4, 71.3, 42.6), (-150, 150, -200, 148), (1536, 1792), (512, 592)),
    "uz_strip": ("uz", (68.9, 40.05, 69.75, 41.5), (-33, 37, -83, 77), (1792, 4096), (384, 880)),
    "bek": ("uz", (69.18, 40.15, 69.34, 40.27), (-10.1, 3.3, 53.5, 66.7), (1344, 1324), (384, 384)),
    "tas": ("uz", (69.22, 41.235, 69.40, 41.375), (-6.6, 8.3, -69.4, -54.1), (1490, 1530), (256, 256)),
    "kr_region": ("kr", (125.9, 36.2, 128.7, 38.6), (-100, 143, -133, 133), (1472, 1600), (512, 560)),
    "kr_strip": ("kr", (126.7, 37.1, 127.4, 37.75), (-30.6, 30.6, -38.9, 33.3), (2048, 2416), (416, 490)),
    "suw": ("kr", (126.99, 37.24, 127.10, 37.325), (-5.2, 4.3, 8.4, 17.7), (1024, 1002), (384, 384)),
    "seo": ("kr", (126.91, 37.46, 127.15, 37.60), (-12.3, 8.8, -22.2, -6.7), (2112, 1550), (512, 376)),
}
# name: country, parent image, rectangle in km, pixels, feature file, mask scale
DETAIL = {
    "bek_d": ("uz", "bek", (-7.2, 2.1, 55.2, 64.0), (4096, 3876), "bek"),
    "mah_d": ("uz", "bek", (-10.0, -7.2, 57.2, 60.0), (3072, 3072), "mah"),
    "aut_d": ("uz", "tas", (1.55, 5.0, -60.3, -57.25), (3072, 2716), "aut"),
    "tas_d": ("uz", "tas", (-3.45, 0.3, -67.1, -61.05), (2400, 3872), "tas"),
    "suw_d": ("kr", "suw", (-1.94, 1.41, 11.15, 14.9), (3072, 3438), "suw"),
    "seo_d": ("kr", "seo", (-8.3, 5.7, -19.4, -10.1), (4096, 2720), "seo"),
}
ROAD = {"motorway": 24, "trunk": 21, "primary": 17, "secondary": 13, "tertiary": 10, "residential": 6.5,
        "living_street": 5.5, "unclassified": 7, "service": 4.5, "pedestrian": 6, "footway": 2.2, "cycleway": 2.4,
        "track": 3, "path": 1.6, "steps": 2}


def xz(c, lon, lat):
    lo, la = ORIGIN[c]
    return (np.asarray(lon) - lo) * np.cos(np.radians(lat)) * K, -(np.asarray(lat) - la) * K


def lonlat(c, x, z):
    lo, la = ORIGIN[c]
    lat = la - np.asarray(z) / K
    return lo + np.asarray(x) / (np.cos(np.radians(lat)) * K), lat


def resample(img, box, c, rect, size, inter=cv2.INTER_CUBIC):
    W, H = size
    x = np.linspace(rect[0], rect[1], W, endpoint=False) * 1000 + (rect[1] - rect[0]) * 500 / W
    z = np.linspace(rect[2], rect[3], H, endpoint=False) * 1000 + (rect[3] - rect[2]) * 500 / H
    X, Z = np.meshgrid(x, z)
    lon, lat = lonlat(c, X, Z)
    h, w = img.shape[:2]
    mx = ((lon - box[0]) / (box[2] - box[0]) * w - 0.5).astype("float32")
    my = ((box[3] - lat) / (box[3] - box[1]) * h - 0.5).astype("float32")
    return cv2.remap(img, mx, my, inter, borderMode=cv2.BORDER_REPLICATE)


def load(name):
    return cv2.cvtColor(cv2.imread(f"{SRC}/{name}.png"), cv2.COLOR_BGR2RGB)


def grade(a, c):
    """Sentinel's true-colour product is bright and clipped; bring it back to a believable albedo."""
    f = a.astype("float32") / 255
    lum = f @ np.array([0.3, 0.59, 0.11], "float32")
    f = lum[..., None] + (f - lum[..., None]) * (0.9 if c == "uz" else 1.05)
    f = np.clip(f, 0, 1)
    f = f * 0.86 / (1 + 0.42 * np.clip(lum - 0.45, 0, 1)[..., None]) if c == "uz" else f ** 0.86 * 0.95
    return np.clip(f * 255, 0, 255).astype("uint8")


def save(name, rgb, q):
    cv2.imwrite(f"{OUT}/{name}.webp", cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR), [cv2.IMWRITE_WEBP_QUALITY, q])


def geoms(row):
    g = wkb.loads(bytes.fromhex(row["geometry"]))
    return list(g.geoms) if g.geom_type.startswith("Multi") or g.geom_type == "GeometryCollection" else [g]


class Canvas:
    """Draws lon/lat features into a rectangle, anti-aliased."""

    def __init__(self, c, rect, size):
        self.c, self.rect, self.size = c, rect, size
        self.ppm = size[0] / ((rect[1] - rect[0]) * 1000)

    def pts(self, coords):
        a = np.asarray(coords)[:, :2]
        x, z = xz(self.c, a[:, 0], a[:, 1])
        px = np.stack([(x / 1000 - self.rect[0]) * 1000 * self.ppm, (z / 1000 - self.rect[2]) * 1000 * self.ppm], 1)
        return np.round(np.clip(px, -9000, 20000) * 16).astype("int32")

    def fill(self, m, g, v=255):
        if g.geom_type == "Polygon":
            cv2.fillPoly(m, [self.pts(g.exterior.coords)], v, cv2.LINE_AA, 4)
            for r in g.interiors:
                cv2.fillPoly(m, [self.pts(r.coords)], 0, cv2.LINE_AA, 4)

    def line(self, m, g, w, v=255):
        if g.geom_type == "LineString":
            cv2.polylines(m, [self.pts(g.coords)], False, v, max(1, int(round(w * self.ppm))), cv2.LINE_AA, 4)

    def blank(self):
        return np.zeros((self.size[1], self.size[0]), "uint8")


def noise(shape, cell, amp):
    h, w = shape
    n = rng.normal(0, 1, (max(2, h // cell + 2), max(2, w // cell + 2))).astype("float32")
    return cv2.resize(n, (w, h), interpolation=cv2.INTER_CUBIC) * amp


def rows(kind, f):
    return json.load(open(f"x{kind}_{f}.json"))


def over(img, m, col, a=1.0):
    k = (m.astype("float32") / 255 * a)[..., None]
    img += (np.asarray(col, "float32") - img) * k


def flagged(r, g, flag):
    """The parts of a road that are tunnels or bridges."""
    out = []
    for f in r.get("road_flags") or []:
        if flag in (f["values"] or []):
            a, b = f["between"] or (0, 1)
            out.append(substring(g, a, b, normalized=True))
    return out


def roads(f):
    """Road pieces with their class; tunnels are left out."""
    for r in rows("f" if f == "seo" else "s", f):
        if r["class"] == "subway":
            continue
        for g in geoms(r):
            t = flagged(r, g, "is_tunnel")
            if t:
                g = g.difference(unary_union(t).buffer(1e-6))
                for q in getattr(g, "geoms", [g]):
                    yield r, q
            else:
                yield r, g


def detail(name):
    c, parent, rect, size, f = DETAIL[name]
    cv = Canvas(c, rect, size)
    sat = grade(load(parent), c)
    img = resample(sat, SAT[parent][1], c, rect, size).astype("float32")
    uz = c == "uz"
    water, veg, light, bld, level = cv.blank(), cv.blank(), cv.blank(), cv.blank(), cv.blank()
    grass, paved = cv.blank(), cv.blank()
    for r in rows("w", f):
        if r["class"] in ("swimming_pool", "fountain"):
            continue
        for g in geoms(r):
            cv.fill(water, g)
            if r["class"] in ("river", "reservoir", "lake") and g.area > 2e-6:
                cv.fill(level, g)  # wide water lies flat; canals follow the slope
            cv.line(water, g, {"canal": 14, "stream": 3, "ditch": 3, "drain": 3}.get(r["class"], 0) or 1) if r["class"] in ("canal", "stream") else None
    for r in rows("l", f):
        for g in geoms(r):
            if r["class"] in ("grass", "park", "garden", "pitch", "golf_course", "cemetery"):
                cv.fill(grass, g, 255 if r["class"] != "cemetery" else 120)
            elif r["class"] in ("pedestrian", "plaza"):
                cv.fill(paved, g)
    for r in rows("n", f):
        for g in geoms(r):
            if r["class"] in ("wood", "forest"):
                cv.fill(veg, g)
            elif r["class"] == "tree_row":
                cv.line(veg, g, 7)
            elif r["class"] == "tree" and g.geom_type == "Point":
                p = cv.pts([(g.x, g.y)])[0]
                cv2.circle(veg, (int(p[0]), int(p[1])), int(3.6 * cv.ppm * 16), 255, -1, cv2.LINE_AA, 4)
    for r in rows("b", f):
        for g in geoms(r):
            cv.fill(bld, g)
    # greenness of the satellite pixel also counts as trees
    s = cv2.GaussianBlur(img, (0, 0), 2)
    green = np.clip((s[..., 1] - np.maximum(s[..., 0], s[..., 2])) * (9 if uz else 14) - (28 if uz else 10), 0, 255)
    dark = np.clip((95 if uz else 80) - s.mean(2), 0, 60) / 60
    veg_all = np.clip(np.maximum(veg * 0.9, green * dark), 0, 255).astype("uint8")

    # between houses the 10 m pixels are smeared roofs: calm their colour down
    town = np.clip(cv2.GaussianBlur(bld, (0, 0), 14 * cv.ppm).astype("float32") / 255 * 2.6, 0, 1)[..., None]
    grey = img.mean(2, keepdims=True) * np.array([1.03, 1.0, 0.93], "float32")
    img += (grey * 0.55 + np.array([112, 106, 92], "float32") * 0.4 - img) * town * 0.72
    n1 = noise(img.shape[:2], 3, 1) + noise(img.shape[:2], 9, 1.2) + noise(img.shape[:2], 40, 1)
    img += (n1 * 3.2)[..., None]
    over(img, grass, (92, 104, 58) if uz else (76, 92, 50), 0.55)
    over(img, paved, (186, 178, 164), 0.7)
    tree = veg_all.astype("float32") / 255
    blot = np.clip(0.5 + noise(img.shape[:2], max(3, int(7 * cv.ppm)), 0.45), 0, 1.2)
    img += ((np.array([44, 58, 30], "float32") if uz else np.array([40, 56, 32], "float32")) * (0.55 + blot[..., None] * 0.75) - img) * (tree * 0.72)[..., None]

    segs = [(ROAD.get(r["class"], 0), r["subtype"], g) for r, g in roads(f)]
    segs.sort(key=lambda s: s[0])
    kerb, road, rail, dash = cv.blank(), cv.blank(), cv.blank(), cv.blank()
    foot = cv.blank()
    for w, sub, g in segs:
        if sub == "rail":
            cv.line(rail, g, 4.5)
        elif sub == "road" and w:
            if w < 3.2:
                cv.line(foot, g, w)
                continue
            if w > 8:
                cv.line(kerb, g, w + 6)
            cv.line(road, g, w)
            if w >= 10:
                cv.line(dash, g, 0.5)
            lw = {24: 255, 21: 255, 17: 235, 13: 200, 10: 170}.get(w, 95)
            cv.line(light, g, max(w * 0.55, 1.2 / cv.ppm), lw)
    over(img, rail, (118, 106, 96), 0.7)
    over(img, foot, (178, 170, 156), 0.5)
    over(img, kerb, (168, 162, 150), 0.65)
    over(img, road, (84, 83, 84) if uz else (70, 71, 75), 0.86)
    over(img, dash, (205, 203, 196), 0.55 * min(1, cv.ppm))
    if f == "seo":  # the river bridges are models, so the painted river stays clear
        light = (light * (1 - cv2.dilate(water, np.ones((5, 5), "uint8")) / 255)).astype("uint8")
        img += (np.array([30, 46, 52], "float32") - img) * (water.astype("float32") / 255)[..., None] * 0.9
    # soft contact shadow round every building, and a plain floor under it
    sh = cv2.GaussianBlur(bld, (0, 0), 5 * cv.ppm).astype("float32") / 255
    img *= (1 - 0.34 * np.clip(sh * 1.4, 0, 1))[..., None]
    over(img, bld, (120, 114, 106), 0.8)
    wm = cv2.GaussianBlur(water, (0, 0), 0.8)
    over(img, wm, (44, 74, 66) if uz else (30, 46, 52), 0.7)
    save(name, np.clip(img, 0, 255).astype("uint8"), 74)
    half = (size[0] // 2, size[1] // 2)
    glow = np.maximum(light, (cv2.GaussianBlur(light, (0, 0), 6 * cv.ppm).astype("float32") * 1.3).clip(0, 255).astype("uint8"))
    m = np.dstack([wm, veg_all, glow])
    m = cv2.resize(m, half, interpolation=cv2.INTER_AREA)
    save(name + "_m", m, 70)
    np.save(f"{SRC}/water_{name}.npy", cv2.resize(level, (size[0] // 4, size[1] // 4), interpolation=cv2.INTER_AREA))
    print(name, img.shape)


def satellite(name):
    c, box, rect, size, hs = SAT[name]
    a = load(name)
    if name == "kr_strip":  # the sea in the west is missing from these scenes: take it from the wider image
        r = resample(load("kr_region"), SAT["kr_region"][1], c, rect, size)
        img = resample(a, box, c, rect, size)
        hole = cv2.GaussianBlur((resample(a, box, c, rect, size, cv2.INTER_NEAREST).max(2) < 6).astype("float32"), (0, 0), 3)[..., None]
        img = (img * (1 - np.clip(hole * 2, 0, 1)) + r * np.clip(hole * 2, 0, 1)).astype("uint8")
    else:
        img = resample(a, box, c, rect, size, cv2.INTER_CUBIC)
    save(name, grade(img, c), 76)
    h = resample(np.load(f"{SRC}/h_{name}.npy"), box, c, rect, hs, cv2.INTER_LINEAR)
    if name == "kr_region" or name == "kr_strip":
        h = np.maximum(h, -2)
    if name in ("bek", "tas", "suw", "seo"):
        h = np.maximum(h, 2) if c == "kr" else h
        s = cv2.GaussianBlur(h.astype("float32"), (0, 0), {"bek": 1.0, "tas": 5, "suw": 1.6, "seo": 1.4}[name])
        h = s
        for d, (cc, par, dr, _, _) in DETAIL.items():
            if par != name:
                continue
            w = np.load(f"{SRC}/water_{d}.npy").astype("float32") / 255
            W, H = hs
            xs = (np.linspace(rect[0], rect[1], W) - dr[0]) / (dr[1] - dr[0]) * w.shape[1]
            zs = (np.linspace(rect[2], rect[3], H) - dr[2]) / (dr[3] - dr[2]) * w.shape[0]
            mx, mz = np.meshgrid(xs.astype("float32"), zs.astype("float32"))
            m = cv2.remap(cv2.GaussianBlur(w, (0, 0), 3), mx, mz, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
            hard = (m > 0.35).astype("float32")
            k = {"bek": 9, "seo": 40}.get(name, 6)
            lev = cv2.GaussianBlur(h * hard, (0, 0), k) / np.maximum(cv2.GaussianBlur(hard, (0, 0), k), 1e-3)
            a_ = np.clip(cv2.GaussianBlur(m, (0, 0), 0.8) * 1.8, 0, 1)
            h = h * (1 - a_) + (lev - (3 if name == "bek" else 1.5)) * a_
    lo, hi = float(h.min()), float(h.max())
    q = np.round((h - lo) / max(hi - lo, 1) * 65535).astype("<u2")
    d = np.diff(q.astype("int32"), axis=1, prepend=0).astype("<i4").astype("<u2")  # row deltas squeeze better
    raw = d.view("u1").reshape(-1, 2)
    open(f"{OUT}/{name}.h.gz", "wb").write(gzip.compress(struct.pack("<IIff", hs[0], hs[1], lo, hi) + raw[:, 0].tobytes() + raw[:, 1].tobytes(), 9))
    np.save(f"{SRC}/baked_{name}.npy", h.astype("float32"))
    print(name, size, round(lo), round(hi))


# footprints that get a hand-made model instead: lon, lat, radius
SKIP = {"mah": [], "aut": [(69.33945, 41.27806, 150)], "tas": [(69.28274, 41.31135, 62), (69.2845, 41.3455, 60)],
        "seo": [(126.9882, 37.5512, 60), (127.1026, 37.5126, 90)], "suw": [], "bek": []}
# floors the map does not give, for buildings seen up close on the Suwon campus
FLOORS = {"아주대의료원": 14, "경기남부외상센터": 7, "임상시험센터": 7, "체육관": 4, "율곡관": 6, "송재관": 8, "혜강관": 6,
          "제1학생회관": 4, "제2학생회관": 3, "원천정보관": 3, "산학협력원": 6, "국제학사": 9, "일신관": 8, "약학관": 4,
          "임상수기센터": 4, "토목설계동": 4, "종합설계동": 4, "화공실험동": 3}
KIND = {"apartments": 1, "residential": 1, "dormitory": 1, "commercial": 2, "office": 2, "retail": 2, "hotel": 2,
        "industrial": 3, "warehouse": 3, "factory": 3, "hangar": 3, "university": 4, "school": 4, "hospital": 4,
        "kindergarten": 4, "public": 4, "government": 4, "college": 4, "museum": 4, "theatre": 4}


def buildings(f, c, rect, min_area=30, tol=0.6):
    cx, cz = (rect[0] + rect[1]) * 500, (rect[2] + rect[3]) * 500
    H, N, C, P = [], [], [], []
    skip = [(*xz(c, a, b), r) for a, b, r in SKIP[f]]
    uz = c == "uz"
    for r in rows("b", f):
        if (r["names"] or {}).get("primary") in ("세빛섬",) or r["class"] in ("roof", "carport", "garage", "garages", "bridge"):
            continue
        for g in geoms(r):
            if g.geom_type != "Polygon":
                continue
            a = np.asarray(g.exterior.coords)[:, :2]
            x, z = xz(c, a[:, 0], a[:, 1])
            p = Polygon(np.stack([x - cx, z - cz], 1)).simplify(tol)
            if p.is_empty or p.geom_type != "Polygon" or p.area < min_area:
                continue
            if f == "suw" and on_campus(r, g):
                continue
            q = p.centroid
            if abs(q.x) > (rect[1] - rect[0]) * 500 - 5 or abs(q.y) > (rect[3] - rect[2]) * 500 - 5:
                continue
            if any(math.hypot(q.x + cx - sx, q.y + cz - sz) < sr for sx, sz, sr in skip):
                continue
            area, k = p.area, KIND.get(r["class"] or "", 0)
            mrr = p.minimum_rotated_rectangle.exterior.coords
            e = sorted([math.dist(mrr[0], mrr[1]), math.dist(mrr[1], mrr[2])])
            aspect = e[1] / max(e[0], 1)
            fl = FLOORS.get((r["names"] or {}).get("primary") or "", 0)
            h = fl * 3.6 or r["height"] or (r["num_floors"] or 0) * 3.1 + (1.2 if r["num_floors"] else 0)
            j = (hash((round(q.x), round(q.y))) % 1000) / 1000
            if not h:
                if k == 3 or (f == "bek" and area > 1500 and q.x > 2200):
                    k, h = 3, 9 + min(16, area / 900) + 5 * j
                elif uz and k in (0, 1) and 9.5 < e[0] < 17 and 32 < e[1] < 130:
                    k, h = 1, [13.6, 13.6, 16.5, 16.5, 28.5][int(j * (4 if f == "bek" else 5))]
                elif area < 260:
                    h = 3.4 + 2.6 * j if uz else 7 + 6 * j
                elif area < 900:
                    h = 5 + 4 * j if uz else 11 + 9 * j
                else:
                    h = 7 + 6 * j if uz else 13 + 12 * j
                    k = k or 2
            elif not k:
                k = 1 if h > 24 and aspect > 2.2 else 2 if h > 14 else 0
            if f == "seo" and h < 13 and area < 150:
                continue
            pts = list(p.exterior.coords)[:-1]
            if not p.exterior.is_ccw:
                pts = pts[::-1]
            if len(pts) > 60:
                pts = pts[:: len(pts) // 60 + 1]
            H.append((min(65535, int(h * 10)), len(pts), k)); P += pts
    order = np.arange(len(H))
    H = np.array(H)
    raw = struct.pack("<II", len(H), len(P)) + H[:, 0].astype("<u2").tobytes() + np.round(np.array(P) * 4).clip(-32767, 32767).astype("<i2").tobytes() + H[:, 1].astype("u1").tobytes() + H[:, 2].astype("u1").tobytes()
    out = gzip.compress(raw, 9)
    open(f"{OUT}/{f}.b.gz", "wb").write(out)
    print(f, "buildings", len(H), "verts", len(P), len(out) // 1024, "KB")


HERO = {"mah": [(69.1905, 40.2184)], "aut": [(69.33945, 41.27806)], "tas": [(69.2795, 41.3112), (69.2845, 41.3455)], "suw": [(127.0455, 37.2825)],
        "bek": [(69.300, 40.196), (69.268, 40.213)], "seo": [(126.9882, 37.5512)]}


def trees(f, c, rect, want):
    """Tree positions: where the mask is green, and along the bigger streets. The best placed come first."""
    size = (int((rect[1] - rect[0]) * 500), int((rect[3] - rect[2]) * 500))  # 2 m cells
    cv = Canvas(c, rect, size)
    m = cv2.resize(cv2.imread(f"{OUT}/{f}_d_m.webp"), size, interpolation=cv2.INTER_AREA)  # BGR: lamps, trees, water
    veg = m[..., 1].astype("float32") / 255
    block = cv.blank()
    for r in rows("b", f):
        for g in geoms(r):
            cv.fill(block, g)
    for r in rows("s", f):
        for g in geoms(r):
            w = ROAD.get(r["class"], 0)
            if w > 3.2 and r["subtype"] == "road":
                cv.line(block, g, w + 1)
    block = cv2.dilate(block, np.ones((3, 3), "uint8"))
    free = (block < 90) & (m[..., 2] < 90)
    ys, xs = np.nonzero(free & (veg > 0.35))
    p = np.stack([(xs + rng.random(len(xs))) * 2, (ys + rng.random(len(ys))) * 2], 1)
    w = veg[ys, xs]
    street = []
    for r in rows("s", f):
        if ROAD.get(r["class"], 0) < 9:
            continue
        off = ROAD[r["class"]] / 2 + 3
        for g in geoms(r):
            if g.geom_type != "LineString":
                continue
            a = np.asarray(g.coords)[:, :2]
            x, z = xz(c, a[:, 0], a[:, 1])
            for i in range(len(x) - 1):
                dx, dz = x[i + 1] - x[i], z[i + 1] - z[i]
                n = math.hypot(dx, dz)
                for t in np.arange(4, n - 3, 11 + 4 * rng.random()):
                    for sd in (-1, 1):
                        street.append((x[i] + dx * t / n - dz / n * off * sd - rect[0] * 1000, z[i] + dz * t / n + dx / n * off * sd - rect[2] * 1000))
    if c == "uz":  # yards between the houses are full of trees that the map does not list
        gy, gx = np.nonzero(free & (cv2.dilate(block, np.ones((9, 9), "uint8")) > 90) & (rng.random(free.shape) < 0.05))
        p = np.concatenate([p, np.stack([(gx + 0.5) * 2, (gy + 0.5) * 2], 1)])
        w = np.concatenate([w, np.full(len(gx), 0.9)])
    if street:
        s = np.array(street)
        i = (s / 2).astype(int)
        ok = (i[:, 0] >= 0) & (i[:, 1] >= 0) & (i[:, 0] < size[0]) & (i[:, 1] < size[1])
        s, i = s[ok], i[ok]
        s = s[free[i[:, 1], i[:, 0]]]
        p, w = np.concatenate([p, s]), np.concatenate([w, np.full(len(s), 6.0)])
    d = np.full(len(p), 1e9)
    for lon, lat in HERO[f]:
        hx, hz = xz(c, lon, lat)
        d = np.minimum(d, np.hypot(p[:, 0] + rect[0] * 1000 - hx, p[:, 1] + rect[2] * 1000 - hz))
    order = np.argsort(-np.log(rng.random(len(p))) * (1 + (d / 420) ** 2) / w)
    taken, out = set(), []
    for k in order:
        cell = (int(p[k, 0] / 5.2), int(p[k, 1] / 5.2))
        if cell in taken:
            continue
        taken.add(cell)
        out.append(p[k])
        if len(out) >= want:
            break
    q = np.array(out) - [(rect[1] - rect[0]) * 500, (rect[3] - rect[2]) * 500]
    open(f"{OUT}/{f}.t.gz", "wb").write(gzip.compress(np.round(q * 4).clip(-32767, 32767).astype("<i2").tobytes(), 9))
    print(f, "trees", len(q))


CAMPUS = [(127.0419, 37.27891), (127.04989, 37.27891), (127.04989, 37.28698), (127.0419, 37.28698)]


def on_campus(r, g):
    n = (r["names"] or {}).get("primary") or ""
    return g.centroid.within(Polygon(CAMPUS)) and r["class"] not in ("apartments", "commercial", "church", "parking") and "금성" not in n and g.area * K * K * 0.795 > 280


def campus():
    """The Suwon campus buildings, kept apart so they can be modelled floor by floor: [floors, x0, z0, ...] in decimetres."""
    out = []
    for r in rows("b", "suw"):
        for g in geoms(r):
            if g.geom_type == "Polygon" and on_campus(r, g):
                a = np.asarray(g.exterior.coords)[:, :2]
                x, z = xz("kr", a[:, 0], a[:, 1])
                p = Polygon(np.stack([x, z], 1)).simplify(1.0)
                pts = list(p.exterior.coords)[:-1]
                if not p.exterior.is_ccw:
                    pts = pts[::-1]
                n = (r["names"] or {}).get("primary") or ""
                fl = FLOORS.get(n) or r["num_floors"] or (13 if (r["height"] or 0) > 40 else 3)
                out.append([int(fl), *[round(v * 10) for q in pts for v in q]])
    json.dump(out, open(f"{OUT}/campus.json", "w"), separators=(",", ":"))
    print("campus", len(out))


def bridges():
    """Bridges over the Han as [width, is railway, x0, z0, x1, z1, ...]."""
    c = "kr"
    han = unary_union([g for r in rows("w", "seo") if r["class"] == "river" for g in geoms(r) if g.geom_type == "Polygon" and g.area > 2e-5])
    out = []
    for r in rows("f", "seo"):
        w = ROAD.get(r["class"], 0) if r["subtype"] == "road" else 9
        if w < 9:
            continue
        for g in geoms(r):
            if g.geom_type != "LineString" or not g.intersects(han) or g.intersection(han).length < 0.0009:
                continue
            i = g.intersection(han.buffer(0.0007)).intersection(box(126.957, 37.492, 127.113, 37.573))
            tun = flagged(r, g, "is_tunnel")
            if tun:
                i = i.difference(unary_union(tun).buffer(2e-5))
            for q in getattr(i, "geoms", [i]):
                if q.length < 0.0012 or q.length > 0.019:  # longer ones run along the bank, not across
                    continue
                a = np.asarray(q.simplify(1e-5).coords)[:, :2]
                x, z = xz(c, a[:, 0], a[:, 1])
                out.append([w, int(r["subtype"] == "rail"), *[round(float(v)) for p in zip(x, z) for v in p]])
    json.dump(out, open(f"{OUT}/han.json", "w"), separators=(",", ":"))
    print("bridges", len(out))


if __name__ == "__main__":
    what = sys.argv[1]
    if what in ("bridges", "campus"):
        globals()[what]()
    elif what in DETAIL:
        detail(what)
    elif what in SAT:
        satellite(what)
    else:
        f = what[2:]
        d = DETAIL[f + "_d"]
        if what[0] == "t":
            trees(f, d[0], d[2], {"bek": 11000, "suw": 14000, "seo": 9000}.get(f, 12000))
            sys.exit()
        buildings(f, d[0], d[2], {"seo": 90, "bek": 45}.get(f, 30), {"seo": 1.0}.get(f, 0.6))
