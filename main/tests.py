import datetime

from django.db import connection
from django.db.migrations.executor import MigrationExecutor
from django.test import TestCase, TransactionTestCase
from django.test.utils import CaptureQueriesContext

from wagtail.models import Page

from cms.models import HomePage, PortfolioIndexPage, PortfolioProjectPage
from main.models import (
    Education, Experience, Language, SiteContent, Skill, SkillGroup, UsesCategory, UsesItem,
)


def bundle(client):
    res = client.get("/api/v2/site/")
    assert res.status_code == 200
    return res.json()


class BundleTests(TestCase):
    def test_bundle_short_labels_and_groups(self):
        Education.objects.create(title="BSc Biology", institution="UP", start_year=2018)
        Education.objects.create(
            title="MSc Bioinformatics", institution="UP", start_year=2021,
            short_label="MSc Bioinf", order=1,
        )
        Experience.objects.create(company="i3S", role="Student", start_year=2020)
        Experience.objects.create(
            company="Other lab", role="Intern", start_year=2022, short_label="lab", order=1,
        )
        Skill.objects.create(name="Python", group=SkillGroup.computational())
        Skill.objects.create(name="PCR", group=SkillGroup.biology(), order=1)
        data = bundle(self.client)
        self.assertEqual(
            [e["short_label"] for e in data["education"]], ["MSc Bioinf", "BSc Biology"]  # newest first
        )
        self.assertEqual(
            [x["short_label"] for x in data["experience"]], ["lab", "i3S"]
        )
        self.assertEqual(
            [(s["name"], s["group"]) for s in data["skills"]],
            [("Python", "computational"), ("PCR", "biology")],
        )

    def test_timeline_months_in_bundle_and_labels(self):
        """#54: optional months travel through the API and the CV labels."""
        x = Experience.objects.create(
            company="i3S", role="Student", start_year=2020, start_month=3,
            end_year=2022, end_month=7,
        )
        Education.objects.create(title="BSc", institution="UP", start_year=2018)
        data = bundle(self.client)
        self.assertEqual(
            (data["experience"][0]["start_month"], data["experience"][0]["end_month"]), (3, 7)
        )
        self.assertIsNone(data["education"][0]["start_month"])
        self.assertEqual((x.start_label, x.end_label), ("Mar 2020", "Jul 2022"))
        self.assertEqual(Education.objects.get().start_label, "2018")

    def test_bundle_now_fortunes_neofetch(self):
        data = bundle(self.client)  # no SiteContent row at all
        self.assertIsNone(data["now"])
        self.assertEqual(data["fortunes"], [])
        self.assertEqual(data["neofetch"], [])
        self.assertEqual(data["location"], "Porto, PT")

        sc = SiteContent.load()
        sc.location = "Lisbon, PT"
        sc.fortunes = [("fact", "DNA is a polymer")]
        sc.neofetch = [
            ("row", {"key": "OS", "value": "Fedora"}),
            ("row", {"key": "Shell", "value": "zsh"}),
        ]
        sc.save()
        data = bundle(self.client)
        self.assertIsNone(data["now"])
        self.assertEqual(data["location"], "Lisbon, PT")
        self.assertEqual(data["fortunes"], ["DNA is a polymer"])
        self.assertEqual(
            data["neofetch"],
            [{"key": "OS", "value": "Fedora"}, {"key": "Shell", "value": "zsh"}],
        )
        sc.now = "Writing a pipeline"
        sc.now_updated = datetime.date(2026, 12, 1)
        sc.save()
        self.assertEqual(
            bundle(self.client)["now"],
            {"text": "Writing a pipeline", "updated": "2026-12-01"},
        )

    def test_uses_item_lists_projects(self):
        home = HomePage.objects.first() or Page.get_first_root_node().add_child(
            instance=HomePage(title="Home", slug="home-t")
        )
        index = PortfolioIndexPage.objects.first() or home.add_child(
            instance=PortfolioIndexPage(title="Work", slug="work-t")
        )
        live = index.add_child(instance=PortfolioProjectPage(title="COMENI", slug="comeni"))
        draft = index.add_child(
            instance=PortfolioProjectPage(title="Draft", slug="draft", live=False)
        )
        sc = SiteContent.load()
        sc.uses_updated = datetime.date(2026, 12, 2)
        sc.save()
        editor = UsesCategory.objects.create(heading="Editor", order=0)
        UsesCategory.objects.create(heading="Empty", order=1)
        neovim = UsesItem.objects.create(category=editor, name="Neovim", this_site=True, sort_order=0)
        neovim.projects.set([live, draft])
        neovim.save()  # a ParentalManyToManyField writes on save
        UsesItem.objects.create(category=editor, name="Plain", sort_order=1)
        uses = bundle(self.client)["uses"]
        self.assertEqual(uses["updated"], "2026-12-02")
        first, second = uses["categories"]
        self.assertEqual(
            first["items"][0]["projects"], [{"title": "COMENI", "slug": "comeni"}]
        )
        self.assertIs(first["items"][0]["this_site"], True)
        self.assertEqual(first["items"][1]["projects"], [])
        self.assertIs(first["items"][1]["this_site"], False)
        self.assertEqual(second["items"], [])

    def test_uses_projects_cost_one_query_however_many_items(self):
        home = HomePage.objects.first() or Page.get_first_root_node().add_child(
            instance=HomePage(title="Home", slug="home-q")
        )
        index = PortfolioIndexPage.objects.first() or home.add_child(
            instance=PortfolioIndexPage(title="Work", slug="work-q")
        )
        a = index.add_child(instance=PortfolioProjectPage(title="A", slug="a-q"))
        b = index.add_child(instance=PortfolioProjectPage(title="B", slug="b-q"))

        def queries(n):
            UsesCategory.objects.all().delete()
            cat = UsesCategory.objects.create(heading="Tools")
            for i in range(n):
                item = UsesItem(category=cat, name=f"tool {i}", sort_order=i)
                item.projects = [a, b]
                item.save()
            with CaptureQueriesContext(connection) as ctx:
                uses = bundle(self.client)["uses"]
            self.assertEqual(len(uses["categories"][0]["items"]), n)
            return len(ctx.captured_queries)

        self.assertEqual(queries(1), queries(6))


