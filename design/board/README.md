# Design board — portfolio revamp

The source of the design canvas used to plan the site's next look. Every page of
the site is drawn twice:

- **Before** (`*.dc.html`, `marginalia.css`) — Marginalia, finished: the current
  design with the type scale fixed, real content, margin notes and figure plates.
- **After** (`*2.dc.html`, `v2.css`) — the chosen direction: **full terminal**.
  JetBrains Mono throughout, tmux status bar as the nav, vim status line as the
  footer, `[ command ]` buttons, `## ` headings, IGV nucleotide colours
  (A green · C blue · G orange · T red) and the violet accent.

Live canvas (owner's account at the time of writing):
https://claude.ai/artifact/DqUrLfa8ZdxjwSbuvnnVVp

## What the after row settles

| Area | Decision |
|---|---|
| Signature | Career as a **genome browser** on Home: year ruler, tracks for education, research, awards, projects; click a feature for its details (from the CV snippets) |
| Hero | Boot sequence (`[ OK ] Loaded genome rafael.v2026`) on first visit, then the portrait arrives as **ASCII** and resolves into the photo |
| Images | ASCII only on the hero portrait, once per session. Every other image: **progressive pixels** (16 → 32 → 64 → full) built from the existing LQIP. No curl bar, no ASCII on hover — one signature moment, everything else quiet |
| Motion | Headings type in on scroll, genome-browser features load left to right, panes scan in. All scroll-driven (`animation-timeline`), all off under `prefers-reduced-motion` |
| Navigation | Separate routes stay. Transitions via the View Transitions API: `clear` then type for every route, the tmux active-window block slides, project card morphs into the case hero. See `Transitions2.dc.html` for the CSS |
| Blog | VS Code-style minimap with a sliding viewport, and a vim status line pinned to the bottom with a live `%` |
| Conventions | Section labels as shell paths (`~/work`), FASTA headers on projects, language bars, writing as `git log`, About as `neofetch`, Uses as `environment.yml`, margin notes as `// comments`, footer ends on `:wq` and a TAG stop codon |

Sample content on the board (blog posts, commit hashes, margin-note wording,
useless facts) is illustrative; real copy comes from the CMS.

## The phone layout (own design, not a squeezed desktop)

All in `v2.css` under "v3", as container queries at ≤640px, plus a few `m-only` / `d-only` blocks in the pages:

| Area | Phone decision |
|---|---|
| Navigation | tmux tabs move to a fixed bottom bar in thumb reach; the top shows `[rafael] ~/page` and the clock |
| Hero | portrait shrinks to a 76px avatar that still does the ASCII-to-photo resolve, so name, line and commands fit the first screen |
| Genome browser | a vertical track list, one line per feature with a mini span bar |
| Projects | Home's featured pair and the case study's related row swipe; Work becomes compact rows (thumbnail, title, tags), README stays on the case study |
| Filters, awards | single horizontal rows instead of wrapping |
| Margin notes | decorative ones hidden; Post's become a footnotes section; Writing keeps its Now card |
| Footer | two lines of links; the bottom bar replaces the vim status line |
| Uses | each package is a short block: name, comment, projects |

Phone artboards exist for every page (`*Phone2.dc.html`).

## Layout

```
project/
  canvas.json         board index: frame positions, row titles
  marginalia.css      before-row tokens and components
  v2.css              after-row theme (layers v2 → v2.4, appended in order)
  *.dc.html           before artboards: Main, Work, Case, Writing, Post, About, Uses,
                      HomePhone, CasePhone, Nav, Footer, Figure
  *2.dc.html          after artboards: the same, plus Transitions2 and Loading2
assets/               every image the artboards use, plus the ASCII source
```

The `.dc.html` files are Design Component pages: they need the canvas runtime
(`support.js`), so they do not open on their own in a browser.

## Restoring the board on another account

Image references in the artboards are account-scoped `/_blob/<id>` URLs. To
rebuild the canvas elsewhere:

1. Create a new canvas from the Design artifact type.
2. Upload the files in `assets/` to it as assets; each upload returns a new
   `/_blob/<id>` URL.
3. Replace the old ids below with the new ones across `project/*.dc.html`.
4. Publish everything in `project/` under the same paths (`project/<file>`).

| Old URL | File |
|---|---|
| `/_blob/621c215da10c68eee4f8d796d59ae563` | `assets/portrait.jpg` |
| `/_blob/ba09fb585aa404b9787439bbde3ef990` | `assets/comeni.jpg` |
| `/_blob/ed0d4a8e42d06d1df751cc30313a39bc` | `assets/portrait16.png` |
| `/_blob/1a1004a986c6bc7f93b6b12967e65ac6` | `assets/portrait32.png` |
| `/_blob/0a8ca4ced0899698043672ad6fe502f1` | `assets/portrait64.png` |

`assets/portrait.ascii.txt` is the 72×36 ASCII rendering of the portrait
(ramp ` .:-=+*#%@`); it is already inlined in `Main2.dc.html` and
`Loading2.dc.html`, and is kept here as the source.

### Covers and thumbnails (`assets/covers/`)

`comeni.png` is the real cover from the live project page. The other project
covers and all `post-*.png` thumbnails are generated placeholders, drawn from
each project's subject, until real images are uploaded in the CMS.

| Old URL | File |
|---|---|
| `/_blob/d5c995113d045ee6fb45f9d84779e897` | `assets/covers/comeni.png` |
| `/_blob/f098ec7f57a0353991a24df09bdca092` | `assets/covers/braidworks.png` |
| `/_blob/672b67f42e474dff45e0264c0c594486` | `assets/covers/paarta-paasta.png` |
| `/_blob/46bb94b6eab6d812425cfdd24a43761e` | `assets/covers/netsci-disease-spread.png` |
| `/_blob/5f1d6a348afc77d9daf8a0f7e621a161` | `assets/covers/cladewright.png` |
| `/_blob/fbf604129d476c0be8261191c94c2d20` | `assets/covers/allerbiome.png` |
| `/_blob/1808e0daa16ff0dbc6289d551b402233` | `assets/covers/airway-microbiome-meta-analysis.png` |
| `/_blob/a646ee62e94855800f9591c610aa89e0` | `assets/covers/coimbra-neuroplasticity-ai.png` |
| `/_blob/d7cbec5875b3e1ecee69126039a3b38c` | `assets/covers/post-metadata.png` |
| `/_blob/4ae66ce8161642cb84da461fa1c1e8ea` | `assets/covers/post-polyq.png` |
| `/_blob/32765fa3aceca5756cfffdc46b21114e` | `assets/covers/post-taxonomy.png` |
| `/_blob/cbbf34ad6e906d92ef0c7a385889397f` | `assets/covers/post-vocab.png` |
| `/_blob/c8c495b4c0f03bfd24492483187d9318` | `assets/covers/post-bench.png` |
| `/_blob/6be98a1e25003bc187bcb654d155adc2` | `assets/covers/post-nextflow.png` |

## Rendering the board locally

`tools/render-support.js` is a minimal stand-in for the canvas runtime: it
expands `{{holes}}`, `<sc-for>`, `<sc-if>` and `<dc-import>` so the artboards
can be screenshotted outside claude.ai (no event handlers). To use it, copy
`project/*.dc.html` and the stylesheets into a folder, save the shim there as
`support.js`, put each image from `assets/` under `_blob/<old id>` (see the
tables above), serve the folder with `python3 -m http.server 8765`, and run
`node tools/screenshot.mjs Main2,Work2 1440` with Playwright installed.
