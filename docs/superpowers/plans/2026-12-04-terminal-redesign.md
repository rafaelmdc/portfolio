# Terminal redesign: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Marginalia public site in `frontend/` with the full-terminal design from the board, on desktop and phone, with the boot intro shown once per browser session and a calm fade between pages.

**Architecture:** Wagtail keeps serving content through `/api/v2/` (pages) and `/api/v2/site/` (the site bundle). A few CMS fields are added for what the new design shows (project kind, status, flagship flag; post kind and footnotes; which projects use a tool). Next 16 owns all motion: a pre-paint script decides whether this load gets the intro, CSS reads the result from `<html>` attributes, and route changes use the View Transitions API that `next.config.ts` already enables.

**Tech Stack:** Next 16.2 (App Router), React 19.2, Tailwind v4, TypeScript; Wagtail 7.4 / Django 5.2; new dev deps Vitest and Playwright.

**Spec:** the design board in `design/board/` on branch `docs/design-board`:
`design/board/README.md` (decisions), `design/board/project/*2.dc.html` (the "after" pages, desktop + `*Phone2` phone frames), `design/board/project/v2.css` (every token and rule, including the v3 phone layer). Render it locally with `design/board/tools/` (README, "Local rendering"). Board: https://claude.ai/artifact/DqUrLfa8ZdxjwSbuvnnVVp

## Decisions made in this plan (not on the board)

- **Intro once per browser session.** The boot screen and every typing animation play only on the first full page load of a browser session. Stored as a session cookie `rc_intro=1` (no `Max-Age`, `path=/`, `SameSite=Lax`), so it is shared across tabs and resets when the browser closes. Never plays under `prefers-reduced-motion: reduce`. `?intro` in the URL forces it (for demos).
- **Page changes get a second, plain transition.** The board's "clear, then type" route transition is dropped. Route changes cross-fade: old page fades out 120ms, new page fades in and rises 8px over 220ms `cubic-bezier(.2,.7,.2,1)`. The nav, the phone bottom bar and the footer status line are named view-transition elements, so they stay still while content changes; only the green active tab slides (board transition 2). Project card image → case-study hero morph (board transition 3) is kept.
- **Image loading:** ASCII placeholder only (board "Loading" option 2), built from the `*_lqip` rendition the API already returns.
- **Routes:** keep existing URLs. New: `/portfolio` (Work index) and `/about`. Nav: `0 home /`, `1 work /portfolio`, `2 write /blog`, `3 about /about`, `4 uses /uses`. The home page loses its About, Timeline, Skills, Research, Gallery and Carousel sections (they move to `/about` or are dropped as the board shows).
- **Themes:** dark is the designed default; the light token set from `v2.css` (the block starting `--bg:#FAFAFC`) is kept behind the existing theme toggle.
- **Fonts:** JetBrains Mono for everything mono and headings, the sans from `v2.css` (`--display`) for body text where the board uses it. Fraunces and Inter are removed.
- **Work happens on branch `feat/terminal-site`** off `main`, one PR at the end (or one per phase if the PR grows past review size: Tasks 1–4, 5–9, 10–13).

## Global Constraints

- Nucleotide colours (IGV): dark `--nA:#5FD39A --nC:#7AA2FF --nG:#F2B35B --nT:#FF7A6E`; light `--nA:#23874F --nC:#2F5FB8 --nG:#B86A0A --nT:#C73A2E`. Accent violet dark `--primary:#A78BFA`, light `#5B3FB8`. Copy all other tokens from `v2.css` lines 84–97 verbatim.
- Phone layout is its own design: every rule in the `v3` block of `v2.css` (`@container (max-width:640px)`) applies at ≤640px. No page may scroll horizontally at 390px wide.
- `prefers-reduced-motion: reduce` disables the intro, typing, rain, scroll reveals and view transitions; all content is visible immediately.
- No new runtime dependencies in `frontend/package.json`. Dev deps allowed: `vitest`, `@playwright/test`.
- Server-rendered HTML must contain all text (typing is a CSS reveal over text that is already in the DOM), so search engines and no-JS readers get the content.
- Every new CMS field is optional (`blank=True` or a default) so existing pages keep publishing; migrations ship in the same commit as the model change.

## Review Focus

