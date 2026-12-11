import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { toApiError } from '../../../core/api/api';
import { homePathFor, safeReturnUrl } from '../../../core/auth/auth.guards';
import { AuthService } from '../../../core/auth/auth.service';
import { applyServerErrors } from '../../../shared/forms/server-errors';
import { AlertComponent } from '../../../shared/ui/alert/alert.component';
import { ButtonComponent } from '../../../shared/ui/button/button.component';
import { FORM_FIELD } from '../../../shared/ui/form-field';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

@Component({
  selector: 'qf-login-page',
  imports: [ReactiveFormsModule, RouterLink, FORM_FIELD, AlertComponent, ButtonComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './login.page.html',
  styleUrl: '../auth-page.scss',
})
export class LoginPage {
  /** Query parameters, bound by the router. */
  readonly returnUrl = input<string>();
  readonly reason = input<string>();

  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });
  protected readonly submitting = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly sessionExpired = computed(() => this.reason() === 'expired');

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.formError.set(null);
    this.auth
      .login(this.form.getRawValue())
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: (user) =>
          void this.router.navigateByUrl(safeReturnUrl(this.returnUrl()) ?? homePathFor(user)),
        error: (error: unknown) =>
          this.formError.set(applyServerErrors(this.form, toApiError(error))),
      });
  }
}
