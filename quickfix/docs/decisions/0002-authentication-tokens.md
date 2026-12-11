# 0002: Authentication tokens

- Status: Accepted
- Date: 2026-12-09

## Context
The brief requires JWT authentication with proper refresh-token handling. Single-page apps often keep both tokens in `localStorage`, where any injected script can steal them and keep using a long-lived refresh token.

## Decision
- **Access token:** a JWT valid for 10 minutes, returned in the response body and kept in memory by the SPA (a signal in `AuthService`). It's never written to storage.
- **Refresh token:** valid for 7 days, set as a cookie with `HttpOnly`, `Secure`, `SameSite=Strict` and `Path=/api/v1/auth/`. JavaScript can't read it, and browsers only send it to the auth endpoints.
- **Rotation:** every refresh issues a new refresh token and blacklists the old one, so a stolen token that has already been used is rejected.
- **CSRF:** endpoints that read or set the cookie (login, register, refresh, logout, password reset) run Django's CSRF check. The SPA fetches `/auth/csrf/` at start-up, and Angular's XSRF support sends `X-CSRFToken`. Bearer-authenticated endpoints don't need CSRF because browsers never attach bearer tokens automatically.
- **Same origin:** the SPA and API are served from one origin (the Angular dev proxy locally, a reverse proxy in production). This is what makes `SameSite=Strict` work and means CORS isn't needed.
- **Revocation:** password changes and resets blacklist every outstanding refresh token for the user. Deactivated users fail to refresh.
- **Login responses:** one generic message for unknown emails, wrong passwords and inactive accounts. Login is throttled to 10 per minute per client.

## Consequences
- Reloading the page costs one `/auth/refresh/` call at start-up (`provideAppInitializer`).
- If the frontend is ever hosted on a different domain from the API, the cookie must become `SameSite=None` and CORS with credentials must be configured. Revisit this record then.
