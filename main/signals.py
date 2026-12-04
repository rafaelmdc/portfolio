# main/signals.py
# CV freshness: editing any data the CV PDF is built from schedules a background
# rebuild, so the next visitor to /resume/pdf gets the new PDF without waiting.
from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver

from .models import Award, Education, Experience, Grant, Language, Publication, SiteContent, Skill

_CV_MODELS = (Education, Experience, Skill, Publication, Grant, Award, Language, SiteContent)


@receiver(post_save)
@receiver(post_delete)
def rebuild_cv_on_change(sender, instance=None, update_fields=None, raw=False, **kwargs):
    if raw or sender not in _CV_MODELS:
        return
    # regenerate_cv_document itself saves SiteContent(cv_document, cv_generated_at).
    if sender is SiteContent and update_fields and set(update_fields) <= {"cv_document", "cv_generated_at"}:
        return
    from django.conf import settings
    if getattr(settings, "CV_REBUILD_ON_SAVE", True) is False:
        return
    from django.db import transaction
    from .cv import regenerate_cv_in_background

    transaction.on_commit(regenerate_cv_in_background)
