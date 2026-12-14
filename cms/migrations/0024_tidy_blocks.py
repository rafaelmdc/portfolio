# Body blocks hold content, not layout (fifth audit): see cms/block_upgrade.py
# for what changed. Pages and every saved revision of them are upgraded, so
# drafts and History stay openable.
import json

from django.db import migrations
import wagtail.fields

from cms.block_upgrade import upgrade_stream

PAGE_MODELS = ("blogpage", "portfolioprojectpage")


def _upgrade_raw(raw):
    """A body as stored: a JSON string or a list. Returns the same kind."""
    if isinstance(raw, str):
        try:
            data = json.loads(raw)
        except ValueError:
            return raw
        return json.dumps(upgrade_stream(data))
    if isinstance(raw, list):
        return upgrade_stream(raw)
    return raw


def forwards(apps, schema_editor):
    ContentType = apps.get_model("contenttypes", "ContentType")
    Revision = apps.get_model("wagtailcore", "Revision")
    for name in PAGE_MODELS:
        Model = apps.get_model("cms", name)
        for page in Model.objects.all():
            raw = page.body.raw_data if hasattr(page.body, "raw_data") else page.body
            new = upgrade_stream(list(raw))
            if new != list(raw):
                Model.objects.filter(pk=page.pk).update(body=new)
        ct = ContentType.objects.filter(app_label="cms", model=name).first()
        if ct is None:
            continue
        for rev in Revision.objects.filter(content_type=ct).iterator():
            content = rev.content or {}
            if "body" not in content:
                continue
            body = _upgrade_raw(content["body"])
            if body != content["body"]:
                content["body"] = body
                Revision.objects.filter(pk=rev.pk).update(content=content)