class SiteTextTests(TestCase):
    def test_site_text_defaults_in_bundle(self):
        from main.site_text import DEFAULTS

        text = bundle(self.client)["text"]
        self.assertEqual(
            text["home_work_title"],
            "Tools, atlases and analyses, mostly about checking things",
        )
        for name in DEFAULTS:
            self.assertIn(name, text)
        self.assertEqual(text["location_lat"], 41.1579)
        self.assertEqual(text["location_lon"], -8.6291)
        # Falls back to the location on Profile.
        self.assertEqual(text["location_label"], "Porto, PT")

    def test_site_tab_defaults_in_bundle(self):
        from main.site_text import DEFAULTS, SITE

        text = bundle(self.client)["text"]
        names = [n for _, rows in SITE for n, _, _ in rows]
        self.assertIn("site_title", names)
        self.assertIn("og_domain", names)
        self.assertIn("preview_hint", names)
        self.assertIn("pdf_view", names)
        for name in names:
            self.assertEqual(text[name], DEFAULTS[name], name)
        self.assertEqual(text["site_name"], "Rafael Correia")
        self.assertEqual(text["site_title"], "rafael@porto:~")

    def test_site_text_edits_flow_to_bundle(self):
        from main.models import SiteText

        st = SiteText.load()
        st.home_writing_title = "notes"
        st.location_lat = None
        st.save()
        text = bundle(self.client)["text"]
        self.assertEqual(text["home_writing_title"], "notes")
        self.assertIsNone(text["location_lat"])
        sc = SiteContent.load()
        sc.location = "Lisbon, PT"
        sc.save()
        self.assertEqual(bundle(self.client)["text"]["location_label"], "Lisbon, PT")
        st.location_label = "Home"
        st.save()
        self.assertEqual(bundle(self.client)["text"]["location_label"], "Home")

    def test_blank_hero_ctas_hide_buttons_but_headline_falls_back(self):
        from main.models import SiteText

        st = SiteText.load()
        st.hero_cta_primary = ""
        st.hero_cta_secondary = ""
        st.hero_headline = ""
        st.hero_highlight = ""
        st.save()
        copy = bundle(self.client)["copy"]
        self.assertEqual(copy["hero_cta_primary"], "")
        self.assertEqual(copy["hero_cta_secondary"], "")
        self.assertEqual(copy["hero_headline"], "I turn biological questions into reproducible code.")
        self.assertEqual(copy["hero_highlight"], "reproducible code.")

    def test_history_defaults_are_the_boards_three_moves(self):
        data = bundle(self.client)
        self.assertEqual(
            [m["title"] for m in data["history"]], ["The bench", "The switch", "The tools"]
        )
        self.assertEqual(data["history_title"], "From pipetting to pipelines, in three moves")
        self.assertEqual(data["history_highlight"], "in three moves")

    def test_history_blocks_serialize(self):
        from main.models import SiteText

        st = SiteText.load()
        st.history = [
            ("move", {"years": "2019", "title": "One", "body": "<p>a <b>b</b></p>"}),
            ("move", {"years": "2020", "title": "Two", "body": "<p>c</p>"}),
        ]
        st.save()
        data = bundle(self.client)
        self.assertEqual([m["title"] for m in data["history"]], ["One", "Two"])
        self.assertEqual(data["history"][0]["years"], "2019")
        self.assertIn("<b>b</b>", data["history"][0]["body_html"])
        st.history = []
        st.save()
        self.assertEqual(bundle(self.client)["history"], [])

    def test_site_text_admin_form_renders_and_saves(self):
        from django.contrib.auth import get_user_model

        user = get_user_model().objects.create_superuser("a", "a@example.com", "pw")
        self.client.force_login(user)
        url = "/cms/site-text/"
        res = self.client.get(url, follow=True)
        self.assertEqual(res.status_code, 200)
        self.assertContains(res, "home_work_title")

    def test_fresh_db_contact_title_is_the_board_text(self):
        text = bundle(self.client)["text"]
        self.assertEqual(text["home_contact_title"], "Let’s make scientific research easier to reproduce.")
        self.assertNotIn("contact_headline", bundle(self.client)["copy"])

    def test_contact_copy_migration(self):
        import importlib

        from django.apps import apps
        from main.models import SiteText

        mig = importlib.import_module("main.migrations.0027_contact_copy_to_site_text")
        # Historical state still has the old columns only before 0028; exercise the
        # function against a stand-in SiteContent row.
        class Row:
            def __init__(self, h, n):
                self.contact_headline, self.contact_note = h, n

        class Qs:
            def __init__(self, row): self.row = row
            def first(self): return self.row

        class FakeApps:
            def __init__(self, row): self.row = row
            def get_model(self, app, name):
                if name == "SiteContent":
                    return type("M", (), {"objects": Qs(self.row)})
                return SiteText

        # custom headline kept, old-default note left on the board text
        mig.copy_custom_contact_copy(FakeApps(Row("My own headline", mig.MOVES["contact_note"][0])), None)
        st = SiteText.objects.get()
        self.assertEqual(st.home_contact_title, "My own headline")
        self.assertEqual(st.home_contact_note.split("\n")[0], "thesis projects, internships, or a pipeline")
        # nothing custom: the row is left alone
        SiteText.objects.all().delete()
        mig.copy_custom_contact_copy(FakeApps(Row(mig.MOVES["contact_headline"][0], "")), None)
        self.assertEqual(SiteText.objects.count(), 0)
        self.assertEqual(bundle(self.client)["text"]["home_contact_title"],
                         "Let’s make scientific research easier to reproduce.")

    def test_frontend_fixture_text_matches_python_defaults(self):
        import json
        from pathlib import Path

        from main.site_text import DEFAULTS

        path = Path(__file__).resolve().parent.parent / "frontend/tests/e2e/fixtures/default/site.json"
        text = json.loads(path.read_text(encoding="utf-8"))["text"]
        self.assertEqual(set(text), set(DEFAULTS) | {"location_lat", "location_lon"})
        for key, default in DEFAULTS.items():
            if key == "location_label":
                continue  # falls back to Profile's location
            self.assertEqual(text[key], default, key)


