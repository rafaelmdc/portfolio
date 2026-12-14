# main/models.py
from django import forms
from django.db import models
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


class Education(SpanMixin, models.Model):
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
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "-start_year", "-start_month"]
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


class Experience(SpanMixin, ClusterableModel):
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
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "-start_year", "-start_month"]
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


class Grant(SpanMixin, models.Model):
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
    orcid_put_code = models.CharField(max_length=50, blank=True, db_index=True)
    order          = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["-start_year", "-start_month", "order", "id"]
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
        FieldPanel("orcid_put_code"),
        FieldPanel("order"),
    ]


class Award(models.Model):
    title       = models.CharField(max_length=300)
    issuer      = models.CharField(max_length=200)
    year        = models.PositiveIntegerField(null=True, blank=True)
    description = models.TextField(blank=True)
    url         = models.URLField(blank=True)
    order       = models.PositiveIntegerField(default=0)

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


class Language(models.Model):
    name       = models.CharField(max_length=80)
    level      = models.CharField(max_length=20, choices=LANGUAGE_LEVEL_CHOICES, default="fluent")
    order      = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]
        verbose_name = "Language"
        verbose_name_plural = "Languages"

    def __str__(self):
        return f"{self.name} ({self.get_level_display()})"

    panels = [
        FieldPanel("name"),
        FieldPanel("level"),
        FieldPanel("order"),
    ]


