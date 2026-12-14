"""
Serialisation helpers for the export_content / import_content commands.

Pages round-trip through JSON files under content/ so page copy can be
generated or edited outside Wagtail (e.g. by an LLM or a script) and then
imported back as draft revisions. StreamField bodies are stored in their
native JSON form, except that image/document chooser values are replaced by
portable references — {"$image": "<title>", "$id": <pk>} — so files remain
meaningful across databases and can be written by hand without knowing pks.

On import, references resolve by pk first (exact same-DB round trip), then by
title; unresolvable references become null with a warning rather than failing
the whole import.
"""
from __future__ import annotations

import json

from wagtail import blocks
from wagtail.documents import get_document_model
from wagtail.documents.blocks import DocumentChooserBlock
from wagtail.images import get_image_model
from wagtail.images.blocks import ImageChooserBlock
from wagtail.models import Page

from cms.block_upgrade import upgrade_stream


class RefResolver:
    """Translate chooser values between DB pks and portable title refs."""

    def __init__(self, direction, warn=None, file_sink=None, file_source=None):
        assert direction in ("export", "import")
        self.direction = direction
        self.warn = warn or (lambda msg: None)
        self._images = get_image_model()
        self._documents = get_document_model()
        # Optional hooks for bundling the underlying files (see content_bundle):
        #   file_sink(key, obj)   -> dict merged into the ref on export
        #   file_source(key, ref) -> pk of a newly created object on import
        self.file_sink = file_sink
        self.file_source = file_source

    # -- generic machinery ---------------------------------------------------

    def _to_ref(self, model, key, pk):
        if pk is None:
            return None
        obj = model.objects.filter(pk=pk).first()
        if obj is None:
            self.warn(f"{key} pk={pk} no longer exists; exporting as null")
            return None
        ref = {f"${key}": obj.title, "$id": obj.pk}
        if self.file_sink:
            ref.update(self.file_sink(key, obj) or {})
        return ref

    def _to_pk(self, model, key, ref):
        if ref is None:
            return None
        if isinstance(ref, int):  # raw pk is accepted too
            ref = {"$id": ref, f"${key}": ""}
        pk, title = ref.get("$id"), ref.get(f"${key}")
        if pk and model.objects.filter(pk=pk).exists():
            return pk
        if title:
            obj = model.objects.filter(title=title).order_by("pk").first()
            if obj:
                return obj.pk
        if self.file_source:  # not in DB — create it from the bundled file
            created = self.file_source(key, ref)
            if created:
                return created
        self.warn(f"could not resolve {key} reference {ref!r}; using null")
        return None

    # -- per-type entry points -----------------------------------------------

    def image(self, value):
        if self.direction == "export":
            return self._to_ref(self._images, "image", value)
        return self._to_pk(self._images, "image", value)

    def document(self, value):
        if self.direction == "export":
            return self._to_ref(self._documents, "document", value)
        return self._to_pk(self._documents, "document", value)

    def page(self, value):
        """A page chooser in a block: {"slug", "type"} in files, a pk in the
        DB. Slugs are only unique among siblings (a post and a project can
        share one), so the type picks between them; a file without it (older
        bundles) takes the first page with that slug."""
        if value is None:
            return None
        if self.direction == "export":
            page = Page.objects.filter(pk=value).select_related("content_type").first()
            if page is None:
                return None
            ct = page.content_type
            return {"slug": page.slug, "type": f"{ct.app_label}.{ct.model}"}
        slug = value.get("slug") if isinstance(value, dict) else None
        pages = Page.objects.filter(slug=slug).order_by("pk")
        kind = value.get("type") if isinstance(value, dict) else None
        if kind and "." in kind:
            app_label, model = kind.lower().split(".", 1)
            pages = pages.filter(content_type__app_label=app_label, content_type__model=model)
        page = pages.first() if slug else None
        if slug and page is None:
            self.warn(f"page {slug!r} not found; the link imports empty")
        return page.pk if page else None


def transform_stream(stream_block, raw, resolver):
    """Walk raw StreamField JSON guided by the block definitions, translating
    chooser values via the resolver. Unknown block types pass through as-is."""
    out = []
    for child in raw or []:
        if not isinstance(child, dict) or "type" not in child:
            continue
        block_def = stream_block.child_blocks.get(child["type"])
        item = {
            "type": child["type"],
            "value": transform_value(block_def, child.get("value"), resolver),
        }
        if child.get("id"):
            item["id"] = child["id"]
        out.append(item)
    return out


