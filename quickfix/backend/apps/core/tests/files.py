"""Builders for upload tests."""

import io

from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image


def image_upload(
    name: str = "photo.png", fmt: str = "PNG", size=(64, 48), exif: bytes | None = None
) -> SimpleUploadedFile:
    buffer = io.BytesIO()
    image = Image.new("RGB", size, "#1f57d6")
    kwargs = {"exif": exif} if exif else {}
    image.save(buffer, format=fmt, **kwargs)
    content_type = {"PNG": "image/png", "JPEG": "image/jpeg", "WEBP": "image/webp"}[fmt]
    return SimpleUploadedFile(name, buffer.getvalue(), content_type=content_type)


def gps_exif() -> bytes:
    """EXIF block containing a GPS position, as phone cameras write it."""
    exif = Image.Exif()
    exif[0x8825] = {1: "N", 2: (5.0, 36.0, 0.0), 3: "W", 4: (0.0, 10.0, 0.0)}  # GPSInfo
    exif[0x010F] = "PhoneMaker"  # Make
    return exif.tobytes()


def pdf_upload(name: str = "document.pdf") -> SimpleUploadedFile:
    return SimpleUploadedFile(
        name,
        b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n1 0 obj<<>>endobj\n%%EOF",
        content_type="application/pdf",
    )


def fake_image_upload() -> SimpleUploadedFile:
    """A script pretending to be an image."""
    return SimpleUploadedFile(
        "photo.png", b"<?php system($_GET['c']); ?>", content_type="image/png"
    )
