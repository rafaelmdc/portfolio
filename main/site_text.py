"""Every word of the public site that is not page content, editable in Wagtail.

`TEXT` is the single table: (name, default, multiline). The SiteText model builds
one field per row, the API serialises them all under `text`, and the frontend's
`lib/text-defaults.ts` mirrors the defaults for when the API is down (a Vitest
test keeps its keys equal to the fixtures'). The defaults are the board's text,
so a fresh database renders the board exactly.

Terminal punctuation that is only styling ($, ##, [ ], ~/, arrows, middots) stays
in the components; a field holds the words.
"""
from decimal import Decimal

from django.db import models
from wagtail import blocks
from wagtail.admin.panels import FieldPanel, MultiFieldPanel, ObjectList, TabbedInterface
from wagtail.contrib.settings.models import BaseGenericSetting, register_setting
from wagtail.fields import StreamField

MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec"

# (heading, [(name, default, multiline)])
HOME = [
    ("Hero", [
        ("hero_whoami", "whoami", False),
        ("hero_greeting", "Hi, I’m", False),
        ("hero_now_label", "Now", False),
        ("hero_portrait_mode", "RGB", False),
    ]),
    ("Species hover card", [
        ("species_label", "species:", False),
        ("species_name", "Homo sapiens", False),
        ("species_db", "NCBI:txid", False),
        ("species_taxid", "9606", False),
        ("species_taxonomy_label", "taxonomy", False),
        ("species_authority", "Linnaeus, 1758", False),
        ("species_lineage", "Eukaryota › Metazoa › Chordata › Mammalia › Primates › Hominidae ›", False),
        ("species_genus", "Homo", False),
        ("species_genome_label", "genome", False),
        ("species_count", "GRCh38 · ~3.1 Gb · 2n = 46", False),
        ("species_specimen_label", "specimen", False),
        ("species_note", "n = 1 · rafael · biologist, coder", False),
    ]),
    ("Location hover card", [
        ("location_prefix", "loc:", False),
        ("location_label", "", False),   # blank: SiteContent.location
        ("compass_n", "N", False),
        ("compass_s", "S", False),
        ("compass_e", "E", False),
        ("compass_w", "W", False),
        ("location_tz", "WET · UTC+0", False),
        ("location_map_alt", "Dot map of mainland Portugal with Porto marked", False),
        ("location_map_other", "Lisboa", False),
    ]),
    ("Genome browser", [
        ("genome_handle", "rafael.v2026", False),
        ("genome_chrom", "chrR", False),
        ("genome_tracks_label", "tracks", False),
        ("genome_caption", "a career, in a genome browser", False),
        ("genome_axis_label", "year", False),
        ("genome_track_education", "education", False),
        ("genome_track_research", "research", False),
        ("genome_track_awards", "awards", False),
        ("genome_track_projects", "projects", False),
        ("genome_select", "select a feature", False),
        ("genome_open", "open", False),
        ("genome_present", "present", False),
        ("genome_phone_label", "career", False),
        ("genome_hint", "click a feature · tracks come from the CV in the CMS", False),
    ]),
    ("History", [
        ("history_eyebrow", "history", False),
        ("history_title", "From pipetting to pipelines, in three moves", False),
        ("history_highlight", "in three moves", False),
        ("history_note_1", "The polyQ work won Best Poster at the 18th IJUP, the University of Porto Young Researchers Meeting.", True),
        ("history_note_2", "Every project since has the same itch: I want to see how a number was produced.", True),
        ("history_link", "Full timeline and CV", False),
    ]),
    ("Work", [
        ("home_flagship_eyebrow", "work/flagship", False),
        ("flagship_problem", "problem", False),
        ("flagship_part", "my part", False),
        ("flagship_result", "result", False),
        ("flagship_status", "status", False),
        ("flagship_case", "case study", False),
        ("flagship_source", "source", False),
        ("flagship_docs", "docs", False),
        ("home_work_eyebrow", "work", False),
        ("home_work_title", "Tools, atlases and analyses, mostly about checking things", False),
        ("home_work_highlight", "mostly about checking things", False),
        ("home_work_link", "All work", False),
        ("home_work_cmd", "head README.md", False),
        ("home_work_stack", "stack:", False),
        ("home_work_case", "case", False),
    ]),
    ("Writing", [
        ("home_writing_eyebrow", "writing", False),
        ("home_writing_title", "git log --writing", False),
        ("home_writing_link", "All writing", False),
        ("home_fortune_title", "fortune", False),
        ("home_fortune_cmd", "fortune -s biology", False),
        ("home_fortune_again", "run again", False),
        ("date_months", MONTHS, False),
        ("date_minutes", "min", False),
    ]),
    ("Recognition", [
        ("home_proof_label", "Recognition and places", False),
    ]),
    ("Contact", [
        ("home_contact_eyebrow", "contact", False),
        ("home_contact_title", "Let’s make scientific research easier to reproduce.", False),
        ("home_contact_note", "thesis projects, internships, or a pipeline\nthat needs a second pair of eyes", True),
        ("contact_win_title", "zsh", False),
        ("contact_cmd", "echo \"hi {name}, saw your work\" | mail {name}", False),
        ("contact_link_mail", "mail {name}", False),
        ("contact_link_github", "open github", False),
        ("contact_link_linkedin", "open linkedin", False),
        ("contact_link_cv", "cat cv.pdf", False),
    ]),
]

