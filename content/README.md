# Content sync — Wagtail pages in / out

Portfolio projects and blog posts can round-trip out of Wagtail and back, so
page copy can be scaffolded/edited outside the CMS (e.g. by Claude) and then
polished in the Wagtail editor. There are two ways to do it.

## 1. Content bundle (recommended — server-side, includes images)

A single `.zip` holding every page **plus its image and document files**.
Works entirely through the running server — no shell access to the pod needed.

**In the Wagtail admin:** open **Content bundle** in the left menu.
- **Download** → `portfolio-content-<date>.zip`
- edit the JSON inside (or hand it to Claude), keep/add image files
- **Upload** it back → pages are imported as **drafts** (tick the box to publish)

Bundle layout:

```
manifest.json
pages/<type>/<slug>.json     # one file per page (schema below)
images/<hash>.<ext>          # referenced image originals
documents/<hash>.<ext>       # referenced document originals
```

Image/document references in the page JSON carry a `"$file"` pointer to the
bundled original. On import, an asset is **reused** if one with the same title
already exists, otherwise it's **created** from the bundled bytes — so a bundle
imported into an empty database rebuilds the images too.

CLI / scripting equivalents (e.g. via `kubectl exec`):

```sh
python manage.py export_bundle -o content-bundle.zip     # or: make bundle-export
python manage.py import_bundle content-bundle.zip        # or: make bundle-import
python manage.py import_bundle content-bundle.zip --publish
```

## 2. Plain JSON files under content/ (text only, no images)

Handy for pure-text edits in the repo. Files live in `content/{portfolio,blog}/`.
Chooser references resolve against images **already in the DB** — this path does
*not* move image bytes (use the bundle for that).

```sh
make content-export    # Wagtail → content/{portfolio,blog}/<slug>.json
make content-import     # files → Wagtail, as DRAFTS (upsert by slug)
make content-publish    # same, but publishes immediately
```

(The `make` targets run inside the dev compose stack. `content-export` chowns
the files back to your host user, since the container writes them as root.)

## Import semantics (both paths)

- Pages are matched by **slug** (the filename is just convention).
- New pages are created as unpublished drafts under the index page; existing
  pages get a new draft revision — **the live site never changes on import**
  unless you publish.
- Export reflects the **latest revision** (what the editor shows), so
  unpublished Wagtail edits survive the round trip.
- Nothing is ever deleted; a field that is missing or `null` in the file is
  left unchanged on existing pages.

## Page JSON format

One JSON object per page. Minimal portfolio scaffold:

```json
{
  "type": "portfolio",
  "title": "My Pipeline",
  "slug": "my-pipeline",
  "subtitle": "Short one-liner shown under the title",
  "date": "2026-07-01",
  "result_metric": "3.2× faster variant calls",
  "tech_stack": "Nextflow, Python, Postgres",
  "problem": "<p>The challenge / context.</p>",
  "approach": "<p>How it was tackled.</p>",
  "outcome": "<p>The result / impact.</p>",
  "external_url": "",
  "github_url": "https://github.com/rafaelmdc/…",
  "tags": ["bioinformatics", "pipelines"],
  "cover_image": null,
  "card_image": null,
  "body": [
    {"type": "heading", "value": {"level": "h2", "text": "Overview"}},
    {"type": "paragraph", "value": {"text": "<p>Rich text…</p>", "alignment": "justify"}},
    {"type": "code", "value": {"title": "run.sh", "language": "bash", "style": "default", "code": "nextflow run main.nf"}}
  ]
}
```

Blog posts use `"type": "blog"` with `intro`, `featured`,
`reading_time_minutes`, `hero_image`, `hero_caption`, `card_image` and a
required `date`.

- `problem` / `approach` / `outcome` and rich-text block values are Wagtail
  rich-text HTML (`<p>`, `<b>`, `<i>`, `<a>`, `<ol>`, `<ul>`, …).
- `body` is the StreamField in its native JSON form — any block the editor
  supports (heading, paragraph, image, quote, embed, callout, code, button,
  divider, spacer, gallery, section, pdfs) round-trips losslessly. Block
  `id`s are assigned by Wagtail; omit them in hand-written scaffolds.
- Image/document references look like
  `{"$image": "Pipeline diagram", "$id": 3, "$file": "images/ab12….png"}`.
  On import they resolve by id → title → bundled `$file`. In a plain
  `content/` file (no bundle) just use `{"$image": "Pipeline diagram"}` and
  make sure that image already exists in Wagtail, or leave `null` and attach
  it in the editor.
