import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { toApiError } from '../../../core/api/api';
import { AuthApi } from '../../../core/auth/auth.api';
import { applyServerErrors } from '../../../shared/forms/server-errors';
import { AlertComponent } from '../../../shared/ui/alert/alert.component';
import { ButtonComponent } from '../../../shared/ui/button/button.component';
import { FORM_FIELD } from '../../../shared/ui/form-field';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

@Component({
  selector: 'qf-forgot-password-page',
  imports: [ReactiveFormsModule, RouterLink, FORM_FIELD, AlertComponent, ButtonComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (sentTo(); as email) {
      <div class="success-panel">
        <span class="success-icon"><qf-icon name="mail" [size]="28" /></span>
        <h1>Check your inbox</h1>
        <p>
          If an account exists for <strong>{{ email }}</strong>, we've sent a link to reset your
          password. The link expires in 60 minutes.
        </p>
        <a qfButton variant="primary" routerLink="/auth/login">Back to sign in</a>
        <button qfButton variant="ghost" type="button" (click)="sentTo.set(null)">
          Use a different email
        </button>
      </div>
    } @else {
      <div class="page-head">
        <h1>Reset your password</h1>
        <p>Enter the email you signed up with and we'll send you a reset link.</p>
      </div>
      @if (formError(); as message) {
        <qf-alert tone="danger">{{ message }}</qf-alert>
      }
      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <qf-form-field label="Email address">
          <input qfInput type="email" formControlName="email" autocomplete="email" inputmode="email" />
        </qf-form-field>
        <button qfButton type="submit" size="lg" block [loading]="submitting()">
          Send reset link
        </button>
      </form>
      <p class="switch">Remembered it? <a routerLink="/auth/login">Back to sign in</a></p>
    }
  `,
  styleUrl: '../auth-page.scss',
})
export class ForgotPasswordPage {
  private readonly api = inject(AuthApi);

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
  });
  protected readonly submitting = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly sentTo = signal<string | null>(null);

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { email } = this.form.getRawValue();
    this.submitting.set(true);
    this.formError.set(null);
    this.api
      .requestPasswordReset(email)
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: () => this.sentTo.set(email),
        error: (error: unknown) => this.formError.set(applyServerErrors(this.form, toApiError(error))),
      });
  }
}
