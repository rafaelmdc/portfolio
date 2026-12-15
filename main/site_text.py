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
from django.contrib.contenttypes.fields import GenericRelation
from wagtail.contrib.settings.models import BaseGenericSetting
from wagtail.models import RevisionMixin
from wagtail.fields import StreamField

MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec"

# (heading, [(name, default, multiline)])
HOME = [
    ("Hero", [
        ("hero_whoami", "whoami", False),
        ("hero_greeting", "Hi, I’m", False),
        ("hero_now_label", "Now", False),
        ("hero_portrait_mode", "RGB", False),
        ("hero_eyebrow", "MSc Bioinformatics · biology ∩ data", False),
        ("hero_headline", "I turn biological questions into reproducible code.", False),
        ("hero_highlight", "reproducible code.", False),
        ("hero_cta_primary", "cd ~/work", False),
        ("hero_cta_secondary", "cat cv.pdf", False),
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
        ("genome_caption", "", False),
        ("genome_axis_label", "year", False),
        ("genome_track_education", "education", False),
        ("genome_track_research", "research", False),
        ("genome_track_awards", "awards", False),
        ("genome_track_projects", "projects", False),
        ("genome_select", "hover a feature · click to pin it · ←→ to walk", False),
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
        ("work_meta_title", "~/work", False),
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
        ("case_planned", "planned", False),
        ("case_tab_readme", "README.md", False),
        ("case_tab_figure", "figure", False),
        ("case_problem", "The problem", False),
        ("case_built", "What I built", False),
        ("case_outcome", "The result", False),
        ("case_show", "Show", False),
        ("case_hide", "Hide", False),
        ("case_details", "Details", False),
        ("case_clone", "git clone {slug}", False),
        ("case_live", "live", False),
        ("case_back", "cd ..", False),
        ("case_related", "Related", False),
        ("case_status_mode", "READ", False),
        ("case_status_path", "work/{slug}/README.md", False),
        ("project_meta_title", "rafael@porto:~/work/{slug}", False),
        ("code_copy", "copy", False),
        ("code_copied", "copied", False),
        ("code_copy_aria", "Copy code", False),
    ]),
]

WRITING = [
    ("Writing index", [
        ("writing_cmd", "git log --oneline writing/", False),
        ("writing_title", "Notes from the lab bench and the terminal", False),
        ("writing_highlight", "and the terminal", False),
        ("writing_lede", "Essays when I have an argument, field notes when I learned something the hard way, "
                         "and TILs when it fits in a paragraph.", True),
        ("writing_featured_label", "Featured essay", False),
        ("writing_filter_aria", "Filter by kind", False),
        ("writing_filter_all", "All", False),
        ("writing_filter_essay", "Essays", False),
        ("writing_filter_til", "TILs", False),
        ("writing_filter_field_note", "Field notes", False),
        ("writing_kind_essay", "essay", False),
        ("writing_kind_til", "til", False),
        ("writing_kind_field_note", "field note", False),
        ("writing_year_tag", "tag", False),
        ("writing_empty", "fatal: your current branch has no commits yet", False),
        ("writing_empty_kind", "fatal: no {kind} commits on this branch", False),
        ("writing_now_heading", "Now", False),
        ("writing_feed_note", "Every entry is in the feed.", False),
        ("writing_subscribe", "Subscribe", False),
        ("writing_topics", "Topics", False),
        ("writing_count", "{n} entries", False),
        ("writing_count_one", "{n} entry", False),
        ("writing_status_mode", "LIST", False),
        ("writing_status_path", "~/writing/", False),
        ("writing_status_meta", "{count} · git log", False),
        ("writing_meta_title", "~/blog", False),
        ("writing_meta_description", "Notes on bioinformatics, pipelines, and data-driven biology.", True),
        ("writing_feed_title", "Rafael Correia · blog", False),
        ("writing_feed_description", "Notes on bioinformatics, code, and data.", True),
    ]),
    ("Post", [
        ("post_cmd", "less writing/{slug}.md", False),
        ("post_read", "read", False),
        ("post_footnotes", "footnotes", False),
        ("post_note_ref_aria", "Footnote {n}", False),
        ("post_note_back_aria", "Back to footnote {n} in the text", False),
        ("post_callout", "note", False),
        ("post_older", "Older", False),
        ("post_newer", "Newer", False),
        ("post_nav_aria", "More writing", False),
        ("post_story", "Part of the {project} story", False),
        ("post_story_link", "open case-study", False),
        ("post_status_mode", "READ", False),
        ("post_status_path", "writing/{slug}.md", False),
        ("post_status_meta", "markdown · {minutes}", False),
        ("post_meta_title", "rafael@porto:~/blog/{slug}", False),
    ]),
]

