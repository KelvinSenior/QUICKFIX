import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, finalize, tap } from 'rxjs';

import { ApiError, toApiError } from '../../../core/api/api';
import { AuthService } from '../../../core/auth/auth.service';
import { ProApi } from './pro.api';
import { ProProfile, ProProfileUpdate } from './pro.models';

/**
 * The signed-in professional's profile, shared by every dashboard page so the onboarding
 * checklist and verification status stay in step after each change.
 *
 * The cached profile is tied to the user who loaded it, so signing out and in as someone
 * else in the same tab never shows the previous person's data.
 */
@Injectable({ providedIn: 'root' })
export class ProProfileStore {
  private readonly api = inject(ProApi);
  private readonly auth = inject(AuthService);

  private readonly state = signal<{ owner: string; profile: ProProfile } | null>(null);
  readonly profile = computed(() => {
    const state = this.state();
    return state && state.owner === this.auth.user()?.id ? state.profile : null;
  });
  readonly loading = signal(false);
  readonly error = signal<ApiError | null>(null);
  readonly completion = computed(() => this.profile()?.completion ?? null);
  readonly status = computed(() => this.profile()?.verification_status ?? null);

  /** Load once per user; pass `force` to refetch (e.g. after adding a service). */
  load(force = false): void {
    if ((this.profile() && !force) || this.loading()) {
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    this.api
      .profile()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (profile) => this.set(profile),
        error: (error: unknown) => this.error.set(toApiError(error)),
      });
  }

  update(body: ProProfileUpdate): Observable<ProProfile> {
    return this.api.updateProfile(body).pipe(tap((profile) => this.set(profile)));
  }

  uploadPhoto(file: File): Observable<ProProfile> {
    return this.api.uploadPhoto(file).pipe(tap((profile) => this.set(profile)));
  }

  removePhoto(): Observable<ProProfile> {
    return this.api.removePhoto().pipe(tap((profile) => this.set(profile)));
  }

  private set(profile: ProProfile): void {
    const owner = this.auth.user()?.id;
    this.state.set(owner ? { owner, profile } : null);
  }
}
