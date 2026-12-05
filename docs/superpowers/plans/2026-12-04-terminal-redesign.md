# Terminal redesign: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the Marginalia public site in `frontend/` with the full-terminal design from the board, on desktop and phone, with the boot intro shown once per browser session and a calm fade between pages.

**Architecture:** Wagtail keeps serving content through `/api/v2/` (pages) and `/api/v2/site/` (the site bundle). Task 2 adds the CMS fields the new design shows; its table is the audit of every board element against the models. Next 16 owns all motion: a pre-paint script decides whether this load gets the intro, CSS reads the result from `<html>` attributes, and route changes use the View Transitions API that `next.config.ts` already enables.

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

## Plan audits (2026-12-04)

Run before any code, against the repo, the board tokens and the live site.

**1. Colour contrast (WCAG AA, computed for every token pair).** Dark theme passes everywhere (lowest: `--muted` on surface 5.91). Light theme fails twice, plus one structural problem:
- `--nA #23874F` is 4.33 on `--bg` and `--nG #B86A0A` is 3.95. Use `--nA:#21824C` (4.62) and `--nG:#A76009` (4.66). Same hues, slightly darker.
- `.win`, `.prev` and other `--panel` surfaces stay dark in the light theme, but text on them uses the light theme's colours: `--primary` 2.53, `--muted` 2.88, `--nC` 3.07, `--nT` 3.62. Every panel must re-declare the **dark** token values (`.win, .prev { --primary:#A78BFA; --muted:#9293A8; --nA:#5FD39A; --nC:#7AA2FF; --nG:#F2B35B; --nT:#FF7A6E }`) in both themes.
- Borders (1.2–1.3:1) are fine as decoration, but no state may rely on a border alone: filter chips already carry `[x]`, so the selected state stays text-based.

**2. Live content against the design** (from the public pages; the API itself is unreachable, see 3.4):
- 8 projects, all with problem / approach / outcome; 5 have a GitHub link. **2 have no images at all** (airway meta-analysis, AllerBiome), so they rely on the no-image fallback.
- **0 blog posts.** Writing, the post page, Home's `git log` and the field-note pills have nothing to show at launch.
- **0 Uses items, 0 awards, 0 publications.** The Uses page would be an empty file, and the genome browser's awards track and Home's proof strip would be empty.
- Hero copy, quote, 3 education entries, 3 experience entries, 12 skills, both photos and `building_since` are there.
- Consequences, folded into the tasks: every list gets a designed terminal empty state (below), and the Deploy section gains a content checklist. The board's sample posts are not real content.

**3. Technical claims in this plan.**
1. **The frontend asks for named fields, not `fields=*`.** `lib/api.ts` has `PROJECT_FIELDS`, `PROJECT_DETAIL_FIELDS`, `BLOG_FIELDS` and `BLOG_DETAIL_FIELDS`. A new API field is invisible until it is added there. → Task 2.
2. **Client-side page changes do not animate today.** `@view-transition { navigation: auto }` only covers full page loads (cross-document). Nothing in `app/` or `components/` calls React's `<ViewTransition>`, so `<Link>` navigation never starts a view transition, despite the comment in `next.config.ts`. → Task 4 is rewritten around React's `ViewTransition` component.
3. **The e2e tests reference fixtures that do not exist.** Pages render server-side from Django, and `lib/api.ts` caches every fetch for 300s (hard-coded). → Task 1 adds a mock API with switchable fixture sets and makes the cache time configurable.
4. **The public `/api/` proxy loops on the live site.** `/api/v2/site` gets 301 → `/api/v2/site/`, which gets 308 → `/api/v2/site`. Django appends the slash, and Next strips it before the catch-all route sees it. Pages still render because they fetch over `INTERNAL_API_URL`, but anything calling `/api/` from a browser fails (Wagtail preview helpers, any future client fetch). → Task 1 fixes it.
5. **Filters must be server-rendered.** `?category=`, `?kind=` and `?project=` are read from the page's `searchParams` so a shared link renders filtered without a flash; chip clicks update with `router.replace(..., { scroll: false })`.
6. **Fonts:** `v2.css`'s `--display` is Geist, which `next/font/google` provides. No self-hosting needed.

## Global Constraints

