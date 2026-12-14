"""Admin form tweaks."""
from wagtail.images.forms import BaseImageForm


class ImageForm(BaseImageForm):
    """Wagtail's image form, with the Description labelled as what the site
    uses it for: the alt text read to screen-reader users."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if "description" in self.fields:
            self.fields["description"].label = "Alt text (description)"
            self.fields["description"].help_text = (
                "What the image shows, for people who cannot see it; the site uses it as "
                "the image's alt text. Empty uses the title."
            )
