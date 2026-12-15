# Reading Polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make project and blog pages read well: justified, fully styled rich text; highlighted code; feature icons; a table block; framed sections; consistent buttons; git clone in the hero; a minimap that scrolls; an animated `%` bar.

**Architecture:** Backend changes are Wagtail block definitions in `cms/models.py` (+ one migration) and a new site-text key. Frontend changes live in the StreamField renderer, small pure helpers in `frontend/lib/` (unit-tested with vitest), and `frontend/app/globals.css`; behaviour is checked with Playwright against the mock-API fixtures.

**Tech Stack:** Django 5.2 / Wagtail 8.1, Next 16 (RSC), Tailwind 4, `shiki`, `lucide-react`, vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-15-reading-polish-design.md`

## Global Constraints

- Package manager: `pnpm@9.15.0` (`npx -y pnpm@9.15.0 add <pkg>` in `frontend/`).
- Highlighting runs on the server only; no highlighter JS shipped to the client.
- Every word that is not page content comes from site text (`main/site_text.py` list + `frontend/lib/text-defaults.ts` + all three e2e fixture `site.json` files — `text-defaults.test.ts` enforces parity).
- Stored data shape of existing blocks must not change (paragraph stays `{"text": html}`; features items gain an optional key only).
- Reduced motion: new animations sit behind `@media (prefers-reduced-motion: no-preference)` or the existing `@supports (animation-timeline…)` guards.
- Commands: Django `python manage.py test cms main`; frontend `pnpm test`, `pnpm lint`, `pnpm test:e2e` (set `PW_CHROMIUM` to `~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome` if Playwright's own build is missing).

## Review Focus

- An unknown or mistyped Lucide icon name already stored → the feature renders without an icon, never crashes the page (Task 4 test).
- A code block with `language: "text"` or a language Shiki lacks → plain, escaped code, no crash (Task 3 test).
- Code containing `<script>` / HTML → shown as text, not injected (Task 3 test).
- A table wider than a phone → scrolls inside its frame, page does not overflow sideways (Task 5 e2e, phone project).
- A collapsed section with no title and no summary → button reads the fallback label (Task 6 e2e).

---

### Task 1: Backend blocks — paragraph features, feature icon, table, site text

**Files:**
- Modify: `cms/models.py` (`AlignedParagraphBlock`, `FeatureItemBlock`, `BodyStream`, `SectionInnerStream`)
- Create: `cms/lucide_icons.txt` (one icon name per line), `frontend/scripts/lucide-names.mjs`
- Create: `cms/migrations/0027_reading_polish.py` (via `makemigrations`)
- Modify: `main/site_text.py` (+ help text entry), `frontend/lib/text-defaults.ts`, `frontend/tests/e2e/fixtures/{default,empty,edge}/site.json`
- Test: `cms/tests.py`

**Interfaces:**
- Produces API shapes:
  - paragraph: unchanged `{"text": html}`; html may now contain `h3`, `h4`, `blockquote`, `s`, `sup`, `sub`.
  - features item: `{"title", "description", "icon"}` where `icon` is `""` or a Lucide kebab-case name.
  - new block type `"table"`: `{"caption": str, "columns": [{"heading": str}], "rows": [[cell_html: str, …]]}`; cells are HTML strings (rich-text cells expanded via `expand_db_html`, plain-text cells HTML-escaped).
  - site text key `case_details`, default `"Details"` (label of a collapsed section with neither title nor summary).

- [ ] **Step 1: Write failing tests** in `cms/tests.py` (in `TerminalFieldsTests`, reuse `self.project` / `self.api`):
  - `test_paragraph_allows_headings_quotes_and_marks`: `AlignedParagraphBlock().child_blocks["text"].features` ⊇ `{"h3","h4","blockquote","strikethrough","superscript","subscript","bold","italic","code","hr"}`.
  - `test_feature_icon_is_validated`: `FeatureItemBlock().clean({"title":"t","description":"d","icon":"git-branch"})` passes; `icon="not-an-icon"` raises `StructBlockValidationError`; `icon=""` passes.
  - `test_feature_without_icon_keeps_its_shape`: existing `test_project_features_are_available_to_the_frontend` data still round-trips, each item gaining `"icon": ""`.
  - `test_table_block_api`: a project body with a `table` block (caption `"Runs"`, columns `Tool` (text) and `Notes` (rich text), one row `["STAR", "<p><b>fast</b></p>"]`) serves `{"caption":"Runs","columns":[{"heading":"Tool"},{"heading":"Notes"}],"rows":[["STAR","<p><b>fast</b></p>"]]}`; a text cell `"<x>"` is served as `"&lt;x&gt;"`.
  - `test_table_allowed_inside_sections`: `"table" in SectionInnerStream.base_blocks`.
- [ ] **Step 2: Run** `python manage.py test cms.tests.TerminalFieldsTests -v 2` → the five new tests FAIL.
- [ ] **Step 3: Implement.**
  - Paragraph features list: `["h3","h4","bold","italic","strikethrough","superscript","subscript","code","link","ol","ul","blockquote","hr"]`.
  - `frontend/scripts/lucide-names.mjs`: reads `lucide-react`'s exported icon names (after Task 3's dependency install — install `lucide-react` here instead if this task runs first), converts PascalCase → kebab-case, writes sorted unique names to `cms/lucide_icons.txt`. Add `"icons:sync": "node scripts/lucide-names.mjs"` to `frontend/package.json`.
  - `FeatureItemBlock.icon = blocks.CharBlock(required=False, max_length=60, help_text="Optional Lucide icon name, e.g. git-branch (lucide.dev/icons).")`; `clean()` rejects a non-empty name not in the set loaded once from `cms/lucide_icons.txt`.
  - `TableBlock(blocks.StructBlock)` with `caption = CharBlock(required=False)` and `table = TypedTableBlock([("text", CharBlock()), ("rich_text", SiteRichTextBlock(features=["bold","italic","link","code"]))])`; `get_api_representation` returns the shape above. Register as `table` in `SectionInnerStream` and `BodyStream`. `Meta: icon="table", label="Table"`.
  - Add `("case_details", "Details", False)` next to `case_show`, a help-text entry, and the same key/value in `text-defaults.ts` and the three fixtures.
  - `python manage.py makemigrations cms -n reading_polish` (plus `main` if site text needs one — follow whatever the existing site-text key additions did).
- [ ] **Step 4: Run** `python manage.py test cms main` → PASS; `cd frontend && pnpm test` → PASS.
- [ ] **Step 5: Commit** `feat(cms): richer paragraphs, feature icons, table block`.

### Task 2: Rich-text, prose and section styling

**Files:**
- Modify: `frontend/app/globals.css`, `frontend/components/streamfield/StreamField.tsx` (open section), `frontend/components/streamfield/Technical.tsx`, `frontend/components/views/ProjectView.tsx` (`Fact`/trio)
- Modify fixtures: `frontend/tests/e2e/fixtures/default/blog.json` (a paragraph containing `<b>`, `<code>`, `<s>`, `<h3>`, `<hr/>`), `projects.json` (an open section with title)
- Test: `frontend/tests/e2e/writing.spec.ts`, `frontend/tests/e2e/work.spec.ts`

**Interfaces:**
- Consumes: `case_details` (Task 1).
- Produces CSS classes: `.sf-section` (open section card: same border/background as `.card.tech`, padding `26px`, heading uses `.tech-title` size), `.trio[data-cols="1|2|3"]`.

- [ ] **Step 1: Write failing e2e tests:**
  - writing: `body paragraphs are justified and marks are styled` — `.prose .rich p` computed `text-align` is `justify`, `hyphens` is `auto`; `.prose .rich strong` computed `font-weight` ≥ `700` and `color` equals that of `h2` (ink); `.prose .rich code` has a non-transparent background; `.prose .rich hr` is visible.
  - writing: `quotes have one border` — `.prose figure blockquote` parent `figure` computed `border-left-width` is `0px`.
  - work: `open sections are framed` — the open section's wrapper has class `sf-section` and a 1px border.
  - work: `untitled collapsed section has a label` — the button's accessible name is `site.text.case_details` (+ show suffix).
  - work: `empty trio columns leave no gap` — with only `problem` set, `.trio` has `data-cols="1"` and grid template has one column.
- [ ] **Step 2: Run** `pnpm test:e2e writing work` → new tests FAIL.
- [ ] **Step 3: Implement.** Justify `.prose p, .prose .rich p, .prose li` with `hyphens: auto` (keep `text-align: start` for callouts' titles, captions, feature cards and tables). Style `.rich strong` (700, `var(--ink)`), `em`, `code` (surface bg, 1px border, 0.9em, padding `0 4px`), `s`, `sup/sub`, `hr` (1px dashed border), `blockquote`, `h3/h4`. Remove the quote block's Tailwind `border-l-[3px] border-peach pl-5` so only `.prose blockquote` draws the border. Open section → `<section className="sf-section">`. `Technical`: when no title and no summary, show `t.case_details` as title. `ProjectView` trio: render only non-empty `Fact`s, set `data-cols`, CSS `grid-template-columns: repeat(var(--cols), minmax(0,1fr))`.
- [ ] **Step 4: Run** the same e2e + `pnpm lint` → PASS. Take a screenshot of `/portfolio/comeni` and a post and eyeball them.
- [ ] **Step 5: Commit** `feat(frontend): justified, fully styled rich text; framed sections`.

### Task 3: Syntax highlighting with Shiki

**Files:**
- Create: `frontend/lib/highlight.ts`, `frontend/components/streamfield/CopyButton.tsx` (client)
- Modify: `frontend/components/streamfield/CodeBlock.tsx` (becomes an async server component), `frontend/app/globals.css`
- Test: `frontend/tests/unit/highlight.test.ts`, `frontend/tests/e2e/writing.spec.ts`

**Interfaces:**
- Produces: `highlight(code: string, lang: string): Promise<string>` — returns `<pre class="shiki">…</pre>` HTML using themes `{ light: "github-light", dark: "github-dark-dimmed" }` with `defaultColor: false` (CSS vars `--shiki-light`/`--shiki-dark`); unknown language or `"text"` → `lang: "text"`. Highlighter created once (module-level promise) with languages `python, bash, json, yaml, sql, javascript, html, css, r`.
- `CopyButton({ code }: { code: string })` — the existing copy UI and `useText()` strings.

- [ ] **Step 1: Write failing unit tests** (`highlight.test.ts`): `python` code `def f(): return 1` yields HTML containing `--shiki-light:` and a span whose text is `def`; `lang "text"` and `lang "cobol"` both resolve without throwing and contain the code text; code `<script>alert(1)</script>` appears as `&lt;script&gt;` and the output contains no `<script`.
- [ ] **Step 2: Run** `pnpm test highlight` → FAIL (module missing). Then `npx -y pnpm@9.15.0 add shiki`.
- [ ] **Step 3: Implement** `highlight.ts`; make `CodeBlock` `async`, render the header/frame as now, `dangerouslySetInnerHTML` the highlighted `<pre>`, and `<CopyButton code={code} />`. CSS: `.shiki span { color: var(--shiki-light) }`, under the site's dark theme selector `color: var(--shiki-dark)`; terminal style always dark; `.shiki` background transparent. If any client component imports `StreamField` (check `app/preview`), keep it server-rendered there or fall back to plain code — note it in the commit.
- [ ] **Step 4: Run** unit tests PASS; add e2e `code blocks are highlighted` (the fixture's bash block contains a span with a `style` containing `--shiki-light`) and run → PASS; `pnpm build` succeeds.
- [ ] **Step 5: Commit** `feat(frontend): server-side syntax highlighting`.

### Task 4: Feature icons

**Files:**
- Create: `frontend/components/streamfield/FeatureIcon.tsx`
- Modify: `StreamField.tsx` (`features` case), `globals.css`, `fixtures/default/projects.json` (one item `"icon": "git-branch"`, one `"icon": "nope"`), `frontend/tests/e2e/work.spec.ts`

**Interfaces:**
- Consumes: features item `icon` (Task 1).
- Produces: `FeatureIcon({ name }: { name: string })` — looks up `name` in `lucide-react`'s `icons` map (kebab → PascalCase), renders it `size={20} strokeWidth={1.75} aria-hidden`; returns `null` for `""` or unknown names.

- [ ] **Step 1: Write failing e2e** `features show their icons`: first feature card contains an `svg.lucide`; the card with `"nope"` has no svg and still shows its title.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** (`lucide-react` installed in Task 1). Icon sits above the title in `--primary`, inside a 36px square with a 1px border.
- [ ] **Step 4: Run** e2e → PASS; check `pnpm build` output that only used icons are bundled (named import via the `icons` map is acceptable since it is a server component).
- [ ] **Step 5: Commit** `feat(frontend): Lucide icons on features`.

### Task 5: Table block rendering

**Files:**
- Modify: `StreamField.tsx` (`table` case), `globals.css`, `fixtures/default/projects.json` (a table: caption, 4 columns, 3 rows, one long cell), `frontend/tests/e2e/work.spec.ts`, `frontend/tests/e2e/overflow.spec.ts` if it enumerates pages

**Interfaces:**
- Consumes: `table` API shape (Task 1).

- [ ] **Step 1: Write failing e2e** `tables render headers, rows and caption`: `table thead th` texts equal the fixture headings, `tbody tr` count is 3, `figcaption` is the caption; on the `phone` project, `document.documentElement.scrollWidth <= innerWidth` and the `.sf-table` wrapper has `overflow-x: auto`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement**: `<figure className="sf-table"><div className="sf-table-scroll"><table>…</table></div><figcaption className="meta">` with `th scope="col"`; cells via `dangerouslySetInnerHTML` (server already escaped/expanded). CSS: 1px `--border` frame, header row `--surface` + mono 600 13px, zebra rows, `text-align: start`.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(frontend): table block`.

