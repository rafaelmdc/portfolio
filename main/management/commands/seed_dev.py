"""
Fill a local dev database so the terminal-design site looks like the real thing.

    python manage.py seed_dev            # dev only (DEBUG on), or pass --force

What it does, idempotently:

* the owner's real CV data (shared with `seed_demo`) plus the new CV fields
  (short labels, skill groups, awards);
* the new SiteContent fields (location, now, fortunes, neofetch, /uses);
* if a content bundle zip exists (default /app/content-bundle.zip, i.e.
  content-bundle.zip in the repo root) it imports the live pages, images and
  documents from it, then fills the new design fields by slug *without
  overwriting* anything the bundle set;
* otherwise it creates the 8 real projects and 3 posts from board-derived data.

Never run against production data.
"""
import datetime as dt
import hashlib
import io
from pathlib import Path

from django.conf import settings
from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand, CommandError

from wagtail.images import get_image_model
from wagtail.models import Collection, Page, Site

from cms.content_bundle import load_bundle
from cms.models import (
    BlogIndexPage, BlogPage, HomePage, PortfolioIndexPage, PortfolioProjectPage,
)
from main.management.commands.seed_demo import seed_real_cv
from main.models import (
    Award, Education, Experience, SiteContent, SiteText, Skill, SkillGroup, UsesCategory,
    UsesItem,
)

ASSETS = Path(__file__).resolve().parents[2] / "seed_assets"
DEFAULT_BUNDLE = "/app/content-bundle.zip"

D = dt.date

