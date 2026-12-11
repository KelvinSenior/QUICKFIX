import io

import pytest
from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image

from apps.core.tests.files import fake_image_upload, gps_exif, image_upload, pdf_upload
from apps.core.uploads import process_document, process_image


def test_images_are_reencoded_as_jpeg_with_random_names():
    result = process_image(image_upload("My Holiday Photo.png"))
    assert result.name.endswith(".jpg")
    assert "Holiday" not in result.name
    with Image.open(io.BytesIO(result.read())) as image:
        assert image.format == "JPEG"


def test_gps_metadata_is_stripped():
    original = image_upload("phone.jpg", fmt="JPEG", exif=gps_exif())
    with Image.open(original) as image:
        assert 0x8825 in image.getexif()  # the fixture really has GPS data

    result = process_image(image_upload("phone.jpg", fmt="JPEG", exif=gps_exif()))
    with Image.open(io.BytesIO(result.read())) as image:
        assert len(image.getexif()) == 0


def test_large_images_are_resized():
    result = process_image(image_upload(size=(4000, 2000)), max_dimension=800)
    with Image.open(io.BytesIO(result.read())) as image:
        assert max(image.size) == 800


@pytest.mark.parametrize("upload", [fake_image_upload(), SimpleUploadedFile("a.gif", b"GIF89a")])
def test_non_images_are_rejected(upload):
    with pytest.raises(ValidationError):
        process_image(upload)


def test_oversized_files_are_rejected():
    upload = image_upload()
    upload.size = 6 * 1024 * 1024
    with pytest.raises(ValidationError, match="5 MB"):
        process_image(upload)


def test_documents_accept_pdf_unchanged():
    result = process_document(pdf_upload("Ghana Card.pdf"))
    assert result.name.endswith(".pdf")
    assert result.read().startswith(b"%PDF-")


def test_documents_accept_and_sanitise_images():
    assert process_document(image_upload()).name.endswith(".jpg")


def test_documents_reject_other_files():
    with pytest.raises(ValidationError):
        process_document(fake_image_upload())