class SiteTextHelpTests(TestCase):
    def test_help_keys_are_real_fields(self):
        from main.models import SiteText
        from main.site_text import HELP

        names = {f.name for f in SiteText._meta.get_fields()}
        for key in HELP:
            self.assertIn(key, names)


class ContactCopyRealMigrationTests(TransactionTestCase):
    """Runs 0027 against a real (throwaway) test database, as deploy will."""

    before = [("main", "0026_hero_cta_commands")]

    def _migrate(self, targets):
        executor = MigrationExecutor(connection)
        executor.migrate(targets)
        return executor.loader.project_state(targets).apps

    def _latest(self):
        executor = MigrationExecutor(connection)
        return [n for n in executor.loader.graph.leaf_nodes() if n[0] == "main"]

    def tearDown(self):
        self._migrate(self._latest())

    def _roundtrip(self, headline, note):
        old = self._migrate(self.before)
        sc = old.get_model("main", "SiteContent")
        sc.objects.all().delete()  # the live site has exactly one row
        sc.objects.create(
            contact_headline=headline, contact_note=note
        )
        new = self._migrate(self._latest())
        return new.get_model("main", "SiteText").objects

    def test_old_columns_survive_for_a_rolling_deploy(self):
        self._roundtrip("X", "Y")
        with connection.cursor() as cur:
            cols = {c.name for c in connection.introspection.get_table_description(
                cur, "main_sitecontent")}
        self.assertIn("contact_headline", cols)
        self.assertIn("contact_note", cols)

    def test_custom_copy_moves_to_site_text(self):
        st = self._roundtrip("X", "Y").get()
        self.assertEqual(st.home_contact_title, "X")
        self.assertEqual(st.home_contact_note, "Y")

    def test_old_defaults_leave_site_text_on_the_board_text(self):
        from main.site_text import DEFAULTS

        qs = self._roundtrip(
            "Let's turn biology into something runnable.",
            "always happy to talk research, code, or collaboration",
        )
        # No custom value: no row is created, so the model defaults apply.
        self.assertEqual(qs.count(), 0)
        from main.models import SiteText

        st = SiteText()
        self.assertEqual(st.home_contact_title, DEFAULTS["home_contact_title"])
        self.assertEqual(st.home_contact_note, DEFAULTS["home_contact_note"])


