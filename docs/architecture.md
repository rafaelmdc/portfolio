# Architecture

## Overview

This is a Django 5.2 + Wagtail 8.1 portfolio site served via Gunicorn behind Nginx. It has two distinct content systems that exist in parallel:

- **`main` app** — traditional Django views and admin; manages CV data (education, experience, skills) and static site copy/assets
- **`cms` app** — Wagtail CMS; manages blog posts and portfolio projects with a flexible block-based editor

The two systems share the same database and templates but operate independently. The home page, about, resume, and contact routes come from `main`. Blog and portfolio project pages come from Wagtail's page tree.

---

## Directory Layout

```
portfolio/          # Django project package (settings, root urls, wsgi)
main/               # CV data app — views, models, admin, signals, template tags
cms/                # Wagtail CMS app — page models, blocks, signals
nginx/              # Nginx reverse proxy config
staticfiles/        # collectstatic output (generated, not committed)
media/              # user uploads at runtime (not committed)
```

---

## Apps

### `main`

Handles everything that isn't CMS content.

**Models:**
| Model | Purpose |
|---|---|
| `Education` | Education entries; ordered by `order` field then year |
| `Experience` | Work history; has related `ExperienceBullet` rows |
| `ExperienceBullet` | Bullet points under an Experience entry |
| `Skill` | Skills with name, optional Bootstrap icon, active flag |
| `SiteCopy` | Key-value store for editable text snippets (about blurb, etc.) |
| `SiteAsset` | Key-value store for images (profile photos); enforces one active per key |
| `Timestamped` | Abstract base adding `created_at` / `updated_at` |

**Views:** `index`, `about`, `resume`, `contact` — each renders a single template with queryset context.

**Signals (`main/signals.py`):** Clean up old image files on `SiteAsset` update or delete.

**Template tags (`main/templatetags/`):**
- `|markdownify` — render Markdown to sanitized HTML (Bleach allowlist)
- `|bootstrapify` — post-process CKEditor HTML: adds Bootstrap table/image classes, wraps iframes in aspect-ratio containers

### `cms`

Wagtail page tree for dynamic content.

**Page hierarchy:**
```
HomePage (max 1)
├── BlogIndexPage         — paginated blog listing; routable tag filter at /tag/<slug>/
│   └── BlogPage          — individual post; date, read time, hero image, tags, StreamField body
└── PortfolioIndexPage    — project listing; routable tag filter
    └── PortfolioProjectPage — individual project; cover image, external/GitHub URLs, StreamField body
```

**StreamField blocks (defined in `cms/models.py`):**

| Block | Description |
|---|---|
| `HeadingBlock` | A heading; its level follows from where it sits (h2 in the body, h3 in a section) |
| `AlignedParagraphBlock` | Rich text (bold, italic, links, lists, code); internal links are expanded for the API |
| `PrettyImageBlock` | Image with caption, size (column / small), optional page or URL link, alt text or decorative flag |
| `QuoteBlock` | A pull quote with an optional attribution |
| `PrettyEmbedBlock` | YouTube/Vimeo embed with an optional caption |
| `CalloutBlock` | Info/tip/warn/note callout box |
| `CodeBlock` | Code snippet with language, default or terminal style |
| `ButtonBlock` | Button to one of your pages or a URL, with a variant |
| `DividerBlock` | `<hr>` |
| `GalleryBlock` | Image grid |
| `PdfDownloadsBlock` | 1–4 downloadable PDFs with labels |
| `SectionBlock` | A titled part of the write-up, optionally collapsed; holds the blocks above |

Blocks carry content, not layout: corners, spacing and alignment are the
site's. `cms/block_upgrade.py` converts data written for the older blocks
(spacers, image widths, paragraph alignment…); the content importer runs it,
so old bundles still import.

**Signals (`cms/signals.py`):** Validate document uploads on Wagtail `Document` save — whitelist extensions (pdf, docx, txt, xlsx, pptx), max 10 MB.

---

## URL Routing

```
/                   → main.urls (home page)
/about/             → main.urls
/resume/            → main.urls
/contact/           → main.urls
/admin/             → Django admin
/cms/               → Wagtail admin
/documents/         → Wagtail document serving
/media/<path>       → media file serving
/*                  → Wagtail catch-all (serves CMS pages by slug)
```

The Wagtail catch-all is last in `portfolio/urls.py`, so `/about/` etc. are always handled by Django views.

---

## Frontend

The public site is a Next.js 16 app (App Router, React 19, server rendering) in
`frontend/`. Django is headless for it: the app reads the content API
(`/api/v2/site/` for the site bundle, `/api/v2/pages/` for blog posts and
projects) over `INTERNAL_API_URL`, and proxies `/api/`, `/media/`,
`/documents/` and `/resume/` to the backend. No runtime dependencies beyond
`next`, `react` and `react-dom`.

### Design: the "full terminal" site

Every page is a terminal: prompts, `[ ok ]` lines, panes with window chrome
(`components/term/Win.tsx`), a tmux-style top bar and a vim status line. The
tokens (dark is the designed default, a light set sits behind the theme toggle)
and every rule live in `app/globals.css`; the nucleotide colours (`--nA`,
`--nC`, `--nG`, `--nT`) are the IGV palette. Fonts: JetBrains Mono for headings
and anything mono, Geist for body text, both self-hosted through `next/font/local`
(`frontend/app/fonts/`, OFL licences beside the files), so the build needs no network. Below 640px wide (a container query on
`.site`) the phone layout is its own design, not a squeezed desktop.

