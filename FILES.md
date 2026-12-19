# Where everything is

A map of this portfolio's files, for whoever (or whichever AI) works on it
next. Updated 8 Dec 2026.

## Versions of the site

| Version | Where it lives | Status |
|---|---|---|
| **Top-down desk** | `dev-v2` branch; code in `src/tabletop/` | The current site, in progress. Vercel builds a preview of it. Not live yet |
| **Desk site** (Scattered + Organised modes, `/room`) | `main-v2` branch and the `desk-site` tag | Live now. Its code is gone from `dev-v2`; only the case studies were carried over, into `src/tabletop/caseStudy/` |
| **3D bookshelf** | Earlier commits on `dev-v2`, before the Dec 2026 cleanup | Retired when the top-down desk replaced it. Its code is in git history only, and its 3D Work book and cup were rewritten into `src/tabletop/objects/` |
| **2D bookshelf** | `bookshelf-2d` tag; code in `archive/versions/bookshelf-2d/` (Mac only) | Retired 10 Nov, when the 3D build was chosen |
| **`/room` seasonal tree** | `desk-site` tag; code in `archive/versions/room/` (Mac only) | Retired. Its old address now redirects to the site |
| **Next.js portfolio** | `archive/nextjs-portfolio/` and the backup bundle (Mac only) | The first portfolio |

**Branches** keep moving as work is added. **Tags** are fixed bookmarks:
`git switch --detach desk-site` opens the desk site exactly as it was.
Work on `dev-v2`. Merge it into `main-v2` only when the new desk is ready to
ship, since `main-v2` is what the live site deploys from.

**The rule:** this GitHub repo holds only the files the live site is built
from. Everything else (docs, scripts, design exports, archived work, AI and
editor config) stays on the owner's Mac, listed in `.gitignore`. Don't commit
those files back, and don't import anything from them into `src/`, because a
fresh clone won't have them and the deploy would fail.

## The live site

- **URL**: https://pateldvija20.vercel.app. https://pateldvija20.github.io
  redirects there: GitHub Pages serves a one-line redirect page, published by
  a workflow on the old `main` branch, which is in the backup bundle. (The
  `pateldvija20-github-io.vercel.app` link on the repo page is dead. Vercel's
  per-deploy URLs ask for a Vercel login.)
