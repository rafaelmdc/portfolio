import datetime
import shutil
import tempfile

from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from django.db import connection
from django.db.migrations.executor import MigrationExecutor
from django.test import TestCase, TransactionTestCase, override_settings

from wagtail.documents import get_document_model
from wagtail.models import Page, PageViewRestriction, Site
from wagtail.test.utils import WagtailPageTestCase

from cms.content_sync import page_to_dict, upsert_page
from cms.models import (
    BlogIndexPage, BlogPage, HomePage, PortfolioIndexPage, PortfolioProjectPage, ProjectCategory,
)

MEDIA = tempfile.mkdtemp(prefix="cms-tests-media-")


def tearDownModule():
    shutil.rmtree(MEDIA, ignore_errors=True)


def make_doc(name, title=None):
    Document = get_document_model()
    doc = Document(title=title or name)
    doc.file.save(name, ContentFile(b"x"), save=False)
    doc.save()
    return doc


@override_settings(MEDIA_ROOT=MEDIA)
class TerminalFieldsTests(WagtailPageTestCase):
    def setUp(self):
        home = HomePage.objects.first()
        if home is None:
            home = HomePage(title="Home", slug="home-t")
            Page.get_first_root_node().add_child(instance=home)
        # The pages API only serves pages under a Site's root page.
        Site.objects.update(root_page=home)
        self.portfolio = PortfolioIndexPage.objects.first() or home.add_child(
            instance=PortfolioIndexPage(title="Work", slug="work-t")
        )
        self.blog_index = BlogIndexPage.objects.first() or home.add_child(
            instance=BlogIndexPage(title="Writing", slug="writing-t")
        )

    def project(self, **kw):
        kw.setdefault("title", "COMENI")
        kw.setdefault("slug", "comeni")
        return self.portfolio.add_child(instance=PortfolioProjectPage(**kw))

    def api(self, page):
        res = self.client.get(f"/api/v2/pages/{page.pk}/")
        self.assertEqual(res.status_code, 200)
        return res.json()

    def test_project_api_exposes_card_fields(self):
        video = make_doc("loop.mp4")
        p = self.project(
            kind="Pipelines and tools", category=ProjectCategory.named("Tools"), status="alpha",
            status_note="local construction works", role="product and technical lead",
            flagship=True, date=datetime.date(2025, 1, 5),
            end_date=datetime.date(2025, 9, 1), card_caption="Fig. repeat length",
            badges=[("badge", {"key": "emits", "value": "nextflow", "planned": False})],
            cover_video=video, cover_video_label="0:40 · building counts",
        )
        data = self.api(p)
        self.assertEqual(data["kind"], "Pipelines and tools")
        self.assertEqual(data["category"], "Tools")
        self.assertEqual(data["status"], "alpha")
        self.assertEqual(data["status_note"], "local construction works")
        self.assertEqual(data["role"], "product and technical lead")
        self.assertIs(data["flagship"], True)
        self.assertEqual(data["end_date"], "2025-09-01")
        self.assertEqual(data["card_caption"], "Fig. repeat length")
        self.assertEqual(
            data["badges"], [{"key": "emits", "value": "nextflow", "planned": False}]
        )
        self.assertEqual(data["cover_video"]["url"], video.file.url)
        self.assertEqual(data["cover_video"]["mime"], "video/mp4")
        self.assertEqual(data["cover_video_label"], "0:40 · building counts")

    def test_project_without_new_fields_still_serializes(self):
        data = self.api(self.project())
        self.assertEqual(data["kind"], "")
        self.assertIs(data["flagship"], False)
        self.assertEqual(data["badges"], [])
        self.assertIsNone(data["end_date"])
        self.assertIsNone(data["cover_video"])

    def test_cover_video_rejects_non_video(self):
        # Page.save() runs full_clean(), so a bad video cannot even be saved.
        p = PortfolioProjectPage(title="X", slug="x", cover_video=make_doc("paper.pdf"))
        with self.assertRaises(ValidationError) as ctx:
            p.full_clean(exclude=["path", "depth"])
        self.assertIn("cover_video", ctx.exception.message_dict)
        p.cover_video = make_doc("ok.webm")
        p.full_clean(exclude=["path", "depth"])

    def test_blog_notes_and_related_project(self):
        project = self.project()
        post = self.blog_index.add_child(instance=BlogPage(
            title="Post", slug="post", date=datetime.date(2025, 2, 1),
            kind="field-note", related_project=project,
            notes=[("note", "one"), ("note", "two")],
        ))
        data = self.api(post)
        self.assertEqual(data["kind"], "field-note")
        self.assertEqual(data["notes"], ["one", "two"])
        self.assertEqual(data["related_project"]["title"], "COMENI")
        self.assertEqual(data["related_project"]["slug"], "comeni")
        self.assertIn("card_thumb", data["related_project"])
        project.unpublish()
        self.assertIsNone(self.api(post)["related_project"])

    def test_related_project_hidden_when_view_restricted(self):
        project = self.project()
        post = self.blog_index.add_child(instance=BlogPage(
            title="Post", slug="post", date=datetime.date(2025, 2, 1),
            related_project=project,
        ))
        self.assertEqual(self.api(post)["related_project"]["slug"], "comeni")
        PageViewRestriction.objects.create(
            page=project, restriction_type=PageViewRestriction.PASSWORD, password="x"
        )
        self.assertTrue(project.live)
        self.assertIsNone(self.api(post)["related_project"])

    def test_blog_defaults(self):
        post = self.blog_index.add_child(instance=BlogPage(
            title="Plain", slug="plain", date=datetime.date(2025, 2, 1)))
        data = self.api(post)
        self.assertEqual(data["kind"], "essay")
        self.assertEqual(data["notes"], [])
        self.assertIsNone(data["related_project"])

    def test_project_api_serves_seo_fields_in_meta(self):
        p = self.project(seo_title="COMENI, an auditable workspace",
                         search_description="Build pipelines with a record of why.")
        listed = self.client.get(
            "/api/v2/pages/?type=cms.PortfolioProjectPage&slug=comeni&fields=seo_title,search_description"
        ).json()["items"][0]
        self.assertEqual(listed["meta"]["seo_title"], "COMENI, an auditable workspace")
        self.assertEqual(listed["meta"]["search_description"], "Build pipelines with a record of why.")
        self.assertEqual(self.api(p)["meta"]["seo_title"], "COMENI, an auditable workspace")

    def test_blog_api_serves_seo_and_featured_for_the_writing_pages(self):
        post = self.blog_index.add_child(instance=BlogPage(
            title="Post", slug="post", date=datetime.date(2025, 2, 1), featured=True,
            seo_title="Post, for search", search_description="About the post."))
        listed = self.client.get(
            "/api/v2/pages/?type=cms.BlogPage&slug=post&fields=featured,seo_title,search_description"
        ).json()["items"][0]
        self.assertIs(listed["featured"], True)
        self.assertEqual(listed["meta"]["seo_title"], "Post, for search")
        self.assertEqual(listed["meta"]["search_description"], "About the post.")
        self.assertEqual(self.api(post)["meta"]["seo_title"], "Post, for search")

    def test_section_and_code_block_new_values(self):
        p = self.project(body=[
            ("section", {
                "title": "The architecture",
                "summary": "for readers who want the internals", "collapsed": True,
                "inner": [("code", {
                    "title": "", "language": "text", "style": "terminal",
                    "caption": "Fig. 2 · contracts become edges", "code": "a -> b",
                })],
            }),
        ])
        body = self.api(p)["body"]
        section = body[0]["value"]
        self.assertIs(section["collapsed"], True)
        self.assertEqual(section["title"], "The architecture")
        self.assertEqual(section["summary"], "for readers who want the internals")
        self.assertEqual(
            section["inner"][0]["value"]["caption"], "Fig. 2 · contracts become edges"
        )

    def test_project_features_are_available_to_the_frontend(self):
        features = {
            "title": "Features",
            "items": [
                {"title": "Inspect decisions", "description": "Open the saved decision history."},
                {"title": "Export a pipeline", "description": "Download Nextflow source."},
            ],
        }
        project = self.project(body=[("features", features)])
        block, = self.api(project)["body"]
        self.assertEqual(block["type"], "features")
        # an item saved without an icon is served with an empty one
        want = {**features, "items": [{**i, "icon": ""} for i in features["items"]]}
        self.assertEqual(block["value"], want)

    def test_paragraph_allows_headings_quotes_and_marks(self):
        from cms.models import AlignedParagraphBlock
        features = set(AlignedParagraphBlock().child_blocks["text"].features)
        self.assertLessEqual(
            {"h3", "h4", "blockquote", "strikethrough", "superscript", "subscript",
             "bold", "italic", "code", "hr"},
            features,
        )

    def test_feature_icon_is_validated(self):
        from wagtail.blocks import StructBlockValidationError
        from cms.models import FeatureItemBlock
        block = FeatureItemBlock()
        ok = lambda icon: block.clean(block.to_python({"title": "t", "description": "d", "icon": icon}))
        self.assertEqual(ok("git-branch")["icon"], "git-branch")
        self.assertEqual(ok("")["icon"], "")
        with self.assertRaises(StructBlockValidationError):
            ok("not-an-icon")

    def test_table_block_api(self):
        table = {
            "caption": "Runs",
            "columns": [{"type": "text", "heading": "Tool"}, {"type": "rich_text", "heading": "Notes"}],
            "rows": [{"values": ["STAR", "<p><b>fast</b></p>"]}, {"values": ["<x>", ""]}],
        }
        block, = self.api(self.project(body=[("table", table)]))["body"]
        self.assertEqual(block["type"], "table")
        self.assertEqual(block["value"], {
            "caption": "Runs",
            "columns": [{"heading": "Tool"}, {"heading": "Notes"}],
            "rows": [["STAR", "<p><b>fast</b></p>"], ["&lt;x&gt;", ""]],
        })

    def test_table_allowed_inside_sections(self):
        from cms.models import SectionInnerStream
        self.assertIn("table", SectionInnerStream.base_blocks)

    def test_content_sync_round_trips_new_fields(self):
        video = make_doc("loop.mp4")
        project = self.project(
            kind="Tool", category=ProjectCategory.named("Tools"), status="alpha", status_note="n",
            role="lead", flagship=True, date=datetime.date(2025, 1, 5),
            end_date=datetime.date(2025, 9, 1), card_caption="cap",
            badges=[("badge", {"key": "k8s", "value": "batch", "planned": True})],
            cover_video=video, cover_video_label="0:40",
        )
        post = self.blog_index.add_child(instance=BlogPage(
            title="Post", slug="post", date=datetime.date(2025, 2, 1),
            kind="til", related_project=project,
            notes=[("note", "one"), ("note", "two")],
        ))
        pdata = page_to_dict(project, "portfolio")
        bdata = page_to_dict(post, "blog")
        self.assertEqual(bdata["related_project"], {"slug": "comeni"})
        self.assertEqual(pdata["end_date"], "2025-09-01")

        post.delete()
        project.delete()
        warnings = []
        new_project, _ = upsert_page(pdata, True, warnings.append)
        new_post, _ = upsert_page(bdata, True, warnings.append)
        self.assertEqual(warnings, [])
        new_project = PortfolioProjectPage.objects.get(pk=new_project.pk)
        for f in ("kind", "category", "status", "status_note", "role", "flagship",
                  "end_date", "card_caption", "cover_video_label"):
            self.assertEqual(getattr(new_project, f), getattr(project, f), f)
        self.assertEqual(new_project.cover_video_id, video.pk)
        self.assertEqual(
            [b.value["key"] for b in new_project.badges], ["k8s"]
        )
        self.assertIs(new_project.badges[0].value["planned"], True)
        new_post = BlogPage.objects.get(pk=new_post.pk)
        self.assertEqual(new_post.kind, "til")
        self.assertEqual([n.value for n in new_post.notes], ["one", "two"])
        self.assertEqual(new_post.related_project_id, new_project.pk)

        # missing slug imports as null with exactly one warning
        new_post.delete()
        new_project.delete()
        warnings = []
        again, _ = upsert_page(bdata, True, warnings.append)
        self.assertIsNone(BlogPage.objects.get(pk=again.pk).related_project)
        self.assertEqual(len(warnings), 1)


