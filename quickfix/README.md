# Quickfix

A service marketplace that connects customers in Ghana with verified service professionals: electricians, plumbers, carpenters, cleaners, mechanics and more. Built by SKS Labs.

| | |
|---|---|
| Frontend | Angular 22 (standalone components, signals, reactive forms), SCSS design tokens |
| Backend | Django 5.2 LTS, Django REST Framework, SimpleJWT, Celery |
| Data | PostgreSQL 18, Redis 8 |
| Tooling | Docker Compose, pytest, Vitest, Ruff, OpenAPI (drf-spectacular) |

Architecture, data model and API: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Decisions and their reasons: [docs/decisions/](docs/decisions/). Build progress: [docs/PHASES.md](docs/PHASES.md).

## Quick start (Docker)

Requirements: Docker Desktop.

```bash
cp .env.example .env          # then replace every "replace-with-..." value
docker compose up -d --build  # db, redis, backend, worker, frontend
docker compose exec backend python manage.py seed_dev
```

| URL | What |
|---|---|
| http://localhost:4200 | Angular app |
| http://localhost:8000/api/docs/ | Swagger UI for the API |
| http://localhost:4200/django-admin/ | Django admin (staff accounts) |
| http://localhost:8000/api/v1/health/ | Health check |

The Angular dev server proxies `/api`, `/media` and `/django-admin` to the backend. The browser therefore sees one origin, as it will in production, which is what lets the auth cookie be `SameSite=Strict`.

### Development accounts

`seed_dev` creates these accounts (password `Quickfix!2026`, or `$SEED_PASSWORD`). It only runs when `DJANGO_DEBUG=true`.

| Role | Email | State |
|---|---|---|
| Administrator | admin@quickfix.dev | Reviews professionals at `/admin` |
| Customer | ama.owusu@example.com, kwame.mensah@example.com, efua.asante@example.com | |
| Professional | kofi.djan@example.com (Accra electrician), yaw.boateng@example.com (Kumasi plumber), kwabena.asare@example.com (AC technician) | Verified, with full profiles |
| Professional | esi.tetteh@example.com (cleaning) | Submitted, waiting in the admin review queue |
| Professional | akosua.adjei@example.com | New account, for trying onboarding |

The seed also loads the service catalogue (9 trades, 36 services). Seeded ID documents are generated placeholder images marked "SAMPLE".

## Running tests

```bash
# Backend: pytest against PostgreSQL, run inside the backend container
docker compose run --rm backend pytest
docker compose run --rm backend ruff check .

# Frontend: Vitest
cd frontend && npm test -- --watch=false
```

## Running without Docker for the app code

Databases still come from Docker; Django and Angular run on your machine.

```bash
docker compose up -d db redis
# In .env, point DATABASE_URL / REDIS_CACHE_URL / CELERY_BROKER_URL at localhost
# (see the commented lines in .env.example), then:
cd backend && python -m venv .venv && .venv/Scripts/activate   # Windows
pip install -r requirements/dev.txt
python manage.py migrate && python manage.py runserver

cd frontend && npm install && npm start
```

On Windows, Celery's default worker pool doesn't work natively. Run the worker in Docker (`docker compose up -d worker`) or use `celery -A config worker --pool=solo`.

## Everyday commands

| Task | Command |
|---|---|
| Follow backend logs | `docker compose logs -f backend` |
| New migration | `docker compose exec backend python manage.py makemigrations <app>` |
| Django shell | `docker compose exec backend python manage.py shell` |
| Restart the Celery worker after code changes | `docker compose restart worker` |
| After changing `frontend/package.json` | `docker compose build frontend && docker compose up -d -V frontend` |
| Reset the database | `docker compose down -v` (deletes all local data, including uploads) |

Emails print to the backend and worker logs in development (`EMAIL_URL=consolemail://`).

## Optional integrations

| Setting in `.env` | What it enables | Without it |
|---|---|---|
| `GOOGLE_MAPS_SERVER_KEY` | Geocoding of professionals' service areas, so customers can search by distance. Enable only the **Geocoding API** on this key and restrict it to your server's IP. | Areas have no coordinates; search works by region and locality. Seed data includes coordinates. |
| `GOOGLE_MAPS_BROWSER_KEY` | Maps in the web app (used from Phase 5). Enable the **Maps JavaScript API** and restrict the key to your site's HTTP referrers. | Maps are hidden. |

After changing keys, run `docker compose up -d backend worker` to reload them.

**Category photos:** upload a licensed landscape photo (about 1600 px wide) for each category in the Django admin, under *Service categories*. Until then, the app shows branded gradients.

## Repository layout

```
backend/     Django project: config/ (settings, urls, celery) and apps/ (one app per domain)
frontend/    Angular workspace: core/, shared/, features/
docs/        Architecture, decision records, phase tracker
design-references/  Original Figma screens and logo
```

## Ports

| Service | Host port |
|---|---|
| PostgreSQL (Docker) | 5434 (`POSTGRES_HOST_PORT`); 5432/5433 are left free for native installs |
| Redis | 6379 |
| Backend | 8000 |
| Frontend | 4200 |
