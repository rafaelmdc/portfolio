# Project categories become a fixed list, and a project's tech chips come from
# the /uses items that list it (fifth audit).
#
# - Each distinct old category text becomes a ProjectCategory (case ignored).
# - Each name in the old tech stack ("Python, Docker" or "Python · Docker")
#   that matches a /uses item links that item to the project; the rest stay
#   as Other tech.
# Saved revisions get the same change, so drafts and History still open.
# The old category column is dropped in 0026 (Postgres refuses to ALTER a
# table with pending FK trigger events in the same transaction).
import re
from collections import Counter

import django.db.models.deletion
from django.db import migrations, models

SEPARATOR = re.compile(r"\s*[,·]\s*")


def _split(text):
    out, seen = [], set()
    for t in SEPARATOR.split(text or ""):
        if t and t.casefold() not in seen:  # "D3 · d3" is one chip
            seen.add(t.casefold())
            out.append(t)
    return out


def forwards(apps, schema_editor):
    Category = apps.get_model("cms", "ProjectCategory")
    Project = apps.get_model("cms", "PortfolioProjectPage")
    UsesItem = apps.get_model("main", "UsesItem")
    ContentType = apps.get_model("contenttypes", "ContentType")
    Revision = apps.get_model("wagtailcore", "Revision")
    through = UsesItem.projects.through

    categories = {}

    def category(name):
        name = (name or "").strip()
        if not name:
            return None
        key = name.casefold()
        if key not in categories:
            categories[key] = Category.objects.create(name=name, order=len(categories))
        return categories[key].pk

    items = {}
    for item in UsesItem.objects.order_by("id"):
        items.setdefault(item.name.casefold(), item.pk)

    def other_tech(project_pk, text):
        left = []
        for name in _split(text):
            item = items.get(name.casefold())
            if item is None:
                left.append(name)
            elif project_pk:
                through.objects.get_or_create(usesitem_id=item, portfolioprojectpage_id=project_pk)
        return ", ".join(left)[:300]

    # One category per name, case ignored; of its spellings the most used
    # wins ("Tools" on two pages beats "tools" on one), so the merge is
    # the same on every run.
    counts = Counter((p.category_text or "").strip() for p in Project.objects.all())
    counts.pop("", None)
    for name in sorted(counts, key=lambda n: (n.casefold(), -counts[n], n)):
        category(name)

    for p in Project.objects.all():
        Project.objects.filter(pk=p.pk).update(
            category=category(p.category_text), other_tech=other_tech(p.pk, p.other_tech))

    ct = ContentType.objects.filter(app_label="cms", model="portfolioprojectpage").first()
    if ct is None:
        return
    for rev in Revision.objects.filter(content_type=ct).iterator():
        content = dict(rev.content or {})
        changed = False
        if isinstance(content.get("category"), str) or "category_text" in content:
            content["category"] = category(content.pop("category_text", None) or content.get("category"))
            changed = True
        if "tech_stack" in content:
            # A /uses name only a draft has is linked too (as an import does),
            # or publishing that draft would lose the chip.
            pk = int(rev.object_id) if str(rev.object_id).isdigit() else None
            if pk and not Project.objects.filter(pk=pk).exists():
                pk = None
            content["other_tech"] = other_tech(pk, content.pop("tech_stack"))
            changed = True
        if changed:
            Revision.objects.filter(pk=rev.pk).update(content=content)


class Migration(migrations.Migration):

    dependencies = [
        ("cms", "0024_tidy_blocks"),
        ("main", "0051_drag_order"),
    ]

    operations = [
        migrations.CreateModel(
            name="ProjectCategory",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("order", models.PositiveIntegerField(db_index=True, default=None, editable=False)),
                ("name", models.CharField(max_length=40, unique=True)),
            ],
            options={
                "verbose_name": "Project category",
                "verbose_name_plural": "Project categories",
                "ordering": ["order", "id"],
            },
        ),
        migrations.RenameField(model_name="portfolioprojectpage", old_name="category", new_name="category_text"),
        migrations.AddField(
            model_name="portfolioprojectpage",
            name="category",
            field=models.ForeignKey(
                blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL,
                related_name="+", to="cms.projectcategory",
                help_text="The filter chip on /work. Add or reorder categories under Settings → Project categories.",
            ),
        ),
        migrations.RenameField(model_name="portfolioprojectpage", old_name="tech_stack", new_name="other_tech"),
        migrations.AlterField(
            model_name="portfolioprojectpage",
            name="other_tech",
            field=models.CharField(
                blank=True, max_length=300, verbose_name="Other tech",
                help_text="The project's tech chips are the /uses items that list this project "
                          "(edit under Uses). Add here, comma-separated, anything not on /uses.",
            ),
        ),
        migrations.RunPython(forwards, migrations.RunPython.noop),
    ]