class SeedDevTests(TestCase):
    """`manage.py seed_dev` fills a database for local preview."""

    def seed(self):
        import shutil
        import tempfile
        from io import StringIO

        from django.core.management import call_command
        from django.test import override_settings

        media = tempfile.mkdtemp(prefix="seed-dev-media-")
        self.addCleanup(shutil.rmtree, media, True)
        with override_settings(MEDIA_ROOT=media):
            call_command("seed_dev", "--force", "--bundle", "/nonexistent.zip",
                         stdout=StringIO())

    def test_the_site_root_is_a_home_page(self):
        from wagtail.models import Site

        self.seed()
        root = Site.objects.get(is_default_site=True).root_page.specific
        self.assertIsInstance(root, HomePage)
        self.assertEqual(PortfolioIndexPage.objects.get().get_parent().pk, root.pk)

    def test_runs_twice_and_fills_the_site(self):
        from cms.models import BlogPage

        self.seed()
        self.seed()
        self.assertEqual(PortfolioProjectPage.objects.count(), 8)
        flagships = PortfolioProjectPage.objects.filter(flagship=True)
        self.assertEqual([p.slug for p in flagships], ["comeni"])
        self.assertEqual(BlogPage.objects.count(), 3)
        self.assertEqual(PortfolioIndexPage.objects.count(), 1)
        sc = SiteContent.objects.get()
        self.assertTrue(sc.now)
        self.assertEqual(UsesCategory.objects.count(), 4)
        self.assertTrue(UsesItem.objects.filter(this_site=True).exists())
        self.assertTrue(UsesItem.objects.filter(projects__slug="comeni").exists())
        self.assertEqual(Skill.objects.filter(group__slug="biology").count(), 4)

    def test_refuses_without_debug(self):
        from django.core.management import call_command
        from django.core.management.base import CommandError

        with self.assertRaises(CommandError):
            call_command("seed_dev")


class CvCacheTests(TestCase):
    """/resume/pdf never makes a visitor wait on XeLaTeX once a PDF exists."""

    def _site_with_doc(self, age_days):
        from django.core.files.base import ContentFile
        from django.utils import timezone
        from wagtail.documents import get_document_model

        doc = get_document_model()(title="cv")
        doc.file.save("cv_test.pdf", ContentFile(b"%PDF-1.4 test"), save=True)
        sc = SiteContent.objects.first() or SiteContent.objects.create()
        sc.cv_enabled = True
        sc.cv_refresh = "weekly"
        sc.cv_document = doc
        sc.cv_generated_at = timezone.now() - datetime.timedelta(days=age_days)
        sc.save()
        return sc, doc

    def test_stale_cv_is_served_at_once_and_rebuilt_in_background(self):
        from unittest import mock
        from main import cv

        sc, doc = self._site_with_doc(age_days=30)
        with mock.patch.object(cv, "regenerate_cv_in_background") as bg, \
                mock.patch.object(cv, "regenerate_cv_document") as sync:
            got = cv.get_cv_document(sc)
        self.assertEqual(got.pk, doc.pk)
        bg.assert_called_once()
        sync.assert_not_called()

    def test_fresh_cv_is_served_without_rebuilding(self):
        from unittest import mock
        from main import cv

        sc, doc = self._site_with_doc(age_days=0)
        with mock.patch.object(cv, "regenerate_cv_in_background") as bg:
            self.assertEqual(cv.get_cv_document(sc).pk, doc.pk)
        bg.assert_not_called()

    def test_missing_cv_is_rendered_now(self):
        from unittest import mock
        from main import cv

        sc = SiteContent.objects.first() or SiteContent.objects.create()
        sc.cv_enabled = True
        sc.cv_document = None
        sc.save()
        with mock.patch.object(cv, "regenerate_cv_document", return_value="DOC") as sync:
            self.assertEqual(cv.get_cv_document(sc), "DOC")
        sync.assert_called_once()

    def test_warm_cv_renders_only_when_stale(self):
        from io import StringIO
        from unittest import mock
        from django.core.management import call_command

        self._site_with_doc(age_days=0)
        with mock.patch("main.management.commands.warm_cv.regenerate_cv_document") as sync:
            call_command("warm_cv", stdout=StringIO())
            sync.assert_not_called()
            call_command("warm_cv", "--force", stdout=StringIO())
            sync.assert_called_once()


class RetuneSiteTextDefaultsTests(TestCase):
    """0037 moves stored old defaults to the new ones, keeps custom values."""

    def test_old_defaults_move_custom_values_stay(self):
        import importlib
        from django.apps import apps as real_apps
        from main.models import SiteText

        mig = importlib.import_module("main.migrations.0037_sitetext_tune_defaults")
        SiteText.objects.all().delete()
        row = SiteText.objects.create(
            genome_caption="a career, in a genome browser",
            nav_write="write",
            uses_filter_all="every package",  # customised: must stay
        )
        mig.retune(real_apps, None)
        row.refresh_from_db()
        self.assertEqual(row.genome_caption, "")
        self.assertEqual(row.nav_write, "blog")
        self.assertEqual(row.uses_filter_all, "every package")


