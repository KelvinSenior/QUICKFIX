"""DRF serializer fields shared across apps."""

from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from .uploads import process_document, process_image


class SanitisedImageField(serializers.FileField):
    """Accepts an image upload and returns a re-encoded, metadata-free JPEG."""

    def __init__(self, *, max_dimension: int = 1600, **kwargs):
        self.max_dimension = max_dimension
        super().__init__(**kwargs)

    def to_internal_value(self, data):
        upload = super().to_internal_value(data)
        try:
            return process_image(upload, max_dimension=self.max_dimension)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages) from exc


class DocumentUploadField(serializers.FileField):
    """Accepts a PDF or an image (sanitised) for identity and business documents."""

    def to_internal_value(self, data):
        upload = super().to_internal_value(data)
        try:
            return process_document(upload)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages) from exc


def media_url(file) -> str | None:
    """Same-origin URL for a public media file, or None when there is no file."""
    return file.url if file else None
