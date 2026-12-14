# main/models.py
from django import forms
from django.db import models

# Newest first, as on the site: a year with no month sorts after its dated
# entries (the site reads it as January; Postgres would put NULL first).
TIMELINE_ORDERING = [
    models.F("start_year").desc(nulls_last=True),
    models.F("start_month").desc(nulls_last=True),
    "order",
    "id",
]
from django.core.exceptions import ValidationError
from django.utils.text import slugify

import os, uuid
from .validators import validate_image_file

from modelcluster.models import ClusterableModel
from modelcluster.fields import ParentalKey, ParentalManyToManyField
from wagtail import blocks
from wagtail.blocks import PageChooserBlock
from wagtail.admin.panels import (
    FieldPanel,
    FieldRowPanel,
    MultiFieldPanel,
    InlinePanel,
    ObjectList,
    TabbedInterface,
)
from wagtail.contrib.settings.models import BaseGenericSetting, register_setting
from wagtail.fields import StreamField
from wagtail.models import Orderable


class UsesItemBlock(blocks.StructBlock):
    name = blocks.CharBlock(help_text="Tool / app / piece of gear.")
    detail = blocks.CharBlock(required=False, help_text="Optional short note.")
    url = blocks.URLBlock(required=False, help_text="Optional link.")
    projects = blocks.ListBlock(
        PageChooserBlock(page_type="cms.PortfolioProjectPage"),
        required=False,
        help_text="Projects that use this item.",
    )
    this_site = blocks.BooleanBlock(
        required=False, default=False, help_text="Mark as used to build this site."
    )


class NeofetchRowBlock(blocks.StructBlock):
    key = blocks.CharBlock(max_length=20)
    value = blocks.CharBlock(max_length=60)

    class Meta:
        label = "Row"


class UsesCategoryBlock(blocks.StructBlock):
    heading = blocks.CharBlock(help_text="e.g. Editor, Bioinformatics, Homelab.")
    items = blocks.ListBlock(UsesItemBlock())

    class Meta:
        label = "Category"


# ---------- helpers ----------
def site_upload_to(_instance, filename):
    ext = os.path.splitext(filename)[1].lower()
    return f"site/{uuid.uuid4().hex}{ext}"


def upload_portfolio_img(_instance, filename):
    ext = os.path.splitext(filename)[1].lower()
    return f"portfolio/{uuid.uuid4().hex}{ext}"


# ---------- base ----------
class Timestamped(models.Model):
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class DragOrder(models.Model):
    """Ordered by dragging rows in the admin listing (the viewset's
    sort_order_field), so editors never type a number. A new record goes last."""

    sort_order_field = "order"
    order = models.PositiveIntegerField(default=None, db_index=True, editable=False)

    class Meta:
        abstract = True

    def save(self, *args, **kwargs):
        if self.order is None:
            last = type(self)._default_manager.aggregate(m=models.Max("order"))["m"]
            self.order = 0 if last is None else last + 1
        super().save(*args, **kwargs)


class TieBreak(models.Model):
    """An optional `order` number that only settles ties (same date or year).
    Left empty, it counts as 0."""

    order = models.PositiveIntegerField(
        default=0, blank=True,
        help_text="Optional. Only breaks ties between entries with the same date; lower first.")

    class Meta:
        abstract = True

    def save(self, *args, **kwargs):
        if self.order is None:
            self.order = 0
        super().save(*args, **kwargs)


# ---------- CV sections ----------
MONTH_CHOICES = [
    (1, "Jan"), (2, "Feb"), (3, "Mar"), (4, "Apr"), (5, "May"), (6, "Jun"),
    (7, "Jul"), (8, "Aug"), (9, "Sep"), (10, "Oct"), (11, "Nov"), (12, "Dec"),
]


def _month_field(which):
    return models.PositiveSmallIntegerField(
        null=True, blank=True, choices=MONTH_CHOICES,
        help_text=f"Optional. Leave empty to show the {which} year only.",
    )


class SpanMixin:
    """Start/end as display strings: "Mar 2022", or "2022" when no month is set."""

    @staticmethod
    def _fmt(year, month):
        if not year:
            return ""
        return f"{MONTH_CHOICES[month - 1][1]} {year}" if month else str(year)

    @property
    def start_label(self):
        return self._fmt(self.start_year, self.start_month)

    @property
    def end_label(self):
        return self._fmt(self.end_year, self.end_month)


