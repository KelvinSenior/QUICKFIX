from django.conf import settings
from django.core.files.storage import FileSystemStorage


class PrivateFileStorage(FileSystemStorage):
    """
    Storage for sensitive files (identity documents) outside MEDIA_ROOT.

    These files have no public URL: url() raises, so no serializer or template can
    accidentally link to one. (A plain FileSystemStorage with base_url=None would fall
    back to MEDIA_URL.) Access goes through API views that check permissions and stream
    the file.
    """

    def url(self, name):
        raise ValueError("Private files have no public URL; serve them through a checked view.")


def private_storage() -> PrivateFileStorage:
    """Used as a callable so tests can point PRIVATE_MEDIA_ROOT elsewhere."""
    return PrivateFileStorage(location=settings.PRIVATE_MEDIA_ROOT)
