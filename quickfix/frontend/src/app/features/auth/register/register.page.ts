import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Observable, finalize } from 'rxjs';

import { toApiError } from '../../../core/api/api';
import { homePathFor } from '../../../core/auth/auth.guards';
import { User } from '../../../core/auth/auth.models';
import { AuthService } from '../../../core/auth/auth.service';
import { applyServerErrors } from '../../../shared/forms/server-errors';
import { passwordValidators, phoneValidator } from '../../../shared/forms/validators';
import { AlertComponent } from '../../../shared/ui/alert/alert.component';
import { ButtonComponent } from '../../../shared/ui/button/button.component';
import { FORM_FIELD } from '../../../shared/ui/form-field';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { ToastService } from '../../../shared/ui/toast/toast.service';

type AccountType = 'customer' | 'professional';

@Component({
  selector: 'qf-register-page',
  imports: [ReactiveFormsModule, RouterLink, FORM_FIELD, AlertComponent, ButtonComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './register.page.html',
  styleUrls: ['../auth-page.scss', './register.page.scss'],
})
export class RegisterPage {
  /** `?as=professional` preselects the professional sign-up. */
  readonly as = input<string>();

  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly accountType = linkedSignal<AccountType>(() =>
    this.as() === 'professional' ? 'professional' : 'customer',
  );

  protected readonly form = inject(NonNullableFormBuilder).group({
    first_name: ['', [Validators.required, Validators.maxLength(150)]],
    last_name: ['', [Validators.required, Validators.maxLength(150)]],
    email: ['', [Validators.required, Validators.email]],
    phone_number: [''],
    business_name: ['', Validators.maxLength(160)],
    password: ['', passwordValidators],
  });
  protected readonly submitting = signal(false);
  protected readonly formError = signal<string | null>(null);

  constructor() {
    // Professionals must give a phone number; for customers it's optional.
    effect(() => {
      const phone = this.form.controls.phone_number;
      phone.setValidators(
        this.accountType() === 'professional' ? [Validators.required, phoneValidator] : [phoneValidator],
      );
      phone.updateValueAndValidity();
    });
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { business_name, phone_number, ...base } = this.form.getRawValue();
    const request: Observable<User> =
      this.accountType() === 'professional'
        ? this.auth.registerProfessional({ ...base, phone_number, business_name })
        : this.auth.registerCustomer({ ...base, phone_number: phone_number || null });

    this.submitting.set(true);
    this.formError.set(null);
    request.pipe(finalize(() => this.submitting.set(false))).subscribe({
      next: (user) => {
        this.toast.success(`Welcome to Quickfix, ${user.first_name}!`);
        void this.router.navigateByUrl(homePathFor(user));
      },
      error: (error: unknown) => this.formError.set(applyServerErrors(this.form, toApiError(error))),
    });
  }
}
