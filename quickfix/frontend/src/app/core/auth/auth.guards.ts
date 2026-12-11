import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';

import { Role, User } from './auth.models';
import { AuthService } from './auth.service';

// Route guards improve navigation only. Every permission is enforced again by the API.

/** Where each role lands after signing in. */
export function homePathFor(user: User): string {
  switch (user.role) {
    case 'professional':
      return '/pro';
    case 'admin':
      return '/admin';
    case 'customer':
    default:
      return '/';
  }
}

/** Accept only same-app paths, so ?returnUrl= can't be used for open redirects. */
export function safeReturnUrl(raw: string | null | undefined): string | null {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) {
    return null;
  }
  return raw;
}

function signIn(router: Router, returnUrl: string): UrlTree {
  return router.createUrlTree(['/auth/login'], { queryParams: { returnUrl } });
}

export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  return auth.isAuthenticated() || signIn(inject(Router), state.url);
};

export const guestGuard: CanActivateFn = () => {
  const user = inject(AuthService).user();
  return user ? inject(Router).parseUrl(homePathFor(user)) : true;
};

export function roleGuard(...roles: Role[]): CanActivateFn {
  return (_route, state) => {
    const router = inject(Router);
    const user = inject(AuthService).user();
    if (!user) {
      return signIn(router, state.url);
    }
    return roles.includes(user.role) || router.parseUrl(homePathFor(user));
  };
}