1. **Boot flash on repeat visits.** A visitor who already saw the intro reloads: no boot frame may paint, even for one frame. → Task 3, `intro.spec.ts › no boot frame after reload` (screenshot at first paint).
2. **Back/forward and deep links.** Landing directly on `/blog/some-post` as the first page of a session shows the intro once over that page; pressing Back after client navigation never replays it. → Task 3, `intro.spec.ts › deep link first visit` and `› back button`.
3. **Missing CMS data.** A project with no cover image, no `kind`, no tags; a post with no footnotes; an empty Uses category; a career entry with `end_year: null` ("present"). Each renders without a gap or crash. → Tasks 2, 6, 8, 10 (named tests below).
4. **Long titles and labels on phones.** A 60-character project title, a long tag, a long tool name must wrap, not overflow. → Task 13, `overflow.spec.ts` runs every route at 390px with the longest seeded fixtures.
5. **Transitions under reduced motion and in browsers without View Transitions** (Firefox ESR): navigation still works instantly with no blank frame. → Task 4, `transition.spec.ts › reduced motion` and `› no VT support`.

---

## File map

```
frontend/
  app/globals.css                 rewritten: tokens, base type, phone layer, VT keyframes
  app/layout.tsx                  fonts, pre-paint script (theme + intro), chrome
  app/page.tsx                    home, new sections
  app/portfolio/page.tsx          NEW work index
  app/about/page.tsx              NEW about
  app/blog/page.tsx, app/blog/[slug]/page.tsx, app/portfolio/[slug]/page.tsx, app/uses/page.tsx   restyled
  lib/intro.ts                    NEW intro gate (pure + pre-paint script string)
  lib/genome.ts                   NEW career → track layout (pure)
  lib/ascii.ts                    NEW pixels → ASCII (pure)
  lib/footnotes.ts                NEW "[^n]" parsing (pure)
  lib/hash.ts                     NEW short commit-style id for posts (pure)
  components/chrome/TmuxBar.tsx   NEW top bar + phone bottom bar (replaces Nav.tsx, ScrollProgress.tsx)
  components/chrome/VimFooter.tsx NEW footer
  components/chrome/Dock.tsx      NEW floating dock
  components/chrome/BootScreen.tsx NEW
  components/chrome/IntroGate.tsx NEW clears the intro on first client navigation
  components/term/                NEW primitives: Win, Prompt, Typed, Hl, Badge, HoverCard, AsciiImage, Minimap, PageBar
  components/home/                NEW Hero, NucleotideRain, GenomeBrowser, Flagship, Featured, GitLog, Proof, Contact
  components/views/*              rewritten for Work, Case, Writing, Post, About, Uses
  tests/unit/*.test.ts            NEW Vitest
  tests/e2e/*.spec.ts             NEW Playwright
  vitest.config.ts, playwright.config.ts  NEW
cms/models.py, main/models.py, main/api.py, cms/migrations/, main/migrations/, cms/tests.py, main/tests.py
```

Removed at the end (Task 13): `components/sections/*`, `components/HeroBackground.tsx`, `components/Nav.tsx`, `components/ScrollProgress.tsx`, `components/Reveal.tsx`, `components/Eyebrow.tsx`, `components/InnerHeader.tsx`, and any CSS only they used.

---

### Task 1: Test harness, tokens, fonts

**Files:**
- Create: `frontend/vitest.config.ts`, `frontend/playwright.config.ts`, `frontend/tests/e2e/smoke.spec.ts`
- Modify: `frontend/package.json` (scripts `test`, `test:e2e`; dev deps), `frontend/app/globals.css`, `frontend/app/layout.tsx`

**Interfaces:**
- Produces: CSS custom properties from `v2.css` (`--bg --surface --ink --soft --muted --border --primary --primary-ink --on-primary --hl --sel --nA --nC --nG --nT --panel --panel-ink --mono --display`) under `:root[data-theme="dark"]` and `:root[data-theme="light"]`; Tailwind `@theme inline` aliases `color-nA` … and `font-mono`/`font-display`. `.site` root element is an inline-size container (every `@container` rule depends on it).

- [ ] **Step 1:** Add dev deps and scripts: `"test": "vitest run"`, `"test:e2e": "playwright test"`. Playwright config: `webServer` runs `pnpm build && pnpm start` on port 3100 with `INTERNAL_API_URL` from env; projects `desktop` (1440×900) and `phone` (390×844, `isMobile: true, hasTouch: true`).
- [ ] **Step 2: Write the failing test** `smoke.spec.ts`:
  ```ts
  test('dark tokens and mono font apply', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bg).toBe('rgb(13, 14, 20)');            // #0D0E14
    const h1Font = await page.locator('h1').first().evaluate(e => getComputedStyle(e).fontFamily);
    expect(h1Font).toMatch(/JetBrains/);
  });
  ```