WORK = [
    ("Work index", [
        ("work_cmd", "ls ~/work", False),
        ("work_count", "{n} projects", False),
        ("work_count_one", "{n} project", False),
        ("work_title", "Things I built to answer a question properly", False),
        ("work_highlight", "answer a question properly", False),
        ("work_lede", "Tools, atlases, analyses and a few things for fun. Each page starts with the problem, "
                      "says what I owned, and keeps the technical detail one click away.", True),
        ("work_note_1", "{n} projects across pipelines, microbiome evidence, comparative genomics and outreach.", True),
        ("work_note_2", "Everything with a [source] chip is open on GitHub.", True),
        ("work_filter_aria", "Filter by kind", False),
        ("work_filter_all", "all", False),
        ("work_view_aria", "View", False),
        ("work_view_grid", "Figures", False),
        ("work_view_list", "Bibliography", False),
        ("work_case", "case study", False),
        ("work_case_short", "case", False),
        ("work_source", "source", False),
        ("work_empty", "ls: no projects match --{category}", False),
        ("work_meta_title", "Work — Rafael Correia", False),
        ("work_meta_description", "Tools, atlases, analyses and a few things for fun: bioinformatics projects, "
                                  "each with the problem, my part and the result.", True),
    ]),
    ("Case study", [
        ("case_cmd", "cat ~/work/{slug}/README.md", False),
        ("case_badge_status", "status", False),
        ("case_label_role", "Role", False),
        ("case_label_status", "Status", False),
        ("case_label_stack", "Stack", False),
        ("case_result", "result", False),
        ("case_problem", "The problem", False),
        ("case_built", "What I built", False),
        ("case_outcome", "The result", False),
        ("case_show", "Show", False),
        ("case_hide", "Hide", False),
        ("case_clone", "git clone {slug}", False),
        ("case_live", "live", False),
        ("case_back", "cd ..", False),
        ("case_related", "Related", False),
        ("project_meta_suffix", "— Rafael Correia", False),
        ("code_copy", "copy", False),
        ("code_copied", "copied", False),
        ("code_copy_aria", "Copy code", False),
    ]),
]

