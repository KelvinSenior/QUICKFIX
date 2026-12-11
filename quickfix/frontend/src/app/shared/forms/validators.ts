import { AbstractControl, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';

export const PASSWORD_MIN_LENGTH = 10;

/**
 * Mirrors the backend's password rules that can be checked locally. The server remains
 * the authority (it also rejects common and too-similar passwords).
 */
export const passwordValidators: ValidatorFn[] = [
  Validators.required,
  Validators.minLength(PASSWORD_MIN_LENGTH),
  Validators.maxLength(128),
  (control: AbstractControl): ValidationErrors | null =>
    typeof control.value === 'string' && /^\d+$/.test(control.value) ? { allNumeric: true } : null,
];

/** Loose client-side check; the server normalises and validates properly. */
export const phoneValidator: ValidatorFn = (control) => {
  const value = typeof control.value === 'string' ? control.value.replace(/[\s\-().]/g, '') : '';
  if (!value) {
    return null;
  }
  return /^(\+|00)?\d{9,15}$/.test(value) ? null : { phone: true };
};

/** Group validator: `field` must equal `matchField`; marks the error on `matchField`. */
export function matchValidator(field: string, matchField: string): ValidatorFn {
  return (group) => {
    const target = group.get(matchField);
    if (!target) {
      return null;
    }
    const mismatch = group.get(field)?.value !== target.value && !!target.value;
    const { mismatch: _ignored, ...others } = target.errors ?? {};
    if (mismatch) {
      target.setErrors({ ...others, mismatch: true });
    } else if (target.hasError('mismatch')) {
      target.setErrors(Object.keys(others).length ? others : null);
    }
    return null;
  };
}
