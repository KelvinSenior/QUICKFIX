import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { makeSession } from '../../../../testing/auth-fixtures';
import { makeProProfile } from '../../../../testing/pro-fixtures';
import { AuthService } from '../../../core/auth/auth.service';
import { ProProfileStore } from './pro-profile.store';

describe('ProProfileStore', () => {
  let store: ProProfileStore;
  let auth: AuthService;
  let http: HttpTestingController;

  function signIn(id: string): void {
    auth.login({ email: 'a@b.co', password: 'x' }).subscribe();
    http.expectOne('/api/v1/auth/login/').flush(makeSession({ id, role: 'professional' }));
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    store = TestBed.inject(ProProfileStore);
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads the profile once and exposes completion and status', () => {
    signIn('user-1');
    store.load();
    store.load(); // second call is a no-op while cached
    http.expectOne('/api/v1/pro/profile/').flush(makeProProfile({ verification_status: 'submitted' }));

    expect(store.status()).toBe('submitted');
    expect(store.completion()?.can_submit).toBe(false);
  });

  it("never shows one professional's profile to the next person who signs in", () => {
    signIn('user-1');
    store.load();
    http.expectOne('/api/v1/pro/profile/').flush(makeProProfile({ display_name: 'First Pro' }));
    expect(store.profile()?.display_name).toBe('First Pro');

    signIn('user-2');
    expect(store.profile()).toBeNull();

    store.load();
    http.expectOne('/api/v1/pro/profile/').flush(makeProProfile({ display_name: 'Second Pro' }));
    expect(store.profile()?.display_name).toBe('Second Pro');
  });
});