ABOUT = [
    ("Introduction", [
        ("about_cmd", "cat about.md", False),
        ("about_title", "About", False),
        ("about_intro_headline", "", False),
        ("about_lead", "", True),
        ("about_intro_body", "", True),
        ("about_quote", "", True),
        ("about_highlight", "clean, interpretable code.", False),
        ("about_cv", "cat cv.pdf", False),
        ("about_mail", "mail {name}", False),
    ]),
    ("Neofetch card", [
        ("about_neofetch_title", "neofetch", False),
        ("about_neofetch_host", "{name}@porto", False),
        ("about_neofetch_uptime_key", "Uptime", False),
        ("about_neofetch_uptime_value", "coding since {year}", False),
        ("about_neofetch_projects_key", "Projects", False),
        ("about_neofetch_projects_value", "{n} shipped", False),
    ]),
    ("History", [
        ("about_history_eyebrow", "history", False),
        ("about_history_cmd", "git log --graph", False),
        ("about_col_experience", "research & experience", False),
        ("about_col_education", "education", False),
        ("about_years", "{start} — {end}", False),
        ("about_present", "Present", False),
        ("about_note_1", "The polyQ pipelines earned a Best Poster Communication distinction at the 18th IJUP.", True),
        ("about_note_2", "The point where I stopped isolating compounds and started counting them.", True),
        ("about_note_3", "Biology first, then code. The order shows in how I design tools.", True),
    ]),
    ("Skills, papers and awards", [
        ("about_skills_eyebrow", "skills", False),
        ("about_papers_eyebrow", "papers", False),
        ("about_awards_cmd", "cat awards.txt", False),
    ]),
    ("Uses teaser", [
        ("about_uses_cmd", "cat environment.yml", False),
        ("about_uses_title", "The tools, hardware and software I actually reach for", False),
        ("about_uses_body", "Editor, terminal, pipeline stack and the hardware behind them, "
                            "straight from your Uses page in the CMS.", True),
        ("about_uses_link", "See the list", False),
    ]),
    ("Search listing", [
        ("about_meta_title", "~/about", False),
        ("about_meta_description", "Bioinformatics student interested in using data and code to study "
                                   "biological systems.", True),
    ]),
]

USES = [
    ("Introduction", [
        ("uses_cmd", "cat environment.yml", False),
        ("uses_title", "What I use, and where it earned its place", False),
        ("uses_highlight", "", False),
        ("uses_intro", "", False),
    ]),
    ("The environment file", [
        ("uses_window_title", "environment.yml", False),
        ("uses_yml_name_key", "name", False),
        ("uses_yml_name_value", "rafael", False),
        ("uses_yml_channels_key", "channels", False),
        ("uses_yml_channels_value", "conda-forge, bioconda", False),
        ("uses_yml_deps_key", "dependencies", False),
        ("uses_tail_name", "curiosity", False),
        ("uses_tail_detail", "unpinned, always latest", False),
        ("uses_empty", "# environment is empty", False),
        ("uses_updated", "last updated · {date}", False),
    ]),
    ("Filter and counts", [
        ("uses_filter_aria", "Filter by project", False),
        ("uses_filter_prompt", "grep -l", False),
        ("uses_filter_all", "all", False),
        ("uses_this_site", "This site", False),
        ("uses_count", "{n} packages", False),
        ("uses_count_one", "{n} package", False),
        ("uses_count_filtered", "{n} of {total} used by {project}", False),
    ]),
    ("Call to action", [
        ("uses_cta_title", "See these tools doing actual work", False),
        ("uses_cta_button", "cd ~/work", False),
    ]),
    ("Search listing", [
        ("uses_meta_title", "~/uses", False),
        ("uses_meta_description", "The tools, software, and gear I use day to day.", True),
    ]),
]