def transform_value(block_def, value, resolver):
    if block_def is None:
        return value
    if isinstance(block_def, blocks.StreamBlock):
        return transform_stream(block_def, value, resolver)
    if isinstance(block_def, blocks.StructBlock):
        if not isinstance(value, dict):
            return value
        return {
            k: transform_value(block_def.child_blocks.get(k), v, resolver)
            for k, v in value.items()
        }
    if isinstance(block_def, blocks.ListBlock):
        result = []
        for item in value or []:
            if isinstance(item, dict) and item.get("type") == "item":
                new = {
                    "type": "item",
                    "value": transform_value(
                        block_def.child_block, item.get("value"), resolver
                    ),
                }
                if item.get("id"):
                    new["id"] = item["id"]
                result.append(new)
            else:  # legacy plain-list format
                result.append(transform_value(block_def.child_block, item, resolver))
        return result
    if isinstance(block_def, blocks.PageChooserBlock):
        return resolver.page(value)
    if isinstance(block_def, ImageChooserBlock):
        return resolver.image(value)
    if isinstance(block_def, DocumentChooserBlock):
        return resolver.document(value)
    return value


# ---------------------------------------------------------------------------
# Page-type specs: which fields round-trip, and how.
# ---------------------------------------------------------------------------

PORTFOLIO_FIELDS = [
    "subtitle", "result_metric",
    "problem", "approach", "outcome",
    "external_url", "github_url",
    "kind", "status", "status_note", "role", "flagship",
    "card_caption", "cover_video_label",
]

BLOG_FIELDS = [
    "intro", "featured", "reading_time_minutes", "hero_caption", "kind",
]

PAGE_SPECS = {
    "portfolio": {
        "fields": PORTFOLIO_FIELDS,
        "date_fields": ["date", "end_date"],
        "image_fields": ["cover_image", "card_image"],
        "document_fields": ["cover_video"],
        "stream_fields": ["badges"],
    },
    "blog": {
        "fields": BLOG_FIELDS,
        "date_fields": ["date"],
        "image_fields": ["hero_image", "card_image"],
        "stream_fields": ["notes"],
        "page_fields": ["related_project"],
    },
}


def page_to_dict(page, page_type, resolver=None):
    """Serialise a page (typically get_latest_revision_as_object) to a dict.

    Pass a bundle-aware resolver (file_sink set) to also collect image/document
    file bytes; otherwise chooser values export as title/id refs only.
    """
    spec = PAGE_SPECS[page_type]
    resolver = resolver or RefResolver("export")
    body_block = type(page)._meta.get_field("body").stream_block

    data = {
        "type": page_type,
        "title": page.title,
        "slug": page.slug,
        "live": page.live,
        "seo_title": page.seo_title,
        "search_description": page.search_description,
    }
    for f in spec["fields"]:
        data[f] = getattr(page, f)
    for f in spec["date_fields"]:
        v = getattr(page, f)
        data[f] = v.isoformat() if v else None
    for f in spec["image_fields"]:
        img = getattr(page, f)
        data[f] = resolver.image(img.pk) if img else None
    for f in spec.get("document_fields", []):
        doc = getattr(page, f)
        data[f] = resolver.document(doc.pk) if doc else None
    for f in spec.get("page_fields", []):
        target = getattr(page, f)
        data[f] = {"slug": target.slug} if target else None
    for f in spec.get("stream_fields", []):
        data[f] = transform_stream(
            type(page)._meta.get_field(f).stream_block, getattr(page, f).raw_data, resolver
        )
    if page_type == "portfolio":
        # The tech chips as one list (/uses items first); importing it links
        # the /uses items again and keeps the rest as Other tech.
        data["tech_stack"] = ", ".join(page.tech_list)
        data["category"] = page.category.name if page.category_id else ""
    data["tags"] = sorted(t.name for t in page.tags.all())
    data["body"] = transform_stream(body_block, page.body.raw_data, resolver)
    return data