- Nucleotide colours (IGV): dark `--nA:#5FD39A --nC:#7AA2FF --nG:#F2B35B --nT:#FF7A6E`; light `--nA:#21824C --nC:#2F5FB8 --nG:#A76009 --nT:#C73A2E` (the light green and amber are darkened from the board to pass AA, see audit 1). `--panel` surfaces use the dark values in both themes. Accent violet dark `--primary:#A78BFA`, light `#5B3FB8`. Copy all other tokens from `v2.css` lines 84–97 verbatim.
- Phone layout is its own design: every rule in the `v3` block of `v2.css` (`@container (max-width:640px)`) applies at ≤640px. No page may scroll horizontally at 390px wide.
- `prefers-reduced-motion: reduce` disables the intro, typing, rain, scroll reveals and view transitions; all content is visible immediately.
- No new runtime dependencies in `frontend/package.json`. Dev deps allowed: `vitest`, `@playwright/test`.
- Server-rendered HTML must contain all text (typing is a CSS reveal over text that is already in the DOM), so search engines and no-JS readers get the content.
- Every list has a terminal empty state, never a blank region: Writing `fatal: your current branch has no commits yet`, Uses `# environment is empty`, Work `ls: no projects match --<category>` (with a `--all` link). Home hides the writing, proof and fortune sections when empty, and the genome browser drops empty tracks.
- **Nothing hard-coded (owner, 2026-12-04):** every user-visible word, including aria labels, comes from the CMS (`SiteText` setting, Task 8b, or page fields). Only terminal punctuation that is styling stays in components. Defaults equal the board text.
- Every new CMS field is optional (`blank=True` or a default) so existing pages keep publishing; migrations ship in the same commit as the model change.

## Review Focus

1. **Boot flash on repeat visits.** A visitor who already saw the intro reloads: no boot frame may paint, even for one frame. → Task 3, `intro.spec.ts › no boot frame after reload` (screenshot at first paint).
2. **Back/forward and deep links.** Landing directly on `/blog/some-post` as the first page of a session shows the intro once over that page; pressing Back after client navigation never replays it. → Task 3, `intro.spec.ts › deep link first visit` and `› back button`.
3. **Missing CMS data.** A project with no cover image, no video, no `kind`, `category` or dates; a post with no footnotes; an empty Uses category; a career entry with `end_year: null` ("present"). Each renders without a gap or crash. → Tasks 2, 6, 8, 10 (named tests below).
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
- Create: `frontend/vitest.config.ts`, `frontend/playwright.config.ts`, `frontend/tests/e2e/smoke.spec.ts`, `frontend/tests/e2e/mock-api.mjs`, `frontend/tests/e2e/fixtures/{default,empty,edge}/` (one JSON file per Django path), `frontend/tests/e2e/fixture.ts`
- Modify: `frontend/package.json` (scripts `test`, `test:e2e`; dev deps), `frontend/app/globals.css`, `frontend/app/layout.tsx`, `frontend/lib/api.ts` (cache time), `frontend/next.config.ts` and `frontend/lib/proxy.ts` (slash loop)

**Interfaces:**
- Produces: CSS custom properties from `v2.css` (`--bg --surface --ink --soft --muted --border --primary --primary-ink --on-primary --hl --sel --nA --nC --nG --nT --panel --panel-ink --mono --display`) under `:root[data-theme="dark"]` and `:root[data-theme="light"]`; Tailwind `@theme inline` aliases `color-nA` … and `font-mono`/`font-display`. `.site` root element is an inline-size container (every `@container` rule depends on it).
- Produces (test infra): `mock-api.mjs` serves `fixtures/<set>/` at the Django paths (`/api/v2/site/`, `/api/v2/pages/?type=…`, matching on path + `type` + `slug`); `POST /__fixture {"set": "empty"}` switches the active set. `useFixture(page, set)` in `fixture.ts` calls it; specs that switch sets run with `test.describe.configure({ mode: 'serial' })`. Sets: `default` (realistic: the 8 live projects, 3 posts, Uses, awards), `empty` (no posts, projects, Uses, awards), `edge` (60-char title, 30-char tag, 40-char tool name, a project with no images/dates/kind/category, CV disabled). Fixtures are typed with `satisfies` against `lib/types.ts`, so a type change breaks them at build time.
- `lib/api.ts`: `REVALIDATE = Number(process.env.API_REVALIDATE ?? 300)`; the e2e web server sets `API_REVALIDATE=0` and `INTERNAL_API_URL` to the mock.
- Slash loop: `next.config.ts` sets `skipTrailingSlashRedirect: true`; `proxyTo` forwards `req.nextUrl.pathname` (trailing slash kept) instead of re-joining the catch-all segments.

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
  plus `test('api proxy keeps the trailing slash', …)`: `request.get('/api/v2/site/')` returns 200 JSON, not a 308; `request.get('/api/v2/site')` returns at most one redirect, to the slashed URL.
