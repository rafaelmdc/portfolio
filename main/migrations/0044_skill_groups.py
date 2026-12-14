# Skill groups become editable records (#52). The two fixed choices turn into
# SkillGroup rows named after the old About-page labels, and every skill keeps
# its group. The NOT NULL switch and the cleanup run in 0045: Postgres refuses
# to ALTER a table with pending FK trigger events in the same transaction.
import django.db.models.deletion
from django.db import migrations, models

LEGACY = {
    "computational": ("Computational", "blue", 0, "about_group_computational"),
    "biology": ("Biology", "green", 1, "about_group_biology"),
}


def forwards(apps, schema_editor):
    SkillGroup = apps.get_model("main", "SkillGroup")
    Skill = apps.get_model("main", "Skill")
    SiteText = apps.get_model("main", "SiteText")
    text = SiteText.objects.first()

    groups = {}
    for key, (name, color, order, text_field) in LEGACY.items():
        label = (getattr(text, text_field, "") if text else "") or name
        groups[key] = SkillGroup.objects.create(slug=key, name=label, color=color, order=order)

    for skill in Skill.objects.all():
        key = skill.group_key if skill.group_key in groups else "computational"
        skill.group = groups[key]
        skill.save(update_fields=["group"])


def backwards(apps, schema_editor):
    Skill = apps.get_model("main", "Skill")
    for skill in Skill.objects.select_related("group"):
        skill.group_key = "biology" if skill.group and skill.group.slug == "biology" else "computational"
        skill.save(update_fields=["group_key"])


class Migration(migrations.Migration):

    dependencies = [
        ("main", "0043_neofetch_help"),
    ]

    operations = [
        migrations.CreateModel(
            name="SkillGroup",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("name", models.CharField(help_text="Heading shown above the group's skills.", max_length=60)),
                ("slug", models.SlugField(blank=True, help_text="Stable id for the group; filled from the name when left empty.", max_length=60, unique=True)),
                ("color", models.CharField(choices=[("blue", "Blue"), ("green", "Green"), ("amber", "Amber"), ("red", "Red"), ("purple", "Purple")], default="blue", help_text="Colour of the dot beside the heading.", max_length=10)),
                ("order", models.PositiveIntegerField(db_index=True, default=0)),
            ],
            options={
                "verbose_name": "Skill group",
                "verbose_name_plural": "Skill groups",
                "ordering": ("order", "id"),
            },
        ),
        migrations.RenameField(model_name="skill", old_name="group", new_name="group_key"),
        migrations.AddField(
            model_name="skill",
            name="group",
            field=models.ForeignKey(
                null=True, on_delete=django.db.models.deletion.PROTECT,
                related_name="skills", to="main.skillgroup",
            ),
        ),
        migrations.RunPython(forwards, backwards),
    ]
