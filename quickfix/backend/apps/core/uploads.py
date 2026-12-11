"""
Validation and sanitisation for user uploads.

Every uploaded image is decoded and re-encoded as JPEG. This:
  * proves the file really is an image (not a script with an image extension),
  * strips EXIF metadata, which can include the GPS position where a photo was taken,
  * normalises orientation and caps dimensions.
Stored files always get random names; the uploader's filename is never used.
"""

import io
import uuid
import warnings

from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from django.core.files.uploadedfile import UploadedFile
from PIL import Image, ImageOps, UnidentifiedImageError

MB = 1024 * 1024
MAX_IMAGE_BYTES = 5 * MB
MAX_DOCUMENT_BYTES = 10 * MB
MAX_IMAGE_PIXELS = 40_000_000  # rejects decompression bombs well before memory trouble
ALLOWED_IMAGE_FORMATS = {"JPEG", "PNG", "WEBP"}
PDF_MAGIC = b"%PDF-"


def _check_size(upload: UploadedFile, limit: int) -> None:
    if upload.size is None or upload.size > limit:
        raise ValidationError(f"Files must be {limit // MB} MB or smaller.", code="file_too_large")


def process_image(upload: UploadedFile, *, max_dimension: int = 1600) -> ContentFile:
    """Return a sanitised JPEG copy of an uploaded image, or raise ValidationError."""
    _check_size(upload, MAX_IMAGE_BYTES)
    invalid = ValidationError(
        "Upload a JPEG, PNG or WebP image.", code="invalid_image"
    )
    try:
        upload.seek(0)
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(upload) as probe:
                if probe.format not in ALLOWED_IMAGE_FORMATS:
                    raise invalid
                if probe.width * probe.height > MAX_IMAGE_PIXELS:
                    raise invalid
                probe.verify()  # structural check; the image must be reopened afterwards
            upload.seek(0)
            with Image.open(upload) as image:
                image = ImageOps.exif_transpose(image)
                image = image.convert("RGB")
                image.thumbnail((max_dimension, max_dimension), Image.Resampling.LANCZOS)
                buffer = io.BytesIO()
                image.save(buffer, format="JPEG", quality=85, optimize=True)
    except ValidationError:
        raise
    except (UnidentifiedImageError, OSError, ValueError, SyntaxError,
            Image.DecompressionBombError, Image.DecompressionBombWarning) as exc:
        raise invalid from exc
    return ContentFile(buffer.getvalue(), name=f"{uuid.uuid4().hex}.jpg")


def process_document(upload: UploadedFile) -> ContentFile:
    """Accept a PDF (kept as-is) or an image (sanitised). Used for identity documents."""
    _check_size(upload, MAX_DOCUMENT_BYTES)
    upload.seek(0)
    head = upload.read(len(PDF_MAGIC))
    upload.seek(0)
    if head == PDF_MAGIC:
        return ContentFile(upload.read(), name=f"{uuid.uuid4().hex}.pdf")
    if upload.size > MAX_IMAGE_BYTES:
        raise ValidationError("Images must be 5 MB or smaller.", code="file_too_large")
    return process_image(upload, max_dimension=2400)
