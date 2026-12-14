"""Bring old body-block data up to the current blocks (cms/0024).

Used by that migration (on pages and their revisions) and by the content
importer, so bundles written for the old blocks still import. Idempotent:
current data passes through unchanged.

What changed:
- paragraph: no alignment (always left).
- heading: no level (the site sets it from where the heading sits).
- image: one `size` (column / small) instead of alignment, width % and
  corner radius; old keys (style, aspect, shadow…) dropped.
- quote: {text, attribution} instead of a bare string.
- embed: just the video and its caption (width, align, style dropped).
- spacer: removed (the site spaces blocks itself).
- section: no background.
- code: the "card" style looked like "default", so it is "default".
"""
from __future__ import annotations

import copy

IMAGE_KEYS = {"image", "caption", "size", "link_page", "link_url", "open_in_new",
              "alt_override", "decorative"}
EMBED_KEYS = {"url", "caption"}


def _image(value):
    v = dict(value or {})
    if "size" not in v:
        alignment = v.get("alignment") or "center"
        try:
            pct = int(v.get("width_pct") or 100)
        except (TypeError, ValueError):
            pct = 100
        # Full and Wide rendered at the column's width, like width 100%.
        v["size"] = "small" if alignment not in ("full", "wide") and pct < 100 else "column"
    return {k: val for k, val in v.items() if k in IMAGE_KEYS}


def upgrade_block(block):
    """One block dict ({"type", "value", "id"?}) -> upgraded dict, or None to drop."""
    if not isinstance(block, dict) or "type" not in block:
        return block
    kind, value = block["type"], block.get("value")
    out = dict(block)
    if kind == "spacer":
        return None
    if kind == "paragraph" and isinstance(value, dict):
        out["value"] = {k: v for k, v in value.items() if k != "alignment"}
    elif kind == "heading" and isinstance(value, dict):
        out["value"] = {k: v for k, v in value.items() if k != "level"}
    elif kind == "image" and isinstance(value, dict):
        out["value"] = _image(value)
    elif kind == "embed" and isinstance(value, dict):
        out["value"] = {k: v for k, v in value.items() if k in EMBED_KEYS}
    elif kind == "quote":
        if isinstance(value, str):
            out["value"] = {"text": value, "attribution": ""}
        elif isinstance(value, dict) and "quote" in value and "text" not in value:
            out["value"] = {"text": value["quote"], "attribution": value.get("attribution", "")}
    elif kind == "code" and isinstance(value, dict) and value.get("style") == "card":
        out["value"] = {**value, "style": "default"}
    elif kind == "section" and isinstance(value, dict):
        v = {k: val for k, val in value.items() if k != "background"}
        v["inner"] = upgrade_stream(v.get("inner") or [])
        out["value"] = v
    return out


def upgrade_stream(raw):
    """A list of blocks -> the upgraded list (a new list; the input is kept)."""
    out = []
    for block in copy.deepcopy(raw or []):
        new = upgrade_block(block)
        if new is not None:
            out.append(new)
    return out
