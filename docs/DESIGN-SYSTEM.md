# KUBROBE design system

One continuous 3D journey, and quiet pages that belong to it. The source of truth is the code; this file explains it.

## The flight (home page)

- `src/world/`: the engine. `journey.ts` holds the camera keys on one time line `t` from 0 to 20; `moods.ts` the light from morning to night; `places/` the modelled landmarks; `atlas.ts` the areas and file versions.
- `src/data/journey.ts`: the words, stop by stop, and the markers. `t` ties a stop to the camera.
- `src/components/flight/`: the markup and `.fl-*` styles. `src/scripts/flight.ts`: scroll to `t`, loading, markers, drag to spin, resolution that adapts to the device.
- `html[data-flight]` is set in `Base.astro` before first paint, only on `/`, only when WebGL 2 exists and the visitor has not asked for less motion or less data. Without it the same sections show stills from `src/assets/stills/`.
- Everything in the picture is a real place from map data. No generated pictures.
- `three` loads only here, after the page is readable. Korea's files load once the visitor nears Tashkent.

## Other pages

`PageHead` opens each page on a still from the flight (`place`): About is Bekobod, Work is the campus, Contact is Seoul. Text over pictures is white in both themes.

| Token | Dark (default) | Light | Use |
| --- | --- | --- | --- |
| `surface` | `#080808` | `#F3F1EC` | page |
| `raised` | `#141414` | `#E8E5DE` | stages for screens |
| `ink` | `#F2F2F0` | `#0B0B0B` | headings, body |
| `ink-2` | `#A8A8A4` | `#4A4844` | secondary text |
| `ink-3` | `#8F8E8A` | `#64625D` | quiet notes |
| `jade` | `#63B393` | `#17694F` | focus rings and small signals only |

- Type: Geist everywhere, Geist Mono for code only. Headlines are short, weight 560, tight. The second half of a line may be dimmer (`*part*` in a title, `.kb-em`).
- One button shape, a pill (`.kb-btn`, `.kb-btn--fill`). Pictures and stages have a 28px radius.
- No catalogue numbers, no uppercase labels, no decorative rules around sections.

## Motion rules

- Everything respects `prefers-reduced-motion`; content never waits for motion.
- Keep `animation-timeline` in its own higher-specificity rule, or Lightning CSS folds it into the shorthand and breaks it.
- Do not nest `@keyframes` inside a selector: the build fails.
- The home footer is not fully opaque on purpose (see the note in `Footer.astro`).