class FrontendFieldListTests(WagtailPageTestCase):
    """The frontend's `fields=` lists must be fields the pages API serves; the
    API answers 400 for an unknown one, which would be a production outage."""

    TYPES = {
        "PROJECT_FIELDS": "cms.PortfolioProjectPage",
        "PROJECT_DETAIL_FIELDS": "cms.PortfolioProjectPage",
        "BLOG_FIELDS": "cms.BlogPage",
        "BLOG_DETAIL_FIELDS": "cms.BlogPage",
    }

    @staticmethod
    def _literal(source, name):
        import re

        m = re.search(rf"const {name}\s*=\s*((?:\s*\"[^\"]*\"\s*\+?)+);", source)
        assert m, f"{name} not found in frontend/lib/api.ts"
        return "".join(re.findall(r'"([^"]*)"', m.group(1)))

    def test_field_lists_are_served_by_the_api(self):
        from pathlib import Path

        src = (Path(__file__).resolve().parent.parent / "frontend/lib/api.ts").read_text()
        for name, page_type in self.TYPES.items():
            fields = self._literal(src, name)
            self.assertGreater(len(fields.split(",")), 5, name)
            res = self.client.get(f"/api/v2/pages/?type={page_type}&fields={fields}")
            self.assertEqual(res.status_code, 200, f"{name}: {res.content[:200]}")