class SkillGroupsMigrationTests(TransactionTestCase):
    """#52: 0044/0045 turn the two fixed choices into SkillGroup rows, keeping
    every skill in its group and a renamed About label as the group name."""

    before = [("main", "0043_neofetch_help")]

    def _migrate(self, targets):
        executor = MigrationExecutor(connection)
        executor.migrate(targets)
        return executor.loader.project_state(targets).apps

    def tearDown(self):
        executor = MigrationExecutor(connection)
        self._migrate([n for n in executor.loader.graph.leaf_nodes() if n[0] in ("main", "cms")])

    def test_existing_skills_keep_their_group(self):
        old = self._migrate(self.before)
        OldSkill = old.get_model("main", "Skill")
        OldText = old.get_model("main", "SiteText")
        OldSkill.objects.all().delete()
        OldText.objects.all().delete()
        OldText.objects.create(about_group_biology="Wet lab")
        OldSkill.objects.create(name="Python", group="computational")
        OldSkill.objects.create(name="PCR", group="biology")

        new = self._migrate([("main", "0045_skill_groups_cleanup")])
        Skill = new.get_model("main", "Skill")
        groups = {s.name: (s.group.slug, s.group.name) for s in Skill.objects.select_related("group")}
        self.assertEqual(groups, {
            "Python": ("computational", "Computational"),
            "PCR": ("biology", "Wet lab"),
        })


class SkillGroupTests(TestCase):
    def test_custom_group_in_bundle_with_a_slug_from_its_name(self):
        lab = SkillGroup.objects.create(name="Lab techniques", color="amber", order=5)
        SkillGroup.objects.create(name="Lab techniques")  # a clash gets a suffix
        Skill.objects.create(name="Western blot", group=lab)
        data = bundle(self.client)
        self.assertEqual(lab.slug, "lab-techniques")
        self.assertIn({"key": "lab-techniques-2", "name": "Lab techniques", "color": "blue"}, data["skill_groups"])
        self.assertEqual(data["skills"][0]["group"], "lab-techniques")


class UsesMigrationTests(TransactionTestCase):
    """#51: 0046 copies the /uses StreamField into UsesCategory / UsesItem rows."""

    def _migrate(self, targets):
        executor = MigrationExecutor(connection)
        executor.migrate(targets)
        return executor.loader.project_state(targets).apps

    def tearDown(self):
        executor = MigrationExecutor(connection)
        self._migrate([n for n in executor.loader.graph.leaf_nodes() if n[0] in ("main", "cms")])

    def test_categories_items_and_projects_are_copied_in_order(self):
        from django.conf import settings
        from wagtail.coreutils import get_supported_content_language_variant
        from wagtail.models import Locale

        # Another TransactionTestCase may have flushed Wagtail's initial data.
        Locale.objects.get_or_create(
            language_code=get_supported_content_language_variant(settings.LANGUAGE_CODE)
        )
        root = Page.get_first_root_node() or Page.add_root(instance=Page(title="Root", slug="root-m"))
        home = root.add_child(instance=HomePage(title="Home", slug="home-m"))
        index = home.add_child(instance=PortfolioIndexPage(title="Work", slug="work-m"))
        proj = index.add_child(instance=PortfolioProjectPage(title="P", slug="p-m"))

        old = self._migrate([("main", "0045_skill_groups_cleanup")])
        OldSC = old.get_model("main", "SiteContent")
        OldSC.objects.all().delete()
        sc = OldSC.objects.create()
        sc.uses = [
            ("category", {"heading": "Editor", "items": [
                {"name": "Neovim", "detail": "text", "url": "https://neovim.io",
                 "projects": [proj], "this_site": True},
                {"name": "Plain", "detail": "", "url": "", "projects": [], "this_site": False},
            ]}),
            ("category", {"heading": "Web", "items": []}),
        ]
        sc.save()

        new = self._migrate([("main", "0046_uses_snippets")])
        Cat = new.get_model("main", "UsesCategory")
        cats = list(Cat.objects.order_by("order"))
        self.assertEqual([c.heading for c in cats], ["Editor", "Web"])
        items = list(cats[0].items.order_by("sort_order"))
        self.assertEqual([i.name for i in items], ["Neovim", "Plain"])
        self.assertEqual((items[0].detail, items[0].url, items[0].this_site), ("text", "https://neovim.io", True))
        self.assertEqual([p.pk for p in items[0].projects.all()], [proj.pk])


