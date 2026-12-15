from __future__ import annotations

import datetime
import os
import re

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.shortcuts import redirect

from modelcluster.fields import ParentalKey
from rest_framework import serializers
from modelcluster.contrib.taggit import ClusterTaggableManager
from taggit.models import TaggedItemBase

from wagtail import blocks
from wagtail.rich_text import expand_db_html
from wagtail.api import APIField
from wagtail.images.api.fields import ImageRenditionField
from wagtail.admin.panels import (
    FieldPanel, FieldRowPanel, HelpPanel, MultiFieldPanel, ObjectList, TabbedInterface,
)
from wagtail.embeds.blocks import EmbedBlock
from wagtail.fields import RichTextField, StreamField
from wagtail.images import get_image_model_string
from wagtail.images.blocks import ImageChooserBlock
from wagtail.models import Page, PageManager
from wagtail.search import index

from wagtail_headless_preview.models import HeadlessMixin, HeadlessServeMixin

from main.models import DragOrder
from wagtail.documents.blocks import DocumentChooserBlock
from wagtail.contrib.typed_table_block.blocks import TypedTableBlock
from django.utils.html import escape

VIDEO_EXTENSIONS = {".mp4", ".webm"}
VIDEO_MIME = {".mp4": "video/mp4", ".webm": "video/webm"}


def frontend_url(path: str = "/") -> str:
    """Absolute URL on the public Next.js frontend (for headless redirects)."""
    base = getattr(settings, "FRONTEND_BASE_URL", "http://localhost:8000").rstrip("/")
    return base + path


class FrontendURL:
    """A page's URL is where the Next.js site shows it, not its place in the
    Wagtail tree (/writing/<slug>/ in the tree is /blog/<slug> on the site).
    Wagtail builds every page link from these: "View live", internal links in
    rich text, the sitemap, the API's html_url and the headless redirect."""

    def frontend_path(self) -> str:
        raise NotImplementedError

    def get_url_parts(self, request=None):
        parts = super().get_url_parts(request)
        if parts is None:  # not under a Site root
            return None
        return parts[0], frontend_url(""), self.frontend_path()

    def get_url(self, request=None, current_site=None):
        # Always absolute: the admin runs on another host than the site.
        return self.get_full_url(request)

    def get_full_url(self, request=None):
        parts = self.get_url_parts(request)
        return None if parts is None else parts[1] + parts[2]

    url = property(get_url)
    full_url = property(get_full_url)


# =============================================================================
# Shared StreamField blocks (used by BlogPage + PortfolioProjectPage)
# =============================================================================

def _image_api_rep(image, alt_override=None):
    """Serialise a Wagtail image to self-contained rendition URLs for the API."""
    if not image:
        return None
    full = image.get_rendition("width-1600")
    thumb = image.get_rendition("fill-600x400")
    return {
        "id": image.id,
        "title": image.title,
        "alt": alt_override or image.default_alt_text,
        "url": full.url,
        "width": full.width,
        "height": full.height,
        "thumb": thumb.url,
    }


class PrettyEmbedBlock(blocks.StructBlock):
    """A YouTube / Vimeo (or other oEmbed) video, with an optional caption."""

    url = EmbedBlock(required=True)
    caption = blocks.TextBlock(required=False, rows=4)

    class Meta:
        icon = "media"
        label = "Embed"


def _link_url(page, url):
    """A block link: the chosen page's address on the site, else the typed URL."""
    if page is not None:
        return page.specific.url or ""
    return url or ""


def _one_link(value, page_key, url_key, required):
    """Raise unless the block links to a page or a URL, not both."""
    page, url = value.get(page_key), value.get(url_key)
    if page and url:
        raise blocks.StructBlockValidationError(
            {url_key: ValidationError("Choose a page or type a URL, not both.")})
    if required and not (page or url):
        raise blocks.StructBlockValidationError(
            {url_key: ValidationError("Choose a page or type a URL.")})