- [ ] **Step 3:** Run `pnpm test:e2e smoke` — expected FAIL (body is Marginalia `#121218`).
- [ ] **Step 4:** Replace the tokens in `globals.css` with the `v2.css` sets; load `JetBrains_Mono` (400/500/600/700) and the `--display` sans via `next/font/google`; drop Fraunces and Inter; wrap page content in `<div class="site">` with `container-type: inline-size`.
- [ ] **Step 5:** Run `pnpm test:e2e smoke` — PASS. Run `pnpm build` — no type errors.
- [ ] **Step 6: Commit** `feat(web): terminal tokens, fonts and test harness`

### Task 2: CMS fields the design needs

**Files:**
- Modify: `cms/models.py` (`PortfolioProjectPage`, `BlogPage`), `main/models.py` (`UsesItemBlock`), `main/api.py` (`_uses`), `frontend/lib/types.ts`
- Create: migrations in `cms/migrations/`, `main/migrations/`
- Test: `cms/tests.py`, `main/tests.py`

**Interfaces:**
- Produces (page API JSON):
  - `PortfolioProjectPage`: `kind: string` (CharField, max 40, blank — e.g. "Tool", "Pipeline + atlas"), `status: string` (CharField, max 20, blank — e.g. "alpha"), `flagship: boolean` (default False; at most one is shown, newest wins).
  - `BlogPage`: `kind: "essay" | "til" | "field-note"` (CharField choices, default `"essay"`), `notes: string[]` (StreamField of `CharBlock`s named `note`, blank; API returns plain strings in order).
  - Site bundle `uses.categories[].items[]`: adds `projects: {title: string, slug: string}[]` (from `ListBlock(PageChooserBlock(page_type="cms.PortfolioProjectPage"), required=False)`) and `this_site: boolean` (`BooleanBlock(required=False)`).
- `frontend/lib/types.ts` gains the same fields as optional (`kind?: string` etc.), and every consumer defaults them (`kind ?? ""`, `notes ?? []`, `projects ?? []`), so the frontend works against a backend that has not migrated yet: `Project.kind`, `Project.status`, `Project.flagship`, `BlogPost.kind`, `BlogPost.notes`, `UsesItem.projects`, `UsesItem.this_site`.

- [ ] **Step 1: Write the failing tests** (`cms/tests.py`, Wagtail `WagtailPageTestCase`):
  - `test_project_api_exposes_kind_status_flagship` — create a project with `kind="Tool", status="alpha", flagship=True`; GET `/api/v2/pages/<id>/`; assert the three values.
  - `test_project_without_new_fields_still_serializes` — project with none set; assert `kind == ""`, `status == ""`, `flagship is False`.
  - `test_blog_notes_are_plain_strings_in_order` — notes `["one", "two"]`; assert API `notes == ["one", "two"]`; and a post with none returns `[]`.
  - `main/tests.py › test_uses_item_lists_projects` — a Uses item choosing one project returns `projects == [{"title": ..., "slug": ...}]`; an item choosing a since-deleted/unpublished project omits it; an empty category returns `items == []`.
- [ ] **Step 2:** Run `make` equivalent `docker compose -f docker-compose.dev.yml exec web python manage.py test cms main` — expected FAIL (fields missing).
- [ ] **Step 3:** Add the fields, `FieldPanel`s (group the three project fields in a "Card" panel), `APIField`s, and the `_uses` serialization (published, live pages only). `makemigrations cms main`.
- [ ] **Step 4:** Run the tests — PASS.
- [ ] **Step 5:** Update `frontend/lib/types.ts`; `pnpm build` passes.
- [ ] **Step 6: Commit** `feat(cms): project kind/status/flagship, post kind and notes, uses projects`

### Task 3: Intro once per session (boot + typing)

**Files:**
- Create: `frontend/lib/intro.ts`, `frontend/components/chrome/BootScreen.tsx`, `frontend/components/chrome/IntroGate.tsx`, `frontend/components/term/Typed.tsx`
- Modify: `frontend/app/layout.tsx` (pre-paint script), `frontend/app/globals.css`
- Test: `frontend/tests/unit/intro.test.ts`, `frontend/tests/e2e/intro.spec.ts`