class UsesAdminTests(TestCase):
    """#51: a category and its items (with projects) save from one admin form."""

    def test_create_category_with_items_in_the_admin(self):
        from django.contrib.auth import get_user_model
        from django.urls import reverse
        from wagtail.test.utils.form_data import inline_formset, nested_form_data

        home = HomePage.objects.first() or Page.get_first_root_node().add_child(
            instance=HomePage(title="Home", slug="home-a")
        )
        index = home.add_child(instance=PortfolioIndexPage(title="Work", slug="work-a"))
        proj = index.add_child(instance=PortfolioProjectPage(title="P", slug="p-a"))
        user = get_user_model().objects.create_superuser("admin", "a@example.org", "pw")
        self.client.force_login(user)

        url = reverse("wagtailsnippets_main_usescategory:add")
        self.assertEqual(self.client.get(url).status_code, 200)
        data = nested_form_data({
            "heading": "Editor",
            "order": 0,
            "items": inline_formset([
                {"name": "Neovim", "detail": "", "url": "", "this_site": "on"},
                {"name": "Docker", "detail": "Containers", "url": ""},
            ]),
        })
        data["items-0-projects"] = [str(proj.pk)]  # a multi-value field, not a nested list
        res = self.client.post(url, data)
        self.assertEqual(res.status_code, 302, res.content.decode()[:3000] if res.status_code != 302 else "")
        cat = UsesCategory.objects.get(heading="Editor")
        self.assertEqual([i.name for i in cat.items.order_by("sort_order")], ["Neovim", "Docker"])
        self.assertEqual(list(cat.items.get(name="Neovim").projects.all()), [proj])
        self.assertEqual(bundle(self.client)["uses"]["categories"][0]["items"][0]["projects"],
                         [{"title": "P", "slug": "p-a"}])


class ProfileWordsMigrationTests(TransactionTestCase):
    """#55: 0047 moves the hero / About / uses words from Profile to Site text."""

    def _migrate(self, targets):
        executor = MigrationExecutor(connection)
        executor.migrate(targets)
        return executor.loader.project_state(targets).apps

    def tearDown(self):
        executor = MigrationExecutor(connection)
        self._migrate([n for n in executor.loader.graph.leaf_nodes() if n[0] in ("main", "cms")])

    def test_words_move_as_they_were(self):
        old = self._migrate([("main", "0046_uses_snippets")])
        OldSC = old.get_model("main", "SiteContent")
        OldSC.objects.all().delete()
        old.get_model("main", "SiteText").objects.all().delete()
        OldSC.objects.create(
            hero_headline="My headline", hero_cta_primary="", about_quote="Q", uses_intro="U",
        )
        new = self._migrate([("main", "0047_profile_and_site_text")])
        st = new.get_model("main", "SiteText").objects.get()
        self.assertEqual(
            (st.hero_headline, st.hero_cta_primary, st.about_quote, st.uses_intro),
            ("My headline", "", "Q", "U"),
        )


class FrontendRevalidateTests(TestCase):
    """#55: a save or publish asks the frontend to refresh, once per commit."""

    def _saves(self, fn):
        from unittest import mock

        with mock.patch("main.revalidate.requests.post") as post, \
                mock.patch("main.revalidate.threading.Thread") as thread:
            thread.side_effect = lambda target, daemon: mock.Mock(start=target)
            with self.captureOnCommitCallbacks(execute=True):
                fn()
            return post

    def test_off_without_settings(self):
        from django.test import override_settings

        with override_settings(FRONTEND_REVALIDATE_URL="", REVALIDATE_SECRET=""):
            post = self._saves(lambda: SkillGroup.objects.create(name="X"))
        post.assert_not_called()

    def test_one_post_per_transaction_with_the_secret(self):
        from django.test import override_settings

        def edit():
            g = SkillGroup.objects.create(name="Lab")
            Skill.objects.create(name="PCR", group=g)
            Skill.objects.create(name="qPCR", group=g)

        with override_settings(FRONTEND_REVALIDATE_URL="http://fe/api/revalidate", REVALIDATE_SECRET="s"):
            post = self._saves(edit)
        post.assert_called_once()
        self.assertEqual(post.call_args.args[0], "http://fe/api/revalidate")
        self.assertEqual(post.call_args.kwargs["headers"], {"x-revalidate-secret": "s"})

    def test_publishing_a_page_refreshes(self):
        from django.test import override_settings

        home = HomePage.objects.first() or Page.get_first_root_node().add_child(
            instance=HomePage(title="Home", slug="home-r")
        )
        index = home.add_child(instance=PortfolioIndexPage(title="Work", slug="work-r"))
        page = index.add_child(instance=PortfolioProjectPage(title="P", slug="p-r", live=False))
        with override_settings(FRONTEND_REVALIDATE_URL="http://fe/x", REVALIDATE_SECRET="s"):
            post = self._saves(lambda: page.save_revision().publish())
        post.assert_called_once()


