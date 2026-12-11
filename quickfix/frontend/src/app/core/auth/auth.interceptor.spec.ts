import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { makeSession } from '../../../testing/auth-fixtures';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

describe('authInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let auth: AuthService;

  function signIn(token = 'token-1'): void {
    auth.login({ email: 'a@b.co', password: 'x' }).subscribe();
    backend.expectOne('/api/v1/auth/login/').flush(makeSession({}, token));
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
  });

  afterEach(() => backend.verify());

  it('adds the bearer token to API requests', () => {
    signIn();
    http.get('/api/v1/me/').subscribe();
    const request = backend.expectOne('/api/v1/me/');
    expect(request.request.headers.get('Authorization')).toBe('Bearer token-1');
    request.flush({});
  });

  it('never sends the token to other hosts', () => {
    signIn();
    http.get('https://maps.example.com/tiles').subscribe();
    const request = backend.expectOne('https://maps.example.com/tiles');
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush({});
  });

  it('does not attach the token to cookie-authenticated auth endpoints', () => {
    signIn();
    http.post('/api/v1/auth/refresh/', null).subscribe();
    const request = backend.expectOne('/api/v1/auth/refresh/');
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush(makeSession());
  });

  it('refreshes an expired token once and retries the request', () => {
    signIn('old-token');
    let body: unknown;
    http.get('/api/v1/me/').subscribe((b) => (body = b));

    backend
      .expectOne('/api/v1/me/')
      .flush({ code: 'token_not_valid', detail: 'expired' }, { status: 401, statusText: 'Unauthorized' });
    backend.expectOne('/api/v1/auth/refresh/').flush(makeSession({}, 'new-token'));

    const retry = backend.expectOne('/api/v1/me/');
    expect(retry.request.headers.get('Authorization')).toBe('Bearer new-token');
    retry.flush({ ok: true });
    expect(body).toEqual({ ok: true });
  });

  it('sends the user to sign in when the session cannot be refreshed', () => {
    signIn();
    const expired = vi.spyOn(auth, 'handleSessionExpired').mockImplementation(() => undefined);
    let failed = false;
    http.get('/api/v1/me/').subscribe({ error: () => (failed = true) });

    backend.expectOne('/api/v1/me/').flush({}, { status: 401, statusText: 'Unauthorized' });
    backend.expectOne('/api/v1/auth/refresh/').flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(expired).toHaveBeenCalled();
    expect(failed).toBe(true);
  });

  it('passes through 401s for anonymous users without refreshing', () => {
    let status = 0;
    http.get('/api/v1/me/').subscribe({ error: (e) => (status = e.status) });
    backend.expectOne('/api/v1/me/').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(status).toBe(401);
  });
});
