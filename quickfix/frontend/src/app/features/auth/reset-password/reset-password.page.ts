import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { toApiError } from '../../../core/api/api';
import { AuthApi } from '../../../core/auth/auth.api';
import { applyServerErrors } from '../../../shared/forms/server-errors';
import { matchValidator, passwordValidators } from '../../../shared/forms/validators';
import { AlertComponent } from '../../../shared/ui/alert/alert.component';
import { ButtonComponent } from '../../../shared/ui/button/button.component';
import { FORM_FIELD } from '../../../shared/ui/form-field';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { ToastService } from '../../../shared/ui/toast/toast.service';

@Component({
  selector: 'qf-reset-password-page',
  imports: [ReactiveFormsModule, RouterLink, FORM_FIELD, AlertComponent, ButtonComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reset-password.page.html',
  styleUrl: '../auth-page.scss',
})
export class ResetPasswordPage implements OnInit {
  /** From the emailed link: /auth/reset-password?uid=...&token=... */
  readonly uid = input<string>();
  readonly token = input<string>();

  private readonly api = inject(AuthApi);
  private readonly router = inject(Router);
  private readonly location = inject(Location);
  private readonly toast = inject(ToastService);

  private credentials: { uid: string; token: string } | null = null;
  protected readonly linkInvalid = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly submitting = signal(false);

  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      new_password: ['', passwordValidators],
      confirm_password: ['', Validators.required],
    },
    { validators: matchValidator('new_password', 'confirm_password') },
  );

  ngOnInit(): void {
    const uid = this.uid();
    const token = this.token();
    if (!uid || !token) {
      this.linkInvalid.set(true);
      return;
    }
    this.credentials = { uid, token };
    // Remove the token from the address bar and history so it can't leak via
    // screenshots, shared links or the Referer header.
    this.location.replaceState('/auth/reset-password');
  }

  protected submit(): void {
    if (!this.credentials) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.formError.set(null);
    this.api
      .confirmPasswordReset({ ...this.credentials, new_password: this.form.getRawValue().new_password })
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: () => {
          this.toast.success('Password updated. Sign in with your new password.');
          void this.router.navigateByUrl('/auth/login');
        },
        error: (error: unknown) => {
          const apiError = toApiError(error);
          if (apiError.code === 'invalid_reset_link') {
            this.linkInvalid.set(true);
            return;
          }
          this.formError.set(applyServerErrors(this.form, apiError));
        },
      });
  }
}
