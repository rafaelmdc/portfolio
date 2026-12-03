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
