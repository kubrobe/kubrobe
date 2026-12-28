# KUBROBE design system

Calm and Apple-like: pure black, cream text, one grey-sage accent, a single quiet column, small careful details. Reference for the feel: chanhdai.com (no code taken from it). The code is the source of truth; this file explains it.

| Token | Value | Use |
| --- | --- | --- |
| `--kb-bg` | `#000` | page |
| `--kb-ink` | `#EDE3CF` | headings, body |
| `--kb-ink-2` | `#A89F8E` | secondary text |
| `--kb-mute` | `#6E675B` | second half of a headline, lines; too dim for body text |
| `--kb-sage` | `#9AAA94` | button labels, score bars, focus ring. Never a large fill |
| `--kb-glass`, `--kb-line` | 7% and 10% white | cards and their hairline |

- Dark only. Geist for text, Geist Mono for numbers. Weights 400 and 500, sentence case.
- Corners: 16px cards, 12px rows, 10px buttons. No shadows except a faint sage glow on press or hover.
- `.kb-title` is the signature headline: cream, then grey. Title pages are centred, reading pages are left aligned.
- No labels above headings, catalogue numbers, decorative arrows, badges or dots. A hollow dot in the path means it has not happened yet.
- Motion is springy and short, uses `transform` and `opacity`, and stops for `prefers-reduced-motion`. Keep `animation-timeline` in its own rule with higher specificity, or Lightning CSS folds it into the shorthand and breaks it.

## Terminal

`Terminal.astro` is on every page and opens from the footer or with the ` key. Answers come from the same data as the pages, so new projects appear by themselves. It prints text and links only and never evaluates input. New commands go in both `help` and `commands`.

## Islands

`/work/islands/` shows five six-second recordings (about 300 KB each, loaded one at a time when shown). The full 3D version stays on its own branch and is linked in preview builds only (`src/data/islands.ts`). No home is marked or mentioned.
