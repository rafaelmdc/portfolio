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
https://claude.ai/artifact/YSn6tYAayKnH6e7aBAbA5J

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
| `/_blob/fd832580c790da7cb18ff2f887b8f7cf` | `assets/portrait.jpg` |
| `/_blob/312d7ffc40c6c689929a4729978ca503` | `assets/comeni.jpg` |
| `/_blob/ad4c5fe9272a07ed006b3ee69d00f8e9` | `assets/portrait16.png` |
| `/_blob/516a4e2a482b7958375a75119b4b14cf` | `assets/portrait32.png` |
| `/_blob/cd46720812f804a932191cbd16a7eafb` | `assets/portrait64.png` |

`assets/portrait.ascii.txt` is the 72×36 ASCII rendering of the portrait
(ramp ` .:-=+*#%@`); it is already inlined in `Main2.dc.html` and
`Loading2.dc.html`, and is kept here as the source.

### Covers and thumbnails (`assets/covers/`)

`comeni.png` is the real cover from the live project page. The other project
covers and all `post-*.png` thumbnails are generated placeholders, drawn from
each project's subject, until real images are uploaded in the CMS.

| Old URL | File |
|---|---|
| `/_blob/c8d8c0153af5fd8bc1782f9a7e250375` | `assets/covers/comeni.png` |
| `/_blob/7a74102442bf1aaa3832c151df00b9dd` | `assets/covers/braidworks.png` |
| `/_blob/171f30c4972192369490d62c12efae60` | `assets/covers/paarta-paasta.png` |
| `/_blob/f5714fb164e8cf399a84d81275afb536` | `assets/covers/netsci-disease-spread.png` |
| `/_blob/3de816b5db71ffb113b6633b321192e0` | `assets/covers/cladewright.png` |
| `/_blob/dd1143894884c15e811e3d0dca84ebae` | `assets/covers/allerbiome.png` |
| `/_blob/e6fab591fbd173ac4e3ce56891931c74` | `assets/covers/airway-microbiome-meta-analysis.png` |
| `/_blob/283ce34315a3c4183cc2214f694f3e36` | `assets/covers/coimbra-neuroplasticity-ai.png` |
| `/_blob/02fae85d74e68ca7165ea9ced03c1238` | `assets/covers/post-metadata.png` |
| `/_blob/5d14dab35f1b909f90b37ee3c93273d6` | `assets/covers/post-polyq.png` |
| `/_blob/4b6cfddd47d61ec6a79cebb44514e635` | `assets/covers/post-taxonomy.png` |
| `/_blob/8f930d4b969c611f4f55bc3809b48361` | `assets/covers/post-vocab.png` |
| `/_blob/c3264126ab493c05e8fa3a6283ce3b35` | `assets/covers/post-bench.png` |
| `/_blob/cb467b1a8aa49342ad16e9f89b361be3` | `assets/covers/post-nextflow.png` |

## Rendering the board locally

`tools/render-support.js` is a minimal stand-in for the canvas runtime: it
expands `{{holes}}`, `<sc-for>`, `<sc-if>` and `<dc-import>` so the artboards
can be screenshotted outside claude.ai (no event handlers). To use it, copy
`project/*.dc.html` and the stylesheets into a folder, save the shim there as
`support.js`, put each image from `assets/` under `_blob/<old id>` (see the
tables above), serve the folder with `python3 -m http.server 8765`, and run
`node tools/screenshot.mjs Main2,Work2 1440` with Playwright installed.
