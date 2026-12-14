# main/wagtail_hooks.py
"""
Registers the CV / résumé models as Wagtail snippets so all content is editable
from the single Wagtail admin (/cms). Schema-neutral: these are the existing
Django models, just surfaced in Wagtail with list views mirroring the old
django-admin config.
"""
# Skills, skill groups, languages and /uses categories are ordered by dragging
# rows in their listing (the models' sort_order_field), not by typing a number.
from wagtail.admin.ui.tables import BooleanColumn
from wagtail.permission_policies import ModelPermissionPolicy
from wagtail.permissions import register_permission_policy
from wagtail.snippets.models import register_snippet
from wagtail.snippets.views.snippets import SnippetViewSet, SnippetViewSetGroup

from .models import (
    Education, Experience, Publication,
    Grant, Award, Language, Skill, SkillGroup, UsesCategory,
)
from .site_text import SiteText


class ExperienceViewSet(SnippetViewSet):
    model = Experience
    icon = "user"
    menu_label = "Experience"
    list_display = ("role", "company", "start_year", "end_year", "order")
    search_fields = ("role", "company", "blurb")
    ordering = ("-start_year", "-start_month", "order")


class EducationViewSet(SnippetViewSet):
    model = Education
    icon = "date"
    menu_label = "Education"
    list_display = ("title", "institution", "start_year", "end_year", "order")
    search_fields = ("title", "institution", "blurb")
    ordering = ("-start_year", "-start_month", "order")


class PublicationViewSet(SnippetViewSet):
    model = Publication
    icon = "doc-full"
    menu_label = "Publications"
    list_display = ("year", "title", "pub_type", "venue", "citation_count", BooleanColumn("featured"), "order")
    list_filter = ("pub_type", "featured")
    search_fields = ("title", "authors", "venue", "doi")
    ordering = ("-year", "order")


class SkillViewSet(SnippetViewSet):
    model = Skill
    icon = "tag"
    menu_label = "Skills"
    list_display = ("name", "group", BooleanColumn("active"))
    ordering = "order"
    list_filter = ("active", "group")
    search_fields = ("name", "description")


class SkillGroupViewSet(SnippetViewSet):
    model = SkillGroup
    icon = "folder-open-inverse"
    menu_label = "Skill groups"
    list_display = ("name", "color")
    ordering = "order"


class GrantViewSet(SnippetViewSet):
    model = Grant
    icon = "pick"
    menu_label = "Grants"
    list_display = ("title", "funder", "role", "amount", "start_year", "end_year", "order")
    search_fields = ("title", "funder", "description")
    ordering = ("-start_year", "order")


class AwardViewSet(SnippetViewSet):
    model = Award
    icon = "success"
    menu_label = "Awards"
    list_display = ("title", "issuer", "year", "order")
    search_fields = ("title", "issuer", "description")
    ordering = ("-year", "order")


class LanguageViewSet(SnippetViewSet):
    model = Language
    icon = "globe"
    menu_label = "Languages"
    list_display = ("name", "level")
    ordering = "order"


class CVViewSetGroup(SnippetViewSetGroup):
    menu_label = "CV"
    menu_icon = "clipboard-list"
    menu_order = 200
    items = (
        ExperienceViewSet,
        EducationViewSet,
        PublicationViewSet,
        SkillViewSet,
        SkillGroupViewSet,
        GrantViewSet,
        AwardViewSet,
        LanguageViewSet,
    )


register_snippet(CVViewSetGroup)


class UsesCategoryViewSet(SnippetViewSet):
    """/uses: one entry per category, its items edited inline. Categories and
    items are both ordered by dragging."""

    model = UsesCategory
    icon = "cogs"
    menu_label = "Uses"
    menu_order = 210
    add_to_admin_menu = True
    list_display = ("heading", "item_count")
    ordering = "order"


register_snippet(UsesCategoryViewSet)


class SingleRecordPolicy(ModelPermissionPolicy):
    """One record that is edited, never added, copied or deleted: deleting
    Site text would reset every word of the site to its default."""

    def user_has_permission(self, user, action):
        if action in ("add", "delete"):
            return False
        return super().user_has_permission(user, action)

    def user_has_permission_for_instance(self, user, action, instance):
        if action == "delete":
            return False
        return super().user_has_permission_for_instance(user, action, instance)


register_permission_policy(SiteText, SingleRecordPolicy(SiteText))


class SiteTextViewSet(SnippetViewSet):
    """Site text, with History: the menu item opens the one record."""

    model = SiteText
    icon = "pilcrow"
    add_to_admin_menu = False  # the "Site text" menu item (cms) opens it
    copy_view_enabled = False


register_snippet(SiteTextViewSet)