CHROME = [
    ("Navigation", [
        ("site_handle", "rafael", False),
        ("nav_home", "home", False),
        ("nav_work", "work", False),
        ("nav_write", "write", False),
        ("nav_about", "about", False),
        ("nav_uses", "uses", False),
        ("nav_aria", "Main", False),
        ("nav_phone_aria", "Sections", False),
        ("nav_branch", "main", False),
        ("theme_label", "Switch theme", False),
        ("dock_label", "Quick navigation", False),
        ("dock_top_title", "back to top", False),
        ("dock_top", "gg", False),
    ]),
    ("Boot screen", [
        ("boot_lines", (
            "rafael.os 2026.12 (tty1)\n"
            "Mounted /home/rafael [ ok ]\n"
            "Loaded genome rafael.v2026 · 4 tracks [ ok ]\n"
            "Started curiosity.service [ ok ]\n"
            "useless-facts cache is full [ warn ]\n"
            "rafael login: guest"
        ), True),
    ]),
    ("Footer", [
        ("footer_fn_name", "rafael.duarte-correia()", False),
        ("footer_quote", "Equal parts biologist, coder, and a connoisseur of useless facts.", True),
        ("footer_buffers_title", "open a buffer", False),
        ("footer_remotes_title", "remotes", False),
        ("footer_buf_work", ":e work/", False),
        ("footer_buf_writing", ":e writing/", False),
        ("footer_buf_about", ":e about.md", False),
        ("footer_buf_uses", ":e uses.yml", False),
        ("footer_short_work", "work", False),
        ("footer_short_writing", "writing", False),
        ("footer_short_about", "about", False),
        ("footer_short_uses", "uses", False),
        ("remote_github", "origin → github", False),
        ("remote_github_short", "github", False),
        ("remote_linkedin", "linkedin", False),
        ("remote_linkedin_short", "linkedin", False),
        ("remote_orcid", "orcid", False),
        ("remote_orcid_short", "orcid", False),
        ("rss_label", "rss.xml", False),
        ("rss_short", "rss", False),
        ("footer_phone_buffers", ":e", False),
        ("footer_phone_remotes", "remotes", False),
        ("footer_phone_theme", ":set theme", False),
        ("footer_mode", "NORMAL", False),
        ("footer_file", "~/rafael/index.md", False),
        ("footer_encoding", "utf-8 · unix · porto", False),
        ("footer_seq", "ATG … TAG", False),
        ("footer_wq", ":wq", False),
        ("footer_signoff", "stop codon reached, thanks for reading", False),
        ("palette_placeholder", "Search posts, projects, sections…", False),
        ("palette_empty", "No matches", False),
        ("palette_post", "post", False),
        ("palette_project", "project", False),
        ("minimap_label", "minimap", False),
    ]),
]

ERRORS = [
    ("Not found (404)", [
        ("error_404_code", "404 — not found", False),
        ("error_404_title", "This page didn't sequence.", False),
        ("error_404_body", "The link may be broken or the page may have moved. Try the home page, or hit {key} to search.", True),
        ("error_home", "Home", False),
        ("error_404_blog", "Read the blog", False),
    ]),
    ("Server error (500)", [
        ("error_500_code", "500 — something broke", False),
        ("error_500_title", "A pipeline step failed.", False),
        ("error_500_body", "An unexpected error occurred. You can try again, or head back home.", True),
        ("error_retry", "Try again", False),
    ]),
]

# Help shown under fields whose format is not obvious.
HELP = {
    "boot_lines": "One row per line. End a line with [ ok ] or [ warn ] to give it that "
                  "marker in front; other lines print as they are. The cursor sits after the last line.",
    "date_months": "The 12 month abbreviations, January first, separated by spaces.",
    "date_minutes": "The word after the reading time, e.g. 'min'.",
    "contact_cmd": "Placeholder: {name} is the first name, lowercase. Text in double quotes is highlighted.",
    "contact_link_mail": "Placeholder: {name} is the first name, lowercase.",
    "error_404_body": "Placeholder: {key} is replaced by the search shortcut key. Leave it out to omit the key.",
    "history_highlight": "A phrase inside the history title that gets the highlight.",
    "home_work_highlight": "A phrase inside the title that gets the highlight. Blank for none.",
    "location_label": "Blank uses the location from Site content.",
    "compass_n": "Compass letters in the coordinates, e.g. use O for west in Portuguese.",
    "site_handle": "Lowercase first name used in the navigation bar and as a fallback.",
    "hero_greeting": "Shown before the name in the hero line.",
    "work_count": "Placeholder: {n} is the number of projects shown.",
    "work_count_one": "Used when exactly one project is shown. Placeholder: {n}.",
    "work_highlight": "A phrase inside the title that gets the highlight. Blank for none.",
    "work_note_1": "Margin note on desktop. Placeholder: {n} is the number of projects. Blank hides it.",
    "work_filter_all": "The word after the dashes on the filter chip that shows every project (--all).",
    "work_empty": "Shown when a filter matches nothing. Placeholder: {category} is the filter name.",
    "work_meta_title": "The browser tab title of the Work page.",
    "work_meta_description": "The description search engines and link previews show for the Work page.",
    "case_cmd": "Placeholder: {slug} is the project's URL name.",
    "case_clone": "The source button. Placeholder: {slug} is the project's URL name.",
    "project_meta_suffix": "Added after a project's title in the browser tab. Blank for none. "
                           "A project's own SEO title and description (Promote tab) win over its title and subtitle.",
}
PANEL_HELP = "A blank field hides its element wherever that makes sense (a heading, a link, a note)."

