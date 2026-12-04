import datetime

from django.test import TestCase

from wagtail.models import Page

from cms.models import HomePage, PortfolioIndexPage, PortfolioProjectPage
from main.models import Education, Experience, SiteContent, Skill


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
        Skill.objects.create(name="Python")
        Skill.objects.create(name="PCR", group="biology", order=1)
        data = bundle(self.client)
        self.assertEqual(
            [e["short_label"] for e in data["education"]], ["BSc Biology", "MSc Bioinf"]
        )
        self.assertEqual(
            [x["short_label"] for x in data["experience"]], ["i3S", "lab"]
        )
        self.assertEqual(
            [(s["name"], s["group"]) for s in data["skills"]],
            [("Python", "computational"), ("PCR", "biology")],
        )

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
        sc.uses = [
                ("category", {"heading": "Editor", "items": [
                    {"name": "Neovim", "detail": "", "url": "",
                     "projects": [live, draft], "this_site": True},
                    {"name": "Plain", "detail": "", "url": "",
                     "projects": [], "this_site": False},
                ]}),
                ("category", {"heading": "Empty", "items": []}),
        ]
        sc.save()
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
