import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';

import { toApiError } from '../../core/api/api';
import { AuthService } from '../../core/auth/auth.service';
import { applyServerErrors } from '../../shared/forms/server-errors';
import { passwordValidators, phoneValidator } from '../../shared/forms/validators';
import { AlertComponent } from '../../shared/ui/alert/alert.component';
import { AvatarComponent } from '../../shared/ui/avatar/avatar.component';
import { BadgeComponent } from '../../shared/ui/badge/badge.component';
import { ButtonComponent } from '../../shared/ui/button/button.component';
import { FORM_FIELD } from '../../shared/ui/form-field';
import { IconComponent } from '../../shared/ui/icon/icon.component';
import { ToastService } from '../../shared/ui/toast/toast.service';

const ROLE_LABEL = { customer: 'Customer', professional: 'Service professional', admin: 'Administrator' };

/**
 * Account settings: personal details, password and sign-out. Phase 8 extends this into
 * the full profile from the design references (saved places, privacy, activity).
 */
@Component({
  selector: 'qf-account-page',
  imports: [
    ReactiveFormsModule,
    FORM_FIELD,
    AlertComponent,
    AvatarComponent,
    BadgeComponent,
    ButtonComponent,
    IconComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './account.page.html',
  styleUrl: './account.page.scss',
})
export class AccountPage {
  protected readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly user = computed(() => this.auth.user()!);
  protected readonly roleLabel = computed(() => ROLE_LABEL[this.user().role]);

  protected readonly profileForm = this.fb.group({
    first_name: ['', [Validators.required, Validators.maxLength(150)]],
    last_name: ['', [Validators.required, Validators.maxLength(150)]],
    phone_number: ['', phoneValidator],
  });
  protected readonly savingProfile = signal(false);
  protected readonly profileError = signal<string | null>(null);

  protected readonly passwordForm = this.fb.group({
    current_password: ['', Validators.required],
    new_password: ['', passwordValidators],
  });
  protected readonly savingPassword = signal(false);
  protected readonly passwordError = signal<string | null>(null);
  protected readonly signingOut = signal(false);

  /**
   * Only the fields this form shows. A token refresh replaces the user object with an
   * identical copy; comparing by value stops that from wiping what's being typed.
   */
  private readonly savedProfile = computed(
    () => {
      const { first_name, last_name, phone_number, role } = this.user();
      return { first_name, last_name, phone_number: phone_number ?? '', role };
    },
    { equal: (a, b) => JSON.stringify(a) === JSON.stringify(b) },
  );

  constructor() {
    // Keep the form in step with the saved profile (e.g. after saving).
    effect(() => {
      const { role, ...values } = this.savedProfile();
      this.profileForm.reset(values);
      const phone = this.profileForm.controls.phone_number;
      phone.setValidators(
        role === 'professional' ? [Validators.required, phoneValidator] : [phoneValidator],
      );
      phone.updateValueAndValidity();
    });
  }

  protected saveProfile(): void {
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }
    const value = this.profileForm.getRawValue();
    this.savingProfile.set(true);
    this.profileError.set(null);
    this.auth
      .updateProfile({ ...value, phone_number: value.phone_number || null })
      .pipe(finalize(() => this.savingProfile.set(false)))
      .subscribe({
        next: () => this.toast.success('Your details have been saved.'),
        error: (error: unknown) =>
          this.profileError.set(applyServerErrors(this.profileForm, toApiError(error))),
      });
  }

  protected changePassword(): void {
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }
    this.savingPassword.set(true);
    this.passwordError.set(null);
    this.auth
      .changePassword(this.passwordForm.getRawValue())
      .pipe(finalize(() => this.savingPassword.set(false)))
      .subscribe({
        next: () => {
          this.passwordForm.reset();
          this.toast.success('Password changed. Your other devices have been signed out.');
        },
        error: (error: unknown) =>
          this.passwordError.set(applyServerErrors(this.passwordForm, toApiError(error))),
      });
  }

  protected signOut(): void {
    this.signingOut.set(true);
    this.auth.logout().subscribe();
  }
}
