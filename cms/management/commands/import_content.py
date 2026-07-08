"""
Import portfolio projects / blog posts from JSON files (see export_content).

    python manage.py import_content                       # all of content/
    python manage.py import_content content/portfolio/foo.json
    python manage.py import_content --publish             # publish immediately

Upserts by slug. New pages are created as unpublished drafts under the
matching index page; existing pages get a new draft revision on top — the
live site is untouched until you publish in the Wagtail admin (or pass
--publish). Never deletes pages.

Note: these plain JSON files do NOT carry image/document bytes — chooser
references resolve against assets already in the DB. To move assets too, use
the zip workflow (export_bundle / import_bundle, or the admin "Content bundle"
page).
"""
import json
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError

from cms.content_sync import upsert_page, validate_page_data


class Command(BaseCommand):
    help = "Import/update portfolio and blog pages from content/ JSON files."

    def add_arguments(self, parser):
        parser.add_argument(
            "paths", nargs="*",
            help="JSON files to import (default: all of content/).",
        )
        parser.add_argument(
            "--dir", default="content",
            help="Content directory scanned when no paths are given.",
        )
        parser.add_argument(
            "--publish", action="store_true",
            help="Publish imported revisions instead of leaving them as drafts.",
        )

    def handle(self, *args, **options):
        if options["paths"]:
            files = [Path(p) for p in options["paths"]]
        else:
            base = Path(options["dir"])
            files = sorted(base.glob("*/*.json"))
        if not files:
            raise CommandError("No content files found.")

        created = updated = 0
        for path in files:
            if not path.exists():
                raise CommandError(f"{path}: file not found")
            try:
                data = json.loads(path.read_text(encoding="utf-8"))
            except json.JSONDecodeError as e:
                raise CommandError(f"{path}: invalid JSON — {e}")

            data.setdefault("type", path.parent.name)
            try:
                validate_page_data(data)
            except ValueError as e:
                raise CommandError(f"{path}: {e}")

            warn = lambda msg, p=path: self.stderr.write(self.style.WARNING(f"{p}: {msg}"))
            try:
                page, was_created = upsert_page(data, options["publish"], warn)
            except ValueError as e:
                raise CommandError(f"{path}: {e}")

            created += was_created
            updated += not was_created
            verb = "created" if was_created else "updated"
            state = "published" if options["publish"] else "draft"
            self.stdout.write(f"· {data['type']}/{page.slug} {verb} ({state})")

        self.stdout.write(self.style.SUCCESS(
            f"Done: {created} created, {updated} updated "
            f"({'published' if options['publish'] else 'as drafts — review & publish in Wagtail'})."
        ))
