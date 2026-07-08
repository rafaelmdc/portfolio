"""
Wagtail admin views for the content bundle: a page with Download / Upload
buttons that move a single zip (pages + image/document files) in and out of the
running server. Fully server-side — works in the browser against any
deployment, no shell access needed.
"""
from datetime import date

from django.http import HttpResponse
from django.shortcuts import redirect, render
from django.urls import reverse

from wagtail.admin import messages
from wagtail.admin.auth import require_admin_access

from cms.content_bundle import build_bundle, load_bundle


@require_admin_access
def index(request):
    return render(request, "cms/content_bundle.html", {})


@require_admin_access
def download(request):
    data = build_bundle("all")
    filename = f"portfolio-content-{date.today().isoformat()}.zip"
    response = HttpResponse(data, content_type="application/zip")
    response["Content-Disposition"] = f'attachment; filename="{filename}"'
    return response


@require_admin_access
def upload(request):
    if request.method != "POST":
        return redirect(reverse("content_bundle_index"))

    upload = request.FILES.get("bundle")
    if not upload:
        messages.error(request, "No file was uploaded.")
        return redirect(reverse("content_bundle_index"))

    publish = bool(request.POST.get("publish"))
    try:
        result = load_bundle(upload.read(), publish=publish)
    except ValueError as e:
        messages.error(request, f"Import failed: {e}")
        return redirect(reverse("content_bundle_index"))

    state = "published" if result["published"] else "saved as drafts"
    messages.success(
        request,
        f"Imported bundle: {result['created']} created, "
        f"{result['updated']} updated ({state})."
        + ("" if result["published"] else " Review and publish them in Pages."),
    )
    for w in result["warnings"]:
        messages.warning(request, w)
    return redirect(reverse("content_bundle_index"))