TABS = [("Home", HOME), ("Work", WORK), ("Chrome", CHROME), ("Errors", ERRORS)]

TEXT = [row for _, groups in TABS for _, rows in groups for row in rows]
DEFAULTS = {name: default for name, default, _ in TEXT}


class MoveBlock(blocks.StructBlock):
    years = blocks.CharBlock(max_length=20)
    title = blocks.CharBlock(max_length=80)
    body = blocks.RichTextBlock(features=["bold", "italic", "link"])

    class Meta:
        icon = "time"
        label_format = "{years} · {title}"


DEFAULT_MOVES = [
    ("2019–2022", "The bench",
     "Biotechnology course, then a traineeship at ICBAS purifying compounds from "
     "<i>Aspergillus stellatus</i>: chromatography, NMR, mass spec."),
    ("2022–2025", "The switch",
     "BSc Biology at FCUP and a traineeship at i3S writing pipelines for polyglutamine "
     "tracts across Deuterostome genomes."),
    ("2025–now", "The tools",
     "MSc Bioinformatics at FCUP, gut-microbiome research at ESS Porto, and COMENI and "
     "Braidworks on the side."),
]


def default_history():
    return [
        {"type": "move", "value": {"years": y, "title": t, "body": f"<p>{b}</p>"}}
        for y, t, b in DEFAULT_MOVES
    ]


def _field(default, multiline):
    if multiline:
        return models.TextField(blank=True, default=default)
    return models.CharField(max_length=300, blank=True, default=default)


def _panels(groups):
    return [
        MultiFieldPanel(
            [FieldPanel(n, help_text=HELP[n]) if n in HELP else FieldPanel(n) for n, _, _ in rows],
            heading=heading,
        )
        for heading, rows in groups
    ]


@register_setting
class SiteText(BaseGenericSetting):
    """The public site's words. Settings → Site text."""

    # One field per row of TEXT (blank allowed: a blank field shows nothing).
    locals().update({name: _field(d, m) for name, d, m in TEXT})

    location_lat = models.DecimalField(
        max_digits=8, decimal_places=4, null=True, blank=True, default=Decimal("41.1579"),
        help_text="Places the pin on the dot map of Portugal (36.9 to 42.2). "
                  "Outside Portugal the pin is hidden.")
    location_lon = models.DecimalField(
        max_digits=8, decimal_places=4, null=True, blank=True, default=Decimal("-8.6291"),
        help_text="Longitude, -9.6 to -6.1 for the pin to show.")
    history = StreamField(
        [("move", MoveBlock())], blank=True, use_json_field=True, default=default_history,
        help_text="The moves of the history section. Empty hides the section.")

    edit_handler = TabbedInterface([
        ObjectList(
            _panels(HOME[:3])
            + [MultiFieldPanel([FieldPanel("location_lat"), FieldPanel("location_lon")],
                               heading="Pin position")]
            + _panels(HOME[3:5])
            + [FieldPanel("history")]
            + _panels(HOME[5:]),
            heading="Home", help_text=PANEL_HELP),
        ObjectList(_panels(WORK), heading="Work", help_text=PANEL_HELP),
        ObjectList(_panels(CHROME), heading="Chrome", help_text=PANEL_HELP),
        ObjectList(_panels(ERRORS), heading="Errors", help_text=PANEL_HELP),
    ])

    class Meta:
        verbose_name = "Site text"
        verbose_name_plural = "Site text"
