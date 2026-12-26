# KUBROBE

Personal site of Kubrobe. The home page is five floating islands on black (Bekobod, the campus, Tashkent, Suwon, Seoul); tapping one opens it into a live 3D map. The other pages open on stills from those maps.

Astro 7 (static output) · Tailwind CSS 4 · strict TypeScript · no UI framework · three.js on the home page only.

## Setup

Requires Node 22.23.4 or newer (`.nvmrc` is set to 22).

```bash
npm ci
npm run dev        # http://localhost:4321
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run dev:placeholders` | Dev server with the marked placeholder fixtures visible (design review only) |
| `npm run build` | Type check (`astro check`), then production build to `dist/` |
| `npm run build:placeholders` | Layout-preview build; always `noindex`, `Disallow: /` |
| `npm run budget` | Gzipped JS per page; fails if the homepage passes 50 KB |
| `npm run preview` | Serve `dist/` |

## Architecture

- `src/data/site.ts`: home title, home description and social-card alt text.
- `src/data/profile.ts`: personal facts. Anything empty is hidden. Only verified facts live in `real`.
- `src/content/{work,writing,certifications}`: markdown entries with a typed schema (`src/content.config.ts`). `draft: true` never publishes; `placeholder: true` shows only in the placeholder build. See `src/content/README.md`.
- `src/data/apps.ts`: the screens and tap spots of the playable phone.
- `src/pages`: home, about, work (list and case study), writing, certifications, 404, `robots.txt`.
- `src/components`: shared pieces. `Isles.astro` is the home page; `Gallery`, `DeviceStage` and `Lightbox` present project screens.
- `src/styles/global.css`: tokens (dark and light palettes), type, prose. `src/styles/motion.css`: all motion of the inner pages (CSS only).
- `src/world`, `src/data/islands.ts`, `src/scripts/isles.ts`, `src/scripts/walk.ts`: the 3D world, the islands with the places on them, and the script that joins them. Map files are in `public/world`, made by `scripts/world`; the island films in `public/isles` are drawn from the same models by `scripts/world/render/isle.mjs`.
- `src/lib`: entry helpers, nav, text helpers.
- Scripts in pages: theme toggle (inline, applied before first paint), copy-email, lightbox stepping, contents scroll-spy. The home page starts with a few KB of JS and plays the island films only while they are in view; the 3D code and map files load when an island is opened.

Brand assets (`favicon.svg`, `favicon-32.png`, `apple-touch-icon.png`, `og.png`) are generated from the Geist wordmark by `scripts/brand/` (see its README).

Design rules live in `docs/DESIGN-SYSTEM.md`; decisions in `docs/DECISIONS.md`; progress in `docs/TASKS.md`.

## Content rules

Nothing is invented: no personal facts, statistics, projects, screenshots or certifications beyond what the owner confirmed or the repositories show. Empty sections are hidden, not stubbed.

## Deployment

See `docs/PRODUCTION-DEPLOYMENT.md` (Vercel settings, environment variables, domain steps, post-deploy checks) and `docs/FINAL-CHECKLIST.md`.

Short version: import the repository into Vercel (framework Astro; `vercel.json` sets install, build and output). The canonical origin `https://www.kubrobe.uz` is built in, so `SITE_URL` is not needed in production; set it only to build for a different origin. The apex `kubrobe.uz` 308-redirects to `www` through Vercel domain settings. Leave `KB_SHOW_PLACEHOLDERS` unset.

## Environment variables

| Name | Where | Purpose |
| --- | --- | --- |
| `SITE_URL` | build, optional | Overrides the canonical origin (default `https://www.kubrobe.uz`) |
| `KB_SHOW_PLACEHOLDERS` | build | `true` only for the design-review build |
| `VERCEL_GIT_COMMIT_SHA` | set by Vercel | Build id shown in the footer. Preview builds still canonicalise to `https://www.kubrobe.uz` |

No secrets are used anywhere in this project.