class BundleImportLengthTests(TestCase):
    """A too-long field in a bundle is a readable error, raised before any
    page is imported (it used to crash mid-import with a database error)."""

    def _zip(self, pages):
        import io
        import json
        import zipfile

        buf = io.BytesIO()
        with zipfile.ZipFile(buf, "w") as z:
            for name, data in pages.items():
                z.writestr(f"pages/portfolio/{name}.json", json.dumps(data))
        return buf.getvalue()

    def test_long_subtitle_names_the_page_and_field(self):
        from wagtail.models import Page

        from cms.content_bundle import load_bundle
        from cms.models import PortfolioIndexPage, PortfolioProjectPage

        Page.get_first_root_node().add_child(instance=PortfolioIndexPage(title="Work", slug="work-l"))
        data = self._zip({
            "a-ok": {"type": "portfolio", "title": "A", "slug": "a-ok"},
            "b-long": {"type": "portfolio", "title": "B", "slug": "b-long", "subtitle": "x" * 185},
        })
        with self.assertRaisesMessage(ValueError, "pages/portfolio/b-long.json: 'subtitle' is 185 characters; the limit is 160"):
            load_bundle(data)
        self.assertFalse(PortfolioProjectPage.objects.exists())  # nothing half-imported

    def test_long_category_names_the_page_and_field(self):
        from wagtail.models import Page

        from cms.content_bundle import load_bundle
        from cms.models import PortfolioIndexPage, PortfolioProjectPage

        Page.get_first_root_node().add_child(instance=PortfolioIndexPage(title="Work", slug="work-c"))
        data = self._zip({
            "a-ok": {"type": "portfolio", "title": "A", "slug": "a-ok", "category": "Tools"},
            "b-long": {"type": "portfolio", "title": "B", "slug": "b-long", "category": "y" * 45},
        })
        with self.assertRaisesMessage(ValueError, "pages/portfolio/b-long.json: 'category' is 45 characters; the limit is 40"):
            load_bundle(data)
        self.assertFalse(PortfolioProjectPage.objects.exists())