class PrettyImageBlock(blocks.StructBlock):
    """An image with a caption. The site sets the look (corners, spacing);
    the editor only says how big it is."""

    image = ImageChooserBlock(required=True)
    caption = blocks.TextBlock(required=False, rows=4)
    size = blocks.ChoiceBlock(
        choices=[("column", "Column width"), ("small", "Small (centred)")],
        default="column",
        help_text="Small suits a screenshot or diagram that looks blown up at full width.",
    )
    link_page = blocks.PageChooserBlock(
        required=False, help_text="Optional: make the image open one of your pages…")
    link_url = blocks.URLBlock(required=False, help_text="…or any web address.")
    open_in_new = blocks.BooleanBlock(required=False, default=False)
    alt_override = blocks.CharBlock(
        required=False, max_length=160,
        help_text="Alt text for screen readers. Blank uses the image's Description "
                  "(set in Images), else its title.",
    )
    decorative = blocks.BooleanBlock(
        required=False, default=False,
        help_text="Tick for an image that adds nothing for a screen-reader user "
                  "(a mood shot, a divider): it then gets empty alt text.",
    )

    def clean(self, value):
        value = super().clean(value)
        _one_link(value, "link_page", "link_url", required=False)
        return value

    def get_api_representation(self, value, context=None):
        rep = super().get_api_representation(value, context)
        rep["image"] = _image_api_rep(value.get("image"), value.get("alt_override"))
        if rep["image"] and value.get("decorative"):
            rep["image"]["alt"] = ""
        rep["link_url"] = _link_url(value.get("link_page"), value.get("link_url"))
        rep.pop("link_page", None)
        return rep

    class Meta:
        icon = "image"
        label = "Image"


class SiteRichTextBlock(blocks.RichTextBlock):
    """Rich text for the API with its internal links already resolved. Wagtail
    stores a page or document link as <a linktype="page" id="12">, which means
    nothing to the frontend; expanded, it is a real href (FrontendURL)."""

    def get_api_representation(self, value, context=None):
        return expand_db_html(value.source) if value else ""


class HeadingBlock(blocks.StructBlock):
    """A heading. Its level is set by where it sits: a main heading in the
    body, a sub-heading inside a section, so the outline never skips a level."""

    text = blocks.CharBlock()

    class Meta:
        icon = "title"
        label = "Heading"


class AlignedParagraphBlock(blocks.StructBlock):
    # (Kept as a struct, with the old class name, so stored data and the API
    # keep their shape: {"text": "<p>…</p>"}.)
    text = SiteRichTextBlock(
        features=[
            "h3", "h4", "bold", "italic", "strikethrough", "superscript", "subscript",
            "code", "link", "ol", "ul", "blockquote", "hr",
        ],
    )

    class Meta:
        icon = "doc-full"
        label = "Paragraph"


class QuoteBlock(blocks.StructBlock):
    text = blocks.TextBlock(rows=3)
    attribution = blocks.CharBlock(
        required=False, max_length=120, help_text="Optional: who said it, or where it's from.")

    class Meta:
        icon = "openquote"
        label = "Quote"


class CalloutBlock(blocks.StructBlock):
    style = blocks.ChoiceBlock(
        choices=[("info", "Info"), ("tip", "Tip"), ("warn", "Warning"), ("note", "Note")],
        default="info",
    )
    title = blocks.CharBlock(required=False)
    text = SiteRichTextBlock(features=["bold", "italic", "link", "ol", "ul"])

    class Meta:
        icon = "placeholder"
        label = "Callout"


class CodeBlock(blocks.StructBlock):
    title = blocks.CharBlock(required=False, help_text="Optional: filename or label")
    language = blocks.ChoiceBlock(
        choices=[
            ("python", "Python"),
            ("bash", "Bash"),
            ("json", "JSON"),
            ("yaml", "YAML"),
            ("sql", "SQL"),
            ("javascript", "JavaScript"),
            ("html", "HTML"),
            ("css", "CSS"),
            ("r", "R"),
            ("text", "Plain text"),
        ],
        default="text",
    )
    style = blocks.ChoiceBlock(
        choices=[("default", "Default"), ("terminal", "Terminal (dark)")],
        default="default",
        required=False,
    )
    code = blocks.TextBlock(rows=12)
    caption = blocks.CharBlock(
        required=False, help_text="Optional figure caption under the block."
    )

    class Meta:
        icon = "code"
        label = "Code block"


class ButtonBlock(blocks.StructBlock):
    text = blocks.CharBlock(required=True, max_length=80)
    page = blocks.PageChooserBlock(
        required=False, help_text="One of your pages (the link follows it if its address changes)…")
    url = blocks.URLBlock(required=False, help_text="…or any web address.")
    variant = blocks.ChoiceBlock(
        choices=[("primary", "Primary"), ("outline", "Outline"), ("link", "Link")],
        default="primary",
    )

    def clean(self, value):
        value = super().clean(value)
        _one_link(value, "page", "url", required=True)
        return value

    def get_api_representation(self, value, context=None):
        rep = super().get_api_representation(value, context)
        rep["url"] = _link_url(value.get("page"), value.get("url"))
        rep.pop("page", None)
        return rep

    class Meta:
        icon = "link"
        label = "Button"


