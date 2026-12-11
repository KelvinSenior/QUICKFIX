# Quickfix frontend

Angular 22 single-page app. See the repository [README](../README.md) for running the full stack, and [docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md) for structure and conventions.

```bash
npm install
npm start                      # http://localhost:4200, proxies /api to http://localhost:8000
npm test -- --watch=false      # Vitest unit tests
npm run build                  # production build in dist/
```

Set `API_PROXY_TARGET` to point the dev proxy at another backend (Docker Compose sets it to `http://backend:8000`).

## Conventions
- Standalone components, `OnPush`, signals for state, typed reactive forms.
- Styles: semantic tokens from `src/styles/_tokens.scss` only; breakpoints via `@use 'mixins' as qf; @include qf.up(md) {}`.
- Shared UI lives in `src/app/shared/ui`; add icons to `shared/ui/icon/icons.ts` before using them.
- API calls go through a feature's API service and are relative to `API_URL` (`/api/v1`), so the auth interceptor applies.