def _span_panel():
    return MultiFieldPanel(
        [
            FieldRowPanel([FieldPanel("start_month"), FieldPanel("start_year")]),
            FieldRowPanel([FieldPanel("end_month"), FieldPanel("end_year")]),
        ],
        heading="Dates",
        help_text="Months are optional. An empty end year means ongoing (shown as Present).",
    )


class Education(SpanMixin, TieBreak):
    title = models.CharField(max_length=200)
    institution = models.CharField(max_length=200)
    location = models.CharField(max_length=200, blank=True)
    start_year = models.PositiveIntegerField()
    start_month = _month_field("start")
    end_year = models.PositiveIntegerField(null=True, blank=True)  # null => Present
    end_month = _month_field("end")
    blurb = models.TextField(blank=True)
    short_label = models.CharField(
        max_length=40, blank=True,
        help_text='Genome-browser label, e.g. "BSc Biology". Falls back to the title.',
    )

    class Meta:
        ordering = TIMELINE_ORDERING
        verbose_name = "Education"
        verbose_name_plural = "Education entries"

    def __str__(self):
        return f"{self.title} @ {self.institution}"

    panels = [
        FieldPanel("title"),
        FieldPanel("institution"),
        FieldPanel("location"),
        _span_panel(),
        FieldPanel("blurb"),
        FieldPanel("short_label"),
        FieldPanel("order"),
    ]


class Experience(SpanMixin, TieBreak, ClusterableModel):
    role = models.CharField(max_length=200)
    company = models.CharField(max_length=200)
    location = models.CharField(max_length=200, blank=True)
    start_year = models.PositiveIntegerField()
    start_month = _month_field("start")
    end_year = models.PositiveIntegerField(null=True, blank=True)  # null => Present
    end_month = _month_field("end")
    blurb = models.TextField(blank=True)
    short_label = models.CharField(
        max_length=40, blank=True,
        help_text='Genome-browser label, e.g. "i3S · polyQ". Falls back to the company.',
    )

    class Meta:
        ordering = TIMELINE_ORDERING
        verbose_name = "Experience"
        verbose_name_plural = "Experience entries"

    def __str__(self):
        return f"{self.role} @ {self.company}"

    panels = [
        FieldPanel("role"),
        FieldPanel("company"),
        FieldPanel("location"),
        _span_panel(),
        FieldPanel("blurb"),
        InlinePanel("bullets", heading="Bullet points", label="Bullet"),
        FieldPanel("short_label"),
        FieldPanel("order"),
    ]


class ExperienceBullet(models.Model):
    experience = ParentalKey(
        Experience, on_delete=models.CASCADE, related_name="bullets"
    )
    text = models.CharField(max_length=300)
    order = models.PositiveIntegerField(default=0)

    # Drag (or the arrows) in the inline editor sets `order`.
    sort_order_field = "order"
    panels = [FieldPanel("text")]

    class Meta:
        ordering = ["order", "id"]
        verbose_name = "Experience bullet"
        verbose_name_plural = "Experience bullets"

    def __str__(self):
        return self.text


LANGUAGE_LEVEL_CHOICES = [
    ("native",       "Native"),
    ("fluent",       "Fluent"),
    ("advanced",     "Advanced"),
    ("intermediate", "Intermediate"),
    ("basic",        "Basic"),
]


class Grant(SpanMixin, TieBreak):
    title          = models.CharField(max_length=300)
    funder         = models.CharField(max_length=200)
    role           = models.CharField(max_length=100, blank=True, help_text="e.g. Principal Investigator, Co-Investigator.")
    amount         = models.CharField(max_length=60, blank=True, help_text="e.g. €50,000")
    start_year     = models.PositiveIntegerField(null=True, blank=True)
    start_month    = _month_field("start")
    end_year       = models.PositiveIntegerField(null=True, blank=True)
    end_month      = _month_field("end")
    description    = models.TextField(blank=True)
    url            = models.URLField(blank=True)
    orcid_put_code = models.CharField(
        "ORCID record id", max_length=50, blank=True, db_index=True,
        help_text="Set by the ORCID sync; it matches this entry on the next sync.")

    class Meta:
        ordering = TIMELINE_ORDERING
        verbose_name = "Grant"
        verbose_name_plural = "Grants"

    def __str__(self):
        return f"{self.title} ({self.funder})"

    panels = [
        MultiFieldPanel(
            [
                FieldPanel("title"),
                FieldPanel("funder"),
                FieldPanel("role"),
                FieldPanel("amount"),
            ],
            heading="Grant",
        ),
        _span_panel(),
        MultiFieldPanel(
            [FieldPanel("description"), FieldPanel("url")],
            heading="Details",
        ),
        FieldPanel("order"),
        FieldPanel("orcid_put_code", read_only=True),
    ]


