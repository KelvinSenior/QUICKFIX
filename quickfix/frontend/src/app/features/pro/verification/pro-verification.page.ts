import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { toApiError } from '../../../core/api/api';
import { applyServerErrors } from '../../../shared/forms/server-errors';
import { AlertComponent } from '../../../shared/ui/alert/alert.component';
import { ButtonComponent } from '../../../shared/ui/button/button.component';
import { FileFieldComponent } from '../../../shared/ui/file-field/file-field.component';
import { FORM_FIELD } from '../../../shared/ui/form-field';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { PageHeaderComponent } from '../../../shared/ui/page-header/page-header.component';
import { SkeletonComponent } from '../../../shared/ui/skeleton/skeleton.component';
import { ToastService } from '../../../shared/ui/toast/toast.service';
import { ProProfileStore } from '../data-access/pro-profile.store';
import { ProApi } from '../data-access/pro.api';
import { DocumentKind, ID_TYPES, IdType, ProVerification } from '../data-access/pro.models';

const GHANA_CARD = /^GHA-\d{9}-\d$/;
const OTHER_ID = /^[A-Z0-9][A-Z0-9-]{4,24}$/;

function idNumberValidator(type: () => IdType) {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = String(control.value ?? '').replace(/\s+/g, '').toUpperCase();
    if (!value) {
      return null;
    }
    const pattern = type() === 'ghana_card' ? GHANA_CARD : OTHER_ID;
    return pattern.test(value) ? null : { idNumber: true };
  };
}

@Component({
  selector: 'qf-pro-verification-page',
  imports: [
    DatePipe,
    ReactiveFormsModule,
    RouterLink,
    FORM_FIELD,
    AlertComponent,
    ButtonComponent,
    FileFieldComponent,
    IconComponent,
    PageHeaderComponent,
    SkeletonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pro-verification.page.html',
  styleUrl: './pro-verification.page.scss',
})
export class ProVerificationPage implements OnInit {
  protected readonly store = inject(ProProfileStore);
  private readonly api = inject(ProApi);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly idTypes = ID_TYPES;
  protected readonly latest = signal<ProVerification | null | undefined>(undefined);
  protected readonly loadError = signal<string | null>(null);
  protected readonly submitting = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly submitted = signal(false);

  protected readonly form = this.fb.group({
    id_type: ['ghana_card' as IdType, Validators.required],
    id_number: ['', Validators.required],
    business_registration_number: ['', Validators.maxLength(40)],
    id_front: this.fb.control<File | null>(null, Validators.required),
    id_back: this.fb.control<File | null>(null),
    selfie: this.fb.control<File | null>(null, Validators.required),
    business_certificate: this.fb.control<File | null>(null),
    trade_certificate: this.fb.control<File | null>(null),
  });
  private readonly idType = toSignal(this.form.controls.id_type.valueChanges, {
    initialValue: this.form.controls.id_type.value,
  });
  protected readonly example = computed(
    () => ID_TYPES.find((t) => t.value === this.idType())?.example ?? '',
  );

  /** Which screen to show, derived from profile status, completion and the last submission. */
  protected readonly mode = computed<'loading' | 'incomplete' | 'form' | 'pending' | 'approved' | 'blocked'>(() => {
    const status = this.store.status();
    if (!status || this.latest() === undefined) {
      return 'loading';
    }
    if (status === 'approved') {
      return 'approved';
    }
    if (status === 'submitted') {
      return 'pending';
    }
    if (status === 'suspended') {
      return 'blocked';
    }
    return this.store.completion()?.can_submit ? 'form' : 'incomplete';
  });

  constructor() {
    this.form.controls.id_number.addValidators(idNumberValidator(() => this.idType()));
    this.form.controls.id_type.valueChanges.subscribe(() =>
      this.form.controls.id_number.updateValueAndValidity(),
    );
  }

  ngOnInit(): void {
    this.api.verification().subscribe({
      next: (latest) => this.latest.set(latest),
      error: (error: unknown) => this.loadError.set(toApiError(error).detail),
    });
  }

  protected fileError(name: DocumentKind): string | null {
    const control = this.form.controls[name];
    if (!control.touched || control.valid) {
      return null;
    }
    return control.hasError('server') ? control.getError('server') : 'This document is required.';
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const documents: Partial<Record<DocumentKind, File>> = {};
    for (const kind of ['id_front', 'id_back', 'selfie', 'business_certificate', 'trade_certificate'] as const) {
      if (value[kind]) {
        documents[kind] = value[kind]!;
      }
    }
    this.submitting.set(true);
    this.formError.set(null);
    this.api
      .submitVerification({
        id_type: value.id_type,
        id_number: value.id_number.replace(/\s+/g, '').toUpperCase(),
        business_registration_number: value.business_registration_number.trim(),
        documents,
      })
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: (verification) => {
          this.latest.set(verification);
          this.store.load(true);
          this.toast.success('Submitted. Our team will review your details.');
        },
        error: (error: unknown) => this.formError.set(applyServerErrors(this.form, toApiError(error))),
      });
  }
}
