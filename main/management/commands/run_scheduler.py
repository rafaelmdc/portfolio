"""Publish and unpublish scheduled pages while the server runs.

Wagtail lets an editor set a go-live or expiry time on a page, but nothing
happens at that time unless `publish_scheduled` runs. The container starts this
loop beside gunicorn so scheduling works with no extra cron job. Each publish
fires the usual signals, so the frontend refreshes as after a manual publish.
Set RUN_SCHEDULER=0 to turn it off (for example when a CronJob runs
`python manage.py publish_scheduled` instead).
"""
import time

from django.core.management import call_command
from django.core.management.base import BaseCommand
from django.db import close_old_connections


class Command(BaseCommand):
    help = "Run publish_scheduled every --interval seconds (default 300)."

    def add_arguments(self, parser):
        parser.add_argument("--interval", type=int, default=300)
        parser.add_argument("--once", action="store_true", help="Run one pass and exit.")

    def handle(self, *args, interval, once, **options):
        while True:
            try:
                call_command("publish_scheduled", verbosity=0)
            except Exception as exc:  # keep the loop alive; the next pass retries
                self.stderr.write(f"publish_scheduled failed: {exc}")
            if once:
                return
            time.sleep(interval)
            close_old_connections()  # drop a connection the database closed meanwhile
