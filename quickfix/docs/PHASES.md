# Build phases

Status of each phase. A phase is "done" only when its features run end to end and its tests pass.

| Phase | Scope | Status |
|---|---|---|
| 1 | Project setup, database, authentication, user roles | **Done** |
| 2 | Service categories, services, professional profiles, verification approval | **Done** |
| 3 | Homepage, search and discovery | Next |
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

## Phase 2: what was delivered

**Backend**
- New apps:
  - `services`: categories, catalogue services, professionals' offerings with fixed, hourly or quote pricing, and work photos;
  - `locations`: Ghana's 16 regions and distance maths.
- `ProfessionalProfile` extended with headline, bio, photo, experience, skills, base location, an "accepting bookings" switch and denormalised rating and job counts.
- Service areas (locality, region, radius), unique per professional and capped at 10.
- Verification workflow:
  - submission with an ID and selfie, allowed only once the profile, services and areas are complete;
  - admin approve or reject, with a required reason;
  - audit log entries and decision emails through Celery;
  - resubmission after rejection, with full history kept.
- Public visibility enforced in one place (approved and active only). Contact details and coordinates are never public.
- Upload pipeline: images re-encoded and EXIF/GPS stripped; PDFs detected by signature; ID documents in private storage with no URL, streamed only to admins ([decision 0006](decisions/0006-uploads-and-private-files.md)).
- Development catalogue of 9 trades and 36 services, plus professionals in every state of onboarding.
- 109 pytest tests, up from 48.

**Frontend**
- Professional dashboard with section navigation:
  - overview with status and progress checklist;
  - profile editor (photo upload, skills tags, region, accepting-bookings switch, unsaved-changes guard);
  - services list and editor (catalogue picker, segmented pricing model, GH₵ price, duration, work photos);
  - service areas;
  - verification (document uploads, reviewer feedback, pending and verified states).
- Admin area:
  - verification queue with status tabs and paging;
  - review page with the documents (fetched with the token), the profile, services and areas;
  - approve confirmation, and a reject dialog that requires a reason.
- Shared components: confirm and custom dialogs, file picker, tag input, page header, empty state, skeletons, cedi, price and duration formatting, switch, segmented control.
- 65 Vitest tests, up from 46.

**Verified manually:** a full end-to-end run in Edge against the Docker stack:
1. A fresh professional completed their profile, added a service with a photo, added two areas and submitted their ID.
2. An admin opened the documents, confirmed the reject dialog requires a reason, and approved.
3. The approval appeared in the audit log, the email went out through the worker, and the professional saw "Verified".
4. Private document paths return 404 through the public media URL.

**Also fixed along the way:**
- Backend auto-reload in Docker never worked. YAML line folding split the uvicorn command, so the `--reload` flag was dropped.
- Category ordering is now explicit, because Django ignores `Meta.ordering` on aggregate queries.

### Phase 1 follow-ups carried forward
- Email address verification (the `email_verified_at` field exists; the flow is planned with notifications in Phase 7).
- Replace the interim vector logo mark (`frontend/public/brand/quickfix-mark.svg`) with designer-supplied SVG artwork when available.
- Terms of service and privacy policy pages need legal copy before launch.
