from .base import *  # noqa: F403

DEBUG = False

# Fast, deterministic test infrastructure. Tests still run against PostgreSQL,
# because later phases rely on PostgreSQL-only constraints.
PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]
CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}
EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
CELERY_TASK_ALWAYS_EAGER = True
CELERY_TASK_EAGER_PROPAGATES = True
MEDIA_ROOT = BASE_DIR / ".test-media" / "public"  # noqa: F405
PRIVATE_MEDIA_ROOT = BASE_DIR / ".test-media" / "private"  # noqa: F405
AUTH_REFRESH_COOKIE = {**AUTH_REFRESH_COOKIE, "SECURE": True}  # noqa: F405