class AdminUsabilityTests(TestCase):
    """#55: every editor loads, the menus and dashboard point at the right
    places, and Find text finds words of the site."""

    def setUp(self):
        from django.contrib.auth import get_user_model

        from cms.models import BlogIndexPage, BlogPage

        user = get_user_model().objects.create_superuser("adm", "a@example.org", "pw")
        self.client.force_login(user)
        from wagtail.models import Site

        root = Site.objects.get(is_default_site=True).root_page  # inside the site, for the API
        self.home = root.add_child(instance=HomePage(title="Home", slug="home-u"))
        self.work = self.home.add_child(instance=PortfolioIndexPage(title="Work", slug="work-u"))
        self.blog = self.home.add_child(instance=BlogIndexPage(title="Blog", slug="blog-u"))
        self.project = self.work.add_child(instance=PortfolioProjectPage(title="P", slug="p-u"))
        self.post = self.blog.add_child(instance=BlogPage(
            title="Post", slug="post-u", date=datetime.date(2026, 1, 1),
            body=[("paragraph", {"text": "<p>" + "word " * 660 + "</p>"})],
        ))

    def test_every_editor_loads(self):
        for page in (self.home, self.work, self.blog, self.project, self.post):
            res = self.client.get(f"/cms/pages/{page.pk}/edit/")
            self.assertEqual(res.status_code, 200, page)
            self.assertNotContains(res, "show_in_menus")
        for url in ("/cms/settings/main/sitecontent/", "/cms/site-text/",
                    "/cms/snippets/main/award/add/", "/cms/snippets/main/language/add/"):
            self.assertEqual(self.client.get(url, follow=True).status_code, 200, url)

    def test_project_and_post_share_a_tab_layout(self):
        for page in (self.project, self.post):
            res = self.client.get(f"/cms/pages/{page.pk}/edit/").content.decode()
            for tab in ("Content", "Header &amp; card", "Promote"):
                self.assertIn(tab, res, (page, tab))

    def test_dashboard_has_shortcuts_and_menus_are_trimmed(self):
        res = self.client.get("/cms/", follow=True).content.decode()
        self.assertIn("Edit the site", res)
        self.assertIn(f"/cms/pages/add/cms/blogpage/{self.blog.pk}/", res)
        self.assertIn("Find text", res)
        self.assertIn("View the site", res)
        self.assertIn("/resume/pdf", res)
        self.assertIn('"Profile"', res)
        self.assertNotIn('"Reports"', res)
        self.assertNotIn("Wagtail upgrade available", res)

    def test_find_text_finds_site_text_and_profile(self):
        res = self.client.get("/cms/find-text/", {"q": "git log"}).content.decode()
        self.assertIn("Site text → Writing", res)
        self.assertIn("?focus=writing_cmd#tab-writing", res)
        SiteContent.objects.update_or_create(id=SiteContent.load().id, defaults={"location": "Braga, PT"})
        res = self.client.get("/cms/find-text/", {"q": "braga"}).content.decode()
        self.assertIn("Profile", res)
        self.assertIn("1 match ", res)

    def test_reading_time_is_worked_out_when_empty(self):
        url = f"/api/v2/pages/{self.post.pk}/?fields=reading_time_minutes"
        rep = self.client.get(url).json()
        self.assertEqual(rep["reading_time_minutes"], 3, rep)  # 660 words at 220 wpm
        self.post.reading_time_minutes = 9
        self.post.save_revision().publish()
        self.assertEqual(self.client.get(url).json()["reading_time_minutes"], 9)


class SecondAuditTests(TestCase):
    """#55, second audit: alt text from the image Description, the CV in date
    order, the publication sync fields read-only, the seed's site root."""

    def test_alt_text_prefers_the_description(self):
        from main.api import _img
        from wagtail.images.tests.utils import get_test_image_file
        from wagtail.images import get_image_model

        img = get_image_model().objects.create(title="IMG_2041.jpg", file=get_test_image_file())
        self.assertEqual(_img(img)["alt"], "IMG_2041.jpg")
        img.description = "Rafael at the bench"
        img.save()
        self.assertEqual(_img(img)["alt"], "Rafael at the bench")

    def test_cv_lists_experience_newest_first_whatever_the_order_field(self):
        from main.cv import _resume_context

        Experience.objects.create(company="Old", role="r", start_year=2019, order=0)
        Experience.objects.create(company="New", role="r", start_year=2024, order=5)
        ctx = _resume_context(None)
        self.assertEqual([x.company for x in ctx["experiences"]], ["New", "Old"])

    def test_image_form_calls_description_the_alt_text(self):
        from django.contrib.auth import get_user_model
        from wagtail.images import get_image_model
        from wagtail.images.tests.utils import get_test_image_file

        self.client.force_login(get_user_model().objects.create_superuser("i", "i@example.org", "pw"))
        img = get_image_model().objects.create(title="x", file=get_test_image_file())
        self.assertContains(self.client.get(f"/cms/images/{img.pk}/"), "Alt text (description)")

    def test_new_post_starts_on_today(self):
        from cms.models import BlogPage

        self.assertEqual(BlogPage().date, datetime.date.today())

    def test_publication_sync_fields_are_read_only(self):
        from django.contrib.auth import get_user_model

        self.client.force_login(get_user_model().objects.create_superuser("p", "p@example.org", "pw"))
        html = self.client.get("/cms/snippets/main/publication/add/").content.decode()
        self.assertIn("Synced (read-only)", html)
        self.assertNotIn('name="orcid_put_code"', html)
        self.assertNotIn('name="citation_count"', html)
        self.assertIn("DOI", html)


