"""
Custom headless endpoint for the single-page landing site.

GET /api/v2/site/ returns one bundle the Next.js landing page needs: editable
copy, profile images (rendition URLs), the CV snippets (skills, education,
experience, publications, grants, awards, languages), the site text and a
`has_research` flag that drives the adaptive research section.

Blog and portfolio content come from the Wagtail pages API (/api/v2/pages/).
"""
from django.conf import settings
from rest_framework.response import Response
from rest_framework.views import APIView

from wagtail.rich_text import expand_db_html

from .models import (
    SiteContent, SiteText, Skill, SkillGroup, UsesCategory, UsesItem, Education, Experience, Publication,
    Grant, Award, Language, PUB_TYPE_CHOICES, PUB_TYPE_ORDER,
)

from .site_text import DEFAULTS as TEXT_DEFAULTS

def _img(image, spec_full="width-1200", spec_thumb="fill-600x400"):
    if not image:
        return None
    full = image.get_rendition(spec_full)
    thumb = image.get_rendition(spec_thumb)
    return {
        "url": full.url, "width": full.width, "height": full.height,
        "thumb": thumb.url, "alt": image.default_alt_text,
    }


def _education(e):
    return {
        "title": e.title, "institution": e.institution, "location": e.location,
        "start_year": e.start_year, "end_year": e.end_year,
        "start_month": e.start_month, "end_month": e.end_month, "blurb": e.blurb,
        "short_label": e.short_label or e.title,
    }


def _experience(x):
    return {
        "role": x.role, "company": x.company, "location": x.location,
        "start_year": x.start_year, "end_year": x.end_year,
        "start_month": x.start_month, "end_month": x.end_month, "blurb": x.blurb,
        "bullets": [b.text for b in x.bullets.all()],
        "short_label": x.short_label or x.company,
    }


def _publication(p):
    return {
        "title": p.title, "authors": p.authors, "authors_display": p.authors_display,
        "venue": p.venue, "year": p.year, "pub_type": p.pub_type,
        "doi": p.doi, "url": p.url, "link": p.link,
        "citation_count": p.citation_count, "featured": p.featured,
    }


def _live_projects_count():
    """Number of published portfolio projects (for the 'projects shipped' stat)."""
    from cms.models import PortfolioProjectPage

    return PortfolioProjectPage.objects.live().public().count()


def _uses():
    """The /uses categories in order, each with its items in order. Each item
    lists its published, public projects as {title, slug}: a fixed number of
    queries, however many items name projects."""
    from django.db.models import Prefetch

    from cms.models import PortfolioProjectPage

    live = PortfolioProjectPage.objects.live().public().only("id", "title", "slug")
    cats = UsesCategory.objects.prefetch_related(
        Prefetch(
            "items",
            queryset=UsesItem.objects.order_by("sort_order", "id").prefetch_related(
                Prefetch("projects", queryset=live)
            ),
        )
    )
    return [
        {
            "heading": c.heading,
            "items": [
                {
                    "name": it.name,
                    "detail": it.detail,
                    "url": it.url,
                    "projects": [{"title": p.title, "slug": p.slug} for p in it.projects.all()],
                    "this_site": it.this_site,
                }
                for it in c.items.all()
            ],
        }
        for c in cats
    ]


def _num(d):
    return float(d) if d is not None else None


COPY_KEYS = (
    "about_title", "about_lead", "about_intro_headline", "about_intro_body", "about_quote",
    "hero_eyebrow", "hero_headline", "hero_highlight", "hero_cta_primary", "hero_cta_secondary",
)


def _site_text(st, sc):
    """Every SiteText scalar (defaults applied), as the bundle's `text`."""
    text = {name: getattr(st, name) or "" for name in TEXT_DEFAULTS}
    text["location_label"] = text["location_label"] or ((sc.location if sc else "Porto, PT") or "")
    text["location_lat"] = _num(st.location_lat)
    text["location_lon"] = _num(st.location_lon)
    return text


def _history(st):
    return [
        {
            "years": str(b.value["years"]),
            "title": str(b.value["title"]),
            "body_html": expand_db_html(b.value["body"].source),
        }
        for b in st.history
        if b.block_type == "move"
    ]


