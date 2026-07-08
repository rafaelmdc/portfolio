"""
Export portfolio projects and blog posts to editable JSON files.

    python manage.py export_content                 # everything → content/
    python manage.py export_content --type portfolio
    python manage.py export_content --dir /tmp/out

Each page becomes content/<type>/<slug>.json holding the *latest revision*
(i.e. what you see in the Wagtail editor, drafts included). Edit the files —
or have a tool generate new ones — then load them back with import_content.
"""
import json
from pathlib import Path

from django.core.management.base import BaseCommand

from cms.content_sync import page_to_dict
from cms.models import BlogPage, PortfolioProjectPage

PAGE_MODELS = {"portfolio": PortfolioProjectPage, "blog": BlogPage}


class Command(BaseCommand):
    help = "Export portfolio/blog pages to JSON files under content/."

    def add_arguments(self, parser):
        parser.add_argument(
            "--type", choices=[*PAGE_MODELS, "all"], default="all",
            help="Which page type to export (default: all).",
        )
        parser.add_argument(
            "--dir", default="content",
            help="Destination directory (default: content/).",
        )

    def handle(self, *args, **options):
        base = Path(options["dir"])
        types = PAGE_MODELS if options["type"] == "all" else [options["type"]]

        count = 0
        for page_type in types:
            dest = base / page_type
            dest.mkdir(parents=True, exist_ok=True)
            for page in PAGE_MODELS[page_type].objects.all():
                latest = page.get_latest_revision_as_object() or page.specific
                data = page_to_dict(latest, page_type)
                path = dest / f"{page.slug}.json"
                path.write_text(
                    json.dumps(data, indent=2, ensure_ascii=False) + "\n",
                    encoding="utf-8",
                )
                self.stdout.write(f"· {path}")
                count += 1

        self.stdout.write(self.style.SUCCESS(f"Exported {count} page(s)."))