class Award(TieBreak):
    """Shown on About (awards.txt) and the CV; with a year, also a mark on the
    Home genome browser's awards track."""

    title       = models.CharField(max_length=300, help_text='e.g. "Best Poster Communication, IJUP".')
    issuer      = models.CharField(max_length=200, help_text="Who gave it, e.g. University of Porto.")
    year        = models.PositiveIntegerField(
        null=True, blank=True,
        help_text="Empty keeps it off the genome browser (it still shows on About and the CV).")
    description = models.TextField(blank=True, help_text="One line under the title. Optional.")
    url         = models.URLField(blank=True, help_text="Optional link to the award or announcement.")

    class Meta:
        ordering = ["-year", "order", "id"]
        verbose_name = "Award / Honour"
        verbose_name_plural = "Awards & Honours"

    def __str__(self):
        return f"{self.title} — {self.issuer}"

    panels = [
        FieldPanel("title"),
        FieldPanel("issuer"),
        FieldPanel("year"),
        FieldPanel("description"),
        FieldPanel("url"),
        FieldPanel("order"),
    ]


class Language(DragOrder):
    """Spoken languages, listed on the CV PDF."""

    name       = models.CharField(max_length=80, help_text='e.g. "Portuguese".')
    level      = models.CharField(
        max_length=20, choices=LANGUAGE_LEVEL_CHOICES, default="fluent",
        help_text="Printed beside the name on the CV.")

    class Meta:
        ordering = ["order", "id"]
        verbose_name = "Language"
        verbose_name_plural = "Languages"

    def __str__(self):
        return f"{self.name} ({self.get_level_display()})"

    panels = [
        FieldPanel("name"),
        FieldPanel("level"),
    ]