class SiteBundleView(APIView):
    def get(self, request):
        sc = SiteContent.objects.first()
        # No row yet: an unsaved instance carries the model defaults.
        st = SiteText.objects.first() or SiteText()

        # The hero/About words live in Site text; `copy` keeps the shape the
        # frontend reads. The headline falls back to its default so a fresh
        # site shows it; the CTA commands do not: a blank one hides its button.
        copy = {k: getattr(st, k) or "" for k in COPY_KEYS}
        for key in ("hero_headline", "hero_highlight"):
            copy[key] = copy[key] or TEXT_DEFAULTS[key]

        pubs = list(Publication.objects.all())
        label_map = dict(PUB_TYPE_CHOICES)
        groups = [
            {"label": label_map[key], "items": [_publication(p) for p in pubs if p.pub_type == key]}
            for key in PUB_TYPE_ORDER
            if any(p.pub_type == key for p in pubs)
        ]

        return Response({
            "copy": copy,
            "text": _site_text(st, sc),
            "history": _history(st),
            "history_title": st.history_title,
            "history_highlight": st.history_highlight,
            "images": {
                "about_profile": _img(sc.about_profile) if sc else None,
                "home_profile": _img(sc.home_profile) if sc else None,
            },
            "skill_groups": [
                {"key": g.slug, "name": g.name, "color": g.color}
                for g in SkillGroup.objects.all()
            ],
            "skills": [
                {"name": s.name, "description": s.description, "icon": s.icon,
                 "group": s.group.slug}
                for s in Skill.objects.filter(active=True)
                .select_related("group").order_by("order", "id")
            ],
            "education": [_education(e) for e in Education.objects.all()],
            "experience": [
                _experience(x) for x in Experience.objects.prefetch_related("bullets").all()
            ],
            "publications": {"groups": groups, "flat": [_publication(p) for p in pubs]},
            "grants": [
                {"title": g.title, "funder": g.funder, "role": g.role, "amount": g.amount,
                 "start_year": g.start_year, "end_year": g.end_year,
                 "start_month": g.start_month, "end_month": g.end_month,
                 "description": g.description, "url": g.url}
                for g in Grant.objects.all()
            ],
            "awards": [
                {"title": a.title, "issuer": a.issuer, "year": a.year,
                 "description": a.description, "url": a.url}
                for a in Award.objects.all()
            ],
            "languages": [
                {"name": l.name, "level": l.level, "level_display": l.get_level_display()}
                for l in Language.objects.all()
            ],
            "orcid_id": getattr(settings, "ORCID_ID", ""),
            "has_research": bool(pubs),
            "contact": {
                "email": (sc.email if sc else "") or "",
                "linkedin_url": (sc.linkedin_url if sc else "") or "",
                "github_username": (sc.github_username if sc else "") or "",
                "full_name": (sc.full_name if sc else "") or "",
                "role_title": (sc.role_title if sc else "") or "",
                "show_email": bool(sc.contact_show_email) if sc else True,
                "show_github": bool(sc.contact_show_github) if sc else True,
                "show_linkedin": bool(sc.contact_show_linkedin) if sc else True,
            },
            "about_extra": {
                "building_since": (sc.building_since if sc else None) or None,
                "projects_count": _live_projects_count(),
                "primary_domain": (sc.primary_domain if sc else "") or "",
            },
            "uses": {
                "intro": st.uses_intro or "",
                "categories": _uses(),
                "updated": sc.uses_updated.isoformat() if sc and sc.uses_updated else None,
            },
            "location": (sc.location if sc else "Porto, PT") or "",
            "now": (
                {
                    "text": sc.now,
                    "updated": sc.now_updated.isoformat() if sc.now_updated else None,
                }
                if sc and sc.now.strip() else None
            ),
            "fortunes": [str(b.value) for b in sc.fortunes] if sc else [],
            "neofetch": [
                {"key": str(b.value["key"]), "value": str(b.value["value"])}
                for b in sc.neofetch
            ] if sc else [],
            "cv": {
                "enabled": bool(sc.cv_enabled) if sc else False,
                # Slashless so the frontend proxy doesn't hit an APPEND_SLASH
                # loop; regenerates-if-stale then redirects to the inline PDF.
                "url": "/resume/pdf" if (sc and sc.cv_enabled) else "",
            },
        })