class DragOrderTests(TestCase):
    """Small leftovers: lists are ordered by dragging, Order is never required."""

    def setUp(self):
        from django.contrib.auth import get_user_model

        self.client.force_login(get_user_model().objects.create_superuser("d", "d@example.org", "pw"))

    def test_a_new_record_goes_last(self):
        a = Language.objects.create(name="Portuguese")
        b = Language.objects.create(name="English")
        self.assertEqual((a.order, b.order), (0, 1))
        self.assertEqual(list(Language.objects.all()), [a, b])

    def test_dragged_lists_offer_reordering_and_hide_the_number(self):
        from django.urls import reverse

        for name in ("skill", "skillgroup", "language", "usescategory"):
            res = self.client.get(reverse(f"wagtailsnippets_main_{name}:list"))
            self.assertContains(res, "?ordering=order", msg_prefix=name)
            add = self.client.get(reverse(f"wagtailsnippets_main_{name}:add"))
            self.assertNotContains(add, 'name="order"', msg_prefix=name)

    def test_a_tie_break_left_empty_saves_as_zero(self):
        from django.urls import reverse
        from wagtail.test.utils.form_data import inline_formset, nested_form_data

        url = reverse("wagtailsnippets_main_experience:add")
        self.assertNotContains(self.client.get(url), 'name="bullets-__prefix__-order"')
        data = nested_form_data({
            "role": "Engineer", "company": "Acme", "location": "", "start_year": 2020,
            "start_month": "", "end_year": "", "end_month": "", "blurb": "", "short_label": "",
            "order": "",
            "bullets": inline_formset([{"text": "First"}, {"text": "Second"}]),
        })
        data["bullets-0-ORDER"], data["bullets-1-ORDER"] = "2", "1"
        res = self.client.post(url, data)
        self.assertEqual(res.status_code, 302, res.content.decode()[:2000] if res.status_code != 302 else "")
        x = Experience.objects.get(company="Acme")
        self.assertEqual(x.order, 0)
        self.assertEqual([b.text for b in x.bullets.all()], ["Second", "First"])


class DragOrderMigrationTests(TransactionTestCase):
    """0051 numbers the dragged lists 0, 1, 2... keeping their current order."""

    def _migrate(self, targets):
        executor = MigrationExecutor(connection)
        executor.migrate(targets)
        return executor.loader.project_state(targets).apps

    def tearDown(self):
        executor = MigrationExecutor(connection)
        self._migrate([n for n in executor.loader.graph.leaf_nodes() if n[0] in ("main", "cms")])

    def test_ties_get_distinct_numbers_in_the_same_order(self):
        old = self._migrate([("main", "0050_third_audit")])
        G = old.get_model("main", "SkillGroup")
        S = old.get_model("main", "Skill")
        S.objects.all().delete()
        G.objects.all().delete()
        bio = G.objects.create(name="Bio", slug="bio", order=1)
        comp = G.objects.create(name="Comp", slug="comp", order=0)
        S.objects.create(name="PCR", group=bio, order=0)
        S.objects.create(name="Python", group=comp, order=0)
        S.objects.create(name="R", group=comp, order=0)

        new = self._migrate([("main", "0051_drag_order")])
        Skill = new.get_model("main", "Skill")
        Group = new.get_model("main", "SkillGroup")
        self.assertEqual([(g.slug, g.order) for g in Group.objects.order_by("order")], [("comp", 0), ("bio", 1)])
        self.assertEqual([(s.name, s.order) for s in Skill.objects.order_by("order")],
                         [("Python", 0), ("R", 1), ("PCR", 2)])


class SiteTextHistoryTests(TestCase):
    """Fifth audit: Site text keeps every save in History and can't be deleted."""

    def setUp(self):
        from django.contrib.auth import get_user_model

        self.client.force_login(get_user_model().objects.create_superuser("h", "h@example.org", "pw"))

    def test_a_save_is_kept_in_history_and_delete_is_refused(self):
        from django.urls import reverse
        from wagtail.admin.panels import get_edit_handler
        from wagtail.test.utils.form_data import nested_form_data, streamfield

        from main.models import SiteText

        st = SiteText.load()
        edit = reverse("wagtailsnippets_main_sitetext:edit", args=[st.pk])
        self.assertRedirects(self.client.get("/cms/site-text/"), edit)

        form = get_edit_handler(SiteText).get_form_class()(instance=st)
        data = {}
        for name, field in form.fields.items():
            value = form.initial.get(name, field.initial)
            if name == "history":
                continue
            data[name] = "" if value is None else value
        data.update(nested_form_data({"history": streamfield([])}))
        data["hero_eyebrow"] = "Changed"
        res = self.client.post(edit, data)
        self.assertEqual(res.status_code, 302, res.content.decode()[:1500] if res.status_code != 302 else "")
        st.refresh_from_db()
        self.assertEqual(st.hero_eyebrow, "Changed")
        self.assertEqual(st.revisions.count(), 1)
        self.assertEqual(self.client.get(
            reverse("wagtailsnippets_main_sitetext:history", args=[st.pk])).status_code, 200)
        self.assertNotEqual(self.client.get(
            reverse("wagtailsnippets_main_sitetext:delete", args=[st.pk])).status_code, 200)
        self.assertNotEqual(self.client.get(reverse("wagtailsnippets_main_sitetext:add")).status_code, 200)
