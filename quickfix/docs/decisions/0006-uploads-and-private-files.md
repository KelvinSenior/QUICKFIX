# 0006: Uploads and private files

- Status: Accepted
- Date: 2026-12-10

## Context
Professionals upload profile photos, photos of their work, and identity documents (Ghana Card, passport, a selfie holding the ID). Photos are public. Identity documents are highly sensitive. Uploaded files are also a classic attack route: scripts disguised as images, oversized "decompression bomb" images, and metadata that leaks the location where a photo was taken.

## Decision
**Every image is decoded and re-encoded on the server** (`apps/core/uploads.py`):
- Only JPEG, PNG and WebP are accepted, up to 5 MB and 40 megapixels. Pillow's decompression-bomb warnings are treated as errors.
- The file is re-saved as a fresh JPEG at most 1600 px (800 px for profile photos). This proves it's really an image, normalises its orientation and **strips EXIF metadata, including GPS positions** from phone cameras.
- Stored files get random names. The uploader's filename is never used.

**Identity documents** accept PDF (detected by its file signature, up to 10 MB) or images, which are sanitised as above. They're stored with `PrivateFileStorage` (`apps/core/storage.py`):
- **Location:** `PRIVATE_MEDIA_ROOT`, outside `MEDIA_ROOT`, in its own Docker volume. The web server never serves it.
- **No URLs:** `url()` raises an error, so no serializer or template can accidentally link to a document. A plain `FileSystemStorage(base_url=None)` would quietly fall back to `MEDIA_URL`; a test caught that.
- **Access:** only `GET /api/v1/admin/verifications/{id}/documents/{doc}/`, which requires the admin role and returns `Cache-Control: private, no-store`. The admin UI fetches documents with the bearer token and shows them through temporary blob URLs.
- **What professionals see:** their own submission with the ID number masked, never the files.

Public photos are served from `/media/`. Coordinates for service areas are never sent to the public API.

## Consequences
- Re-encoding costs some CPU per upload. That's acceptable at current volumes; move it to Celery if uploads grow.
- In production, `/media/` should come from object storage or the reverse proxy, and `PRIVATE_MEDIA_ROOT` must stay off any public path. If documents move to object storage, use a private bucket with short-lived signed URLs issued by the same admin-only view.
