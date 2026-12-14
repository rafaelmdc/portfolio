"""Tell the Next.js frontend to drop its cached CMS data (#55).

The frontend caches every API response for API_REVALIDATE seconds (ISR,
300 by default), so without this an edit took up to five minutes to show.
After a transaction that publishes a page or saves site data, one POST goes
to FRONTEND_REVALIDATE_URL with the shared secret. It runs in a background
thread with a short timeout: a slow or absent frontend never slows the admin,
and the ISR window is still the fallback.
"""
import logging
import threading

import requests
from django.conf import settings
from django.db import connection, transaction

log = logging.getLogger(__name__)


def _post():
    url, secret = settings.FRONTEND_REVALIDATE_URL, settings.REVALIDATE_SECRET
    try:
        requests.post(url, headers={"x-revalidate-secret": secret}, timeout=5)
    except requests.RequestException as exc:  # the ISR window still applies
        log.warning("frontend revalidate failed: %s", exc)


def _send():
    threading.Thread(target=_post, daemon=True).start()


def schedule():
    """Ask for one refresh when the current transaction commits (once, however
    many objects it saved). Off unless both settings are set."""
    if not (settings.FRONTEND_REVALIDATE_URL and settings.REVALIDATE_SECRET):
        return
    # Already queued in this transaction? (A rollback drops the queue with it.)
    if any(cb[1] is _send for cb in connection.run_on_commit):
        return
    transaction.on_commit(_send)
