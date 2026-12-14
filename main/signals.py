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


# ---- frontend refresh: anything the public site shows ----
from wagtail.images import get_image_model  # noqa: E402
from wagtail.signals import page_published, page_unpublished, post_page_move  # noqa: E402

from . import revalidate  # noqa: E402
from .models import SkillGroup, UsesCategory, UsesItem  # noqa: E402
from .site_text import SiteText  # noqa: E402

_SITE_MODELS = _CV_MODELS + (SiteText, SkillGroup, UsesCategory, UsesItem)


@receiver(post_save)
@receiver(post_delete)
def refresh_frontend_on_change(sender, raw=False, update_fields=None, **kwargs):
    if raw:
        return
    if sender is SiteContent and update_fields and set(update_fields) <= {"cv_document", "cv_generated_at"}:
        return  # the CV rebuild bookkeeping, nothing on the page changed
    if sender in _SITE_MODELS or sender is get_image_model() or sender._meta.label == "cms.ProjectCategory":
        revalidate.schedule()


@receiver(page_published)
@receiver(page_unpublished)
@receiver(post_page_move)
def refresh_frontend_on_page_change(sender, **kwargs):
    revalidate.schedule()
