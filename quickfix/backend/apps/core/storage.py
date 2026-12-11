from django.conf import settings
from django.core.files.storage import FileSystemStorage


def private_storage() -> FileSystemStorage:
    """
    Storage for sensitive files (identity documents). It has no base URL, so a file's
    URL can never be generated or served directly; access goes through API views that
    check permissions and stream the file. Used as a callable so tests can point
    PRIVATE_MEDIA_ROOT elsewhere.
    """
    return FileSystemStorage(location=settings.PRIVATE_MEDIA_ROOT, base_url=None)
