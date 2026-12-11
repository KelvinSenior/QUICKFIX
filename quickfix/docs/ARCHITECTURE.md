# Quickfix architecture

The reference for how Quickfix is structured. Sections marked *(planned)* describe the target design for later phases; everything else exists in the code. The reasons behind major choices are in [decisions/](decisions/).

## 1. System overview

```
Browser (Angular SPA)
   │  same origin: /, /api, /media   (dev: Angular proxy, prod: reverse proxy)
   ▼
Django (ASGI, uvicorn) ── PostgreSQL     (system of record)
   │                  └── Redis         (cache, rate-limit counters, Celery broker, Channels layer*)
   └── Celery worker  ──  emails, reminders*, payment reconciliation*
External*: Paystack (payments), Google Maps Platform (maps, places), SMTP / SMS providers
```
`*` = later phases.

## 2. Repository layout

```
backend/
  config/            settings/{base,dev,test,prod}.py, urls.py, asgi.py, celery.py
  apps/
    core/            base models, AuditLog, permissions, error format, validators, health
    accounts/        User, auth API, password flows
    customers/       CustomerProfile (+ addresses, favourites*)
    professionals/   ProfessionalProfile (+ verification, availability*)
    services/* bookings/* payments/* notifications/* messaging/* reviews/*
    locations/* disputes/* analytics/*
frontend/src/app/
  core/              api, auth (state, interceptor, guards), layouts, title strategy
  shared/            ui/ (components), forms/ (validators, error mapping)
  features/          one folder per feature, lazy-loaded
```

Apps are created in the phase that first needs them, so no app ships empty.

## 3. Backend design

**Layers in each app**

| Layer | Responsibility |
|---|---|
| `models.py` | Data, database constraints, small derived properties. No workflows. |
| `services.py` | Every write and business rule. Runs in `transaction.atomic`. Raises `ServiceError` subclasses. |
| `selectors.py` | Non-trivial read queries (from Phase 2). |
| `serializers.py` | Input validation and output shape only. |
| `views.py` | Thin: authenticate, validate, call a service, serialise. |
| `tasks.py` | Celery tasks. They receive ids, never secrets. |

**Conventions**
- UUID primary keys on all domain models (`apps.core.models.BaseModel`).
- Money (from Phase 5) uses `DecimalField(max_digits=12, decimal_places=2)` plus an ISO 4217 currency code. Floats are never used.
- `AuditLog` records sensitive admin and finance actions. Rows can't be updated or deleted through the ORM.
- Errors always use `{"code", "detail", "errors?"}` (`apps.core.exceptions`).
- Authenticated by default: `IsAuthenticated` is the global default, and public endpoints opt out explicitly.
- Rate limits use DRF throttles backed by Redis. Scoped rates apply to login, registration and password reset.

## 4. Authentication and authorisation

See [decisions/0002-authentication-tokens.md](decisions/0002-authentication-tokens.md).

- The access token is a JWT that lasts 10 minutes. It's held only in the SPA's memory and sent as `Authorization: Bearer`.
- The refresh token lasts 7 days, rotates on every use and is blacklisted after use. It lives in an HttpOnly, Secure, SameSite=Strict cookie scoped to `/api/v1/auth/`.
- Cookie endpoints (login, register, refresh, logout, password reset) enforce Django CSRF. The SPA calls `/auth/csrf/` at start-up, and Angular sends `X-CSRFToken`.
- Password changes and resets revoke every outstanding refresh token.
- Roles: `customer`, `professional`, `admin`. Each account has exactly one. The client can never set it.
- Authorisation is enforced on the server through role permission classes and, from Phase 2, object-level checks in selectors and services. Angular route guards only shape navigation.

### Auth endpoints (implemented)

| Method | Path | Notes |
|---|---|---|
| GET | `/api/v1/auth/csrf/` | Sets the CSRF cookie |
| POST | `/api/v1/auth/register/customer/` | Creates the account and signs in (201) |
| POST | `/api/v1/auth/register/professional/` | Phone required; profile starts as `draft` |
| POST | `/api/v1/auth/login/` | Same generic error for all failures; throttled |
| POST | `/api/v1/auth/refresh/` | Uses the cookie; rotates it |
| POST | `/api/v1/auth/logout/` | Blacklists the refresh token and clears the cookie |
| POST | `/api/v1/auth/password/change/` | Bearer auth; revokes other sessions |
| POST | `/api/v1/auth/password/reset/` | Always 202, so emails can't be discovered |
| POST | `/api/v1/auth/password/reset/confirm/` | Single-use token, 60 minutes |
| GET/PATCH | `/api/v1/me/` | Profile; email and role are read-only |
| GET | `/api/v1/health/` | Database and cache check |

