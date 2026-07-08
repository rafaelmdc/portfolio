"""
Import a content bundle zip (pages + images + documents). See export_bundle.

    python manage.py import_bundle content-bundle.zip
    python manage.py import_bundle content-bundle.zip --publish

Upserts pages by slug as new draft revisions (or published with --publish),
creating any bundled images/documents that aren't already present. Never
deletes. The live site is unchanged until you publish.
"""
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError

from cms.content_bundle import load_bundle


class Command(BaseCommand):
    help = "Import portfolio/blog pages (with assets) from a zip bundle."

    def add_arguments(self, parser):
        parser.add_argument("bundle", help="Path to the .zip bundle.")
        parser.add_argument("--publish", action="store_true")

    def handle(self, *args, **options):
        path = Path(options["bundle"])
        if not path.exists():
            raise CommandError(f"{path}: file not found")

        warn = lambda msg: self.stderr.write(self.style.WARNING(msg))
        try:
            result = load_bundle(path.read_bytes(), publish=options["publish"], warn=warn)
        except ValueError as e:
            raise CommandError(str(e))

        state = "published" if result["published"] else "drafts — review & publish in Wagtail"
        self.stdout.write(self.style.SUCCESS(
            f"Imported: {result['created']} created, {result['updated']} updated ({state})."
        ))