- [ ] **Step 3:** Run `pnpm test:e2e smoke` — expected FAIL (body is Marginalia `#121218`; proxy 308).
- [ ] **Step 4:** Write `mock-api.mjs`, the three fixture sets and `fixture.ts`; make the cache time configurable; fix the slash loop. Replace the tokens in `globals.css` with the `v2.css` sets (light green and amber per audit 1, dark values re-declared on `--panel` surfaces); load `JetBrains_Mono` (400/500/600/700) and the `--display` sans via `next/font/google`; drop Fraunces and Inter; wrap page content in `<div class="site">` with `container-type: inline-size`.
- [ ] **Step 5:** Run `pnpm test:e2e smoke` — PASS. Run `pnpm build` — no type errors.
- [ ] **Step 6: Commit** `feat(web): terminal tokens, fonts, test harness, fix api slash loop`

### Task 2: CMS fields the design needs

Audited 2026-12-04: every data-driven element on the `*2.dc.html` boards against `cms/models.py`, `main/models.py`, `main/api.py` and `cms/content_sync.py`. What already exists is listed so nobody adds it twice.

**Already covered (no change):** hero copy and highlight, contact links and toggles, CV toggle and URL, `about_*` copy and quote (also the footer quote), `about_focus`, `building_since`, `current_status`, `primary_domain`, `projects_count`, both profile photos, education/experience years, places, blurbs and bullets, awards (`year`), skills, `uses_intro`, project `subtitle` (README preview), `tech_stack` → `tech_list`, `problem`/`approach`/`outcome` (case study problem / built / result), `result_metric`, `github_url` (`git clone` button), `cover_image`/`card_image` with `*_lqip` (ASCII loader), project and post tags (post topics), post `featured`, `reading_time_minutes`, `card_image` (post thumbnails), body blocks for pull quote (`quote`), `! note` (`callout` style `note`), terminal code (`code` style `terminal`).

**Added:**

| Model | Field | Type | Board use |
|---|---|---|---|
| `PortfolioProjectPage` | `kind` | CharField 40, blank | `>COMENI \| Tool`, card label |
| | `category` | CharField 40, blank | Work filter chips (`--genomes`, `--microbiome`, `--tools`, `--outreach`); tags are too many to filter by |
| | `status` | CharField 20, blank | `status alpha` badge, `status=alpha` |
| | `status_note` | CharField 120, blank | "Status · alpha, local construction works" |
| | `role` | CharField 120, blank | "Role · product and technical lead" |
| | `flagship` | Boolean, default False | flagship plate on Home and Work (newest flagged wins) |
| | `end_date` | DateField, null | project bar end on the genome browser; null = ongoing. `date` stays the start |
| | `card_caption` | CharField 120, blank | "Fig. · repeat length by lineage" under card images |
| | `badges` | StreamField of `badge` StructBlock(`key` Char 20, `value` Char 30, `planned` Boolean) | `emits nextflow`, `k8s/batch planned` (planned renders dimmed) |
| | `cover_video` | FK `wagtaildocs.Document`, null, `SET_NULL`, mp4/webm only (validator) | case hero loop; `cover_image` is its poster |
| | `cover_video_label` | CharField 80, blank | "0:40 · building RNA-seq counts" |
| `BlogPage` | `kind` | CharField choices `essay` / `til` / `field-note`, default `essay` | kind pill and Writing filter |
| | `notes` | StreamField of `note` CharBlock(300), blank | sidenotes / phone footnotes, referenced as `[^n]` in paragraphs |
| | `related_project` | FK `cms.PortfolioProjectPage`, null, `SET_NULL` | "Part of the COMENI story [open case-study]" |
| `SectionBlock` (body) | `title` Char, `summary` Char, `collapsed` Boolean (default False), all optional | | technical section toggle: "The architecture · for readers who want the internals [Show]" |
| `CodeBlock` | `caption` | CharBlock, optional | "Fig. 2 · contracts become edges" under the ASCII pipeline |
| `Education`, `Experience` | `short_label` | CharField 40, blank (fallback `title` / `company`) | genome-browser labels: "BSc Biology", "i3S · polyQ" |
| `Skill` | `group` | CharField choices `computational` / `biology`, default `computational` | About skill groups |
| `SiteContent` | `location` | CharField 60, default "Porto, PT" | avatar caption, location hover card |
| | `now` | TextField (max 280), blank | Home "Now" line, Writing "Now" card |
| | `now_updated` | DateField, null | "Now · Dec 2026" |
| | `fortunes` | StreamField of `fact` TextBlock, blank | `$ fortune -s biology` box; empty = box hidden |
| | `neofetch` | StreamField of `row` StructBlock(`key` Char 20, `value` Char 60), blank | neofetch rows (OS, Shell, Langs…); `Uptime` and `Projects` rows are computed from `building_since` and `projects_count` |
| | `uses_updated` | DateField, null | "last updated · Dec 2026" |
| `UsesItemBlock` | `projects` | ListBlock(PageChooserBlock(`cms.PortfolioProjectPage`)), optional | `→ COMENI · PAARTA & PAASTA` and the project filter |
| | `this_site` | BooleanBlock, optional | `· This site` |

