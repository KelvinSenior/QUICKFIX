# 0001: Technology stack and versions

- Status: Accepted
- Date: 2026-12-09

## Context
The product brief fixes the main technologies (Angular, Django REST Framework, PostgreSQL, Redis, Celery, Channels, Docker). We had to choose versions that are stable and supported by every library together, without adding anything the brief doesn't need.

## Decision

| Component | Version | Why |
|---|---|---|
| Python (containers) | 3.13 | Every dependency declares 3.13 support (Daphne/uvicorn, Channels, Celery). The host's 3.14 is not used for the backend. |
| Django | 5.2 LTS (5.2.20) | Django 6.1 is current, but SimpleJWT 5.5, Channels 4.3, django-cors-headers 4.9 and drf-spectacular 0.30 don't yet declare 6.x support. 5.2 LTS is supported until April 2028. Revisit when the ecosystem catches up. |
| DRF | 3.18 | Supports Django 5.2 to 6.1 |
| Auth | djangorestframework-simplejwt 5.5 with its blacklist app | See 0002 |
| Password hashing | Argon2 (`argon2-cffi`), PBKDF2 fallback | Argon2 is the algorithm Django recommends |
| ASGI server | uvicorn (dev, with reload); gunicorn plus uvicorn workers (prod) | One server type for HTTP now and WebSockets in Phase 7 |
| PostgreSQL | 18 | Stable; needed for the `btree_gist` exclusion constraints in Phase 5 |
| Redis | 8 | Cache, throttling, Celery broker, Channels layer |
| Angular | 22 (CLI 22.1) | Current major. Zoneless and Vitest are the defaults. |
| UI libraries | Angular CDK only | Overlays, menus and accessibility helpers, without a visual kit that would fight the brand |
| Icons | `lucide` core package behind our own `qf-icon` | `lucide-angular` doesn't yet support Angular 22; the core package is framework-independent |
| Font | Inter Variable, self-hosted (`@fontsource-variable/inter`) | No calls to third-party font servers |

Not added: NgRx (signal stores are enough), Tailwind, Elasticsearch (PostgreSQL full-text search is enough), PostGIS (location math stays in one module and can move to PostGIS later).

## Consequences
- Upgrading to Django 6.x is a planned task. Check the dependency classifiers again before each phase.
- PostgreSQL-only features are used deliberately, so tests run against PostgreSQL, never SQLite.
