import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { API_URL } from '../api/api';
import {
  AuthSession,
  CustomerRegistration,
  LoginRequest,
  PasswordChange,
  PasswordResetConfirm,
  ProfessionalRegistration,
  ProfileUpdate,
  User,
} from './auth.models';

const AUTH = `${API_URL}/auth`;

/**
 * Endpoints that must never carry an access token or trigger a token refresh: they
 * authenticate with the HttpOnly refresh cookie (plus CSRF) or with nothing at all.
 */
export const PUBLIC_AUTH_PATHS = [
  `${AUTH}/csrf/`,
  `${AUTH}/register/`,
  `${AUTH}/login/`,
  `${AUTH}/refresh/`,
  `${AUTH}/logout/`,
  `${AUTH}/password/reset/`,
];

/** Thin HTTP client for the accounts API. Holds no state; see AuthService. */
@Injectable({ providedIn: 'root' })
export class AuthApi {
  private readonly http = inject(HttpClient);

  ensureCsrfCookie(): Observable<void> {
    return this.http.get<void>(`${AUTH}/csrf/`);
  }

  login(body: LoginRequest): Observable<AuthSession> {
    return this.http.post<AuthSession>(`${AUTH}/login/`, body);
  }

  registerCustomer(body: CustomerRegistration): Observable<AuthSession> {
    return this.http.post<AuthSession>(`${AUTH}/register/customer/`, body);
  }

  registerProfessional(body: ProfessionalRegistration): Observable<AuthSession> {
    return this.http.post<AuthSession>(`${AUTH}/register/professional/`, body);
  }

  refresh(): Observable<AuthSession> {
    return this.http.post<AuthSession>(`${AUTH}/refresh/`, null);
  }

  logout(): Observable<void> {
    return this.http.post<void>(`${AUTH}/logout/`, null);
  }

  me(): Observable<User> {
    return this.http.get<User>(`${API_URL}/me/`);
  }

  updateMe(body: ProfileUpdate): Observable<User> {
    return this.http.patch<User>(`${API_URL}/me/`, body);
  }

  changePassword(body: PasswordChange): Observable<AuthSession> {
    return this.http.post<AuthSession>(`${AUTH}/password/change/`, body);
  }

  requestPasswordReset(email: string): Observable<{ detail: string }> {
    return this.http.post<{ detail: string }>(`${AUTH}/password/reset/`, { email });
  }

  confirmPasswordReset(body: PasswordResetConfirm): Observable<void> {
    return this.http.post<void>(`${AUTH}/password/reset/confirm/`, body);
  }
}
