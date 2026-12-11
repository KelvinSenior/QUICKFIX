# Build phases

Status of each phase. A phase is "done" only when its features run end to end and its tests pass.

| Phase | Scope | Status |
|---|---|---|
| 1 | Project setup, database, authentication, user roles | **Done** |
| 2 | Service categories, services, professional profiles, verification approval | Next |
| 3 | Homepage, search and discovery | Planned |
| 4 | Professional dashboard, availability management | Planned |
| 5 | Booking engine and appointments | Planned |
| 6 | Payments (Paystack) and financial records | Planned |
| 7 | Order tracking, notifications, messaging | Planned |
| 8 | Customer profile, admin dashboard, disputes | Planned |
| 9 | Security audit, end-to-end tests, responsive polish, deployment | Planned |

## Phase 1: what was delivered

**Infrastructure**
- Docker Compose stack: PostgreSQL 18, Redis 8, Django (ASGI/uvicorn), Celery worker, Angular dev server.
- Settings for each environment from environment variables (`dev`, `test`, `prod`); `.env.example`.
- Swagger UI at `/api/docs/`, health check at `/api/v1/health/`.
- `seed_dev` command for development accounts.

**Backend**
- Custom `User` model: email login, one role per account, E.164 phone numbers, UUID keys.
- `CustomerProfile` and a minimal `ProfessionalProfile` (verification status starts as `draft`).
- Append-only `AuditLog`.
- Auth API:
  - registration for customers and for professionals;
  - login, refresh and logout;
  - profile (`/me`);
  - password change;
  - password reset by email, sent through Celery.
- Short-lived access tokens; rotating refresh tokens in an HttpOnly cookie; refresh-token blacklisting; CSRF on cookie endpoints.
- Rate limits on login, registration and password reset.
- Role permissions (`IsCustomer`, `IsProfessional`, `IsPlatformAdmin`) and one consistent error format.
- 48 pytest tests.

**Frontend**
- Design tokens (brand blue from the logo, accessible booking orange) and base styles.
- Shared UI:
  - button, form field, input, password toggle;
  - alert, badge, avatar, spinner, icon, logo;
  - toasts.
- Auth state held in signals, with the access token in memory only.
- Interceptor that refreshes the token once and retries.
- Route guards and an app initializer that restores the session.
- Pages:
  - sign in, register (customer or professional), forgot password, reset password;
  - landing page, account settings, professional overview, 404.
- Responsive layouts: desktop header with account menu, mobile bottom navigation, split-screen auth layout.
- 46 Vitest tests.

**Verified manually:** the full stack ran in Docker. Through the dev proxy:
- sign-in, refresh rotation, rejection of a replayed refresh token, rejection without CSRF, and sign-out all behaved correctly;
- the pages were screenshot-checked at 1440 px and 390 px.

### Phase 1 follow-ups carried forward
- Email address verification (the `email_verified_at` field exists; the flow is planned with notifications in Phase 7).
- Replace the interim vector logo mark (`frontend/public/brand/quickfix-mark.svg`) with designer-supplied SVG artwork when available.
- Terms of service and privacy policy pages need legal copy before launch.