**Interfaces:**
- Produces:
  - `INTRO_COOKIE = "rc_intro"`
  - `shouldPlayIntro(opts: { cookie: string; search: string; reducedMotion: boolean }): boolean` — false if `reducedMotion`; true if `search` has an `intro` param; otherwise true iff `cookie` lacks `rc_intro=1`.
  - `introScript: string` — inline pre-paint script: runs `shouldPlayIntro` logic (duplicated as plain ES5, kept in sync by a unit test that `eval`s it), and when true sets `document.documentElement.dataset.intro = "1"` and writes the session cookie `rc_intro=1; path=/; SameSite=Lax`.
  - CSS contract: `.boot` is `display:none` unless `html[data-intro]`; `.typed` text is fully visible unless `html[data-intro]`, where the board's per-character reveal (`--n` delay, `hlsweep` for highlights) runs.
  - `<Typed as="h1" text={string} highlight?={string} delay?={number} />` — renders the full text in SSR HTML; adds per-character spans only for the reveal; highlight words get `.hl`.
  - `<IntroGate />` — client component; on the first `usePathname()` change after mount, removes `data-intro` from `<html>` so later pages never type.
- Boot screen content and timing: copy from `Main2.dc.html` `.boot` block and the `.enter` delays in `v2.css`; total ≤ 3.3s, click/keypress skips it.

- [ ] **Step 1: Write the failing unit tests** (`intro.test.ts`):
  ```ts
  expect(shouldPlayIntro({ cookie: '', search: '', reducedMotion: false })).toBe(true);
  expect(shouldPlayIntro({ cookie: 'a=1; rc_intro=1', search: '', reducedMotion: false })).toBe(false);
  expect(shouldPlayIntro({ cookie: 'rc_intro=1', search: '?intro', reducedMotion: false })).toBe(true);
  expect(shouldPlayIntro({ cookie: '', search: '', reducedMotion: true })).toBe(false);
  expect(shouldPlayIntro({ cookie: 'xrc_intro=1', search: '', reducedMotion: false })).toBe(true); // exact name match
  ```
  plus `introScript agrees with shouldPlayIntro` over the same five cases, by running the script against a fake `document`/`matchMedia`.
- [ ] **Step 2:** `pnpm test` — FAIL (module missing).
- [ ] **Step 3:** Implement `lib/intro.ts`; run unit tests — PASS.
- [ ] **Step 4: Write the failing e2e tests** (`intro.spec.ts`, fresh context per test):
  - `first visit shows boot then content` — `.boot` visible at load, hidden by 4s, `h1` text present.
  - `no boot frame after reload` — load, wait 4s, reload with `page.goto` and immediately screenshot via `page.screenshot` in `domcontentloaded`; assert `html` has no `data-intro` and `.boot` has `display: none`.
  - `second tab in same context skips intro` — new page in the same context → no `data-intro`.
  - `client navigation never types` — first load, click nav `1 work`, assert `html:not([data-intro])` and the Work `h1` has no `.typed-now` running (`getAnimations().length === 0`).
  - `deep link first visit` — first page of the session is `/blog/<slug>`: boot plays once there.
  - `back button` — navigate home → work → Back: no `data-intro`.
  - `reduced motion` — `emulateMedia({ reducedMotion: 'reduce' })`: no boot, cookie not required.
  - `?intro replays` — with cookie set, `/?intro` shows boot.
- [ ] **Step 5:** `pnpm test:e2e intro` — FAIL.
- [ ] **Step 6:** Implement BootScreen, Typed, IntroGate, the script in `layout.tsx` (after `themeScript`), and the CSS gates.
- [ ] **Step 7:** `pnpm test:e2e intro` — PASS on desktop and phone projects.
- [ ] **Step 8: Commit** `feat(web): boot intro and typing play once per browser session`

### Task 4: Page transition

**Files:**
- Modify: `frontend/app/globals.css`, `frontend/app/layout.tsx`
- Test: `frontend/tests/e2e/transition.spec.ts`

**Interfaces:**
- Consumes: Task 5's chrome elements carry `view-transition-name: tmux` (top bar), `mbar` (phone bottom bar), `vim` (footer status); the active tab marker `view-transition-name: tab-active`. Main content wrapper `<main id="page">` carries `view-transition-name: page`.
- Produces: `::view-transition-old(page)` → `vt-out` 120ms ease-in (opacity 1→0); `::view-transition-new(page)` → `vt-in` 220ms `cubic-bezier(.2,.7,.2,1)` (opacity 0→1, translateY 8px→0); `::view-transition-old(root), ::view-transition-new(root)` → `animation: none`; `tab-active` group animates position 240ms same curve. Project card image `view-transition-name: cover-<slug>` matched by the case-study hero (Task 9).

