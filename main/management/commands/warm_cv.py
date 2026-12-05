"""Build the CV PDF if it is missing or stale, so /resume/pdf is instant.

Run at container start (after migrate). Never fails the start: rendering
errors are reported and the command exits 0.
"""
from django.core.management.base import BaseCommand

from main.cv import _is_stale, regenerate_cv_document
from main.models import SiteContent


class Command(BaseCommand):
    help = "Render the CV PDF now if it is missing or stale."

    def add_arguments(self, parser):
        parser.add_argument("--force", action="store_true", help="Render even if the CV is fresh.")

    def handle(self, *args, **opts):
        sc = SiteContent.objects.first()
        if not sc or not sc.cv_enabled:
            self.stdout.write("CV disabled or no site content; nothing to warm.")
            return
        if not opts["force"] and not _is_stale(sc):
            self.stdout.write("CV is fresh.")
            return
        try:
            doc = regenerate_cv_document(sc)
        except Exception as exc:  # XeLaTeX missing, bad data, …
            self.stderr.write(f"CV warm-up failed: {exc}")
            return
        self.stdout.write(f"CV rendered: {doc.url if doc else 'no document'}")