**Dropped from the design (no data behind it):** the language-proportion bars on Home's featured cards. They would need a GitHub languages call per project inside the page API; the README stack line already says the same thing, and phones already hide the bars. Paragraph `alignment` is ignored by the new renderer (everything is left-aligned); the field stays.

**Kept but no longer rendered:** `HomePage.sections` (gallery, carousel, marker sections) and the `sections` key in the site bundle. Removing them deletes data, so it is a separate PR after launch. Publications and grants have no board section: About renders a `~/ papers` section in the timeline style only when `has_research` is true, so existing data keeps a home.

**Files:**
- Modify: `cms/models.py` (`PortfolioProjectPage`, `BlogPage`, `SectionBlock`, `CodeBlock`), `main/models.py` (`Education`, `Experience`, `Skill`, `SiteContent`, `UsesItemBlock`), `main/api.py` (`_education`, `_experience`, skills, `_uses`, new keys), `cms/content_sync.py`, `frontend/lib/types.ts`
- Create: migrations in `cms/migrations/`, `main/migrations/`
- Test: `cms/tests.py`, `main/tests.py` (both empty today)

**Interfaces:**
- Produces (page API, `/api/v2/pages/?type=cms.PortfolioProjectPage&fields=*`): `kind`, `category`, `status`, `status_note`, `role`, `flagship`, `end_date` (ISO or null), `card_caption`, `badges: {key, value, planned}[]`, `cover_video: {url, mime} | null`, `cover_video_label`.
- Blog: `kind`, `notes: string[]`, `related_project: {title, slug, card_thumb} | null` (null when not live).
- Body blocks: `section.value` gains `title`, `summary`, `collapsed`; `code.value` gains `caption`.
- Site bundle: `education[].short_label`, `experience[].short_label` (fallbacks applied server-side), `skills[].group`, `location`, `now: {text, updated} | null` (null when text empty), `fortunes: string[]`, `neofetch: {key, value}[]`, `uses.updated` (ISO or null), `uses.categories[].items[].projects: {title, slug}[]` (live pages only), `.this_site: boolean`.
- `frontend/lib/types.ts` gains all of these as optional, and every consumer defaults them (`?? ""`, `?? []`, `?? null`), so the frontend works against a backend that has not migrated yet.
- `cms/content_sync.py`: new scalar fields join `PORTFOLIO_FIELDS` / `BLOG_FIELDS`; `end_date` joins `date_fields`; new spec keys `document_fields: ["cover_video"]` (via `resolver.document`) and `page_fields: ["related_project"]` (exported as `{"slug": ...}`, resolved by slug on import; a missing slug imports as null with one warning). `badges` and `notes` round-trip as StreamFields like `body`.

- [ ] **Step 1: Write the failing tests** (`cms/tests.py` with `WagtailPageTestCase`; `main/tests.py` with `TestCase`):
  - `test_project_api_exposes_card_fields` — project with every new field set; GET `/api/v2/pages/<id>/`; assert each value, `badges == [{"key": "emits", "value": "nextflow", "planned": False}]`.
  - `test_project_without_new_fields_still_serializes` — none set: `kind == ""`, `flagship is False`, `badges == []`, `end_date is None`, `cover_video is None`.
  - `test_cover_video_rejects_non_video` — a `.pdf` document as `cover_video` fails `full_clean()`.
  - `test_blog_notes_and_related_project` — notes `["one", "two"]` come back in order; `related_project` gives title and slug; after unpublishing the project it is `None`.
  - `test_section_and_code_block_new_values` — body with a collapsed section and a captioned code block; API values contain `collapsed: True` and the caption.
  - `test_content_sync_round_trips_new_fields` — `page_to_dict`, then import into a fresh tree: every new field equal; `related_project` re-linked by slug; a missing slug imports as null with one warning.
  - `main/tests.py › test_bundle_short_labels_and_groups` — blank `short_label` falls back to `title` / `company`; `skills[].group` present.
  - `main/tests.py › test_bundle_now_fortunes_neofetch` — empty `now` → `null`; `fortunes == []` when unset; neofetch rows in order.
  - `main/tests.py › test_uses_item_lists_projects` — chosen project → `[{"title", "slug"}]`; unpublished project omitted; empty category → `items == []`; `uses.updated` is an ISO date.
