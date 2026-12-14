"""
Admin layout: the Content bundle page, Profile / Site text / Find text as
top-level menu items, a dashboard of shortcuts, and no menus this site never
uses (Reports; Workflows are off in settings).
"""
from django.conf import settings
from django.urls import path, reverse
from django.utils.html import format_html, format_html_join
from django.utils.safestring import mark_safe

from wagtail import hooks
from wagtail.admin.menu import MenuItem
from wagtail.admin.ui.components import Component

from cms import admin_views


def _setting_url(model_name):
    return reverse("wagtailsettings:edit", args=["main", model_name])


@hooks.register("register_admin_urls")
def register_content_bundle_urls():
    return [
        path("content-bundle/", admin_views.index, name="content_bundle_index"),
        path("content-bundle/download/", admin_views.download, name="content_bundle_download"),
        path("content-bundle/upload/", admin_views.upload, name="content_bundle_upload"),
        path("find-text/", admin_views.find_text, name="find_text"),
    ]


@hooks.register("register_admin_menu_item")
def register_content_bundle_menu_item():
    return MenuItem(
        "Content bundle",
        reverse("content_bundle_index"),
        icon_name="download",
        order=900,
    )


@hooks.register("register_admin_menu_item")
def register_profile_menu_item():
    return MenuItem("Profile", _setting_url("sitecontent"), icon_name="user", order=150)


@hooks.register("register_admin_menu_item")
def register_site_text_menu_item():
    return MenuItem("Site text", _setting_url("sitetext"), icon_name="pilcrow", order=160)


@hooks.register("register_admin_menu_item")
def register_find_text_menu_item():
    return MenuItem("Find text", reverse("find_text"), icon_name="search", order=170)


@hooks.register("construct_settings_menu")
def hide_moved_settings(request, menu_items):
    """Profile and Site text are top-level items; keep them out of Settings."""
    moved = (_setting_url("sitecontent"), _setting_url("sitetext"))
    menu_items[:] = [i for i in menu_items if i.url not in moved]


@hooks.register("construct_main_menu")
def hide_unused_menus(request, menu_items):
    """Reports (locked pages, aging pages, …) mean nothing on a one-person site."""
    menu_items[:] = [i for i in menu_items if i.name != "reports"]


class ShortcutsPanel(Component):
    """The dashboard: the few places this site is edited from."""

    order = 50

    LINKS = [
        ("New blog post", "add_post"),
        ("New project", "add_project"),
        ("Profile (name, portrait, Now, CV)", "profile"),
        ("Site text (every word of the site)", "site_text"),
        ("Find where a word is edited", "find_text"),
        ("CV: experience", "wagtailsnippets_main_experience:list"),
        ("CV: skills", "wagtailsnippets_main_skill:list"),
        ("Uses", "wagtailsnippets_main_usescategory:list"),
        ("View the site ↗", "site"),
        ("View the CV PDF ↗", "cv"),
    ]

    def _url(self, key):
        from cms.models import BlogIndexPage, PortfolioIndexPage

        if key == "add_post":
            parent = BlogIndexPage.objects.first()
            return reverse("wagtailadmin_pages:add", args=["cms", "blogpage", parent.pk]) if parent else None
        if key == "add_project":
            parent = PortfolioIndexPage.objects.first()
            return (reverse("wagtailadmin_pages:add", args=["cms", "portfolioprojectpage", parent.pk])
                    if parent else None)
        if key == "profile":
            return _setting_url("sitecontent")
        if key == "site_text":
            return _setting_url("sitetext")
        if key == "find_text":
            return reverse("find_text")
        if key == "site":
            return settings.FRONTEND_BASE_URL + "/"
        if key == "cv":
            from main.models import SiteContent

            sc = SiteContent.objects.first()
            return settings.FRONTEND_BASE_URL + "/resume/pdf" if sc and sc.cv_enabled else None
        return reverse(key)

    def render_html(self, parent_context=None):
        links = [(label, url) for label, key in self.LINKS if (url := self._url(key))]
        items = format_html_join(
            "", '<li><a href="{}"{}>{}</a></li>',
            ((u, mark_safe(' target="_blank" rel="noopener"') if u.startswith("http") else "", l)
             for l, u in links),
        )
        return format_html(
            '<section class="panel" style="margin-bottom:2em">'
            '<h2 class="w-h2">Edit the site</h2>'
            '<ul style="columns:2; max-width:46em; line-height:2">{}</ul>'
            "<p class=\"help\">Saved changes appear on the site within a few seconds "
            "(pages once published).</p></section>",
            items,
        )


@hooks.register("construct_homepage_panels")
def add_shortcuts_panel(request, panels):
    panels.insert(0, ShortcutsPanel())


@hooks.register("insert_global_admin_js")
def focus_field_from_find_text():
    """Find text links carry ?focus=<field>: open that field's tab, scroll to
    it and focus it (the #tab-… hash alone only opens the tab)."""
    return mark_safe("""<script>
document.addEventListener("DOMContentLoaded", function () {
  var name = new URLSearchParams(location.search).get("focus");
  var el = name && document.getElementById("id_" + name);
  if (!el) return;
  var panel = el.closest("[role=tabpanel]");
  var tab = panel && document.querySelector('[role=tab][href="#' + panel.id + '"]');
  if (tab) tab.click();
  setTimeout(function () {
    el.scrollIntoView({ block: "center" });
    el.focus({ preventScroll: true });
  }, 150);
});
</script>""")