PROJECTS = [
    dict(
        slug="comeni", title="COMENI", cover="comeni.jpg", date=D(2026, 3, 1), end_date=None,
        subtitle="An auditable workspace for Nextflow pipelines.",
        kind="Pipelines and tools", category="Tools", status="alpha", flagship=True,
        status_note="local construction works", role="product and technical lead",
        card_caption="Fig. · the run graph, one edge per contract",
        badges=[("emits", "nextflow", False), ("k8s", "batch", True)],
        tags=["nextflow", "workspace", "pipelines"], tech="Nextflow, Workspace",
        result_metric="flagship", github_url="https://github.com/rafaelmdc",
        problem="Generated pipelines are hard to trust: the output rarely says why a tool, version or parameter was chosen.",
        approach="Construction is separated from execution. Contracts between steps become edges, and each decision is recorded next to the Nextflow it emits.",
        outcome="Local construction works. COMENI is alpha, pre-MVP software.",
    ),
    dict(
        slug="paarta-paasta", title="PAARTA & PAASTA", cover="paarta-paasta.png",
        date=D(2025, 6, 1), end_date=D(2025, 12, 1),
        subtitle="A Nextflow pipeline and web atlas for homorepeats, codon usage and repeat-length statistics across annotated genomes.",
        kind="Pipelines and tools", category="Tools", status="stable", status_note="in use",
        role="author", card_caption="Fig. · pipeline pair, DAG view",
        badges=[("emits", "nextflow", False)],
        tags=["nextflow", "django", "celery", "pipelines"], tech="Nextflow, Django, Celery",
        github_url="https://github.com/rafaelmdc",
        problem="Homorepeats and codon usage across annotated genomes were scattered across scripts and spreadsheets.",
        approach="A pipeline (PAARTA) detects the repeats; a Django atlas (PAASTA) serves taxonomy, provenance and repeat-length statistics.",
        outcome="A browsable atlas fed by a reproducible pipeline.",
    ),
    dict(
        slug="airway-microbiome-meta-analysis", title="A shared airway-microbiome signal",
        cover="airway-microbiome-meta-analysis.png", date=D(2025, 4, 1), end_date=D(2025, 9, 1),
        subtitle="Reprocessing 33 public 16S cohorts to test one pre-specified microbial balance across asthma and chronic rhinosinusitis.",
        kind="Study", category="Microbiome", role="analyst",
        card_caption="Fig. · shared taxa across 33 cohorts",
        tags=["16S", "meta-analysis"], tech="16S, Meta-analysis",
        problem="Airway-microbiome studies disagree, partly because each processes its data differently.",
        approach="Reprocess 33 public 16S cohorts with one pipeline and test a single pre-specified microbial balance.",
        outcome="One comparable analysis across asthma and chronic rhinosinusitis cohorts.",
    ),
    dict(
        slug="braidworks", title="Braidworks", cover="braidworks.png",
        date=D(2025, 9, 1), end_date=None,
        subtitle="A typed planner that finds and executes routes between biological data sources.",
        kind="Library", category="Genomes", status="beta", status_note="API settling",
        role="maintainer", card_caption="Fig. · repeat length by lineage",
        badges=[("lang", "rust", False)],
        tags=["python", "asyncio", "graph", "pipelines"], tech="Python, Asyncio, Graph",
        problem="Getting from one biological identifier to another means chaining ad-hoc API calls.",
        approach="A typed planner treats data sources as a graph, finds routes between them and executes the chosen one.",
        outcome="The API is still settling.",
    ),
    dict(
        slug="netsci-disease-spread", title="Disease spread on Europe’s transport network",
        cover="netsci-disease-spread.png", date=D(2026, 2, 1), end_date=D(2026, 2, 1),
        subtitle="A multilayer simulation of disease spread through European air, land and ferry networks.",
        kind="Study", category="Outreach", role="analyst",
        card_caption="Fig. · spread over the rail network",
        tags=["networkx", "epidemiology", "pipelines"], tech="NetworkX, Epidemiology",
        problem="How does an outbreak move once air, land and ferry links are considered together?",
        approach="A multilayer network simulation over European transport layers.",
        outcome="A simulation that compares spread across the layers.",
    ),
    dict(
        slug="cladewright", title="Cladewright", cover="cladewright.png",
        date=D(2026, 5, 1), end_date=None,
        subtitle="A daily taxonomy game that builds a phylogenetic tree from each answer.",
        kind="Tool", category="Genomes", status="alpha", status_note="prototype",
        role="author", card_caption="Fig. · clade tree layout",
        badges=[("emits", "newick", True)],
        tags=["react", "d3", "django", "pipelines"], tech="React, D3, Django",
        problem="Taxonomy is easier to learn when you can see the tree grow.",
        approach="Each daily answer adds a branch to a phylogenetic tree drawn with D3.",
        outcome="A working prototype.",
    ),
    dict(
        slug="allerbiome", title="AllerBiome", cover="allerbiome.png",
        date=D(2025, 11, 1), end_date=D(2025, 12, 1),
        subtitle="Turning scattered allergy-microbiome studies into reviewed, traceable and reusable evidence.",
        kind="Study", category="Microbiome", role="analyst",
        card_caption="Fig. · allergy cohort ordination",
        tags=["evidence synthesis"], tech="Evidence synthesis",
        problem="Allergy-microbiome findings are spread across many studies with no shared structure.",
        approach="Curate a structured, reviewed database that keeps each association traceable to its source.",
        outcome="Reusable evidence with provenance.",
    ),
    dict(
        slug="coimbra-neuroplasticity-ai", title="Neuroplasticity and learning in the age of AI",
        cover="coimbra-neuroplasticity-ai.png", date=D(2024, 9, 1), end_date=D(2024, 12, 1),
        subtitle="A Maria de Sousa scholarship, a week behind the scenes at iiiUC, and a bilingual activity for European Researchers’ Night.",
        kind="Essay", category="Outreach",
        tags=["scicomm", "neuroscience"], tech="Scicomm, Neuroscience",
        problem="A scholarship week at iiiUC in Coimbra, ending in a public activity.",
        approach="A bilingual activity for European Researchers’ Night on how the brain learns.",
        outcome="Delivered at European Researchers’ Night.",
    ),
]