class WagtailSetupTests(WagtailPageTestCase):
    """Fifth audit, against Wagtail's own guidance."""

    setUp = TerminalFieldsTests.setUp
    project = TerminalFieldsTests.project

    def test_posts_only_go_under_the_blog_and_hold_no_pages(self):
        self.assertAllowedParentPageTypes(BlogPage, {BlogIndexPage})
        self.assertAllowedSubpageTypes(BlogPage, {})
        self.assertAllowedSubpageTypes(PortfolioProjectPage, {})

    def test_every_page_type_says_what_it_is(self):
        for model in (HomePage, BlogIndexPage, BlogPage, PortfolioIndexPage, PortfolioProjectPage):
            self.assertTrue(model.get_page_description(), model.__name__)

    def test_a_decorative_image_gets_empty_alt(self):
        from wagtail.images import get_image_model
        from wagtail.images.tests.utils import get_test_image_file

        from cms.models import PrettyImageBlock

        img = get_image_model().objects.create(title="t", description="A cell", file=get_test_image_file())
        block = PrettyImageBlock()
        plain = block.get_api_representation(block.to_python({"image": img.pk}))
        self.assertEqual(plain["image"]["alt"], "A cell")
        deco = block.get_api_representation(block.to_python({"image": img.pk, "decorative": True}))
        self.assertEqual(deco["image"]["alt"], "")

    def test_the_scheduler_publishes_a_page_whose_time_has_come(self):
        from django.core.management import call_command
        from django.utils import timezone

        page = self.project(live=False)
        page.go_live_at = timezone.now() + datetime.timedelta(seconds=1)
        page.save_revision().publish()  # a future go-live only schedules it
        page.refresh_from_db()
        self.assertFalse(page.live)

        import time
        time.sleep(1.2)  # let the go-live time pass
        call_command("run_scheduler", once=True)
        page.refresh_from_db()
        self.assertTrue(page.live)


