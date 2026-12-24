# KUBROBE design system

Cream type on black, one grey-sage accent, frosted glass and film grain. The source of truth is
`src/styles/global.css` (tokens, surfaces) and `src/styles/motion.css` (motion). This file explains them.

## 1. Colour and surface tokens

| Token | Dark (default) | Light | Use |
| --- | --- | --- | --- |
| `bg` | `#000000` | `#F7F4EE` | page |
| `bg-2` | `#11100E` | `#ECE8DF` | raised areas |
| `ink` | `#EDE3CF` | `#141414` | headings, body |
| `ink-2` | `#A89F8E` | `#4C4943` | secondary text, metadata |
| `ink-3` | `#8A8173` | `#66625A` | IDs, quiet labels |
| `jade` (grey sage) | `#9AAA94` | `#54634E` | the one accent: labels, hover borders, focus rings; never large fills |

- **Glass:** `.kb-glass` (with `.kb-panel` for padding) is the card surface; `--kb-glass-*` tokens set fill, hairline and highlight.
- **Grain:** a fixed `body::after` layer (`--kb-grain`), hidden in print.
- **Glow:** `.kb-glow` puts one soft sage light behind a header.

## Motion

Scroll-driven CSS animations behind `@supports`, with an IntersectionObserver fallback for `[data-reveal]`.
Keep `animation-timeline` in its own higher-specificity rule, or Lightning CSS folds it into the shorthand
and breaks it. Everything respects `prefers-reduced-motion`.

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

- Hairlines only: 1 px `rule`. Sections are separated by space first and a rule second.
- No radius anywhere (0). No shadows. No blur.
- Raised surfaces (`bg-2`) are used for previews and pressed states only.
- Dashed borders are reserved for placeholder markers.

## 6. Motion

**Principle: things are filed, not flown in.** Motion moves along the grid, resolves from coarse to fine,
or follows the pointer. Nothing loops. Nothing hijacks scroll.

| Token | Value |
| --- | --- |
| `--kb-ease-out` | cubic-bezier(.2, .7, 0, 1): entrances, hovers |
| `--kb-ease-mask` | cubic-bezier(.76, 0, .24, 1): masks, page transitions |
| `--kb-dur-instant` | 120 ms: press, toggle |
| `--kb-dur-micro` | 240 ms: hover, focus |
| `--kb-dur-ui` | 420 ms: row shift, preview |
| `--kb-dur-reveal` | 900 ms: wordmark, headings |
| stagger | 50 ms, at most 8 items |

| Moment | Technique | JS | Reduced motion |
| --- | --- | --- | --- |
| Wordmark intro: letters rise through a mask, from the O outward | CSS keyframes | 0 | static |
| Wordmark weight follows the pointer (desktop, fine pointer only) | rAF + variable font axis | ~0.6 KB | off |
| Section headings and rows reveal as they enter | CSS scroll-driven animations (`animation-timeline: view()`) with `@supports` fallback to static | 0 | static |
| Project hover preview: 1-bit pattern seeded by the entry ID, revealed by a clip-path mask | canvas, desktop only | ~1 KB | shown without the mask animation |
| Page transitions | cross-document View Transitions (`@view-transition`) | 0 | off |
| Interactive navigation: underline draws from the left; active item inverted on phones | CSS | 0 | instant |

**Why no GSAP yet.** GSAP plus ScrollTrigger is about 45 KB gzipped, which is almost the whole
50 KB homepage budget. It would mostly be doing things that modern CSS now does without JavaScript
(scroll-linked reveals, staggered keyframes, view transitions). It earns its place only for
choreography CSS cannot express, such as a shared-element transition from a project row into a case
study with interruptible timelines. If that is wanted in Milestone 4, GSAP will be loaded dynamically,
only on the pages that use it.

**No custom cursor.** It would replace a native affordance without adding meaning.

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
5. **No scroll hijacking**, no smooth-scroll library, no custom cursor.
6. **Empty means hidden**: no section, nav item or count renders without real content.
7. **Motion is optional**: the page is complete and readable with motion off and with JavaScript off.