- [ ] **Step 2:** `docker compose -f docker-compose.dev.yml exec web python manage.py test cms main` — expected FAIL.
- [ ] **Step 3:** Add the fields, panels (project: a "Card" panel with kind/category/status/status_note/role/flagship/end_date/card_caption/badges, and a "Hero video" panel; SiteContent: a "Now and personality" panel with location/now/now_updated/fortunes/neofetch), `APIField`s, bundle keys and content_sync specs. `makemigrations cms main`; migrations go in the same commit.
- [ ] **Step 4:** Run the tests — PASS.
- [ ] **Step 5:** Update `frontend/lib/types.ts`, and add the new names to the field lists in `frontend/lib/api.ts`: list views get `kind,category,status,flagship,end_date,card_caption` (projects) and `kind` (posts); detail views also get `status_note,role,badges,cover_video,cover_video_label` (projects) and `notes,related_project` (posts). Update the e2e fixtures to match; `pnpm build` passes.
- [ ] **Step 6: Commit** `feat(cms): fields for the terminal redesign`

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
- Mechanism (audit 3.2): CSS alone does not animate client-side navigation. `app/layout.tsx` wraps `{children}` in React's `ViewTransition` (`import { unstable_ViewTransition as ViewTransition } from 'react'`; Next 16 serves the React build that has it when `experimental.viewTransition` is on) as `<ViewTransition default="page">`. Step 1's first test proves it fires; if the import name differs in the installed Next, use the one `node_modules/next/dist/compiled/react` exports and note it here.
- Consumes: Task 5's chrome sits outside the wrapper, so it is not part of the page snapshot. The active tab marker is wrapped in `<ViewTransition name="tab-active">`.
- Produces: `::view-transition-old(.page)` → `vt-out` 120ms ease-in (opacity 1→0); `::view-transition-new(.page)` → `vt-in` 220ms `cubic-bezier(.2,.7,.2,1)` (opacity 0→1, translateY 8px→0); `::view-transition-old(root), ::view-transition-new(root)` → `animation: none`; `tab-active` group animates position 240ms same curve. Project card image `<ViewTransition name={`cover-${slug}`}>` matched by the same name on the case-study hero (Task 9).

- [ ] **Step 1: Write the failing tests** (`transition.spec.ts`):
  - `route change runs the page transition` — patch `document.startViewTransition` to count calls, click `1 work`; expect count 1, URL `/portfolio`, and `document.getAnimations()` includes one named `vt-in` while it runs.
  - `chrome does not move` — record the top bar's bounding box before and during the transition; equal.
  - `reduced motion` — no `vt-in` animation; new page visible within one frame.
  - `no VT support` — delete `document.startViewTransition` via `addInitScript`; navigation still lands on `/portfolio` with content visible.
- [ ] **Step 2:** Run — FAIL.
- [ ] **Step 3:** Add the `ViewTransition` wrapper, the keyframes, names and reduced-motion overrides; keep `@view-transition { navigation: auto }` for full page loads. Fix the misleading comment in `next.config.ts`.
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
  - `type Feature = { label: string; info: string; start: number; end: number | null; href?: string }` — label from `short_label` (Task 2), info = role/title · company/institution; projects use `date` → `end_date` as fractional years (`2025-04-01` → `2025.25`), award `year` as a point
  - `type Track = { name: 'education' | 'research' | 'awards' | 'projects'; color: string; features: Feature[] }`
  - `layoutTracks(tracks: Track[], now: number): { from: number; to: number; tracks: (Track & { features: (Feature & { x: string; w: string })[] })[] }` — `from` = min start, `to` = `now`; `x`/`w` are CSS percentages; `end: null` means `now`; a zero-length feature (an award) gets `w = "0.6%"` minimum; features within a track sorted by start; every feature gets `lane: number` by greedy packing (first lane whose last feature ends before this start), so overlapping projects stack and education/research stay in one lane when they do not overlap; a project with no `date` is left out.
  - Colours: education `--nC`, research `--nA`, awards `--nG`, projects `--primary`.
  - Desktop: lanes as in `Main2.dc.html` `.gb`. Phone (≤640px): vertical `.gbm-track` list without the projects track; each row is `span` years, label, thin bar (v3.2 rules).

