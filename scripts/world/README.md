# Map data

These scripts made every file in `public/world/`. The site build does not run them; run them only to change the map.

Python 3 with `numpy opencv-python pillow requests rasterio shapely pyarrow`. Work in an empty folder outside the repository (the downloads are about 1 GB), with subfolders `img/` and `out/`.

| Script | What it makes | Source |
| --- | --- | --- |
| `sat.py '<json>'` | cloud-free satellite mosaic of a small area | Copernicus Sentinel-2 (2026), AWS Open Data |
| `wide.py name w,s,e,n W H months` | mosaic of a whole region, around the detailed towns | the same |
| `terr.py`, `wide_tone.py` | terrain heights; evens the colours of the wide mosaics | Mapzen terrain tiles, AWS Open Data |
| `fetch.py spec.json` | buildings, roads, water and land use | Overture Maps (OpenStreetMap contributors) |
| `bake.py <what>` | packs the above into the files the site streams | |
| `props.py` | parked cars and lamp posts along the mapped roads (`*.p.gz`) | the same |
| `facade.py`, `maps.py` | facade, roof, ground and sky pictures | Poly Haven photographs, CC0 (huggingface.co mirrors) |
| `roads.py [town]` | street centre lines with width, rank and distance to the next junction (`*.r.gz`) | the same |
| `trees.mjs 0 1 … 7`, `trees_pack.py 320 out` | eight kinds of tree, each grown in code and pictured from four sides and two heights | own work (`trees.ts`, `src/world/places/plants.ts`) |
| `phone.py` | smaller copies of every picture for phones (`public/world/m/`); run it after any picture changes | |
| `render/shot.mjs` | pictures and triangle counts of any view of the maps, without a browser (`npm install` in `render/` first; needs `xvfb`) | |
| `render/earth.mjs tall\|wide` | the opening film from space (`public/isles/earth-*.mp4`); its pictures of the Earth are in the git history, see the top of the file | |
| `render/isle.mjs <island>` | the films and pictures of the islands on the home page (`public/isles/`); run it after a place or its camera changes, and raise `V` in `src/components/Isles.astro` | own models |

After changing a file in `public/world/`, raise `VERSION` in `src/world/atlas.ts`: the files are cached for a year.
All credits are in the site footer.