@override_settings(FRONTEND_BASE_URL="https://site.example")
class FrontendURLTests(WagtailPageTestCase):
    """Wagtail's page URLs are the public site's: "View live", internal links
    in rich text and the headless redirect all land on a real page."""

    setUp = TerminalFieldsTests.setUp
    project = TerminalFieldsTests.project

    def test_page_urls_are_the_frontend_routes(self):
        proj = self.project()
        post = self.blog_index.add_child(instance=BlogPage(title="Hi", slug="hi"))
        self.assertEqual(proj.url, "https://site.example/portfolio/comeni")
        self.assertEqual(post.full_url, "https://site.example/blog/hi")
        self.assertEqual(self.blog_index.url, "https://site.example/blog")
        self.assertEqual(self.portfolio.url, "https://site.example/portfolio")

    def test_an_internal_link_in_rich_text_points_at_the_site(self):
        from wagtail.rich_text import expand_db_html

        proj = self.project()
        html = expand_db_html(f'<a linktype="page" id="{proj.pk}">COMENI</a>')
        self.assertEqual(html, '<a href="https://site.example/portfolio/comeni">COMENI</a>')

    def test_the_api_body_carries_working_internal_links(self):
        proj = self.project()
        post = self.blog_index.add_child(instance=BlogPage(
            title="Hi", slug="hi",
            body=[("paragraph", {"text": f'<p>See <a linktype="page" id="{proj.pk}">it</a></p>'})],
        ))
        body = str(self.client.get(f"/api/v2/pages/{post.pk}/").json()["body"])
        self.assertIn('href="https://site.example/portfolio/comeni"', body)
        self.assertNotIn("linktype", body)

    def test_view_live_redirect_goes_to_the_frontend_route(self):
        proj = self.project()
        res = self.client.get(proj.url_path.replace(self.portfolio.get_parent().url_path, "/", 1))
        self.assertEqual(res.status_code, 302)
        # The redirect's host is wagtail-headless-preview's SERVE_BASE_URL (read
        # at start-up); the path is the frontend route.
        self.assertTrue(res["Location"].endswith("/portfolio/comeni"), res["Location"])