# ---------- consolidated site content (Wagtail settings) ----------
# (Legacy SiteCopy / SiteAsset key-value models were removed once their data was
#  migrated into SiteContent below; site_upload_to is kept for old migrations.)
@register_setting
class SiteContent(BaseGenericSetting):
    """
    Single global home for the editable copy + profile images that used to live
    in the SiteCopy / SiteAsset key-value tables. Edited under Wagtail
    Settings → Site content. Profile images are Wagtail images (renditions).
    """

    about_title          = models.CharField(max_length=200, blank=True, default="About")
    about_lead           = models.TextField(blank=True)
    about_intro_headline = models.CharField(max_length=300, blank=True)
    about_intro_body     = models.TextField(blank=True)
    about_quote          = models.TextField(blank=True)
    skills_title         = models.CharField(max_length=200, blank=True, default="Skills")
    skills_lead          = models.TextField(blank=True)

    # Personal / contact identity — feeds the CV PDF and the contact section.
    full_name    = models.CharField(max_length=120, blank=True, default="Rafael Correia")
    role_title   = models.CharField(
        max_length=160, blank=True, default="Software Developer & Researcher",
        help_text="Headline role, shown on the CV.",
    )
    email        = models.EmailField(blank=True, default="rafaelmdcorreia@gmail.com")
    linkedin_url = models.URLField(
        blank=True,
        default="https://linkedin.com/in/rafael-alexandre-correia-2b8a33213",
    )

    github_username      = models.CharField(
        max_length=100, blank=True,
        help_text="GitHub username, used to show live repo/stars stats.",
    )

    # ---- Hero copy (all editable, with sensible defaults) ----
    hero_eyebrow   = models.CharField(
        max_length=200, blank=True, default="MSc Bioinformatics · biology ∩ data")
    hero_headline  = models.CharField(
        max_length=200, blank=True,
        default="I turn biological questions into reproducible code.",
        help_text="Leave blank to restore the default headline.")
    hero_highlight = models.CharField(
        max_length=100, blank=True, default="reproducible code.",
        help_text="Part of the headline to highlight (must appear in the headline). Leave blank to restore the default.")
    hero_cta_primary   = models.CharField(
        max_length=60, blank=True, default="cd ~/work",
        help_text="Leave blank to hide this button.")
    hero_cta_secondary = models.CharField(
        max_length=60, blank=True, default="cat cv.pdf",
        help_text="Leave blank to hide this button.")

    # ---- Contact copy + which buttons show ----
    # deprecated: moved to SiteText.home_contact_*; drop in a follow-up release
    contact_headline = models.CharField(
        max_length=200, blank=True,
        default="Let's turn biology into something runnable.")
    contact_note = models.CharField(
        max_length=200, blank=True,
        default="always happy to talk research, code, or collaboration")
    contact_show_email    = models.BooleanField(default=True)
    contact_show_github   = models.BooleanField(default=True)
    contact_show_linkedin = models.BooleanField(default=True)
    contact_show_blog     = models.BooleanField(default=True)

    # ---- About "at a glance" stats — each row toggleable ----
    about_focus = models.CharField(
        max_length=120, blank=True, default="bioinformatics · genomics",
        help_text="Value shown for the 'focus' row.")
    stat_focus        = models.BooleanField(default=True, verbose_name="Show focus")
    stat_repos        = models.BooleanField(default=False, verbose_name="Show public repos")
    stat_stars        = models.BooleanField(default=True, verbose_name="Show total stars")
    stat_language     = models.BooleanField(default=True, verbose_name="Show top language")
    stat_followers    = models.BooleanField(default=False, verbose_name="Show followers")
    stat_commits      = models.BooleanField(default=True, verbose_name="Show commits")
    stat_publications = models.BooleanField(default=True, verbose_name="Show publications")
    stat_honors       = models.BooleanField(default=False, verbose_name="Show honors")

    # Extra at-a-glance rows
    building_since = models.PositiveSmallIntegerField(
        null=True, blank=True,
        help_text="Year you started building/coding. Shown as a 'building since' row.")
    current_status = models.CharField(
        max_length=120, blank=True,
        help_text="Short status line, e.g. 'MSc Bioinformatics @ NOVA'. Shown as 'currently'.")
    primary_domain = models.CharField(
        max_length=120, blank=True,
        help_text="Your main field, e.g. 'genomics · pipelines'. Shown as 'domain'.")
    stat_building     = models.BooleanField(default=True, verbose_name="Show 'building since'")
    stat_projects     = models.BooleanField(default=True, verbose_name="Show projects shipped")
    stat_status       = models.BooleanField(default=True, verbose_name="Show current status")
    stat_domain       = models.BooleanField(default=False, verbose_name="Show primary domain")

    # ---- CV PDF (auto-generated into a Wagtail Document, cached) ----
    CV_REFRESH_CHOICES = [("daily", "Daily"), ("weekly", "Weekly")]
    cv_enabled = models.BooleanField(
        default=True, help_text="Show the 'Open CV' button on the site.",
    )
    cv_refresh = models.CharField(
        max_length=10, choices=CV_REFRESH_CHOICES, default="weekly",
        help_text="How often the CV PDF is regenerated from your CMS data.",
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
    )
    home_profile = models.ForeignKey(
        "wagtailimages.Image", null=True, blank=True,
        on_delete=models.SET_NULL, related_name="+",
    )

    # ---- Now and personality ----
    location = models.CharField(max_length=60, blank=True, default="Porto, PT")
    now = models.TextField(
        max_length=280, blank=True, help_text="What you are doing now. Empty hides the Now line."
    )
    now_updated = models.DateField(null=True, blank=True)
    fortunes = StreamField(
        [("fact", blocks.TextBlock())],
        blank=True, use_json_field=True,
        help_text="Short biology facts for the fortune box. Empty hides the box.",
    )
    neofetch = StreamField(
        [("row", NeofetchRowBlock())],
        blank=True, use_json_field=True,
        help_text='Rows for the About page neofetch card, e.g. "OS: Fedora", '
                  '"Shell: fish", "Editor: Neovim". Uptime and Projects are added automatically.',
    )

    # ---- /uses page ----
    uses_intro = models.CharField(
        max_length=250, blank=True,
        help_text="Short intro line for the /uses page.")
    # deprecated: /uses items moved to the UsesCategory / UsesItem snippets
    # (migration 0046 copied them); drop in a follow-up release.
    uses = StreamField(
        [("category", UsesCategoryBlock())],
        blank=True, use_json_field=True,
        help_text="Deprecated: edit /uses under the Uses menu.")
    uses_updated = models.DateField(null=True, blank=True)

    # Grouped into tabs to keep this (large) settings model manageable.
    identity_panels = [
        MultiFieldPanel(
            [
                FieldPanel("full_name"),
                FieldPanel("role_title"),
                FieldPanel("email"),
                FieldPanel("linkedin_url"),
                FieldPanel("github_username"),
            ],
            heading="Personal / contact",
        ),
        MultiFieldPanel(
            [FieldPanel("about_profile"), FieldPanel("home_profile")],
            heading="Profile images",
        ),
    ]

    hero_panels = [
        MultiFieldPanel(
            [
                FieldPanel("hero_eyebrow"),
                FieldPanel("hero_headline"),
                FieldPanel("hero_highlight"),
                FieldPanel("hero_cta_primary"),
                FieldPanel("hero_cta_secondary"),
            ],
            heading="Hero copy",
        ),
    ]

    about_panels = [
        MultiFieldPanel(
            [
                FieldPanel("about_title"),
                FieldPanel("about_lead"),
                FieldPanel("about_intro_headline"),
                FieldPanel("about_intro_body"),
                FieldPanel("about_quote"),
            ],
            heading="About copy",
        ),
        MultiFieldPanel(
            [FieldPanel("neofetch")],
            heading="Neofetch card",
            help_text="The key/value card beside the portrait on the About page. Your rows "
                      "come first; Uptime (from 'Building since' below) and Projects (the "
                      "number of live project pages) are added after them automatically.",
        ),
        MultiFieldPanel(
            [
                FieldPanel("about_focus"),
                FieldPanel("stat_focus"),
                FieldPanel("stat_repos"),
                FieldPanel("stat_stars"),
                FieldPanel("stat_language"),
                FieldPanel("stat_followers"),
                FieldPanel("stat_commits"),
                FieldPanel("stat_publications"),
                FieldPanel("stat_honors"),
                FieldPanel("building_since"),
                FieldPanel("stat_building"),
                FieldPanel("stat_projects"),
                FieldPanel("current_status"),
                FieldPanel("stat_status"),
                FieldPanel("primary_domain"),
                FieldPanel("stat_domain"),
            ],
            heading="About — at-a-glance stats",
        ),
        MultiFieldPanel(
            [FieldPanel("skills_title"), FieldPanel("skills_lead")],
            heading="Skills copy",
        ),
    ]

    contact_panels = [
        MultiFieldPanel(
            [
                FieldPanel("contact_show_email"),
                FieldPanel("contact_show_github"),
                FieldPanel("contact_show_linkedin"),
                FieldPanel("contact_show_blog"),
            ],
            heading="Contact section",
        ),
    ]

    personality_panels = [
        MultiFieldPanel(
            [
                FieldPanel("location"),
                FieldPanel("now"),
                FieldPanel("now_updated"),
                FieldPanel("fortunes"),
            ],
            heading="Now and personality",
        ),
    ]

    uses_panels = [
        MultiFieldPanel(
            [FieldPanel("uses_intro"), FieldPanel("uses_updated")],
            heading="/uses page",
            help_text="The tools themselves are edited under Uses in the main menu: "
                      "one entry per category, with its items listed inside it.",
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
        ),
    ]

    edit_handler = TabbedInterface(
        [
            ObjectList(identity_panels, heading="Identity"),
            ObjectList(hero_panels, heading="Hero"),
            ObjectList(about_panels, heading="About & Skills"),
            ObjectList(contact_panels, heading="Contact"),
            ObjectList(personality_panels, heading="Now"),
            ObjectList(uses_panels, heading="/uses"),
            ObjectList(cv_panels, heading="CV"),
        ]
    )

    class Meta:
        verbose_name = "Site content"


