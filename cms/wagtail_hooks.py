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

from wagtail.snippets.models import register_snippet
from wagtail.snippets.views.snippets import SnippetViewSet

from cms import admin_views
from cms.models import ProjectCategory


def _setting_url(model_name):
    return reverse("wagtailsettings:edit", args=["main", model_name])


@hooks.register("register_admin_urls")
def register_content_bundle_urls():
    return [
        path("content-bundle/", admin_views.index, name="content_bundle_index"),
        path("content-bundle/download/", admin_views.download, name="content_bundle_download"),
        path("content-bundle/upload/", admin_views.upload, name="content_bundle_upload"),
        path("find-text/", admin_views.find_text, name="find_text"),
        path("site-text/", admin_views.site_text, name="site_text"),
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
    return MenuItem("Site text", reverse("site_text"), icon_name="pilcrow", order=160)


@hooks.register("register_admin_menu_item")
def register_find_text_menu_item():
    return MenuItem("Find text", reverse("find_text"), icon_name="search", order=170)


@hooks.register("construct_settings_menu")
def hide_moved_settings(request, menu_items):
    """Profile is a top-level item; keep it out of Settings."""
    moved = (_setting_url("sitecontent"),)
    menu_items[:] = [i for i in menu_items if i.url not in moved]


@hooks.register("construct_main_menu")
def hide_unused_menus(request, menu_items):
    """Reports (locked pages, aging pages, …) mean nothing on a one-person site."""
    # (and "Snippets": every snippet has its own menu item; Site text is
    # opened from its own.)
    menu_items[:] = [i for i in menu_items if i.name not in ("reports", "snippets")]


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
            return reverse("site_text")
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


@hooks.register("insert_global_admin_js")
def title_inline_items_by_name():
    """Inline items (a /uses item, an experience bullet) are headed "Item 1",
    "Item 2"... Add the item's own name beside that, kept in step as you type."""
    return mark_safe("""<script>
(function () {
  var NAME = /-(name|text|heading|title)$/;
  function field(child) {
    var inputs = child.querySelectorAll("input[type=text], textarea");
    for (var i = 0; i < inputs.length; i++) if (NAME.test(inputs[i].name)) return inputs[i];
  }
  function update(child) {
    var input = field(child);
    var heading = child.querySelector("[data-panel-heading-text]");
    if (!input || !heading) return;
    var span = heading.querySelector(".inline-item-name");
    if (!span) {
      span = document.createElement("span");
      span.className = "inline-item-name";
      heading.appendChild(span);
    }
    var v = input.value.trim();
    var text = v ? " — " + (v.length > 60 ? v.slice(0, 60) + "…" : v) : "";
    if (span.textContent !== text) span.textContent = text;  // no-op writes would re-fire the observer
  }
  function all() { document.querySelectorAll("[data-inline-panel-child]").forEach(update); }
  document.addEventListener("DOMContentLoaded", function () {
    all();
    document.addEventListener("input", function (e) {
      var child = e.target.closest && e.target.closest("[data-inline-panel-child]");
      if (child) update(child);
    });
    // Title items added with "Add item": watch only the inline panels' lists.
    document.querySelectorAll('[id$="-FORMS"]').forEach(function (list) {
      new MutationObserver(all).observe(list, { childList: true });
    });
  });
})();
</script>""")


@hooks.register("insert_global_admin_css")
def compact_checkbox_lists():
    """Long checkbox lists (the projects on a /uses item) as a short,
    scrolling, multi-column box instead of one tall column."""
    return mark_safe("""<style>
.w-field--checkbox_select_multiple [data-field-input] > div {
  columns: 14rem auto; max-height: 12rem; overflow-y: auto;
  padding: .5rem .75rem; border: 1px solid var(--w-color-border-field-default, #ccc); border-radius: .3rem;
}
.w-field--checkbox_select_multiple [data-field-input] > div > div { break-inside: avoid; }
.inline-item-name { font-weight: 400; }
</style>""")


class ProjectCategoryViewSet(SnippetViewSet):
    """The /work filter chips: a fixed list, ordered by dragging."""

    model = ProjectCategory
    icon = "tag"
    menu_label = "Project categories"
    add_to_settings_menu = True
    list_display = ("name",)
    ordering = "order"


register_snippet(ProjectCategoryViewSet)
