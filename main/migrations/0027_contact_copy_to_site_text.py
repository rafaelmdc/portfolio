from django.db import migrations

# SiteContent field -> (its old model default, the SiteText field that replaces it)
MOVES = {
    "contact_headline": ("Let's turn biology into something runnable.", "home_contact_title"),
    "contact_note": ("always happy to talk research, code, or collaboration", "home_contact_note"),
}


def copy_custom_contact_copy(apps, schema_editor):
    """A value the owner wrote moves to Site text; an untouched (or empty) one
    leaves Site text on the board's default."""
    SiteContent = apps.get_model("main", "SiteContent")
    SiteText = apps.get_model("main", "SiteText")
    sc = SiteContent.objects.first()
    if sc is None:
        return
    st = None
    for old_field, (old_default, new_field) in MOVES.items():
        value = (getattr(sc, old_field) or "").strip()
        if not value or value == old_default:
            continue
        st = st or SiteText.objects.first() or SiteText.objects.create()
        setattr(st, new_field, value)
    if st is not None:
        st.save()


class Migration(migrations.Migration):
    dependencies = [("main", "0026_hero_cta_commands")]
    operations = [migrations.RunPython(copy_custom_contact_copy, migrations.RunPython.noop)]
