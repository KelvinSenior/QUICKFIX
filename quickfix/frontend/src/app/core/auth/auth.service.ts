import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  Observable,
  catchError,
  finalize,
  firstValueFrom,
  map,
  of,
  shareReplay,
  tap,
  throwError,
  timeout,
} from 'rxjs';

import { AuthApi } from './auth.api';
import {
  AuthSession,
  CustomerRegistration,
  LoginRequest,
  PasswordChange,
  ProfessionalRegistration,
  ProfileUpdate,
  Role,
  User,
} from './auth.models';

const STARTUP_TIMEOUT_MS = 8000;

/**
 * Session state for the whole app.
 *
 * The access token is kept in memory only (never localStorage), so injected scripts
 * can't read it from storage. The refresh token is an HttpOnly cookie the browser
 * sends to /api/v1/auth/ endpoints; on page load we exchange it for a new access token.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(AuthApi);
  private readonly router = inject(Router);

  private readonly session = signal<{ user: User | null; accessToken: string | null }>({
    user: null,
    accessToken: null,
  });
  private refreshInFlight: Observable<string> | null = null;

  readonly user = computed(() => this.session().user);
  readonly isAuthenticated = computed(() => this.session().user !== null);
  readonly role = computed<Role | null>(() => this.session().user?.role ?? null);

  get accessToken(): string | null {
    return this.session().accessToken;
  }

  /** Runs once at start-up: obtain the CSRF cookie, then try to resume a session. */
  async restoreSession(): Promise<void> {
    try {
      await firstValueFrom(this.api.ensureCsrfCookie().pipe(timeout(STARTUP_TIMEOUT_MS)));
      const session = await firstValueFrom(this.api.refresh().pipe(timeout(STARTUP_TIMEOUT_MS)));
      this.setSession(session);
    } catch {
      this.clearSession(); // signed out, or the API is unreachable: start anonymous
    }
  }

  login(credentials: LoginRequest): Observable<User> {
    return this.api.login(credentials).pipe(this.adoptSession());
  }

  registerCustomer(body: CustomerRegistration): Observable<User> {
    return this.api.registerCustomer(body).pipe(this.adoptSession());
  }

  registerProfessional(body: ProfessionalRegistration): Observable<User> {
    return this.api.registerProfessional(body).pipe(this.adoptSession());
  }

  updateProfile(body: ProfileUpdate): Observable<User> {
    return this.api.updateMe(body).pipe(
      tap((user) => this.session.update((s) => ({ ...s, user }))),
    );
  }

  changePassword(body: PasswordChange): Observable<User> {
    return this.api.changePassword(body).pipe(this.adoptSession());
  }

  logout(): Observable<void> {
    return this.api.logout().pipe(
      catchError(() => of(undefined)), // signing out locally must always work
      map(() => undefined),
      finalize(() => {
        this.clearSession();
        void this.router.navigateByUrl('/');
      }),
    );
  }

  /**
   * Get a new access token using the refresh cookie. Concurrent callers share one
   * request, so a burst of 401s triggers a single refresh.
   */
  refreshAccessToken(): Observable<string> {
    if (!this.refreshInFlight) {
      this.refreshInFlight = this.api.refresh().pipe(
        tap((session) => this.setSession(session)),
        map((session) => session.access),
        catchError((error: unknown) => {
          this.clearSession();
          return throwError(() => error);
        }),
        finalize(() => (this.refreshInFlight = null)),
        shareReplay(1),
      );
    }
    return this.refreshInFlight;
  }

  /** The session could not be recovered while the user was working: ask them to sign in. */
  handleSessionExpired(): void {
    const returnUrl = this.router.url;
    this.clearSession();
    void this.router.navigate(['/auth/login'], {
      queryParams: { returnUrl, reason: 'expired' },
    });
  }

  private adoptSession() {
    return (source: Observable<AuthSession>): Observable<User> =>
      source.pipe(
        tap((session) => this.setSession(session)),
        map((session) => session.user),
      );
  }

  private setSession(session: AuthSession): void {
    this.session.set({ user: session.user, accessToken: session.access });
  }

  private clearSession(): void {
    this.session.set({ user: null, accessToken: null });
  }
}
