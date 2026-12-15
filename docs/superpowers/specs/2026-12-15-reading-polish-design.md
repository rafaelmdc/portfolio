# Reading polish: blocks, buttons, scroll chrome

Date: 2026-12-15 · Size: small change (many items), one branch `feat/reading-polish`.

## Why

Found while actually using the site: project and blog pages read rough. Text
is ragged, rich-text formatting barely shows, code has no colour, buttons float
in odd places, and the reading chrome (minimap, `%` bar) is static or abrupt.

## Goals

1. **Justified body text** in posts and project pages (`.prose p`, `.prose .rich`), with `hyphens: auto`.
2. **Paragraph block does what an editor expects**: style `strong`, `em`, inline `code`, `hr`, `s`, `sup`/`sub`, `blockquote`, `h3`/`h4` in `.rich`; add `h3`, `h4`, `blockquote`, `strikethrough`, `superscript`, `subscript` to the paragraph's Draftail features.
3. **Feature icons**: optional `icon` (Lucide name, kebab-case) on `FeatureItemBlock`, validated against a list of known names; rendered with `lucide-react`.
4. **Syntax highlighting**: Shiki, server-side, dual light/dark theme via CSS vars; the copy button stays a client island.
5. **Open sections** get the same card frame as collapsed ones; a collapsed section with no title shows a fallback label instead of an empty card.
6. **Table block**: Wagtail `TypedTableBlock` (text/rich-text columns), optional caption; rendered framed, scrollable on phones.
7. **Buttons**: one consistent look — outline that fills on hover; primary stays filled; brackets only for the link-style. Consecutive button blocks group into a row; even vertical spacing.
8. **git clone in the hero**: shown in the README pane under the front matter when `github_url` exists (plus the live link); removed from the page end.
9. **Minimap scrolls like VS Code**: click jumps, dragging the viewport frame scrolls.
10. **`%` bar animates**: slides down + fades as the footer arrives and back up on scroll up; also shown on project pages.

Also fix: the doubled quote border in posts; empty trio columns leaving a gap.

## Non-goals

No redesign of the site's terminal look; no new page types; no client-side highlighter.

## Approaches (chosen)

- Highlighting: **Shiki** (chosen; zero client JS, accurate grammars) vs highlight.js (smaller, client-side, weaker).
- Icons: **lucide-react + typed name field with validation** (chosen) vs a 1,500-entry dropdown (unusable) vs inline SVG copies (maintenance).
- Table: **Wagtail TypedTableBlock** (chosen; native, typed headers/rows) vs contrib TableBlock (handsontable JS, untyped).

## Left to the builder

Exact spacing values, Shiki theme pair matching the palette, fallback label text (added to site text defaults).
