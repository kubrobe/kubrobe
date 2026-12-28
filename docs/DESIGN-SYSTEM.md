# KUBROBE design system

Old bones, calm colours: the huge type, bold motion and film intro of the earlier cinematic site, in pure black, cream and one grey-sage accent. The code is the source of truth; this file explains it.

| Token | Value | Use |
| --- | --- | --- |
| `--kb-bg` | `#000` | page |
| `--kb-ink` | `#EDE3CF` | headings, body |
| `--kb-ink-2` | `#A89F8E` | secondary text |
| `--kb-mute` | `#6E675B` | second half of a headline, lines; too dim for body text |
| `--kb-sage` | `#9AAA94` | button labels, score bars, focus ring. Never a large fill |
| `--kb-glass`, `--kb-line` | 7% and 10% white | cards and their hairline |

- Dark only. Geist for text, Geist Mono for numbers, Instrument Serif italic for one word in the opening statement. Weights 400 and 500, and 640 for huge type. Sentence case.
- Corners: 16px cards, 12px rows, 10px buttons. No shadows except a faint sage glow on press or hover.
- `.kb-title` is a page title and `.kb-big` a section title, both huge. Titles span `.kb-full` (90rem); reading text sits on the right in `.kb-rail` (45rem).
- Glass is for the header, buttons, the score, facts and the next-project card. Projects are full-width plates divided by hairlines.
- No labels above headings, catalogue numbers, decorative arrows, badges or dots. An outlined place name in the path has not happened yet.
- Motion is big but never in the way: words rise through masks, bands slide, phones swing in, and wide screens hold a project still while its phone tours. It uses `transform` and `opacity`, and stops for `prefers-reduced-motion`. Keep `animation-timeline` in its own rule with higher specificity, or Lightning CSS folds it into the shorthand and breaks it.

## Film intro

`FilmIntro.astro` plays once per visit, for 1.75 seconds, over a page that is already there. CSS alone plays it and it waits for no file. The inline script in `Base.astro` removes it on any touch, click, key or wheel, and by force after 3.2 seconds. It is skipped for reduced motion, data saving, 2G and slow arrivals.

## Islands

`/work/islands/` shows five six-second recordings (about 300 KB each, loaded one at a time when shown). The full 3D version stays on its own branch and is linked in preview builds only (`src/data/islands.ts`). No home is marked or mentioned.