## 5. Data model

Implemented in Phase 1: `User`, `CustomerProfile`, `ProfessionalProfile` (minimal), `AuditLog`, and SimpleJWT's outstanding and blacklisted token tables.

Target model *(planned, by phase)*:

| App | Models | Key constraints |
|---|---|---|
| accounts | User | Unique email, case-insensitive; E.164 phone check; valid role |
| core | AuditLog, PlatformSettings | Append-only audit |
| customers | CustomerProfile, Favourite | Favourite unique on (customer, professional) |
| professionals | ProfessionalProfile, ProfessionalVerification, VerificationDocument, ServiceArea, AvailabilityRule, AvailabilityException | Rule end later than start; years of experience ≥ 0 |
| services | ServiceCategory, Service, ProfessionalService, ProfessionalServicePhoto | Price required unless pricing is `quote`; unique (professional, service) |
| locations | Address | One home and one work address per user (partial unique index) |
| bookings | Booking, BookingStatusHistory, BookingCancellation, BookingAttachment | Unique reference; **no overlapping active bookings per professional** (PostgreSQL `EXCLUDE USING gist` with `btree_gist`) |
| payments | CommissionRule, Payment, Transaction (ledger), Refund, Payout, PayoutAccount, WebhookEvent | Unique provider reference; unique webhook event id (idempotency); ledger rows never edited |
| reviews | Review | One per booking; rating 1 to 5 |
| notifications | Notification, NotificationPreference, NotificationDelivery | Index on (recipient, read_at, created_at) |
| messaging | Conversation, Message | One conversation per booking; access limited to that booking's parties |
| disputes | Dispute | Linked to a booking and, when resolved, to a refund |

### Booking state machine *(planned, Phase 5)*

```
PENDING ──pro──▶ ACCEPTED ──payment verified / cash──▶ CONFIRMED ──pro──▶ IN_PROGRESS ──pro──▶ COMPLETED
  pro ▶ REJECTED        cust/pro ▶ CANCELLED          cancel per policy ▶ CANCELLED     cust ▶ DISPUTED
  cust/expiry ▶ CANCELLED                                                COMPLETED ──cust, within N days──▶ DISPUTED
                                                     DISPUTED ──admin──▶ COMPLETED | CANCELLED (+ refund)
```

Allowed transitions live in one table that records which role may trigger each one. A single service function changes status, writes `BookingStatusHistory` and emits notifications. Double booking is prevented twice:
1. the database exclusion constraint;
2. a row lock on the professional inside the transaction.

## 6. Frontend design

- Standalone components with `OnPush` change detection and zoneless rendering. Signals hold state; RxJS handles HTTP.
- Each feature has `*.routes.ts`, pages and components, plus a `data-access/` folder with its API client, models and a signal store once the feature talks to the API.
- `core/auth`:
  - `AuthService` holds session signals;
  - `AuthApi` is the HTTP client;
  - `authInterceptor` attaches the token and refreshes it once on 401;
  - guards: `authGuard`, `guestGuard` and `roleGuard(...)`.
- Forms are typed reactive forms. `applyServerErrors` maps API field errors onto controls, and `qf-form-field` displays them accessibly (label, `aria-describedby`, `aria-invalid`).
- Design system: CSS custom properties in `src/styles/_tokens.scss`. Components use only semantic tokens.

### Design language

- **Brand blue** `#1F57D6`, sampled from the logo, for primary actions, links and focus.
- **Booking orange** `#CF3F0A` for booking and payment calls to action, deepened from the Figma `#FF5722` to pass WCAG AA ([decisions/0005](decisions/0005-brand-and-accessibility.md)).
- **Inter** (self-hosted) for the UI; the serif wordmark "QuickFix" matches the references.
- Mobile shows a bottom tab bar, as in the references. Desktop gets a top bar and wider multi-column layouts rather than stretched mobile screens.

## 7. Integrations *(planned)*

| Integration | Phase | Without credentials |
|---|---|---|
| Paystack (MoMo, card) | 6 | Card and MoMo return "payments not configured"; cash still works. Nothing simulates a successful payment. |
| Google Maps (maps, places, geocoding) | 3/5 | Manual address form; the map shows a "not configured" state |
| SMTP email | 1 (password reset) | Console backend prints emails to the logs |
| SMS (Ghanaian provider) | 7 | In-app and email notifications only |