class DividerBlock(blocks.StaticBlock):
    class Meta:
        icon = "horizontalrule"
        label = "Divider"


class GalleryBlock(blocks.StructBlock):
    images = blocks.ListBlock(ImageChooserBlock())

    def get_api_representation(self, value, context=None):
        rep = super().get_api_representation(value, context)
        rep["images"] = [_image_api_rep(img) for img in value.get("images") or []]
        return rep

    class Meta:
        icon = "image"
        label = "Gallery"

class PdfItemBlock(blocks.StructBlock):
    document = DocumentChooserBlock(required=True)
    label = blocks.CharBlock(required=False, max_length=60, help_text="Optional button label (e.g. Poster, PDF, Report)")
    note = blocks.CharBlock(required=False, max_length=120, help_text="Optional small text under the button")

    class Meta:
        icon = "doc-full-inverse"
        label = "PDF"


class PdfDownloadsBlock(blocks.StructBlock):
    title = blocks.CharBlock(required=False, max_length=80)
    description = blocks.CharBlock(required=False, max_length=180)

    documents = blocks.ListBlock(
        PdfItemBlock(),
        min_num=1,
        max_num=4,
        help_text="Add 1–4 PDFs (e.g. poster, report, appendix, slides).",
    )

    def get_api_representation(self, value, context=None):
        rep = super().get_api_representation(value, context)
        items = []
        for d in value.get("documents") or []:
            doc = d.get("document")
            if not doc:
                continue
            items.append({
                "label": d.get("label") or doc.title,
                "note": d.get("note") or "",
                "open_in_new": bool(d.get("open_in_new")),
                "url": doc.url,          # relative /documents/<id>/<file> — proxied
                "filename": doc.filename,
            })
        rep["documents"] = items
        return rep

    class Meta:
        icon = "doc-full-inverse"
        label = "PDF downloads"
        
class TableBlock(TypedTableBlock):
    """A table: the editor adds columns (each a heading and a cell type) and
    rows. The API serves every cell as HTML: rich text with its links
    resolved, plain text escaped."""

    def __init__(self, **kwargs):
        super().__init__([
            ("text", blocks.CharBlock()),
            ("rich_text", SiteRichTextBlock(features=["bold", "italic", "link", "code"])),
        ], **kwargs)

    def get_api_representation(self, table, context=None):
        def cell(block, value):
            if value is None or value == "":
                return ""
            if isinstance(block, SiteRichTextBlock):
                return block.get_api_representation(value, context)
            return escape(str(value))

        return {
            "caption": table.caption or "",
            "columns": [{"heading": col["heading"]} for col in table.columns],
            "rows": [
                [cell(col["block"], v) for col, v in zip(table.columns, row["values"])]
                for row in table.row_data
            ],
        }

    class Meta:
        icon = "table"
        label = "Table"


class SectionInnerStream(blocks.StreamBlock):
    """What a section holds: everything the body can, except another section."""

    heading = HeadingBlock()
    paragraph = AlignedParagraphBlock()
    image = PrettyImageBlock()
    quote = QuoteBlock()
    embed = PrettyEmbedBlock()
    callout = CalloutBlock()
    code = CodeBlock()
    button = ButtonBlock()
    divider = DividerBlock()
    gallery = GalleryBlock()
    pdfs = PdfDownloadsBlock()
    table = TableBlock()

    class Meta:
        label = "Section content"
        required = False


class SectionBlock(blocks.StructBlock):
    """A titled part of the write-up, optionally collapsed behind a Show
    toggle (for the internals not every reader wants)."""

    title = blocks.CharBlock(
        required=False, help_text="Shown as the section's heading.")
    summary = blocks.CharBlock(
        required=False, help_text='Optional one-liner, e.g. "for readers who want the internals".'
    )
    collapsed = blocks.BooleanBlock(
        required=False, default=False, help_text="Start collapsed behind a Show toggle."
    )
    inner = SectionInnerStream()

    class Meta:
        icon = "placeholder"
        label = "Section"
        label_format = "{title}"


class BodyStream(SectionInnerStream):
    """The body of posts and projects: the section blocks plus Section itself."""

    section = SectionBlock()

    class Meta:
        label = "Body content"
        required = False