# ---------- consolidated site content (Wagtail settings) ----------
# (Legacy SiteCopy / SiteAsset key-value models were removed once their data was
#  migrated into SiteContent below; site_upload_to is kept for old migrations.)
@register_setting
class SiteContent(BaseGenericSetting):
    """Profile: who you are and what is true now (name, contact, photos, Now,
    the neofetch card, the CV). Every *word* of the site lives in Site text.
    Edited under Profile in the admin menu."""

    # ---- Identity: feeds the hero, contact links, the CV PDF and JSON-LD ----
    full_name    = models.CharField(max_length=120, blank=True, default="Rafael Correia")
    role_title   = models.CharField(
        max_length=160, blank=True, default="Software Developer & Researcher",
        help_text="Your role: the hero's first line and the CV headline.",
    )
    email        = models.EmailField(blank=True, default="rafaelmdcorreia@gmail.com")
    linkedin_url = models.URLField(
        blank=True,
        default="https://linkedin.com/in/rafael-alexandre-correia-2b8a33213",
    )
    github_username = models.CharField(
        max_length=100, blank=True,
        help_text="Links to your GitHub profile on the site and the CV.",
    )
    primary_domain = models.CharField(
        max_length=120, blank=True,
        help_text="Your main field, e.g. 'genomics · pipelines'. Only used in the "
                  "search-engine data (what Google reads), not shown on the page.",
    )

    # ---- which contact links show ----
    contact_show_email    = models.BooleanField(default=True, verbose_name="Show email")
    contact_show_github   = models.BooleanField(default=True, verbose_name="Show GitHub")
    contact_show_linkedin = models.BooleanField(default=True, verbose_name="Show LinkedIn")

    # deprecated: moved to SiteText (0047/0048); drop in a follow-up release
    contact_headline = models.CharField(
        max_length=200, blank=True,
        default="Let's turn biology into something runnable.")
    contact_note = models.CharField(
        max_length=200, blank=True,
        default="always happy to talk research, code, or collaboration")

    building_since = models.PositiveSmallIntegerField(
        null=True, blank=True,
        help_text="Year you started coding. Shown as the neofetch card's Uptime row "
                  "(\"coding since 2019\"). Empty hides the row.")

    # ---- CV PDF (auto-generated into a Wagtail Document, cached) ----
    CV_REFRESH_CHOICES = [("daily", "Daily"), ("weekly", "Weekly")]
    cv_enabled = models.BooleanField(
        default=True, help_text="Show the CV buttons on the site and serve /resume/pdf.",
    )
    cv_refresh = models.CharField(
        max_length=10, choices=CV_REFRESH_CHOICES, default="weekly",
        help_text="How often the CV PDF is rebuilt from your CMS data (it is also "
                  "rebuilt whenever you edit CV data).",
    )
    cv_document = models.ForeignKey(
        "wagtaildocs.Document", null=True, blank=True,
        on_delete=models.SET_NULL, related_name="+",
        help_text="Auto-generated CV PDF. Managed automatically — no need to set this.",
    )
    cv_generated_at = models.DateTimeField(null=True, blank=True, editable=False)

    about_profile = models.ForeignKey(
        "wagtailimages.Image", null=True, blank=True,
        on_delete=models.SET_NULL, related_name="+",
        help_text="Portrait on the About page.",
    )
    home_profile = models.ForeignKey(
        "wagtailimages.Image", null=True, blank=True,
        on_delete=models.SET_NULL, related_name="+",
        help_text="Portrait in the Home hero (also printed on the CV).",
    )

    # ---- Now and personality ----
    location = models.CharField(max_length=60, blank=True, default="Porto, PT")
    now = models.TextField(
        max_length=280, blank=True, help_text="What you are doing now. Empty hides the Now line."
    )
    now_updated = models.DateField(
        null=True, blank=True, help_text="Shown beside Now on the blog, as the month it was true.")
    fortunes = StreamField(
        [("fact", blocks.TextBlock())],
        blank=True, use_json_field=True,
        help_text="Short biology facts for the fortune box on Home. Empty hides the box.",
    )
    neofetch = StreamField(
        [("row", NeofetchRowBlock())],
        blank=True, use_json_field=True,
        help_text='Rows for the About page neofetch card, e.g. "OS: Fedora", '
                  '"Shell: fish", "Editor: Neovim". Uptime and Projects are added automatically.',
    )

    # ---- /uses page ----
    # deprecated: /uses items moved to the UsesCategory / UsesItem snippets
    # (migration 0046 copied them); drop in a follow-up release.
    uses = StreamField(
        [("category", UsesCategoryBlock())],
        blank=True, use_json_field=True,
        help_text="Deprecated: edit /uses under the Uses menu.")
    uses_updated = models.DateField(
        null=True, blank=True, help_text="Shown on /uses as \"updated Dec 2026\".")

    identity_panels = [
        MultiFieldPanel(
            [
                FieldPanel("full_name"),
                FieldPanel("role_title"),
                FieldPanel("location"),
                FieldPanel("email"),
                FieldPanel("linkedin_url"),
                FieldPanel("github_username"),
                FieldPanel("primary_domain"),
            ],
            heading="Who you are",
        ),
        MultiFieldPanel(
            [
                FieldPanel("contact_show_email"),
                FieldPanel("contact_show_github"),
                FieldPanel("contact_show_linkedin"),
            ],
            heading="Contact links shown on the site",
        ),
        MultiFieldPanel(
            [FieldPanel("home_profile"), FieldPanel("about_profile")],
            heading="Portraits",
        ),
    ]

    now_panels = [
        MultiFieldPanel(
            [FieldPanel("now"), FieldPanel("now_updated")],
            heading="Now",
        ),
        FieldPanel("fortunes"),
    ]

    about_panels = [
        MultiFieldPanel(
            [FieldPanel("neofetch"), FieldPanel("building_since")],
            heading="Neofetch card",
            help_text="The key/value card beside the portrait on the About page. Your rows "
                      "come first; Uptime (from 'Building since') and Projects (the "
                      "number of live project pages) are added after them automatically.",
        ),
    ]

    uses_panels = [
        MultiFieldPanel(
            [FieldPanel("uses_updated")],
            heading="/uses page",
            help_text="The tools are edited under Uses in the main menu; the page's "
                      "words (title, intro) under Site text → Uses.",
        ),
    ]

    cv_panels = [
        MultiFieldPanel(
            [
                FieldPanel("cv_enabled"),
                FieldPanel("cv_refresh"),
                FieldPanel("cv_document", read_only=True),
            ],
            heading="CV PDF",
            help_text="The PDF is built from CV → Experience, Education, Publications, "
                      "Skills, Grants, Awards and Languages, plus your name and portrait here.",
        ),
    ]

    edit_handler = TabbedInterface(
        [
            ObjectList(identity_panels, heading="Identity"),
            ObjectList(now_panels, heading="Now"),
            ObjectList(about_panels, heading="About"),
            ObjectList(uses_panels, heading="/uses"),
            ObjectList(cv_panels, heading="CV"),
        ]
    )

    class Meta:
        verbose_name = "Profile"
        verbose_name_plural = "Profile"


