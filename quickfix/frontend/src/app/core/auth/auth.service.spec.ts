import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { makeSession } from '../../../testing/auth-fixtures';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('starts signed out', () => {
    expect(service.isAuthenticated()).toBe(false);
    expect(service.accessToken).toBeNull();
  });

  it('keeps the user and access token after signing in', () => {
    service.login({ email: 'ama.owusu@example.com', password: 'secret' }).subscribe();
    http.expectOne('/api/v1/auth/login/').flush(makeSession());

    expect(service.user()?.email).toBe('ama.owusu@example.com');
    expect(service.accessToken).toBe('access-token-1');
    expect(service.role()).toBe('customer');
  });

  it('restores a session from the refresh cookie on start-up', async () => {
    const restoring = service.restoreSession();
    http.expectOne('/api/v1/auth/csrf/').flush(null, { status: 204, statusText: 'No Content' });
    await Promise.resolve();
    http.expectOne('/api/v1/auth/refresh/').flush(makeSession({ role: 'professional' }));
    await restoring;

    expect(service.isAuthenticated()).toBe(true);
    expect(service.role()).toBe('professional');
  });

  it('starts anonymous when there is no session to restore', async () => {
    const restoring = service.restoreSession();
    http.expectOne('/api/v1/auth/csrf/').flush(null, { status: 204, statusText: 'No Content' });
    await Promise.resolve();
    http
      .expectOne('/api/v1/auth/refresh/')
      .flush({ code: 'not_authenticated', detail: 'x' }, { status: 401, statusText: 'Unauthorized' });
    await restoring;

    expect(service.isAuthenticated()).toBe(false);
  });

  it('shares one refresh request between concurrent callers', () => {
    const tokens: string[] = [];
    service.refreshAccessToken().subscribe((t) => tokens.push(t));
    service.refreshAccessToken().subscribe((t) => tokens.push(t));

    http.expectOne('/api/v1/auth/refresh/').flush(makeSession({}, 'fresh-token'));

    expect(tokens).toEqual(['fresh-token', 'fresh-token']);
    expect(service.accessToken).toBe('fresh-token');
  });

  it('clears the session on logout even if the server call fails', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    service.login({ email: 'a@b.co', password: 'x' }).subscribe();
    http.expectOne('/api/v1/auth/login/').flush(makeSession());

    service.logout().subscribe();
    http.expectOne('/api/v1/auth/logout/').flush(null, { status: 500, statusText: 'Server Error' });

    expect(service.isAuthenticated()).toBe(false);
    expect(navigate).toHaveBeenCalledWith('/');
  });
});