- [ ] **Step 1: Write the failing tests:**
  - `present-day entries end at now` — `{start: 2025, end: null}` with `now = 2026.92` → `w` equals the share of `2025..2026.92`.
  - `awards get a visible minimum width` — `{start: 2024, end: 2024}` → `w === "0.6%"`.
  - `range spans earliest start to now` — tracks starting 2019 → `from === 2019`.
  - `empty track is dropped`.
  - `overlapping projects get separate lanes` — `2025.3–2026.9` and `2025.4–2026.2` → lanes 0 and 1; a third starting `2026.3` reuses lane 1.
  - `project without date is skipped`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat(web): genome-browser career timeline`

### Task 8: Home page

**Files:**
- Create: `frontend/components/home/{Hero,NucleotideRain,Flagship,Featured,GitLog,Proof,Contact}.tsx`
- Modify: `frontend/app/page.tsx`, `frontend/components/views/HomeView.tsx`
- Test: `frontend/tests/e2e/home.spec.ts`

**Interfaces:**
- Consumes: Tasks 3 (`Typed`), 6 (primitives), 7 (`GenomeBrowser`), Task 2 fields (`flagship`, `kind`, `status`).
- Section order and content: `Main2.dc.html`. Hero copy from `SiteBundle.copy.hero_*`; avatar from `images.home_profile`. Flagship = newest live project with `flagship: true`, else newest project. Featured = next two by date. Writing = latest three posts as `git log` lines (`shortHash(id)`, `kind` pill). Avatar caption `location`; Now line from `now` (hidden when null); fortune box cycles `fortunes` (random start, "↻ run again" advances; hidden when empty); proof strip from `awards`. Featured cards show `card_caption` under the image; no language bars (dropped in Task 2). Phone: v3/v3.2 rules — 76px avatar caption `MSc Bioinformatics / Porto · Homo sapiens`, prompt `whoami → rafael`, featured cards swipe (`scroll-snap`) with image/title/tags only, contact is title + four buttons.

- [ ] **Step 1: Write the failing tests:**
  - `hero text is in server HTML` — `request.get('/')` body contains `copy.hero_headline`.
  - `flagship falls back to newest project` — with no project flagged (fixture), the flagship block shows the newest title.
  - `no flagship and no projects` — `empty` fixture set: page renders, work, writing, proof and fortune sections hidden, genome browser shows only non-empty tracks, no error overlay.
  - `phone first screen holds name and both commands` — phone project: `h1` and both hero buttons have `boundingBox().y + height < 844`.
  - `featured swipes on phone` — the featured row has `scrollWidth > clientWidth` and `scroll-snap-type` containing `x`.
- [ ] **Step 2–4:** FAIL → build the sections → PASS.
- [ ] **Step 5: Commit** `feat(web): terminal home page`

### Task 8b: Site text in the CMS (nothing hard-coded)

Owner requirement (2026-12-04): "nothing should be hard coded, it should have CMS capabilities so we can edit it easily." Every user-visible word on the public site comes from Wagtail. Terminal punctuation that is styling (`$`, `##`, `[ ]`, `~/`, `→`, `·`) may stay in components; words may not.

**Files:**
- Create: `main/models.py` → new Wagtail setting `SiteText(BaseGenericSetting)` (separate from `SiteContent`, which keeps identity/contact/CV), its migration, admin panels in tabs (`TabbedInterface`: Home, Chrome, Work, Writing, About, Uses, Errors)
- Modify: `main/api.py` (bundle key `text`, plus `history`), `frontend/lib/types.ts`, `frontend/tests/e2e/fixtures/*/site.json`, every component in `frontend/components/{chrome,home,term}/` that renders words, `frontend/app/page.tsx`
- Test: `main/tests.py`, `frontend/tests/e2e/home.spec.ts`, `frontend/tests/e2e/chrome.spec.ts`

**Interfaces:**
- `SiteText` fields: one `CharField`/`TextField` per string, `blank=True`, **default = the board's current text**, so a fresh database renders the board exactly. Names are `<area>_<thing>`, e.g. `home_work_title`, `home_writing_title`, `home_writing_link`, `home_proof_label`, `home_contact_title`, `home_flagship_eyebrow`, `genome_caption`, `genome_hint`, `boot_lines` (TextField, one line per row; a line ending `[ ok ]` renders the ok marker), `footer_file`, `footer_encoding`, `footer_signoff`, `footer_fn_name`, `dock_label`, `species_name`, `species_authority`, `species_note`, `species_count`, `location_label` (falls back to `SiteContent.location`), `location_lat`, `location_lon` (DecimalField; the Portugal dot map places its pin from these), `rss_label`, `theme_label`. The implementer lists every string found in Tasks 3–8 components and gives each a field; the report includes the full list.
- `SiteText.history`: StreamField of `move` StructBlock(`years` Char 20, `title` Char 80, `body` RichText bold/italic/link) plus `history_title` (Char, default "From pipetting to pipelines, in three moves", with `history_highlight` Char default "in three moves"). Home renders the history section (board `Main2.dc.html` "history" block) from it; empty list → section hidden. Default value: the board's three moves.
- Hero buttons: use the existing `SiteContent.hero_cta_primary` / `hero_cta_secondary`, with a data migration that sets them to the board's commands (`cd ~/work`, `cat cv.pdf`) only where they still hold the old defaults ("View selected work", "Timeline & CV").
- Bundle: `text: {<field>: string}` (every SiteText scalar field, always present, defaults applied server-side), `history: {years, title, body_html}[]`, `history_title`, `history_highlight`. `location_lat/lon` as numbers or null.
- Frontend: `bundle.text.<field>` everywhere a word appears; when the bundle is unavailable (API down), components fall back to the same defaults from one `frontend/lib/text-defaults.ts` generated by hand from the model defaults (a unit test asserts its keys equal the fixture `text` keys, so the two cannot drift silently).