- **Host**: Vercel. Production deploys from the `main-v2` branch (the
  repo's default branch). Other branches get preview deploys.
- **Build**: `npm install`, then `vite build`, which outputs `dist/`.
  `vercel.json` rewrites routes to the right `index.html`.
- **Environment variables** (set in the Vercel project, never committed):
  `RESEND_API_KEY`, `CONTACT_TO_EMAIL` and `CONTACT_FROM_EMAIL`, for the
  contact form.

## On GitHub: the files the deploy needs

### Config and entry

| File | What it does |
|---|---|
| `index.html` | The page shell. Loads `src/main.tsx` |
| `package.json`, `package-lock.json` | Dependencies and scripts (React 19, Vite, Tailwind v4, three.js with react-three-fiber, GSAP, framer-motion) |
| `vite.config.ts` | Vite build. Also adds dev-only plugins: route rewrites for the prototypes, and the inspector's text-edit endpoint |
| `.figma/make/site.json` | Page title and meta tags. `vite.config.ts` imports it |
| `tsconfig.json` | TypeScript settings |
| `vercel.json` | Route rewrites for `/bind-desk/*`, `/billy-and-buddy-game` and the single-page app |
| `api/contact.ts` | A Vercel Edge Function behind the "Let's Talk" form. It sends the message by email through Resend |
| `.gitignore` | Keeps the local-only files below out of git |

### `src/`: the app

| Path | What it is |
|---|---|
| `src/main.tsx` | Entry. Mounts `TabletopApp`, and the dev inspector (dev only) |
| `src/index.css` | Global CSS, Tailwind import and theme tokens. Some of them (the light, dark and Organised palettes) still serve the case studies and the retired desk site's layouts |
| `src/tabletop/` | **The top-down desk, the whole site.** Nothing in it imports from elsewhere in `src/`. Layout below |

`src/tabletop/`:

| Path | What it is |
|---|---|
| `TabletopApp.tsx`, `tabletop.css` | The desk page: address to view, keys, the lean toward the pointer, the HTML views loaded on demand |
| `deskState.ts`, `views.ts`, `deskSpace.ts`, `pointerState.ts`, `lean.ts`, `zoom.ts` | Pure state and maths: which view shows and how URLs move between views, the fixed desk space fitted to the window, the pointer, the lean, the résumé zoom |
| `bookPose.ts`, `sceneHit.ts`, `waitHit.ts`, `flip.ts`, `crease.ts`, `useSectionFlip.ts`, `caseHero.ts` | Where the book and cup lie, hit tests, the page turn, the crease |
| `workIndex.ts`, `playgroundLayout.ts`, `chatScript.ts`, `content.ts` | The Work rows, the Playground layout, the chat's rules, and the Playground pieces and contact links |
| `flat/` | The 2D layer under the 3D one: the two mats and the résumé sheet |
| `opening/` | The first-visit opening (the loader) |
| `scene/` | The three.js canvas over the flat desk: `DeskScene` (canvas, camera, events), `DeskBook` and `OpenBook` (the Work book, closed and open), `DeskCup`, `DeskLight`, shadows, clipping, fades, and `caseHeroArt` (the pages drawn on the open book) |
| `objects/` | The 3D objects themselves. `WorkBook.tsx` (the cloth hardcover and its `workSkin()`), `Cup.tsx` (the takeaway cup, with the name written on its sleeve), `kraft.ts` (`kraftCanvas`, the kraft cardboard texture, for the coaster) |
| `three/` | Small three.js helpers: `materials.ts` (`toy()` satin materials, `slab()`), `frameGuard.tsx` (one bad frame callback cannot blank the canvas), `pageTheme.ts` (marks the page light or dark, as the desk always has) |
| `views/` | The HTML views over the desk: the Work index and project spreads, Playground, About, the case reader, the résumé viewer, the chat, the phone sheet |
| `caseStudy/` | The case studies. `CaseStudy.tsx` (the page layout), `projects.ts` (the project list), `caseStudySections.ts`, one file per case study (`bindDesk.tsx`, `billyAndBuddy.tsx`, `greenera.tsx`, `theFamilyTable.tsx`), their building blocks (`caseStudyKit.tsx`, `caseStudyBits.tsx`, `Annotated.tsx`, `BindDeskPhases.tsx`, `BillyBook.tsx`, `personaArt.ts`, `tokens.ts`) and the media components (`LoopMedia.tsx`, `HeroVideo.tsx`, `FadeImg.tsx`, `Button.tsx`, `WorkTile.tsx`) |

### `public/`: copied as-is into the site

| Path | What it is |
|---|---|
| `public/assets/desk/` | The desk's flat art (the cutting mat) |
| `public/assets/resume/` | The résumé's page images and `pages.json`, rendered from the PDF |
| `public/assets/projects/<project>/` | Case-study images and clips for bind-desk, billy-and-buddy, greenera and the-family-table, plus the card images |
| `public/assets/aboutme/Images/` | The About book's photos |
| `public/assets/hero/` | The hero drawing that `index.css` uses as a mask |
| `public/bind-desk/` | The Bind Desk prototype, **built output**. Its source is in another project (see below) |
| `public/billy-and-buddy-game/` | The Billy & Buddy game. Plain HTML, JS and CSS, edited here |
| `public/greenera/` | The Greenera prototype. Plain HTML, JS and CSS, edited here |
| `public/Dvija_Patel_Resume.pdf` | The résumé download |
| `public/favicon-light.svg`, `favicon-dark.svg` | Favicons |

## Only on the owner's Mac

All of these are in the project folder and listed in `.gitignore`.

| Path | What it is |
|---|---|
| `archive/` | Work not on the site. **Read `archive/info.md` first.** |
| `archive/full-repo-backup-2026-11-01.bundle` | The whole git repo before the cleanup: every old branch (`main`, `dev-v2`, `bind-desk-case-study`, `archive/nextjs-portfolio`, `main-v2`) with full history. Restore with `git clone <bundle> <folder>` |
| `archive/versions/bookshelf-2d/` | The retired 2D bookshelf (`flat/`) and its styles (`flat-styles.css`), taken out of `src/shelf/` on 13 Nov |
| `archive/versions/room/` | The retired `/room` seasonal tree page (`src-room/`, with its test bench) and its loader frames (`public-assets/room/`), taken out on 13 Nov |
| `archive/room-window-view/` | The next `/room` (three.js window view, pull-back into the room, Work book, case study), with steps to bring it back |
| `archive/nextjs-portfolio/` | The first portfolio, in Next.js with Sanity |
| `archive/projects/`, `archive/scripts/` | Case-study media and scripts taken out of the site |
| `docs/` | Design and engineering notes: overview, state model, interactions, animations, components, recruiter-mode handoff, UI vocabulary, Billy & Buddy plan |
| `scripts/` | Puppeteer scripts that recorded and screenshotted the prototypes for case-study media (`greenera-*`, `billy-*`, `room-start-frame.mjs`) |
| `exports/case-studies/` | PDF exports of the four case studies |
| `new_assets/` | Source SVGs from Figma (desk mats, keyboard, footer, polaroid, stamps, home page) before they were optimised into `public/assets/` |
| `assets-src/` | Full-resolution photo originals. Web-sized copies are in `public/assets/` |
| `.bind-desk-compare/` | Before and after screenshots of the Bind Desk case study at 1440 and 390 px |
| `src/dev/Inspector.tsx` | The dev-only UI inspector. Dev builds load it if it's present. Never ship it |
| `tests/` | The desk's tests (`npm test`) |
| `_to-delete/` | The retired bookshelf and first desk site (`src/shelf/`, `src/desk/`, `src/lookdev/`) and the public files nothing uses now, moved out in the Dec 2026 cleanup, with their old paths kept. Safe to delete by hand |
| `AGENTS.md`, `CLAUDE.md` | Instructions for AI agents |
| `.claude/`, `.agents/`, `skills-lock.json` | Claude Code settings, launch config and skills (including `hairline-room` for the room's style) |
| `.opencode/` | OpenCode editor config |
| `.env.example` | The contact form's environment variables, documented |

## Other projects that feed this one

These are on the Mac, in the same Projects folder as this one:

- `bind-desk-prototype/`: the source of the Bind Desk prototype (Vite,
  `base: '/bind-desk/'`). Build it, then copy its `dist/` into
  `public/bind-desk/`.
- `Portfolio/`: the working folder of the first, Next.js portfolio. Its files
  are also archived in `archive/nextjs-portfolio/`.
- `portfolio-studio/`: the Sanity studio from the Next.js portfolio.

## When adding something

- **The site uses it** (imported by `src/`, served from `public/`, or read by
  the build): commit it, and add a row above.
- **It doesn't**: keep it local, add its path to `.gitignore`, and add a row
  under "Only on the owner's Mac".
- Tailwind skips everything in `.gitignore` when it scans for class names, so
  local files don't leak into the site's CSS.
