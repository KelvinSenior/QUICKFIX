import os

from django.core.asgi import get_asgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.dev")

# WebSocket routing (Django Channels) is added in Phase 7.
application = get_asgi_application()
