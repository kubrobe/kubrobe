# Handoff, 2026-12-27

Where the five islands stand on `claude/detail-landmarks` (draft PR 9, on top of PR 8), for whoever goes on. Delete this file before merging.
The reasons behind the design are in `docs/DECISIONS.md`, 65 to 87.

## Rules that are easy to break

- `main` goes live on www.kubrobe.uz by itself. The owner has said "not yet" to publishing, so nothing is merged until the owner says to publish.
- This repository is public. Reference photos, map views and anything that says where the owner lives stay out of it, out of the site and out of the preview. No house is marked, and no plate or house number is readable (67, 69).
- Every texture is CC0 and credited in the footer.

## What the owner asked for last (not started in code)

1. **Faster on my phone.** 2. **Brighter nights.** 3. **Better buildings.**

Speed and buildings pull against each other: measure before and after.

### Speed: measured, nothing changed yet

`scripts/world/render/perf.mjs`, phone settings (412x830 at 1.6), software drawing, so only compare the numbers with each other:

| View | Draw calls | Triangles | Frame | Without the ground |
| --- | --- | --- | --- | --- |
| Bekobod | 173 | 1.11M | 816 ms | -443 ms |
| Tashkent | 116 | 0.88M | 760 ms | -449 ms |
| Campus | 155 | 1.23M | 879 ms | -434 ms |
| Suwon | 100 | 0.88M | 693 ms | -416 ms |
| Seoul | 89 | 1.36M | 614 ms | -369 ms |

- The ground shader (`src/world/ground.ts`) is about 55 to 60% of a frame. It reads every layer at every pixel, near or far. Skip the close-up part and `fields()` where they do not show, and read fewer layers on phones.
- "Rest" (hand-made places, trees, people) is next, up to 326 ms at the campus. Walls cost little (up to 49 ms), so there is room for better buildings.
- Cars are up to 290k triangles in a view, about 1,700 each: far ones need a simpler shape.
- 58 programs (Korea) to 76 (Uzbekistan) are compiled before a country shows. On phones that is probably most of the wait. Many differ only by a small `onBeforeCompile`: share them.
- The page's own script is a small part of a frame. The large script times seen in a profile here are the software renderer copying the picture.
- Idea ready to build: draw the scene into a part of the target (viewport and uv scale in `src/world/post.ts`) and let the frame time set how large that part is: small while moving, full when still. Today `isles.ts` only ever lowers the sharpness, after 45 slow frames, and reallocates every target when it does.
- Memory on a phone (counted, not measured on one): about 208 MB for Uzbekistan, 170 MB for Korea. It must not grow much: phones took the picture away before. No shader uses more than 10 pictures; 16 is the limit on phones.

### Nights

Trees and people are nearly black after sunset: lamps only glow, and paint light on the ground (`gLamp` in `ground.ts`); they light nothing else. `night` and `dusk` are in `src/world/moods.ts` (`fill`, `exposure`). A cheap way is a warm term in the shared surface code in `sky.ts` that fades with height over the ground, plus a higher `fill` at night. Look at Seoul's hill at dusk and at walk mode at 21:00.

### Buildings

Walls come from one shader, `src/world/facade.ts` (16 styles, `LOOKS` per land in `city.ts`). What still looks weak: bare flat roofs, plain boxes without setbacks or entrances away from the hand-made places, hard joints with the ground, and Suwon's blocks being alike.

## Other weak spots

- The new buttons, the race, the crossing film and the speed have never been seen in a real browser or on a real phone by the author. Ask the owner how they feel.
- Far land outside the detailed areas is soft; the fields there are a pattern (87).
- The island films were made before the last change of the sunset and dusk colours.

## Tools

In `scripts/world/render/` (`npm install` there first; needs `xvfb`, nothing opens a browser). Run with `xvfb-run -a node …`:

- `shot.mjs name=land,x,z,height,distance,azimuth,elevation,mood` one or more views (`PHONE=1` for the phone look)
- `page.mjs "open:campus,wait:3,pic:a"` runs the page's own script on `dist/` (so `npx astro build` first): `open`, `fly`, `race`, `walk`, `sky`, `hour`, `drag`, `pinch`, `lose`, `back`, `state` and more; `WIDE=1` for a desktop, `STEP=0.3` for longer steps, `RUN=name` for the output folder
- `air.mjs tag race uz campus 0 6,14,24 day` stills of a race or a flight; `BOT=1` lets an autopilot finish it (25 to 40 s on all five)
- `perf.mjs name=…` load time, frame time and programs; `PARTS=1` takes one kind of thing away at a time
- `course.mjs`, `isle.mjs`, `earth.mjs`, `route.mjs` make the race courses and the films; `rows.py` puts pictures side by side

## The private preview

`npx astro build && python3 scripts/preview.py NEW_FOLDER` turns the build into a page that works from any folder: relative paths, unpacked data, no email address or phone number. Publish that folder over the same preview page, and remove old `app/*.js` files whose names changed. `img/ielts.webp` (the certificate with the numbers painted out) exists only on that page: never remove it, and never replace the whole folder.
