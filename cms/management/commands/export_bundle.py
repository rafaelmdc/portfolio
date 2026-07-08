"""
Write a content bundle (pages + images + documents) to a zip file.

    python manage.py export_bundle                 # → content-bundle.zip
    python manage.py export_bundle -o /tmp/out.zip
    python manage.py export_bundle --type blog

The same zip the admin "Content bundle" page downloads — handy for scripting or
pulling content out of a running pod with `kubectl cp`.
"""
from pathlib import Path

from django.core.management.base import BaseCommand

from cms.content_bundle import build_bundle


class Command(BaseCommand):
    help = "Export portfolio/blog pages (with assets) to a zip bundle."

    def add_arguments(self, parser):
        parser.add_argument("--type", choices=["all", "portfolio", "blog"], default="all")
        parser.add_argument("-o", "--output", default="content-bundle.zip")

    def handle(self, *args, **options):
        data = build_bundle(options["type"])
        out = Path(options["output"])
        out.write_bytes(data)
        self.stdout.write(self.style.SUCCESS(f"Wrote {out} ({len(data)} bytes)."))