class UsesCategory(ClusterableModel):
    """A section of the /uses page (Editor, Pipelines, ...) with its items inline."""

    heading = models.CharField(max_length=80, help_text="e.g. Editor, Bioinformatics, Homelab.")
    order = models.PositiveIntegerField(default=0, db_index=True)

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
        FieldRowPanel([FieldPanel("heading"), FieldPanel("order")]),
        InlinePanel("items", heading="Items", label="Item"),
    ]


class UsesItem(Orderable, ClusterableModel):
    category = ParentalKey(UsesCategory, on_delete=models.CASCADE, related_name="items")
    name = models.CharField(max_length=120, help_text="Tool / app / piece of gear.")
    detail = models.CharField(max_length=200, blank=True, help_text="Optional short note.")
    url = models.URLField(blank=True, help_text="Optional link.")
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


class Publication(models.Model):
    title          = models.CharField(max_length=500)
    authors        = models.TextField(help_text="Author list as displayed, e.g. 'Correia R, Smith J, Jones A'.")
    highlight_name = models.CharField(
        max_length=100, blank=True,
        help_text="Your name as it appears in authors — will be bolded in the CV.",
    )
    venue          = models.CharField(max_length=300, help_text="Journal or conference name.")
    year           = models.PositiveIntegerField()
    pub_type       = models.CharField(max_length=20, choices=PUB_TYPE_CHOICES, default="journal")
    doi            = models.CharField(max_length=150, blank=True)
    url            = models.URLField(blank=True)
    abstract       = models.TextField(blank=True)
    orcid_put_code = models.CharField(max_length=50, blank=True, db_index=True)
    citation_count = models.IntegerField(default=0)
    featured       = models.BooleanField(default=False)
    order          = models.PositiveIntegerField(default=0)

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
                FieldPanel("citation_count"),
                FieldPanel("featured"),
                FieldPanel("order"),
            ],
            heading="Details",
        ),
        FieldPanel("orcid_put_code"),
    ]


SKILL_GROUP_COLORS = [
    ("blue", "Blue"),
    ("green", "Green"),
    ("amber", "Amber"),
    ("red", "Red"),
    ("purple", "Purple"),
]


class SkillGroup(models.Model):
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
    order = models.PositiveIntegerField(default=0, db_index=True)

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
        FieldPanel("order"),
        FieldPanel("slug"),
    ]


class Skill(Timestamped):
    name = models.CharField(max_length=80)
    group = models.ForeignKey(
        SkillGroup, on_delete=models.PROTECT, related_name="skills",
        help_text="Which heading this skill sits under. Add groups under CV → Skill groups.",
    )
    description = models.CharField(max_length=240, blank=True)
    order = models.PositiveIntegerField(default=0, db_index=True)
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
        FieldPanel("order"),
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
