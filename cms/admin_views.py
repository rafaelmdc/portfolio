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

from cms.content_bundle import build_bundle, list_pages, load_bundle


@require_admin_access
def index(request):
    pages = [
        {"type": t, "id": pk, "title": title, "slug": slug}
        for (t, pk, title, slug) in list_pages()
    ]
    return render(request, "cms/content_bundle.html", {"pages": pages})


@require_admin_access
def download(request):
    """Whole library by default; a single page with ?page=<id>."""
    page_id = request.GET.get("page")
    slug = request.GET.get("slug")  # only used to name the file
    if page_id:
        data = build_bundle(page_id=int(page_id))
        stem = slug or f"page-{page_id}"
        filename = f"content-{stem}.zip"
    else:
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


@require_admin_access
def site_text(request):
    """The Site text menu item: open the one Site text record (made if new)."""
    from main.models import SiteText

    return redirect(reverse("wagtailsnippets_main_sitetext:edit", args=[SiteText.load().pk]))


@require_admin_access
def find_text(request):
    """Type a word you see on the site; get the Site text / Profile field that
    holds it, with a link to its tab."""
    from django.utils.text import slugify

    from main.models import SiteContent, SiteText
    from main.site_text import find_text as search

    q = request.GET.get("q", "").strip()
    results = []
    if q:
        # The per-record URL: the bare one redirects and drops ?focus=.
        base = reverse("wagtailsnippets_main_sitetext:edit", args=[SiteText.load().pk])
        for tab, section, name, label, value in search(q):
            results.append({
                "where": f"Site text → {tab} → {section}", "label": label, "value": value,
                "url": f"{base}?focus={name}#tab-{slugify(tab)}",
            })
        sc = SiteContent.objects.first()
        if sc:
            base = reverse("wagtailsettings:edit", args=["main", "sitecontent", sc.pk])
            for f in SiteContent._meta.concrete_fields:
                if f.get_internal_type() not in ("CharField", "TextField", "EmailField", "URLField"):
                    continue
                if f.name in ("contact_headline", "contact_note"):  # deprecated, hidden
                    continue
                value = getattr(sc, f.name) or ""
                if q.casefold() in f"{f.verbose_name} {value}".casefold():
                    results.append({"where": "Profile", "label": f.verbose_name,
                                    "value": value, "url": f"{base}?focus={f.name}"})
    return render(request, "cms/find_text.html", {"q": q, "results": results})