def lucide_icons() -> frozenset[str]:
    """Every Lucide icon name the frontend can draw (cms/lucide_icons.txt,
    written by `pnpm icons:sync` in frontend/)."""
    global _LUCIDE
    if _LUCIDE is None:
        path = os.path.join(os.path.dirname(__file__), "lucide_icons.txt")
        with open(path, encoding="utf-8") as f:
            _LUCIDE = frozenset(line.strip() for line in f if line.strip())
    return _LUCIDE


_LUCIDE: frozenset[str] | None = None


class FeatureItemBlock(blocks.StructBlock):
    icon = blocks.CharBlock(
        required=False, max_length=60,
        help_text="Optional Lucide icon name, e.g. git-branch (see lucide.dev/icons).",
    )
    title = blocks.CharBlock(max_length=80)
    description = blocks.TextBlock(rows=3, max_length=280)

    def clean(self, value):
        value = super().clean(value)
        name = (value.get("icon") or "").strip()
        if name and name not in lucide_icons():
            raise blocks.StructBlockValidationError(block_errors={
                "icon": ValidationError(f'"{name}" is not a Lucide icon name; see lucide.dev/icons.'),
            })
        value["icon"] = name
        return value

    def get_api_representation(self, value, context=None):
        rep = super().get_api_representation(value, context)
        rep["icon"] = rep.get("icon") or ""
        return rep

    class Meta:
        label = "Feature"


class FeaturesBlock(blocks.StructBlock):
    title = blocks.CharBlock(max_length=80, default="Features")
    items = blocks.ListBlock(FeatureItemBlock(), min_num=1)

    class Meta:
        icon = "list-ul"
        label = "Features"


class ProjectBodyStream(BodyStream):
    features = FeaturesBlock()


# =============================================================================
# Blog
# =============================================================================

BLOG_KIND_CHOICES = [
    ("essay", "Essay"),
    ("til", "TIL"),
    ("field-note", "Field note"),
]


class _NotesField(serializers.Field):
    """Notes StreamField -> list of plain strings."""

    def get_attribute(self, instance):
        return instance

    def to_representation(self, page):
        return [str(b.value) for b in page.notes]


class _RelatedProjectField(serializers.Field):
    """Related project -> {title, slug, card_thumb}, or null unless it is live."""

    def get_attribute(self, instance):
        return instance

    def to_representation(self, page):
        project = page.related_project
        if project is None:
            return None
        # Same rule as the site bundle: live and public (no view restriction).
        project = PortfolioProjectPage.objects.live().public().filter(pk=project.pk).first()
        if project is None:
            return None
        image = project.card_image or project.cover_image
        thumb = image.get_rendition("fill-800x800").url if image else None
        return {"title": project.title, "slug": project.slug, "card_thumb": thumb}


# The site's menus are fixed in the frontend, so "Show in menus" does nothing:
# the Promote tab keeps only what search engines and link previews use.
PROMOTE_PANELS = [
    MultiFieldPanel(
        [FieldPanel("slug"), FieldPanel("seo_title"), FieldPanel("search_description")],
        heading="For search engines and link previews",
    ),
]


def _reading_minutes(stream, wpm=220):
    """Minutes to read a StreamField's text: every word in its blocks (markup
    stripped), at `wpm` words a minute, at least 1."""
    from django.utils.html import strip_tags

    skip = {"type", "id", "alignment", "language", "style", "variant", "level", "background",
            "url", "link_url", "radius", "width_pct"}
    words = 0

    def walk(v):
        nonlocal words
        if isinstance(v, str):
            words += len(strip_tags(v).split())
        elif isinstance(v, dict):
            for k, x in v.items():
                if k not in skip:
                    walk(x)
        elif isinstance(v, list):
            for x in v:
                walk(x)

    walk(list(stream.raw_data))
    return max(1, round(words / wpm))


class BlogPageTag(TaggedItemBase):
    content_object = ParentalKey(
        "cms.BlogPage",
        related_name="tagged_items",
        on_delete=models.CASCADE,
    )


class BlogIndexPage(FrontendURL, HeadlessServeMixin, Page):
    def frontend_path(self):
        return "/blog"

    # Headless: the blog list lives on the Next.js frontend. The backend page is
    # just a container; both serve and preview redirect there (no Django render).
    max_count = 1
    parent_page_types = ["cms.HomePage"]
    subpage_types = ["cms.BlogPage"]
    page_description = "The /blog page. Add posts under it."

    content_panels = Page.content_panels + [
        HelpPanel(content="<p>This page only holds the posts. The words on /blog "
                          "(title, intro, filters) are under <b>Site text → Writing</b>.</p>"),
    ]
    promote_panels = PROMOTE_PANELS

    def serve_preview(self, request, mode_name):
        return redirect(frontend_url("/blog"))


