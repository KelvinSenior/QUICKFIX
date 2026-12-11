// Dev-server proxy: the Angular app and the API share one origin in development, exactly
// as they will in production behind a reverse proxy. This keeps the refresh-token cookie
// SameSite=Strict and removes the need for CORS. See docs/decisions/0002.
const target = process.env.API_PROXY_TARGET || 'http://localhost:8000';

export default {
  '/api': { target, secure: false, changeOrigin: false },
  '/media': { target, secure: false, changeOrigin: false },
  '/django-admin': { target, secure: false, changeOrigin: false },
  '/static': { target, secure: false, changeOrigin: false },
};