### Task 6: Buttons and the git clone hero

**Files:**
- Create: `frontend/lib/stream.ts`
- Modify: `StreamField.tsx`, `ProjectView.tsx`, `globals.css`
- Test: `frontend/tests/unit/stream.test.ts`, `frontend/tests/e2e/work.spec.ts`; fixture: two consecutive button blocks in `projects.json`

**Interfaces:**
- Produces: `type ButtonRow = { type: "buttons"; id: string; items: StreamBlock[] }`; `groupButtons(blocks: StreamBlock[]): (StreamBlock | ButtonRow)[]` — consecutive `button` blocks collapse into one `ButtonRow` with the first block's id; a single button is also a row; order otherwise preserved.

- [ ] **Step 1: Write failing tests**: unit — `[p, b1, b2, p, b3]` → `[p, {buttons:[b1,b2]}, p, {buttons:[b3]}]` with ids `b1.id`, `b3.id`; `[]` → `[]`. e2e — the two fixture buttons share one `.sf-btns` row (same `offsetTop`); comeni's `git clone comeni` link is inside `.case-intro`, and `.case-end` no longer exists; a project fixture without `github_url` shows no clone link.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** `StreamField` maps over `groupButtons(blocks)` rendering a `ButtonRow` as `<div className="sf-btns">` (flex, wrap, gap 12px, margin-block 1.6em). Buttons: `.btn` keeps the primary fill but drops the brackets (`content: none`), gains `transition: background .15s, transform .15s` and `translateY(-1px)` on hover; `.btn-ghost` becomes outline that fills with `color-mix(in srgb, var(--primary) 10%, transparent)` on hover; brackets stay only on `.sf-btn-link`/link-style and the case `[ cd .. ]`. Keep the collapsed section's toggle as is. Move the `case_clone` / `case_live` links into `.case-intro` under the `<dl>` as `<div className="case-cmds">`, delete the `case-end` section.
- [ ] **Step 4: Run** unit + e2e → PASS; screenshot comeni and a post; check the post's "open case-study" button matches the new style.
- [ ] **Step 5: Commit** `feat(frontend): consistent buttons; git clone in the project hero`.