class BlogPage(FrontendURL, HeadlessMixin, Page):
    def frontend_path(self):
        return f"/blog/{self.slug}"

    objects = PageManager()

    # Posts live only under the blog index and hold no pages of their own.
    parent_page_types = ["cms.BlogIndexPage"]
    subpage_types = []
    page_description = "A post on /blog."

    date = models.DateField(
        "Post date", db_index=True, default=datetime.date.today,
        help_text="Orders the posts; new posts start on today.")
    intro = models.CharField(max_length=250, blank=True)

    featured = models.BooleanField(
        default=False,
        db_index=True,
        help_text="Shown as the large card at the top of /blog. With several ticked, the newest wins.",
    )

    kind = models.CharField(
        max_length=20, choices=BLOG_KIND_CHOICES, default="essay",
        help_text="Kind pill and Writing filter.",
    )

    reading_time_minutes = models.PositiveSmallIntegerField(
        blank=True,
        null=True,
        help_text="Leave empty to work it out from the body (about 220 words a minute).",
    )

    hero_image = models.ForeignKey(
        get_image_model_string(),
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
        help_text="Optional header image.",
    )

    hero_caption = models.CharField(
        max_length=200,
        blank=True,
        help_text="Optional caption under the hero image.",
    )

    card_image = models.ForeignKey(
        get_image_model_string(),
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
        help_text="Thumbnail shown on the blog index card. Falls back to the hero image.",
    )

    tags = ClusterTaggableManager(through=BlogPageTag, blank=True)

    body = StreamField(
        BodyStream(),
        use_json_field=True,
        blank=True,
    )

    notes = StreamField(
        [("note", blocks.CharBlock(max_length=300))],
        use_json_field=True,
        blank=True,
        help_text="Sidenotes / footnotes, referenced as [^n] in paragraphs.",
    )

    related_project = models.ForeignKey(
        "cms.PortfolioProjectPage",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
        help_text='Shows "Part of the ... story" with a link to the case study.',
    )

    search_fields = Page.search_fields + [
        index.SearchField("title", partial_match=True),
        index.SearchField("intro", partial_match=True),
        index.SearchField("body"),
        index.FilterField("date"),
        index.FilterField("featured"),
    ]

    content_panels = Page.content_panels + [
        MultiFieldPanel(
            [
                FieldRowPanel([FieldPanel("date"), FieldPanel("kind")]),
                FieldRowPanel([FieldPanel("featured"), FieldPanel("reading_time_minutes")]),
                FieldPanel("related_project"),
            ],
            heading="Post settings",
        ),
        FieldPanel("intro"),
        FieldPanel("body"),
        FieldPanel("notes"),
    ]

    header_panels = [
        MultiFieldPanel(
            [FieldPanel("hero_image"), FieldPanel("hero_caption")],
            heading="Header (top of the post)",
        ),
        MultiFieldPanel(
            [FieldPanel("card_image")],
            heading="Card (the /blog list and Home)",
        ),
        FieldPanel("tags"),
    ]

    promote_panels = PROMOTE_PANELS

    edit_handler = TabbedInterface(
        [
            ObjectList(content_panels, heading="Content"),
            ObjectList(header_panels, heading="Header & card"),
            ObjectList(promote_panels, heading="Promote"),
            ObjectList(Page.settings_panels, heading="Settings"),
        ]
    )

    @property
    def reading_minutes(self):
        """The typed reading time, else one worked out from the body."""
        return self.reading_time_minutes or _reading_minutes(self.body)

    @property
    def tag_names(self):
        return [t.name for t in self.tags.all()]

    api_fields = [
        APIField("intro"),
        APIField("date"),
        APIField("featured"),
        APIField("kind"),
        APIField("notes", serializer=_NotesField()),
        APIField("related_project", serializer=_RelatedProjectField()),
        APIField(
            "reading_time_minutes",
            serializer=serializers.IntegerField(source="reading_minutes", read_only=True),
        ),
        APIField("hero_caption"),
        APIField("hero_image", serializer=ImageRenditionField("width-1200")),
        APIField("hero_thumb", serializer=ImageRenditionField("fill-600x400", source="hero_image")),
        APIField("hero_lqip", serializer=ImageRenditionField("fill-32x20|jpegquality-30", source="hero_image")),
        APIField("card_thumb", serializer=ImageRenditionField("fill-800x800", source="card_image")),
        APIField("card_lqip", serializer=ImageRenditionField("fill-24x24|jpegquality-30", source="card_image")),
        APIField("body"),
        APIField("tag_names"),
    ]

    class Meta:
        verbose_name = "Blog post"