- [ ] **Step 1: Write the failing tests:**
  - `main/tests.py › test_site_text_defaults_in_bundle` — fresh DB: bundle `text.home_work_title == "Tools, atlases and analyses, mostly about checking things"`; every field present.
  - `› test_site_text_edits_flow_to_bundle` — set `home_writing_title = "notes"`; bundle shows it.
  - `› test_history_blocks_serialize` — two moves come back in order with `body_html`; empty → `[]`.
  - `› test_hero_cta_migration_only_replaces_old_defaults` — custom value kept; old default replaced.
  - e2e `home.spec.ts › copy comes from the CMS` — fixture with `text.home_work_title = "FIXTURE-WORK"` and `history` of one move: page shows "FIXTURE-WORK" and the move's title; `empty` set (history `[]`) hides the history section.
  - e2e `chrome.spec.ts › footer copy comes from the CMS` — fixture `footer_signoff = "FIXTURE-SIGNOFF"` appears.
  - unit `text-defaults.test.ts` — keys of `text-defaults.ts` equal keys of `fixtures/default/site.json › text`.
- [ ] **Step 2:** Run — FAIL.
- [ ] **Step 3:** Implement model, migration(s), panels, bundle, defaults file, component changes; add the history section to Home.
- [ ] **Step 4:** Run — PASS; full Django + Vitest + Playwright suites; `grep` the changed components for remaining English words in JSX text nodes and string literals rendered to users, and list any left with the reason (e.g. aria-only labels are also copy and must move too).
- [ ] **Step 5: Commit** `feat(cms): every public string editable in Site text`

**Rule for Tasks 9–12 (added with this task):** each page task adds its own strings as `SiteText` fields (with board defaults, a migration, the `text-defaults.ts` entry and fixture keys) in the same commit as the page. No page ships English words in components.

### Task 9: Work index and case study

**Files:**
- Create: `frontend/app/portfolio/page.tsx`, `frontend/components/views/WorkView.tsx`
- Modify: `frontend/components/views/ProjectView.tsx`
- Test: `frontend/tests/e2e/work.spec.ts`

**Interfaces:**
- Consumes: Task 2 fields; Task 4's `cover-<slug>` view-transition name; Task 6 `AsciiImage`, `Badge`.
- Work (`Work2.dc.html`): `$ ls ~/work → N projects`, filter chips from distinct `category` values ordered by count (`[x] --all`, `[ ] --<category>`; client state, `?category=` in the URL so a filtered view can be linked; projects with no category show only under `--all`), flagship plate, `g3` grid; phone: compact rows (108px thumb, title, tags), filters in one scrolling row.
- Case study (`Case2.dc.html`): README header: `status` badge then `badges` (planned ones dimmed), Role / Status (`status` · `status_note`) / Stack lines, hero = `cover_video` looping muted with `cover_image` poster and `cover_video_label` chip (falls back to the image, then to `AsciiImage` initials), `result_metric` as a `result` line when set, problem / built / result from `problem`/`approach`/`outcome`, body StreamField, every `section` block with `collapsed: true` renders as the technical toggle (title, summary, `[ Show ]`, content mounted but hidden until opened; `#hash` links into it open it), code blocks show `caption` as a figure line, Related = 3 projects sharing most tags (ties by date), swipe on phone. Phone drops Role/Status/Stack lines and figure captions.

- [ ] **Step 1: Write the failing tests:**
  - `filter narrows and is linkable` — click `--genomes`; URL has `?category=genomes`; every visible card has that category; reload keeps the filter.
  - `filter with no matches shows the ls message`
  - `unknown category in URL shows all` — `/portfolio?category=nope` → all cards, `--all` checked.
  - `technical section starts closed and opens` — a collapsed section's content is hidden, `[ Show ]` reveals it, `aria-expanded` flips.
  - `case hero falls back without video` — project without `cover_video` shows the cover image, no `<video>`.
  - `project without cover` — fixture project with no `cover_image`: card shows ASCII initials block, no `<img>` with empty `src`.
  - `card morphs into hero` — card image and case hero share the `cover-<slug>` view-transition name.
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
- Writing (`Writing2.dc.html`): kind filter (`All / Essays / TILs / Field notes`), year headers `tag v<year>`, rows with thumb, title, intro, `kind` pill coloured (essay `--nC`, til `--nA`, field-note `--nG`), `shortHash`, date, reading time. The Now aside reads `now` / `now_updated` (hidden when null); topics from tag names. Phone keeps the Now aside, hides the featured quote panel.
- Post (`Post2.dc.html`): typed title (intro rules apply), sidenotes from `notes` in the margin on desktop (hovering a ref highlights its note), `## footnotes` section on phone, `! note` callouts from `CalloutBlock`, "Part of the <project> story [open case-study]" card from `related_project` (hidden when null), minimap and READ status line on desktop.