### Task 7: Minimap scrolls; `%` bar animates and appears on projects

**Files:**
- Create: `frontend/lib/minimap.ts`
- Modify: `frontend/components/term/Minimap.tsx`, `frontend/components/views/ProjectView.tsx`, `globals.css`, site text (`project_status_mode`, `project_status_path` default `"work/{slug}/README.md"` — follow the `post_status_*` keys; all four places from Task 1)
- Test: `frontend/tests/unit/minimap.test.ts`, `frontend/tests/e2e/chrome.spec.ts`

**Interfaces:**
- Produces: `scrollFor(pointerY: number, barsTop: number, barsHeight: number, frameFrac: number, maxScroll: number): number` — centres the frame on the pointer: `clamp((pointerY - barsTop) / barsHeight - frameFrac / 2, 0, 1 - frameFrac) / (1 - frameFrac) * maxScroll`, `frameFrac = 0.22` (matches `.vp` height), returns 0 when `maxScroll <= 0`.

- [ ] **Step 1: Write failing tests**: unit — top of bars → 0; bottom → `maxScroll`; middle (`pointerY = barsTop + barsHeight/2`) → `maxScroll/2`; `maxScroll 0` → 0. e2e (desktop, a long post) — clicking the lower part of `.mm-bars` raises `scrollY`; dragging `.vp` down 40px raises `scrollY` further; project pages show `.pagebar` with the slug.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** Minimap: `pointerdown` on `.mm-bars` → `window.scrollTo({ top: scrollFor(...), behavior: "instant" })`, `setPointerCapture`, follow `pointermove` until `pointerup`; cursor `pointer`, `.vp` `cursor: grab`/`grabbing`; still `aria-hidden` (decorative; keyboard users scroll normally). PageBar: replace `railaway` on `.pagebar` with `@keyframes barslide { to { transform: translateY(100%); opacity: 0; } }` on the same scroll timeline/range (reverses naturally on scroll up); add `<PageBar>` to `ProjectView`.
- [ ] **Step 4: Run** unit + e2e + `pnpm test:e2e reduced-motion` → PASS.
- [ ] **Step 5: Commit** `feat(frontend): VS Code-style minimap scrolling; sliding status bar`.

### Task 8: Full verification

- [ ] `python manage.py test cms main`, `cd frontend && pnpm lint && pnpm test && pnpm build && pnpm test:e2e` → all PASS.
- [ ] Screenshots of `/portfolio/comeni` and a post at 1440px and phone width, light and dark; compare with the "before" shots.
- [ ] Commit any fixture/test touch-ups.
