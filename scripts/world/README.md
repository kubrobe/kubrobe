# Map data for the flight

These scripts made every file in `public/world/`. The site build does not run them; run them only to change the map.

Python 3 with `numpy opencv-python pillow requests rasterio shapely pyarrow`. Work in an empty folder outside the repository (the downloads are about 1 GB), with subfolders `img/` and `out/`.

| Script | What it makes | Source |
| --- | --- | --- |
| `sat.py '<json>'` | cloud-free satellite mosaic of a small area | Copernicus Sentinel-2 (2026), AWS Open Data |
| `wide.py name w,s,e,n W H months` | mosaic of a whole region, for the dive from space | the same |
| `terr.py`, `wide_tone.py` | terrain heights; evens the colours of the wide mosaics | Mapzen terrain tiles, AWS Open Data |
| `fetch.py spec.json` | buildings, roads, water and land use | Overture Maps (OpenStreetMap contributors) |
| `bake.py <what>` | packs the above into the files the site streams | |

After changing a file in `public/world/`, raise `VERSION` in `src/world/atlas.ts`: the files are cached for a year.
The Earth textures come from NASA and Solar System Scope (CC BY 4.0). All credits are in the site footer.
