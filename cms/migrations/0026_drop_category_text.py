from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ("cms", "0025_project_category_and_tech"),
    ]

    operations = [
        migrations.RemoveField(model_name="portfolioprojectpage", name="category_text"),
    ]