OLD_BODY = [
    {"type": "paragraph", "value": {"text": "<p>Hi</p>", "alignment": "justify"}},
    {"type": "heading", "value": {"text": "Part", "level": "h4"}},
    {"type": "spacer", "value": "md"},
    {"type": "quote", "value": "Said once."},
    {"type": "image", "value": {"image": None, "caption": "a", "alignment": "wide",
                                "width_pct": 100, "radius": "lg", "style": "frame", "shadow": "sm"}},
    {"type": "image", "value": {"image": None, "alignment": "center", "width_pct": 62}},
    {"type": "code", "value": {"code": "x", "style": "card", "language": "text"}},
    {"type": "section", "value": {"background": "soft", "title": "S", "inner": [
        {"type": "spacer", "value": "sm"},
        {"type": "paragraph", "value": {"text": "<p>In</p>", "alignment": "left"}},
    ]}},
]


class BlockUpgradeTests(TestCase):
    """Fifth audit: old body blocks become the current ones, losing no words."""

    def test_old_blocks_become_current_ones(self):
        from cms.block_upgrade import upgrade_stream

        new = upgrade_stream(OLD_BODY)
        self.assertEqual([b["type"] for b in new],
                         ["paragraph", "heading", "quote", "image", "image", "code", "section"])
        self.assertEqual(new[0]["value"], {"text": "<p>Hi</p>"})
        self.assertEqual(new[1]["value"], {"text": "Part"})
        self.assertEqual(new[2]["value"], {"text": "Said once.", "attribution": ""})
        self.assertEqual(new[3]["value"], {"image": None, "caption": "a", "size": "column"})
        self.assertEqual(new[4]["value"]["size"], "small")
        self.assertEqual(new[5]["value"]["style"], "default")
        self.assertEqual(new[6]["value"], {"title": "S", "inner": [
            {"type": "paragraph", "value": {"text": "<p>In</p>"}}]})
        self.assertEqual(upgrade_stream(new), new)  # current data is left alone

    def test_old_embed_settings_are_dropped(self):
        from cms.block_upgrade import upgrade_stream

        old = [{"type": "embed", "value": {"url": "https://youtu.be/x", "caption": "c",
                                           "width": "wide", "align": "center", "style": "card"}}]
        self.assertEqual(upgrade_stream(old)[0]["value"], {"url": "https://youtu.be/x", "caption": "c"})

    def test_tech_names_differing_only_in_case_are_one_chip(self):
        from cms.models import split_tech

        self.assertEqual(split_tech("D3 · d3, React,react"), ["D3", "React"])

    def test_a_bundle_written_for_the_old_blocks_still_imports(self):
        TerminalFieldsTests.setUp(self)
        page, _ = upsert_page({
            "type": "portfolio", "title": "Old", "slug": "old-bundle", "body": OLD_BODY,
            "category": "Genomes", "tech_stack": "Python · Kubernetes",
        }, True, lambda m: None)
        page = PortfolioProjectPage.objects.get(pk=page.pk)
        self.assertEqual([b.block_type for b in page.body][:3], ["paragraph", "heading", "quote"])
        self.assertEqual(page.category.name, "Genomes")
        self.assertEqual(page.tech_list, ["Python", "Kubernetes"])