class UsesCategory(DragOrder, ClusterableModel):
    """A section of the /uses page (Editor, Pipelines, ...) with its items inline."""

    heading = models.CharField(max_length=80, help_text="e.g. Editor, Bioinformatics, Homelab.")

    class Meta:
        ordering = ("order", "id")
        verbose_name = "Uses category"
        verbose_name_plural = "Uses categories"

    def __str__(self):
        return self.heading

    def item_count(self):
        return self.items.count()

    item_count.short_description = "Items"

    panels = [
        FieldPanel("heading"),
        InlinePanel("items", heading="Items", label="Item"),
    ]


class UsesItem(Orderable, ClusterableModel):
    category = ParentalKey(UsesCategory, on_delete=models.CASCADE, related_name="items")
    name = models.CharField(max_length=120, help_text="Tool / app / piece of gear.")
    detail = models.CharField(max_length=200, blank=True, help_text="Optional short note.")
    url = models.URLField("URL", blank=True, help_text="Optional link.")
    projects = ParentalManyToManyField(
        "cms.PortfolioProjectPage", blank=True, related_name="+",
        help_text="Projects that use this item (the filter chips on /uses).",
    )
    this_site = models.BooleanField(default=False, help_text="Used to build this site.")

    panels = [
        FieldRowPanel([FieldPanel("name"), FieldPanel("detail")]),
        FieldPanel("url"),
        FieldPanel("projects", widget=forms.CheckboxSelectMultiple),
        FieldPanel("this_site"),
    ]

    def __str__(self):
        return self.name


PUB_TYPE_CHOICES = [
    ("journal",      "Journal Article"),
    ("conference",   "Conference Paper"),
    ("preprint",     "Preprint"),
    ("thesis",       "Thesis / Dissertation"),
    ("book_chapter", "Book Chapter"),
    ("other",        "Other"),
]

PUB_TYPE_ORDER = ["journal", "conference", "preprint", "thesis", "book_chapter", "other"]


class Publication(TieBreak):
    title          = models.CharField(max_length=500)
    authors        = models.TextField(help_text="Author list as displayed, e.g. 'Correia R, Smith J, Jones A'.")
    highlight_name = models.CharField(
        max_length=100, blank=True,
        help_text="Your name as it appears in authors — will be bolded in the CV.",
    )
    venue          = models.CharField(max_length=300, help_text="Journal or conference name.")
    year           = models.PositiveIntegerField()
    pub_type       = models.CharField("Type", max_length=20, choices=PUB_TYPE_CHOICES, default="journal")
    doi            = models.CharField("DOI", max_length=150, blank=True, help_text="e.g. 10.1093/nar/gkab123. Links the title.")
    url            = models.URLField("URL", blank=True, help_text="Used when there is no DOI.")
    abstract       = models.TextField(blank=True)
    orcid_put_code = models.CharField(
        "ORCID record id", max_length=50, blank=True, db_index=True,
        help_text="Set by the ORCID sync; it matches this entry on the next sync.")
    citation_count = models.IntegerField(default=0, help_text="Updated by the citation sync.")
    featured       = models.BooleanField(default=False)

    class Meta:
        ordering = ["-year", "order", "id"]
        verbose_name = "Publication"
        verbose_name_plural = "Publications"

    def __str__(self):
        return f"({self.year}) {self.title[:80]}"

    @property
    def authors_display(self):
        """Return authors string with highlight_name wrapped in <strong>."""
        if not self.highlight_name:
            return self.authors
        return self.authors.replace(self.highlight_name, f"<strong>{self.highlight_name}</strong>", 1)

    @property
    def link(self):
        if self.doi:
            return f"https://doi.org/{self.doi}"
        return self.url

    panels = [
        MultiFieldPanel(
            [
                FieldPanel("title"),
                FieldPanel("authors"),
                FieldPanel("highlight_name"),
                FieldPanel("venue"),
                FieldPanel("year"),
                FieldPanel("pub_type"),
            ],
            heading="Publication",
        ),
        MultiFieldPanel(
            [FieldPanel("doi"), FieldPanel("url")],
            heading="Links",
        ),
        MultiFieldPanel(
            [
                FieldPanel("abstract"),
                FieldPanel("featured"),
                FieldPanel("order"),
            ],
            heading="Details",
        ),
        MultiFieldPanel(
            [FieldPanel("citation_count", read_only=True), FieldPanel("orcid_put_code", read_only=True)],
            heading="Synced (read-only)",
        ),
    ]