POSTS = [
    dict(
        slug="why-a-pipeline-should-outlive-the-registry-that-built-it",
        title="Why a pipeline should outlive the registry that built it",
        date=D(2026, 11, 8), kind="essay", featured=True, reading_time=8,
        intro="What it takes for a generated workflow to stay understandable after the tool that generated it is gone.",
        card="post-nextflow.png", tags=["pipelines", "reproducibility"],
        notes=["A registry is a service; a pipeline is a recipe.", "Pin digests, not tags."],
        related="comeni",
        body=[
            ("paragraph", {"text": "<p>Every pipeline I have inherited came with a story nobody wrote down. Why this aligner? Why this quality threshold? Somebody knew, once. By the time I opened the repository, the only record left was the code itself.</p>", "alignment": "left"}),
            ("paragraph", {"text": "<p>When I started building COMENI, I gave myself one rule: the output has to make sense without COMENI.[^1][^2] If the tool disappeared tomorrow, a researcher should still be able to read the pipeline.</p>", "alignment": "left"}),
            ("heading", {"text": "A pipeline is a set of decisions", "level": "h2"}),
            ("paragraph", {"text": "<p>We talk about pipelines as code, but most of their value is in the decisions: which tool, which version, which parameters, and what evidence justified each one.</p>", "alignment": "left"}),
            ("code", {"title": "", "language": "text", "style": "terminal", "caption": "The same workflow, with every edge annotated by the rule that chose it.", "code": "$ jq '.steps[] | {tool, because}' decisions.json\n{ \"tool\": \"STAR_ALIGN\", \"because\": \"splice-aware aligner required\" }"}),
            ("callout", {"style": "info", "title": "", "text": "<p>A decision record does not need to be clever. A small JSON file next to main.nf is enough.[^1]</p>"}),
            ("heading", {"text": "What outlive means in practice", "level": "h2"}),
            ("paragraph", {"text": "<p>Three things: the emitted code is ordinary Nextflow, the decisions travel with it, and nothing in either refers back to the tool.[^2]</p>", "alignment": "left"}),
            ("quote", "The product is not a screenshot of a graph."),
        ],
    ),
    dict(
        slug="what-33-public-16s-cohorts-taught-me-about-metadata",
        title="What 33 public 16S cohorts taught me about metadata",
        date=D(2026, 10, 12), kind="field-note", reading_time=3,
        intro="A field note on metadata.", card="post-metadata.png",
        tags=["microbiome", "16S"],
        notes=["Cohort metadata was missing in 11 of 33 studies."],
        body=[
            ("paragraph", {"text": "<p>Reprocessing public 16S cohorts is mostly a metadata exercise. The sequences are fine; the sample sheets are where studies diverge.[^1]</p>", "alignment": "left"}),
        ],
    ),
    dict(
        slug="counting-polyq-tracts-without-fooling-yourself",
        title="Counting polyQ tracts without fooling yourself",
        date=D(2026, 9, 20), kind="til", reading_time=2,
        intro="A til on polyQ tracts.", card="post-polyq.png",
        tags=["polyQ", "repeats"], notes=[],
        body=[
            ("paragraph", {"text": "<p>A run of glutamines is not one tract if a single interrupting residue splits it. Decide the interruption rule first, then count.</p>", "alignment": "left"}),
        ],
    ),
]

USES = [
    ("Editor", [
        ("Neovim", "Everything text", "https://neovim.io", ["comeni", "paarta-paasta"], True),
        ("VS Code", "Notebooks and remote work", "", [], False),
    ]),
    ("Pipelines", [
        ("Nextflow", "Workflow engine", "https://nextflow.io", ["comeni", "paarta-paasta"], False),
        ("Docker", "Reproducible environments", "", [], False),
    ]),
    ("Web", [
        ("Django + Wagtail", "Atlases and this site's CMS", "", ["paarta-paasta", "braidworks"], True),
        ("React", "Interfaces", "https://react.dev", ["cladewright"], False),
    ]),
    ("Analysis", [
        ("Python", "Pipelines, networks and notebooks", "https://python.org", ["braidworks", "netsci-disease-spread"], False),
        ("R", "Statistics and plots", "https://r-project.org", ["airway-microbiome-meta-analysis", "allerbiome"], False),
    ]),
]

