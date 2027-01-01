"""Parked cars and lamp posts along the mapped roads of each town, nearest the stops first."""
import json, gzip, math, random, struct
import numpy as np
from shapely import wkb
from shapely.geometry import LineString
exec(open("bake.py").read().split("if __name__")[0])
HEROES = {"mah": [(69.1905, 40.2184)], "bek": [(69.3052, 40.1935)], "aut": [(69.33905, 41.27775)], "tas": [(69.2812, 41.3112), (69.2845, 41.3455)], "suw": [(127.0458, 37.2825)], "seo": [(126.9882, 37.5512), (127.103, 37.5126), (127.0, 37.53)]}
LAND = {"mah": "uz", "bek": "uz", "aut": "uz", "tas": "uz", "suw": "kr", "seo": "kr"}
def xz(land, lon, lat):
    lo, la = {"uz": (69.3, 40.75), "kr": (127.05, 37.4)}[land]
    return (lon - lo) * math.cos(math.radians(lat)) * 111319.49, -(lat - la) * 111319.49
# road class: width, chance a parking space is taken, lamp spacing
ROAD = {"primary": (14, 0.0, 34), "secondary": (11, 0.12, 36), "tertiary": (9, 0.2, 40), "residential": (6.5, 0.3, 55), "living_street": (5.5, 0.3, 0), "unclassified": (7, 0.2, 60), "service": (4.5, 0.25, 0), "trunk": (16, 0.0, 34)}
for town, land in LAND.items():
    random.seed(len(town) * 71 + ord(town[0]))
    r = DETAIL[town + "_d"][2]; ox, oz = (r[0] + r[1]) / 2 * 1000, (r[2] + r[3]) / 2 * 1000
    rows = json.load(open(f"xs_{town}.json"))
    cars, lamps = [], []
    for row in rows:
        k = ROAD.get(row.get("class"))
        if not k: continue
        g = wkb.loads(bytes.fromhex(row["geometry"]))
        line = LineString([xz(land, x, y) for x, y in g.coords])
        w, taken, every = k
        def at(s):
            a, b = line.interpolate(max(0, s - 1)), line.interpolate(min(line.length, s + 1))
            h = math.atan2(b.x - a.x, b.y - a.y); return line.interpolate(s), h
        s = 6.0
        while taken and s < line.length - 6:
            if random.random() < taken:
                p, h = at(s); side = random.choice((-1, 1)); off = w / 2 - 1.1
                cars.append((p.x + math.cos(h) * off * side, p.y - math.sin(h) * off * side, h + (0 if side < 0 else math.pi)))
            s += 7.5
        s = every / 2
        while every and s < line.length:
            p, h = at(s); off = w / 2 + 0.8
            lamps.append((p.x + math.cos(h) * off, p.y - math.sin(h) * off, h - math.pi / 2)); s += every
    heroes = [xz(land, *h) for h in HEROES[town]]
    near = lambda t: min(math.hypot(t[0] - hx, t[1] - hz) for hx, hz in heroes) * random.uniform(0.8, 1.25)
    out, counts = b"", []
    for lst, most in ((cars, 3000), (lamps, 1800)):
        lst = [t for t in sorted(lst, key=near) if r[0] * 1000 < t[0] < r[1] * 1000 and r[2] * 1000 < t[1] < r[3] * 1000][:most]
        counts.append(len(lst))
        for x, z, h in lst: out += struct.pack("<hhh", round((x - ox) * 4), round((z - oz) * 4), round(h / (2 * math.pi) * 256) % 256)
    open(f"out/{town}.p.gz", "wb").write(gzip.compress(struct.pack("<II", *counts) + out, 9))
    print(town, counts)