# =============================================================================
# Portfolio
# =============================================================================

class PortfolioPageTag(TaggedItemBase):
    content_object = ParentalKey(
        "cms.PortfolioProjectPage",
        related_name="tagged_items",
        on_delete=models.CASCADE,
    )


class PortfolioIndexPage(FrontendURL, HeadlessServeMixin, Page):
    def frontend_path(self):
        return "/portfolio"

    # Headless: the project list lives on the Next.js frontend. Both serve and
    # preview redirect there (no Django render).
    max_count = 1
    parent_page_types = ["cms.HomePage"]
    subpage_types = ["cms.PortfolioProjectPage"]
    page_description = "The /work page. Add projects under it."

    content_panels = Page.content_panels + [
        HelpPanel(content="<p>This page only holds the projects. The words on /work "
                          "(title, intro, filters) are under <b>Site text → Work</b>.</p>"),
    ]
    promote_panels = PROMOTE_PANELS

    def serve_preview(self, request, mode_name):
        return redirect(frontend_url("/portfolio"))


class BadgeBlock(blocks.StructBlock):
    key = blocks.CharBlock(max_length=20)
    value = blocks.CharBlock(max_length=30)
    planned = blocks.BooleanBlock(required=False, default=False)

    class Meta:
        label = "Badge"


class _BadgesField(serializers.Field):
    def get_attribute(self, instance):
        return instance

    def to_representation(self, page):
        return [
            {
                "key": str(b.value["key"]),
                "value": str(b.value["value"]),
                "planned": bool(b.value["planned"]),
            }
            for b in page.badges
        ]


class _CoverVideoField(serializers.Field):
    def get_attribute(self, instance):
        return instance

    def to_representation(self, page):
        doc = page.cover_video
        if doc is None:
            return None
        ext = os.path.splitext(doc.filename)[1].lower()
        return {"url": doc.file.url, "mime": VIDEO_MIME.get(ext, "")}


TECH_SEPARATOR = re.compile(r"\s*[,·]\s*")


def split_tech(text):
    """ "Python, Docker · Postgres" -> ["Python", "Docker", "Postgres"]: one
    of each, case ignored ("D3 · d3" is one chip)."""
    out, seen = [], set()
    for t in TECH_SEPARATOR.split(text or ""):
        if t and t.casefold() not in seen:
            seen.add(t.casefold())
            out.append(t)
    return out


class ProjectCategory(DragOrder):
    """A filter chip on /work (Genomes, Microbiome, Tools…). A fixed list, so
    a typo can't make a new chip; ordered by dragging in its listing."""

    name = models.CharField(max_length=40, unique=True)

    panels = [FieldPanel("name")]

    class Meta:
        ordering = ["order", "id"]
        verbose_name = "Project category"
        verbose_name_plural = "Project categories"

    def __str__(self):
        return self.name

    @classmethod
    def named(cls, name):
        """The category called `name` (case ignored), created if new; None for blank."""
        name = (name or "").strip()
        if not name:
            return None
        found = cls.objects.filter(name__iexact=name).first()
        return found or cls.objects.create(name=name)


def link_tech_to_uses(page, names):
    """Make `page`'s /uses links exactly the /uses items named in `names`
    (case ignored): a name dropped from a re-imported bundle drops its chip.
    Returns the names with no /uses item, in order."""
    from main import revalidate
    from main.models import UsesItem

    through = UsesItem.projects.through
    left, wanted = [], set()
    for name in names:
        item = UsesItem.objects.filter(name__iexact=name).order_by("id").first()
        if item is None:
            left.append(name)
        else:
            wanted.add(item.pk)
    current = set(through.objects.filter(portfolioprojectpage_id=page.pk)
                  .values_list("usesitem_id", flat=True))
    if wanted != current:
        through.objects.filter(portfolioprojectpage_id=page.pk).exclude(usesitem_id__in=wanted).delete()
        through.objects.bulk_create([through(usesitem_id=pk, portfolioprojectpage_id=page.pk)
                                     for pk in wanted - current])
        # These rows change /uses and the live chips at once (they are not
        # part of the page's draft), so the site refreshes like any edit.
        revalidate.schedule()
    return left


