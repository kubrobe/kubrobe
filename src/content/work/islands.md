---
number: 104
title: Islands
line: Five places from my life as small floating worlds, made from real map data.
summary: Five places from my life as small floating worlds. Tap one and it opens into a 3D map you can fly over, walk through and race a drone across.
type: experiment
year: 2026
status: in-progress
featured: true
order: 3
timeline: Started 24 Dec 2026
stack:
  - three.js
  - TypeScript
  - Astro
gallery:
  - src: ../../assets/work/islands/campus.webp
    alt: The campus of Ajou University in Tashkent as a floating island, modelled in 3D.
    caption: Campus
gallerySource: Rendered from the project's own 3D scenes.
---

## What it is

Islands began as a design for this website. It worked better as a project of its own, so it lives here. Each island is a real place, from the town I come from to the city I want to work in.

## What you can do in it

- **Fly.** Drag and pinch to move over the map, or fly from one island to the next.
- **Walk.** Go down to the ground and look around on foot.
- **Change the day.** Slide the sun from morning to night, or bring in rain and snow.
- **Race.** Steer a drone through a ring course on every island.

## How it is built

The streets, buildings, rivers and hills come from open map data. The landmarks are modelled on top of it in code, with no generated pictures. The scenes run in the browser with three.js and WebGL 2. Phones get lighter textures. I used AI-assisted coding tools throughout.

## Current status

In progress. So far it is tested in Chromium browsers only. Loading on phones is still slow, so this page shows short recordings instead.

## Credits

Map data © OpenStreetMap contributors, Overture Maps Foundation. Contains modified Copernicus Sentinel data 2026. Terrain: Mapzen terrain tiles. Sky, surface and leaf photographs: Poly Haven and ambientCG, CC0.