class LinkBlockTests(WagtailPageTestCase):
    """Buttons and images can link one of your pages, not only a typed URL."""

    setUp = TerminalFieldsTests.setUp
    project = TerminalFieldsTests.project

    def test_a_button_to_a_page_gets_its_site_address(self):
        from cms.models import ButtonBlock

        proj = self.project()
        block = ButtonBlock()
        rep = block.get_api_representation(block.to_python({"text": "See", "page": proj.pk}))
        self.assertTrue(rep["url"].endswith("/portfolio/comeni"), rep["url"])
        self.assertNotIn("page", rep)

    def test_a_button_needs_exactly_one_target(self):
        from wagtail.blocks import StructBlockValidationError

        from cms.models import ButtonBlock

        block = ButtonBlock()
        with self.assertRaises(StructBlockValidationError):
            block.clean(block.to_python({"text": "See"}))
        with self.assertRaises(StructBlockValidationError):
            block.clean(block.to_python({"text": "See", "page": self.portfolio.pk, "url": "https://x.org"}))

    def test_an_exported_page_link_round_trips_by_slug(self):
        proj = self.project()
        post = self.blog_index.add_child(instance=BlogPage(title="P", slug="p-link", body=[
            ("button", {"text": "Go", "page": proj, "url": "", "variant": "primary"})]))
        data = page_to_dict(post, "blog")
        self.assertEqual(data["body"][0]["value"]["page"],
                         {"slug": "comeni", "type": "cms.portfolioprojectpage"})

    def test_a_page_link_finds_the_right_page_when_two_share_a_slug(self):
        from cms.content_sync import RefResolver

        twin = self.blog_index.add_child(instance=BlogPage(title="Twin", slug="comeni",
                                                           date=datetime.date(2024, 1, 1)))
        proj = self.project()  # made after the post, so a slug alone finds the post
        resolve = RefResolver("import", warn=lambda m: None).page
        self.assertEqual(resolve({"slug": "comeni", "type": "cms.portfolioprojectpage"}), proj.pk)
        self.assertEqual(resolve({"slug": "comeni", "type": "cms.blogpage"}), twin.pk)
        self.assertEqual(resolve({"slug": "comeni"}), twin.pk)  # older bundles: first by slug


class CategoryAndTechTests(WagtailPageTestCase):
    """/work categories are a fixed list; tech chips come from /uses."""

    setUp = TerminalFieldsTests.setUp
    project = TerminalFieldsTests.project
    api = TerminalFieldsTests.api

    def test_the_api_sends_the_category_name(self):
        from cms.models import ProjectCategory

        proj = self.project(category=ProjectCategory.named("Genomes"))
        self.assertEqual(self.api(proj)["category"], "Genomes")
        self.assertEqual(ProjectCategory.named("genomes"), proj.category)  # case ignored
        self.assertEqual(self.api(self.project(slug="none", title="N"))["category"], "")

    def test_tech_chips_are_the_uses_items_then_other_tech(self):
        from main.models import UsesCategory, UsesItem

        proj = self.project(other_tech="Celery · python")
        cat = UsesCategory.objects.create(heading="Lang")
        item = UsesItem.objects.create(category=cat, name="Python", sort_order=0)
        UsesItem.projects.through.objects.create(usesitem=item, portfolioprojectpage=proj)
        self.assertEqual(proj.tech_list, ["Python", "Celery"])  # no duplicate python

    def test_reimporting_fewer_tech_names_drops_their_chips(self):
        from main.models import UsesCategory, UsesItem

        cat = UsesCategory.objects.create(heading="Tools")
        UsesItem.objects.create(category=cat, name="Python", sort_order=0)
        UsesItem.objects.create(category=cat, name="Docker", sort_order=1)
        proj = self.project(slug="re-imp", title="R")
        for stack, chips in [("Python, Docker, Rust", ["Python", "Docker", "Rust"]),
                             ("Python", ["Python"])]:
            upsert_page({"type": "portfolio", "title": "R", "slug": "re-imp", "tech_stack": stack},
                        publish=True, warn=lambda m: None)
            proj.refresh_from_db()
            self.assertEqual(proj.tech_list, chips)