SKILL_GROUP_COLORS = [
    ("blue", "Blue"),
    ("green", "Green"),
    ("amber", "Amber"),
    ("red", "Red"),
    ("purple", "Purple"),
]


class SkillGroup(DragOrder):
    """A heading on the About page's skills section (e.g. Computational, Biology, Lab)."""

    name = models.CharField(max_length=60, help_text="Heading shown above the group's skills.")
    slug = models.SlugField(
        max_length=60, unique=True, blank=True,
        help_text="Stable id for the group; filled from the name when left empty.",
    )
    color = models.CharField(
        max_length=10, choices=SKILL_GROUP_COLORS, default="blue",
        help_text="Colour of the dot beside the heading.",
    )

    class Meta:
        ordering = ("order", "id")
        verbose_name = "Skill group"
        verbose_name_plural = "Skill groups"

    def __str__(self):
        return self.name

    @classmethod
    def computational(cls):
        return cls.objects.get_or_create(
            slug="computational", defaults={"name": "Computational", "color": "blue", "order": 0}
        )[0]

    @classmethod
    def biology(cls):
        return cls.objects.get_or_create(
            slug="biology", defaults={"name": "Biology", "color": "green", "order": 1}
        )[0]

    def save(self, *args, **kwargs):
        if not self.slug:
            base = slugify(self.name)[:50] or "group"
            slug, n = base, 2
            while SkillGroup.objects.filter(slug=slug).exclude(pk=self.pk).exists():
                slug, n = f"{base}-{n}", n + 1
            self.slug = slug
        super().save(*args, **kwargs)

    panels = [
        FieldPanel("name"),
        FieldPanel("color"),
        FieldPanel("slug"),
    ]


class Skill(DragOrder, Timestamped):
    name = models.CharField(max_length=80)
    group = models.ForeignKey(
        SkillGroup, on_delete=models.PROTECT, related_name="skills",
        help_text="Which heading this skill sits under. Add groups under CV → Skill groups.",
    )
    description = models.CharField(max_length=240, blank=True)
    active = models.BooleanField(default=True)
    icon = models.CharField(
        max_length=64,
        blank=True,
        help_text="Optional Bootstrap Icon class (e.g., 'bi-code-slash').",
    )

    class Meta:
        ordering = ("order", "id")
        verbose_name = "Skill"
        verbose_name_plural = "Skills"

    def __str__(self):
        return self.name

    panels = [
        FieldPanel("name"),
        FieldPanel("group"),
        FieldPanel("description"),
        FieldPanel("icon"),
        FieldPanel("active"),
    ]


# ---------- portfolio ----------
# BACKWARDS COMPATIBLE DO NOT REMOVE
def portfolio_upload_to(instance, filename):
    """
    Backwards-compat function required by migration 0005.
    Keep this importable forever, or until you squash migrations.
    """
    # If you have a new function elsewhere, delegate to it:
    # from .utils import new_portfolio_upload_to
    # return new_portfolio_upload_to(instance, filename)

    # Minimal safe fallback:
    name, ext = os.path.splitext(filename)
    # Try using a slug if your model has one; otherwise bucket by pk.
    slug = getattr(instance, "slug", None) or f"item-{getattr(instance, 'pk', 'new')}"
    return f"portfolio/{slug}/{uuid.uuid4().hex}{ext.lower()}"
# The public site's words live in site_text.py; imported here so Django registers the model.
from .site_text import SiteText  # noqa: E402,F401