| Route | View | Notes |
| --- | --- | --- |
| `/` | `components/views/HomeView.tsx` | hero, flagship plate, featured work, history (genome browser), git-log of posts, proof strip, contact |
| `/portfolio` | `WorkView.tsx` | category chips (`?category=`), grid/bibliography toggle |
| `/portfolio/<slug>` | `ProjectView.tsx` | case study; collapsible technical sections (a `#hash` opens them) |
| `/blog` | `WritingView.tsx` | git-log rows, kind filter (`?kind=`), minimap |
| `/blog/<slug>` | `BlogPostView.tsx` | sidenotes on desktop, footnotes on phones |
| `/about` | `AboutView.tsx` | neofetch, timeline, skills, papers |
| `/uses` | `UsesView.tsx` | a dotfile; project chips dim unrelated packages (`?project=`) |
| 404 | `app/not-found.tsx` | terminal error, chrome included |

### Chrome

`app/layout.tsx` renders the chrome around every page: `TmuxBar` (top bar,
desktop tabs `0 home` … `4 uses`, scroll progress) and `VimFooter` inside
`.site`; `Rails` (decorative nucleotide rails, desktop ≥1100px), `BootScreen`,
`IntroGate`, `PhoneBar` (the phone bottom bar), `Dock` and `CommandPalette`
outside it. `.site` is an inline-size container, and containment would trap
`position: fixed`, so anything fixed lives outside.

### Intro gate

The boot screen and the typing of titles play once per browser session.
`lib/intro.ts` holds an inline pre-paint script that sets `html[data-intro]`
and a session cookie `rc_intro=1` on the first full page load; every intro
animation in the CSS is scoped to `html[data-intro]`, so without it all text is
plain and visible. A click or key press skips it (`BootScreen`), the first
client route change clears it (`IntroGate`), `?intro` forces a replay, and
`prefers-reduced-motion: reduce` never plays it. Typing is a CSS reveal over
per-character spans of text that is already in the server HTML
(`components/term/Typed.tsx`), so crawlers and no-JS readers get all of it.

### Transitions

Route changes use React's `<ViewTransition>`: the page content (`default="page"`
in the layout) cross-fades and rises; the nav, the phone bar and the footer
status line are outside that group and stay still; only the active tab marker
(`tab-active`) slides. A project card's cover morphs into the case-study hero
(`cover-<slug>`). Reduced motion turns all of it off.

### Site text (CMS)

Nothing user-visible is hard-coded. Every word that is not page content —
labels, prompts, aria labels, empty states, metadata — is a field of the
Wagtail `SiteText` setting (`main/site_text.py`, one table of name, default,
multiline). The API serialises it as `bundle.text`; server components get it
as a `text` prop, client components that cannot read `useText()`
(`components/TextContext.tsx`). `lib/text-defaults.ts` mirrors the defaults for
when the API is down, and a unit test keeps its keys equal to the fixtures'.
Only terminal punctuation that is styling (`$`, `##`, `[ ]`, `~/`) stays in
components.

### Tests

- **Unit** (`tests/unit/`, Vitest): pure logic in `lib/` — intro script,
  footnotes, genome packing, OG fonts, text defaults.
- **End to end** (`tests/e2e/`, Playwright, against a production build):
  `playwright.config.ts` starts a mock content API (`tests/e2e/mock-api.mjs`)
  that serves one of three fixture sets from `tests/e2e/fixtures/` —
  `default` (the board's content), `empty` (no projects, posts or uses) and
  `edge` (60-character titles, a 30-character tag, a 40-character tool name,
  missing images) — and a `next start` against it.
  - `desktop` (1440×900) and `phone` (390×844) projects run every `*.spec.ts`
    in parallel against the main pair (ports 3100/3101), which always serves
    `default`.
  - The mock's fixture set is global, so specs that switch sets are named
    `*.data.spec.ts` and run on a second app + mock pair (3102/3103), each file
    as its own serial project chained by `dependencies` (`data-sets`,
    `data-sets-writing`, `data-sets-about`, `data-sets-uses`,
    `data-sets-overflow`). A new data spec gets a new project at the end of
    that chain.
  - Readiness: the root layout sets `html[data-hydrated]` once React has
    hydrated, and the shared `test` from `tests/e2e/fixture.ts` waits for it
    after every `goto`/`reload`, so no test clicks a link or toggle before its
    handler exists. Tests wait on state (`expect.poll`, `toPass`, `data-*`
    flags), never on fixed sleeps.
  - `visual.spec.ts` (tag `@visual`, skipped by `npm run test:e2e`, run with
    `npm run test:visual`) writes full-page screenshots of every route, both
    themes, to `test-results/visual/` for review against the board.

---

## Infrastructure

```
Nginx  →  Gunicorn (Django)  →  PostgreSQL
            ↓
         WhiteNoise (static files)
```

`docker-compose.yml` runs three services: `web` (Django), `db` (PostgreSQL), `nginx`. At container startup, `manage.py migrate` and `collectstatic` run before Gunicorn starts.

Static files are served by WhiteNoise middleware in production (no Nginx route needed for `/static/`). Media files are served by Nginx directly and require a persistent volume or external object store.

### Deploy order

Backend first, then frontend. The frontend requests new Wagtail API fields that an
old backend rejects with 400, so the backend image (which runs migrations on start)
must be live before the new frontend image. Run the backend with the Recreate
strategy or a single replica so no old pod serves during migration. Migrations are
expand-only: `SiteContent.contact_headline` and `contact_note` are deprecated but
kept so old pods and rollbacks keep working; a follow-up release drops them.