class _CategoryField(serializers.Field):
    """category -> its name ("" for none), the string the frontend filters on."""

    def get_attribute(self, instance):
        return instance

    def to_representation(self, page):
        return page.category.name if page.category_id else ""


class PortfolioProjectPage(FrontendURL, HeadlessMixin, Page):
    def frontend_path(self):
        return f"/portfolio/{self.slug}"

    parent_page_types = ["cms.PortfolioIndexPage"]
    subpage_types = []
    page_description = "A project on /work, with its card, links and write-up."

    subtitle = models.CharField(max_length=160, blank=True)

    date = models.DateField(
        "Start date",
        null=True,
        blank=True,
        db_index=True,
        help_text="Also drives the previous / next project links.",
    )
    end_date = models.DateField(
        "End date",
        null=True, blank=True,
        help_text="Empty = still running (the bar reaches today).",
    )

    kind = models.CharField(
        max_length=40, blank=True, help_text='Card label, e.g. "Pipelines and tools".'
    )
    category = models.ForeignKey(
        ProjectCategory, null=True, blank=True, on_delete=models.SET_NULL, related_name="+",
        help_text="The filter chip on /work. Add or reorder categories under "
                  "Settings → Project categories.",
    )
    status = models.CharField(max_length=20, blank=True, help_text="e.g. alpha, stable.")
    status_note = models.CharField(
        max_length=120, blank=True, help_text='e.g. "local construction works".'
    )
    role = models.CharField(
        max_length=120, blank=True, help_text='e.g. "product and technical lead".'
    )
    flagship = models.BooleanField(
        default=False,
        help_text="Flagship plate on Home and Work (the newest flagged project wins).",
    )
    card_caption = models.CharField(
        max_length=120, blank=True, help_text='Figure caption under card images, e.g. "Fig. repeat length by lineage".'
    )
    badges = StreamField(
        [("badge", BadgeBlock())],
        use_json_field=True,
        blank=True,
        help_text='Small key/value badges, e.g. emits nextflow. "Planned" renders dimmed.',
    )

    cover_video = models.ForeignKey(
        "wagtaildocs.Document",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
        help_text="mp4 or webm loop for the case-study hero. The cover image is its poster.",
    )
    cover_video_label = models.CharField(
        max_length=80, blank=True, help_text='e.g. "0:40 · building RNA-seq counts".'
    )

    # Case-study spine. All optional — old projects keep rendering body-only.
    problem = RichTextField(blank=True, help_text="The challenge / context.")
    approach = RichTextField(blank=True, help_text="How you tackled it.")
    outcome = RichTextField(blank=True, help_text="The result / impact.")
    result_metric = models.CharField(
        max_length=120,
        blank=True,
        help_text='One-line headline result, e.g. "3.2× faster variant calls".',
    )
    other_tech = models.CharField(
        "Other tech", max_length=300, blank=True,
        help_text="The project's tech chips are the /uses items that list this project "
                  "(edit under Uses). Add here, comma-separated, anything not on /uses.",
    )

    cover_image = models.ForeignKey(
        get_image_model_string(),
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
    )

    card_image = models.ForeignKey(
        get_image_model_string(),
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
        help_text="Square thumbnail shown on the work list. Falls back to the cover image.",
    )

    external_url = models.URLField(blank=True)
    github_url = models.URLField(blank=True)

    tags = ClusterTaggableManager(through=PortfolioPageTag, blank=True)

    body = StreamField(
        ProjectBodyStream(),
        blank=True,
        use_json_field=True,
    )

    def clean(self):
        super().clean()
        if self.cover_video_id:
            ext = os.path.splitext(self.cover_video.filename)[1].lower()
            if ext not in VIDEO_EXTENSIONS:
                raise ValidationError(
                    {"cover_video": "Cover video must be an .mp4 or .webm file."}
                )

    search_fields = Page.search_fields + [
        index.SearchField("title", partial_match=True),
        index.SearchField("subtitle", partial_match=True),
        index.SearchField("body"),
    ]

    content_panels = Page.content_panels + [
        FieldPanel("subtitle"),
        MultiFieldPanel(
            [FieldRowPanel([FieldPanel("date"), FieldPanel("end_date")])],
            heading="Dates",
            help_text="Start and end of the project. They order the Work list and draw "
                      "the project's bar on the Home genome browser. Leave the end empty "
                      "only while the project is still running.",
        ),
        MultiFieldPanel(
            [
                FieldPanel("role"),
                FieldRowPanel([FieldPanel("status"), FieldPanel("status_note")]),
                FieldPanel("result_metric"),
                FieldPanel("other_tech"),
                FieldPanel("badges"),
            ],
            heading="Facts",
            help_text="The key/value list at the top of the case study (status also "
                      "shows on the project's card).",
        ),
        MultiFieldPanel(
            [FieldPanel("problem"), FieldPanel("approach"), FieldPanel("outcome")],
            heading="Case study",
        ),
        MultiFieldPanel(
            [FieldRowPanel([FieldPanel("github_url"), FieldPanel("external_url")])],
            heading="Links",
        ),
        FieldPanel("body"),
    ]

    header_panels = [
        MultiFieldPanel(
            [FieldPanel("cover_image"), FieldPanel("cover_video"), FieldPanel("cover_video_label")],
            heading="Header (top of the case study)",
        ),
        MultiFieldPanel(
            [
                FieldPanel("card_image"),
                FieldPanel("card_caption"),
                FieldRowPanel([FieldPanel("kind"), FieldPanel("category")]),
                FieldPanel("flagship"),
            ],
            heading="Card (Work list and Home)",
        ),
        FieldPanel("tags"),
    ]

    promote_panels = PROMOTE_PANELS

    edit_handler = TabbedInterface(
        [
            ObjectList(content_panels, heading="Content"),
            ObjectList(header_panels, heading="Header & card"),
            ObjectList(promote_panels, heading="Promote"),
            ObjectList(Page.settings_panels, heading="Settings"),
        ]
    )

    @property
    def tag_names(self):
        return [t.name for t in self.tags.all()]

    @property
    def category_order(self):
        """Where the category sits in Settings → Project categories, so /work
        shows its chips in the order they were dragged into."""
        return self.category.order if self.category_id else None

    @property
    def tech_list(self):
        """The tech chips: the /uses items that list this project, in /uses
        order, then Other tech."""
        from main.models import UsesItem

        uses = []
        if self.pk:
            uses = list(
                UsesItem.objects.filter(projects=self)
                .order_by("category__order", "category_id", "sort_order", "id")
                .values_list("name", flat=True)
            )
        seen = {u.casefold() for u in uses}
        return uses + [t for t in split_tech(self.other_tech) if t.casefold() not in seen]

    api_fields = [
        APIField("subtitle"),
        APIField("date"),
        APIField("end_date"),
        APIField("kind"),
        APIField("category", serializer=_CategoryField()),
        APIField("category_order"),
        APIField("status"),
        APIField("status_note"),
        APIField("role"),
        APIField("flagship"),
        APIField("card_caption"),
        APIField("badges", serializer=_BadgesField()),
        APIField("cover_video", serializer=_CoverVideoField()),
        APIField("cover_video_label"),
        APIField("result_metric"),
        APIField("tech_list"),
        APIField("problem"),
        APIField("approach"),
        APIField("outcome"),
        APIField("external_url"),
        APIField("github_url"),
        APIField("cover_image", serializer=ImageRenditionField("width-1200")),
        APIField("cover_thumb", serializer=ImageRenditionField("fill-800x600", source="cover_image")),
        APIField("cover_lqip", serializer=ImageRenditionField("fill-32x24|jpegquality-30", source="cover_image")),
        APIField("card_thumb", serializer=ImageRenditionField("fill-800x800", source="card_image")),
        APIField("card_lqip", serializer=ImageRenditionField("fill-24x24|jpegquality-30", source="card_image")),
        APIField("body"),
        APIField("tag_names"),
    ]

    class Meta:
        verbose_name = "Portfolio project"


# =============================================================================
# Home
# =============================================================================


class HomePage(FrontendURL, HeadlessMixin, Page):
    """The site root. Home is built from Profile, Site text, the CV data and
    the projects and posts, so this page holds no content of its own."""

    def frontend_path(self):
        return "/"

    max_count = 1
    parent_page_types = ["wagtailcore.Page"]
    subpage_types = ["cms.BlogIndexPage", "cms.PortfolioIndexPage"]
    page_description = "The site root (the Home page)."

    content_panels = Page.content_panels + [
        HelpPanel(content=(
            "<p>The home page has no content of its own. It is built from:</p><ul>"
            "<li><b>Profile</b>: name, role, portrait, Now, fortunes</li>"
            "<li><b>Site text → Home</b>: the headline, buttons and every label</li>"
            "<li><b>CV</b>: the genome browser's education and experience</li>"
            "<li>The <b>projects</b> and <b>posts</b> under this page</li></ul>"
        )),
    ]
    promote_panels = PROMOTE_PANELS