def apply_dict_to_page(page, data, warn, resolver=None):
    """Copy file data onto a (specific) page instance. Does not save.

    Pass a bundle-aware resolver (file_source set) to create images/documents
    from bundled file bytes when they are not already in the DB.
    """
    page_type = data["type"]
    spec = PAGE_SPECS[page_type]
    resolver = resolver or RefResolver("import", warn=warn)
    body_block = type(page)._meta.get_field("body").stream_block

    page.title = data["title"]
    page.seo_title = data.get("seo_title") or ""
    page.search_description = data.get("search_description") or ""
    for f in spec["fields"]:
        if f in data and data[f] is not None:
            setattr(page, f, data[f])
    for f in spec["date_fields"]:
        if f in data:
            setattr(page, f, data[f] or None)
    for f in spec["image_fields"]:
        if f in data:
            setattr(page, f + "_id", resolver.image(data[f]))
    for f in spec.get("document_fields", []):
        if f in data:
            setattr(page, f + "_id", resolver.document(data[f]))
    for f in spec.get("page_fields", []):
        if f in data:
            setattr(page, f + "_id", _page_by_slug(page, f, data[f], warn))
    for f in spec.get("stream_fields", []):
        if f in data:
            block = type(page)._meta.get_field(f).stream_block
            setattr(page, f, json.dumps(transform_stream(block, data[f], resolver)))
    if page_type == "portfolio":
        from cms.models import ProjectCategory

        if "category" in data:
            page.category = ProjectCategory.named(data["category"])
        if "tech_stack" in data or "other_tech" in data:
            # Linked to /uses once the page is saved (see link_tech).
            page._pending_tech = data.get("tech_stack") or data.get("other_tech") or ""
    if "tags" in data:
        page.tags.set(data["tags"] or [])
    if "body" in data:
        # Files written for older blocks (spacers, image widths…) still import.
        page.body = json.dumps(
            transform_stream(body_block, upgrade_stream(data["body"]), resolver)
        )
    return page


def _page_by_slug(page, field, ref, warn):
    """Resolve a {"slug": ...} page reference; a missing target imports as null."""
    slug = (ref or {}).get("slug") if isinstance(ref, dict) else None
    if not slug:
        return None
    target_model = type(page)._meta.get_field(field).related_model
    target = target_model.objects.filter(slug=slug).first()
    if target is None:
        warn(f"{field} {slug!r} not found; using null")
        return None
    return target.pk


def page_models():
    """slug -> (page model, index/parent model). Imported lazily to avoid any
    import-time coupling to the models module."""
    from cms.models import (
        BlogIndexPage, BlogPage, PortfolioIndexPage, PortfolioProjectPage,
    )
    return {
        "portfolio": (PortfolioProjectPage, PortfolioIndexPage),
        "blog": (BlogPage, BlogIndexPage),
    }


def validate_page_data(data):
    """Raise ValueError if a page dict can't be imported. Returns its type."""
    page_type = data.get("type")
    if page_type not in page_models():
        raise ValueError(
            f"unknown page type {page_type!r} (expected one of "
            f"{', '.join(page_models())})"
        )
    for key in ("title", "slug"):
        if not data.get(key):
            raise ValueError(f"missing required field {key!r}")
    if page_type == "blog" and not data.get("date"):
        raise ValueError("blog posts require a 'date' (YYYY-MM-DD)")
    # Text longer than its database column would crash the save with a raw
    # database error; say which field and by how much instead.
    model = page_models()[page_type][0]
    for key, value in data.items():
        try:
            field = model._meta.get_field(key)
        except Exception:
            continue
        limit = getattr(field, "max_length", None)
        if limit and isinstance(value, str) and len(value) > limit:
            raise ValueError(
                f"{key!r} is {len(value)} characters; the limit is {limit} "
                f"(shorten it by {len(value) - limit})"
            )
    # The category is a link to a named category now, so the loop above
    # can't see its length: check the name it would create.
    if page_type == "portfolio" and isinstance(data.get("category"), str):
        from cms.models import ProjectCategory

        name, limit = data["category"].strip(), ProjectCategory._meta.get_field("name").max_length
        if len(name) > limit:
            raise ValueError(
                f"'category' is {len(name)} characters; the limit is {limit} "
                f"(shorten it by {len(name) - limit})"
            )
    return page_type


def upsert_page(data, publish, warn, resolver=None):
    """Create or update a page from a data dict, as a new revision.

    New pages are created unpublished under the matching index page; existing
    pages (matched by slug) get a fresh draft revision. Never deletes.
    Returns (page, created). Raises ValueError on bad data.
    """
    page_type = validate_page_data(data)
    model, index_model = page_models()[page_type]

    existing = model.objects.filter(slug=data["slug"]).first()
    creating = existing is None
    if creating:
        parent = index_model.objects.first()
        if parent is None:
            raise ValueError(
                f"no {index_model.__name__} exists to create the page under"
            )
        page = model(slug=data["slug"], title=data["title"], live=False)
        apply_dict_to_page(page, data, warn, resolver)
        parent.add_child(instance=page)
    else:
        page = existing.get_latest_revision_as_object()
        apply_dict_to_page(page, data, warn, resolver)

    pending = getattr(page, "_pending_tech", None)
    if pending is not None:
        from cms.models import link_tech_to_uses, split_tech

        # Names that match a /uses item link it (that link is live at once:
        # it is stored on the /uses item); the rest become Other tech.
        page.other_tech = ", ".join(link_tech_to_uses(page, split_tech(pending)))[:300]

    revision = page.save_revision()
    if publish:
        revision.publish()
    return page, creating
