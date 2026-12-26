"""Road centre lines for the drawn-in-detail towns: class width, points, and how far each point is from the next junction.

out/<town>.r.gz: uint32 count, uint32 points; per road: uint8 rank, uint8 width in quarter metres, uint16 points;
then per point int16 x, z in quarter metres from the town's centre and uint8 distance to a junction's edge in half metres."""
import gzip, json, math, struct, sys
import numpy as np
from shapely import wkb
from shapely.geometry import LineString
from shapely.strtree import STRtree
from shapely.ops import linemerge
K = 111319.49; ORIGIN = {"uz": (69.30, 40.75), "kr": (127.05, 37.40)}
RECT = {"mah": ("uz", (-10.0, -7.2, 57.2, 60.0)), "bek": ("uz", (-7.2, 2.1, 55.2, 64.0)), "aut": ("uz", (1.55, 5.0, -60.3, -57.25)), "tas": ("uz", (-3.45, 0.3, -67.1, -61.05)), "suw": ("kr", (-1.94, 1.41, 11.15, 14.9)), "seo": ("kr", (-8.3, 5.7, -19.4, -10.1))}
WIDTH = {"motorway": 24, "trunk": 21, "primary": 17, "secondary": 13, "tertiary": 10, "unclassified": 7, "residential": 6.5, "living_street": 5.5, "service": 4.5, "pedestrian": 6}
RANK = {k: i for i, k in enumerate(["pedestrian", "service", "living_street", "residential", "unclassified", "tertiary", "secondary", "primary", "trunk", "motorway"])}
# small lanes far from the camera add nothing at night over Seoul
LEAST = {"seo": 4}
SRC = {"seo": "xf_seo.json", "mah": "xs_mah.json"}
def xz(c, lon, lat): lo, la = ORIGIN[c]; return (lon - lo) * math.cos(math.radians(lat)) * K, -(lat - la) * K
for town in sys.argv[1:] or RECT:
    c, r = RECT[town]; ox, oz = (r[0] + r[1]) * 500, (r[2] + r[3]) * 500; hx, hz = (r[1] - r[0]) * 500 - 2, (r[3] - r[2]) * 500 - 2
    groups = {}
    for row in json.load(open(SRC.get(town, f"xs_{town}.json"))):
        k = row.get("class")
        if row.get("subtype") not in (None, "road") or k not in WIDTH or RANK[k] < LEAST.get(town, 0): continue
        if any("is_tunnel" in (f["values"] or []) for f in row.get("road_flags") or []): continue
        g = wkb.loads(bytes.fromhex(row["geometry"]))
        for q in getattr(g, "geoms", [g]):
            if q.geom_type == "LineString": groups.setdefault(k, []).append(LineString([(a - ox, b - oz) for a, b in (xz(c, x, y) for x, y in q.coords)]))
    from shapely.geometry import box
    frame = box(-hx, -hz, hx, hz); roads = []
    for k, ls in groups.items():
        m = linemerge(ls)
        for q in getattr(m, "geoms", [m]):
            i = q.intersection(frame)
            for p in getattr(i, "geoms", [i]):
                if p.geom_type == "LineString" and p.length > 4: roads.append((RANK[k], WIDTH[k], p.simplify(0.35)))
    tree = STRtree([r_[2] for r_ in roads])
    head, body, pts = b"", b"", 0
    roads_i = sorted(range(len(roads)), key=lambda i: roads[i][0])
    for i in roads_i:
        rank, w, g = roads[i]
        # stretches of this road that lie on another road running across it
        cuts = []
        if rank >= 4:
            for j in tree.query(g.buffer(1)):
                if j == i or roads[j][0] < 3: continue
                o, x = roads[j], g.intersection(roads[j][2])
                if x.is_empty:
                    continue
                for p in getattr(x, "geoms", [x]):
                    p = p.centroid; s = g.project(p); t = o[2].project(p)
                    a, b = g.interpolate(max(0, s - 3)), g.interpolate(min(g.length, s + 3)); d, e = o[2].interpolate(max(0, t - 3)), o[2].interpolate(min(o[2].length, t + 3))
                    ang = abs(math.sin(math.atan2(b.y - a.y, b.x - a.x) - math.atan2(e.y - d.y, e.x - d.x)))
                    ends = min(s, g.length - s) < 1 and min(t, o[2].length - t) < 1
                    if ang < 0.35 and ends: continue
                    reach = min(30, (o[1] / 2 + 1) / max(ang, 0.35)); cuts.append((s - reach, s + reach))
        if cuts:
            cuts.sort(); m = [list(cuts[0])]
            for a, b in cuts[1:]:
                if a < m[-1][1] + 14: m[-1][1] = max(m[-1][1], b)
                else: m.append([a, b])
            cuts = m
        # stations: the line's own corners, no gap over 14 m, and one at each junction's edge
        ss = {0.0, g.length}; at = 0
        co = np.array(g.coords); seg = np.hypot(*np.diff(co, axis=0).T); cum = np.concatenate([[0], np.cumsum(seg)])
        ss.update(cum.tolist())
        for a, b in cuts: ss.update(v for v in (a, b, a - 12, b + 12) if 0 < v < g.length)
        ss = sorted(ss); full = [ss[0]]
        for a, b in zip(ss, ss[1:]):
            if b - a < 0.3: continue
            n = max(1, math.ceil((b - a) / 16)); full += [a + (b - a) * q / n for q in range(1, n + 1)]
        dist = [min([127] + [max(0, a - s, s - b) if not a <= s <= b else 0 for a, b in cuts]) for s in full]
        head += struct.pack("<BBH", rank, round(w * 4), len(full)); pts += len(full)
        for s, d in zip(full, dist):
            p = g.interpolate(s); body += struct.pack("<hhB", max(-32768, min(32767, round(p.x * 4))), max(-32768, min(32767, round(p.y * 4))), min(255, round(d * 2)))
    a = np.frombuffer(body, "u1").reshape(-1, 5)
    out = struct.pack("<II", len(roads), pts) + head + a[:, :4].tobytes() + a[:, 4].tobytes()
    z = gzip.compress(out, 9); open(f"out/{town}.r.gz", "wb").write(z)
    print(town, "roads", len(roads), "points", pts, "bytes", len(z))
