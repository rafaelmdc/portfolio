"""
Zip-bundle round trip for portfolio/blog pages, *including image and document
files*. This is the fully server-side path (used by the admin Download/Upload
views and the export_bundle / import_bundle management commands):

    Wagtail  --Download-->  content-bundle.zip  --(edit offline)-->  --Upload-->  Wagtail

Bundle layout:

    manifest.json                      # metadata + counts
    pages/<type>/<slug>.json           # same schema as content/ files
    images/<sha1>.<ext>                # referenced image originals
    documents/<sha1>.<ext>             # referenced document originals

Image/document chooser values inside the page JSON carry a "$file" pointer to
the bundled original, so a bundle imported into an empty database recreates the
assets. On import, an asset is reused if one with the same title already exists,
otherwise it is created from the bundled bytes.
"""
from __future__ import annotations

import hashlib
import io
import json
import os
import zipfile
from datetime import datetime, timezone

from django.core.files.base import ContentFile

from wagtail.documents import get_document_model
from wagtail.images import get_image_model
from wagtail.models import Collection

from cms.content_sync import (
    RefResolver, page_to_dict, upsert_page, validate_page_data,
)

BUNDLE_VERSION = 1


def _page_querysets(page_type="all"):
    from cms.models import BlogPage, PortfolioProjectPage

    all_models = {"portfolio": PortfolioProjectPage, "blog": BlogPage}
    if page_type == "all":
        return all_models
    return {page_type: all_models[page_type]}


def _iter_pages(page_type="all", page_id=None):
    """Yield (type, page) for the requested pages. page_id selects a single
    page (across both types); page_type narrows to one type."""
    for ptype, model in _page_querysets(page_type).items():
        qs = model.objects.all()
        if page_id is not None:
            qs = qs.filter(pk=page_id)
        for page in qs:
            yield ptype, page


def list_pages():
    """[(type, id, title, slug), …] of everything exportable — for pickers."""
    rows = [
        (ptype, page.pk, page.title, page.slug)
        for ptype, page in _iter_pages("all")
    ]
    return sorted(rows, key=lambda r: (r[0], r[2].lower()))


# ---------------------------------------------------------------------------
# Export
# ---------------------------------------------------------------------------

class _FileCollector:
    """Gathers the underlying files of exported image/document choosers."""

    def __init__(self):
        self.files = {}          # arcname -> bytes
        self._seen = {}          # (kind, pk) -> arcname

    def sink(self, key, obj):
        kind = "images" if key == "image" else "documents"
        cache_key = (kind, obj.pk)
        if cache_key in self._seen:
            return {"$file": self._seen[cache_key]}
        try:
            obj.file.open("rb")
            data = obj.file.read()
        except (FileNotFoundError, ValueError, OSError):
            return {}  # file missing on disk — export ref without bytes
        finally:
            try:
                obj.file.close()
            except Exception:
                pass
        ext = os.path.splitext(obj.file.name)[1].lower()
        arcname = f"{kind}/{hashlib.sha1(data).hexdigest()[:16]}{ext}"
        self.files[arcname] = data
        self._seen[cache_key] = arcname
        return {"$file": arcname}


def build_bundle(page_type="all", page_id=None):
    """Return a bundle as zip bytes. Defaults to every page; pass page_id for a
    single page, or page_type to narrow to one type. A one-page bundle imports
    exactly like a full one — upload upserts each page independently by slug."""
    collector = _FileCollector()
    resolver = RefResolver("export", file_sink=collector.sink)

    pages_meta = []
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        for ptype, page in _iter_pages(page_type, page_id):
            latest = page.get_latest_revision_as_object() or page.specific
            data = page_to_dict(latest, ptype, resolver=resolver)
            arcname = f"pages/{ptype}/{page.slug}.json"
            zf.writestr(
                arcname,
                json.dumps(data, indent=2, ensure_ascii=False) + "\n",
            )
            pages_meta.append({"type": ptype, "slug": page.slug, "path": arcname})

        for arcname, blob in collector.files.items():
            zf.writestr(arcname, blob)

        manifest = {
            "version": BUNDLE_VERSION,
            "exported_at": datetime.now(timezone.utc).isoformat(),
            "pages": pages_meta,
            "assets": sorted(collector.files),
        }
        zf.writestr("manifest.json", json.dumps(manifest, indent=2) + "\n")

    return buf.getvalue()


# ---------------------------------------------------------------------------
# Import
# ---------------------------------------------------------------------------

class _FileInstaller:
    """Creates images/documents from bundled bytes when a matching title is not
    already in the DB. Reuses existing assets by title to avoid duplicates."""

    def __init__(self, zf, warn):
        self.zf = zf
        self.warn = warn
        self._cache = {}         # arcname -> pk
        self._image_model = get_image_model()
        self._document_model = get_document_model()

    def source(self, key, ref):
        arcname = ref.get("$file")
        title = ref.get(f"${key}") or ""
        if not arcname:
            return None
        if arcname in self._cache:
            return self._cache[arcname]
        try:
            data = self.zf.read(arcname)
        except KeyError:
            self.warn(f"bundle is missing file {arcname!r}; leaving reference null")
            return None

        model = self._image_model if key == "image" else self._document_model
        filename = os.path.basename(arcname)
        obj = model(title=title or filename)
        obj.file.save(filename, ContentFile(data), save=False)
        obj.collection = Collection.get_first_root_node()
        if key == "image":
            obj.width, obj.height = _image_dimensions(data)
        obj.save()
        self._cache[arcname] = obj.pk
        return obj.pk


def _image_dimensions(data):
    """(width, height) of image bytes, via Willow (bundled with Wagtail)."""
    from willow.image import Image as WillowImage

    return WillowImage.open(io.BytesIO(data)).get_size()


def load_bundle(data, publish=False, warn=None):
    """Import a bundle (zip bytes). Returns a summary dict. Raises ValueError on
    a malformed bundle or invalid page data."""
    warn = warn or (lambda msg: None)
    created = updated = 0
    warnings = []

    def _warn(msg):
        warnings.append(msg)
        warn(msg)

    try:
        zf = zipfile.ZipFile(io.BytesIO(data))
    except zipfile.BadZipFile as e:
        raise ValueError(f"not a valid zip bundle: {e}")

    with zf:
        page_names = sorted(
            n for n in zf.namelist()
            if n.startswith("pages/") and n.endswith(".json")
        )
        if not page_names:
            raise ValueError("bundle contains no pages/*.json files")

        installer = _FileInstaller(zf, _warn)
        resolver = RefResolver("import", warn=_warn, file_source=installer.source)

        # Check every page first, so a bad one stops the import before any
        # page is touched (not half-way through).
        pages = []
        for name in page_names:
            try:
                page_data = json.loads(zf.read(name))
            except json.JSONDecodeError as e:
                raise ValueError(f"{name}: invalid JSON — {e}")
            page_data.setdefault("type", name.split("/")[1])
            try:
                validate_page_data(page_data)
            except ValueError as e:
                raise ValueError(f"{name}: {e}")
            pages.append(page_data)

        for page_data in pages:
            _, was_created = upsert_page(page_data, publish, _warn, resolver=resolver)
            created += was_created
            updated += not was_created

    return {
        "created": created,
        "updated": updated,
        "published": publish,
        "warnings": warnings,
    }