- [ ] **Step 1: Write the failing tests** (`transition.spec.ts`):
  - `route change runs the page transition` — patch `document.startViewTransition` to count calls, click `1 work`; expect count 1, URL `/portfolio`, and `document.getAnimations()` includes one named `vt-in` while it runs.
  - `chrome does not move` — record the top bar's bounding box before and during the transition; equal.
  - `reduced motion` — no `vt-in` animation; new page visible within one frame.
  - `no VT support` — delete `document.startViewTransition` via `addInitScript`; navigation still lands on `/portfolio` with content visible.
- [ ] **Step 2:** Run — FAIL.
- [ ] **Step 3:** Add the keyframes, names and reduced-motion overrides; keep `@view-transition { navigation: auto }`.
- [ ] **Step 4:** Run — PASS.
- [ ] **Step 5: Commit** `feat(web): calm fade between pages, chrome stays put`

### Task 5: Chrome (tmux bar, phone bottom bar, vim footer, dock)

**Files:**
- Create: `frontend/components/chrome/TmuxBar.tsx`, `VimFooter.tsx`, `Dock.tsx`
- Modify: `frontend/app/layout.tsx`, `frontend/components/CommandPalette.tsx` (new routes), `frontend/app/sitemap.ts` (add `/portfolio`, `/about`)
- Delete: `frontend/components/Nav.tsx`, `frontend/components/ScrollProgress.tsx`
- Test: `frontend/tests/e2e/chrome.spec.ts`

**Interfaces:**
- Produces: `NAV: { n: number; label: string; href: string }[]` exported from `TmuxBar.tsx` — `[{0,'home','/'},{1,'work','/portfolio'},{2,'write','/blog'},{3,'about','/about'},{4,'uses','/uses'}]`. Active tab = longest `href` prefix of the pathname (`/` only matches exactly). Markup and CSS from `Nav2.dc.html` and `Footer2.dc.html`: desktop tabs + `[rafael]` + clock + scroll progress; phone: `.nav-here` (`~/<label>`) on top and fixed `.mbar` at the bottom (52px, `env(safe-area-inset-bottom)` padding added), active tab green with `aria-current="page"`. Footer: vim status line on desktop, two-line links + 60px spacer on phone. Dock: bottom-right chip, desktop only, fades before the footer.

- [ ] **Step 1: Write the failing tests:**
  - `active tab follows the route` — on `/blog/<slug>` the `write` tab has `aria-current="page"` in both bars.
  - `phone shows bottom bar, hides desktop tabs` — phone project: `.mbar` visible and fixed at the bottom; `.navtabs` hidden; `.vimbar` hidden.
  - `bottom bar never covers the last line` — scroll to bottom on phone; last footer link's bounding box ends above `.mbar` top.
  - `keyboard` — Tab reaches every nav link in order 0–4; `Enter` navigates.
- [ ] **Step 2:** Run — FAIL. **Step 3:** Implement. **Step 4:** Run — PASS.
- [ ] **Step 5: Commit** `feat(web): tmux nav, phone bottom bar, vim footer`

### Task 6: Terminal primitives and ASCII image loading

**Files:**
- Create: `frontend/components/term/{Win,Prompt,Hl,Badge,HoverCard,AsciiImage,Minimap,PageBar}.tsx`, `frontend/lib/ascii.ts`, `frontend/lib/hash.ts`
- Delete after use moves over: `frontend/components/Media.tsx` (replaced by `AsciiImage`)
- Test: `frontend/tests/unit/ascii.test.ts`, `frontend/tests/unit/hash.test.ts`

