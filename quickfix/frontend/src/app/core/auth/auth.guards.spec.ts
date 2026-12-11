import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';

import { makeSession } from '../../../testing/auth-fixtures';
import { Role } from './auth.models';
import { authGuard, guestGuard, roleGuard, safeReturnUrl } from './auth.guards';
import { AuthService } from './auth.service';

describe('safeReturnUrl', () => {
  it.each([
    ['/account', '/account'],
    ['/pro?tab=jobs', '/pro?tab=jobs'],
    ['https://evil.example.com', null],
    ['//evil.example.com', null],
    ['/\\evil.example.com', null],
    ['javascript:alert(1)', null],
    ['', null],
    [undefined, null],
  ])('%s -> %s', (input, expected) => {
    expect(safeReturnUrl(input)).toBe(expected);
  });
});

describe('route guards', () => {
  const route = {} as ActivatedRouteSnapshot;
  const state = (url: string) => ({ url }) as RouterStateSnapshot;

  function run(guard: Parameters<typeof TestBed.runInInjectionContext>[0]) {
    return TestBed.runInInjectionContext(guard) as boolean | UrlTree;
  }

  function signInAs(role: Role): void {
    TestBed.inject(AuthService).login({ email: 'a@b.co', password: 'x' }).subscribe();
    TestBed.inject(HttpTestingController)
      .expectOne('/api/v1/auth/login/')
      .flush(makeSession({ role }));
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
  });

  it('authGuard sends anonymous users to sign in with a return URL', () => {
    const result = run(() => authGuard(route, state('/account')));
    expect(String(result)).toBe('/auth/login?returnUrl=%2Faccount');
  });

  it('authGuard admits signed-in users', () => {
    signInAs('customer');
    expect(run(() => authGuard(route, state('/account')))).toBe(true);
  });

  it('roleGuard redirects other roles to their own home', () => {
    signInAs('customer');
    const result = run(() => roleGuard('professional')(route, state('/pro')));
    expect(String(result)).toBe('/');
  });

  it('roleGuard admits the matching role', () => {
    signInAs('professional');
    expect(run(() => roleGuard('professional')(route, state('/pro')))).toBe(true);
  });

  it('guestGuard keeps signed-in professionals out of the sign-in page', () => {
    signInAs('professional');
    expect(String(run(() => guestGuard(route, state('/auth/login'))))).toBe('/pro');
  });
});
