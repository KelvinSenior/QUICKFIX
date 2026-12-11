import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';

import { API_URL } from '../api/api';
import { PUBLIC_AUTH_PATHS } from './auth.api';
import { AuthService } from './auth.service';

function withToken(request: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
  return request.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
}

/**
 * Attaches the in-memory access token to Quickfix API calls. When a call fails with 401
 * because the token expired, refreshes once and retries; if that fails, the user is
 * sent to sign in again.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith(API_URL)) {
    return next(request); // never leak tokens to third-party hosts
  }
  if (PUBLIC_AUTH_PATHS.some((path) => request.url.startsWith(path))) {
    return next(request);
  }

  const auth = inject(AuthService);
  const token = auth.accessToken;
  const outgoing = token ? withToken(request, token) : request;

  return next(outgoing).pipe(
    catchError((error: unknown) => {
      const expired = error instanceof HttpErrorResponse && error.status === 401 && token;
      if (!expired) {
        return throwError(() => error);
      }
      return auth.refreshAccessToken().pipe(
        catchError(() => {
          auth.handleSessionExpired();
          return throwError(() => error);
        }),
        switchMap((fresh) => next(withToken(request, fresh))),
      );
    }),
  );
};