class ProjectMigrationTests(TransactionTestCase):
    """0024-0026 move existing projects and their revisions to the new shape."""

    def _migrate(self, targets):
        executor = MigrationExecutor(connection)
        executor.migrate(targets)
        return executor.loader.project_state(targets).apps

    def tearDown(self):
        executor = MigrationExecutor(connection)
        self._migrate([n for n in executor.loader.graph.leaf_nodes() if n[0] in ("main", "cms")])

    def test_blocks_category_and_tech_carry_over(self):
        import json

        from django.conf import settings
        from wagtail.coreutils import get_supported_content_language_variant
        from wagtail.models import Locale

        Locale.objects.get_or_create(
            language_code=get_supported_content_language_variant(settings.LANGUAGE_CODE))
        root = Page.get_first_root_node() or Page.add_root(instance=Page(title="Root", slug="root-p"))
        home = root.add_child(instance=HomePage(title="Home", slug="home-p"))
        index = home.add_child(instance=PortfolioIndexPage(title="Work", slug="work-p"))
        proj = index.add_child(instance=PortfolioProjectPage(title="P", slug="p-p"))
        proj.save_revision()
        others = [index.add_child(instance=PortfolioProjectPage(title=f"T{i}", slug=f"t-{i}"))
                  for i in range(3)]

        old = self._migrate([("cms", "0023_frontend_urls"), ("main", "0051_drag_order")])
        OldProject = old.get_model("cms", "PortfolioProjectPage")
        OldItem = old.get_model("main", "UsesItem")
        OldCat = old.get_model("main", "UsesCategory")
        Revision = old.get_model("wagtailcore", "Revision")
        OldProject.objects.filter(pk=proj.pk).update(
            body=json.dumps(OLD_BODY), category="Genomes", tech_stack="Python · Rust")
        cat = OldCat.objects.create(heading="Lang", order=0)
        OldItem.objects.create(category=cat, name="python", sort_order=0)
        OldItem.objects.create(category=cat, name="Docker", sort_order=1)
        # "tools" comes first, but "Tools" is on more pages, so it is the name.
        for page, spelling in zip(others, ["tools", "Tools", "Tools"]):
            OldProject.objects.filter(pk=page.pk).update(category=spelling)
        rev = Revision.objects.filter(object_id=str(proj.pk)).latest("pk")
        rev.content = {**rev.content, "body": json.dumps(OLD_BODY), "category": "genomes",
                       "tech_stack": "Rust · docker"}
        rev.save()

        new = self._migrate([("cms", "0026_drop_category_text"), ("main", "0051_drag_order")])
        Project = new.get_model("cms", "PortfolioProjectPage")
        Category = new.get_model("cms", "ProjectCategory")
        Item = new.get_model("main", "UsesItem")
        p = Project.objects.get(pk=proj.pk)
        self.assertEqual([b["type"] for b in p.body.raw_data][:3], ["paragraph", "heading", "quote"])
        self.assertEqual(Category.objects.get(pk=p.category_id).name, "Genomes")
        self.assertEqual(p.other_tech, "Rust")
        self.assertEqual([x.pk for x in Item.objects.get(name="python").projects.all()], [proj.pk])
        content = new.get_model("wagtailcore", "Revision").objects.get(pk=rev.pk).content
        self.assertNotIn("spacer", content["body"])
        self.assertEqual(content["category"], p.category_id)  # "genomes" joins "Genomes"
        self.assertEqual(content["other_tech"], "Rust")
        self.assertNotIn("tech_stack", content)
        # Docker is only in the draft: linked, so publishing it keeps the chip.
        self.assertEqual([x.pk for x in Item.objects.get(name="Docker").projects.all()], [proj.pk])
        self.assertEqual(list(Category.objects.filter(name__iexact="tools").values_list("name", flat=True)),
                         ["Tools"])