CHROME = [
    ("Navigation", [
        ("site_handle", "rafael", False),
        ("nav_home", "home", False),
        ("nav_work", "work", False),
        ("nav_write", "blog", False),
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
        ("error_404_code", "404 · not found", False),
        ("error_404_cmd", "cd {path}", False),
        ("error_404_err", "bash: cd: {path}: No such file or directory", False),
        ("error_404_title", "This page didn't sequence.", False),
        ("error_404_body", "The link may be broken or the page may have moved. Try the home page, or hit {key} to search.", True),
        ("error_home", "Home", False),
        ("error_404_blog", "Read the blog", False),
    ]),
    ("Server error (500)", [
        ("error_500_code", "500 · something broke", False),
        ("error_500_title", "A pipeline step failed.", False),
        ("error_500_body", "An unexpected error occurred. You can try again, or head back home.", True),
        ("error_retry", "Try again", False),
    ]),
]

SITE = [
    ("Browser tab and link previews", [
        ("site_name", "Rafael Correia", False),
        ("site_title", "rafael@porto:~", False),
        ("site_title_template", "rafael@porto:{title}", False),
        ("site_description", "Bioinformatics student turning biological questions into reproducible code. Pipelines, genomics, data-driven analysis.", True),
        ("preview_title", "Rafael Correia · bioinformatics", False),
        ("twitter_title", "", False),
        ("twitter_description", "", True),
    ]),
    ("Link preview images", [
        ("og_domain", "rafael.duarte-correia.pt", False),
        ("og_home_role", "Bioinformatics · biology ∩ data", False),
        ("og_home_tagline", "I turn biological questions into reproducible code.", False),
        ("og_post_label", "Blog", False),
        ("og_project_label", "Project", False),
        ("og_alt_home", "Preview card of {name}’s portfolio", False),
        ("og_alt_post", "Preview card of the post “{title}”", False),
        ("og_alt_project", "Preview card of the project “{title}”", False),
    ]),
    ("Post and project content", [
        ("pdf_badge", "PDF", False),
        ("pdf_view", "View", False),
        ("pdf_download_aria", "Download {label}", False),
        ("pdf_untitled", "Document", False),
        ("embed_title", "Embedded media", False),
    ]),
    ("Search palette", [
        ("palette_label", "Search", False),
        ("palette_open_aria", "Open quick navigation", False),
        ("nav_search", "find", False),
        ("palette_title", "fzf", False),
        ("skip_link", "Skip to content", False),
    ]),
    ("Editor preview", [
        ("preview_label", "CMS preview", False),
        ("preview_hint", "Open this from the “Preview” button in the Wagtail editor.", True),
        ("preview_missing", "Missing preview parameters.", False),
        ("preview_expired", "This preview link has expired.", False),
        ("preview_unsupported", "This page type can’t be previewed.", False),
    ]),
]