**Interfaces:**
- Produces:
  - `toAscii(px: Uint8ClampedArray, w: number, h: number, ramp = " .:-=+*#%@"): string` — RGBA in, `h` lines of `w` chars, luminance `0.2126R+0.7152G+0.0722B` mapped onto `ramp` (dark → first char).
  - `<AsciiImage src lqip alt width height />` — renders the ASCII from `lqip` (canvas, client) in the image box, then cross-fades to the `<img>` on `load` (300ms). No `lqip` → plain `<img>`. No `src` → a panel-coloured box with the project's ASCII initials, never a broken image.
  - `shortHash(id: number): string` — 7 lowercase hex chars, stable for the same id (FNV-1a 32-bit of `String(id)`, hex, padded, first 7).
  - `Win` (window with title bar dots), `Prompt` (`$ ` + command), `Hl` (highlight with sweep), `Badge` (`key value`), `HoverCard` (hover + focus, Esc closes, `role="tooltip"`), `Minimap` (desktop only, from `h2` ids), `PageBar` (status line, fades near footer).

- [ ] **Step 1: Write the failing tests:**
  ```ts
  // 2×1: black, white
  expect(toAscii(new Uint8ClampedArray([0,0,0,255, 255,255,255,255]), 2, 1)).toBe(' @');
  expect(toAscii(new Uint8ClampedArray(4*6).fill(255), 3, 2).split('\n')).toEqual(['@@@','@@@']);
  expect(shortHash(42)).toMatch(/^[0-9a-f]{7}$/);
  expect(shortHash(42)).toBe(shortHash(42));
  expect(shortHash(42)).not.toBe(shortHash(43));
  ```
- [ ] **Step 2:** `pnpm test` — FAIL. **Step 3:** Implement. **Step 4:** PASS.
- [ ] **Step 5: Commit** `feat(web): terminal primitives and ASCII image placeholder`

### Task 7: Genome-browser career

**Files:**
- Create: `frontend/lib/genome.ts`, `frontend/components/home/GenomeBrowser.tsx`
- Test: `frontend/tests/unit/genome.test.ts`

**Interfaces:**
- Consumes: `SiteBundle.education`, `.experience`, `.awards`, project pages (`date`, `title`, `slug`).
- Produces:
  - `type Feature = { label: string; start: number; end: number | null; href?: string }`
  - `type Track = { name: 'education' | 'research' | 'awards' | 'projects'; color: string; features: Feature[] }`
  - `layoutTracks(tracks: Track[], now: number): { from: number; to: number; tracks: (Track & { features: (Feature & { x: string; w: string })[] })[] }` — `from` = min start, `to` = `now`; `x`/`w` are CSS percentages; `end: null` means `now`; a zero-length feature (an award) gets `w = "0.6%"` minimum; features within a track sorted by start.
  - Colours: education `--nC`, research `--nA`, awards `--nG`, projects `--primary`.
  - Desktop: lanes as in `Main2.dc.html` `.gb`. Phone (≤640px): vertical `.gbm-track` list without the projects track; each row is `span` years, label, thin bar (v3.2 rules).

