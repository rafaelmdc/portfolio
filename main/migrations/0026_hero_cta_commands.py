from django.db import migrations

OLD = {
    "hero_cta_primary": ("View selected work", "cd ~/work"),
    "hero_cta_secondary": ("Timeline & CV", "cat cv.pdf"),
}


def replace_old_defaults(apps, schema_editor):
    """Rows that still hold the old default button text get the board's commands;
    anything the owner wrote themselves is kept."""
    SiteContent = apps.get_model("main", "SiteContent")
    for field, (old, new) in OLD.items():
        SiteContent.objects.filter(**{field: old}).update(**{field: new})


class Migration(migrations.Migration):
    dependencies = [("main", "0025_sitetext_hero_cta_defaults")]
    operations = [migrations.RunPython(replace_old_defaults, migrations.RunPython.noop)]
