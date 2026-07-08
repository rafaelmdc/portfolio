"""
Registers the Content bundle admin page (Download / Upload) and its menu item.
"""
from django.urls import path, reverse

from wagtail import hooks
from wagtail.admin.menu import MenuItem

from cms import admin_views


@hooks.register("register_admin_urls")
def register_content_bundle_urls():
    return [
        path("content-bundle/", admin_views.index, name="content_bundle_index"),
        path("content-bundle/download/", admin_views.download, name="content_bundle_download"),
        path("content-bundle/upload/", admin_views.upload, name="content_bundle_upload"),
    ]


@hooks.register("register_admin_menu_item")
def register_content_bundle_menu_item():
    return MenuItem(
        "Content bundle",
        reverse("content_bundle_index"),
        icon_name="download",
        order=900,
    )