- [ ] **Step 1: Write the failing tests:**
  - `present-day entries end at now` — `{start: 2025, end: null}` with `now = 2026.92` → `w` equals the share of `2025..2026.92`.
  - `awards get a visible minimum width` — `{start: 2024, end: 2024}` → `w === "0.6%"`.
  - `range spans earliest start to now` — tracks starting 2019 → `from === 2019`.
  - `empty track is dropped`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat(web): genome-browser career timeline`

### Task 8: Home page

**Files:**
- Create: `frontend/components/home/{Hero,NucleotideRain,Flagship,Featured,GitLog,Proof,Contact}.tsx`
- Modify: `frontend/app/page.tsx`, `frontend/components/views/HomeView.tsx`
- Test: `frontend/tests/e2e/home.spec.ts`

**Interfaces:**
- Consumes: Tasks 3 (`Typed`), 6 (primitives), 7 (`GenomeBrowser`), Task 2 fields (`flagship`, `kind`, `status`).
- Section order and content: `Main2.dc.html`. Hero copy from `SiteBundle.copy.hero_*`; avatar from `images.home_profile`. Flagship = newest live project with `flagship: true`, else newest project. Featured = next two by date. Writing = latest three posts as `git log` lines (`shortHash(id)`). Phone: v3/v3.2 rules — 76px avatar caption `MSc Bioinformatics / Porto · Homo sapiens`, prompt `whoami → rafael`, featured cards swipe (`scroll-snap`) with image/title/tags only, contact is title + four buttons.

- [ ] **Step 1: Write the failing tests:**
  - `hero text is in server HTML` — `request.get('/')` body contains `copy.hero_headline`.
  - `flagship falls back to newest project` — with no project flagged (fixture), the flagship block shows the newest title.
  - `no flagship and no projects` — fixture with zero projects: page renders, work section hidden, no error overlay.
  - `phone first screen holds name and both commands` — phone project: `h1` and both hero buttons have `boundingBox().y + height < 844`.
  - `featured swipes on phone` — the featured row has `scrollWidth > clientWidth` and `scroll-snap-type` containing `x`.
- [ ] **Step 2–4:** FAIL → build the sections → PASS.
- [ ] **Step 5: Commit** `feat(web): terminal home page`

### Task 9: Work index and case study

**Files:**
- Create: `frontend/app/portfolio/page.tsx`, `frontend/components/views/WorkView.tsx`
- Modify: `frontend/components/views/ProjectView.tsx`
- Test: `frontend/tests/e2e/work.spec.ts`

**Interfaces:**
- Consumes: Task 2 fields; Task 4's `cover-<slug>` view-transition name; Task 6 `AsciiImage`, `Badge`.
- Work (`Work2.dc.html`): `$ ls ~/work → N projects`, filter chips from tag names (`[x] --all`, `[ ] --<tag>`; client state, `?tag=` in the URL so a filtered view can be linked), flagship plate, `g3` grid; phone: compact rows (108px thumb, title, tags), filters in one scrolling row.
- Case study (`Case2.dc.html`): README header with `status`/`role`/`kind` badges, problem / built / result from `problem`/`approach`/`outcome`, body StreamField, "technical section" toggle collapsed by default, Related = 3 projects sharing most tags (ties by date), swipe on phone. Phone drops Role/Status/Stack lines and figure captions.

- [ ] **Step 1: Write the failing tests:**
  - `filter narrows and is linkable` — click `--genomes`; URL has `?tag=genomes`; every visible card has that tag; reload keeps the filter.
  - `unknown tag in URL shows all` — `/portfolio?tag=nope` → all cards, `--all` checked.
  - `project without cover` — fixture project with no `cover_image`: card shows ASCII initials block, no `<img>` with empty `src`.
  - `card morphs into hero` — card image and case hero share `view-transition-name: cover-<slug>`.
  - `related excludes self and caps at 3`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat(web): work index and case study`

### Task 10: Writing index and post

**Files:**
- Create: `frontend/lib/footnotes.ts`
- Modify: `frontend/app/blog/page.tsx`, `frontend/components/views/BlogPostView.tsx`, `frontend/components/streamfield/StreamField.tsx` (paragraph rendering passes text through footnotes)
- Test: `frontend/tests/unit/footnotes.test.ts`, `frontend/tests/e2e/writing.spec.ts`

**Interfaces:**
- Consumes: Task 2 `kind`, `notes`; Task 6 `shortHash`, `Minimap`, `PageBar`.
- Produces: `splitFootnotes(html: string, noteCount: number): { html: string; used: number[] }` — replaces each `[^n]` (1 ≤ n ≤ `noteCount`) with `<sup><a href="#fn-n" id="ref-n" class="fnref">n</a></sup>`; markers outside the range are left as literal text; `used` lists numbers in first-use order.
- Writing (`Writing2.dc.html`): kind filter (`All / Essays / TILs / Field notes`), year headers `tag v<year>`, rows with thumb, title, intro, `kind` pill coloured (essay `--nC`, til `--nA`, field-note `--nG`), `shortHash`, date, reading time. Phone keeps the Now aside, hides the featured quote panel.
- Post (`Post2.dc.html`): typed title (intro rules apply), sidenotes from `notes` in the margin on desktop (hovering a ref highlights its note), `## footnotes` section on phone, `! note` callouts from `CalloutBlock`, minimap and READ status line on desktop.

- [ ] **Step 1: Write the failing unit tests:**
  ```ts
  expect(splitFootnotes('a[^1] b[^2]', 2).used).toEqual([1, 2]);
  expect(splitFootnotes('a[^3]', 2).html).toBe('a[^3]');
  expect(splitFootnotes('a[^1] again[^1]', 1).html.match(/id="ref-1"/g)?.length).toBe(1); // second use links, no duplicate id
  ```
- [ ] **Step 2: Write the failing e2e tests:** `post without notes has no footnotes section`; `phone shows footnotes section, desktop shows sidenotes`; `kind filter on /blog` (`?kind=til` linkable); `RSS feed still valid` (`/blog/feed.xml` parses, item count unchanged).
- [ ] **Step 3–5:** FAIL → implement → PASS.
- [ ] **Step 6: Commit** `feat(web): writing index and post with sidenotes`