# Help shown under fields whose format is not obvious.
HELP = {
    "hero_eyebrow": "Shown after your role in the hero line on wide screens.",
    "hero_headline": "The big Home headline. Leave blank to restore the default.",
    "hero_highlight": "The part of the headline drawn highlighted (must appear in the headline). Leave blank to restore the default.",
    "hero_cta_primary": "The first hero button (goes to Work). Leave blank to hide it.",
    "hero_cta_secondary": "The second hero button (opens the CV). Leave blank to hide it.",
    "about_title": "The About headline when the intro headline below is empty.",
    "about_intro_headline": "The About page headline. Blank uses the About title above.",
    "about_lead": "The paragraph under the About headline.",
    "about_intro_body": "The longer About text beside the portrait.",
    "about_quote": "A quote on the About page. Empty hides it.",
    "uses_intro": "A short line under the /uses title; also the body of the /uses card on About. Empty hides the line.",
    "site_name": "The site's name: link previews (Open Graph site name), the preview image wordmark and the fallback name in search-engine data. "
                 "The person's name in search-engine data comes from Profile.",
    "site_title": "The browser tab title of the home page, and the title of link previews.",
    "site_title_template": "How other pages' titles are wrapped. Placeholder: {title} is the page's title, e.g. rafael@porto:{title} with titles like ~/work.",
    "site_description": "The description search engines and link previews show when a page has none of its own.",
    "preview_title": "The title of link previews (Open Graph) for the home page, where the terminal-style tab title would mean nothing. Blank uses the tab title.",
    "twitter_title": "The title of the Twitter/X card. Blank uses the preview title.",
    "twitter_description": "The description of the Twitter/X card. Blank uses the description above.",
    "og_domain": "The web address printed on link preview images.",
    "og_home_role": "Shown on the home preview image when Profile has no role title.",
    "og_home_tagline": "Shown on the home preview image when the hero headline is empty.",
    "og_post_label": "The small label on a post's preview image when it has no tag.",
    "og_project_label": "The small label on a project's preview image when it lists no technology.",
    "og_alt_home": "Description of the home preview image, for screen readers. Placeholder: {name} is the site name.",
    "og_alt_post": "Description of a post's preview image. Placeholders: {title} is the post's title, {name} the site name.",
    "og_alt_project": "Description of a project's preview image. Placeholders: {title} is the project's title, {name} the site name.",
    "preview_missing": "Shown when the preview address has no parameters.",
    "preview_expired": "Shown when the preview link is no longer valid.",
    "preview_unsupported": "Shown when the page type has no preview.",
    "pdf_badge": "The small file-type label before a document in a PDF list.",
    "pdf_view": "The button that opens a document.",
    "pdf_download_aria": "Screen-reader label of the download button. Placeholder: {label} is the document's name.",
    "pdf_untitled": "The name shown for a document that has no label.",
    "embed_title": "The title screen readers announce for an embedded video.",
    "palette_label": "Screen-reader label of the search box and its dialog.",
    "palette_open_aria": "Screen-reader label of the ⌘K button in the top bar that opens quick navigation.",
    "preview_label": "Shown on the notice a visitor sees when opening the preview address without the editor.",
    "preview_hint": "Shown under the notice when the preview link is missing or expired.",
    "boot_lines": "One row per line. End a line with [ ok ] or [ warn ] to give it that "
                  "marker in front; other lines print as they are. The cursor sits after the last line.",
    "date_months": "The 12 month abbreviations, January first, separated by spaces.",
    "date_minutes": "The word after the reading time, e.g. 'min'.",
    "contact_cmd": "Placeholder: {name} is the first name, lowercase. Text in double quotes is highlighted.",
    "contact_link_mail": "Placeholder: {name} is the first name, lowercase.",
    "error_404_cmd": "The command the 404 page shows being typed. Placeholder: {path} is the address that was asked for.",
    "error_404_err": "The error the 404 page prints under it. Placeholder: {path} as above.",
    "case_tab_readme": "Case study window: name of the tab holding the title and facts.",
    "case_tab_figure": "Case study window: name of the tab holding the cover image.",
    "nav_search": "Phone bottom bar: label under the / button that opens search.",
    "case_planned": "Tag after a case-study front-matter value that is planned, not done yet.",
    "palette_title": "Title of the ⌘K search window (it looks like the fzf finder).",
    "skip_link": "Keyboard-only link at the top of every page that jumps past the navigation.",
    "error_404_body": "Placeholder: {key} is replaced by the search shortcut key. Leave it out to omit the key.",
    "history_highlight": "A phrase inside the history title that gets the highlight.",
    "home_work_highlight": "A phrase inside the title that gets the highlight. Blank for none.",
    "location_label": "Blank uses the location from Profile.",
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
    "about_highlight": "A phrase inside the About headline (About title / intro headline above) that gets the highlight. Blank for none.",
    "about_mail": "The mail button. Placeholder: {name} is the first name, lowercase.",
    "about_neofetch_host": "Placeholder: {name} is the first name, lowercase.",
    "about_neofetch_uptime_key": "Label of the computed row after your own neofetch rows. Hidden when 'Building since' is empty.",
    "about_neofetch_uptime_value": "Placeholder: {year} is 'Building since' from Profile.",
    "about_neofetch_projects_key": "Label of the computed row. Hidden when there are no live projects.",
    "about_neofetch_projects_value": "Placeholder: {n} is the number of live projects.",
    "about_years": "A timeline entry's dates. Placeholders: {start}, {end}. An entry with no end year shows the 'Present' word as {end}.",
    "about_present": "Shown instead of the end year of an ongoing entry.",
    "about_note_1": "Margin note beside the timeline on desktop. Blank hides it.",
    "about_note_2": "Margin note beside the timeline on desktop. Blank hides it.",
    "about_note_3": "Margin note beside the timeline on desktop. Blank hides it.",
    "about_papers_eyebrow": "The heading of the papers section, which only shows when you have publications.",
    "about_awards_cmd": "The heading of the awards card, which only shows when you have awards.",
    "about_uses_body": "Used when the Uses intro (Site text → Uses) is empty.",
    "about_uses_link": "The link to the Uses page; an arrow follows it.",
    "about_meta_title": "The browser tab title of the About page. Placeholder: {name} is the full name from Profile (optional).",
    "about_meta_description": "The description search engines and link previews show for the About page.",
    "uses_highlight": "A phrase inside the title that gets the highlight. Blank for none.",
    "uses_yml_name_value": "The value after 'name:' in the file, e.g. the handle.",
    "uses_yml_channels_value": "The channel names inside the brackets, separated by commas.",
    "uses_tail_name": "A closing joke package after your own list, shown only when there are packages. Blank hides it.",
    "uses_tail_detail": "The comment after the closing package. Blank hides it.",
    "uses_empty": "Shown inside the file when the Uses page has no packages.",
    "uses_updated": "Under the title, from 'Last updated' on the Uses page. Placeholder: {date} is the month and year. Hidden when no date is set.",
    "uses_filter_aria": "Screen-reader label of the project filter row.",
    "uses_filter_prompt": "Command shown before the project filter tokens (a $ is added in front). Blank hides it.",
    "uses_filter_all": "The token that lights every package.",
    "uses_this_site": "The chip and the tag for packages that run this website.",
    "uses_count": "In the window bar. Placeholder: {n} is the number of packages.",
    "uses_count_one": "Used when there is exactly one package. Placeholder: {n}.",
    "uses_count_filtered": "In the window bar while a project is picked. Placeholders: {n} packages it uses, {total} all packages, {project}.",
    "uses_cta_title": "The closing line above the button. Blank hides the whole block.",
    "uses_cta_button": "The button to the Work page.",
    "uses_meta_title": "The browser tab title of the Uses page.",
    "uses_meta_description": "The description search engines and link previews show for the Uses page.",
    "case_cmd": "Placeholder: {slug} is the project's URL name.",
    "case_details": "The label of a collapsed section that has no title or summary.",
    "case_status_mode": "The coloured mode tag at the left of a project's status bar.",
    "case_status_path": "The status bar at the bottom of a project. Placeholder: {slug} is the project's URL name.",
    "case_clone": "The source button. Placeholder: {slug} is the project's URL name.",
    "writing_highlight": "A phrase inside the title that gets the highlight. Blank for none.",
    "writing_filter_all": "The label of the filter that shows every post.",
    "writing_kind_essay": "The coloured tag on an essay's row.",
    "writing_kind_til": "The coloured tag on a TIL's row.",
    "writing_kind_field_note": "The coloured tag on a field note's row.",
    "writing_year_tag": "The word before the year on each year header (tag v2026).",
    "writing_empty": "Shown when there are no posts at all.",
    "writing_empty_kind": "Shown when a filter matches nothing. Placeholder: {kind} is the tag's label.",
    "writing_now_heading": "The date of the Now note (from Profile) follows it.",
    "writing_feed_note": "Sits before the Subscribe link, which goes to the RSS feed.",
    "writing_count": "Placeholder: {n} is the number of posts shown.",
    "writing_count_one": "Used when exactly one post is shown. Placeholder: {n}.",
    "writing_status_meta": "Right side of the list's status line. Placeholder: {count} is the entry count text.",
    "writing_meta_title": "The browser tab title of the Writing page.",
    "writing_meta_description": "The description search engines and link previews show for the Writing page.",
    "writing_feed_title": "The title feed readers show for the RSS feed.",
    "writing_feed_description": "The description feed readers show for the RSS feed.",
    "post_cmd": "Placeholder: {slug} is the post's URL name.",
    "post_read": "The word after the reading time, e.g. '8 min read'. The unit itself is set under Home, with the writing texts.",
    "post_footnotes": "The heading of the notes list on phones (shown after ##).",
    "post_note_ref_aria": "Screen-reader label of a footnote number in the text. Placeholder: {n}.",
    "post_note_back_aria": "Screen-reader label of the number on a note. Placeholder: {n}.",
    "post_callout": "The label of a callout, shown after '!'.",
    "post_story": "Placeholder: {project} is the related project's title. The card is hidden without one.",
    "post_status_path": "Placeholder: {slug} is the post's URL name.",
    "post_status_meta": "Placeholder: {minutes} is the reading time with its unit.",
    "post_meta_title": "A post's browser tab title. Placeholders: {slug} (the post's URL slug) and {title} (its title). The post's own SEO title wins.",
    "project_meta_title": "A project's browser tab title. Placeholders: {slug} (the project's URL slug) and {title} (its title). The project's own SEO title wins.",
}
PANEL_HELP = "A blank field hides its element wherever that makes sense (a heading, a link, a note)."