FORTUNES = [
    "Your gut holds about as many bacterial cells as your body has human ones.",
    "Some genomes are mostly repeats.",
    "Humans share roughly 60% of their genes with bananas.",
]
NEOFETCH = [("OS", "Fedora 44"), ("Shell", "zsh"), ("Langs", "Python, Rust, TypeScript")]
NOW = "Wiring the run graph in COMENI."

SHORT_EDU = {"MSc, Bioinformatics": "MSc Bioinf", "BSc, Biology": "BSc Biology",
             "Technological Course, Biotechnology": "Biotech course"}
SHORT_EXP = {"Escola Superior de Saúde": "ESS · gut microbiome",
             "i3S": "i3S · polyQ", "ICBAS": "ICBAS"}
BIOLOGY_SKILLS = {"Genetics & Molecular Biology", "Organism Biology & Taxonomy",
                  "Ecology & Evolution", "Physiology & Microbiology"}


class Command(BaseCommand):
    help = "Seed the dev DB with realistic data for the terminal-design site."

    def add_arguments(self, parser):
        parser.add_argument("--force", action="store_true",
                            help="Run even when DEBUG is off.")
        parser.add_argument("--bundle", default=DEFAULT_BUNDLE,
                            help="Content bundle zip to import if it exists.")

    # -- images ---------------------------------------------------------
    def image(self, filename, title):
        Image = get_image_model()
        img = Image.objects.filter(title=title).first()
        if img:
            return img
        from PIL import Image as PImage
        data = (ASSETS / filename).read_bytes()
        with PImage.open(io.BytesIO(data)) as p:
            w, h = p.size
        img = Image(title=title, collection=Collection.get_first_root_node())
        img.file.save(filename, ContentFile(data), save=False)
        img.width, img.height = w, h
        img.file_size = len(data)
        img.file_hash = hashlib.sha1(data).hexdigest()
        img.save()
        return img

    # -- structure ------------------------------------------------------
    def home(self):
        """The site root is a HomePage, as in production. A fresh database has
        Wagtail's "Welcome" placeholder there instead: replace it."""
        site = Site.objects.filter(is_default_site=True).first() or Site.objects.first()
        if site and isinstance(site.root_page.specific, HomePage):
            return site.root_page
        home = HomePage.objects.first()
        if home is None:
            home = Page.get_first_root_node().add_child(
                instance=HomePage(title="Home", slug="home-seed"))
        if site:
            old = site.root_page
            site.root_page = home
            site.save()
            # Drop the placeholder only if it is the bare default page.
            if type(old.specific) is Page and not old.get_children().exists():
                old.delete()
        else:
            Site.objects.create(hostname="localhost", root_page=home, is_default_site=True)
        return home

    def index(self, model, title, slug):
        found = model.objects.first()
        if found:
            return found
        return self.home().add_child(instance=model(title=title, slug=slug))

    # -- cv + copy ------------------------------------------------------
    def seed_cv(self):
        seed_real_cv(self.stdout.write)
        for e in Education.objects.all():
            e.short_label = SHORT_EDU.get(e.title, e.short_label)
            e.save()
        for x in Experience.objects.all():
            for key, label in SHORT_EXP.items():
                if x.company.startswith(key):
                    x.short_label = label
                    x.save()
        comp, bio = SkillGroup.computational(), SkillGroup.biology()
        for s in Skill.objects.all():
            s.group = bio if s.name in BIOLOGY_SKILLS else comp
            s.save()
        Award.objects.all().delete()
        Award.objects.create(title="Best Poster Communication, 18th IJUP",
                             issuer="University of Porto", year=2024, order=0,
                             description="Best poster at the 18th IJUP (polyQ work).")
        Award.objects.create(title="Maria de Sousa scholarship", issuer="iiiUC, Coimbra",
                             year=2024, order=1)
        self.stdout.write("· CV: short labels, skill groups, awards")

    def seed_site_content(self):
        sc = SiteContent.objects.first() or SiteContent()
        sc.location = "Porto, PT"
        sc.now = NOW
        sc.now_updated = D(2026, 12, 1)
        sc.fortunes = [("fact", f) for f in FORTUNES]
        sc.neofetch = [("row", {"key": k, "value": v}) for k, v in NEOFETCH]
        sc.uses_updated = D(2026, 12, 2)
        if not sc.about_profile_id:
            sc.about_profile = self.image("portrait.jpg", "Portrait")
        if not sc.home_profile_id:
            sc.home_profile = self.image("portrait.jpg", "Portrait")
        sc.save()
        st = SiteText.objects.first() or SiteText()
        st.uses_intro = "The tools I reach for."
        st.save()
        self.stdout.write("· Profile: location, now, fortunes, neofetch, portrait; uses intro")

    def seed_uses(self):
        by_slug = {p.slug: p for p in PortfolioProjectPage.objects.all()}
        UsesCategory.objects.all().delete()
        for order, (heading, items) in enumerate(USES):
            cat = UsesCategory(heading=heading, order=order)
            for i, (n, d, u, slugs, site) in enumerate(items):
                item = UsesItem(name=n, detail=d, url=u, this_site=site, sort_order=i)
                item.projects = [by_slug[s] for s in slugs if s in by_slug]
                cat.items.add(item)
            cat.save()
        self.stdout.write("· Uses: categories and items")

    # -- pages ----------------------------------------------------------
    def publish(self, page):
        page.save_revision().publish()

    def design_fields(self, spec):
        """Values for the new design fields, as model kwargs."""
        return dict(
            kind=spec["kind"], category=spec["category"],
            status=spec.get("status", ""), status_note=spec.get("status_note", ""),
            role=spec.get("role", ""), card_caption=spec.get("card_caption", ""),
            end_date=spec["end_date"],
            badges=[("badge", {"key": k, "value": v, "planned": pl})
                    for k, v, pl in spec.get("badges", [])],
        )

    def fill_empty(self, page, values):
        """Set only the fields the page has not got. Returns True if changed."""
        changed = False
        for name, value in values.items():
            current = getattr(page, name)
            if name == "badges":
                empty = len(current) == 0
            else:
                empty = current in (None, "", False)
            if empty and value not in (None, "", [], False):
                setattr(page, name, value)
                changed = True
        return changed

    def seed_projects(self, imported):
        index = self.index(PortfolioIndexPage, "Work", "work")
        has_flagship = PortfolioProjectPage.objects.filter(flagship=True).exists()
        created = updated = 0
        for spec in PROJECTS:
            page = PortfolioProjectPage.objects.filter(slug=spec["slug"]).first()
            is_new = page is None
            if is_new and imported:
                continue  # the bundle is the source of truth for what exists
            if is_new:
                page = PortfolioProjectPage(title=spec["title"], slug=spec["slug"])
                index.add_child(instance=page)
            elif imported:
                page = page.get_latest_revision_as_object()
            values = dict(
                subtitle=spec["subtitle"], date=spec["date"],
                tech_stack=spec["tech"], result_metric=spec.get("result_metric", ""),
                github_url=spec.get("github_url", ""),
                problem=f"<p>{spec['problem']}</p>",
                approach=f"<p>{spec['approach']}</p>",
                outcome=f"<p>{spec['outcome']}</p>",
                **self.design_fields(spec),
            )
            if spec.get("flagship") and not has_flagship:
                values["flagship"] = True
            if not page.cover_image_id:
                cover = self.image(spec["cover"], spec["title"])
                values["cover_image"] = cover
                values["card_image"] = cover
            if is_new or not imported:
                # Our own pages: keep them in step with this file.
                for k, v in values.items():
                    setattr(page, k, v)
                page.live = True
                if spec["slug"] == "comeni":
                    page.body = self.comeni_body()
            else:
                self.fill_empty(page, values)
                if spec["slug"] == "comeni" and not len(page.body):
                    page.body = self.comeni_body()
            page.title = page.title or spec["title"]
            page.save()
            if not page.tags.exists():
                for t in spec["tags"]:
                    page.tags.add(t)
            self.publish(page)
            created += is_new
            updated += not is_new
        self.stdout.write(f"· Projects: {created} created, {updated} updated"
                          f"{' (design fields filled on imported pages)' if imported else ''}")

    def comeni_body(self):
        return [
            ("paragraph", {"text": "<p>I lead the product and technical design.</p>", "alignment": "left"}),
            ("section", {"background": "none", "title": "The architecture",
                         "summary": "Mendel, Wiener and the registry, for readers who want the internals.",
                         "collapsed": True, "inner": [
                ("paragraph", {"text": "<p>I split construction from execution.</p>", "alignment": "left"}),
                ("code", {"title": "", "language": "bash", "style": "terminal",
                          "caption": "Fig. 2 · contracts become edges",
                          "code": "comeni resolve goals/rnaseq-counts.yaml --registry ./registry"}),
            ]}),
            ("section", {"background": "none", "title": "Current status", "summary": "",
                         "collapsed": False, "inner": [
                ("paragraph", {"text": "<p>COMENI is alpha, pre-MVP software.</p>", "alignment": "left"}),
            ]}),
        ]

    def seed_posts(self, imported):
        index = self.index(BlogIndexPage, "Writing", "writing")
        created = updated = 0
        by_slug = {p.slug: p for p in PortfolioProjectPage.objects.all()}
        for spec in POSTS:
            page = BlogPage.objects.filter(slug=spec["slug"]).first()
            is_new = page is None
            if is_new and imported:
                continue
            if is_new:
                page = BlogPage(title=spec["title"], slug=spec["slug"], date=spec["date"])
                index.add_child(instance=page)
            elif imported:
                page = page.get_latest_revision_as_object()
            values = dict(
                kind=spec["kind"], notes=[("note", n) for n in spec["notes"]],
                related_project=by_slug.get(spec.get("related")),
            )
            own = is_new or not imported
            if own:
                values.update(
                    date=spec["date"], intro=spec["intro"], body=spec["body"],
                    featured=spec.get("featured", False),
                    reading_time_minutes=spec["reading_time"],
                    card_image=self.image(spec["card"], spec["title"]),
                )
                for k, v in values.items():
                    setattr(page, k, v)
                page.live = True
            else:
                # Imported post: `kind` has a default so only fill the rest.
                if page.kind == "essay" and spec["kind"] != "essay":
                    page.kind = spec["kind"]
                self.fill_empty(page, {k: v for k, v in values.items() if k != "kind"})
            page.save()
            if not page.tags.exists():
                for t in spec["tags"]:
                    page.tags.add(t)
            self.publish(page)
            created += is_new
            updated += not is_new
        self.stdout.write(f"· Posts: {created} created, {updated} updated")

    # -- entry ----------------------------------------------------------
    def handle(self, *args, **options):
        if not (settings.DEBUG or options["force"]):
            raise CommandError("seed_dev is dev-only: DEBUG is off. Pass --force to override.")

        self.seed_cv()
        self.seed_site_content()

        self.index(PortfolioIndexPage, "Work", "work")
        self.index(BlogIndexPage, "Writing", "writing")

        bundle = Path(options["bundle"])
        imported = bundle.exists()
        if imported:
            self.stdout.write(f"· Importing content bundle {bundle}")
            warn = lambda m: self.stderr.write(self.style.WARNING(m))
            try:
                result = load_bundle(bundle.read_bytes(), publish=True, warn=warn)
            except ValueError as e:
                raise CommandError(str(e))
            self.stdout.write(f"  bundle: {result['created']} created, {result['updated']} updated (published)")
            self.seed_projects(imported=True)
            self.seed_posts(imported=True)
        else:
            self.seed_projects(imported=False)
            self.seed_posts(imported=False)

        self.seed_uses()
        self.stdout.write(self.style.SUCCESS(
            f"Seed complete: {PortfolioProjectPage.objects.count()} projects, "
            f"{BlogPage.objects.count()} posts"
            f"{' (real content from the bundle)' if imported else ' (board-derived demo content)'}."))