### Task 11: About page

**Files:**
- Create: `frontend/app/about/page.tsx`, `frontend/components/views/AboutView.tsx`
- Test: `frontend/tests/e2e/about.spec.ts`

**Interfaces:**
- Consumes: `SiteBundle` (`copy.about_*`, `images.about_profile`, `experience`, `education`, `skills`, `awards`, `about_extra`), Task 6 `Win`, `Badge`.
- Layout (`About2.dc.html`): hero columns, neofetch card (values from `about_extra` and `skills`), `git log --graph` timeline of experience then education, square skill chips grouped computational / biology, awards, Uses teaser, CV button (existing `/resume/pdf` route; hidden when `cv_enabled` is false). Phone: photo max 200px, left-aligned.

- [ ] **Step 1: Write the failing tests:** `timeline lists experience newest first with "Present" for open-ended`; `cv button hidden when CV disabled` (fixture); `metadata title is "About — Rafael Correia"`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat(web): about page`

### Task 12: Uses page

**Files:**
- Modify: `frontend/app/uses/page.tsx`, create `frontend/components/views/UsesView.tsx`
- Test: `frontend/tests/e2e/uses.spec.ts`

**Interfaces:**
- Consumes: Task 2 `UsesItem.projects`, `this_site`.
- Layout (`Uses2.dc.html`): one `environment.yml` window; categories as `# -- <heading>` comments; each item `- name`, `# detail`, `→ project · project · This site`; project filter chips (`[x] All`, `[ ] <project>`) dim items not used by the chosen project (opacity .35, not removed, so the file keeps its shape); `?project=<slug>` linkable. Phone: one block per package (v3.1 Uses rules).

- [ ] **Step 1: Write the failing tests:** `filter dims unrelated items`; `item with no projects stays visible under All`; `empty category is not rendered`; `package count in the window title matches items`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat(web): uses page as environment.yml`

### Task 13: Phone pass, visual QA, cleanup, docs

**Files:**
- Create: `frontend/tests/e2e/overflow.spec.ts`, `frontend/tests/e2e/visual.spec.ts`
- Delete: the files listed under "Removed at the end"
- Modify: `docs/architecture.md` (frontend section), `README.md` (dev commands: `pnpm test`, `pnpm test:e2e`)

**Interfaces:**
- Consumes: every route from Tasks 5–12.

- [ ] **Step 1: Write the tests:**
  - `overflow.spec.ts` — for each of `/`, `/portfolio`, `/portfolio/<slug>`, `/blog`, `/blog/<slug>`, `/about`, `/uses`, `/nope` (404) at 390 and 1440: `document.documentElement.scrollWidth <= clientWidth`; fixtures include a 60-char title, a 30-char tag and a 40-char tool name.
  - `visual.spec.ts` — full-page screenshots of every route in both projects, dark and light, intro off, saved to `test-results/visual/` (review artefacts, not pixel assertions).
  - `reduced-motion.spec.ts` case: every route, all text visible at first paint (`opacity` of `h1` and first paragraph is `1`).
- [ ] **Step 2:** Run all e2e tests; fix every failure.
- [ ] **Step 3: Visual review against the board.** Render the board locally (`design/board/tools/review.mjs`, README "Local rendering") and put each route's screenshot beside its artboard (`Main2`/`HomePhone2`, `Work2`/`WorkPhone2`, …). Fix differences in spacing, type scale and colour; list any intentional deviation in the PR description.
- [ ] **Step 4:** Delete the Marginalia components and unused CSS; `pnpm build`, `pnpm lint`, `pnpm test`, `pnpm test:e2e` all green; Django tests green.
- [ ] **Step 5:** Lighthouse on `/` (phone, production build): performance ≥ 90, accessibility ≥ 95, CLS < 0.05 (the boot overlay is `position: fixed` and must not shift layout).
- [ ] **Step 6: Commit** `chore(web): remove Marginalia, phone QA, docs`

### Deploy

Same pipeline as today (`docker-publish.yml` builds `portfolio-frontend` and the backend from one commit). Run migrations from Task 2 before the new frontend goes live: the backend image must deploy first or together, because the frontend reads the new fields (it treats them as optional, per Task 2, so an order mismatch degrades rather than breaks). After deploy: fill in `kind`/`status`/`flagship` on projects, `kind` on posts, and project links on Uses items in the CMS.