- [ ] **Step 1: Write the failing unit tests:**
  ```ts
  expect(splitFootnotes('a[^1] b[^2]', 2).used).toEqual([1, 2]);
  expect(splitFootnotes('a[^3]', 2).html).toBe('a[^3]');
  expect(splitFootnotes('a[^1] again[^1]', 1).html.match(/id="ref-1"/g)?.length).toBe(1); // second use links, no duplicate id
  ```
- [ ] **Step 2: Write the failing e2e tests:** `empty blog shows the no-commits state` (`empty` set: `/blog` shows `fatal: your current branch has no commits yet`, the feed is valid with 0 items); `post without notes has no footnotes section`; `phone shows footnotes section, desktop shows sidenotes`; `kind filter on /blog` (`?kind=til` linkable); `RSS feed still valid` (`/blog/feed.xml` parses, item count unchanged).
- [ ] **Step 3–5:** FAIL → implement → PASS.
- [ ] **Step 6: Commit** `feat(web): writing index and post with sidenotes`

### Task 11: About page

**Files:**
- Create: `frontend/app/about/page.tsx`, `frontend/components/views/AboutView.tsx`
- Test: `frontend/tests/e2e/about.spec.ts`

**Interfaces:**
- Consumes: `SiteBundle` (`copy.about_*`, `images.about_profile`, `experience`, `education`, `skills`, `awards`, `about_extra`), Task 6 `Win`, `Badge`.
- Layout (`About2.dc.html`): hero columns, neofetch card (`neofetch` rows, then computed `Uptime: coding since <building_since>` and `Projects: <projects_count> shipped`), `git log --graph` timeline of experience then education, square skill chips grouped by `skills[].group` (computational, biology; empty group hidden), awards, a `~/ papers` section only when `has_research`, Uses teaser, CV button (existing `/resume/pdf` route; hidden when `cv_enabled` is false). Phone: photo max 200px, left-aligned.

- [ ] **Step 1: Write the failing tests:** `timeline lists experience newest first with "Present" for open-ended`; `papers section only with publications`; `neofetch appends computed rows`; `cv button hidden when CV disabled` (fixture); `metadata title is "About — Rafael Correia"`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat(web): about page`

### Task 12: Uses page

**Files:**
- Modify: `frontend/app/uses/page.tsx`, create `frontend/components/views/UsesView.tsx`
- Test: `frontend/tests/e2e/uses.spec.ts`

**Interfaces:**
- Consumes: Task 2 `UsesItem.projects`, `this_site`.
- Layout (`Uses2.dc.html`): one `environment.yml` window, "last updated · <uses.updated>" line (hidden when null); categories as `# -- <heading>` comments; each item `- name`, `# detail`, `→ project · project · This site`; project filter chips (`[x] All`, `[ ] <project>`) dim items not used by the chosen project (opacity .35, not removed, so the file keeps its shape); `?project=<slug>` linkable. Phone: one block per package (v3.1 Uses rules).

- [ ] **Step 1: Write the failing tests:** `filter dims unrelated items`; `item with no projects stays visible under All`; `empty category is not rendered`; `no items shows the empty environment` (`empty` set); `package count in the window title matches items`.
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

Same pipeline as today (`docker-publish.yml` builds `portfolio-frontend` and the backend from one commit). Run migrations from Task 2 before the new frontend goes live: the backend image must deploy first or together, because the frontend requests new Wagtail API fields and the old backend rejects them with 400, so an order mismatch breaks pages rather than degrading them. Use the Recreate strategy (or one replica) for the backend. Migrations are expand-only: `SiteContent.contact_headline`/`contact_note` stay as deprecated columns and a follow-up release drops them. **Content to enter, from audit 2** (the site works without it, but these are what make the design read as intended):
- Projects: `kind`, `category`, start `date` and `end_date` (genome browser), `role`, `status`; one `flagship`; card or cover images for the airway meta-analysis and AllerBiome.
- Career: `short_label` on the 3 education and 3 experience entries; `group` on the 12 skills.
- Awards: IJUP Best Poster and the Maria de Sousa scholarship (the board shows both; the site has 0 awards).
- Uses: the categories and items, with project links (currently empty).
- Site settings: `now`, a few `fortunes`, `neofetch` rows.
- Writing: at least the first post before the Writing link feels deliberate; until then the empty state carries it.
