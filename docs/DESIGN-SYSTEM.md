# KUBROBE design system

The "Cinematic catalogue" look: white type on near-black, one green accent, hairline rules and very large type.
The source of truth is `src/styles/global.css` (tokens, surfaces) and `src/styles/motion.css` (motion).
This file explains them. Where a section below differs from the code, the code wins.

## 1. Colour and surface tokens

| Token | Dark (default) | Light | Use |
| --- | --- | --- | --- |
| `bg` | `#080808` | `#F3F1EC` | page |
| `bg-2` | `#141414` | `#E8E5DE` | raised areas, device stages |
| `ink` | `#F2F2F0` | `#0B0B0B` | headings, body |
| `ink-2` | `#A8A8A4` | `#4A4844` | secondary text, metadata |
| `ink-3` | `#8F8E8A` | `#64625D` | IDs, quiet labels |
| `jade` | `#63B393` | `#17694F` | the one accent: labels, rules, focus rings, the cursor |

- **Surfaces** are flat. `.kb-sheet` is a top hairline, `.kb-panel` its vertical padding. No glass, no card radius.
- **Huge numbers** (`--kb-ghost`) sit behind plates and page titles. They are drawn by CSS from `data-n`, so they are not read as text.
- **Grain:** a faint fixed `body::after` layer (`--kb-grain`), hidden in print.

## Motion

Scroll-driven CSS animations behind `@supports`, with an IntersectionObserver fallback for `[data-reveal]`.
Keep `animation-timeline` in its own higher-specificity rule, or Lightning CSS folds it into the shorthand
and breaks it. Do not use `@keyframes -global-name` in component styles: this build keeps the prefix
literally and the animation never runs. Everything respects `prefers-reduced-motion`.

| Moment | Where | Notes |
| --- | --- | --- |
| Film intro (1.6 s title sequence) | `FilmIntro.astro` | home only, once per browser session, skipped by any key, tap or scroll |
| KUBROBE made of particles | `Particles.astro`, `Wordmark.astro` | canvas; scatters from the pointer, bursts on tap; stops drawing when still; plain letters under reduced motion or without JavaScript |
| Playable phone | `PlayPhone.astro`, `data/apps.ts` | home and case studies; real screenshots with tap spots; a scroll tour runs until the visitor touches it |
| The route as a pixel world map | `Journey.astro`, `scripts/world.ts` | a traveller walks as you scroll; on phones the view follows; stops are ordinary text |
| Certificate game card | `GameCard.astro` | flips, then opens the scan; private numbers are painted into the image file itself |
| Achievement hunt | `Achievements.astro`, `data/badges.ts` | 8 pixel badges kept in localStorage; parts report finds with a `kb:find` event |
| Terminal mode | `Terminal.astro` | ` key, jump menu or footer button; dark in both themes |
| Brick-breaking game | `Game.astro` | type `game` in the terminal or tap the KB logo five times |
| Live Tashkent clock | `Hero.astro` | hidden without JavaScript |
| Pinned project scenes | `FeaturedWork.astro` | needs scroll timelines, at least 60rem wide and 620px tall; otherwise the plate scrolls normally |
| Word bands | `Band.astro` | decorative, hidden from screen readers; still where scroll timelines are missing |
| Quick jump menu (Ctrl or Cmd + K) | `JumpMenu.astro` | native `dialog` |
| Custom cursor | `Cursor.astro` | mouse only; the real cursor stays |

## 2. Typography

| Family | Role |
| --- | --- |
| **Geist** (variable 100–900) | wordmark, headings, UI, body |
| **Instrument Serif**, regular and italic | the editorial voice: writing titles, the introduction, one emphasised word per heading |
| **Geist Mono** (variable) | IDs, metadata, labels, numerals in tables |

Fluid between 375 px and 1440 px:

| Step | Size | Weight / tracking | Use |
| --- | --- | --- | --- |
| `display` | fitted to width | Geist 640, −5.5% | KUBROBE wordmark |
| `h1` | 56 → 128 | Geist 600, −4% | page titles |
| `h2` | 40 → 80 | Geist 560, −3.5% | section titles |
| `h3` | 24 → 34 | Geist 500, −2.5% | entry titles |
| `lead` | 22 → 36 | Geist 450 or Serif 400, −2% | introduction, about |
| `lg` | 17 → 20 | Geist 400 | large body |
| `body` | 17 / 1.6 | Geist 400, 65ch max | reading |
| `sm` | 14 | Geist 400 | secondary UI |
| `meta` | 12 / 1.6 | Mono, +2%, tabular | metadata |
| `micro` | 11 | Mono, +8%, uppercase | labels |

Rules: one serif-italic word per heading at most; mono is never used for sentences; line length 45–70ch for prose.

## 3. Spacing

Base unit 4 px. Tailwind's default `--spacing: 0.25rem` scale is the step scale (`1`=4, `2`=8, `3`=12, `4`=16, `6`=24, `8`=32, `12`=48, `16`=64, `24`=96, `32`=128).

Named rhythm tokens:

| Token | Value | Use |
| --- | --- | --- |
| `--kb-space-section` | clamp(72px, 11vw, 176px) | vertical space between sections |
| `--kb-space-block` | clamp(32px, 5vw, 72px) | between blocks inside a section |
| `--kb-margin` | max(16px, 4vw) | page side margin (plus safe-area insets) |
| `--kb-gutter` | clamp(16px, 1.6vw, 24px) | column gap |

## 4. Grid

| Breakpoint | Columns | Notes |
| --- | --- | --- |
| < 768 | 4 | rail collapses to a mono line above each heading |
| 768–959 | 6 | rail still inline; two-column compositions start |
| ≥ 960 (`lg`) | 12 | columns 1–2 are the **metadata rail**; content spans 3–12 or breaks it |

Max content width 1680 px. Asymmetric compositions use deliberate offsets, for example the
introduction in columns 4–11 and certifications split 3–7 / 8–12.
Full-width moments (wordmark, contact) ignore the rail.

## 5. Borders and surfaces

- Hairlines separate things: 1 px `rule`. Sections are separated by space first and a rule second.
- Square corners on buttons, sheets and pills. The phone frames are the exception.
- Raised surfaces (`bg-2`) are used for device stages and pressed states.

## 6. Motion values

| Token | Value |
| --- | --- |
| `--kb-ease-out` | cubic-bezier(.2, .7, 0, 1): entrances, hovers |
| `--kb-ease-mask` | cubic-bezier(.76, 0, .24, 1): masks, page transitions |
| `--kb-dur-micro` | hover, focus |
| `--kb-dur-ui` | row shift |

No animation library. Scroll is never hijacked: pinned scenes use `position: sticky`.

## 7. Breakpoints

| Name | Min width | Tailwind variant |
| --- | --- | --- |
| sm | 480 px (30rem) | `sm:` |
| md | 768 px (48rem) | `md:` |
| lg | 960 px (60rem) | `lg:`: 12-column grid, top nav, rail |
| xl | 1440 px (90rem) | `xl:` |

Small Android (360 px) is the baseline test width.

## 8. Interaction principles

1. **Every interactive thing has three states**: rest, hover/focus (identical), pressed. Focus is always a visible 2 px outline.
2. **Keyboard parity**: anything shown on hover is shown on focus.
3. **Touch first**: targets at least 44 px tall on phones; nothing depends on hover.
4. **Information over decoration**: counts, IDs and dates are real data or absent.
5. **No scroll hijacking** and no smooth-scroll library.
6. **Empty means hidden**: no section, nav item or count renders without real content.
7. **Motion is optional**: the page is complete and readable with motion off and with JavaScript off.