TABS = [("Home", HOME), ("Work", WORK), ("Writing", WRITING), ("About", ABOUT), ("Uses", USES), ("Chrome", CHROME), ("Site", SITE), ("Errors", ERRORS)]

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


def _help(name, default):
    """The field's help, else its default text so the field can be recognised
    on the site (a fresh site shows exactly the defaults)."""
    if name in HELP:
        return HELP[name]
    return f"Default: “{default}”" if default else "Empty by default (hidden)."


def find_text(query):
    """Where a word of the site is edited: every Site text field whose label,
    current value, default or help contains `query` (case ignored), as
    (tab, section, field name, label, current value), in admin order."""
    q = (query or "").strip().casefold()
    if not q:
        return []
    st = SiteText.objects.first() or SiteText()
    out = []
    for tab, groups in TABS:
        for section, rows in groups:
            for name, default, _ in rows:
                label = SiteText._meta.get_field(name).verbose_name
                value = getattr(st, name) or ""
                hay = " ".join([label, name, value, default, HELP.get(name, "")]).casefold()
                if q in hay:
                    out.append((tab, section, name, label, value))
    return out


def _panels(groups):
    return [
        MultiFieldPanel(
            [FieldPanel(n, help_text=_help(n, d)) for n, d, _ in rows],
            heading=heading,
        )
        for heading, rows in groups
    ]


class SiteText(RevisionMixin, BaseGenericSetting):
    """The public site's words: one record, edited from the Site text menu
    item. Not a registered setting but a snippet with revisions, so every save
    is kept in History and an earlier version can be restored (Wagtail
    settings keep no history). BaseGenericSetting still gives load()."""

    _revisions = GenericRelation("wagtailcore.Revision", related_query_name="sitetext")

    @property
    def revisions(self):
        return self._revisions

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
        ObjectList(_panels(WRITING), heading="Writing", help_text=PANEL_HELP),
        ObjectList(_panels(ABOUT), heading="About", help_text=PANEL_HELP),
        ObjectList(_panels(USES), heading="Uses", help_text=PANEL_HELP),
        ObjectList(_panels(CHROME), heading="Chrome", help_text=PANEL_HELP),
        ObjectList(_panels(SITE), heading="Site", help_text=PANEL_HELP),
        ObjectList(_panels(ERRORS), heading="Errors", help_text=PANEL_HELP),
    ])

    class Meta:
        verbose_name = "Site text"
        verbose_name_plural = "Site text"