class Migration(migrations.Migration):

    dependencies = [
        ('cms', '0023_frontend_urls'),
    ]

    operations = [
        migrations.AlterField(
            model_name='blogpage',
            name='body',
            field=wagtail.fields.StreamField([('heading', 1), ('paragraph', 3), ('image', 12), ('quote', 15), ('embed', 17), ('callout', 21), ('code', 27), ('button', 31), ('divider', 32), ('gallery', 35), ('pdfs', 43), ('section', 48)], blank=True, block_lookup={0: ('wagtail.blocks.CharBlock', (), {}), 1: ('wagtail.blocks.StructBlock', [[('text', 0)]], {}), 2: ('cms.models.SiteRichTextBlock', (), {'features': ['bold', 'italic', 'link', 'ol', 'ul', 'hr', 'code']}), 3: ('wagtail.blocks.StructBlock', [[('text', 2)]], {}), 4: ('wagtail.images.blocks.ImageChooserBlock', (), {'required': True}), 5: ('wagtail.blocks.TextBlock', (), {'required': False, 'rows': 4}), 6: ('wagtail.blocks.ChoiceBlock', [], {'choices': [('column', 'Column width'), ('small', 'Small (centred)')], 'help_text': 'Small suits a screenshot or diagram that looks blown up at full width.'}), 7: ('wagtail.blocks.PageChooserBlock', (), {'help_text': 'Optional: make the image open one of your pages…', 'required': False}), 8: ('wagtail.blocks.URLBlock', (), {'help_text': '…or any web address.', 'required': False}), 9: ('wagtail.blocks.BooleanBlock', (), {'default': False, 'required': False}), 10: ('wagtail.blocks.CharBlock', (), {'help_text': "Alt text for screen readers. Blank uses the image's Description (set in Images), else its title.", 'max_length': 160, 'required': False}), 11: ('wagtail.blocks.BooleanBlock', (), {'default': False, 'help_text': 'Tick for an image that adds nothing for a screen-reader user (a mood shot, a divider): it then gets empty alt text.', 'required': False}), 12: ('wagtail.blocks.StructBlock', [[('image', 4), ('caption', 5), ('size', 6), ('link_page', 7), ('link_url', 8), ('open_in_new', 9), ('alt_override', 10), ('decorative', 11)]], {}), 13: ('wagtail.blocks.TextBlock', (), {'rows': 3}), 14: ('wagtail.blocks.CharBlock', (), {'help_text': "Optional: who said it, or where it's from.", 'max_length': 120, 'required': False}), 15: ('wagtail.blocks.StructBlock', [[('text', 13), ('attribution', 14)]], {}), 16: ('wagtail.embeds.blocks.EmbedBlock', (), {'required': True}), 17: ('wagtail.blocks.StructBlock', [[('url', 16), ('caption', 5)]], {}), 18: ('wagtail.blocks.ChoiceBlock', [], {'choices': [('info', 'Info'), ('tip', 'Tip'), ('warn', 'Warning'), ('note', 'Note')]}), 19: ('wagtail.blocks.CharBlock', (), {'required': False}), 20: ('cms.models.SiteRichTextBlock', (), {'features': ['bold', 'italic', 'link', 'ol', 'ul']}), 21: ('wagtail.blocks.StructBlock', [[('style', 18), ('title', 19), ('text', 20)]], {}), 22: ('wagtail.blocks.CharBlock', (), {'help_text': 'Optional: filename or label', 'required': False}), 23: ('wagtail.blocks.ChoiceBlock', [], {'choices': [('python', 'Python'), ('bash', 'Bash'), ('json', 'JSON'), ('yaml', 'YAML'), ('sql', 'SQL'), ('javascript', 'JavaScript'), ('html', 'HTML'), ('css', 'CSS'), ('r', 'R'), ('text', 'Plain text')]}), 24: ('wagtail.blocks.ChoiceBlock', [], {'choices': [('default', 'Default'), ('terminal', 'Terminal (dark)')], 'required': False}), 25: ('wagtail.blocks.TextBlock', (), {'rows': 12}), 26: ('wagtail.blocks.CharBlock', (), {'help_text': 'Optional figure caption under the block.', 'required': False}), 27: ('wagtail.blocks.StructBlock', [[('title', 22), ('language', 23), ('style', 24), ('code', 25), ('caption', 26)]], {}), 28: ('wagtail.blocks.CharBlock', (), {'max_length': 80, 'required': True}), 29: ('wagtail.blocks.PageChooserBlock', (), {'help_text': 'One of your pages (the link follows it if its address changes)…', 'required': False}), 30: ('wagtail.blocks.ChoiceBlock', [], {'choices': [('primary', 'Primary'), ('outline', 'Outline'), ('link', 'Link')]}), 31: ('wagtail.blocks.StructBlock', [[('text', 28), ('page', 29), ('url', 8), ('variant', 30)]], {}), 32: ('cms.models.DividerBlock', (), {}), 33: ('wagtail.images.blocks.ImageChooserBlock', (), {}), 34: ('wagtail.blocks.ListBlock', (33,), {}), 35: ('wagtail.blocks.StructBlock', [[('images', 34)]], {}), 36: ('wagtail.blocks.CharBlock', (), {'max_length': 80, 'required': False}), 37: ('wagtail.blocks.CharBlock', (), {'max_length': 180, 'required': False}), 38: ('wagtail.documents.blocks.DocumentChooserBlock', (), {'required': True}), 39: ('wagtail.blocks.CharBlock', (), {'help_text': 'Optional button label (e.g. Poster, PDF, Report)', 'max_length': 60, 'required': False}), 40: ('wagtail.blocks.CharBlock', (), {'help_text': 'Optional small text under the button', 'max_length': 120, 'required': False}), 41: ('wagtail.blocks.StructBlock', [[('document', 38), ('label', 39), ('note', 40)]], {}), 42: ('wagtail.blocks.ListBlock', (41,), {'help_text': 'Add 1–4 PDFs (e.g. poster, report, appendix, slides).', 'max_num': 4, 'min_num': 1}), 43: ('wagtail.blocks.StructBlock', [[('title', 36), ('description', 37), ('documents', 42)]], {}), 44: ('wagtail.blocks.CharBlock', (), {'help_text': "Shown as the section's heading.", 'required': False}), 45: ('wagtail.blocks.CharBlock', (), {'help_text': 'Optional one-liner, e.g. "for readers who want the internals".', 'required': False}), 46: ('wagtail.blocks.BooleanBlock', (), {'default': False, 'help_text': 'Start collapsed behind a Show toggle.', 'required': False}), 47: ('wagtail.blocks.StreamBlock', [[('heading', 1), ('paragraph', 3), ('image', 12), ('quote', 15), ('embed', 17), ('callout', 21), ('code', 27), ('button', 31), ('divider', 32), ('gallery', 35), ('pdfs', 43)]], {}), 48: ('wagtail.blocks.StructBlock', [[('title', 44), ('summary', 45), ('collapsed', 46), ('inner', 47)]], {})}),
        ),
        migrations.AlterField(
            model_name='portfolioprojectpage',
            name='body',
            field=wagtail.fields.StreamField([('heading', 1), ('paragraph', 3), ('image', 12), ('quote', 15), ('embed', 17), ('callout', 21), ('code', 27), ('button', 31), ('divider', 32), ('gallery', 35), ('pdfs', 43), ('section', 48), ('features', 54)], blank=True, block_lookup={0: ('wagtail.blocks.CharBlock', (), {}), 1: ('wagtail.blocks.StructBlock', [[('text', 0)]], {}), 2: ('cms.models.SiteRichTextBlock', (), {'features': ['bold', 'italic', 'link', 'ol', 'ul', 'hr', 'code']}), 3: ('wagtail.blocks.StructBlock', [[('text', 2)]], {}), 4: ('wagtail.images.blocks.ImageChooserBlock', (), {'required': True}), 5: ('wagtail.blocks.TextBlock', (), {'required': False, 'rows': 4}), 6: ('wagtail.blocks.ChoiceBlock', [], {'choices': [('column', 'Column width'), ('small', 'Small (centred)')], 'help_text': 'Small suits a screenshot or diagram that looks blown up at full width.'}), 7: ('wagtail.blocks.PageChooserBlock', (), {'help_text': 'Optional: make the image open one of your pages…', 'required': False}), 8: ('wagtail.blocks.URLBlock', (), {'help_text': '…or any web address.', 'required': False}), 9: ('wagtail.blocks.BooleanBlock', (), {'default': False, 'required': False}), 10: ('wagtail.blocks.CharBlock', (), {'help_text': "Alt text for screen readers. Blank uses the image's Description (set in Images), else its title.", 'max_length': 160, 'required': False}), 11: ('wagtail.blocks.BooleanBlock', (), {'default': False, 'help_text': 'Tick for an image that adds nothing for a screen-reader user (a mood shot, a divider): it then gets empty alt text.', 'required': False}), 12: ('wagtail.blocks.StructBlock', [[('image', 4), ('caption', 5), ('size', 6), ('link_page', 7), ('link_url', 8), ('open_in_new', 9), ('alt_override', 10), ('decorative', 11)]], {}), 13: ('wagtail.blocks.TextBlock', (), {'rows': 3}), 14: ('wagtail.blocks.CharBlock', (), {'help_text': "Optional: who said it, or where it's from.", 'max_length': 120, 'required': False}), 15: ('wagtail.blocks.StructBlock', [[('text', 13), ('attribution', 14)]], {}), 16: ('wagtail.embeds.blocks.EmbedBlock', (), {'required': True}), 17: ('wagtail.blocks.StructBlock', [[('url', 16), ('caption', 5)]], {}), 18: ('wagtail.blocks.ChoiceBlock', [], {'choices': [('info', 'Info'), ('tip', 'Tip'), ('warn', 'Warning'), ('note', 'Note')]}), 19: ('wagtail.blocks.CharBlock', (), {'required': False}), 20: ('cms.models.SiteRichTextBlock', (), {'features': ['bold', 'italic', 'link', 'ol', 'ul']}), 21: ('wagtail.blocks.StructBlock', [[('style', 18), ('title', 19), ('text', 20)]], {}), 22: ('wagtail.blocks.CharBlock', (), {'help_text': 'Optional: filename or label', 'required': False}), 23: ('wagtail.blocks.ChoiceBlock', [], {'choices': [('python', 'Python'), ('bash', 'Bash'), ('json', 'JSON'), ('yaml', 'YAML'), ('sql', 'SQL'), ('javascript', 'JavaScript'), ('html', 'HTML'), ('css', 'CSS'), ('r', 'R'), ('text', 'Plain text')]}), 24: ('wagtail.blocks.ChoiceBlock', [], {'choices': [('default', 'Default'), ('terminal', 'Terminal (dark)')], 'required': False}), 25: ('wagtail.blocks.TextBlock', (), {'rows': 12}), 26: ('wagtail.blocks.CharBlock', (), {'help_text': 'Optional figure caption under the block.', 'required': False}), 27: ('wagtail.blocks.StructBlock', [[('title', 22), ('language', 23), ('style', 24), ('code', 25), ('caption', 26)]], {}), 28: ('wagtail.blocks.CharBlock', (), {'max_length': 80, 'required': True}), 29: ('wagtail.blocks.PageChooserBlock', (), {'help_text': 'One of your pages (the link follows it if its address changes)…', 'required': False}), 30: ('wagtail.blocks.ChoiceBlock', [], {'choices': [('primary', 'Primary'), ('outline', 'Outline'), ('link', 'Link')]}), 31: ('wagtail.blocks.StructBlock', [[('text', 28), ('page', 29), ('url', 8), ('variant', 30)]], {}), 32: ('cms.models.DividerBlock', (), {}), 33: ('wagtail.images.blocks.ImageChooserBlock', (), {}), 34: ('wagtail.blocks.ListBlock', (33,), {}), 35: ('wagtail.blocks.StructBlock', [[('images', 34)]], {}), 36: ('wagtail.blocks.CharBlock', (), {'max_length': 80, 'required': False}), 37: ('wagtail.blocks.CharBlock', (), {'max_length': 180, 'required': False}), 38: ('wagtail.documents.blocks.DocumentChooserBlock', (), {'required': True}), 39: ('wagtail.blocks.CharBlock', (), {'help_text': 'Optional button label (e.g. Poster, PDF, Report)', 'max_length': 60, 'required': False}), 40: ('wagtail.blocks.CharBlock', (), {'help_text': 'Optional small text under the button', 'max_length': 120, 'required': False}), 41: ('wagtail.blocks.StructBlock', [[('document', 38), ('label', 39), ('note', 40)]], {}), 42: ('wagtail.blocks.ListBlock', (41,), {'help_text': 'Add 1–4 PDFs (e.g. poster, report, appendix, slides).', 'max_num': 4, 'min_num': 1}), 43: ('wagtail.blocks.StructBlock', [[('title', 36), ('description', 37), ('documents', 42)]], {}), 44: ('wagtail.blocks.CharBlock', (), {'help_text': "Shown as the section's heading.", 'required': False}), 45: ('wagtail.blocks.CharBlock', (), {'help_text': 'Optional one-liner, e.g. "for readers who want the internals".', 'required': False}), 46: ('wagtail.blocks.BooleanBlock', (), {'default': False, 'help_text': 'Start collapsed behind a Show toggle.', 'required': False}), 47: ('wagtail.blocks.StreamBlock', [[('heading', 1), ('paragraph', 3), ('image', 12), ('quote', 15), ('embed', 17), ('callout', 21), ('code', 27), ('button', 31), ('divider', 32), ('gallery', 35), ('pdfs', 43)]], {}), 48: ('wagtail.blocks.StructBlock', [[('title', 44), ('summary', 45), ('collapsed', 46), ('inner', 47)]], {}), 49: ('wagtail.blocks.CharBlock', (), {'default': 'Features', 'max_length': 80}), 50: ('wagtail.blocks.CharBlock', (), {'max_length': 80}), 51: ('wagtail.blocks.TextBlock', (), {'max_length': 280, 'rows': 3}), 52: ('wagtail.blocks.StructBlock', [[('title', 50), ('description', 51)]], {}), 53: ('wagtail.blocks.ListBlock', (52,), {'min_num': 1}), 54: ('wagtail.blocks.StructBlock', [[('title', 49), ('items', 53)]], {})}),
        ),
        migrations.RunPython(forwards, migrations.RunPython.noop),
    ]
